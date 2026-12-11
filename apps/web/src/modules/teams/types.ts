import type { Grade, Interest } from '@hustorbit/rules';

export interface TeamMember {
  id: string;
  nickname: string;
  college?: string;
  grade?: Grade;
  interests?: Interest[];
  role: '队长' | '队员';
}

export interface TeamTask {
  id: string;
  title: string;
  assigneeId: string | null;
  done: boolean;
}

export interface Team {
  id: string;
  name: string;
  competitionId: string;
  ownerId: string;
  mine?: boolean;
  memberCount?: number;
  applicationStatus?: 'pending' | 'accepted' | 'rejected';
  applications?: { userId: string; nickname: string }[];
  maxSize: number;
  /** 还在找的角色 */
  neededRoles: Interest[];
  intro: string;
  members: TeamMember[];
  tasks: TeamTask[];
  /** 共享备战节点：节点 id → 是否勾选 */
  checked: Record<string, boolean>;
  createdAt: string;
}
