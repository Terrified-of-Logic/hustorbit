import type { CollegeId, Grade, Interest } from '@hustorbit/rules';

/** 示例数据的锚定日期。加载时按运行日整体平移，保证任何一天打开都有还能报的条目。 */
export const ANCHOR = '2026-12-08';

export const COLLEGES: { id: CollegeId; name: string; majors: string[] }[] = [
  { id: 'cs', name: '计算机科学与技术学院', majors: ['计算机科学与技术', '软件工程', '信息安全'] },
  { id: 'ee', name: '电子信息与通信学院', majors: ['电子信息工程', '通信工程'] },
  { id: 'opt', name: '光学与电子信息学院', majors: ['光电信息科学与工程'] },
  { id: 'elec', name: '电气与电子工程学院', majors: ['电气工程及其自动化'] },
  { id: 'mech', name: '机械科学与工程学院', majors: ['机械设计制造及其自动化'] },
  { id: 'aia', name: '人工智能与自动化学院', majors: ['人工智能', '自动化', '测控技术与仪器'] },
];

export const GRADES: Grade[] = ['大一', '大二', '大三', '大四'];

export const INTEREST_GROUPS: { name: string; items: Interest[] }[] = [
  { name: '学科方向', items: ['算法', '人工智能', '数据分析', '统计', '数模', '物理竞赛', '数学竞赛', '科研论文'] },
  { name: '工程方向', items: ['硬件', '机器人', '嵌入式', '电子设计', '机械设计', '3D打印', '无人机', '网络安全'] },
  { name: '能力提升', items: ['写作', '演讲', '外语', '编程竞赛', '仿真', '实验设计', '文献阅读', '设计'] },
  { name: '发展方向', items: ['推免', '考研', '出国深造', '就业', '科研', '创业', '产品', '项目管理'] },];

export const INTERESTS: Interest[] = INTEREST_GROUPS.flatMap((group) => group.items);

export function collegeName(id: CollegeId): string {
  return COLLEGES.find((college) => college.id === id)?.name ?? id;
}
