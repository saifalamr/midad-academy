'use client';
import { useStudentLanguage, studentText, studentError } from '@/components/student-stitch/localization';
import { useParams } from 'next/navigation';
import LockedWorldStitch from '@/components/game-city/LockedWorldStitch';
import { useGameCatalog } from '@/components/game-city/data';
export default function LockedWorldPage() {
  const english = useStudentLanguage();
  const { id } = useParams<{ id: string }>();
  const { data, error } = useGameCatalog();
  if (error) return <p role="alert">{studentError(error, english)}</p>;
  if (!data) return <p role="status">{studentText('جارٍ التحميل…', english)}</p>;
  return <LockedWorldStitch data={data} worldId={id} />;
}
