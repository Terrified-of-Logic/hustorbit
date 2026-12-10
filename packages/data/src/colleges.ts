import type { CollegeId, Grade, Interest } from '@hustorbit/rules';

/** 示例数据的锚定日期。加载时按运行日整体平移，保证任何一天打开都有还能报的条目。 */
export const ANCHOR = '2026-12-08';

export const COLLEGES: { id: CollegeId; name: string; majors: string[] }[] = [
  { id: 'cs', name: '计算机科学与技术学院', majors: ['计算机科学与技术', '软件工程', '人工智能'] },
  { id: 'ee', name: '电子信息与通信学院', majors: ['电子信息工程', '通信工程'] },
  { id: 'opt', name: '光学与电子信息学院', majors: ['光电信息科学与工程'] },
  { id: 'elec', name: '电气与电子工程学院', majors: ['电气工程及其自动化'] },
  { id: 'mech', name: '机械科学与工程学院', majors: ['机械设计制造及其自动化'] },
];

/** 全校学院名，用于画像输入提示；规则引擎仍只覆盖 COLLEGES 里的示例学院。 */
export const COLLEGE_NAMES = [
  '临床学院',
  '人工智能与自动化学院',
  '人文学院',
  '体育学院',
  '光学与电子信息学院',
  '公共卫生学院',
  '公共管理学院',
  '化学与化工学院',
  '医药卫生管理学院',
  '口腔医学院',
  '哲学学院',
  '土木与水利工程学院',
  '基础医学院',
  '外国语学院',
  '建筑与城市规划学院',
  '护理学院',
  '数学与统计学院',
  '新闻与信息传播学院',
  '未来技术学院',
  '机械科学与工程学院',
  '材料科学与工程学院',
  '法医学系',
  '法学院',
  '物理学院',
  '环境科学与工程学院',
  '生命科学与技术学院',
  '电子信息与通信学院',
  '电气与电子工程学院',
  '社会学院',
  '管理学院',
  '经济学院',
  '网络空间安全学院',
  '能源与动力工程学院',
  '航空航天学院',
  '船舶与海洋工程学院',
  '艺术学院',
  '药学院',
  '计算机科学与技术学院',
  '设计学院',
  '软件学院',
  '集成电路学院',
] as const;

export const GRADES: Grade[] = ['大一', '大二', '大三', '大四'];

export const INTERESTS: Interest[] = ['算法', '硬件', '数模', '创业', '写作', '设计', '机器人', '数据分析'];

export function collegeName(id: CollegeId): string {
  return COLLEGES.find((college) => college.id === id)?.name ?? id;
}
