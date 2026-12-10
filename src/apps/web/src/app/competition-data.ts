import type { Competition, Grade, CompetitionLevel } from '@hustorbit/rules';

export interface PublishedCompetition {
  id: string;
  name: string;
  edition: number;
  recognized?: boolean;
  status: 'open' | 'upcoming' | 'unannounced' | 'closed';
  level: CompetitionLevel;
  category: string;
  organizer: string;
  registrationStart: string | null;
  registrationEnd: string | null;
  eventStart: string | null;
  eventEnd: string | null;
  eligibleGrades: Grade[];
  direction: string[];
  prepWeeks?: number;
  crawledAt: string;
  entryUrl?: string;
  teamMode: 'solo' | 'team' | 'both';
  teamModeKnown: boolean;
}

export interface CompetitionDetails extends PublishedCompetition {
  description: string;
  eligibility: string;
  nodes: { label: string; date: string | null; sourceId: string }[];
  sources: { id: string; title: string; publisher: string; url: string; verifiedAt: string }[];
  results: { edition: number; award: string; track?: string; team?: string; url: string }[];
}

export function competitionFromAPI(item: PublishedCompetition): Competition {
  return {
    ...item,
    registrationStart: item.registrationStart ?? '',
    registrationEnd: item.registrationEnd ?? '',
    eventStart: item.eventStart ?? '',
    eventEnd: item.eventEnd ?? '',
    prepWeeks: item.prepWeeks ?? 0,
    tags: item.direction,
  };
}

export interface Recognition {
  id: string;
  competitionId: string;
  competitionName: string;
  college: string;
  majors?: string[];
  cohort: number;
  status: 'listed' | 'applicable' | 'excluded' | 'unverified';
  track?: string;
  awardLevel?: string;
  memberOrder?: string;
  conditions?: string[];
  mutuallyExclusiveWith?: string[];
  score?: number;
  cap?: number;
  historical: boolean;
  clause?: { sourceUrl?: string; section?: string; page?: number; quote?: string };
}

export interface CompetitionList {
  asOf: string;
  groups: { status: PublishedCompetition['status']; label: string; items: PublishedCompetition[] }[];
  nextCursor: string | null;
}
