'use client';
import AccountMenu from '@/components/shared/AccountMenu';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { statusLabel } from '../parent-stitch/statusLabel';
import { levelLabel, formatNumber } from '../shared/locale';
import MidadLogo from '@/components/MidadLogo';
import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { API_URL } from '@/lib/config';
import '@/components/student-stitch/student-stitch.css';
import { useStudentLanguage } from '@/components/student-stitch/localization';
import { teacherError, localizeTeacher, teacherText } from './teacher-localization';

type Session = {
  id: string;
  courseId: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  individualStudentId?: string | null;
  individualStudent?: { user: { name: string } } | null;
  course: { title: string; timeZone: string; level?: string };
};
type Course = {
  id: string;
  title: string;
  description: string;
  level: string;
  format: string;
  coverImageUrl?: string | null;
  timeZone: string;
  _count: { enrollments: number; content: number };
  classSessions: { id: string; scheduledAt: string }[];
};
type Overview = {
  courses: Course[];
  sessions: Session[];
  upcomingPlacements: {
    id: string;
    startsAt: string;
    student: { user: { name: string } } | null;
  }[];
  counts: {
    courses: number;
    students: number;
    pendingHomework: number;
    pendingWriting: number;
    pendingReports: number;
    placements: number;
  };
  messages: {
    id: string;
    body: string;
    parent: { user: { name: string } };
    student: { user: { name: string } };
  }[];
};
type StudentRow = {
  id: string;
  name: string;
  avatarUrl: string | null;
  age: number;
  level: string;
  courses: { id: string; title: string; accessStatus?:string }[];
  attendance: { attended: number; total: number };
  pendingReports: number;
};
type CourseDetail = {
  course: {
    id: string;
    title: string;
    description: string;
    level: string;
    format: string;
    content: {
      id: string;
      title: string;
      description: string;
      type: string;
      order: number;
      taught?: boolean;
    }[];
    enrollments: {
      studentId: string;
      student: { level: string; user: { name: string; avatarUrl: string | null } };
    }[];
  };
  sessions: {
    id: string;
    title: string;
    scheduledAt: string;
    status: string;
    materials: { id: string; title: string; type: string }[];
    homework: { title: string; dueAt: string | null } | null;
  }[];
  progress: { studentId: string; completed: number; total: number; attended: number }[];
};
type StudentDetail = {
  student: {
    id: string;
    age: number;
    level: string;
    totalPoints: number;
    user: { name: string; avatarUrl: string | null };
    parent: { user: { name: string } } | null;
  };
  course: { id: string; title: string };
  skills: { status: string; note: string; skill: { title: string } }[];
  reports: {
    id: string;
    performance: string;
    note: string;
    publishedAt: string;
    session: { title: string; scheduledAt: string };
  }[];
  attendance: { attended: number; total: number };
  homework: { submitted: number; graded: number };
  games: { completed: number };
  notes: { id: string; body: string; createdAt: string }[];
};
export const icon = (name: string, size = 20) => (
  <span
    className={`material-symbols-outlined text-[${size}px]`}
    style={{ fontSize: size }}
    aria-hidden="true"
  >
    {name}
  </span>
);
const card =
  'bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/40 flex flex-col gap-gutter-md';
const button =
  'inline-flex items-center justify-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm';
