import { useMemo } from 'react';
import { presentCompetition, weightedScore } from '@hustorbit/rules';
import type { ChatContext } from '@hustorbit/rules';
import { matchCurriculum, policyRecords, useAcademicCatalog } from './academic-data';
import { competitionFromAPI, rankingFromAPI, type CompetitionList } from './competition-data';
import { useResource } from './resources';
import { useApp, useBingyan } from './store';

/** 对话区用的结论摘要：画像、课程、加权、推荐列表。排序和理由来自服务端的共享规则。 */
export function useChatContext(): ChatContext | null {
  const { api, account, profile, target, profileRecord } = useApp();
  const { policy, curriculum, published, assigned, modules } = useAcademicCatalog();
  const { courses } = useBingyan();
  const list = useResource<CompetitionList>(api, account ? '/competitions' : null, account?.id);

  return useMemo(() => {
    if (!profile || !list.data) return null;
    const counted = policyRecords(matchCurriculum(courses, curriculum, assigned, modules), published, profileRecord?.enrollmentYear);
    const ranked = list.data.groups.flatMap(({ items }) =>
      items.map((item) => presentCompetition(competitionFromAPI(item), list.data!.asOf, rankingFromAPI(item))));
    return {
      profile,
      policy,
      curriculum,
      courses: counted,
      ranked,
      weighted: weightedScore(counted, policy),
      target,
    };
  }, [profile, target, courses, list.data, curriculum, policy, published, assigned, modules, profileRecord?.enrollmentYear]);
}
