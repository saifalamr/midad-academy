'use client';
import { useSearchParams } from 'next/navigation';
import { EducationalGameLibrary, TeacherSessionPicker } from '@/components/teacher/TeacherBatchB';
export default function Page() {
  const sessionId = useSearchParams().get('sessionId');
  return sessionId ? (
    <EducationalGameLibrary sessionId={sessionId} />
  ) : (
    <TeacherSessionPicker kind="games" />
  );
}
