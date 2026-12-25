'use client';
import { useStudentLanguage, studentText, studentError } from '@/components/student-stitch/localization';
import { useEffect, useState } from 'react';
import GameLibraryStitch from '@/components/game-city/GameLibraryStitch';
import { useGameCatalog } from '@/components/game-city/data';
export default function GameLibraryPage() {
  const english = useStudentLanguage();
  const { data, error } = useGameCatalog();
  const [worldId, setWorldId] = useState<string | undefined>();
  useEffect(() => { setWorldId(new URLSearchParams(window.location.search).get('world') || undefined); }, []);
  if (!data) return <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{studentError(error, english) || studentText('جارٍ تحميل مكتبة الألعاب…', english)}</main>;
  return <GameLibraryStitch data={data} worldId={worldId} />;
}
