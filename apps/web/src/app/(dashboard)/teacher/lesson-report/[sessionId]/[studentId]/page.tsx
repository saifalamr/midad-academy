'use client';
import { useParams } from 'next/navigation';
import { LessonReport } from '@/components/teacher/TeacherBatchC';
export default function Page() {
  const { sessionId, studentId } = useParams<{ sessionId: string; studentId: string }>();
  return <LessonReport sessionId={sessionId} studentId={studentId} />;
}
