'use client';
import { useStudentLanguage, studentText, studentError } from '@/components/student-stitch/localization';
import { useGameCatalog } from '@/components/game-city/data';
import GameLeaderboardsStitch from '@/components/game-city/GameLeaderboardsStitch';
export default function GameLeaderboardsPage() {
  const english = useStudentLanguage();
  const { data, error } = useGameCatalog(); return data ? <GameLeaderboardsStitch catalog={data} /> : <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{studentError(error, english) || studentText('جارٍ تحميل المتصدرين…', english)}</main>; }
