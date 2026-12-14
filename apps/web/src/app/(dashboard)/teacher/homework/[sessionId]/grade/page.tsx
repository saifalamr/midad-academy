'use client';
import { useParams, useSearchParams } from 'next/navigation';
import { HomeworkGrading } from '@/components/teacher/TeacherBatchB';
export default function Page() { const { sessionId } = useParams<{ sessionId: string }>(); const submissionId = useSearchParams().get('submissionId') ?? ''; return <HomeworkGrading sessionId={sessionId} submissionId={submissionId} />; }
