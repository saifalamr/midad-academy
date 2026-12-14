'use client';
import { useParams } from 'next/navigation';
import { HandwritingAssessment } from '@/components/teacher/TeacherBatchC';
export default function Page() {
  const { attemptId } = useParams<{ attemptId: string }>();
  return <HandwritingAssessment attemptId={attemptId} />;
}
