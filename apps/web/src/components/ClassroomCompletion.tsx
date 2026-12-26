'use client';
import { useClassroomLabels } from '@/components/classroom-labels';

import MidadLogo from '@/components/MidadLogo';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { API_URL } from '@/lib/config';

function authFetch(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
  return fetch(`${API_URL}${path}`, { ...options, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } });
}

type Completion = { id: string; title: string; startedAt: string | null; endedAt: string | null; activities?: string[]; rewards?: { xp: number; coins: number; coursePoints: number }; homework?: { title: string; dueAt: string | null } | null; next?: { title: string; scheduledAt: string } | null; attendanceCount?: number; gameAverage?: number | null; activityCount?: number; students?: { id: string; name: string; attended: boolean; games: { score: number; maxScore: number }[] }[] };

export default function ClassroomCompletion({ courseId, role }: { courseId: string; role: 'student' | 'teacher' }) {
  const { ui, dir, language, problem, count } = useClassroomLabels();
  const [data, setData] = useState<Completion | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    authFetch(`/api/sessions/completion/${encodeURIComponent(courseId)}`, { cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('No verified completion');
        const result = await response.json();
        if (active) setData(result.data);
      }).catch(() => { if (active) setError('لا يوجد ملخص موثّق متاح لهذه الحصة بعد.'); });
    return () => { active = false; };
  }, [courseId]);
  const card = 'bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-md border border-light-outline-variant/50';
  const text = 'font-title text-title-md text-primary-navy dark:text-dark-on-surface';
  if (role === 'student') return <main dir={dir} className="midad min-h-screen bg-light-surface dark:bg-dark-surface flex items-center justify-center p-page-margin lg:p-gutter-xl"><section className={`${card} w-full max-w-[820px] !p-gutter-xl flex flex-col items-center text-center gap-gutter-lg`}>
    <Image width={1200} height={896} sizes="144px" loading="eager" src="/stitch/celebration_mascot.png" alt={ui("احتفال مداد")} className="w-36 h-36 rounded-2xl object-cover" />
    <div><span className="px-gutter-md py-1 rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm">{ui("أحسنت يا بطل!")}</span><h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface mt-2">{data ? `${ui("أتممت حصة «")}${data.title}${ui("» بنجاح!")}` : ui('انتهت الحصة')}</h1></div>
    {error && <p role="status">{problem(error)}</p>}
    {data && <><div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md w-full">
      <div className="p-gutter-md rounded-2xl bg-pastel-mint text-on-pastel-mint"><span className="font-label text-label-sm">{ui("نقاط الخبرة المكتسبة")}</span><p className="font-headline text-headline-md tabular-nums mt-1"><bdi dir="ltr">+{count(data.rewards?.xp ?? 0)} XP</bdi></p></div>
      <div className="p-gutter-md rounded-2xl bg-pastel-butter text-on-pastel-butter"><span className="font-label text-label-sm">{ui("عملات مداد")}</span><p className="font-headline text-headline-md tabular-nums mt-1"><bdi dir="ltr">+{count(data.rewards?.coins ?? 0)}</bdi> {ui("عملة")}</p></div>
      <div className="p-gutter-md rounded-2xl bg-soft-blue text-primary-navy"><span className="font-label text-label-sm">{ui("نقاط الدورة")}</span><p className="font-headline text-headline-md tabular-nums mt-1"><bdi dir="ltr">+{count(data.rewards?.coursePoints ?? 0)}</bdi></p></div>
    </div><div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md w-full text-start">
      <div className="p-gutter-md rounded-xl bg-soft-canvas"><h2 className={text}>{ui("الأنشطة المكتملة")}</h2><p className="font-body text-body-md mt-1">{data.activities?.length ? data.activities.join(language === 'ar' ? '، ' : ', ') : ui('لا توجد أنشطة مكتملة مسجّلة.')}</p></div>
      <div className="p-gutter-md rounded-xl bg-warm-cream"><h2 className={text}>{ui("الواجب المسند")}</h2><p className="font-body text-body-md mt-1">{data.homework?.title ?? ui('لا يوجد واجب منشور لهذه الحصة.')}</p></div>
      <div className="p-gutter-md rounded-xl bg-soft-canvas"><h2 className={text}>{ui("الحصة القادمة")}</h2><p className="font-body text-body-md mt-1">{data.next ? `${data.next.title} • ${new Date(data.next.scheduledAt).toLocaleString(language)}` : ui('لم تُحدّد حصة قادمة بعد.')}</p></div>
    </div></>}
    <Link href="/student" className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-title text-title-md flex items-center">{ui("العودة إلى لوحة الطالب")}</Link>
  </section></main>;
  return <div dir={dir} className="midad min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body flex flex-col"><header className="bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40"><div className="max-w-[1240px] mx-auto px-page-margin lg:px-gutter-lg h-16 flex items-center justify-between gap-gutter-sm"><div className="flex items-center gap-gutter-sm"><MidadLogo className="h-9 w-auto" /><h1 className={text}>{ui("ملخص المعلم بعد الحصة")}</h1></div><Link href="/teacher" className="min-h-10 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm flex items-center">{ui("العودة للوحة المعلم")}</Link></div></header>
    <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">{error && <p role="status">{problem(error)}</p>}{data && <><section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
      {[[ui('مدة الحصة'), data.startedAt && data.endedAt ? `${count(Math.max(0, Math.round((new Date(data.endedAt).getTime() - new Date(data.startedAt).getTime()) / 60000)))} ${ui("دقيقة")}` : '—'], [ui('الحضور'), `${count(data.attendanceCount ?? 0)} ${ui("حاضرون")}`], [ui('نتائج الألعاب'), data.gameAverage == null ? ui('لا نتائج مكتملة') : `${ui("متوسط")} ${count(data.gameAverage)}%`], [ui('الأنشطة المكتملة'), `${count(data.activityCount ?? 0)} ${ui("أنشطة")}`]].map(([label, value]) => <div key={label} className={card}><span className="font-label text-label-sm text-light-on-surface-variant">{label}</span><p className="font-title text-title-lg text-primary-navy tabular-nums mt-1">{value}</p></div>)}
    </section><section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch"><div className={`${card} lg:col-span-6 !p-gutter-lg flex flex-col gap-gutter-md`}><h2 className="font-title text-title-lg text-primary-navy">{ui("أداء الطلاب الفردي")}</h2><div className="flex flex-col gap-gutter-sm">{data.students?.length ? data.students.map(student => <div key={student.id} className="p-gutter-md rounded-xl bg-soft-canvas flex items-center justify-between"><div><p className={text}>{student.name}</p><p className="font-label text-label-sm text-light-on-surface-variant">{student.attended ? ui('حضر الحصة') : ui('لم يُوثّق حضوره')}{student.games.length ? ` • ${student.games.map(game => `${count(game.score)}/${count(game.maxScore)}`).join(language === 'ar' ? '، ' : ', ')}` : ''}</p></div></div>) : <p>{ui("لا توجد مشاركة موثّقة.")}</p>}</div></div><div className={`${card} lg:col-span-6 !p-gutter-lg flex flex-col gap-gutter-md justify-between`}><div className="flex flex-col gap-gutter-sm"><h2 className="font-title text-title-lg text-primary-navy">{ui("تقييم الحصة وتقرير ولي الأمر")}</h2><p className="w-full rounded-xl bg-soft-canvas border border-light-outline-variant/60 font-body text-body-md text-primary-navy p-gutter-md">{ui("تُكتب تقارير الطلاب وتُنشر من مساحة تقارير المعلم بعد مراجعة البيانات الموثّقة.")}</p></div><div className="flex flex-wrap gap-gutter-sm"><Link href="/teacher/homework" className="flex-1 min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm flex items-center justify-center">{ui("إسناد واجب منزلي")}</Link><Link href={`/teacher/reports?course=${encodeURIComponent(courseId)}`} className="flex-1 min-h-11 px-gutter-md rounded-full bg-primary-gold text-deep-navy font-label text-label-lg flex items-center justify-center">{ui("فتح تقارير أولياء الأمور")}</Link></div></div></section></>}</main>
  </div>;
}
