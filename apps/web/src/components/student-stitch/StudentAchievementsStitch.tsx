'use client';
import Image from 'next/image';
import React, { useEffect, useState } from 'react';
import { StudentChrome } from './StudentChrome';
import { studentFetch, useStudentOverview } from './data';
import { studentText, studentError, localizeStudent, useStudentLanguage } from './localization';
import './student-stitch.css';

type Badge = { id: string; name: string; description: string; iconUrl: string; earnedAt: string | null };
export default function StudentAchievementsStitch() {
  const { data, error: overviewError } = useStudentOverview();
  const [badges, setBadges] = useState<Badge[] | null>(null);
  const [filter, setFilter] = useState<'all' | 'earned' | 'locked'>('all');
  const [error, setError] = useState('');
  const english = useStudentLanguage();
  useEffect(() => { studentFetch('/achievements').then(async (response) => { const json = await response.json(); if (!response.ok) throw new Error(json.error || 'تعذر تحميل الأوسمة'); setBadges(json.data); }).catch((reason) => setError(reason.message)); }, []);
  if (!data) return <main className="student-stitch p-gutter-lg" role="status">{studentError(overviewError, english) || studentText('جارٍ تحميل الأوسمة…', english)}</main>;
  if (!badges) return <StudentChrome data={data}><main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg" role={error ? 'alert' : 'status'}>{studentError(error, english) || (english ? 'Loading badges…' : 'جارٍ تحميل الأوسمة…')}</main></StudentChrome>;
  const catalog = badges;
  const earned = catalog.filter((badge) => badge.earnedAt);
  const latest = [...earned].sort((a, b) => new Date(b.earnedAt!).getTime() - new Date(a.earnedAt!).getTime())[0];
  const visible = catalog.filter((badge) => filter === 'all' || (filter === 'earned' ? !!badge.earnedAt : !badge.earnedAt));
  const ui = <StudentChrome data={data}><main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-[116px] lg:pb-section-sm flex flex-col gap-gutter-xl">
    {error && <p role="alert">{studentError(error, english)}</p>}
    <section className="bg-pastel-lavender text-on-pastel-lavender rounded-2xl p-gutter-lg lg:p-gutter-xl border border-on-pastel-lavender/15 flex flex-col md:flex-row items-center justify-between gap-gutter-lg">
      <div className="flex items-center gap-gutter-lg"><Image width={1024} height={1024} sizes="96px" loading="eager" src="/stitch/badge_trophy_gold.png" alt="كأس الإنجاز الذهبي" className="w-24 h-24 rounded-2xl object-cover shrink-0 border-2 border-light-surface-container-lowest" /><div className="flex flex-col gap-1">
        <span className="self-start px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-on-pastel-lavender font-label text-label-sm">{latest ? 'أحدث وسام مفتوح' : 'أوسمتك بانتظارك'}</span>
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg">{latest?.name || 'الإنجازات والأوسمة'}</h1>
        <p className="font-body text-body-md">{latest ? latest.description : 'ستظهر أوسمتك هنا بعد تحقيق شروطها المعتمدة.'}</p>
      </div></div><span className="px-gutter-lg py-gutter-sm rounded-full bg-light-surface-container-lowest text-primary-navy font-title text-title-md tabular-nums shrink-0">{earned.length} / {catalog.length} {english ? 'badges' : 'وساماً'}</span>
    </section>
    <div className="flex flex-wrap items-center gap-gutter-sm" role="group" aria-label="تصفية الأوسمة">
      {([['all', english ? `All (${catalog.length})` : `الكل (${catalog.length})`], ['earned', english ? `Earned (${earned.length})` : `مفتوحة (${earned.length})`], ['locked', english ? `Locked (${catalog.length - earned.length})` : `مقفلة (${catalog.length - earned.length})`]] as const).map(([key, title]) => <button key={key} type="button" onClick={() => setFilter(key)} aria-pressed={filter === key} className={`min-h-11 px-gutter-lg rounded-full font-label text-label-sm ${filter === key ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}>{title}</button>)}
    </div>
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
      {visible.map((badge, index) => <article key={badge.id} className={`${badge.earnedAt ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container border-2 border-primary-gold/50' : 'bg-light-surface-container dark:bg-dark-surface-container-low border border-light-outline-variant/50 opacity-80'} rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full`}>
        <div className="flex items-start gap-gutter-md"><div className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 ${badge.earnedAt ? ['bg-pastel-butter text-on-pastel-butter', 'bg-pastel-peach text-on-pastel-peach', 'bg-pastel-mint text-on-pastel-mint'][index % 3] : 'bg-light-surface-container-highest text-light-on-surface-variant'}`}>
          {badge.earnedAt && /^(https?:\/\/|\/)/.test(badge.iconUrl) ? <Image width={48} height={48} unoptimized loading="eager" src={badge.iconUrl} alt="" className="w-12 h-12 rounded-lg object-contain" /> : <span className="material-symbols-outlined text-[28px]" aria-hidden="true">{badge.earnedAt ? badge.iconUrl || 'workspace_premium' : 'lock'}</span>}
        </div><div><span className={`font-label text-label-sm ${badge.earnedAt ? 'text-light-success dark:text-dark-success' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}>{badge.earnedAt ? 'مفتوح' : 'مقفل'}</span>
          <h2 className={`font-title text-title-lg ${badge.earnedAt ? 'text-primary-navy dark:text-dark-on-surface' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}><bdi dir="auto">{badge.name}</bdi></h2>
          <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1"><bdi dir="auto">{badge.description}</bdi>{!badge.earnedAt&&['First Lesson','Month Streak','Week Streak','Alphabet Master','Helpful Peer','Star Student'].includes(badge.name)&&<small className="block">{english?'Automatic award not configured':'المنح التلقائي غير مهيأ'}</small>}</p>
        </div></div>
        {badge.earnedAt ? <span className="self-start px-gutter-md py-1 rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm tabular-nums">{new Date(badge.earnedAt).toLocaleDateString(english ? 'en-US' : 'ar-SA-u-nu-latn', { day: 'numeric', month: 'long' })}</span> : <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">لم يُفتح بعد</span>}
      </article>)}
      {!visible.length && !error && <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">لا توجد أوسمة في هذا التصنيف بعد.</p>}
    </section>
  </main></StudentChrome>;
  return localizeStudent(ui, english) as React.ReactElement;
}
