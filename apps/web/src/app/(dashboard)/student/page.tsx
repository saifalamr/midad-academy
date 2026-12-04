'use client';
import StudentHomeStitch from '@/components/student-stitch/StudentHomeStitch';
import { useStudentOverview } from '@/components/student-stitch/data';
export default function StudentHomePage() {
  const { data, error, loading, reload } = useStudentOverview();
  if (loading && !data) return <main className="student-stitch min-h-screen bg-light-surface p-8" dir="rtl" role="status">جارٍ تحميل واحة الطالب…</main>;
  if (error && !data) return <main className="student-stitch min-h-screen bg-light-surface p-8" dir="rtl" role="alert">{error} <button onClick={reload}>إعادة المحاولة</button></main>;
  return data ? <StudentHomeStitch data={data} /> : null;
}
