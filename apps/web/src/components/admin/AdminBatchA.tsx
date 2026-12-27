'use client';
import { useFeedback } from '../FeedbackProvider';
import { describeDevice } from '../shared/describeDevice';
import AccountMenu from '@/components/shared/AccountMenu';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useAdminLabels } from '@/components/admin/admin-labels';
import MidadLogo from '@/components/MidadLogo';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { API_URL } from '@/lib/config';
import { useAuth } from '@/components/AuthProvider';
import { SharedPagination, SharedSearchFilters } from '@/components/shared/SharedControls';
import './admin-stitch.css';

type Role = 'ALL' | 'STUDENT' | 'PARENT' | 'TEACHER' | 'ADMIN';
type Person = {
  id: string;
  name: string;
  email: string;
  username?: string | null;
  whatsappPhone?: string | null;
  role: Role;
  avatarUrl?: string | null;
  suspendedAt?: string | null;
  payments?: { amount: number; currency: string }[];
  studentProfile?: {
    id: string;
    age: number;
    level: string;
    parent?: { id: string; user: { name: string } };
  } | null;
  parentProfile?: {
    id: string;
    _count: { children: number };
    children?: { enrollments: { id: string }[]; serviceRequests: { id: string }[] }[];
  } | null;
  teacherProfile?: { id: string; _count: { courses: number } } | null;
};
type People = { users: Person[]; total: number; page: number };
type Dashboard = {
  students: number;
  parents: number;
  teachers: number;
  courses: number;
  activeEnrollments: number;
  todayLessons: number;
  liveRooms: number;
  financeTimeZone:string|null;
  monthlyCompletedPayments: { currency: string; amount: number }[];
  applications: number;
  placements: number;
  requests: number;
  activity: { id: string; action: string; createdAt: string }[];
};
type Overview = {
  teachers: { id: string; user: Person }[];
  parents: { id: string; user: Person }[];
  students: {
    id: string;
    age: number;
    user: Person;
    parent: { id: string; user: Person } | null;
  }[];
  courses: {
    id: string;
    title: string;
    teacher: { id: string; user: Person };
    enrollments: { status: string }[];
  }[];
};
const nav = [
  { icon: 'dashboard', label: 'نظرة عامة', href: '/admin' },
  { icon: 'group', label: 'المستخدمون', href: '/admin?screen=people' },
  { icon: 'school', label: 'التعليم', href: '/admin?screen=curricula' },
  { icon: 'calendar_month', label: 'الجدولة والفصول', href: '/admin?screen=scheduling' },
  { icon: 'sports_esports', label: 'الألعاب والمكافآت', href: '/admin?screen=game-city' },
  { icon: 'payments', label: 'المالية', href: '/admin?screen=finance' },
  { icon: 'support_agent', label: 'التواصل والدعم', href: '/admin?screen=requests' },
  { icon: 'bar_chart', label: 'التقارير', href: '/admin?screen=reports' },
  { icon: 'settings', label: 'الإعدادات والأمان', href: '/admin?screen=security' },
];
const roleLabel: Record<Role, string> = {
  ALL: 'الكل',
  STUDENT: 'طالب',
  PARENT: 'ولي الأمر',
  TEACHER: 'معلم',
  ADMIN: 'مسؤول',
};
function paymentSummary(language: string, payments: { amount: number; currency: string }[] = []) {
  const byCurrency = new Map<string, number>();
  for (const payment of payments)
    byCurrency.set(payment.currency, (byCurrency.get(payment.currency) || 0) + payment.amount);
  return byCurrency.size
    ? [...byCurrency]
        .map(([currency, amount]) => `${amount.toLocaleString(language)} ${currency}`)
        .join(' • ')
    : 'لا توجد مدفوعات مكتملة';
}
const icon = (name: string, size = 20) => (
  <span className="material-symbols-outlined" style={{ fontSize: size }} aria-hidden="true">
    {name}
  </span>
);
async function api<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  base = '/api/admin'
): Promise<T> {
  const response = await fetch(`${API_URL}${base}${path}`, {
    method,
    cache: 'no-store',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? ''}`,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const json = await response.json();
  if (!response.ok)
    throw new Error(json.issues?.[0]?.message || json.error || 'تعذر إتمام العملية');
  return json.data as T;
}
async function exportStudents() {
  const response = await fetch(`${API_URL}/api/admin/batch-a/students/export`, {
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? ''}`,
    },
  });
  if (!response.ok) throw new Error('تعذر تصدير سجل الطلاب');
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = 'midad-students.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const card =
  'bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl border border-light-outline-variant/50 dark:border-dark-outline-variant/50';
const button =
  'min-h-11 px-gutter-lg rounded-full bg-primary-gold text-deep-navy font-label text-label-lg inline-flex items-center justify-center gap-2';
const secondary =
  'min-h-10 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm inline-flex items-center justify-center';
