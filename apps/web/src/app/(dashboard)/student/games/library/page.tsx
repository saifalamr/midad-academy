'use client';
import { useEffect, useState } from 'react';
import GameLibraryStitch from '@/components/game-city/GameLibraryStitch';
import { useGameCatalog } from '@/components/game-city/data';
export default function GameLibraryPage() {
  const { data, error } = useGameCatalog();
  const [worldId, setWorldId] = useState<string | undefined>();
  useEffect(() => { setWorldId(new URLSearchParams(window.location.search).get('world') || undefined); }, []);
  if (!data) return <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{error || 'جارٍ تحميل مكتبة الألعاب…'}</main>;
  return <GameLibraryStitch data={data} worldId={worldId} />;
}
