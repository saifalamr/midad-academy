'use client';
import { useParams } from 'next/navigation';
import { LessonPreparation } from '@/components/teacher/TeacherBatchB';
export default function Page() { const { sessionId } = useParams<{ sessionId: string }>(); return <LessonPreparation sessionId={sessionId} />; }
