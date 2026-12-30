import { notFound } from 'next/navigation';
import {
  LEVELS,
  getChapter,
  getLevel,
  getLevelsByChapter,
} from '@/content';
import { PlayWorkspace } from '@/components/workspaces/PlayWorkspace';

interface PlayLevelPageProps {
  params: Promise<{ chapter: string; levelId: string }>;
}

export function generateStaticParams() {
  return LEVELS.map((level) => ({
    chapter: level.chapterId,
    levelId: level.id,
  }));
}

export default async function PlayLevelPage({ params }: PlayLevelPageProps) {
  const { chapter: chapterId, levelId } = await params;
  const level = getLevel(chapterId, levelId);

  if (!level) {
    notFound();
  }

  const chapter = getChapter(level.chapterId);
  const chapterLevels = getLevelsByChapter(level.chapterId);
  const localIdx = chapterLevels.findIndex((item) => item.id === level.id);
  let nextLevelHref: string | null = null;
  if (localIdx >= 0 && localIdx + 1 < chapterLevels.length) {
    const next = chapterLevels[localIdx + 1];
    nextLevelHref = `/play/${next.chapterId}/${next.id}`;
  } else {
    const globalIdx = LEVELS.findIndex((item) => item.id === level.id);
    if (globalIdx >= 0 && globalIdx + 1 < LEVELS.length) {
      const next = LEVELS[globalIdx + 1];
      nextLevelHref = `/play/${next.chapterId}/${next.id}`;
    }
  }

  return (
    <PlayWorkspace
      key={level.id}
      level={level}
      chapter={chapter}
      nextLevelHref={nextLevelHref}
    />
  );
}
