'use client';
import { useSearchParams } from 'next/navigation';
import {
  EducationalContentLibrary,
  TeacherSessionPicker,
} from '@/components/teacher/TeacherBatchB';
export default function Page() {
  const sessionId = useSearchParams().get('sessionId');
  return sessionId ? (
    <EducationalContentLibrary sessionId={sessionId} />
  ) : (
    <TeacherSessionPicker kind="library" />
  );
}
