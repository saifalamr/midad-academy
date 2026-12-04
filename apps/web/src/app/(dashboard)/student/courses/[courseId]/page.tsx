'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import CourseWorkspaceStitch from '@/components/student-stitch/CourseWorkspaceStitch';
import { studentFetch, useStudentOverview, type StudentCourse } from '@/components/student-stitch/data';
export default function CourseWorkspacePage() {
  const { courseId } = useParams<{ courseId: string }>();
  const { data, error, loading, reload } = useStudentOverview();
  const [detail, setDetail] = useState<StudentCourse | null>(null);
  const [detailError, setDetailError] = useState('');
  useEffect(() => {
    studentFetch(`/courses/${courseId}`).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'الدورة غير متاحة');
      setDetail(body.data);
    }).catch(err => setDetailError(err.message));
  }, [courseId]);
  if (loading && !data) return <main className="student-stitch p-8" role="status">جارٍ تحميل الدورة…</main>;
  if ((error && !data) || detailError) return <main className="student-stitch p-8" role="alert">{error || detailError} <button onClick={reload}>إعادة المحاولة</button></main>;
  const course = data?.courses.find(item => item.id === courseId);
  return course && data && detail ? <CourseWorkspaceStitch data={data} course={{ ...course, contents: detail.contents }} /> : <main className="student-stitch p-8" role="status">جارٍ تحميل محتوى الدورة…</main>;
}
