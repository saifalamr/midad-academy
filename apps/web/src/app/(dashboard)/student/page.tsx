'use client';
import { useStudentLanguage, studentText, studentError } from '@/components/student-stitch/localization';
import StudentHomeStitch from '@/components/student-stitch/StudentHomeStitch';
import { useStudentOverview } from '@/components/student-stitch/data';
export default function StudentHomePage() {
  const english = useStudentLanguage();
  const { data, error, loading, reload } = useStudentOverview();
  if (loading && !data) return <main className="student-stitch min-h-screen bg-light-surface p-8" dir={english ? 'ltr' : 'rtl'} role="status">{studentText('جارٍ تحميل واحة الطالب…', english)}</main>;
  if (error && !data) return <main className="student-stitch min-h-screen bg-light-surface p-8" dir={english ? 'ltr' : 'rtl'} role="alert">{studentError(error, english)} <button onClick={reload}>{studentText('إعادة المحاولة', english)}</button></main>;
  return data ? <StudentHomeStitch data={data} /> : null;
}
