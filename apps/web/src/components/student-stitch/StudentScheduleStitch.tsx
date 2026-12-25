'use client';
import Image from 'next/image';
import AddToCalendar from '../AddToCalendar';
import React, { useEffect, useState } from 'react';
import { StudentChrome } from './StudentChrome';
import { studentFetch, useStudentOverview } from './data';
import { studentText, studentError, localizeStudent, useStudentLanguage } from './localization';
import './student-stitch.css';
type Session = {
  id: string;
  courseId: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  course: { title: string; timeZone: string };
  teacher: { user: { name: string; avatarUrl: string | null } };
  materials: { id: string; title: string }[];
};
const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const dayNamesEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export default function StudentScheduleStitch() {
  const { data, error: overviewError } = useStudentOverview();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => new Date());
  const english = useStudentLanguage();
  useEffect(() => {
    studentFetch('/schedule')
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw Error(b.error);
        const priority = (status: string) =>
          status === 'LIVE' ? 0 : status === 'SCHEDULED' ? 1 : 2;
        setSessions(
          (b.data as Session[]).sort(
            (a, b) =>
              priority(a.status) - priority(b.status) ||
              new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
          )
        );
      })
      .catch((e) => setError(e.message));
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  if (!data)
    return (
      <main className="student-stitch p-gutter-lg" role="status">
        {studentError(overviewError, english) || studentText('جارٍ تحميل الجدول…', english)}
      </main>
    );
  const first = new Date(now);
  first.setDate(first.getDate() - first.getDay());
  first.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(first);
    d.setDate(d.getDate() + i);
    return d;
  });
  const format = (s: Session) =>
    new Intl.DateTimeFormat(english ? 'en-US' : 'ar-SA-u-nu-latn', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: s.course.timeZone || 'Asia/Riyadh',
    }).format(new Date(s.scheduledAt));
  const ui = (
    <StudentChrome data={data}>
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-xl">
        <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">
              جدولي والحصص المباشرة
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {english ? 'This week • ' : 'الأسبوع الحالي • '}
              {new Intl.DateTimeFormat(english ? 'en-US' : 'ar-SA-u-nu-latn', {
                month: 'long',
                year: 'numeric',
              }).format(now)}
            </p>
          </div>
          <span className="self-start px-gutter-md py-gutter-xs rounded-full bg-soft-blue text-primary-navy font-label text-label-sm tabular-nums">
            {sessions[0]?.course.timeZone === 'Asia/Riyadh'
              ? 'بتوقيت الرياض (GMT+3)'
              : sessions[0]?.course.timeZone || 'بتوقيت الرياض (GMT+3)'}
          </span>
        </section>
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/50">
          <div className="grid grid-cols-7 gap-gutter-sm text-center">
            {days.map((d) => {
              const active = d.toDateString() === now.toDateString();
              const has = sessions.some(
                (s) => new Date(s.scheduledAt).toDateString() === d.toDateString()
              );
              return (
                <div
                  key={d.toISOString()}
                  className={`p-gutter-sm rounded-xl flex flex-col items-center gap-1 ${active ? 'bg-primary-navy text-light-on-primary shadow-sm' : has ? 'bg-warm-cream text-primary-navy border border-primary-gold/40' : 'bg-light-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}
                >
                  <span className="font-label text-label-sm">{english ? dayNamesEn[d.getDay()] : dayNames[d.getDay()]}</span>
                  <span className="font-title text-title-md tabular-nums">{d.getDate()}</span>
                  {has && <span className="w-2 h-2 rounded-full bg-primary-gold" />}
                </div>
              );
            })}
          </div>
        </section>
        <section className="flex flex-col gap-gutter-md">
          {error && <p role="alert">{studentError(error, english)}</p>}
          {sessions.length === 0 && !error && (
            <p className="font-body text-body-md">لا توجد حصص مجدولة حالياً.</p>
          )}
          {sessions.map((s) => {
            const at = new Date(s.scheduledAt);
            const minutes = (at.getTime() - now.getTime()) / 60000;
            const join =
              s.status === 'LIVE' ||
              (s.status === 'SCHEDULED' && minutes >= -s.durationMinutes && minutes <= 15);
            const completed = s.status === 'COMPLETED';
            return (
              <article
                key={s.id}
                className={`rounded-xl p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg ${join ? 'bg-warm-cream dark:bg-dark-surface-container border-2 border-primary-gold' : completed ? 'bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/40 opacity-90' : 'bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/50 min-h-[212px] md:min-h-0'}`}
              >
                <div className="flex items-center gap-gutter-md">
                  <Image width={64} height={64} unoptimized loading="eager"
                    src={s.teacher.user.avatarUrl || '/stitch/teacher_sara_avatar.png'}
                    alt={s.teacher.user.name}
                    className={`${join ? 'w-16 h-16 border-2 border-primary-gold' : 'w-14 h-14'} rounded-full object-cover shrink-0`}
                  />
                  <div className="flex flex-col gap-1">
                    {join ? (
                      <div className="flex flex-col items-start sm:flex-row sm:items-center gap-gutter-sm">
                        <span className="px-gutter-md py-gutter-xs rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm tabular-nums">
                          {s.status === 'LIVE'
                            ? (english ? 'Class is available' : 'الفصل متاح الآن')
                            : `${english ? 'Starts in ' : 'تبدأ خلال '}${new Date(Math.max(0, at.getTime() - now.getTime())).toISOString().slice(11, 19)}`}
                        </span>
                        <span className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface">
                          {english ? 'Today • ' : 'اليوم • '}
                          {new Intl.DateTimeFormat(english ? 'en-US' : 'ar-SA-u-nu-latn', {
                            hour: 'numeric',
                            minute: '2-digit',
                            timeZone: s.course.timeZone || 'Asia/Riyadh',
                          }).format(at)}
                        </span>
                      </div>
                    ) : (
                      <span
                        className={`self-start px-gutter-md py-gutter-xs rounded-full font-label text-label-sm tabular-nums ${completed ? 'bg-pastel-mint text-on-pastel-mint' : 'bg-soft-blue text-primary-navy'}`}
                      >
                        {completed ? (english ? 'Completed • ' : 'مكتملة • ') : ''}
                        {format(s)}
                      </span>
                    )}
                    <h2
                      className={`font-title ${join ? 'text-title-lg' : 'text-title-md'} text-primary-navy dark:text-dark-on-surface`}
                    >
                      <bdi dir="auto">{s.title}</bdi>
                    </h2>
                    <p
                      className={`font-body ${join ? 'text-body-md' : 'text-label-sm'} text-light-on-surface-variant dark:text-dark-on-surface-variant`}
                    >
                      <bdi dir="auto">{s.teacher.user.name}</bdi> • <bdi dir="auto">{s.course.title}</bdi>
                    </p>
                    {s.status === 'SCHEDULED' && (
                      <AddToCalendar english={english} session={{
                        ...s, course: { id: s.courseId, title: s.course.title }, teacherName: s.teacher.user.name,
                      }} />
                    )}
                  </div>
                </div>
                {join ? (
                  <a
                    href={`/classroom/${s.courseId}`}
                    className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B] shrink-0"
                  >
                    <span className="material-symbols-outlined text-[22px]">videocam</span>دخول
                    الفصل المباشر
                  </a>
                ) : completed ? (
                  <a
                    href={`/student/courses/${s.courseId}`}
                    className="inline-flex items-center justify-center gap-gutter-xs min-h-11 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy border border-light-outline-variant font-label text-label-sm self-start md:self-center"
                  >
                    <span className="material-symbols-outlined text-[18px]">menu_book</span>مراجعة
                    الدرس والمواد
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm self-start md:self-center">
                    <span className="material-symbols-outlined text-[18px]">schedule</span>تُفتح قبل
                    الموعد بـ 15 دقيقة
                  </span>
                )}
              </article>
            );
          })}
        </section>
      </main>
    </StudentChrome>
  );
  return localizeStudent(ui, english) as React.ReactElement;
}
