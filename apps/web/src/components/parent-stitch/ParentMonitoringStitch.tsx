'use client';
import { GameHomeworkReport } from '../game-city/GameHomework';
import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { academyApi } from '@/lib/academy-workflow';
import { useStudentLanguage } from '@/components/student-stitch/localization';
import { ParentShell } from './ParentShell';
import { useParentOverview } from './data';

type Monitoring = {
  child: { id: string; name: string; avatarUrl: string | null; level: string; lifetimeXp: number };
  courses: { id: string; title: string; timeZone: string }[];
  progress: {
    material: { courseId: string; title: string; total: number; completed: number }[];
    classes: { courseId: string; title: string; total: number; completed: number }[];
  };
  skills: {
    id: string;
    courseId: string;
    title: string;
    status: string;
    note: string;
    updatedAt: string;
  }[];
  reports: {
    id: string;
    courseId: string;
    sessionId: string;
    sessionTitle: string;
    scheduledAt: string;
    performance: string;
    participationCount: number;
    homework: string;
    note: string;
    publishedAt: string;
    teacherName: string;
    teacherAvatarUrl: string | null;
  }[];
  progressReports: {
    id: string;
    courseId: string;
    title: string;
    note: string;
    publishedAt: string;
    snapshot: { generatedAt: string; lessons: number; attendance: number; gradedHomework: number; completedGames: number; skills: { achieved: number; total: number } };
    teacher: { user: { name: string } };
    course: { title: string };
  }[];
  attendance: {
    id: string;
    courseId: string;
    title: string;
    scheduledAt: string;
    durationMinutes: number;
    status: string;
    attended: boolean;
    joinedAt: string | null;
  }[];
  homework: {
    sessionId: string;
    courseId: string;
    title: string;
    dueAt: string | null;
    submittedAt: string | null;
    publishedAt: string | null;
    feedback: string | null;
    gradePercent: number | null;
  }[];
  games: {
    id: string;
    courseId: string;
    title: string;
    type: string;
    score: number;
    maxScore: number;
    completedAt: string;
  }[];
  achievements: { id: string; earnedAt: string; badge: { name: string; iconUrl: string } }[];
  requests: {
    id: string;
    courseId: string;
    sessionId: string | null;
    kind: string;
    status: string;
    response: string;
    createdAt: string;
  }[];
};
type Screen = 'progress' | 'reports' | 'attendance' | 'homework';
const card =
  'bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/40 dark:border-dark-outline-variant/40';
const heading = 'font-title text-title-lg text-primary-navy dark:text-dark-on-surface';
const muted =
  'font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant';
const title = 'font-title text-title-md text-primary-navy dark:text-dark-on-surface';
const pill =
  'min-h-10 px-gutter-md rounded-full font-label text-label-sm inline-flex items-center justify-center';
