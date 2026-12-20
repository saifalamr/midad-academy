'use client';
import { useParams } from 'next/navigation';
import { Shell } from '@/components/teacher/TeacherBatchA';
import WritingExercise from '@/app/(dashboard)/writing/[id]/page';

export default function TeacherWritingTaskPage() {
  const { taskId } = useParams<{ taskId: string }>();
  return <Shell active="content" contextual={{ title: 'مراجعة تمرين الكتابة', back: '/teacher/homework', backLabel: 'الواجبات' }}>
    <div className="w-full max-w-[1040px] mx-auto px-page-margin lg:px-gutter-xl pb-28">
      <WritingExercise params={Promise.resolve({ id: taskId })} />
    </div>
  </Shell>;
}
