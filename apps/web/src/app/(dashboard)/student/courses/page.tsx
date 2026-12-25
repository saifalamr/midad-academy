'use client';
import { useStudentLanguage, studentText, studentError } from '@/components/student-stitch/localization';
import MyCoursesStitch from '@/components/student-stitch/MyCoursesStitch';
import { useStudentOverview } from '@/components/student-stitch/data';
export default function MyCoursesPage() {
  const english = useStudentLanguage();
  const { data, error, loading, reload } = useStudentOverview();
  if (loading && !data) return <main className="student-stitch p-8" role="status">{studentText('جارٍ تحميل الدورات…', english)}</main>;
  if (error && !data) return <main className="student-stitch p-8" role="alert">{studentError(error, english)} <button onClick={reload}>{studentText('إعادة المحاولة', english)}</button></main>;
  return data ? <MyCoursesStitch data={data} /> : null;
}
