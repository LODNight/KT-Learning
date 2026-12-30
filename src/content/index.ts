import type { ChapterMeta, LessonSpec, LevelSpec } from '@/types/content';
import { CHAPTERS } from './chapters';
import { CH1_LESSONS } from './lessons/ch1';
import { CH2_LESSONS } from './lessons/ch2';
import { CH3_LESSONS } from './lessons/ch3';
import { CH4_LESSONS } from './lessons/ch4';
import { CH5_LESSONS } from './lessons/ch5';
import { CH6_LESSONS } from './lessons/ch6';
import { CH7_LESSONS } from './lessons/ch7';
import { CH8_LESSONS } from './lessons/ch8';
import { CH9_LESSONS } from './lessons/ch9';
import { CH10_LESSONS } from './lessons/ch10';
import { CH1_LEVELS } from './levels/ch1';
import { CH2_LEVELS } from './levels/ch2';
import { CH3_LEVELS } from './levels/ch3';
import { CH4_LEVELS } from './levels/ch4';
import { CH5_LEVELS } from './levels/ch5';
import { CH6_LEVELS } from './levels/ch6';
import { CH7_LEVELS } from './levels/ch7';
import { CH8_LEVELS } from './levels/ch8';
import { CH9_LEVELS } from './levels/ch9';
import { CH10_LEVELS } from './levels/ch10';

export { CHAPTERS };

export const LESSONS: LessonSpec[] = [
  ...CH1_LESSONS,
  ...CH2_LESSONS,
  ...CH3_LESSONS,
  ...CH4_LESSONS,
  ...CH5_LESSONS,
  ...CH6_LESSONS,
  ...CH7_LESSONS,
  ...CH8_LESSONS,
  ...CH9_LESSONS,
  ...CH10_LESSONS,
];

export const LEVELS: LevelSpec[] = [
  ...CH1_LEVELS,
  ...CH2_LEVELS,
  ...CH3_LEVELS,
  ...CH4_LEVELS,
  ...CH5_LEVELS,
  ...CH6_LEVELS,
  ...CH7_LEVELS,
  ...CH8_LEVELS,
  ...CH9_LEVELS,
  ...CH10_LEVELS,
];

export function getChapter(chapterId: string): ChapterMeta | undefined {
  return CHAPTERS.find((chapter) => chapter.id === chapterId);
}

export function getLesson(chapterId: string, lessonId: string): LessonSpec | undefined {
  return LESSONS.find(
    (lesson) => lesson.chapterId === chapterId && lesson.id === lessonId
  );
}

export function getLevel(chapterId: string, levelId: string): LevelSpec | undefined {
  return LEVELS.find(
    (level) => level.chapterId === chapterId && level.id === levelId
  );
}

export function getLessonsByChapter(chapterId: string): LessonSpec[] {
  return LESSONS.filter((lesson) => lesson.chapterId === chapterId).sort(
    (a, b) => a.order - b.order
  );
}

export function getLevelsByChapter(chapterId: string): LevelSpec[] {
  return LEVELS.filter((level) => level.chapterId === chapterId).sort(
    (a, b) => a.order - b.order
  );
}
