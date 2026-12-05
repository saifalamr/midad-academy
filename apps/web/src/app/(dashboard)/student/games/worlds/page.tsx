'use client';
import WorldMapStitch from '@/components/game-city/WorldMapStitch';
import { useGameCatalog } from '@/components/game-city/data';
export default function GameWorldMapPage() {
  const { data, error } = useGameCatalog();
  if (!data) return <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{error || 'جارٍ تحميل خريطة العوالم…'}</main>;
  return <WorldMapStitch data={data} />;
}
