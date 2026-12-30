import { notFound } from 'next/navigation';
import {
  LESSONS,
  LEVELS,
  getChapter,
  getLesson,
  getLessonsByChapter,
} from '@/content';
import { getLessonGuide } from '@/content/lessonGuides';
import { LearnWorkspace } from '@/components/workspaces/LearnWorkspace';

interface LearnLessonPageProps {
  params: Promise<{ chapter: string; lessonId: string }>;
}

export function generateStaticParams() {
  return LESSONS.map((lesson) => ({
    chapter: lesson.chapterId,
    lessonId: lesson.id,
  }));
}

export default async function LearnLessonPage({ params }: LearnLessonPageProps) {
  const { chapter: chapterId, lessonId } = await params;
  const lesson = getLesson(chapterId, lessonId);

  if (!lesson) {
    notFound();
  }

  const chapter = getChapter(lesson.chapterId);

  const chapterLessons = getLessonsByChapter(lesson.chapterId);
  const localIdx = chapterLessons.findIndex((item) => item.id === lesson.id);
  let nextLessonHref: { href: string; label: string } | null = null;
  if (localIdx >= 0 && localIdx + 1 < chapterLessons.length) {
    const next = chapterLessons[localIdx + 1];
    nextLessonHref = { href: `/learn/${next.chapterId}/${next.id}`, label: 'Bài tiếp theo' };
  } else {
    const globalIdx = LESSONS.findIndex((item) => item.id === lesson.id);
    if (globalIdx >= 0 && globalIdx + 1 < LESSONS.length) {
      const next = LESSONS[globalIdx + 1];
      nextLessonHref = { href: `/learn/${next.chapterId}/${next.id}`, label: 'Sang chương tiếp' };
    }
  }

  const targetLevel = lesson.nextLevelId
    ? LEVELS.find((lvl) => lvl.id === lesson.nextLevelId)
    : undefined;
  const nextLevelHref = targetLevel ? `/play/${targetLevel.chapterId}/${targetLevel.id}` : null;

  const guide = getLessonGuide(lesson.id);

  return (
    <LearnWorkspace
      key={lesson.id}
      lesson={lesson}
      chapter={chapter}
      guide={guide}
      nextLessonHref={nextLessonHref}
      nextLevelHref={nextLevelHref}
    />
  );
}
