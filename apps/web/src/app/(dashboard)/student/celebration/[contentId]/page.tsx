import LearningCelebrationStitch from '@/components/student-stitch/LearningCelebrationStitch';
export default async function StudentCelebrationPage({ params }: { params: Promise<{ contentId: string }> }) {
  const { contentId } = await params;
  return <LearningCelebrationStitch contentId={contentId} />;
}
