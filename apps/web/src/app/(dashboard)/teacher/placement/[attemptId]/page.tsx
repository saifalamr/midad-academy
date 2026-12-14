'use client';
import { useParams } from 'next/navigation';
import { PlacementWorkspace } from '@/components/teacher/TeacherBatchC';
export default function Page() {
  const { attemptId } = useParams<{ attemptId: string }>();
  return <PlacementWorkspace attemptId={attemptId} />;
}
