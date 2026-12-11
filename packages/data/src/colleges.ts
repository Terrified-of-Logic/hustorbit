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

export const INTERESTS: Interest[] = ['算法', '硬件', '数模', '创业', '写作', '设计', '机器人', '数据分析'];

export function collegeName(id: CollegeId): string {
  return COLLEGES.find((college) => college.id === id)?.name ?? id;
}
