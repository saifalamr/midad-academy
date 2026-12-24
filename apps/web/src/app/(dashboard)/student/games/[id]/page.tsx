'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import GameIntroductionStitch from '@/components/game-city/GameIntroductionStitch';
import { useGameDetail } from '@/components/game-city/data';
export default function GameIntroductionPage() {
  const params = useParams<{ id: string }>();
  const { data, error } = useGameDetail(params.id);
  if (!data) return <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{error || 'جارٍ تحميل اللعبة…'}</main>;
  if (!data.unlocked) return <main className="student-stitch p-gutter-lg" role="alert">هذه اللعبة تحتاج إلى دورة نشطة ومستوى معتمد. <Link prefetch={false} href="/student/games/worlds">متطلبات الفتح</Link></main>;
  return <GameIntroductionStitch game={data} />;
}