function Heading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">
          {title}
        </h1>
        {subtitle && (
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {subtitle}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}
function Empty() {
  const { ui } = useAdminLabels();
  return (
    <div className={`${card} p-gutter-lg text-center text-light-on-surface-variant`}>
      {ui("لا توجد سجلات مطابقة.")}
    </div>
  );
}
function Table({ headers, rows }: { headers: string[]; rows: React.ReactNode[][] }) {
  return rows.length ? (
    <section className={`${card} overflow-x-auto`}>
      <table className="w-full text-start">
        <thead className="bg-soft-canvas dark:bg-dark-surface-container-high border-b border-light-outline-variant/40">
          <tr>
            {headers.map((h) => (
              <th
                key={h}
                className="p-gutter-md font-label text-label-sm text-primary-navy dark:text-dark-on-surface whitespace-nowrap"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-light-outline-variant/30">
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td
                  key={j}
                  className="p-gutter-md font-body text-body-md text-primary-navy dark:text-dark-on-surface align-middle"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  ) : (
    <Empty />
  );
}
function Dialog({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  const { ui } = useAdminLabels();
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`${card} w-full max-w-lg p-gutter-lg flex flex-col gap-gutter-md max-h-[90vh] overflow-auto`}
      >
        <div className="flex justify-between items-center">
          <h2 className="font-title text-title-lg text-primary-navy">{title}</h2>
          <button aria-label={ui("إغلاق")} onClick={onClose}>
            {icon('close')}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
function Input({
  name,
  label,
  type = 'text',
  required = true,
  defaultValue,
}: {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  defaultValue?: string | number;
}) {
  return (
    <label className="flex flex-col gap-1 font-label text-label-sm text-primary-navy">
      {label}
      <input dir={type === "text" ? "auto" : undefined}
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue}
        minLength={type === 'password' ? (name === 'currentPassword' ? 1 : 10) : undefined}
        className="min-h-11 w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm font-body text-body-md"
      />
    </label>
  );
}
export function AdminBatchA() {
  const { errorText, ui, dir, language, code, level, number } = useAdminLabels();
  const params = useSearchParams();
  const screen =
    params.get('screen') ??
    (params.get('section') === 'students'
      ? 'students'
      : params.get('section') === 'parents'
        ? 'parents'
        : params.get('section') === 'teachers'
          ? 'teachers'
          : 'dashboard');
  const id = params.get('id');
  const { user, logout } = useAuth();
  const { confirm: confirmRevocation } = useFeedback();
  async function revokeSession(sessionId: string) {
    const prompt = language === 'en' ? 'Sign out this device?' : 'هل تريد إنهاء جلسة هذا الجهاز؟';
    if (!(await confirmRevocation(prompt, { title: ui('الجلسات النشطة'), confirmLabel: ui('إنهاء') }))) return;
    setError('');
    try {
      await api(`/batch-a/security/sessions/${sessionId}/revoke`, 'POST');
      setRefresh(value => value + 1);
    } catch (error) {
      setError((error as Error).message);
    }
  }
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [people, setPeople] = useState<People | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [specials, setSpecials] = useState<{ id: string; name: string; published: boolean }[]>([]);
  const [grantOpen, setGrantOpen] = useState(false);
  const [notes, setNotes] = useState<
    { id: string; details: { text?: string }; createdAt: string; actor?: { name: string } | null }[]
  >([]);
  const [teacherDetail, setTeacherDetail] = useState<{
    id: string;
    bio: string;
    qualifications: string[];
    user: Person;
    courses: { id: string; title: string; format: string; _count: { enrollments: number } }[];
    lessonSlots: {
      id: string;
      startsAt: string;
      durationMinutes: number;
      course: { title: string };
    }[];
    _count: { classSessions: number };
  } | null>(null);
  const [security, setSecurity] = useState<{
    name: string;
    email: string;
    mfaEnabledAt: string | null;
    remainingRecoveryCodes: number;
    sessions: { id: string; userAgent: string; createdAt: string; expiresAt: string; current: boolean }[];
  } | null>(null);
  const [filter, setFilter] = useState<Role>('ALL');
  const [search, setSearch] = useState(params.get('q') || '');
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<'create' | 'edit' | null>(null);
  const [editing, setEditing] = useState<Person | null>(null);
  const [statusTarget, setStatusTarget] = useState<Person | null>(null);
  const [familyLinkOpen, setFamilyLinkOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [createRole, setCreateRole] = useState<'PARENT' | 'TEACHER' | 'STUDENT'>('PARENT');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const load = useCallback(() => {
    let mounted = true;
    setError('');
    if (screen === 'dashboard')
      api<Dashboard>('/batch-a/dashboard')
        .then((v) => mounted && setDashboard(v))
        .catch((e) => mounted && setError(e.message));
    if (['people', 'students', 'parents', 'teachers'].includes(screen)) {
      const role =
        screen === 'people'
          ? filter
          : screen === 'students'
            ? 'STUDENT'
            : screen === 'parents'
              ? 'PARENT'
              : 'TEACHER';
      api<People>(`/batch-a/people?role=${role}&page=${page}&search=${encodeURIComponent(search)}`)
        .then((v) => mounted && setPeople(v))
        .catch((e) => mounted && setError(e.message));
      api<Overview>('/overview')
        .then((v) => mounted && setOverview(v))
        .catch((e) => mounted && setError(e.message));
    }
    if (screen === 'student-profile' && id) {
      api<Overview>('/overview')
        .then((v) => mounted && setOverview(v))
        .catch((e) => mounted && setError(e.message));
      api<Record<string, unknown>>(`/batch-a/students/${id}`)
        .then((v) => mounted && setDetail(v))
        .catch((e) => mounted && setError(e.message));
      api<{ id: string; name: string; published: boolean }[]>(
        '/admin/special',
        'GET',
        undefined,
        '/api/reward-inventory'
      )
        .then((v) => mounted && setSpecials(v.filter((item) => item.published)))
        .catch((e) => mounted && setError(e.message));
      api<typeof notes>(`/batch-a/students/${id}/notes`)
        .then((v) => mounted && setNotes(v))
        .catch((e) => mounted && setError(e.message));
    }
    if (screen === 'teacher-assignment' && id) {
      api<Overview>('/overview')
        .then((v) => mounted && setOverview(v))
        .catch((e) => mounted && setError(e.message));
      api<typeof teacherDetail>(`/batch-a/teachers/${id}`)
        .then((v) => mounted && setTeacherDetail(v))
        .catch((e) => mounted && setError(e.message));
    }
    if (screen === 'security')
      api<typeof security>('/batch-a/security')
        .then((v) => mounted && setSecurity(v))
        .catch((e) => mounted && setError(e.message));
    return () => {
      mounted = false;
    };
  }, [screen, id, filter, page, search]);
  useEffect(load, [load, refresh]);
  async function submit(form: HTMLFormElement) {
    setBusy(true);
    setError('');
    const values = Object.fromEntries(new FormData(form).entries()) as Record<string, string>;
    try {
      if (dialog === 'edit' && editing) {
        await api(`/batch-a/users/${editing.id}`, 'PATCH', {
          name: values.name,
          email: values.email,
          whatsappPhone: values.whatsappPhone || null,
        });
      } else if (createRole === 'PARENT')
        await api('/batch-a/parents', 'POST', {
          name: values.name,
          email: values.email,
          password: values.password,
        });
      else if (createRole === 'TEACHER')
        await api('/teachers', 'POST', {
          name: values.name,
          email: values.email,
          password: values.password,
        });
      else
        await api('/students', 'POST', {
          name: values.name,
          username: values.username,
          password: values.password,
          age: Number(values.age),
          parentId: values.parentId,
        });
      setDialog(null);
      setRefresh((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const users = people?.users ?? [];
  const getName = (p: Person) => p.name;
  const openEdit = (p: Person) => {
    setEditing(p);
    setDialog('edit');
  };
  const statusButton = (p: Person) => <button type="button" className={secondary} disabled={p.id === user?.id} onClick={() => setStatusTarget(p)}>{p.suspendedAt ? ui('إعادة التفعيل') : ui('تعليق الحساب')}</button>;
  return (
    <div
      dir={dir}
      className="admin-stitch min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased"
    >
      <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40">
        <div className="max-w-[1440px] mx-auto px-page-margin lg:px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <MidadLogo className="h-9 w-auto" />
            <span className="px-gutter-md py-0.5 rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm">
              {ui("الإدارة")}
            </span>
          </div>
          <form action="/admin" className="hidden md:flex flex-1 max-w-[420px] relative">
            <input type="hidden" name="screen" value="people" />
            <span className="material-symbols-outlined text-[20px] text-light-on-surface-variant absolute start-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              name="q"
              type="search"
              placeholder={ui("بحث شامل عن طالب، معلم، دورة، أو معاملة...")}
              className="w-full h-10 ps-10 pe-gutter-md rounded-full bg-light-surface-container-lowest border border-light-outline-variant/60 font-body text-body-md text-primary-navy"
            />
          </form>
          <div className="flex items-center gap-gutter-sm">
            <LanguageSwitcher />
            <Link
              href="/admin/notifications"
              aria-label={ui("الإشعارات")}
              className="w-10 h-10 rounded-full bg-soft-canvas text-primary-navy flex items-center justify-center"
            >
              {icon('notifications')}
            </Link>
            <AccountMenu className="inline-flex items-center gap-gutter-xs p-1 pl-gutter-md rounded-full bg-light-surface-container-lowest border border-light-outline-variant/50">
              <span className="w-8 h-8 rounded-full bg-primary-gold text-deep-navy font-title text-title-md flex items-center justify-center">
                {user?.name?.charAt(0) || ui('م')}
              </span>
              <span className="hidden sm:inline font-label text-label-sm text-primary-navy">
                {user?.name}
              </span>
            </AccountMenu>
          </div>
        </div>
      </header>
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        <aside className="hidden lg:flex w-64 shrink-0 flex-col gap-gutter-xs p-gutter-md border-l border-light-outline-variant/40 bg-light-surface-container-lowest dark:bg-dark-surface-container">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`flex items-center gap-gutter-sm min-h-11 px-gutter-md rounded-xl font-label text-label-lg ${(screen === 'dashboard' && n.href === '/admin') || (['people', 'students', 'parents', 'teachers', 'student-profile', 'teacher-assignment'].includes(screen) && n.href.includes('people')) || (screen === 'security' && n.href.includes('security')) ? 'bg-soft-blue text-primary-navy' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}
            >
              {icon(n.icon)}
              <span>{ui(n.label)}</span>
            </Link>
          ))}
          <button
            onClick={() => void logout()}
            className="flex items-center gap-gutter-sm min-h-11 px-gutter-md text-light-on-surface-variant font-label text-label-lg"
          >
            {icon('logout')}{ui("تسجيل الخروج")}
          </button>
        </aside>
        <main className="flex-1 px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg min-w-0">
          {error && (
            <div
              role="alert"
              className="p-gutter-md rounded-xl bg-light-error-container text-light-on-error-container"
            >
              {errorText(error)}
            </div>
          )}
          {screen === 'dashboard' && (
            <>
              <Heading
                title={ui("لوحة الإدارة الرئيسية")}
                subtitle={ui("نظرة فورية على العمليات التعليمية والمالية والفصول المباشرة اليوم.")}
                action={
                  <div className="flex flex-wrap gap-gutter-xs">
                    <Link
                      href="/admin?screen=course-builder"
                      className={`${button} !px-gutter-md !text-label-sm`}
                    >
                      {ui("+ إنشاء دورة")}
                    </Link>
                    <Link
                      href="/admin?screen=people"
                      className="min-h-11 px-gutter-md rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm inline-flex items-center"
                    >
                      {ui("+ إضافة مستخدم")}
                    </Link>
                    <Link href="/admin?screen=scheduling" className={secondary}>
                      {ui("جدولة حصة")}
                    </Link>
                  </div>
                }
              />
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
                {[
                  [
                    ui('الطلاب / أولياء الأمور / المعلمون'),
                    dashboard
                      ? `${dashboard.students.toLocaleString(language)} / ${dashboard.parents.toLocaleString(language)} / ${dashboard.teachers.toLocaleString(language)}`
                      : '—',
                  ],
                  [
                    ui('الدورات والاشتراكات النشطة'),
                    dashboard
                      ? `${number(dashboard.courses)} ${ui("دورة •")} ${number(dashboard.activeEnrollments)} ${ui("اشتراكاً")}`
                      : '—',
                  ],
                  [
                    ui('حصص اليوم / الفصول النشطة'),
                    dashboard
                      ? `${number(dashboard.todayLessons)} ${ui("حصة •")} ${number(dashboard.liveRooms)} ${ui("مباشرة الآن")}`
                      : '—',
                  ],
                  [
                    language==='ar'?'صافي المقبوضات هذا الشهر':'Monthly net receipts',
                    dashboard
                      ? !dashboard.financeTimeZone ? (language==='ar'?'اضبط المنطقة الزمنية':'Set academy timezone') : dashboard.monthlyCompletedPayments.length
                        ? dashboard.monthlyCompletedPayments
                            .map((p) => `${p.amount.toLocaleString(language)} ${p.currency}`)
                            .join(' • ')
                        : '0'
                      : '—',
                  ],
                ].map(([label, value]) => (
                  <article key={label} className={`${card} p-gutter-md min-w-0`}>
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {label}
                    </span>
                    <p className="font-title text-title-lg text-primary-navy tabular-nums mt-1 break-words">
                      {value}
                    </p>
                  </article>
                ))}
              </section>
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
                <div className={`${card} p-gutter-lg`}>
                  <h2 className="font-title text-title-lg text-primary-navy mb-gutter-md">
                    {ui("قوائم بانتظار الإجراء")}
                  </h2>
                  {[
                    [ui('طلبات التسجيل'), dashboard?.applications, '/admin?screen=applications'],
                    [ui('تقييمات تحديد المستوى'), dashboard?.placements, '/admin?screen=placement'],
                    [ui('طلبات الخدمة والدعم'), dashboard?.requests, '/admin?screen=requests'],
                  ].map(([label, value, href], i) => (
                    <Link
                      key={label}
                      href={String(href)}
                      className={`block p-gutter-md rounded-xl mb-gutter-xs ${i === 0 ? 'bg-pastel-butter/60' : i === 1 ? 'bg-soft-blue' : 'bg-pastel-peach/60'}`}
                    >
                      <span className="block font-label text-label-sm">{label}</span>
                      <strong className="block font-title text-title-lg tabular-nums">
                        {value ?? '—'}
                      </strong>
                    </Link>
                  ))}
                </div>
                <div className={`${card} p-gutter-lg`}>
                  <h2 className="font-title text-title-lg text-primary-navy mb-gutter-md">
                    {ui("تنبيهات تشغيلية مهمة")}
                  </h2>
                  {dashboard?.activity.length ? (
                    dashboard.activity.map((a) => (
                      <p key={a.id} className="p-gutter-md rounded-xl bg-soft-canvas mb-gutter-xs">
                        {code(a.action)} · {new Date(a.createdAt).toLocaleString(language)}
                      </p>
                    ))
                  ) : (
                    <p>{ui("لا توجد أنشطة مسجلة.")}</p>
                  )}
                </div>
              </section>
            </>
          )}
          {['people', 'students', 'parents', 'teachers'].includes(screen) && (
            <>
              <Heading
                title={
                  screen === 'people'
                    ? ui('دليل المستخدمين الموحد')
                    : screen === 'students'
                      ? ui('إدارة الطلاب')
                      : screen === 'parents'
                        ? ui('دليل أولياء الأمور')
                        : ui('دليل المعلمين')
                }
                subtitle={
                  screen === 'people'
                    ? ui('إدارة حسابات الطلاب وأولياء الأمور والمعلمين والمسؤولين.')
                    : screen === 'students'
                      ? ui('المستويات التعليمية، المسارات، المعلمون المسندون، وحالة الاشتراك.')
                      : undefined
                }
                action={
                  screen === 'students' ? (
                    <button
                      className="min-h-11 px-gutter-lg rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm"
                      onClick={() => void exportStudents().catch((e) => setError(e.message))}
                    >
                      {ui("تصدير سجل الطلاب")}
                    </button>
                  ) : (
                    <button
                      className={button}
                      onClick={() => {
                        setEditing(null);
                        setCreateRole(screen === 'teachers' ? 'TEACHER' : 'PARENT');
                        setDialog('create');
                      }}
                    >
                      + {screen === 'teachers' ? ui('إضافة معلم') : ui('إنشاء حساب جديد')}
                    </button>
                  )
                }
              />
              {screen === 'people' ? <SharedSearchFilters query={search} onQuery={(value) => { setSearch(value); setPage(1); }}
                filters={(['ALL', 'STUDENT', 'PARENT', 'TEACHER', 'ADMIN'] as Role[]).map((key) => ({ key, label: roleLabel[key], englishLabel: ({ ALL: 'All', STUDENT: 'Students', PARENT: 'Parents', TEACHER: 'Teachers', ADMIN: 'Admins' } as Record<Role, string>)[key] }))}
                selected={filter} onSelect={(key) => { setFilter(key as Role); setPage(1); }} placeholder="بحث بالاسم أو البريد" placeholderEnglish="Search by name or email" /> : <div className="flex flex-wrap items-center gap-gutter-xs">
                <input
                  aria-label={ui("بحث")}
                  placeholder={ui("بحث بالاسم أو البريد")}
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-10 px-gutter-md rounded-full border border-light-outline-variant bg-light-surface-container-lowest"
                />
              </div>}
              {screen === 'teachers' ? (
                <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
                  {users.map((p) => {
                    const courses =
                      overview?.courses.filter((c) => c.teacher.id === p.teacherProfile?.id) ?? [];
                    return (
                      <article
                        key={p.id}
                        className={`${card} p-gutter-lg flex flex-col gap-gutter-md`}
                      >
                        <div className="flex items-center gap-gutter-sm">
                          <span className="w-14 h-14 rounded-full bg-soft-blue flex items-center justify-center text-primary-navy font-title text-title-lg">
                            {p.name.charAt(0)}
                          </span>
                          <div>
                            <h2 className="font-title text-title-lg text-primary-navy">{p.name}</h2>
                            <p className="font-label text-label-sm text-light-on-surface-variant">
                              {p.email}
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-gutter-sm text-center">
                          {[
                            [ui('الدورات'), courses.length],
                            [
                              ui('الطلاب'),
                              courses.reduce(
                                (n, c) =>
                                  n + c.enrollments.filter((e) => e.status === 'ACTIVE').length,
                                0
                              ),
                            ],
                            [ui('الحساب'), p.role === 'TEACHER' ? ui('معلم') : '—'],
                          ].map(([label, value]) => (
                            <div key={label} className="p-gutter-sm rounded-xl bg-soft-canvas">
                              <span className="font-label text-label-sm">{label}</span>
                              <p className="font-title text-title-md text-primary-navy">{value}</p>
                            </div>
                          ))}
                        </div>
                        <Link
                          className={`${button} mt-auto`}
                          href={`/admin?screen=teacher-assignment&id=${p.teacherProfile?.id}`}
                        >
                          {ui("إدارة الملف والتكليف")}
                        </Link>
                        {statusButton(p)}
                      </article>
                    );
                  })}
                </section>
              ) : screen === 'students' ? (
                <Table
                  headers={[ui('الطالب'), ui('المستوى'), ui('ولي الأمر'), ui('الحالة'), ui('إدارة')]}
                  rows={users.map((p) => [
                    getName(p),
                    level(p.studentProfile?.level || '') || ui('غير محدد'),
                    p.studentProfile?.parent?.user.name || ui('غير مرتبط'),
                    p.suspendedAt ? ui('معلّق') : ui('نشط'),
                    <span key={`${p.id}-actions`} className="flex flex-wrap gap-2"><Link
                      key={p.id}
                      className={secondary}
                      href={`/admin?screen=student-profile&id=${p.studentProfile?.id}`}
                    >
                      {ui("فتح الملف")}
                    </Link>{statusButton(p)}</span>,
                  ])}
                />
              ) : screen === 'parents' ? (
                <Table
                  headers={[
                    ui('ولي الأمر'),
                    ui('الأطفال المرتبطون'),
                    ui('الاشتراكات والمدفوعات'),
                    ui('طلبات الخدمة'),
                    ui('الحالة'),
                  ]}
                  rows={users.map((p) => [
                    <span key={p.id}>
                      <button
                        className="font-title text-title-md text-primary-navy"
                        onClick={() => openEdit(p)}
                      >
                        {p.name}
                      </button>
                      <small className="block">{p.whatsappPhone}</small>
                      {statusButton(p)}
                    </span>,
                    p.parentProfile?._count.children ?? 0,
                    <span key={`${p.id}-payments`}>
                      {p.parentProfile?.children?.reduce(
                        (total, child) => total + child.enrollments.length,
                        0
                      ) ?? 0}{' '}
                      {ui("نشط •")} {ui(paymentSummary(language, p.payments))}
                    </span>,
                    p.parentProfile?.children?.reduce(
                      (total, child) => total + child.serviceRequests.length,
                      0
                    ) ?? 0,
                    p.suspendedAt ? ui('معلّق') : ui('نشط'),
                  ])}
                />
              ) : (
                <Table
                  headers={[ui('الاسم'), ui('الدور'), ui('الحالة'), ui('إجراءات')]}
                  rows={users.map((p) => [
                    p.name,
                    ui(roleLabel[p.role]),
                    p.suspendedAt ? ui('معلّق') : ui('نشط'),
                    <span key={p.id} className="flex flex-wrap gap-2"><button className={secondary} onClick={() => openEdit(p)}>{ui("تعديل")}</button>{statusButton(p)}</span>,
                  ])}
                />
              )}
              <SharedPagination page={page} pageSize={30} total={people?.total ?? 0} onPageChange={setPage} />
            </>
          )}
          {screen === 'student-profile' && (
            <>
              {detail ? (
                <>
                  <section
                    className={`${card} p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md`}
                  >
                    <div className="flex items-center gap-gutter-md">
                      <span className="w-16 h-16 rounded-2xl bg-soft-blue text-primary-navy flex items-center justify-center font-title text-title-lg shrink-0">
                        {String((detail.user as { name?: string })?.name || ui('ط')).charAt(0)}
                      </span>
                      <div>
                        <h1 className="font-headline text-headline-lg-mobile lg:text-headline-md text-primary-navy">
                          {String((detail.user as { name?: string })?.name || ui('ملف الطالب الإداري'))}
                        </h1>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {ui("ولي الأمر المرتبط:")}{' '}
                          {(detail.parent as { user?: { name: string } } | null)?.user?.name ||
                            ui('غير مرتبط')}{' '}
                          {ui("• العمر:")} {number(Number(detail.age))} {ui("سنوات •")} {level(String(detail.level))}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-gutter-xs">
                      <button
                        className={secondary}
                        onClick={() => {
                          const studentUser = detail.user as Person;
                          setEditing({ ...studentUser, role: 'STUDENT' });
                          setDialog('edit');
                        }}
                      >
                        {ui("تعديل البيانات")}
                      </button>
                      <button type="button" onClick={() => { setError(''); setFamilyLinkOpen(true); }} className={secondary}>
                        {ui("إدارة ارتباط الأسرة")}
                      </button>
                      <button
                        className="min-h-10 px-gutter-md rounded-full bg-primary-gold text-deep-navy font-label text-label-sm"
                        onClick={() => setGrantOpen(true)}
                      >
                        {ui("منح مكافأة يدوية")}
                      </button>
                    </div>
                  </section>
                  <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
                    {[
                      [
                        ui('التقدم التعليمي'),
                        `${(detail.enrollments as unknown[] | undefined)?.filter(Boolean).length ?? 0} ${ui("تسجيل")}`,
                      ],
                      [ui('سجل الحضور'), `${detail.attendance ?? 0} ${ui("حصة")}`],
                      [ui('الواجبات المنشورة'), `${detail.homework ?? 0} ${ui("واجب")}`],
                      [
                        ui('نقاط XP / العملات'),
                        `${(detail.rewards as { xp?: number } | null)?.xp ?? 0} / ${(detail.rewards as { coins?: number } | null)?.coins ?? 0}`,
                      ],
                    ].map(([label, value]) => (
                      <div key={label} className={`${card} p-gutter-md`}>
                        <span className="font-label text-label-sm text-light-on-surface-variant">
                          {label}
                        </span>
                        <p className="font-title text-title-lg text-primary-navy tabular-nums mt-1">
                          {value}
                        </p>
                      </div>
                    ))}
                  </section>
                  <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
                    <div
                      className={`${card} lg:col-span-7 p-gutter-lg flex flex-col gap-gutter-md`}
                    >
                      <h2 className="font-title text-title-lg text-primary-navy">
                        {ui("التسجيلات والتقييمات ونشاط الألعاب")}
                      </h2>
                      {(
                        detail.enrollments as
                          | { id: string; status: string; course: { title: string } }[]
                          | undefined
                      )?.length ? (
                        (
                          detail.enrollments as {
                            id: string;
                            status: string;
                            course: { title: string };
                          }[]
                        ).map((e) => (
                          <div
                            key={e.id}
                            className="p-gutter-md rounded-xl bg-soft-canvas flex justify-between"
                          >
                            <p className="font-title text-title-md text-primary-navy">
                              {e.course.title}
                            </p>
                            <span>{code(e.status)}</span>
                          </div>
                        ))
                      ) : (
                        <p>{ui("لا توجد تسجيلات.")}</p>
                      )}
                      <div className="p-gutter-md rounded-xl bg-soft-canvas">
                        {number(Number(detail.games ?? 0))} {ui("لعبة مكتملة")}
                      </div>
                    </div>
                    <div
                      className={`${card} lg:col-span-5 p-gutter-lg flex flex-col gap-gutter-md`}
                    >
                      <h2 className="font-title text-title-lg text-primary-navy">{ui("ملاحظات إدارية")}</h2>
                      <form
                        className="flex flex-col gap-gutter-sm"
                        onSubmit={async (event) => {
                          event.preventDefault();
                          const form = event.currentTarget;
                          const text = String(new FormData(form).get('text') || '').trim();
                          if (!text || !id) return;
                          try {
                            await api(`/batch-a/students/${id}/notes`, 'POST', { text });
                            form.reset();
                            setRefresh((v) => v + 1);
                          } catch (error) {
                            setError((error as Error).message);
                          }
                        }}
                      >
                        <textarea dir="auto"
                          name="text"
                          required
                          maxLength={1000}
                          rows={3}
                          className="w-full rounded-xl bg-soft-canvas border border-light-outline-variant/60 font-body text-body-md text-primary-navy p-gutter-md"
                          placeholder={ui("أضف ملاحظة إدارية موثقة")}
                        />
                        <button className="min-h-11 rounded-full bg-primary-navy text-light-on-primary font-label text-label-lg">
                          {ui("حفظ الملاحظة")}
                        </button>
                      </form>
                      {notes.length ? (
                        notes.map((note) => (
                          <p
                            key={note.id}
                            className="p-gutter-sm rounded-xl bg-soft-canvas font-body text-body-md"
                          >
                            {note.details.text}
                            <small className="block text-light-on-surface-variant">
                              {note.actor?.name || ui('الإدارة')} ·{' '}
                              {new Date(note.createdAt).toLocaleString(language)}
                            </small>
                          </p>
                        ))
                      ) : (
                        <p className="text-light-on-surface-variant">{ui("لا توجد ملاحظات.")}</p>
                      )}
                    </div>
                  </section>
                </>
              ) : (
                <Empty />
              )}
            </>
          )}
          {screen === 'teacher-assignment' && (
            <>
              <section
                className={`${card} p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md`}
              >
                <div className="flex items-center gap-gutter-md">
                  <span className="w-16 h-16 rounded-2xl bg-soft-blue text-primary-navy flex items-center justify-center font-title text-title-lg shrink-0">
                    {teacherDetail?.user.name.charAt(0) || ui('م')}
                  </span>
                  <div>
                    <h1 className="font-headline text-headline-lg-mobile lg:text-headline-md text-primary-navy">
                      {teacherDetail?.user.name || ui('ملف المعلم والتكليف')}
                    </h1>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {teacherDetail?.qualifications.join(' • ') ||
                        teacherDetail?.bio ||
                        teacherDetail?.user.email ||
                        '—'}
                    </p>
                  </div>
                </div>
                <Link href="/admin?screen=courses" className={button}>
                  {ui("إدارة الدورات والتكليف")}
                </Link>
              </section>
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
                <div className={`${card} lg:col-span-7 p-gutter-lg flex flex-col gap-gutter-md`}>
                  <h2 className="font-title text-title-lg text-primary-navy">
                    {ui("الدورات والطلاب المسندون")}
                  </h2>
                  {teacherDetail?.courses.length ? (
                    teacherDetail.courses.map((c) => (
                      <div
                        key={c.id}
                        className="p-gutter-md rounded-xl bg-soft-canvas flex flex-wrap items-center justify-between gap-gutter-sm"
                      >
                        <div>
                          <p className="font-title text-title-md text-primary-navy">{c.title}</p>
                          <p className="font-label text-label-sm text-light-on-surface-variant">
                            {number(c._count.enrollments)} {ui("طالباً •")} {code(c.format)}
                          </p>
                        </div>
                        <form className="flex flex-wrap gap-2 items-center" onSubmit={async (event) => {
                          event.preventDefault();
                          const teacherId = String(new FormData(event.currentTarget).get('teacherId'));
                          if (!teacherId || !confirm(ui('نقل الدورة والحصص المجدولة إلى المعلم البديل؟'))) return;
                          try { await api(`/courses/${c.id}`, 'PATCH', { teacherId }); setRefresh(value => value + 1); }
                          catch (error) { setError((error as Error).message); }
                        }}>
                          <select name="teacherId" aria-label={`${ui("المعلم البديل لدورة")} ${c.title}`} required className="min-h-10 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-2">
                            <option value="">{ui("اختر معلمًا بديلًا")}</option>
                            {overview?.teachers.filter(candidate => candidate.id !== teacherDetail?.id && !candidate.user.suspendedAt).map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.user.name}</option>)}
                          </select>
                          <button className={secondary}>{ui("نقل التكليف")}</button>
                        </form>
                      </div>
                    ))
                  ) : (
                    <p>{ui("لا توجد دورات مسندة.")}</p>
                  )}
                </div>
                <div className={`${card} lg:col-span-5 p-gutter-lg flex flex-col gap-gutter-md`}>
                  <h2 className="font-title text-title-lg text-primary-navy">
                    {ui("أوقات التفرغ الأسبوعية")}
                  </h2>
                  {teacherDetail?.lessonSlots.length ? (
                    teacherDetail.lessonSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="p-gutter-sm rounded-xl bg-pastel-mint/60 flex justify-between gap-2 font-label text-label-sm text-on-pastel-mint"
                      >
                        <span>{slot.course.title}</span>
                        <span>
                          {new Date(slot.startsAt).toLocaleString(language)} · {number(slot.durationMinutes)}{' '}
                          {ui("دقيقة")}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p>{ui("لا توجد مواعيد معتمدة قادمة.")}</p>
                  )}
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    {ui("الحصص المسجلة:")} {teacherDetail?._count.classSessions ?? '—'}
                  </p>
                </div>
              </section>
            </>
          )}
          {screen === 'security' && (
            <>
              <Heading title={ui("أمان حساب الإدارة")} subtitle={ui("حماية الدخول والجلسات لحساب الإدارة")} />
              <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <div className={`${card} p-gutter-lg`}>
                  <h2 className="font-title text-title-lg text-primary-navy">
                    {ui("التحقق الثنائي (2FA)")}
                  </h2>
                  <p className="my-gutter-md">
                    {security?.mfaEnabledAt ? ui('مفعّل بواسطة تطبيق المصادقة') : ui('إعداد التحقق مطلوب')}
                  </p>
                  <p>{ui("رموز الاسترداد المتبقية:")} {security?.remainingRecoveryCodes ?? '—'}</p>
                  <button type="button" onClick={() => { setError(''); setPasswordOpen(true); }} className={`${secondary} mt-gutter-md`}>{ui("تحديث كلمة المرور")}</button>
                </div>
                <div className={`${card} p-gutter-lg`}>
                  <h2 className="font-title text-title-lg text-primary-navy">{ui("الجلسات النشطة")}</h2>
                  {security?.sessions?.length ? security.sessions.map(session => <div key={session.id} className="p-gutter-md rounded-xl bg-soft-canvas flex items-center justify-between gap-2 my-gutter-sm"><div className="min-w-0"><p className="font-title text-title-md text-primary-navy break-words">{describeDevice(session.userAgent, language)}</p><p className="font-body text-body-md text-light-on-surface-variant">{new Date(session.createdAt).toLocaleString(language)} {session.current ? ui('• الجلسة الحالية') : ''}</p></div>{session.current ? <span className="text-light-success">{ui("نشطة الآن")}</span> : <button className={secondary} onClick={() => void revokeSession(session.id)}>{ui("إنهاء")}</button>}</div>) : <p className="my-gutter-md">{ui("لا توجد جلسات جديدة مسجلة. يمكن إنهاء الجلسات القديمة من الزر أدناه.")}</p>}
                  <button
                    className={secondary}
                    onClick={() => void logout('all')}
                  >
                    {ui("إنهاء جميع الجلسات")}
                  </button>
                </div>
              </section>
              <button type="button" onClick={() => { setError(''); setAccountOpen(true); }} className={secondary}>
                {ui("إعدادات الحساب")}
              </button>
            </>
          )}
        </main>
      </div>
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant/40 px-gutter-sm h-20 grid grid-cols-5 items-center"
        aria-label={ui("تنقل الجوال للإدارة")}
      >
        {[
          { icon: 'dashboard', label: ui('الرئيسية'), href: '/admin' },
          { icon: 'group', label: ui('الحسابات'), href: '/admin?screen=people' },
          { icon: 'school', label: ui('التعليم'), href: '/admin?screen=curricula' },
          { icon: 'payments', label: ui('المالية'), href: '/admin?screen=finance' },
          { icon: 'tune', label: ui('المزيد'), href: '/admin?screen=security' },
        ].map((n) => (
          <Link
            key={n.label}
            href={n.href}
            aria-current={
              (screen === 'dashboard' && n.href === '/admin') ||
              ([
                'people',
                'students',
                'parents',
                'teachers',
                'student-profile',
                'teacher-assignment',
              ].includes(screen) &&
                n.href.includes('people')) ||
              (screen === 'security' && n.href.includes('security'))
                ? 'page'
                : undefined
            }
            className={`flex flex-col items-center justify-center gap-1 min-h-12 ${(screen === 'dashboard' && n.href === '/admin') || (['people', 'students', 'parents', 'teachers', 'student-profile', 'teacher-assignment'].includes(screen) && n.href.includes('people')) || (screen === 'security' && n.href.includes('security')) ? 'text-primary-navy' : 'text-light-on-surface-variant'}`}
          >
            {icon(n.icon, 22)}
            <span className="font-label text-label-sm">{n.label}</span>
          </Link>
        ))}
      </nav>
      {familyLinkOpen && detail && <Dialog title={ui("ارتباط الطالب بولي الأمر")} onClose={() => setFamilyLinkOpen(false)}>
        {error && <p role="alert" className="text-red-700">{errorText(error)}</p>}
        <form className="flex flex-col gap-gutter-md" onSubmit={async event => {
          event.preventDefault();
          const parentId = String(new FormData(event.currentTarget).get('parentId'));
          try {
            await api(`/students/${String(detail.id)}/parent`, 'PATCH', { parentId });
            setFamilyLinkOpen(false);
            setRefresh(value => value + 1);
          } catch (cause) { setError((cause as Error).message); }
        }}>
          <label className="font-label text-label-sm text-primary-navy">{ui("ولي الأمر المعتمد")}
            <select name="parentId" required defaultValue={(detail.parent as { id?: string } | null)?.id || ''} className="w-full min-h-11 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm">
              <option value="" disabled>{ui("اختر ولي الأمر")}</option>
              {overview?.parents.map(parent => <option key={parent.id} value={parent.id}>{parent.user.name}</option>)}
            </select>
          </label>
          <button className={button}>{ui("حفظ الارتباط")}</button>
        </form>
      </Dialog>}
      {passwordOpen && <Dialog title={ui("تغيير كلمة مرور الإدارة")} onClose={() => setPasswordOpen(false)}>
        {error && <p role="alert" className="text-red-700">{errorText(error)}</p>}
        <form className="flex flex-col gap-gutter-md" onSubmit={async event => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          const password = String(values.get('password'));
          if (password !== String(values.get('confirmPassword'))) { setError('كلمتا المرور غير متطابقتين'); return; }
          try {
            await api('/change-password', 'POST', { currentPassword: String(values.get('currentPassword')), password }, '/api/auth');
            window.location.replace('/login');
          } catch (cause) { setError((cause as Error).message); }
        }}>
          <Input label={ui("كلمة المرور الحالية")} name="currentPassword" type="password" required />
          <Input label={ui("كلمة المرور الجديدة")} name="password" type="password" required />
          <Input label={ui("تأكيد كلمة المرور")} name="confirmPassword" type="password" required />
          <p className="font-body text-body-md">{ui("سيُطلب تسجيل الدخول مجددًا بعد التغيير.")}</p>
          <button className={button}>{ui("تغيير كلمة المرور")}</button>
        </form>
      </Dialog>}
      {accountOpen && <Dialog title={ui("إعدادات حساب الإدارة")} onClose={() => setAccountOpen(false)}>
        {error && <p role="alert" className="text-red-700">{errorText(error)}</p>}
        <form className="flex flex-col gap-gutter-md" onSubmit={async event => {
          event.preventDefault();
          try {
            await api('/profile', 'PATCH', { name: String(new FormData(event.currentTarget).get('name')).trim() }, '/api/account');
            window.dispatchEvent(new Event('midad-auth'));
            setAccountOpen(false);
          } catch (cause) { setError((cause as Error).message); }
        }}>
          <Input label={ui("الاسم")} name="name" defaultValue={user?.name || ''} required />
          <p className="font-body text-body-md text-light-on-surface-variant">{security?.email}</p>
          <button className={button}>{ui("حفظ الاسم")}</button>
        </form>
        <button type="button" className={secondary} onClick={() => { setAccountOpen(false); setPasswordOpen(true); }}>{ui("تغيير كلمة المرور")}</button>
      </Dialog>}
      {statusTarget && <Dialog title={statusTarget.suspendedAt ? ui('إعادة تفعيل الحساب') : ui('تعليق الحساب')} onClose={() => setStatusTarget(null)}><form className="flex flex-col gap-gutter-md" onSubmit={async event => { event.preventDefault(); const reason = String(new FormData(event.currentTarget).get('reason')); try { await api(`/batch-a/users/${statusTarget.id}/status`, 'PATCH', { suspended: !statusTarget.suspendedAt, reason }); setStatusTarget(null); setRefresh(value => value + 1); } catch (error) { setError((error as Error).message); } }}><p>{statusTarget.name}</p><label>{ui("سبب الإجراء")}<textarea dir="auto" name="reason" required minLength={10} maxLength={500} className="w-full min-h-20 rounded-xl border border-light-outline-variant p-2"/></label><button className={button}>{ui("تأكيد")}</button></form></Dialog>}
      {grantOpen && id && (
        <Dialog title={ui("منح مكافأة معتمدة")} onClose={() => setGrantOpen(false)}>
          <form
            className="flex flex-col gap-gutter-md"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError('');
              try {
                const definitionId = String(new FormData(e.currentTarget).get('definitionId'));
                await api(
                  '/admin/special/grants',
                  'POST',
                  { studentId: id, definitionId },
                  '/api/reward-inventory'
                );
                setGrantOpen(false);
                setRefresh((v) => v + 1);
              } catch (error) {
                setError((error as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label className="font-label text-label-sm text-primary-navy">
              {ui("المكافأة")}
              <select
                name="definitionId"
                required
                className="block w-full min-h-11 rounded-xl border border-light-outline-variant p-2"
              >
                <option value="">{ui("اختر مكافأة منشورة")}</option>
                {specials.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            {!specials.length && <p>{ui("لا توجد مكافآت منشورة قابلة للمنح.")}</p>}
            <button disabled={busy || !specials.length} className={button}>
              {ui("تأكيد المنح")}
            </button>
          </form>
        </Dialog>
      )}
      {dialog && (
        <Dialog
          title={dialog === 'edit' ? ui('تعديل الحساب') : ui('إنشاء حساب جديد')}
          onClose={() => setDialog(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(e.currentTarget);
            }}
            className="flex flex-col gap-gutter-sm"
          >
            {dialog === 'create' && (
              <label>
                {ui("نوع الحساب")}
                <select
                  className="w-full min-h-11 rounded-xl border p-2"
                  value={createRole}
                  onChange={(e) => setCreateRole(e.target.value as typeof createRole)}
                >
                  <option value="PARENT">{ui("ولي الأمر")}</option>
                  <option value="TEACHER">{ui("معلم")}</option>
                  <option value="STUDENT">{ui("طالب")}</option>
                </select>
              </label>
            )}
            <Input name="name" label={ui("الاسم")} defaultValue={editing?.name} />
            {(dialog === 'edit' || createRole !== 'STUDENT') && (
              <Input
                name="email"
                label={ui("البريد الإلكتروني")}
                type="email"
                defaultValue={editing?.email}
              />
            )}
            {dialog === 'edit' ? (
              <Input
                name="whatsappPhone"
                label={ui("رقم واتساب")}
                required={false}
                defaultValue={editing?.whatsappPhone || ''}
              />
            ) : (
              <>
                <Input name="password" label={ui("كلمة المرور")} type="password" />
                {createRole === 'STUDENT' && (
                  <>
                    <Input name="username" label={ui("اسم المستخدم")} />
                    <Input name="age" label={ui("العمر")} type="number" />
                    <label>
                      {ui("ولي الأمر")}
                      <select
                        name="parentId"
                        required
                        className="w-full min-h-11 rounded-xl border p-2"
                      >
                        <option value="">{ui("اختر ولي الأمر")}</option>
                        {overview?.parents.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.user.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
              </>
            )}
            <button disabled={busy} className={button}>
              {busy ? ui('جارٍ الحفظ…') : ui('حفظ')}
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
