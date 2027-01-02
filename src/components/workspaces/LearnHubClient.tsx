'use client';

import React, { useMemo, useState } from 'react';
import { CHAPTERS, getLevelCatalogByChapter } from '@/content/catalog';
import { useProgressStore } from '@/store/useProgressStore';
import type { LessonGuide, LessonSpec } from '@/types/content';
import { LearnWorkspace } from './LearnWorkspace';

export interface LearnHubClientProps {
  lessons: LessonSpec[];
  guides: Record<string, LessonGuide>;
}

export function LearnHubClient({ lessons, guides }: LearnHubClientProps) {
  const progress = useProgressStore((state) => state.progress);
  const [pickedLessonId, setPickedLessonId] = useState<string | null>(null);

  const autoLessonId = useMemo(
    () =>
      lessons.find((l) => !progress[l.id]?.completed)?.id ??
      lessons[0]?.id ??
      '',
    [lessons, progress]
  );

  const activeLesson = useMemo(
    () =>
      lessons.find((l) => l.id === (pickedLessonId ?? autoLessonId)) ??
      lessons[0],
    [lessons, pickedLessonId, autoLessonId]
  );

  const chapter = useMemo(
    () => CHAPTERS.find((c) => c.id === activeLesson.chapterId),
    [activeLesson.chapterId]
  );

  const nextLessonHref = useMemo(() => {
    const idx = lessons.findIndex((l) => l.id === activeLesson.id);
    if (idx < 0 || idx + 1 >= lessons.length) return null;
    const next = lessons[idx + 1];
    return {
      href: `/learn/${next.chapterId}/${next.id}`,
      label:
        next.chapterId === activeLesson.chapterId
          ? 'Bài tiếp theo'
          : 'Sang chương tiếp',
    };
  }, [lessons, activeLesson]);

  const nextLevelHref = useMemo(() => {
    const levels = getLevelCatalogByChapter(activeLesson.chapterId);
    const target = activeLesson.nextLevelId
      ? levels.find((lv) => lv.id === activeLesson.nextLevelId)
      : levels[0];
    return target ? `/play/${target.chapterId}/${target.id}` : null;
  }, [activeLesson]);

  return (
    <LearnWorkspace
      key={activeLesson.id}
      lesson={activeLesson}
      chapter={chapter}
      guide={guides[activeLesson.id]}
      nextLessonHref={nextLessonHref}
      nextLevelHref={nextLevelHref}
      onSelectLesson={(lessonId) => setPickedLessonId(lessonId)}
    />
  );
}
