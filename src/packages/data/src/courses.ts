import { currentSemester } from '@hustorbit/rules';
import type { CourseRecord, Profile } from '@hustorbit/rules';
import { loadCurriculum } from './curricula';

function hash(text: string): number {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return ((value >>> 0) % 1000) / 1000;
}

/**
 * 模拟「连上冰岩后」读到的课表和成绩：按培养方案生成，已修学期给分，本学期在修不给分。
 * 成绩是按课程代码哈希出来的示例值，不是真实数据。
 */
export function loadCourses(profile: Profile): CourseRecord[] {
  const curriculum = loadCurriculum(profile.college);
  const current = currentSemester(profile.grade);
  return curriculum.courses
    .filter((course) => course.semester <= current)
    .map((course) => {
      const inProgress = course.semester === current;
      const random = hash(`${profile.college}:${course.code}`);
      const score = inProgress ? null : random < 0.06 ? 55 + Math.round(random * 50) : 70 + Math.round(random * 25);
      return {
        id: `${profile.college}-${course.code}`,
        code: course.code,
        name: course.name,
        credits: course.credits,
        category: course.category,
        semester: course.semester,
        status: inProgress ? 'in_progress' : 'completed',
        score,
        evaluationUrl: `https://open.bingyan.net/courses?code=${course.code}`,
        wikiUrl: `https://1037wiki.com/course/${course.code}`,
        source: 'bingyan',
      };
    });
}
