import { notFound } from 'next/navigation';
import { getLevel } from '@/content';
import { PlayWorkspace } from '@/components/workspaces/PlayWorkspace';

interface PlayLevelPageProps {
  params: Promise<{ chapter: string; levelId: string }>;
}

export default async function PlayLevelPage({ params }: PlayLevelPageProps) {
  const { chapter, levelId } = await params;
  const level = getLevel(chapter, levelId);

  if (!level) {
    notFound();
  }

  return <PlayWorkspace key={level.id} level={level} />;
}
