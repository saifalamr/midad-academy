'use client';
import LearningJourneyStitch from '@/components/student-stitch/LearningJourneyStitch';
import { useStudentOverview } from '@/components/student-stitch/data';
export default function LearningJourneyPage() {
  const { data, error, loading, reload } = useStudentOverview();
  if (loading && !data) return <main className="student-stitch p-8" role="status">جارٍ تحميل رحلة التعلم…</main>;
  if (error && !data) return <main className="student-stitch p-8" role="alert">{error} <button onClick={reload}>إعادة المحاولة</button></main>;
  return data ? <LearningJourneyStitch data={data} /> : null;
}
