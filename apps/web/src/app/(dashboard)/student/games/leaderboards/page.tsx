'use client';
import { useGameCatalog } from '@/components/game-city/data';
import GameLeaderboardsStitch from '@/components/game-city/GameLeaderboardsStitch';
export default function GameLeaderboardsPage() { const { data, error } = useGameCatalog(); return data ? <GameLeaderboardsStitch catalog={data} /> : <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{error || 'جارٍ تحميل المتصدرين…'}</main>; }
