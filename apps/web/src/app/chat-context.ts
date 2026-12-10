import { useMemo } from 'react';
import { matchCurriculum, policyRecords, useAcademicCatalog } from './academic-data';
import { rankCompetitions, weightedScore } from '@hustorbit/rules';
import type { ChatContext } from '@hustorbit/rules';
import { useApp, useBingyan, useData } from './store';

/** 对话区用的结论摘要：画像、课程、加权、推荐列表。 */
export function useChatContext(): ChatContext | null {
  const { profile, target, profileRecord, personalization } = useApp();
  const { policy, curriculum, published, assigned, modules } = useAcademicCatalog();
  const { courses } = useBingyan();
  const { competitions, today } = useData();

  return useMemo(() => {
    if (!profile) return null;
    const counted = policyRecords(matchCurriculum(courses, curriculum, assigned, modules), published, profileRecord?.enrollmentYear);
    return {
      profile,
      policy,
      curriculum,
      courses: counted,
      ranked: rankCompetitions(personalization ? profile : { ...profile, interests: [] }, competitions, policy, { today }),
      weighted: weightedScore(counted, policy),
      target,
    };
  }, [profile, target, courses, competitions, today, curriculum, policy, published, assigned, modules, profileRecord?.enrollmentYear, personalization]);
}
