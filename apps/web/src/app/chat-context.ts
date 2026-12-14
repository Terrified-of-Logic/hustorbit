import { useMemo } from 'react';
import {
  countedCourses, curriculumProgress, curriculumRecords, matchCurriculum, policyRecords, requiredAverage, scenarioCourseID, weightedScore,
} from '@hustorbit/rules';
import { useAcademicCatalog } from './academic-data';
import type { AgentAcademicContext } from './api';
import type { CompetitionList } from './competition-data';
import { useBingyan } from './course-data';
import { useResource } from './resources';
import { semesterOfEnrollment, useApp } from './store';

/**
 * 首页星伴面板只在用户真正要提问时才需要完整的学业上下文。
 * preset 仍按原逻辑由画像和赛事目录是否就绪决定，避免首屏提示文案变化。
 */
export function useAgentContext(enabled = true) {
  const { api, account, profile, target, profileRecord, consent, personalization, recommendationScope } = useApp();
  const { policy, curriculum, published, assigned, modules, details, policies, general, memberships } = useAcademicCatalog();
  const { courses, dismissed, syncedInProgress, grades, draftCourses, feed } = useBingyan();
  const list = useResource<CompetitionList>(api, account ? '/competitions' : null, recommendationScope);

  return useMemo(() => {
    const preset = Boolean(profile && list.data);
    if (!enabled) return { preset, academic: undefined };
    const matched = matchCurriculum(courses, curriculum, assigned, modules, semesterOfEnrollment(profileRecord?.enrollmentYear), { dismissed, syncedInProgress });
    const counted = policyRecords(matched, published, profileRecord?.enrollmentYear);
    const weighted = weightedScore(counted, policy);

    if (!personalization || !consent?.shareGrades || !grades.data || grades.loading ||
        policies.loading || policies.error || (!published && !general.data) || details.loading || memberships.loading) {
      return { preset, academic: undefined };
    }
    const policyId = published?.id ?? 'general';
    const academic: AgentAcademicContext = {
      weighted: { score: weighted.weighted, credits: weighted.countedCredits, courses: weighted.countedCourses },
      policyId,
      precision: Math.max(0, Math.min(10, published?.precision ?? general.data?.precision ?? 2)),
    };
    if (consent.shareProfile) {
      academic.target = target;
      academic.policyLabel = published ? `${policy.collegeName} ${published.cohort} 届学业口径` : '通用百分制加权估算';
    }
    if (consent.shareCourses && draftCourses.data && !draftCourses.loading && !feed.loading) {
      const adjustable = countedCourses(counted, policy).filter((course) => course.status === 'in_progress');
      academic.inProgress = adjustable.slice(0, 30).map((course) => ({
        id: scenarioCourseID(course), name: course.name, term: course.term, credits: course.credits,
      }));
      if (consent.shareProfile && !feed.error) {
        const result = requiredAverage(counted, target, policy);
        academic.requiredAverage = result.average ?? undefined;
        const data = details.data;
        if (data && !memberships.error) {
          const progress = curriculumProgress(curriculum, curriculumRecords(matched, curriculum));
          academic.progress = {
            curriculumId: data.id, version: data.version, required: progress.required, earned: progress.earned,
            inProgress: progress.inProgress, remaining: progress.remaining,
            categories: progress.categories.map(({ category, required, earned, inProgress, remaining }) =>
              ({ category, required, earned, inProgress, remaining })),
          };
        }
      }
    }
    return { preset, academic };
  }, [enabled, profile, profileRecord?.enrollmentYear, target, courses, dismissed, syncedInProgress, list.data, curriculum, policy, published, assigned, modules,
    personalization, consent, grades.data, grades.loading, policies.loading, policies.error, general.data,
    details.data, details.loading, memberships.loading, memberships.error, draftCourses.data, draftCourses.loading, feed.loading, feed.error]);
}
