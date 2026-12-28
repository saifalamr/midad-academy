'use client';
import { useStudentLanguage, studentText, studentError } from '@/components/student-stitch/localization';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import GameIntroductionStitch from '@/components/game-city/GameIntroductionStitch';
import { useGameDetail } from '@/components/game-city/data';
export default function GameIntroductionPage() {
  const english = useStudentLanguage();
  const params = useParams<{ id: string }>();
  const { data, error } = useGameDetail(params.id);
  if (!data) return <main className="student-stitch p-gutter-lg" role={error ? 'alert' : 'status'}>{studentError(error, english) || studentText('جارٍ تحميل اللعبة…', english)}</main>;
  if (!data.unlocked) return <main className="student-stitch p-gutter-lg" role="alert">{data.timeLimited ? (english ? 'Daily play limit reached' : 'انتهى وقت اللعب اليومي') : studentText('هذه اللعبة تحتاج إلى دورة نشطة ومستوى معتمد.', english)} <Link prefetch={false} href="/student/games/worlds">{studentText('متطلبات الفتح', english)}</Link></main>;
  return <GameIntroductionStitch game={data} />;
}
