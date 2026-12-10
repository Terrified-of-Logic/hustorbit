import type { Competition, Grade, CompetitionLevel } from '@hustorbit/rules';

export interface PublishedCompetition {
  id: string;
  name: string;
  edition: number;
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
