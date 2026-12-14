'use client';
import { useParams } from 'next/navigation';
import { TeacherCourseWorkspace } from '@/components/teacher/TeacherBatchA';
export default function Page() {
  const { courseId } = useParams<{ courseId: string }>();
  return <TeacherCourseWorkspace courseId={courseId} />;
}
