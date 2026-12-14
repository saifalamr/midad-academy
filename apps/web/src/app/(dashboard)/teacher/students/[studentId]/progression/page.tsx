'use client';
import { useParams } from 'next/navigation';
import { LevelProgression } from '@/components/teacher/TeacherBatchC';
export default function Page() {
  const { studentId } = useParams<{ studentId: string }>();
  return <LevelProgression studentId={studentId} />;
}
