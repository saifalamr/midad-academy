'use client';
import { GameHomework, useGameHomework } from '../game-city/GameHomework';
import Image from 'next/image';
import React, { useEffect, useState } from 'react';
import { StudentChrome } from './StudentChrome';
import { useStudentOverview } from './data';
import { homeworkApi } from '@/lib/homework';
import WritingHomework from '../WritingHomework';
import { studentText, studentError, localizeStudent, useStudentLanguage } from './localization';
import './student-stitch.css';
type Item = {
  id: string;
  title: string;
  sessionTitle: string;
  courseTitle: string;
  scheduledAt: string;
  status: string;
  questionCount: number;
  questionTypes: string[];
  version: number;
  dueAt: string | null;
  teacherName: string;
  teacherAvatarUrl: string | null;
  feedback?: string | null;
  grades?: Record<string, number>;
};
export default function HomeworkCenterStitch() {
  const { data, error: overviewError } = useStudentOverview();
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<Record<string, number>>({});
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const games = useGameHomework();
  const pendingGames = games.rows.filter(row => !row.result);
  const completedGames = games.rows.filter(row => row.result);
  const english = useStudentLanguage();
  useEffect(() => {
    homeworkApi('')
      .then((loaded: Item[]) => {
        setItems(loaded);
        setDrafts(
          Object.fromEntries(
            loaded.map((item) => {
              try {
                const answers = JSON.parse(
                  localStorage.getItem(`midad.homework:${item.id}:${item.version}`) || '{}'
                );
                return [item.id, Object.keys(answers).length];
              } catch {
                return [item.id, 0];
              }
            })
          )
        );
      })
      .catch((e) => setError(e.message));
  }, []);
  if (!data)
    return (
      <main className="student-stitch p-gutter-lg" role="status">
        {studentError(overviewError, english) || studentText('جارٍ تحميل الواجبات…', english)}
      </main>
    );
  const pending = items.filter((i) => i.status === 'NOT_SUBMITTED'),
    completed = items.filter((i) => i.status !== 'NOT_SUBMITTED');
  const dueLabel = (item: Item) => {
    const date = new Date(item.dueAt || item.scheduledAt);
    const locale = english ? 'en-US' : 'ar-SA-u-nu-latn';
    if (!item.dueAt)
      return date.toLocaleDateString(locale, { day: 'numeric', month: 'long' });
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
    if (sameDay(date, today))
      return `${english ? 'Due today • ' : 'مستحق اليوم • '}${date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })}`;
    if (sameDay(date, tomorrow))
      return `${english ? 'Due tomorrow • ' : 'مستحق غداً • '}${date.toLocaleDateString(locale, { weekday: 'long' })}`;
    return `${english ? 'Due • ' : 'مستحق • '}${date.toLocaleDateString(locale, { day: 'numeric', month: 'long' })}`;
  };
  const ui = (
    <StudentChrome data={data}>
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-xl">
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">
              مركز الواجبات
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              أكمل واجباتك وتابع ملاحظات معلمك.
            </p>
          </div>
          <div className="inline-flex p-gutter-xs rounded-full bg-soft-blue self-start">
            <button
              type="button"
              onClick={() => setFilter('pending')}
              aria-pressed={filter === 'pending' || filter === 'all'}
              className={`min-h-10 px-gutter-lg rounded-full font-label text-label-sm ${filter === 'pending' || filter === 'all' ? 'bg-light-surface-container-lowest text-primary-navy shadow-sm' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}
            >
              قيد الانتظار ({pending.length + pendingGames.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('completed')}
              aria-pressed={filter === 'completed'}
              className={`min-h-10 px-gutter-lg rounded-full font-label text-label-sm ${filter === 'completed' ? 'bg-light-surface-container-lowest text-primary-navy shadow-sm' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}
            >
              المكتملة ({completed.length + completedGames.length})
            </button>
          </div>
        </section>
        {error && <p role="alert">{studentError(error, english)}</p>}
        {(filter === 'pending' || filter === 'all') && (
          <section className="flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">
              واجبات تحتاج إتمامك
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
              {pending.map((item, index) => (
                <article
                  key={item.id}
                  className={`bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl p-gutter-lg ${index === 0 ? 'border-2 border-primary-gold/50' : 'border border-light-outline-variant/50'} flex flex-col justify-between gap-gutter-md h-full`}
                >
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span
                        className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm tabular-nums ${index === 0 ? 'bg-pastel-peach text-on-pastel-peach' : 'bg-soft-blue text-primary-navy'}`}
                      >
                        {dueLabel(item)}
                      </span>
                      <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm tabular-nums">
                        {item.courseTitle}
                      </span>
                    </div>
                    <h3 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">
                      <bdi dir="auto">{item.title}</bdi>
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.questionCount} {english ? 'questions' : 'أسئلة'}{' '}
                      {item.questionTypes.includes('AUDIO') ? (english ? 'with audio' : 'بالصوت') : ''}
                      {item.questionTypes.includes('MCQ') ? (english ? ' with image choices' : ' بالصور والاختيار') : ''} •{' '}
                      {item.sessionTitle}
                      {drafts[item.id]
                        ? english ? ` • Progress: ${drafts[item.id]} of ${item.questionCount}` : ` • تقدّمك: ${drafts[item.id]} من ${item.questionCount}`
                        : ''}
                    </p>
                    {!!drafts[item.id] && (
                      <div className="w-full h-3 rounded-full bg-soft-blue overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary-gold"
                          style={{
                            width: `${item.questionCount ? (drafts[item.id] / item.questionCount) * 100 : 0}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                  <a
                    href={`/student/homework/${item.id}`}
                    className={`inline-flex items-center justify-center min-h-12 px-gutter-xl rounded-full font-label text-label-lg self-start ${index === 0 ? 'bg-primary-gold text-deep-navy shadow-[0_3px_0_#C9810B]' : 'bg-primary-navy text-light-on-primary'}`}
                  >
                    {drafts[item.id] ? 'متابعة الواجب' : 'ابدأ الواجب الآن'}
                  </a>
                </article>
              ))}
              {!pending.length && !pendingGames.length && !error && (
                <p className="font-body text-body-md">لا توجد واجبات بانتظارك حالياً.</p>
              )}
            </div>
          </section>
        )}
        {(filter === 'completed' || filter === 'all') && (
          <section className="flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">
              واجبات مكتملة وملاحظات المعلمة
            </h2>
            {completed.map((item) => (
              <article
                key={item.id}
                className="bg-pastel-mint text-on-pastel-mint rounded-xl p-gutter-lg border border-on-pastel-mint/15 flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg"
              >
                <div className="flex items-start gap-gutter-md">
                  <Image width={56} height={56} unoptimized loading="eager"
                    src={item.teacherAvatarUrl || '/stitch/teacher_sara_avatar.png'}
                    alt={item.teacherName}
                    className="w-14 h-14 rounded-full object-cover border-2 border-light-surface-container-lowest shrink-0"
                  />
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <span className="px-gutter-md py-0.5 rounded-full bg-light-surface-container-lowest text-light-success font-label text-label-sm">
                        {item.status === 'GRADED' ? 'مكتمل' : 'بانتظار مراجعة المعلم'}
                      </span>
                      <h3 className="font-title text-title-md"><bdi dir="auto">{item.title}</bdi></h3>
                    </div>
                    <p className="font-body text-body-md">
                      {item.feedback
                        ? `${english ? 'Note from' : 'ملاحظة'} ${item.teacherName}: ${item.feedback}`
                        : item.sessionTitle}
                    </p>
                  </div>
                </div>
                <a
                  href={`/student/homework/${item.id}`}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-sm shrink-0"
                >
                  <span className="material-symbols-outlined text-[18px] text-light-secondary">
                    star
                  </span>
                  {item.status === 'GRADED' ? 'عرض النتيجة' : 'عرض التسليم'}
                </a>
              </article>
            ))}
            {!completed.length && !completedGames.length && !error && (
              <p className="font-body text-body-md">لم تسلم واجبات بعد.</p>
            )}
          </section>
        )}
        <GameHomework {...games} student rows={filter === 'all' ? games.rows : filter === 'pending' ? pendingGames : completedGames} />
        <WritingHomework />
      </main>
    </StudentChrome>
  );
  return localizeStudent(ui, english) as React.ReactElement;
}
