import type { CollegeId, CourseCategory, Curriculum, CurriculumCourse } from '@hustorbit/rules';
import { ANCHOR, COLLEGES, collegeName } from './colleges';

type Row = [name: string, credits: number, category: CourseCategory, semester: number];

const GENERAL: Row[] = [
  ['微积分', 5.5, '必修', 1],
  ['线性代数', 3, '必修', 1],
  ['程序设计基础', 3, '必修', 1],
  ['大学英语（一）', 2, '必修', 1],
  ['思想道德与法治', 2, '必修', 1],
  ['军事理论', 2, '必修', 1],
  ['军事技能训练', 2, '实践', 1],
  ['体育（一）', 1, '必修', 1],
  ['大学物理', 4.5, '必修', 2],
  ['概率论与数理统计', 3, '必修', 2],
  ['大学英语（二）', 2, '必修', 2],
  ['中国近现代史纲要', 2, '必修', 2],
  ['劳动教育', 2, '实践', 2],
  ['体育（二）', 1, '必修', 2],
  ['马克思主义基本原理', 3, '必修', 3],
  ['大学英语（三）', 2, '必修', 3],
  ['人文素质选修', 2, '任选', 3],
  ['体育（三）', 1, '必修', 3],
  ['毛泽东思想和中国特色社会主义理论体系概论', 3, '必修', 4],
  ['习近平新时代中国特色社会主义思想概论', 3, '必修', 4],
  ['大学英语（四）', 2, '必修', 4],
  ['体育（四）', 1, '必修', 4],
  ['大学生心理健康教育', 1, '必修', 5],
  ['跨学科选修', 2, '任选', 5],
  ['创新创业训练', 2, '实践', 6],
  ['科技论文写作', 1, '任选', 7],
  ['专业实习', 4, '实践', 7],
  ['毕业设计', 8, '实践', 8],
];

const MAJOR: Record<CollegeId, Row[]> = {
  cs: [
    ['离散数学', 3, '必修', 2],
    ['数据结构', 4, '必修', 3],
    ['数字逻辑与数字系统', 3, '必修', 3],
    ['计算机组成原理', 4, '必修', 4],
    ['算法设计与分析', 3, '必修', 4],
    ['操作系统', 4, '必修', 5],
    ['计算机网络', 4, '必修', 5],
    ['数据库系统原理', 3, '必修', 5],
    ['编译原理', 3, '必修', 6],
    ['软件工程', 3, '必修', 6],
    ['人工智能导论', 2, '限选', 6],
    ['网络安全', 2, '限选', 6],
    ['计算机图形学', 2, '限选', 7],
    ['分布式系统', 2, '限选', 7],
  ],
  ee: [
    ['电路理论', 4, '必修', 2],
    ['模拟电子技术', 4, '必修', 3],
    ['信号与系统', 4, '必修', 3],
    ['数字信号处理', 3, '必修', 4],
    ['电磁场与电磁波', 3, '必修', 4],
    ['通信原理', 4, '必修', 5],
    ['信息论基础', 2, '必修', 5],
    ['嵌入式系统', 3, '限选', 5],
    ['移动通信', 2, '限选', 6],
    ['光纤通信', 2, '限选', 6],
    ['无线网络', 2, '限选', 7],
  ],
  opt: [
    ['电路理论', 4, '必修', 2],
    ['物理光学', 3, '必修', 3],
    ['应用光学', 3, '必修', 3],
    ['激光原理', 3, '必修', 4],
    ['光电检测技术', 3, '必修', 5],
    ['光纤光学', 2, '必修', 5],
    ['半导体光电子学', 3, '限选', 6],
    ['光电成像原理', 2, '限选', 6],
    ['光学系统设计', 2, '限选', 7],
    ['微纳光子学', 2, '限选', 7],
  ],
  elec: [
    ['电路理论', 4, '必修', 2],
    ['电机学', 4, '必修', 3],
    ['模拟电子技术', 4, '必修', 3],
    ['自动控制原理', 4, '必修', 4],
    ['电力电子技术', 3, '必修', 5],
    ['电力系统分析', 4, '必修', 5],
    ['高电压技术', 2, '限选', 6],
    ['电力系统继电保护', 3, '限选', 6],
    ['新能源发电技术', 2, '限选', 7],
    ['电力市场概论', 2, '限选', 7],
  ],
  aia: [
    ['离散数学', 3, '必修', 2],
    ['数据结构', 4, '必修', 3],
    ['人工智能导论', 3, '必修', 3],
    ['机器学习', 3, '必修', 4],
    ['自动控制原理', 4, '必修', 4],
    ['模式识别', 3, '必修', 5],
    ['深度学习', 3, '限选', 5],
    ['计算机视觉', 2, '限选', 6],
    ['自然语言处理', 2, '限选', 6],
    ['机器人学', 3, '限选', 6],
    ['强化学习', 2, '限选', 7],
    ['智能系统综合实践', 3, '实践', 7],
  ],
  mech: [
    ['工程制图', 3, '必修', 1],
    ['理论力学', 4, '必修', 2],
    ['材料力学', 4, '必修', 3],
    ['机械原理', 3, '必修', 4],
    ['机械设计', 4, '必修', 5],
    ['控制工程基础', 3, '必修', 5],
    ['制造技术基础', 3, '限选', 6],
    ['机电传动控制', 3, '限选', 6],
    ['现代设计方法', 2, '限选', 7],
    ['机器人技术基础', 2, '限选', 7],
  ],
};

const CATEGORY_ORDER: CourseCategory[] = ['必修', '限选', '任选', '实践'];

function sumCredits(courses: CurriculumCourse[], category: CourseCategory): number {
  return courses.filter((course) => course.category === category).reduce((sum, course) => sum + course.credits, 0);
}

/** 培养方案示例数据，由生成器拼出，结构和真实 JSON 一致；真实数据按学院拆文件后替换。 */
export function loadCurriculum(college: CollegeId): Curriculum {
  const available = Object.hasOwn(MAJOR, college);
  const rows = (available ? [...GENERAL, ...MAJOR[college]] : []).sort(
    (a, b) => a[3] - b[3] || CATEGORY_ORDER.indexOf(a[2]) - CATEGORY_ORDER.indexOf(b[2]),
  );
  const courses: CurriculumCourse[] = rows.map(([name, credits, category, semester], index) => ({
    code: `${college.toUpperCase()}-${semester}${String(index + 1).padStart(2, '0')}`,
    name,
    credits,
    category,
    semester,
  }));
  return {
    college,
    collegeName: collegeName(college),
    major: COLLEGES.find((item) => item.id === college)?.majors[0] ?? '',
    version: available ? '2023 版（示例数据）' : '暂无示例方案',
    sourceUrl: available ? `https://example.com/curriculum/${college}` : '',
    crawledAt: ANCHOR,
    categories: available ? [
      { name: '必修', requiredCredits: sumCredits(courses, '必修') },
      { name: '限选', requiredCredits: 8 },
      { name: '任选', requiredCredits: 6 },
      { name: '实践', requiredCredits: sumCredits(courses, '实践') },
    ] : [],
    courses,
  };
}
