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
  { name: '编程与算法', items: ['算法', '编程竞赛', '人工智能', '网络安全', '数据库', '开源', '游戏开发', '图形学'] },
  { name: '硬件与制造', items: ['硬件', '机器人', '嵌入式', '电子设计', '机械设计', '无人机', '3D打印', '智能制造'] },
  { name: '数理与科研', items: ['数模', '数据分析', '数学竞赛', '物理竞赛', '统计', '仿真', '科研论文', '实验设计'] },
  { name: '创新与表达', items: ['创业', '写作', '设计', '产品', '商业分析', '演讲', '外语', '视频'] },
];

export const INTERESTS: Interest[] = INTEREST_GROUPS.flatMap((group) => group.items);

export function collegeName(id: CollegeId): string {
  return COLLEGES.find((college) => college.id === id)?.name ?? id;
}