function date(value: string | null, en: boolean) {
  return value
    ? new Intl.DateTimeFormat(en ? 'en' : 'ar', { dateStyle: 'medium' }).format(new Date(value))
    : '—';
}
function pct(done: number, total: number) {
  return total ? Math.round((100 * done) / total) : null;
}
function statusLabel(value: string, en: boolean) {
  const values: Record<string, [string, string]> = {
    PRACTICING: ['قيد التدريب', 'Practicing'],
    MASTERED: ['متقن', 'Mastered'],
    NEEDS_SUPPORT: ['يحتاج دعمًا', 'Needs support'],
    GOOD: ['جيد', 'Good'],
    EXCELLENT: ['ممتاز', 'Excellent'],
    NOT_ASSESSED: ['غير مقيم', 'Not assessed'],
    NOT_ASSIGNED: ['غير مكلف', 'Not assigned'],
    COMPLETED: ['مكتمل', 'Completed'],
    PARTIAL: ['جزئي', 'Partial'],
    NOT_DONE: ['غير مكتمل', 'Not done'],
    OPEN: ['قيد المراجعة', 'Under review'],
    APPROVED: ['مقبول', 'Approved'],
    REJECTED: ['مرفوض', 'Rejected'],
  };
  return values[value]?.[en ? 1 : 0] ?? value;
}
function courseCalendarDay(value: string, courseId: string, courses: Monitoring['courses']) {
  const timeZone = courses.find((item) => item.id === courseId)?.timeZone ?? 'UTC';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
function Empty({ en, text }: { en: boolean; text?: string }) {
  return (
    <div className={`${card} ${muted}`} role="status">
      {text ||
        (en
          ? 'No verified educational records are available yet.'
          : 'لا تتوفر سجلات تعليمية موثقة بعد.')}
    </div>
  );
}
export default function ParentMonitoringStitch({ screen }: { screen: Screen }) {
  const en = useStudentLanguage();
  const { children, error: familyError } = useParentOverview();
  const [childId, setChildId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [data, setData] = useState<Monitoring | null>(null);
  const [error, setError] = useState('');
  const [reportRange, setReportRange] = useState<'all' | 'week' | 'month'>('all');
  const [homeworkFilter, setHomeworkFilter] = useState<'all' | 'pending' | 'graded'>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  useEffect(() => {
    if (!children?.length || childId) return;
    const requested = new URLSearchParams(location.search).get('childId');
    setChildId(children.find((item) => item.id === requested)?.id || children[0].id);
  }, [children, childId]);
  useEffect(() => {
    if (!childId) return;
    let live = true;
    setData(null);
    setError('');
    void academyApi<Monitoring>(
      `/parent/children/${encodeURIComponent(childId)}/monitoring${courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''}`
    )
      .then((result) => {
        if (live) setData(result);
      })
      .catch((reason) => {
        if (live) setError(reason instanceof Error ? reason.message : String(reason));
      });
    return () => {
      live = false;
    };
  }, [childId, courseId]);
  const labels = {
    progress: en ? 'Educational progress' : 'التقدم التعليمي',
    reports: en ? 'Educational reports' : 'التقارير التعليمية',
    attendance: en ? 'Attendance record' : 'سجل الحضور والغياب',
    homework: en ? 'Homework monitoring' : 'متابعة الواجبات المنزلية',
  };
  const descriptions = {
    progress: en
      ? 'Verified learning, skills, and educational activity.'
      : 'المهارات التعليمية الموثقة وسجل النشاط والتقدم.',
    reports: en
      ? 'Published teacher evaluations and lesson reports.'
      : 'تقارير المعلمين المعتمدة ونتائج التقييمات.',
    attendance: en
      ? 'Completed lessons and attendance by date.'
      : 'متابعة التزام الطفل بالحصص المباشرة وتواريخها.',
    homework: en
      ? 'Assignments, deadlines, grades, and teacher feedback.'
      : 'الأنشطة المطلوبة وتواريخ التسليم ونتائج التقييم.',
  };
  function changeChild(id: string) {
    setChildId(id);
    setCourseId('');
    setExpanded(null);
    history.replaceState(null, '', `${location.pathname}?childId=${encodeURIComponent(id)}`);
  }
  const courseProgress = data?.progress.material ?? [];
  const totalMaterial = courseProgress.reduce((sum, item) => sum + item.total, 0);
  const completedMaterial = courseProgress.reduce((sum, item) => sum + item.completed, 0);
  const completedClasses = (data?.attendance ?? []).filter(
    (item) =>
      item.status === 'COMPLETED' &&
      courseCalendarDay(item.scheduledAt, item.courseId, data?.courses ?? []).slice(0, 7) === month
  );
  const attended = completedClasses.filter((item) => item.attended).length;
  const gamePercent = data?.games.length
    ? pct(
        data.games.reduce((sum, item) => sum + item.score, 0),
        data.games.reduce((sum, item) => sum + item.maxScore, 0)
      )
    : null;
  const reports = useMemo(
    () =>
      (data?.reports ?? []).filter((item) => {
        if (reportRange === 'all') return true;
        return (
          new Date(item.publishedAt).getTime() >=
          Date.now() - (reportRange === 'week' ? 7 : 30) * 86_400_000
        );
      }),
    [data, reportRange]
  );
  const assignments = (data?.homework ?? []).filter(
    (item) =>
      homeworkFilter === 'all' ||
      (homeworkFilter === 'pending' && !item.submittedAt) ||
      (homeworkFilter === 'graded' && !!item.publishedAt)
  );
  const monthAttendance = (data?.attendance ?? []).filter(
    (item) =>
      courseCalendarDay(item.scheduledAt, item.courseId, data?.courses ?? []).slice(0, 7) === month
  );
  const firstDay = new Date(`${month}-01T12:00:00Z`);
  const daysInMonth = new Date(
    firstDay.getUTCFullYear(),
    firstDay.getUTCMonth() + 1,
    0
  ).getUTCDate();
  const links = [
    { href: '/parent/progress', ar: 'التقدم', en: 'Progress' },
    { href: '/parent/reports', ar: 'التقارير', en: 'Reports' },
    { href: '/parent/attendance', ar: 'الحضور', en: 'Attendance' },
    { href: '/parent/homework', ar: 'الواجبات', en: 'Homework' },
  ];
  return (
    <ParentShell family={children ?? []} activeChildId={childId} onChildChange={changeChild}>
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface text-balance">
              {labels[screen]}
              {screen === 'progress' && data ? ` — ${data.child.name}` : ''}
            </h1>
            <p className={muted}>{descriptions[screen]}</p>
          </div>
          {screen === 'attendance' && (
            <div className="flex flex-wrap gap-gutter-sm">
              <Link
                href="/parent/support"
                className={`${pill} bg-soft-blue dark:bg-dark-primary-container text-primary-navy dark:text-dark-on-primary-container`}
              >
                {en ? 'Report absence' : 'إبلاغ عن غياب'}
              </Link>
              <Link
                href="/parent/support"
                className={`${pill} bg-primary-gold text-deep-navy shadow-[0_3px_0_#C9810B]`}
              >
                {en ? 'Request makeup lesson' : 'طلب حصة تعويضية'}
              </Link>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-gutter-sm items-center">
          <label className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface">
            {en ? 'Child' : 'الطفل'}{' '}
            <select
              aria-label={en ? 'Child' : 'الطفل'}
              value={childId}
              onChange={(event) => changeChild(event.target.value)}
              className="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/50"
            >
              {children?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface">
            {en ? 'Course' : 'الدورة'}{' '}
            <select
              aria-label={en ? 'Course' : 'الدورة'}
              value={courseId}
              onChange={(event) => setCourseId(event.target.value)}
              className="min-h-10 px-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/50"
            >
              <option value="">{en ? 'All courses' : 'كل الدورات'}</option>
              {data?.courses.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <nav
          className="flex flex-wrap gap-gutter-xs"
          aria-label={en ? 'Parent monitoring' : 'المتابعة التعليمية'}
        >
          {links.map((item) => (
            <Link
              key={item.href}
              href={`${item.href}?childId=${encodeURIComponent(childId)}`}
              className={`${pill} ${item.href.endsWith(screen) ? 'bg-primary-navy dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary' : 'bg-soft-blue dark:bg-dark-surface-container-high text-primary-navy dark:text-dark-on-surface'}`}
            >
              {en ? item.en : item.ar}
            </Link>
          ))}
        </nav>
        {childId && data && (screen === 'progress' || screen === 'homework') && (
          <GameHomeworkReport params={{ studentId: childId, ...(courseId ? { courseId } : {}) }} />
        )}
        {(error || familyError) && (
          <p role="alert" className="text-light-error">
            {error || familyError}
          </p>
        )}
        {!data && !error && !familyError && (
          <p role="status" className={muted}>
            {en ? 'Loading educational records…' : 'جارٍ تحميل السجلات التعليمية…'}
          </p>
        )}
        {data && screen === 'progress' && (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
              {data.skills.slice(0, 4).map((skill, index) => (
                <article key={skill.id} className={`${card} flex flex-col gap-gutter-sm h-full`}>
                  <div className="flex items-center justify-between">
                    <span
                      className={`w-10 h-10 rounded-md flex items-center justify-center ${['bg-pastel-mint text-on-pastel-mint', 'bg-pastel-peach text-on-pastel-peach', 'bg-soft-blue text-primary-navy', 'bg-pastel-lavender text-on-pastel-lavender'][index]}`}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        {['menu_book', 'edit', 'headphones', 'translate'][index]}
                      </span>
                    </span>
                    <span className={heading}>{statusLabel(skill.status, en)}</span>
                  </div>
                  <h2 className={title}>{skill.title}</h2>
                  <p className={muted}>
                    {skill.note || (en ? 'Teacher assessment recorded.' : 'تقييم المعلم مسجل.')}
                  </p>
                </article>
              ))}
              {!data.skills.length && (
                <div className="sm:col-span-2 lg:col-span-4">
                  <Empty
                    en={en}
                    text={
                      en ? 'No teacher-assessed skills yet.' : 'لا توجد مهارات قيّمها المعلم بعد.'
                    }
                  />
                </div>
              )}
            </section>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <section className={`${card} lg:col-span-7 flex flex-col gap-gutter-md`}>
                <h2 className={heading}>
                  {en ? 'Educational course progress' : 'تقدم المستويات التعليمية'}
                </h2>
                {courseProgress.map((item) => (
                  <div
                    key={item.courseId}
                    className="p-gutter-md rounded-xl bg-warm-cream dark:bg-dark-surface-container-high border border-primary-gold/40"
                  >
                    <div className="flex justify-between gap-gutter-sm">
                      <span className={title}>{item.title}</span>
                      <span className={muted}>
                        {item.completed}/{item.total}
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-soft-blue mt-gutter-sm overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary-navy dark:bg-dark-primary"
                        style={{ width: `${pct(item.completed, item.total) ?? 0}%` }}
                      />
                    </div>
                  </div>
                ))}
                {!courseProgress.length && (
                  <p className={muted}>
                    {en ? 'No enrolled course content yet.' : 'لا يوجد محتوى دراسي مسجل بعد.'}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <div className="p-gutter-md rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high">
                    <span className={muted}>{en ? 'Lessons completed' : 'الدروس المكتملة'}</span>
                    <p className={title}>
                      {completedMaterial}/{totalMaterial}
                    </p>
                  </div>
                  <div className="p-gutter-md rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high">
                    <span className={muted}>{en ? 'Lifetime XP' : 'نقاط الخبرة'}</span>
                    <p className={title}>{data.child.lifetimeXp} XP</p>
                  </div>
                </div>
              </section>
              <section className={`${card} lg:col-span-5 flex flex-col gap-gutter-md`}>
                <h2 className={heading}>
                  {en ? 'Teacher recommendations and activity' : 'توصيات المعلم وسجل النشاط'}
                </h2>
                {data.reports
                  .filter((item) => item.note)
                  .slice(0, 1)
                  .map((item) => (
                    <div
                      key={item.id}
                      className="p-gutter-md rounded-xl bg-soft-blue/50 dark:bg-dark-surface-container-high"
                    >
                      <span className="font-label text-label-sm text-primary-navy dark:text-dark-primary">
                        {item.teacherName}
                      </span>
                      <p className={muted}>{item.note}</p>
                    </div>
                  ))}
                <ul className="flex flex-col gap-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {data.games.slice(0, 2).map((item) => (
                    <li
                      key={item.id}
                      className="flex justify-between py-gutter-xs border-b border-light-outline-variant/30"
                    >
                      <span>{item.title}</span>
                      <span>{item.maxScore ? `${pct(item.score, item.maxScore)}%` : '—'}</span>
                    </li>
                  ))}
                  <li className="flex justify-between py-gutter-xs">
                    <span>
                      {en ? 'Game attempts / achievements' : 'الألعاب المكتملة / الإنجازات'}
                    </span>
                    <span>
                      {data.games.length} / {data.achievements.length}
                    </span>
                  </li>
                  <li className="flex justify-between py-gutter-xs">
                    <span>{en ? 'Verified game accuracy' : 'دقة الألعاب الموثقة'}</span>
                    <span>{gamePercent === null ? '—' : `${gamePercent}%`}</span>
                  </li>
                </ul>
              </section>
            </div>
          </>
        )}
        {data && screen === 'reports' && (
          <>
            <div className="flex flex-wrap items-center gap-gutter-xs">
              {(['all', 'week', 'month'] as const).map((range) => (
                <button
                  key={range}
                  onClick={() => setReportRange(range)}
                  className={`${pill} ${reportRange === range ? 'bg-primary-navy dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary' : 'bg-soft-blue dark:bg-dark-surface-container-high text-primary-navy dark:text-dark-on-surface'}`}
                >
                  {en
                    ? { all: 'All reports', week: 'Last 7 days', month: 'Last 30 days' }[range]
                    : { all: 'كل التقارير', week: 'آخر 7 أيام', month: 'آخر 30 يومًا' }[range]}
                </button>
              ))}
            </div>
            <section className="flex flex-col gap-gutter-md">
              {(data.progressReports ?? []).filter((report) => reportRange === 'all' || new Date(report.publishedAt).getTime() >= Date.now() - (reportRange === 'week' ? 7 : 30) * 86_400_000).map((report) => (
                <article key={report.id} data-print-report={expanded === report.id ? 'selected' : 'other'} className={`${card} shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col gap-gutter-md`}>
                  <div className="flex items-center justify-between gap-gutter-md"><div><h2 className={title}>{report.title}</h2><p className={muted}>{report.teacher.user.name} • {report.course.title} • {date(report.publishedAt, en)}</p></div><button type="button" onClick={() => { setExpanded(report.id); setTimeout(() => window.print(), 50); }} className={`${pill} bg-soft-blue dark:bg-dark-primary-container text-primary-navy dark:text-dark-on-primary-container`}>{en ? 'Print / Save PDF' : 'طباعة / حفظ PDF'}</button></div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-sm bg-soft-canvas dark:bg-dark-surface-container-high rounded-xl p-gutter-md"><div>{en ? 'Skills' : 'المهارات'}<p className={title}>{report.snapshot.skills.achieved}/{report.snapshot.skills.total}</p></div><div>{en ? 'Attendance' : 'الحضور'}<p className={title}>{report.snapshot.attendance}</p></div><div>{en ? 'Graded homework' : 'الواجبات المصححة'}<p className={title}>{report.snapshot.gradedHomework}</p></div><div>{en ? 'Completed games' : 'الألعاب المكتملة'}<p className={title}>{report.snapshot.completedGames}</p></div></div>
                  {report.note && <p className={muted}>{report.note}</p>}
                </article>
              ))}
              {reports.map((report) => (
                <article
                  key={report.id}
                  data-print-report={expanded === report.id ? 'selected' : 'other'}
                  className={`${card} shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col gap-gutter-md`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                    <div className="flex items-center gap-gutter-md">
                      {report.teacherAvatarUrl && (
                        <Image width={48} height={48} unoptimized loading="eager"
                          src={report.teacherAvatarUrl}
                          alt=""
                          className="w-12 h-12 rounded-full object-cover"
                        />
                      )}
                      <div>
                        <h2 className={title}>{report.sessionTitle}</h2>
                        <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {report.teacherName} • {data.child.name} • {date(report.publishedAt, en)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-gutter-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setExpanded(report.id);
                          setTimeout(() => window.print(), 50);
                        }}
                        className={`${pill} bg-soft-blue dark:bg-dark-primary-container text-primary-navy dark:text-dark-on-primary-container`}
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          print
                        </span>
                        {en ? 'Print / Save PDF' : 'طباعة / حفظ PDF'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpanded(expanded === report.id ? null : report.id)}
                        aria-expanded={expanded === report.id}
                        className={`${pill} bg-primary-navy dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary`}
                      >
                        {en ? 'View details' : 'عرض التفاصيل'}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm bg-soft-canvas dark:bg-dark-surface-container-high rounded-xl p-gutter-md">
                    <div>
                      <span className={muted}>{en ? 'Evaluation' : 'نتيجة التقييم'}</span>
                      <p className={title}>{statusLabel(report.performance, en)}</p>
                    </div>
                    <div>
                      <span className={muted}>{en ? 'Participation' : 'المشاركة'}</span>
                      <p className={title}>{report.participationCount}</p>
                    </div>
                    <div>
                      <span className={muted}>{en ? 'Homework' : 'الواجب'}</span>
                      <p className={title}>{statusLabel(report.homework, en)}</p>
                    </div>
                  </div>
                  {report.note && <p className={`${muted} text-pretty`}>{report.note}</p>}
                  {expanded === report.id && (
                    <div className="p-gutter-md rounded-xl bg-pastel-mint dark:bg-dark-tertiary-container">
                      <h3 className={title}>{en ? 'Lesson details' : 'تفاصيل الحصة'}</h3>
                      <p className={muted}>
                        {report.sessionTitle} • {date(report.scheduledAt, en)}
                      </p>
                    </div>
                  )}
                </article>
              ))}
              {!reports.length && !(data.progressReports ?? []).length && (
                <Empty
                  en={en}
                  text={
                    en
                      ? 'No published reports in this period.'
                      : 'لا توجد تقارير منشورة في هذه الفترة.'
                  }
                />
              )}
            </section>
          </>
        )}
        {data && screen === 'attendance' && (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              {[
                [
                  en ? 'Attended lessons' : 'الحصص المحضورة',
                  attended,
                  'event_available',
                  'bg-pastel-mint dark:bg-dark-tertiary-container text-on-pastel-mint dark:text-dark-on-tertiary-container',
                ],
                [
                  en ? 'Missed lessons' : 'الغياب المسجل',
                  completedClasses.length - attended,
                  'event_busy',
                  'bg-pastel-peach dark:bg-dark-surface-container text-on-pastel-peach dark:text-dark-on-surface',
                ],
                [
                  en ? 'Upcoming lessons' : 'الحصص القادمة',
                  data.attendance.filter(
                    (item) =>
                      (item.status === 'SCHEDULED' || item.status === 'LIVE') &&
                      courseCalendarDay(item.scheduledAt, item.courseId, data.courses).slice(
                        0,
                        7
                      ) === month
                  ).length,
                  'schedule',
                  'bg-soft-blue dark:bg-dark-primary-container text-primary-navy dark:text-dark-on-primary-container',
                ],
              ].map(([label, value, icon, color]) => (
                <div
                  key={String(label)}
                  className={`${color} rounded-xl p-gutter-lg flex items-center justify-between`}
                >
                  <div>
                    <span className="font-label text-label-sm">{label}</span>
                    <p className="font-headline text-headline-md tabular-nums">
                      {value} {en ? 'lessons' : 'حصة'}
                    </p>
                  </div>
                  <span className="material-symbols-outlined text-[32px]">{icon}</span>
                </div>
              ))}
            </section>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <section className={`${card} lg:col-span-7 flex flex-col gap-gutter-md`}>
                <div className="flex flex-wrap justify-between gap-gutter-sm">
                  <h2 className={heading}>{en ? 'Attendance calendar' : 'تقويم الحضور'}</h2>
                  <input
                    aria-label={en ? 'Attendance month' : 'شهر الحضور'}
                    type="month"
                    value={month}
                    onChange={(event) => setMonth(event.target.value)}
                    className="rounded-full px-gutter-sm bg-soft-blue dark:bg-dark-surface-container-high"
                  />
                </div>
                <div className="flex flex-wrap gap-gutter-sm font-label text-label-sm">
                  <span className="px-gutter-sm rounded-full bg-light-success-container text-light-on-success-container">
                    {en ? 'Attended' : 'حضر'}
                  </span>
                  <span className="px-gutter-sm rounded-full bg-light-error-container text-light-on-error-container">
                    {en ? 'Missed' : 'غاب'}
                  </span>
                  <span className="px-gutter-sm rounded-full bg-soft-blue text-primary-navy">
                    {en ? 'Upcoming' : 'قادم'}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-gutter-xs text-center font-label text-label-sm tabular-nums">
                  {(en
                    ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                    : ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']
                  ).map((day) => (
                    <span key={day} className="py-2 text-light-on-surface-variant">
                      {day}
                    </span>
                  ))}
                  {Array.from({ length: firstDay.getUTCDay() }, (_, i) => (
                    <span key={`blank-${i}`} />
                  ))}
                  {Array.from({ length: daysInMonth }, (_, i) => {
                    const day = i + 1;
                    const items = monthAttendance.filter(
                      (item) =>
                        Number(
                          courseCalendarDay(
                            item.scheduledAt,
                            item.courseId,
                            data?.courses ?? []
                          ).slice(8, 10)
                        ) === day
                    );
                    const style = items.some((item) => item.status === 'COMPLETED' && item.attended)
                      ? 'bg-light-success-container text-light-on-success-container'
                      : items.some((item) => item.status === 'COMPLETED' && !item.attended)
                        ? 'bg-light-error-container text-light-on-error-container'
                        : items.length
                          ? 'bg-soft-blue text-primary-navy'
                          : 'bg-soft-canvas dark:bg-dark-surface-container-high';
                    return (
                      <span
                        title={items.map((item) => item.title).join(', ')}
                        key={day}
                        className={`p-2 rounded-md ${style}`}
                      >
                        {day}
                      </span>
                    );
                  })}
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  {monthAttendance.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between gap-gutter-sm border-b border-light-outline-variant/30 py-gutter-xs"
                    >
                      <span>
                        {item.title} • {date(item.scheduledAt, en)}
                      </span>
                      <span>
                        {item.status === 'COMPLETED'
                          ? item.attended
                            ? en
                              ? 'Attended'
                              : 'حضر'
                            : en
                              ? 'Missed'
                              : 'غاب'
                          : en
                            ? 'Upcoming'
                            : 'قادم'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
              <section className={`${card} lg:col-span-5 flex flex-col gap-gutter-md`}>
                <h2 className={heading}>
                  {en ? 'Makeup and absence requests' : 'حالة طلبات التعويض والغياب'}
                </h2>
                {data.requests.map((item) => (
                  <div
                    key={item.id}
                    className="p-gutter-md rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high"
                  >
                    <div className="flex justify-between">
                      <span className={title}>
                        {item.kind === 'MAKEUP'
                          ? en
                            ? 'Makeup request'
                            : 'طلب تعويض'
                          : en
                            ? 'Absence notice'
                            : 'إبلاغ غياب'}
                      </span>
                      <span className="font-label text-label-sm">
                        {statusLabel(item.status, en)}
                      </span>
                    </div>
                    <p className={muted}>{item.response || date(item.createdAt, en)}</p>
                  </div>
                ))}
                {!data.requests.length && (
                  <p className={muted}>{en ? 'No requests.' : 'لا توجد طلبات.'}</p>
                )}
              </section>
            </div>
          </>
        )}
        {data && screen === 'homework' && (
          <>
            <div className="flex flex-wrap gap-gutter-xs">
              {(['all', 'pending', 'graded'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setHomeworkFilter(filter)}
                  className={`${pill} ${homeworkFilter === filter ? 'bg-primary-navy dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary' : 'bg-soft-blue dark:bg-dark-surface-container-high text-primary-navy dark:text-dark-on-surface'}`}
                >
                  {en
                    ? { all: 'All', pending: 'Pending', graded: 'Graded' }[filter]
                    : { all: 'الكل', pending: 'معلّق', graded: 'مُقيّم' }[filter]}{' '}
                  (
                  {filter === 'all'
                    ? data.homework.length
                    : data.homework.filter((item) =>
                        filter === 'pending' ? !item.submittedAt : !!item.publishedAt
                      ).length}
                  )
                </button>
              ))}
            </div>
            <section className="flex flex-col gap-gutter-md">
              {assignments.map((item) => (
                <article
                  key={item.sessionId}
                  className={`${card} ${!item.submittedAt ? 'border-2 border-primary-gold/40' : ''} flex flex-col gap-gutter-md`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center gap-gutter-xs flex-wrap">
                        <span
                          className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${item.publishedAt ? 'bg-light-success-container text-light-on-success-container' : item.submittedAt ? 'bg-soft-blue text-primary-navy' : 'bg-light-warning-container text-light-on-warning-container'}`}
                        >
                          {item.publishedAt
                            ? en
                              ? 'Graded'
                              : 'مُقيّم'
                            : item.submittedAt
                              ? en
                                ? 'Submitted'
                                : 'تم التسليم'
                              : en
                                ? 'Awaiting submission'
                                : 'بانتظار التسليم'}
                          {item.gradePercent !== null ? ` • ${item.gradePercent}%` : ''}
                        </span>
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {item.submittedAt
                            ? `${en ? 'Submitted' : 'تم التسليم'}: ${date(item.submittedAt, en)}`
                            : item.dueAt
                              ? `${en ? 'Due' : 'آخر موعد'}: ${date(item.dueAt, en)}`
                              : ''}
                        </span>
                      </div>
                      <h2 className={title}>{item.title}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setExpanded(expanded === item.sessionId ? null : item.sessionId)
                      }
                      aria-expanded={expanded === item.sessionId}
                      className={`${pill} bg-soft-blue dark:bg-dark-primary-container text-primary-navy dark:text-dark-on-primary-container shrink-0`}
                    >
                      {en ? 'View homework details' : 'عرض تفاصيل الواجب'}
                    </button>
                  </div>
                  {item.publishedAt && item.feedback && (
                    <div className="p-gutter-md rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high">
                      <span className="font-label text-label-sm text-primary-navy dark:text-dark-primary">
                        {en ? 'Teacher feedback' : 'ملاحظة المعلم'}
                      </span>
                      <p className={muted}>{item.feedback}</p>
                    </div>
                  )}
                  {expanded === item.sessionId && (
                    <div className="p-gutter-md rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high">
                      <p className={muted}>
                        {en ? 'Grade' : 'الدرجة'}:{' '}
                        {item.gradePercent === null ? '—' : `${item.gradePercent}%`}
                      </p>
                      <p className={muted}>
                        {en ? 'Teacher feedback' : 'ملاحظة المعلم'}: {item.feedback || '—'}
                      </p>
                      <Link
                        href="/parent/homework"
                        className="font-label text-label-sm text-primary-navy dark:text-dark-primary"
                      >
                        {en ? 'Open existing homework record' : 'عرض سجل الواجبات الكامل'}
                      </Link>
                    </div>
                  )}
                </article>
              ))}
              {!assignments.length && (
                <Empty
                  en={en}
                  text={en ? 'No homework in this filter.' : 'لا توجد واجبات في هذا التصنيف.'}
                />
              )}
            </section>
          </>
        )}
      </main>
    </ParentShell>
  );
}
