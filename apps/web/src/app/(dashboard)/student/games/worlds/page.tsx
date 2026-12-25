'use client';
import { useStudentLanguage, studentText, studentError } from '@/components/student-stitch/localization';
import WorldMapStitch from '@/components/game-city/WorldMapStitch';
import { useGameCatalog } from '@/components/game-city/data';
export default function GameWorldMapPage() {
  const english = useStudentLanguage();
  const { data, error } = useGameCatalog();
  if (!data) return <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{studentError(error, english) || studentText('جارٍ تحميل خريطة العوالم…', english)}</main>;
  return <WorldMapStitch data={data} />;
}
