'use client';
import { useSearchParams } from 'next/navigation';
import { HomeworkCreation } from '@/components/teacher/TeacherBatchB';
export default function Page() { const sessionId = useSearchParams().get('sessionId') ?? undefined; return <HomeworkCreation initialSessionId={sessionId} />; }
