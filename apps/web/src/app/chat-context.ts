import { useMemo } from 'react';
import { loadCurriculum, loadPolicy } from '@hustorbit/data';
import { rankCompetitions, weightedScore } from '@hustorbit/rules';
import type { ChatContext } from '@hustorbit/rules';
import { useApp, useBingyan, useData } from './store';

/** 对话区用的结论摘要：画像、课程、加权、推荐列表。 */
export function useChatContext(): ChatContext | null {
  const { data } = useApp();
  const { courses } = useBingyan();
  const { competitions, today } = useData();
  const { profile, target } = data;

  return useMemo(() => {
    if (!profile) return null;
    const policy = loadPolicy(profile.college);
    return {
      profile,
      policy,
      curriculum: loadCurriculum(profile.college),
      courses,
      ranked: rankCompetitions(profile, competitions, policy, { today }),
      weighted: weightedScore(courses, policy),
      target,
    };
  }, [profile, target, courses, competitions, today]);
}
