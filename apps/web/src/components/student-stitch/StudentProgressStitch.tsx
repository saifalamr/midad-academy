'use client';
import React, { useEffect, useState } from 'react';
import { StudentChrome } from './StudentChrome';
import { studentFetch, useStudentOverview } from './data';
import { localizeStudent, useStudentLanguage } from './localization';
import './student-stitch.css';

type Progress = {
  level: string;
  rewards: { lifetimeXp: number; coins: number; coursePoints: number };
  lessons: { completed: number; total: number };
  quizzes: { passed: number; attempted: number };
  writing: { mastered: number; reviewed: number; submitted: number };
  skills: { mastered: number; reviewed: number };
  milestones: { title: string; date: string; kind: string }[];
};
const knownLevels: Record<string, { ar: string; en: string }> = {
  beginner: { ar: 'مبتدئ', en: 'Beginner' },
  intermediate: { ar: 'متوسط', en: 'Intermediate' },
  advanced: { ar: 'متقدم', en: 'Advanced' },
};
export default function StudentProgressStitch() {
  const { data, error: overviewError } = useStudentOverview();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState('');
  const english = useStudentLanguage();
  const rawLevel = progress?.level || data?.student.level || '';
  const levelLabel = knownLevels[rawLevel.toLowerCase()]?.[english ? 'en' : 'ar'] || rawLevel;
  useEffect(() => { studentFetch('/progress').then(async (response) => { const json = await response.json(); if (!response.ok) throw new Error(json.error || 'تعذر تحميل التقدم'); setProgress(json.data); }).catch((reason) => setError(reason.message)); }, []);
  if (!data) return <main className="student-stitch p-gutter-lg" role="status">{overviewError || 'جارٍ تحميل تقدمك…'}</main>;
  if (!progress) return <StudentChrome data={data}><main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg" role={error ? 'alert' : 'status'}>{error || (english ? 'Loading your progress…' : 'جارٍ تحميل تقدمك…')}</main></StudentChrome>;
  const cards = progress ? [
    { title: 'الدروس', detail: english ? `${progress.lessons.completed} of ${progress.lessons.total} lessons completed` : `${progress.lessons.completed} من ${progress.lessons.total} درساً مكتملة`, current: progress.lessons.completed, total: progress.lessons.total, icon: 'menu_book', color: 'bg-pastel-mint text-on-pastel-mint', fill: 'bg-on-pastel-mint' },
    { title: 'الكتابة', detail: english ? `${progress.writing.mastered} of ${progress.writing.reviewed} teacher-reviewed attempts` : `${progress.writing.mastered} من ${progress.writing.reviewed} محاولات راجعها المعلم`, current: progress.writing.mastered, total: progress.writing.reviewed, icon: 'edit', color: 'bg-pastel-peach text-on-pastel-peach', fill: 'bg-on-pastel-peach' },
    { title: 'الاختبارات', detail: english ? `${progress.quizzes.passed} of ${progress.quizzes.attempted} completed quizzes` : `${progress.quizzes.passed} من ${progress.quizzes.attempted} اختبارات مكتملة`, current: progress.quizzes.passed, total: progress.quizzes.attempted, icon: 'hearing', color: 'bg-pastel-lavender text-on-pastel-lavender', fill: 'bg-on-pastel-lavender' },
    { title: 'المهارات', detail: english ? `${progress.skills.mastered} of ${progress.skills.reviewed} teacher-reviewed skills` : `${progress.skills.mastered} من ${progress.skills.reviewed} مهارات راجعها المعلم`, current: progress.skills.mastered, total: progress.skills.reviewed, icon: 'dictionary', color: 'bg-pastel-butter text-on-pastel-butter', fill: 'bg-on-pastel-butter' },
  ] : [];
  const ui = <StudentChrome data={data}><main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-xl">
    {error && <p role="alert">{error}</p>}
    <section className="bg-warm-cream dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-primary-gold/25 flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
      <div className="flex items-center gap-gutter-md"><div className="min-w-20 min-h-20 max-w-40 px-2 rounded-2xl bg-primary-gold text-deep-navy flex flex-col items-center justify-center shrink-0 text-center shadow-[0_4px_0_#C9810B]"><span className="font-label text-label-sm">المستوى</span><span className={`font-display break-words leading-tight ${/^\d+$/.test(levelLabel) ? 'text-headline-lg' : 'text-title-md'}`}>{levelLabel}</span></div>
        <div className="flex flex-col gap-1"><h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">تقدمي ومهاراتي</h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">{progress?.rewards.lifetimeXp ?? data.rewards.lifetimeXp} XP • {english ? 'Level advancement requires teacher or admin approval' : 'الترقية بموافقة المعلم أو الإدارة'}</p>
          <div className="w-full max-w-md h-3.5 rounded-full bg-light-surface-container-lowest overflow-hidden mt-1"><div className="h-full rounded-full bg-primary-gold" style={{ width: `${progress?.lessons.total ? progress.lessons.completed / progress.lessons.total * 100 : 0}%` }} /></div>
          <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">{progress?.rewards.coins ?? data.rewards.coins} {english ? 'Midad coins' : 'عملة مداد'} • {progress?.rewards.coursePoints ?? data.rewards.coursePoints} {english ? 'course ranking points' : 'نقاط ترتيب الدورة'}</p>
        </div></div>
      <div className="bg-light-surface-container-lowest px-gutter-lg py-gutter-md rounded-xl border border-light-outline-variant/40 text-center shrink-0"><p className="font-headline text-headline-md text-primary-navy tabular-nums">{progress?.lessons.completed ?? 0} {english ? 'lessons' : 'درساً'}</p><p className="font-label text-label-sm text-light-on-surface-variant">مكتملة بنجاح</p></div>
    </section>
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
      {cards.map((card) => <article key={card.title} className={`${card.color} rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md`}>
        <div className="flex items-center justify-between"><span className="material-symbols-outlined text-[32px]" aria-hidden="true">{card.icon}</span><span className="font-headline text-headline-md tabular-nums">{card.total ? Math.round(card.current / card.total * 100) : 0}%</span></div>
        <div><h2 className="font-title text-title-lg">{card.title}</h2><p className="font-body text-label-sm">{card.detail}</p></div>
        <div className="w-full h-3 rounded-full bg-light-surface-container-lowest overflow-hidden"><div className={`h-full rounded-full ${card.fill}`} style={{ width: `${card.total ? card.current / card.total * 100 : 0}%` }} /></div>
      </article>)}
    </section>
    <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/50 flex flex-col gap-gutter-md"><h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">محطاتي المنجزة</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">{progress?.milestones.map((item, index) => <div key={`${item.kind}-${item.title}-${index}`} className="p-gutter-md rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container-high flex items-center gap-gutter-md"><span className="material-symbols-outlined text-light-success text-[28px]" aria-hidden="true">check_circle</span><div><p className="font-title text-title-md text-primary-navy dark:text-dark-on-surface">{item.title}</p><p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{new Date(item.date).toLocaleDateString(english ? 'en-US' : 'ar-SA-u-nu-latn', { day: 'numeric', month: 'long' })}</p></div></div>)}
        {progress && !progress.milestones.length && <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">ستظهر محطاتك عند إكمال الدروس والمهارات.</p>}
      </div>
    </section>
  </main></StudentChrome>;
  return localizeStudent(ui, english) as React.ReactElement;
}