const dateText = (english: boolean, value: string, timeZone = 'Europe/Istanbul') => {
  const date = new Date(value);
  const day = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).format(date);
  const today = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  }).format(new Date());
  const locale = english ? 'en' : 'ar';
  const time = date.toLocaleTimeString(locale, { timeStyle: 'short', timeZone });
  const label = day === today ? teacherText('اليوم', english) : date.toLocaleDateString(locale, {dateStyle:'medium', timeZone});
  return label + ' ' + time;
};
const timeRange = (english: boolean, value: string, duration: number, timeZone: string) => {
  const format = new Intl.DateTimeFormat(english ? 'en' : 'ar', { timeStyle: 'short', timeZone });
  return format.formatRange(new Date(value), new Date(new Date(value).getTime() + duration * 60000));
};
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API_URL + path, {
    ...init,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? ''}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'تعذر تحميل بيانات المعلم');
  return json.data as T;
}
export function useData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!path) { setLoading(false); return; }
    let active = true;
    setLoading(true);
    request<T>(path)
      .then((value) => {
        if (active) setData(value);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [path]);
  return { data, error, loading, setData };
}
export function Shell({
  active,
  children,
  contextual,
}: {
  active: string;
  children: React.ReactNode;
  contextual?: { title: React.ReactNode; back: string; backLabel: string; action?: React.ReactNode; width?: 960 | 1040 | 1140 | 1240; naturalTitle?: boolean };
}) {
  const { user } = useAuth();
  const english = useStudentLanguage();
  const nav = [
    { href: '/teacher', label: 'الرئيسية', mobile: 'الرئيسية', symbol: 'home', key: 'home' },
    {
      href: '/teacher/calendar',
      label: 'الجدول',
      mobile: 'الجدول',
      symbol: 'calendar_month',
      key: 'schedule',
    },
    {
      href: '/teacher/students',
      label: 'الطلاب',
      mobile: 'الطلاب',
      symbol: 'groups',
      key: 'students',
    },
    {
      href: '/teacher/courses',
      label: 'المحتوى التعليمي',
      mobile: 'المحتوى',
      symbol: 'library_books',
      key: 'content',
    },
    { href: '/teacher/more', label: 'المزيد', mobile: 'المزيد', symbol: 'tune', key: 'more' },
  ];
  const content = (
    <div
      dir="rtl"
      className="student-stitch min-h-[1024px] flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased teacher-stitch"
    >
      {contextual ? (
        <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40">
          <div className={`${contextual.width === 960 ? 'max-w-[960px]' : contextual.width === 1040 ? 'max-w-[1040px]' : contextual.width === 1140 ? 'max-w-[1140px]' : 'max-w-[1240px]'} mx-auto px-gutter-lg h-20 flex items-center justify-between gap-gutter-md`}>
            <Link
              href={contextual.back}
              className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm"
            >
              {icon(english ? 'arrow_back' : 'arrow_forward')}
              <span>{contextual.backLabel}</span>
            </Link>
            <h1 className={`font-title text-title-lg text-primary-navy ${contextual.naturalTitle ? '' : 'text-center leading-tight'}`}>
              {contextual.title}
            </h1>
            <LanguageSwitcher />
            {contextual.action ?? (
              <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm">
                منهج الأكاديمية المعتمد
              </span>
            )}
          </div>
        </header>
      ) : (
        <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
          <div className="max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl h-20 flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm shrink-0">
              <Link href="/teacher" className="flex items-center gap-gutter-sm">
                <MidadLogo alt={teacherText('أكاديمية مداد', english)} className="h-11 w-11" />
              </Link>
              <span className="hidden sm:inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm">
                بوابة المعلم
              </span>
            </div>
            <nav className="hidden lg:flex items-center gap-gutter-xs" aria-label="تنقل المعلم">
              {nav.map((item) => (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active === item.key ? 'page' : undefined}
                  className={`inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full font-label text-label-lg whitespace-nowrap ${active === item.key ? 'bg-soft-blue dark:bg-dark-primary-container text-primary-navy dark:text-dark-on-primary-container' : 'text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60'}`}
                >
                  {icon(item.symbol)}
                  <span>{item.label}</span>
                </Link>
              ))}
            </nav>
            <div className="flex items-center gap-gutter-sm shrink-0">
              <LanguageSwitcher />
              <Link
                href="/teacher/notifications"
                aria-label="رسائل أولياء الأمور"
                className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-soft-blue dark:bg-dark-surface-container-high text-primary-navy dark:text-dark-on-surface"
              >
                {icon('notifications', 22)}
              </Link>
              <AccountMenu className="inline-flex items-center gap-gutter-xs p-1 pl-gutter-md rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/50">
                {user?.avatarUrl ? (
                  <Image width={36} height={36} unoptimized loading="eager" src={user.avatarUrl} alt="" className="w-9 h-9 rounded-full object-cover" />
                ) : (
                  <span className="w-9 h-9 rounded-full bg-soft-blue text-deep-navy inline-flex items-center justify-center">
                    {icon('person', 22)}
                  </span>
                )}
                <span className="hidden sm:inline font-label text-label-sm text-primary-navy dark:text-dark-on-surface">
                  <bdi dir="auto">{user?.name}</bdi>
                </span>
              </AccountMenu>
            </div>
          </div>
        </header>
      )}
      {children}
      {!contextual && (
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant/40 px-gutter-sm h-20 grid grid-cols-5 items-center"
          aria-label="تنقل الجوال للمعلم"
        >
          {nav.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              aria-current={active === item.key ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 min-h-12 ${active === item.key ? 'text-primary-navy' : 'text-light-on-surface-variant'}`}
            >
              {icon(item.symbol, 22)}
              <span className="font-label text-label-sm">{item.mobile}</span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
  return localizeTeacher(content, english);
}
function State({ loading, error, empty }: { loading: boolean; error: string; empty?: string }) {
  const english = useStudentLanguage();
  return loading ? (
    <p role="status" className="font-body text-body-md">
      {english ? 'Loading data…' : 'جارٍ تحميل البيانات…'}
    </p>
  ) : error ? (
    <p role="alert" className="text-light-error">
      {teacherError(error, english)}
    </p>
  ) : empty ? (
    <p className="font-body text-body-md text-light-on-surface-variant">{localizeTeacher(empty, english)}</p>
  ) : null;
}
export function TeacherDashboard() {
  const { user } = useAuth();
  const english = useStudentLanguage();
  const router = useRouter();
  const { data, loading, error } = useData<Overview>('/api/teacher/experience');
  const [starting, setStarting] = useState(false);
  const [actionError, setActionError] = useState('');
  const next =
    data?.sessions.find((s) => s.status === 'LIVE') ??
    data?.sessions.find(
      (s) => s.status === 'SCHEDULED' && new Date(s.scheduledAt).getTime() >= Date.now() - 86400000
    );
  async function start() {
    if (!next || starting) return;
    setStarting(true);
    setActionError('');
    try {
      if (next.status !== 'LIVE')
        await request(`/api/sessions/${next.id}/start`, { method: 'PATCH' });
      router.push(`/classroom/${next.courseId}`);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'تعذر بدء الحصة');
      setStarting(false);
    }
  }
  return (
    <Shell active="home">
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg">
        <State loading={loading} error={error} />
        {actionError && (
          <p role="alert" className="text-light-error">
            {teacherError(actionError, english)}
          </p>
        )}
        <section
          className={`${card} border-2 border-primary-gold/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] lg:flex-row lg:items-center justify-between`}
        >
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-xs">
              {next && (
                <span className="px-gutter-md py-0.5 rounded-full bg-light-warning-container text-light-on-warning-container font-label text-label-sm tabular-nums">
                  {next.status === 'LIVE'
                    ? 'الحصة مباشرة'
                    : (() => {
                        const minutes = Math.round(
                          (new Date(next.scheduledAt).getTime() - Date.now()) / 60000
                        );
                        return minutes > 0 && minutes <= 60
                          ? `${teacherText('تبدأ خلال', english)} ${formatNumber(english ? 'en' : 'ar', minutes)} ${teacherText('دقيقة', english)}`
                          : dateText(english, next.scheduledAt, next.course.timeZone);
                      })()}
                </span>
              )}
              <span className="font-label text-label-sm text-light-on-surface-variant">
                مرحباً، <bdi dir="auto">{user?.name}</bdi>
              </span>
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface text-balance">
              {next ? `${teacherText('الحصة القادمة:', english)} ${next.title}` : 'لا توجد حصة قادمة'}
            </h1>
            {next && (
              <p className="font-body text-body-md text-light-on-surface-variant">
                <bdi dir="auto">{next.individualStudent?.user.name || next.course.title}</bdi> •{' '}
                {next.individualStudentId ? 'حصة فردية' : 'حصة جماعية'}
                {next.course.level ? ` (${levelLabel(next.course.level, english)})` : ''} •{' '}
                {timeRange(english, next.scheduledAt, next.durationMinutes, next.course.timeZone)}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
            {next && (
              <button
                type="button"
                disabled={starting}
                onClick={start}
                className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B]"
              >
                {icon('videocam', 22)}
                <span>{starting ? 'جارٍ البدء…' : 'بدء الفصل الدراسي'}</span>
              </button>
            )}
            {next && (
              <Link href={`/teacher/lessons/${next.id}/prepare`} className={button}>
                {icon('edit_note')}
                <span>تحضير الدرس</span>
              </Link>
            )}
          </div>
        </section>
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          {[
            [
              'إجمالي الطلاب',
              data?.counts.students ?? 0,
              english ? `in ${data?.counts.courses ?? 0} active ${(data?.counts.courses ?? 0) === 1 ? 'course' : 'courses'}` : `في ${data?.counts.courses ?? 0} دورات نشطة`,
            ],
            [
              'واجبات بانتظار التصحيح',
              data?.counts.pendingHomework ?? 0,
              english ? `${data?.counts.pendingWriting ?? 0} handwriting ${(data?.counts.pendingWriting ?? 0) === 1 ? 'exercise' : 'exercises'}` : `${data?.counts.pendingWriting ?? 0} تمارين خط يدوي`,
            ],
            ['تقييمات طلاب معلقة', data?.counts.pendingReports ?? 0, 'تقارير حصص'],
            ['تقييمات تحديد مستوى', data?.counts.placements ?? 0, 'تقييمات مسندة'],
          ].map(([label, value, detail], index) => (
            <article
              key={label}
              className="min-w-0 bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl p-gutter-md border border-light-outline-variant/40 flex flex-col gap-gutter-xs"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {label}
              </span>
              <p className={`min-w-0 font-headline text-primary-navy dark:text-dark-on-surface tabular-nums leading-tight break-words [overflow-wrap:anywhere] ${english ? 'text-[clamp(1.05rem,5vw,1.75rem)]' : 'text-headline-md'}`}>
                {value}
                {' '}{english
                  ? (index === 0 ? (Number(value) === 1 ? 'student' : 'students') : index === 1 ? (Number(value) === 1 ? 'assignment' : 'assignments') : index === 2 ? (Number(value) === 1 ? 'report' : 'reports') : (Number(value) === 1 ? 'upcoming assessment' : 'upcoming assessments'))
                  : (index === 0 ? (Number(value) === 1 ? 'طالب' : Number(value) === 2 ? 'طالبان' : Number(value) < 11 ? 'طلاب' : 'طالبًا') : index === 1 ? (Number(value) === 1 ? 'واجب' : Number(value) === 2 ? 'واجبان' : Number(value) < 11 ? 'واجبات' : 'واجبًا') : index === 2 ? (Number(value) === 1 ? 'تقرير' : Number(value) === 2 ? 'تقريران' : Number(value) < 11 ? 'تقارير' : 'تقريرًا') : 'قادمة')}
              </p>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {detail}
              </span>
            </article>
          ))}
        </section>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className={`${card} lg:col-span-8`}>
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">
                جدول التدريس اليوم
              </h2>
              <Link href="/teacher/calendar" className="font-label text-label-sm text-primary-navy">
                عرض الجدول الكامل
              </Link>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              {data?.sessions
                .filter((s) => new Date(s.scheduledAt).toDateString() === new Date().toDateString())
                .slice(0, 2)
                .map((s, i) => (
                  <Link
                    key={s.id}
                    href={`/teacher/lessons/${s.id}/prepare`}
                    className={`p-gutter-md rounded-xl ${i === 0 ? 'bg-warm-cream border border-primary-gold/30' : 'bg-soft-canvas'} flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md`}
                  >
                    <div>
                      <span className="font-label text-label-sm text-light-secondary tabular-nums">
                        {dateText(english, s.scheduledAt, s.course.timeZone)} •{' '}
                        {s.individualStudentId ? 'فردية' : 'مجموعة'}
                      </span>
                      <h3 className="font-title text-title-md text-primary-navy"><bdi dir="auto">{s.title}</bdi></h3>
                    </div>
                    <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm self-start sm:self-center">
                      عرض التحضير
                    </span>
                  </Link>
                ))}
              {data?.upcomingPlacements
                ?.filter((p) => new Date(p.startsAt).toDateString() === new Date().toDateString())
                .slice(0, 1)
                .map((p) => (
                  <Link
                    key={p.id}
                    href="/teacher/placement"
                    className="p-gutter-md rounded-xl bg-soft-canvas flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
                  >
                    <div>
                      <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                        {dateText(english, p.startsAt)} • تحديد مستوى
                      </span>
                      <h3 className="font-title text-title-md text-primary-navy">
                        تقييم مجاني: الطالب <bdi dir="auto">{p.student?.user.name}</bdi>
                      </h3>
                    </div>
                    <span className="min-h-10 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm self-start sm:self-center inline-flex items-center">
                      مراجعة النتائج
                    </span>
                  </Link>
                ))}
              {!loading &&
                !data?.sessions.some(
                  (s) => new Date(s.scheduledAt).toDateString() === new Date().toDateString()
                ) && <p>لا توجد حصص اليوم.</p>}
            </div>
          </section>
          <aside className="lg:col-span-4 flex flex-col gap-gutter-lg">
            <section id="messages" className={card}>
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-md text-primary-navy">رسائل أولياء الأمور</h2>
                {!!data?.messages.length && (
                  <span className="px-gutter-sm py-0.5 rounded-full bg-primary-gold text-deep-navy font-label text-label-sm tabular-nums">
                    {data.messages.length} رسائل
                  </span>
                )}
              </div>
              {data?.messages.slice(0, 1).map((m) => (
                <div
                  key={m.id}
                  className="p-gutter-sm rounded-xl bg-soft-blue/50 flex flex-col gap-gutter-xs"
                >
                  <span className="font-title text-title-md text-primary-navy">
                    <bdi dir="auto">{m.parent.user.name}</bdi> (ولي أمر <bdi dir="auto">{m.student.user.name}</bdi>)
                  </span>
                  <p className="font-label text-label-sm text-light-on-surface-variant"><bdi dir="auto">{m.body}</bdi></p>
                </div>
              ))}
              {!data?.messages.length && (
                <p className="text-light-on-surface-variant">لا توجد رسائل بعد.</p>
              )}
              <Link href="/teacher/communication" className="font-label text-label-sm text-primary-navy">فتح صندوق الرسائل</Link>
            </section>
            <section className={card}>
              <h2 className="font-title text-title-md text-primary-navy">إجراءات سريعة</h2>
              <Link href="/teacher/homework" className={`${button} w-full justify-between`}>
                تصحيح الواجبات المعلقة {icon(english ? 'arrow_forward' : 'arrow_back')}
              </Link>
              <Link href="/teacher/progress-reports" className={`${button} w-full justify-between`}>
                تقارير الحصص {icon(english ? 'arrow_forward' : 'arrow_back')}
              </Link>
            </section>
          </aside>
        </div>
      </main>
    </Shell>
  );
}

type CalendarData = {
  sessions: Session[];
  placements: {
    id: string;
    startsAt: string;
    durationMinutes: number;
    student: { user: { name: string } } | null;
  }[];
  proposals: {
    id: string;
    courseId: string;
    startsAt: string;
    durationMinutes: number;
    approvedAt: string | null;
    course: { title: string };
  }[];
};
export function TeacherCalendar() {
  const english = useStudentLanguage();
  const { data, loading, error } = useData<CalendarData>('/api/teacher/experience/calendar');
  const courses =
    useData<Overview>('/api/teacher/experience').data?.courses.filter(
      (c) => c.format === 'INDIVIDUAL'
    ) ?? [];
  const [view, setView] = useState<'day' | 'week' | 'month'>('week');
  const [form, setForm] = useState(false);
  const [courseId, setCourseId] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [duration, setDuration] = useState(45);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const filtered = useMemo(() => {
    const now = new Date();
    const end = new Date(now);
    end.setDate(now.getDate() + (view === 'day' ? 1 : view === 'week' ? 7 : 31));
    return [
      ...(data?.sessions ?? []).map((s) => ({
        id: s.id,
        date: s.scheduledAt,
        title: s.title,
        detail: `${s.course.title} • ${formatNumber(english ? 'en' : 'ar', s.durationMinutes)} ${teacherText('د', english)}`,
        status: s.status,
        href: `/teacher/lessons/${s.id}/prepare`,
      })),
      ...(data?.placements ?? []).map((p) => ({
        id: p.id,
        date: p.startsAt,
        title: `${teacherText('تقييم الطالب', english)} ${p.student?.user.name ?? ''}`,
        detail: `${teacherText('تحديد مستوى •', english)} ${formatNumber(english ? 'en' : 'ar', p.durationMinutes)} ${teacherText('د', english)}`,
        status: 'PLACEMENT',
        href: '/teacher/placement',
      })),
      ...(data?.proposals ?? []).map((p) => ({
        id: p.id,
        date: p.startsAt,
        title: p.course.title,
        detail: teacherText('وقت تفرغ مقترح', english),
        status: p.approvedAt ? 'APPROVED' : 'PENDING',
        href: '/teacher/calendar',
      })),
    ]
      .filter(
        (x) =>
          new Date(x.date) >= new Date(now.getFullYear(), now.getMonth(), now.getDate()) &&
          new Date(x.date) < end
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [data, view, english]);
  async function propose(e: React.FormEvent) {
    e.preventDefault();
    if (!courseId || !startsAt) return;
    setSaving(true);
    setNotice('');
    try {
      await request(`/api/teacher/experience/courses/${courseId}/availability`, {
        method: 'POST',
        body: JSON.stringify({
          startsAt: new Date(startsAt).toISOString(),
          durationMinutes: duration,
        }),
      });
      setNotice('أُرسل الوقت المقترح للموافقة الإدارية.');
      setForm(false);
    } catch (x) {
      setNotice(x instanceof Error ? x.message : 'تعذر إرسال المقترح');
    } finally {
      setSaving(false);
    }
  }
  return (
    <Shell active="schedule">
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">
              تقويم التدريس
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              الحصص الفردية والجماعية، تقييمات تحديد المستوى، وإدارة أوقات التفرغ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-xs">
            {(
              [
                ['day', 'يومي'],
                ['week', 'أسبوعي'],
                ['month', 'شهري'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setView(key)}
                aria-pressed={view === key}
                className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${view === key ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setForm(!form)}
              className="min-h-10 px-gutter-md rounded-full bg-primary-gold text-deep-navy font-label text-label-sm"
            >
              إدارة التفرغ
            </button>
          </div>
        </div>
        <State loading={loading} error={error} />
        {notice && (
          <p role="status" className="font-label text-label-sm">
            {teacherError(notice, english)}
          </p>
        )}
        {form && (
          <form onSubmit={propose} className={`${card} max-w-xl`}>
            <h2 className="font-title text-title-md text-primary-navy">
              اقتراح وقت تفرغ لحصة فردية
            </h2>
            <p className="text-light-on-surface-variant">يصبح الموعد متاحاً بعد موافقة الإدارة.</p>
            <label>
              الدورة
              <select
                required
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="block w-full min-h-11 rounded-md border p-gutter-sm"
              >
                <option value="">اختر الدورة</option>
                {courses.map((c) => (
                  <option dir="auto" key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              الموعد
              <input
                required
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="block w-full min-h-11 rounded-md border p-gutter-sm"
              />
            </label>
            <label>
              المدة بالدقائق
              <input
                required
                type="number"
                min="15"
                max="180"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="block w-full min-h-11 rounded-md border p-gutter-sm"
              />
            </label>
            <button disabled={saving} type="submit" className={`${button} bg-primary-gold`}>
              {saving ? 'جارٍ الإرسال…' : 'إرسال المقترح'}
            </button>
          </form>
        )}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          {filtered.map((entry, i) => (
            <Link
              key={`${entry.status}-${entry.id}`}
              href={entry.href}
              className={`rounded-xl p-gutter-md border flex flex-col gap-gutter-xs h-full ${i === 0 ? 'bg-light-surface-container-lowest border-2 border-primary-gold/50' : 'bg-light-surface-container-lowest border-light-outline-variant/40'}`}
            >
              <div className="flex items-center justify-between gap-gutter-xs">
                <span
                  className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${entry.status === 'PLACEMENT' ? 'bg-pastel-lavender text-on-pastel-lavender' : entry.status === 'COMPLETED' ? 'bg-light-success-container text-light-on-success-container' : entry.status === 'CANCELED' ? 'bg-light-error-container text-light-on-error-container' : 'bg-light-warning-container text-light-on-warning-container'}`}
                >
                  {entry.status === 'PLACEMENT'
                    ? 'تحديد مستوى'
                    : entry.status === 'COMPLETED'
                      ? 'مكتملة'
                      : entry.status === 'CANCELED'
                        ? 'ملغاة'
                        : entry.status === 'PENDING'
                          ? 'بانتظار الموافقة'
                          : 'قادمة'}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                  {dateText(english, entry.date)}
                </span>
              </div>
              <h2 className="font-title text-title-md text-primary-navy"><bdi dir="auto">{entry.title}</bdi></h2>
              <p className="font-label text-label-sm text-light-on-surface-variant">
                {entry.detail}
              </p>
            </Link>
          ))}
          {!loading && !filtered.length && (
            <p className="font-body text-body-md text-light-on-surface-variant">
              لا توجد مواعيد في الفترة المحددة.
            </p>
          )}
        </section>
      </main>
    </Shell>
  );
}
export function TeacherCourses() {
  const english = useStudentLanguage();
  const { data, loading, error } = useData<Overview>('/api/teacher/experience');
  return (
    <Shell active="content">
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">
            دوراتي التدريسية
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            الدورات المسندة إليك، نسب إنجاز المنهج، والطلاب المسجلون.
          </p>
        </div>
        <State
          loading={loading}
          error={error}
          empty={!loading && !data?.courses.length ? 'لا توجد دورات مسندة إليك.' : undefined}
        />
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
          {data?.courses.map((c) => {
            const taught = Math.min(
              c._count.content,
              (c as Course & { taughtCount?: number }).taughtCount ?? 0
            );
            const pct = c._count.content ? Math.round((taught / c._count.content) * 100) : 0;
            return (
              <article key={c.id} className={`${card} h-full`}>
                <div className="flex items-center justify-between">
                  <span className="px-gutter-md py-0.5 rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">
                    {c.format === 'INDIVIDUAL' ? 'دورة فردية' : 'مجموعة'} • {levelLabel(c.level, english)}
                  </span>
                  <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                    {c._count.enrollments === 1 ? 'طالب واحد' : `${formatNumber(english ? 'en' : 'ar', c._count.enrollments)} ${teacherText('طلاب', english)}`}
                  </span>
                </div>
                <h2 className="font-title text-title-lg text-primary-navy"><bdi dir="auto">{c.title}</bdi></h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  <bdi dir="auto">{c.description}</bdi>
                  {c.classSessions[0] &&
                    ` ${teacherText('• الحصة القادمة:', english)} ${dateText(english, c.classSessions[0].scheduledAt, c.timeZone)}`}
                </p>
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex justify-between font-label text-label-sm">
                    <span>تقدم المنهج</span>
                    <span className="tabular-nums">
                      {formatNumber(english ? 'en' : 'ar', taught)} / {formatNumber(english ? 'en' : 'ar', c._count.content)} وحدة ({formatNumber(english ? 'en' : 'ar', pct)}%)
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-soft-blue overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary-navy"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
                <div className="mt-auto flex flex-wrap gap-gutter-sm">
                  <Link
                    href={`/teacher/courses/${c.id}`}
                    className="flex-1 inline-flex items-center justify-center min-h-11 px-gutter-md rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm"
                  >
                    فتح مساحة الدورة
                  </Link>
                  {c.classSessions[0] && (
                    <Link
                      href={`/teacher/lessons/${c.classSessions[0].id}/prepare`}
                      className={`${button} bg-primary-gold`}
                    >
                      تحضير الحصة
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      </main>
    </Shell>
  );
}
const materialTypes: Record<string, [string, string]> = {
  VIDEO: ['فيديو', 'Video'],
  IMAGE: ['صورة', 'Image'],
  PDF: ['PDF', 'PDF'],
  EXERCISE: ['تمرين', 'Exercise'],
};

export function TeacherCourseWorkspace({ courseId }: { courseId: string }) {
  const english = useStudentLanguage();
  const { data, loading, error } = useData<CourseDetail>(
    `/api/teacher/experience/courses/${courseId}`
  );
  const nextSession = data?.sessions.filter((session) => session.status === 'SCHEDULED').sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())[0];
  return (
    <Shell
      active="content"
      contextual={{
        title: data?.course.title ? <bdi dir="auto">{data.course.title}</bdi> : 'مساحة الدورة',
        back: '/teacher/courses',
        backLabel: 'دوراتي',
      }}
    >
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <State loading={loading} error={error} />
        {data && (
          <>
            <section className="lg:col-span-8 flex flex-col gap-gutter-md">
              <div className={`${card}`}>
                <h2 className="font-title text-title-lg text-primary-navy">هيكل المنهج والوحدات</h2>
                <div className="flex flex-col gap-gutter-sm">
                  {data.course.content.map((item, index) => (
                    <Link
                      key={item.id}
                      href={nextSession && !item.taught && index === data.course.content.findIndex((x) => !x.taught) ? `/teacher/lessons/${nextSession.id}/prepare` : `/teacher/library?courseId=${encodeURIComponent(courseId)}`}
                      className={`p-gutter-md rounded-xl flex ${item.taught || index !== data.course.content.findIndex((x) => !x.taught) ? 'items-center' : 'flex-col sm:flex-row sm:items-center'} justify-between gap-gutter-sm ${item.taught ? 'bg-pastel-mint text-on-pastel-mint' : index === data.course.content.findIndex((x) => !x.taught) ? 'bg-warm-cream border border-primary-gold/40' : 'bg-soft-canvas'}`}
                    >
                      <div>
                        <span className="font-label text-label-sm">
                          الدرس {index + 1} • {item.taught ? 'تم تدريسه' : 'قادم'}
                        </span>
                        <h3 className="font-title text-title-md text-primary-navy"><bdi dir="auto">{item.title}</bdi></h3>
                      </div>
                      {item.taught ? (
                        icon('check_circle')
                      ) : index === data.course.content.findIndex((x) => !x.taught) ? (
                        <span className="inline-flex items-center justify-center min-h-11 px-gutter-md rounded-full bg-primary-gold text-deep-navy font-label text-label-sm">{nextSession ? 'تحضير الدرس' : 'عرض المحتوى'}</span>
                      ) : (
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          {materialTypes[item.type]?.[english ? 1 : 0] ?? item.type}
                        </span>
                      )}
                    </Link>
                  ))}
                  {!data.course.content.length && <p>لم تضف الإدارة محتوى لهذه الدورة بعد.</p>}
                </div>
              </div>
              <div className={card}>
                <h2 className="font-title text-title-md text-primary-navy">
                  المواد التعليمية والواجبات المسندة
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  {data.sessions
                    .flatMap((s) => [
                      ...s.materials.map((m) => ({
                        key: m.id,
                        title: m.title,
                        detail: s.title,
                        href: `/teacher/lessons/${s.id}/prepare`,
                      })),
                      ...(s.homework
                        ? [
                            {
                              key: s.id + '-homework',
                              title: s.homework.title,
                              detail: s.title,
                              href: `/teacher/homework/${s.id}`,
                            },
                          ]
                        : []),
                    ])
                    .slice(0, 8)
                    .map((item) => (
                      <Link
                        key={item.key}
                        href={item.href}
                        className="p-gutter-md rounded-xl bg-soft-canvas"
                      >
                        <p className="font-title text-title-md text-primary-navy"><bdi dir="auto">{item.title}</bdi></p>
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          {item.detail}
                        </span>
                      </Link>
                    ))}
                  {!data.sessions.some((s) => s.materials.length || s.homework) && (
                    <p>لا توجد مواد أو واجبات مسندة.</p>
                  )}
                </div>
              </div>
            </section>
            <aside className={`${card} lg:col-span-4`}>
              <h2 className="font-title text-title-lg text-primary-navy">
                الطلاب المسجلون ({data.course.enrollments.length})
              </h2>
              <ul className="flex flex-col gap-gutter-sm">
                {data.course.enrollments.map((e) => {
                  const p = data.progress.find((x) => x.studentId === e.studentId);
                  return (
                    <li key={e.studentId}>
                      <Link
                        href={`/teacher/students/${e.studentId}?courseId=${courseId}`}
                        className="p-gutter-sm rounded-xl bg-soft-canvas flex items-center justify-between"
                      >
                        <span className="font-title text-title-md text-primary-navy">
                          <bdi dir="auto">{e.student.user.name}</bdi>
                        </span>
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          {p?.completed ?? 0}/{p?.total ?? 0}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </aside>
          </>
        )}
      </main>
    </Shell>
  );
}

export function TeacherStudents() {
  const english = useStudentLanguage();
  const { data, loading, error } = useData<StudentRow[]>('/api/teacher/experience/students');
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('');
  const levels = [...new Set(data?.map((s) => s.level) ?? [])];
  const filtered =
    data?.filter(
      (s) =>
        (s.name.toLowerCase().includes(search.trim().toLowerCase()) ||
          s.courses.some((c) => c.title.toLowerCase().includes(search.trim().toLowerCase()))) &&
        (!level || s.level === level)
    ) ?? [];
  return (
    <Shell active="students">
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
              دليل الطلاب
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              البحث والتصفية حسب الدورة أو المستوى، ومتابعة التقييمات المعلقة.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم الطالب..."
              aria-label="ابحث باسم الطالب"
              className="min-h-11 px-gutter-md rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-body-md"
            />
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              aria-label="المستوى"
              className="min-h-11 px-gutter-md rounded-full bg-soft-blue border-0 text-primary-navy font-label text-label-sm"
            >
              <option value="">كل المستويات</option>
              {levels.map((l) => (
                <option key={l} value={l}>
                  {levelLabel(l, english)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <State
          loading={loading}
          error={error}
          empty={!loading && !filtered.length ? 'لا يوجد طلاب مطابقون.' : undefined}
        />
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">
          {filtered.map((s) => {
            const pct = s.attendance.total
              ? Math.round((s.attendance.attended / s.attendance.total) * 100)
              : null;
            return (
              <article key={s.id} className={`${card} h-full`}>
                <div className="flex items-center gap-gutter-md">
                  {s.avatarUrl ? (
                    <Image width={56} height={56} unoptimized loading="eager"
                      src={s.avatarUrl}
                      alt=""
                      className="w-14 h-14 rounded-full object-cover border-2 border-primary-gold"
                    />
                  ) : (
                    <span className="w-14 h-14 rounded-full bg-soft-blue inline-flex items-center justify-center">
                      {icon('person', 28)}
                    </span>
                  )}
                  <div>
                    <h2 className="font-title text-title-md text-primary-navy"><bdi dir="auto">{s.name}</bdi></h2>
                    <p
                      className="font-label text-label-sm text-light-on-surface-variant line-clamp-1"
                      title={s.courses.map((c) => c.title+(c.accessStatus==='EXPIRED'?(english?' (expired)':' (منتهي)'):'')).join(english ? ', ' : '، ')}
                    >
                      {levelLabel(s.level, english)} • {s.courses.map((c) => c.title+(c.accessStatus==='EXPIRED'?(english?' (expired)':' (منتهي)'):'')).join(english ? ', ' : '، ')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between font-label text-label-sm">
                  <span className="px-gutter-sm py-0.5 rounded-full bg-light-success-container text-light-on-success-container tabular-nums">
                    {pct === null ? 'لا توجد حصص مكتملة' : `${teacherText('حضور', english)} ${formatNumber(english ? 'en' : 'ar', pct)}%`}
                  </span>
                  <span className="px-gutter-sm py-0.5 rounded-full bg-light-warning-container text-light-on-warning-container">
                    {s.pendingReports ? `${formatNumber(english ? 'en' : 'ar', s.pendingReports)} ${teacherText('تقييم معلق', english)}` : 'التقارير محدّثة'}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-soft-blue overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary-navy"
                    style={{ width: `${pct ?? 0}%` }}
                  />
                </div>
                <Link
                  href={`/teacher/students/${s.id}?courseId=${s.courses[0]?.id}`}
                  className={`${button} mt-auto w-full`}
                >
                  عرض الملف التعليمي
                </Link>
              </article>
            );
          })}
        </section>
      </main>
    </Shell>
  );
}
export function TeacherStudentProfile({
  studentId,
  courseId,
}: {
  studentId: string;
  courseId?: string;
}) {
  const english = useStudentLanguage();
  const { data, loading, error, setData } = useData<StudentDetail>(
    `/api/teacher/experience/students/${studentId}${courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''}`
  );
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !note.trim() || note.trim() === data.notes[0]?.body) return;
    setSaving(true);
    setNotice('');
    try {
      const saved = await request<StudentDetail['notes'][number]>(
        `/api/teacher/experience/students/${studentId}/notes`,
        { method: 'POST', body: JSON.stringify({ courseId: data.course.id, body: note.trim() }) }
      );
      setData({ ...data, notes: [saved, ...data.notes] });
      setNote('');
      setNotice('حُفظت الملاحظة.');
    } catch (x) {
      setNotice(x instanceof Error ? x.message : 'تعذر حفظ الملاحظة');
    } finally {
      setSaving(false);
    }
  }
  useEffect(() => {
    setNote(data?.notes[0]?.body ?? '');
  }, [data?.notes]);
  const attendancePct = data?.attendance.total
    ? Math.round((data.attendance.attended / data.attendance.total) * 100)
    : null;
  return (
    <Shell
      active="students"
      contextual={{
        title: data ? `${teacherText('الملف التعليمي:', english)} ${data.student.user.name}` : 'الملف التعليمي',
        back: '/teacher/students',
        backLabel: 'دليل الطلاب',
        action: (
          <a
            href="#recommendation"
            className="min-h-11 px-gutter-lg rounded-full bg-primary-gold text-deep-navy font-label text-label-sm inline-flex items-center"
          >
            توصية الترقية
          </a>
        ),
      }}
    >
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
        <State loading={loading} error={error} />
        {data && (
          <>
            <section className={`${card} sm:flex-row sm:items-center justify-between`}>
              <div className="flex items-center gap-gutter-md">
                {data.student.user.avatarUrl ? (
                  <Image width={64} height={64} unoptimized loading="eager"
                    src={data.student.user.avatarUrl}
                    alt=""
                    className="w-16 h-16 rounded-full object-cover border-2 border-primary-gold"
                  />
                ) : (
                  <span className="w-16 h-16 rounded-full bg-soft-blue inline-flex items-center justify-center">
                    {icon('person', 32)}
                  </span>
                )}
                <div>
                  <h1 className="font-headline text-headline-md text-primary-navy">
                    <bdi dir="auto">{data.student.user.name}</bdi> ({formatNumber(english ? 'en' : 'ar', data.student.age)} سنوات)
                  </h1>
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    {levelLabel(data.student.level, english)} • <bdi dir="auto">{data.course.title}</bdi>
                    {data.student.parent ? ` ${teacherText('• ولي الأمر:', english)} ${data.student.parent.user.name}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-gutter-sm tabular-nums font-label text-label-sm">
                <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint">
                  الحضور: {attendancePct === null ? 'لا توجد حصص' : `${attendancePct}%`}
                </span>
                <span className="px-gutter-md py-gutter-xs rounded-full bg-soft-blue text-primary-navy">
                  الواجبات: {formatNumber(english ? 'en' : 'ar', data.homework.graded)}/{formatNumber(english ? 'en' : 'ar', data.homework.submitted)}
                </span>
                <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter">
                  نشاط الألعاب: {formatNumber(english ? 'en' : 'ar', data.games.completed)} لعبة
                </span>
              </div>
            </section>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <section className={`${card} lg:col-span-7`}>
                <h2 className="font-title text-title-lg text-primary-navy">
                  تقييم المهارات اللغوية
                </h2>
                <div className="grid grid-cols-2 gap-gutter-sm tabular-nums">
                  {data.skills.map((skill) => (
                    <div key={skill.skill.title} className="p-gutter-md rounded-xl bg-soft-canvas">
                      <span className="font-label text-label-sm"><bdi dir="auto">{skill.skill.title}</bdi></span>
                      <p className="font-title text-title-lg text-primary-navy">{statusLabel(skill.status, english)}</p>
                      {skill.note && <p className="font-label text-label-sm"><bdi dir="auto">{skill.note}</bdi></p>}
                    </div>
                  ))}
                  {!data.skills.length && (
                    <p className="col-span-2 text-light-on-surface-variant">
                      لا توجد تقييمات مهارات منشورة.
                    </p>
                  )}
                </div>
                <h3 className="font-title text-title-md text-primary-navy">التقييمات السابقة</h3>
                {data.reports.map((r) => (
                  <div
                    key={r.id}
                    className="p-gutter-md rounded-xl bg-pastel-mint text-on-pastel-mint font-label text-label-sm"
                  >
                    <bdi dir="auto">{r.session.title}</bdi> ({dateText(english, r.session.scheduledAt)}): <bdi dir="auto">{r.note || statusLabel(r.performance, english)}</bdi>
                  </div>
                ))}
                {!data.reports.length && <p>لا توجد تقارير منشورة بعد.</p>}
              </section>
              <section id="recommendation" className={`${card} lg:col-span-5`}>
                <h2 className="font-title text-title-lg text-primary-navy">
                  ملاحظات المعلمة وتوصية المستوى
                </h2>
                <form onSubmit={save} className="flex flex-col gap-gutter-md">
                  <textarea
                    rows={4}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={3000}
                    placeholder="اكتب ملاحظة تعليمية للطالب"
                    className="p-gutter-md rounded-md bg-light-surface border border-light-outline-variant text-body-md"
                  />
                  <div className="flex flex-wrap gap-gutter-sm">
                    <button
                      type="submit"
                      disabled={saving || !note.trim() || note.trim() === data.notes[0]?.body}
                      className="flex-1 min-h-11 px-gutter-md rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm"
                    >
                      {saving ? 'جارٍ الحفظ…' : 'حفظ الملاحظة'}
                    </button>
                    <Link href="/teacher/progress-reports" className={button}>
                      عرض التقارير
                    </Link>
                    <Link href={`/teacher/students/${studentId}/progression`} className={button}>
                      ترقية المستوى
                    </Link>
                  </div>
                </form>
                {notice && <p role="status">{teacherError(notice, english)}</p>}
                {data.notes.length > 1 && (
                  <details className="font-label text-label-sm">
                    <summary>الملاحظات السابقة</summary>
                    {data.notes.slice(1).map((n) => (
                      <div key={n.id} className="p-gutter-md rounded-xl bg-soft-canvas">
                        <p><bdi dir="auto">{n.body}</bdi></p>
                        <small>{dateText(english, n.createdAt)}</small>
                      </div>
                    ))}
                  </details>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </Shell>
  );
}
