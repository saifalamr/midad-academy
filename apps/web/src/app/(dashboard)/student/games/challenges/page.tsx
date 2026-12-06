'use client';
import { useGameCatalog } from '@/components/game-city/data';
import GameChallengesStitch from '@/components/game-city/GameChallengesStitch';
export default function GameChallengesPage() { const { data, error } = useGameCatalog(); return data ? <GameChallengesStitch catalog={data} /> : <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{error || 'جارٍ تحميل التحديات…'}</main>; }
