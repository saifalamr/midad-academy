'use client';
import MyCoursesStitch from '@/components/student-stitch/MyCoursesStitch';
import { useStudentOverview } from '@/components/student-stitch/data';
export default function MyCoursesPage() {
  const { data, error, loading, reload } = useStudentOverview();
  if (loading && !data) return <main className="student-stitch p-8" role="status">جارٍ تحميل الدورات…</main>;
  if (error && !data) return <main className="student-stitch p-8" role="alert">{error} <button onClick={reload}>إعادة المحاولة</button></main>;
  return data ? <MyCoursesStitch data={data} /> : null;
}
