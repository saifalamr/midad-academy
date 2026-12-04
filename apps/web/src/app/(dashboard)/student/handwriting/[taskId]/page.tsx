import HandwritingPracticeStitch from '@/components/student-stitch/HandwritingPracticeStitch';
export default async function HandwritingPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await params;
  return <HandwritingPracticeStitch taskId={taskId} />;
}
