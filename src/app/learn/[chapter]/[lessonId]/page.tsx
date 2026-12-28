import { notFound } from 'next/navigation';
import { getLesson } from '@/content';
import { LearnWorkspace } from '@/components/workspaces/LearnWorkspace';

interface LearnLessonPageProps {
  params: Promise<{ chapter: string; lessonId: string }>;
}

export default async function LearnLessonPage({ params }: LearnLessonPageProps) {
  const { chapter, lessonId } = await params;
  const lesson = getLesson(chapter, lessonId);

  if (!lesson) {
    notFound();
  }

  return <LearnWorkspace key={lesson.id} lesson={lesson} />;
}
