import { LESSONS } from '@/content';
import { LESSON_GUIDES } from '@/content/lessonGuides';
import { LearnHubClient } from '@/components/workspaces/LearnHubClient';

export default function LearnPage() {
  return <LearnHubClient lessons={LESSONS} guides={LESSON_GUIDES} />;
}
