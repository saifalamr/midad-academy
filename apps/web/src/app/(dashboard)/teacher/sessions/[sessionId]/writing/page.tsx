'use client';
import { useParams } from 'next/navigation';
import { Shell } from '@/components/teacher/TeacherBatchA';
import WritingSession from '@/app/(dashboard)/sessions/[id]/writing/page';

export default function TeacherSessionWritingPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  return <Shell active="content" contextual={{ title: 'أنشطة الكتابة', back: '/teacher/homework/new', backLabel: 'إنشاء واجب' }}>
    <div className="w-full max-w-[1040px] mx-auto px-page-margin lg:px-gutter-xl pb-28">
      <WritingSession params={Promise.resolve({ id: sessionId })} />
    </div>
  </Shell>;
}
