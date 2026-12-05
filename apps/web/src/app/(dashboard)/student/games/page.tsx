'use client';
import GameCityHomeStitch from '@/components/game-city/GameCityHomeStitch';
import { useGameCatalog } from '@/components/game-city/data';
export default function GameCityHomePage() {
  const { data, error } = useGameCatalog();
  if (!data) return <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{error || 'جارٍ تحميل مدينة الألعاب…'}</main>;
  return <GameCityHomeStitch data={data} />;
}
