'use client';
import { useParams } from 'next/navigation';
import { EducationalContentLibrary } from '@/components/teacher/TeacherBatchB';
export default function TeacherSessionMaterials() {
  const { sessionId } = useParams<{ sessionId: string }>();
  return <EducationalContentLibrary sessionId={sessionId} />;
}
