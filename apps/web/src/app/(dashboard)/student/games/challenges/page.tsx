'use client';
import { useStudentLanguage, studentText, studentError } from '@/components/student-stitch/localization';
import { useGameCatalog } from '@/components/game-city/data';
import GameChallengesStitch from '@/components/game-city/GameChallengesStitch';
export default function GameChallengesPage() {
  const english = useStudentLanguage();
  const { data, error } = useGameCatalog(); return data ? <GameChallengesStitch catalog={data} /> : <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{studentError(error, english) || studentText('جارٍ تحميل التحديات…', english)}</main>; }
