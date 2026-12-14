'use client';
import { useParams, useSearchParams } from 'next/navigation';
import { TeacherStudentProfile } from '@/components/teacher/TeacherBatchA';
export default function Page() {
  const { studentId } = useParams<{ studentId: string }>();
  const courseId = useSearchParams().get('courseId') ?? undefined;
  return <TeacherStudentProfile studentId={studentId} courseId={courseId} />;
}
