'use client';
import { useParams } from 'next/navigation';
import LockedWorldStitch from '@/components/game-city/LockedWorldStitch';
import { useGameCatalog } from '@/components/game-city/data';
export default function LockedWorldPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useGameCatalog();
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">جارٍ التحميل…</p>;
  return <LockedWorldStitch data={data} worldId={id} />;
}
