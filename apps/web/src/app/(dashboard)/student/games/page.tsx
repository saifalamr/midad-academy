'use client';
import { useStudentLanguage, studentText, studentError } from '@/components/student-stitch/localization';
import GameCityHomeStitch from '@/components/game-city/GameCityHomeStitch';
import { useGameCatalog } from '@/components/game-city/data';
export default function GameCityHomePage() {
  const english = useStudentLanguage();
  const { data, error } = useGameCatalog();
  if (!data) return <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{studentError(error, english) || studentText('جارٍ تحميل مدينة الألعاب…', english)}</main>;
  return <GameCityHomeStitch data={data} />;
}
