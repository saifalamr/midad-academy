'use client';
import { useStudentLanguage, studentText, studentError } from '@/components/student-stitch/localization';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import CourseWorkspaceStitch from '@/components/student-stitch/CourseWorkspaceStitch';
import { studentFetch, useStudentOverview, type StudentCourse } from '@/components/student-stitch/data';
export default function CourseWorkspacePage() {
  const english = useStudentLanguage();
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
  if (loading && !data) return <main className="student-stitch p-8" role="status">{studentText('جارٍ تحميل الدورة…', english)}</main>;
  if ((error && !data) || detailError) return <main className="student-stitch p-8" role="alert">{studentError(error || detailError, english)} <button onClick={reload}>{studentText('إعادة المحاولة', english)}</button></main>;
  const course = data?.courses.find(item => item.id === courseId);
  return course && data && detail ? <CourseWorkspaceStitch data={data} course={{ ...course, contents: detail.contents }} /> : <main className="student-stitch p-8" role="status">{studentText('جارٍ تحميل محتوى الدورة…', english)}</main>;
}
