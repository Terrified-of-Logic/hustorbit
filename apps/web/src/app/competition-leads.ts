import type { components } from './api-schema';

export type CompetitionLead = components['schemas']['CompetitionLead'];
export const leadStatuses = { pending: '待处理', reviewing: '核对中', resolved: '已处理', rejected: '未采纳' };
