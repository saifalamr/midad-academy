'use client';
import AccountMenu from '@/components/shared/AccountMenu';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useAdminLabels } from '@/components/admin/admin-labels';
import MidadLogo from '@/components/MidadLogo';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { API_URL } from '@/lib/config';
import { useAuth } from '@/components/AuthProvider';
import './admin-stitch.css';

type Program = {
  id: string;
  title: string;
  description: string;
  audience: string;
  status: string;
  nodes: Node[];
  _count: { courses: number };
};
type Node = {
  id: string;
  programId: string;
  parentId: string | null;
  kind: string;
  title: string;
  description: string;
  position: number;
  requirements?: { assetIds?: string[]; gameIds?: string[] };
};
type Asset = {
  id: string;
  title: string;
  description: string;
  type: string;
  url: string;
  approved: boolean;
};
type Course = {
  id: string;
  title: string;
  description: string;
  teacherId: string;
  level: string;
  ageGroup: string;
  format: string;
  maxStudents: number;
  price: number;
  currency: string;
  month: string | null;
  timeZone: string;
  billingPeriod: string;
  onlinePaymentEnabled: boolean;
  bankTransferEnabled: boolean;
  bankTransferInstructions: string;
  publicationStatus: string;
  curriculumId: string | null;
  curriculum: { title: string } | null;
  teacher: { user: { name: string } };
  progressionRules: {
    id: string;
    fromLevel: string;
    toLevel: string;
    minCompletedLessons: number;
    minAchievedSkills: number;
    minPublishedReports: number;
    active: boolean;
  }[];
  _count: { enrollments: number; classSessions: number };
};
type Application = {
  id: string;
  version: number;
  status: string;
  studentId: string;
  courseId: string;
  needsAssessment: boolean;
  student: { user: { name: string } };
  parent: { user: { name: string } };
  course: { title: string };
  createdAt: string;
  updatedAt: string;
};
type Session = {
  id: string;
  title: string;
  courseId: string;
  teacherId: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  updatedAt: string;
  course: { title: string };
  teacher: { user: { name: string } };
};
type Question = {
  id: string;
  prompt: string;
  stimulus: string | null;
  choices: string[];
  position: number;
  active: boolean;
};
type Rubric = {
  id: string;
  title: string;
  skills: { key: string; label: string; options: string[] }[];
  levels: string[];
  weights: Record<string, number> | null;
  thresholds: Record<string, number> | null;
  active: boolean;
};
type Overview = {
  currencies: string[];
  programs: Program[];
  assets: Asset[];
  courses: Course[];
  applications: Application[];
  sessions: Session[];
  questions: Question[];
  rubrics: Rubric[];
  attempts: {
    id: string;
    status: string;
    recommendedLevel: string | null;
    student: { age: number; user: { name: string } };
    assignedTeacher: { user: { name: string } } | null;
  }[];
  teachers: { id: string; user: { name: string } }[];
  students: { id: string; user: { name: string } }[];
  games: { id: string; title: string }[];
};
const paths = [
  'curricula',
  'curriculum-builder',
  'content',
  'courses',
  'course-builder',
  'applications',
  'scheduling',
  'classrooms',
  'placement',
  'placement-builder',
];
const labels = [
  'نظام إدارة المناهج الهرمي',
  'منشئ المناهج',
  'مكتبة المحتوى التعليمي للإدارة',
  'إدارة الدورات التعليمية',
  'منشئ الدورات التعليمية',
  'إدارة طلبات التسجيل',
  'الجدولة المركزية للأكاديمية',
  'مراقبة الفصول الافتراضية المباشرة',
  'إدارة اختبارات تحديد المستوى',
  'بناء اختبار تحديد المستوى',
];
const url = (screen: string, id?: string) =>
  `/admin?screen=${screen}${id ? `&id=${encodeURIComponent(id)}` : ''}`;
const ico = (name: string, size = 20) => (
  <span className="material-symbols-outlined" style={{ fontSize: size }} aria-hidden="true">
    {name}
  </span>
);
const panel =
  'bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl border border-light-outline-variant/50 dark:border-dark-outline-variant/50';
const gold =
  'min-h-10 px-gutter-md rounded-full bg-primary-gold text-deep-navy font-label text-label-sm inline-flex items-center justify-center gap-2';
const soft =
  'min-h-10 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm inline-flex items-center justify-center gap-2';
const field =
  'min-h-11 w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm font-body text-body-md';
async function call<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  base = '/api/admin'
): Promise<T> {
  const res = await fetch(`${API_URL}${base}${path}`, {
    method,
    cache: 'no-store',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? ''}`,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.issues?.[0]?.message || json.error || 'تعذر إتمام العملية');
  return json.data as T;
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
    <label className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface flex flex-col gap-1">
      {label}
      <input dir={type === "text" ? "auto" : undefined}
        name={name}
        type={type}
        step={name==='price'?'any':undefined}
        required={required}
        defaultValue={defaultValue}
        className={field}
      />
    </label>
  );
}
function Select({
  name,
  label,
  children,
  defaultValue,
}: {
  name: string;
  label: string;
  children: React.ReactNode;
  defaultValue?: string;
}) {
  return (
    <label className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface flex flex-col gap-1">
      {label}
      <select name={name} defaultValue={defaultValue} className={field}>
        {children}
      </select>
    </label>
  );
}
function Box({ children }: { children: React.ReactNode }) {
  return (
    <section className={`${panel} p-gutter-lg flex flex-col gap-gutter-md`}>{children}</section>
  );
}
function Blank() {
  const { ui } = useAdminLabels();
  return (
    <div className={`${panel} p-gutter-lg text-center text-light-on-surface-variant`}>
      {ui("لا توجد سجلات بعد.")}
    </div>
  );
}
function Table({ heads, rows }: { heads: string[]; rows: React.ReactNode[][] }) {
  return rows.length ? (
    <section className={`${panel} overflow-x-auto`}>
      <table className="w-full text-start">
        <thead className="bg-soft-canvas dark:bg-dark-surface-container-high border-b border-light-outline-variant/40">
          <tr>
            {heads.map((h) => (
              <th
                className="p-gutter-md font-label text-label-sm text-primary-navy whitespace-nowrap"
                key={h}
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
                  className="p-gutter-md font-body text-body-md text-primary-navy dark:text-dark-on-surface align-middle"
                  key={j}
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
    <Blank />
  );
}
function parseLines(
  text: string
): { key: string; label: string; options: string[]; weight: number }[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [key, label, options, weight] = line.split('|');
      return {
        key: key?.trim() || '',
        label: label?.trim() || '',
        options: (options || '')
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        weight: Number(weight),
      };
    });
}
export function AdminBatchB() {
  const { errorText, ui, dir, language, code, level, number } = useAdminLabels();
  const params = useSearchParams(),
    router = useRouter(),
    screen = params.get('screen') || (params.get('section') === 'courses' ? 'courses' : 'curricula'),
    id = params.get('id');
  const index = paths.indexOf(screen);
  const { user, logout } = useAuth();
  const [data, setData] = useState<Overview | null>(null),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [refresh, setRefresh] = useState(0),
    [modal, setModal] = useState(''),
    [filter, setFilter] = useState(''),
    [selected, setSelected] = useState(params.get('sessionId') || '');
  const [preview, setPreview] = useState<Record<string, string> | null>(null);
  const requestedSessionId = params.get('sessionId');
  useEffect(() => { if (requestedSessionId) setSelected(requestedSessionId); }, [requestedSessionId]);
  const reload = useCallback(() => setRefresh((v) => v + 1), []);
  useEffect(() => {
    let active = true;
    call<Overview>('/batch-b/overview')
      .then((v) => {
        if (active) setData(v);
      })
      .catch((e) => {
        if (active) setError((e as Error).message);
      });
    return () => {
      active = false;
    };
  }, [refresh]);
  const run = async <T,>(fn: () => Promise<T>, success = ui('تم الحفظ')) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await fn();
      setMessage(success);
      setModal('');
      reload();
      return result;
    } catch (e) {
      setError((e as Error).message);
      return undefined;
    } finally {
      setBusy(false);
    }
  };
  const program = data?.programs.find((p) => p.id === id) || data?.programs[0];
  const course = data?.courses.find((c) => c.id === id);
  const opts = (items: { id: string; title?: string; user?: { name: string } }[]) =>
    items.map((item) => (
      <option value={item.id} key={item.id}>
        {item.title || item.user?.name}
      </option>
    ));
  const form = (e: React.FormEvent<HTMLFormElement>) => new FormData(e.currentTarget);
  const val = (f: FormData, n: string) => String(f.get(n) || '').trim();
  const submitProgram = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = form(e);
    await run(
      () =>
        call('/batch-b/programs', 'POST', {
          title: val(f, 'title'),
          description: val(f, 'description'),
          audience: val(f, 'audience'),
        }),
      ui('تم إنشاء المنهج')
    );
  };
  const submitNode = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!program) return;
    const f = form(e);
    await run(
      () =>
        call(`/batch-b/programs/${program.id}/nodes`, 'POST', {
          kind: val(f, 'kind'),
          title: val(f, 'title'),
          description: val(f, 'description'),
          parentId: val(f, 'parentId') || null,
          position: Number(val(f, 'position')),
          assetIds: f.getAll('assetIds').map(String),
          gameIds: f.getAll('gameIds').map(String),
        }),
      ui('تمت إضافة العنصر')
    );
  };
  const submitAsset = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = form(e);
    let assetUrl = val(f, 'url');
    const file = f.get('file');
    if (file instanceof File && file.size) {
      const upload = new FormData();
      upload.append('file', file);
      const response = await fetch(`${API_URL}/api/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token') ?? ''}`,
        },
        body: upload,
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || ui('تعذر رفع الملف'));
        return;
      }
      assetUrl = result.data.url;
    }
    await run(
      () =>
        call('/batch-b/assets', 'POST', {
          title: val(f, 'title'),
          description: val(f, 'description'),
          type: val(f, 'type'),
          url: assetUrl,
          approved: f.get('approved') === 'on',
        }),
      ui('تمت إضافة المادة')
    );
  };
  const submitCourse = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = form(e);
    const body = {
      title: val(f, 'title'),
      description: val(f, 'description'),
      teacherId: val(f, 'teacherId'),
      ageGroup: val(f, 'ageGroup'),
      month: val(f, 'month'),
      timeZone: val(f, 'timeZone'),
      price: Number(val(f, 'price')),
      currency: val(f, 'currency'),
      billingPeriod: val(f, 'billingPeriod'),
      maxStudents: Number(val(f, 'maxStudents')),
      format: val(f, 'format'),
      onlinePaymentEnabled: f.get('onlinePaymentEnabled') === 'on',
      bankTransferEnabled: f.get('bankTransferEnabled') === 'on',
      bankTransferInstructions: val(f, 'bankTransferInstructions'),
      curriculumId: val(f, 'curriculumId') || null,
      publicationStatus: val(f, 'publicationStatus'),
      level: val(f, 'level'),
    };
    const saved = await run(
      () =>
        call<Course>(
          course ? `/courses/${course.id}` : '/courses',
          course ? 'PATCH' : 'POST',
          body
        ),
      ui('تم حفظ الدورة')
    );
    if (saved) router.push(url('courses'));
  };
  const submitSession = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = form(e);
    const courseId = val(f, 'courseId');
    await run(
      () =>
        call(`/courses/${courseId}/sessions`, 'POST', {
          title: val(f, 'title'),
          scheduledAt: new Date(val(f, 'scheduledAt')).toISOString(),
          durationMinutes: Number(val(f, 'durationMinutes')),
        }),
      ui('تمت جدولة الحصة')
    );
  };
  const submitQuestion = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = form(e);
    const choices = val(f, 'choices')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    await run(
      () =>
        call(
          '/questions',
          'POST',
          {
            prompt: val(f, 'prompt'),
            stimulus: val(f, 'stimulus'),
            choices,
            position: Number(val(f, 'position')),
            active: f.get('active') === 'on',
          },
          '/api/placement'
        ),
      ui('تم حفظ السؤال')
    );
  };
  const submitRubric = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = form(e);
    const levels = val(f, 'levels')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, minimum] = line.split('|');
        return { name: name?.trim(), minimum: Number(minimum) };
      });
    await run(
      () =>
        call('/batch-b/rubrics', 'POST', {
          title: val(f, 'title'),
          skills: parseLines(val(f, 'skills')),
          levels,
          active: false,
        }),
      ui('تم حفظ معيار التقييم كمسودة')
    );
  };
  const nav = [
    ['dashboard', ui('نظرة عامة'), '/admin'],
    ['group', ui('المستخدمون'), url('people')],
    ['school', ui('التعليم'), url('curricula')],
    ['calendar_month', ui('الجدولة والفصول'), url('scheduling')],
    ['sports_esports', ui('الألعاب والمكافآت'), url('game-city')],
    ['payments', ui('المالية'), url('finance')],
    ['support_agent', ui('التواصل والدعم'), '/admin?screen=communication'],
    ['bar_chart', ui('التقارير'), '/admin?screen=reports'],
    ['settings', ui('الإعدادات والأمان'), url('security')],
  ];
  const exportApplications = () => {
    const rows = [
      [ui('الطالب'), ui('ولي الأمر'), ui('الدورة'), ui('الحالة'), ui('تاريخ الطلب')],
      ...(data?.applications || []).map((a) => [
        a.student.user.name,
        a.parent.user.name,
        a.course.title,
        a.status,
        a.createdAt,
      ]),
    ];
    const csv = rows
      .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'applications.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return (
    <div
      className="admin-stitch min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased"
      dir={dir}
    >
      <div className="min-h-screen flex flex-col">
        <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40">
          <div className="max-w-[1440px] mx-auto px-page-margin lg:px-gutter-lg min-h-16 flex flex-wrap items-center justify-between gap-y-1 gap-x-2 sm:gap-x-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <Link href="/admin">
                <MidadLogo className="h-9 w-auto" />
              </Link>
              <details className="relative">
                <summary className="px-gutter-md py-0.5 rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm cursor-pointer list-none">
                  {ui("الإدارة")}
                </summary>
                <div className="absolute top-full start-0 mt-2 z-40 w-64 max-h-[70vh] overflow-y-auto rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container shadow-xl border border-light-outline-variant p-2 flex flex-col">
                  {paths.map((p, i) => (
                    <Link
                      key={p}
                      href={url(p)}
                      className="p-2 rounded-lg hover:bg-soft-blue font-label text-label-sm"
                    >
                      {ui(labels[i])}
                    </Link>
                  ))}
                </div>
              </details>
            </div>
            <div className="ms-auto flex items-center gap-2">
              <LanguageSwitcher />
              {screen === 'curricula' ? (
                <AccountMenu className="inline-flex items-center gap-gutter-xs p-1 pl-gutter-md rounded-full bg-light-surface-container-lowest border border-light-outline-variant/50">
                  <span className="w-8 h-8 rounded-full bg-primary-gold text-deep-navy font-title text-title-md flex items-center justify-center">
                    {user?.name?.replace(/^أ\.\s*/, '').charAt(0) || ui('م')}
                  </span>
                  <span className="hidden sm:inline font-label text-label-sm text-primary-navy">
                    {user?.name}
                  </span>
                </AccountMenu>
              ) : screen === 'curriculum-builder' && program ? (
                <div className="flex gap-2">
                  <button
                    className={soft}
                    onClick={() =>
                      void run(() =>
                        call(`/batch-b/programs/${program.id}`, 'PATCH', { status: 'DRAFT' })
                      )
                    }
                  >
                    {ui("حفظ كمسودة")}
                  </button>
                  <button
                    className={gold}
                    onClick={() =>
                      void run(() =>
                        call(`/batch-b/programs/${program.id}`, 'PATCH', { status: 'PUBLISHED' })
                      )
                    }
                  >
                    {ui("نشر المنهج")}
                  </button>
                </div>
              ) : screen === 'content' ? (
                <button className={gold} onClick={() => setModal('asset')}>
                  {ui("+ رفع مادة تعليمية")}
                </button>
              ) : screen === 'course-builder' ? (
                <button
                  type="button"
                  className={gold}
                  onClick={() => {
                    const element = document.getElementById(
                      'course-builder-form'
                    ) as HTMLFormElement | null;
                    if (!element?.reportValidity()) return;
                    const f = new FormData(element);
                    setPreview(
                      Object.fromEntries(
                        [...f.entries()].map(([key, value]) => [key, String(value)])
                      )
                    );
                    setModal('course-preview');
                  }}
                >
                  {ui("معاينة ونشر الدورة")}
                </button>
              ) : screen === 'courses' ? (
                <Link className={gold} href={url('course-builder')}>
                  {ui("+ إنشاء دورة جديدة")}
                </Link>
              ) : screen === 'applications' ? (
                <div className="flex gap-2">
                  <button className={soft} onClick={exportApplications}>
                    {ui("تصدير السجل")}
                  </button>
                  <button className={gold} onClick={() => setModal('enroll')}>
                    {ui("+ تسجيل مباشر")}
                  </button>
                </div>
              ) : screen === 'scheduling' ? (
                <button className={gold} onClick={() => setModal('session')}>
                  {ui("+ جدولة حصة")}
                </button>
              ) : screen === 'placement' ? (
                <Link className={gold} href={url('placement-builder')}>
                  {ui("تخصيص الاختبار")}
                </Link>
              ) : screen === 'placement-builder' && data?.rubrics.some((r) => !r.active) ? (
                <button
                  className={gold}
                  onClick={() => {
                    const draft = data.rubrics.find((r) => !r.active);
                    if (draft)
                      void run(() =>
                        call(`/batch-b/rubrics/${draft.id}`, 'PATCH', { active: true })
                      );
                  }}
                >
                  {ui("نشر التعديلات")}
                </button>
              ) : null}
              {screen !== 'curricula' && <AccountMenu />}
            </div>
          </div>
        </header>
        <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
          <aside className="hidden lg:flex w-64 shrink-0 flex-col gap-gutter-xs p-gutter-md border-l border-light-outline-variant/40 bg-light-surface-container-lowest dark:bg-dark-surface-container">
            {nav.map(([symbol, label, href]) => (
              <Link
                href={href}
                key={href}
                className={`flex items-center gap-gutter-sm min-h-11 px-gutter-md rounded-xl font-label text-label-lg ${href.includes(screen) || (['curricula', 'curriculum-builder', 'content', 'courses', 'course-builder', 'placement', 'placement-builder'].includes(screen) && label === 'التعليم') ? 'bg-soft-blue text-primary-navy' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}
              >
                {ico(symbol)}
                <span>{label}</span>
              </Link>
            ))}
            <button
              onClick={() => void logout()}
              className="flex items-center gap-gutter-sm min-h-11 px-gutter-md text-light-on-surface-variant font-label text-label-lg"
            >
              {ico('logout')}{ui("تسجيل الخروج")}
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
            {message && (
              <div
                role="status"
                className="p-gutter-md rounded-xl bg-pastel-mint text-on-pastel-mint"
              >
                {ui(message)}
              </div>
            )}
            {screen === 'curricula' ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                <div>
                  <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">
                    {ui(labels[index])}
                  </h1>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {ui("البرامج، المستويات، الوحدات، الدروس، والأهداف التعليمية.")}
                  </p>
                </div>
                <button
                  className="min-h-11 px-gutter-lg rounded-full bg-primary-gold text-deep-navy font-label text-label-lg"
                  onClick={() => setModal('program')}
                >
                  {ui("+ برنامج تعليمي جديد")}
                </button>
              </div>
            ) : (
              <div>
                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">
                  {ui(labels[index])}
                </h1>
                {[
                  'applications',
                  'scheduling',
                  'classrooms',
                  'placement',
                  'placement-builder',
                ].includes(screen) && (
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {screen === 'applications'
                      ? ui('مراجعة طلبات الالتحاق بالدورات، التحقق من مستوى المتقدمين، وتعيين المعلمين.')
                      : screen === 'scheduling'
                        ? ui('إدارة جميع الحصص الفردية والجماعية، كشف تعارض أوقات المعلمين، وإضافة التعويض.')
                        : screen === 'classrooms'
                          ? ui('متابعة الفصول النشطة مباشرة، جودة الاتصال، والدعم الفني المباشر.')
                          : ui('تخصيص أقسام التقييم حسب الفئة العمرية، وبنك الأسئلة التفاعلي، ومعدلات التسكين التلقائي.')}
                  </p>
                )}
              </div>
            )}
            {screen === 'curricula' && (
              <>
                <div className="flex flex-wrap gap-gutter-xs">
                  {[
                    ['ARABIC_SPEAKERS', ui('الناطقون بالعربية')],
                    ['NON_ARABIC_SPEAKERS', ui('غير الناطقين بالعربية')],
                  ].map(([v, label]) => (
                    <button
                      key={v}
                      onClick={() => setFilter(filter === v ? '' : v)}
                      className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${filter === v || (!filter && v === 'ARABIC_SPEAKERS') ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {data?.programs.filter((p) => !filter || p.audience === filter).length ? (
                  data.programs
                    .filter((p) => !filter || p.audience === filter)
                    .map((p) => (
                      <section
                        key={p.id}
                        className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch"
                      >
                        <div
                          className={`${panel} lg:col-span-5 p-gutter-lg flex flex-col gap-gutter-sm`}
                        >
                          <h2 className="font-title text-title-md text-primary-navy">
                            {ui("الهيكل:")} {p.title}
                          </h2>
                          {p.nodes
                            .filter((n) => n.kind === 'LEVEL')
                            .map((level, i) => (
                              <Link
                                href={url('curriculum-builder', p.id)}
                                key={level.id}
                                className={`p-gutter-md rounded-xl ${i === 0 ? 'bg-soft-blue/70 border border-primary-navy/25' : 'bg-soft-canvas'}`}
                              >
                                <p className="font-title text-title-md text-primary-navy">
                                  {level.title}
                                </p>
                                <p className="font-label text-label-sm text-light-on-surface-variant">
                                  {number(p.nodes.filter((n) => n.parentId === level.id).length)} {ui("وحدات ·")}{' '}
                                  {
                                    p.nodes.filter(
                                      (n) =>
                                        n.kind === 'LESSON' &&
                                        p.nodes.find((parent) => parent.id === n.parentId)
                                          ?.parentId === level.id
                                    ).length
                                  }{' '}
                                  {ui("دروس")}
                                </p>
                              </Link>
                            ))}
                          {!p.nodes.some((n) => n.kind === 'LEVEL') && (
                            <Link href={url('curriculum-builder', p.id)} className={soft}>
                              {ui("إضافة مستوى")}
                            </Link>
                          )}
                        </div>
                        <div
                          className={`${panel} lg:col-span-7 p-gutter-lg flex flex-col gap-gutter-md`}
                        >
                          <h2 className="font-title text-title-lg text-primary-navy">
                            {p.nodes.find((n) => n.kind === 'UNIT')?.title || ui('الدروس والمهارات')}
                          </h2>
                          {p.nodes
                            .filter(
                              (n) =>
                                n.kind === 'LESSON' &&
                                n.parentId === p.nodes.find((unit) => unit.kind === 'UNIT')?.id
                            )
                            .map((lesson, i) => (
                              <Link
                                href={url('curriculum-builder', p.id)}
                                key={lesson.id}
                                className="p-gutter-md rounded-xl bg-soft-canvas flex items-center justify-between"
                              >
                                <div>
                                  <p className="font-title text-title-md text-primary-navy">
                                    {number(i + 1)}. {lesson.title}
                                  </p>
                                  <p className="font-label text-label-sm text-light-on-surface-variant">
                                    {p.nodes
                                      .filter((n) => n.parentId === lesson.id)
                                      .map((n) => n.title)
                                      .join('، ')}
                                  </p>
                                </div>
                                <span className="px-gutter-sm py-0.5 rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm">
                                  {p.status === 'PUBLISHED' ? ui('منشور') : ui('مسودة')}
                                </span>
                              </Link>
                            ))}
                          {!p.nodes.some((n) => n.kind === 'LESSON') && (
                            <Link href={url('curriculum-builder', p.id)} className={soft}>
                              {ui("إضافة درس")}
                            </Link>
                          )}
                        </div>
                      </section>
                    ))
                ) : (
                  <Blank />
                )}
              </>
            )}
            {screen === 'curriculum-builder' &&
              (program ? (
                <>
                  <Box>
                    <div className="flex items-center justify-between">
                      <h2 className="font-title text-title-lg text-primary-navy">
                        {ui("إعادة ترتيب الدروس")}
                      </h2>
                      <button className={gold} onClick={() => setModal('node')}>
                        {ui("+ إضافة عنصر")}
                      </button>
                    </div>
                    {program.nodes.some((n) => n.kind === 'LESSON') ? (
                      program.nodes
                        .filter((n) => n.kind === 'LESSON')
                        .map((n, i) => (
                          <div
                            key={n.id}
                            className="p-gutter-md rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high flex items-center justify-between gap-2"
                          >
                            <span className="font-title text-title-md text-primary-navy">
                              {number(i + 1)}. {n.title}
                            </span>
                            <div className="flex gap-1">
                              <button
                                aria-label={ui("أعلى")}
                                onClick={() =>
                                  void run(() =>
                                    call(`/batch-b/nodes/${n.id}`, 'PATCH', {
                                      position: Math.max(0, n.position - 1),
                                    })
                                  )
                                }
                              >
                                {ico('arrow_upward')}
                              </button>
                              <button
                                aria-label={ui("أسفل")}
                                onClick={() =>
                                  void run(() =>
                                    call(`/batch-b/nodes/${n.id}`, 'PATCH', {
                                      position: n.position + 1,
                                    })
                                  )
                                }
                              >
                                {ico('arrow_downward')}
                              </button>
                            </div>
                          </div>
                        ))
                    ) : (
                      <p>{ui("أضف مستويات ووحدات ودروسًا ومهارات من القائمة.")}</p>
                    )}
                  </Box>
                  <Box>
                    <h2 className="font-title text-title-lg text-primary-navy">
                      {ui("إرفاق المواد والألعاب وشروط التقدم")}
                    </h2>
                    <p>
                      {ui("تُربط المواد والألعاب المعتمدة بالدروس عند إضافة العنصر. يُعتمد تقدم المستوى بعد مراجعة المعلم.")}
                    </p>
                    {program.nodes
                      .filter((n) => n.kind === 'LESSON')
                      .flatMap((n) => [
                        ...(n.requirements?.assetIds || []).map((assetId) => {
                          const asset = data?.assets.find((a) => a.id === assetId);
                          return asset ? (
                            <div
                              key={`${n.id}-${assetId}`}
                              className="p-gutter-md rounded-xl bg-soft-blue text-primary-navy font-label text-label-sm"
                            >
                              {ui("المواد المرتبطة:")} {asset.title}
                            </div>
                          ) : null;
                        }),
                        ...(n.requirements?.gameIds || []).map((gameId) => {
                          const game = data?.games.find((g) => g.id === gameId);
                          return game ? (
                            <div
                              key={`${n.id}-${gameId}`}
                              className="p-gutter-md rounded-xl bg-pastel-mint text-on-pastel-mint font-label text-label-sm"
                            >
                              {ui("اللعبة المرتبطة:")} {game.title}
                            </div>
                          ) : null;
                        }),
                      ])}
                    {(data?.courses || [])
                      .filter((c) => c.curriculumId === program.id)
                      .flatMap((c) =>
                        c.progressionRules.map((r) => (
                          <div key={r.id} className="p-gutter-md rounded-xl bg-soft-canvas">
                            <strong>
                              {c.title}: {r.fromLevel} ← {r.toLevel}
                            </strong>
                            <p>
                              {ui("دروس:")} {number(r.minCompletedLessons)} {ui("· مهارات:")} {number(r.minAchievedSkills)} {ui("· تقارير:")} {number(r.minPublishedReports)}
                            </p>
                          </div>
                        ))
                      )}
                    <button className={soft} onClick={() => setModal('progression')}>
                      {ui("ضبط شروط التقدم")}
                    </button>
                  </Box>
                </>
              ) : (
                <Blank />
              ))}
            {screen === 'content' &&
              (data?.assets.length ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
                  {data.assets.map((a) => (
                    <Box key={a.id}>
                      <div className="h-36 rounded-xl bg-soft-blue flex items-center justify-center text-primary-navy">
                        {ico(
                          a.type === 'VIDEO'
                            ? 'movie'
                            : a.type === 'PDF'
                              ? 'picture_as_pdf'
                              : 'image',
                          48
                        )}
                      </div>
                      <h2 className="font-title text-title-lg text-primary-navy">{a.title}</h2>
                      <p>{a.description}</p>
                      <span className="font-label text-label-sm">
                        {a.approved ? ui('معتمدة') : ui('قيد المراجعة')} · {code(a.type)}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        <a href={a.url} target="_blank" rel="noopener noreferrer" className={soft}>
                          {ui("معاينة")}
                        </a>
                        <button
                          className={gold}
                          onClick={() =>
                            void run(() =>
                              call(`/batch-b/assets/${a.id}`, 'PATCH', { approved: !a.approved })
                            )
                          }
                        >
                          {a.approved ? ui('إلغاء الاعتماد') : ui('اعتماد المادة')}
                        </button>
                        {a.approved && (
                          <button
                            className={soft}
                            onClick={() => {
                              setSelected(a.id);
                              setModal('attach');
                            }}
                          >
                            {ui("إرفاق بدورة")}
                          </button>
                        )}
                      </div>
                    </Box>
                  ))}
                </div>
              ) : (
                <Blank />
              ))}
            {screen === 'courses' && (
              <Table
                heads={[
                  ui('الدورة'),
                  ui('النوع والمستوى'),
                  ui('المعلم'),
                  ui('السعة'),
                  ui('السعر'),
                  ui('الحالة'),
                  ui('الإجراء'),
                ]}
                rows={(data?.courses || []).map((c) => [
                  c.title,
                  `${code(c.format)} • ${level(c.level)}`,
                  c.teacher.user.name,
                  `${number(c._count.enrollments)} / ${number(c.maxStudents)}`,
                  `${number(c.price)} ${c.currency}/${code(c.billingPeriod)}`,
                  c.publicationStatus === 'PUBLISHED' ? ui('منشورة') : ui('مسودة'),
                  <Link key={c.id} className={soft} href={url('course-builder', c.id)}>
                    {ui("تعديل")}
                  </Link>,
                ])}
              />
            )}
            {screen === 'course-builder' && (
              <form
                id="course-builder-form"
                onSubmit={submitCourse}
                className={`${panel} p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-md`}
              >
                <Input name="title" label={ui("اسم الدورة")} defaultValue={course?.title} />
                <Select
                  name="curriculumId"
                  label={ui("المسار والمنهج")}
                  defaultValue={course?.curriculumId || ''}
                >
                  <option value="">{ui("بدون منهج مرتبط")}</option>
                  {opts((data?.programs || []).filter((p) => p.status === 'PUBLISHED'))}
                </Select>
                <Input name="level" label={ui("المستوى")} defaultValue={course?.level} />
                <Select name="teacherId" label={ui("المعلم المسند")} defaultValue={course?.teacherId}>
                  <option value="">{ui("اختر المعلم")}</option>
                  {(data?.teachers || []).map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.user.name}
                    </option>
                  ))}
                </Select>
                <Input
                  name="ageGroup"
                  label={ui("الفئة العمرية (مثال 5–15)")}
                  defaultValue={course?.ageGroup}
                />
                <Select name="format" label={ui("نمط الدورة")} defaultValue={course?.format}>
                  <option value="GROUP">{ui("مجموعة")}</option>
                  <option value="INDIVIDUAL">{ui("فردي")}</option>
                  <option value="UNSPECIFIED">{ui("غير محدد")}</option>
                </Select>
                <Input
                  name="maxStudents"
                  label={ui("السعة")}
                  type="number"
                  defaultValue={course?.maxStudents || 10}
                />
                <Input
                  name="month"
                  label={ui("شهر الدورة")}
                  type="month"
                  defaultValue={course?.month || new Date().toISOString().slice(0, 7)}
                />
                <Input
                  name="timeZone"
                  label={ui("المنطقة الزمنية")}
                  defaultValue={course?.timeZone || 'Europe/Istanbul'}
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input name="price" label={ui("السعر")} type="number" defaultValue={course?.price ?? 0} />
                  <Select name="currency" label={language==='ar'?'العملة':'Currency'} defaultValue={course?.currency??'USD'}>
                    {Array.from(new Set([course?.currency??'USD',...(data?.currencies??[])])).map(c=><option key={c}>{c}</option>)}
                  </Select>
                </div>
                <Input
                  name="billingPeriod"
                  label={ui("مدة الفوترة")}
                  defaultValue={course?.billingPeriod || 'MONTHLY'}
                />
                <label className="font-label text-label-sm md:col-span-2">
                  {ui("الوصف")}
                  <textarea dir="auto"
                    name="description"
                    required
                    minLength={10}
                    defaultValue={course?.description}
                    className={`${field} min-h-24`}
                  />
                </label>
                <label>
                  <input
                    name="onlinePaymentEnabled"
                    type="checkbox"
                    defaultChecked={course?.onlinePaymentEnabled}
                  />{' '}
                  {ui("الدفع الإلكتروني")}
                </label>
                <label>
                  <input
                    name="bankTransferEnabled"
                    type="checkbox"
                    defaultChecked={course?.bankTransferEnabled}
                  />{' '}
                  {ui("التحويل البنكي")}
                </label>
                <Input
                  name="bankTransferInstructions"
                  label={ui("تعليمات التحويل البنكي")}
                  required={false}
                  defaultValue={course?.bankTransferInstructions || ''}
                />
                <Select
                  name="publicationStatus"
                  label={ui("حالة النشر")}
                  defaultValue={course?.publicationStatus || 'DRAFT'}
                >
                  <option value="DRAFT">{ui("مسودة")}</option>
                  <option value="PUBLISHED">{ui("منشورة")}</option>
                </Select>
                <p className="text-light-on-surface-variant">
                  {ui("صلاحية مدينة الألعاب تضبط من إعدادات عوالم الألعاب المعتمدة.")}
                </p>
                <button disabled={busy} className={gold}>
                  {ui("حفظ الدورة")}
                </button>
              </form>
            )}
            {screen === 'applications' && (
              <>
                <div className="flex items-center gap-gutter-xs flex-wrap">
                  {[
                    ['PENDING', ui('قيد المراجعة')],
                    ['APPROVED', ui('مقبولة')],
                    ['PAYMENT_READY', ui('بانتظار الدفع')],
                  ].map(([status, label]) => (
                    <button
                      key={status}
                      onClick={() => setFilter(filter === status ? '' : status)}
                      className={`px-gutter-md py-1.5 rounded-full font-label text-label-sm ${filter === status || (!filter && status === 'PENDING') ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-canvas text-primary-navy'}`}
                    >
                      {label} (
                      {number((data?.applications || []).filter((a) => a.status === status).length)})
                    </button>
                  ))}
                </div>
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                  {[
                    [
                      ui('طلبات جديدة اليوم'),
                      (data?.applications || []).filter(
                        (a) => new Date(a.createdAt).toDateString() === new Date().toDateString()
                      ).length,
                    ],
                    [
                      ui('نسبة الطلبات المعتمدة'),
                      (() => {
                        const decisions = (data?.applications || []).filter((a) =>
                          ['APPROVED', 'REJECTED'].includes(a.status)
                        );
                        return decisions.length
                          ? `${Math.round((decisions.filter((a) => a.status === 'APPROVED').length / decisions.length) * 100)}%`
                          : '—';
                      })(),
                    ],
                    [
                      ui('متوسط زمن الاستجابة'),
                      (() => {
                        const decisions = (data?.applications || []).filter((a) =>
                          ['APPROVED', 'REJECTED'].includes(a.status)
                        );
                        return decisions.length
                          ? `${(decisions.reduce((sum, a) => sum + (new Date(a.updatedAt).getTime() - new Date(a.createdAt).getTime()), 0) / decisions.length / 3600000).toFixed(1)} ${ui("ساعة")}`
                          : '—';
                      })(),
                    ],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="p-gutter-md rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant/50"
                    >
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        {label}
                      </span>
                      <p className="font-headline text-headline-md text-primary-navy tabular-nums mt-1">
                        {value}
                      </p>
                    </div>
                  ))}
                </section>
                <div className="flex gap-2">
                  <select
                    className={field}
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">{ui("جميع الحالات")}</option>
                    {['PENDING', 'WAITLIST', 'PAYMENT_READY', 'APPROVED', 'REJECTED'].map((v) => (
                      <option key={v} value={v}>{code(v)}</option>
                    ))}
                  </select>
                </div>
                <Table
                  heads={[ui('الطالب'), ui('ولي الأمر'), ui('الدورة'), ui('التاريخ'), ui('الحالة'), ui('الإجراء')]}
                  rows={(data?.applications || [])
                    .filter((a) => !filter || a.status === filter)
                    .map((a) => [
                      a.student.user.name,
                      a.parent.user.name,
                      a.course.title,
                      new Date(a.createdAt).toLocaleDateString(language),
                      code(a.status),
                      <div key={a.id} className="flex gap-2 flex-wrap">
                        <button
                          className={gold}
                          disabled={!['PENDING', 'WAITLIST', 'PAYMENT_READY'].includes(a.status)}
                          onClick={() =>
                            void run(() =>
                              call(
                                `/applications/${a.id}`,
                                'PATCH',
                                { version: a.version, action: 'APPROVE', response: '' },
                                '/api/academy'
                              )
                            )
                          }
                        >
                          {ui("اعتماد وتعيين")}
                        </button>
                        <button
                          className={soft}
                          onClick={() => {
                            setSelected(a.id);
                            setModal('application');
                          }}
                        >
                          {ui("مراجعة")}
                        </button>
                        <Link className={soft} href={url('student-profile', a.studentId)}>
                          {ui("عرض الملف")}
                        </Link>
                      </div>,
                    ])}
                />
              </>
            )}
            {screen === 'scheduling' && (
              <>
                {data?.sessions.length ? (
                  <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md">
                    {data.sessions.map((s) => (
                      <div
                        key={s.id}
                        className={`${panel} p-gutter-md flex flex-col gap-gutter-sm relative`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-label text-label-sm text-primary-navy tabular-nums">
                            {new Date(s.scheduledAt).toLocaleTimeString(language, {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}{' '}
                            –{' '}
                            {new Date(
                              new Date(s.scheduledAt).getTime() + s.durationMinutes * 60000
                            ).toLocaleTimeString(language, { hour: 'numeric', minute: '2-digit' })}
                          </span>
                          <span className="px-gutter-sm py-0.5 rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">
                            {data?.courses.find((c) => c.id === s.courseId)?.format === 'INDIVIDUAL'
                              ? ui('فردي')
                              : ui('مجموعة')}
                          </span>
                        </div>
                        <h2 className="font-title text-title-md text-primary-navy">{s.title}</h2>
                        <p className="font-body text-body-md text-light-on-surface-variant">
                          {ui("المعلم:")} {s.teacher.user.name}
                        </p>
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-gutter-sm py-0.5 rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm">
                            {s.status === 'SCHEDULED'
                              ? ui('مؤكدة')
                              : s.status === 'LIVE'
                                ? ui('مباشرة')
                                : s.status === 'COMPLETED'
                                  ? ui('مكتملة')
                                  : ui('ملغاة')}
                          </span>
                          <div className="flex items-center gap-2">
                            {s.status === 'SCHEDULED' && (
                              <button
                                className="font-label text-label-sm text-primary-navy"
                                onClick={() => {
                                  setSelected(s.id);
                                  setModal('reschedule');
                                }}
                              >
                                {ui("تعديل الموعد")}
                              </button>
                            )}
                            <Link
                              className="font-label text-label-sm text-primary-navy"
                              href={`/admin?screen=scheduling&sessionId=${encodeURIComponent(s.id)}`}
                            >
                              {ui("التفاصيل")}
                            </Link>
                            {s.status === 'SCHEDULED' && (
                              <details className="relative">
                                <summary
                                  className="list-none cursor-pointer"
                                  aria-label={ui("خيارات الحصة")}
                                >
                                  {ico('more_vert')}
                                </summary>
                                <div className="absolute end-0 top-full z-10 bg-white dark:bg-dark-surface-container shadow-lg rounded-xl p-2 min-w-32">
                                  <button
                                    className="font-label text-label-sm text-primary-navy"
                                    onClick={() => {
                                      setSelected(s.id);
                                      setModal('substitute');
                                    }}
                                  >
                                    {ui("إسناد لبديل")}
                                  </button>
                                </div>
                              </details>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </section>
                ) : (
                  <Blank />
                )}
                {data?.sessions.find(session => session.id === selected) && <section className={`${panel} flex flex-col gap-gutter-sm`} id="selected-session" aria-label={ui("تفاصيل الحصة المحددة")}>
                  {(() => { const session = data.sessions.find(item => item.id === selected)!; return <>
                    <h2 className="font-title text-title-lg text-primary-navy">{session.title}</h2>
                    <p>{session.course.title} • {session.teacher.user.name}</p>
                    <p>{new Date(session.scheduledAt).toLocaleString(language)} • {number(session.durationMinutes)} {ui("دقيقة •")} {code(session.status)}</p>
                    <div className="flex flex-wrap gap-gutter-sm">
                      {session.status === 'SCHEDULED' && <button type="button" className={soft} onClick={() => setModal('reschedule')}>{ui("تعديل الموعد")}</button>}
                      <Link href={`/admin/sessions/${encodeURIComponent(session.id)}/details`} className={soft}>{ui("تفاصيل الحصة والحضور")}</Link>
                      <Link href="/admin?screen=classrooms" className={soft}>{ui("إدارة الفصل")}</Link>
                    </div>
                  </>; })()}
                </section>}
              </>
            )}
            {screen === 'classrooms' && (
              <>
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                  {[
                    [
                      ui('فصول منعقدة الآن'),
                      data?.sessions.filter((s) => s.status === 'LIVE').length ?? '—',
                    ],
                    [ui('جودة الاتصال العامة'), '—'],
                    [ui('تنبيهات تقنية نشطة'), '—'],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="p-gutter-md rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant/50"
                    >
                      <span className="font-label text-label-sm text-light-on-surface-variant">
                        {label}
                      </span>
                      <p className="font-headline text-headline-md text-primary-navy tabular-nums mt-1">
                        {value}
                      </p>
                    </div>
                  ))}
                </section>
                {data?.sessions.filter((s) => s.status === 'LIVE').length ? (
                  <Table
                    heads={[ui('الفصل والمعلم'), ui('الحضور'), ui('الصوت'), ui('الفيديو'), ui('الجودة'), ui('الإجراء')]}
                    rows={data.sessions
                      .filter((s) => s.status === 'LIVE')
                      .map((s) => [
                        <div key={s.id}>
                          <strong>{s.title}</strong>
                          <p>{s.teacher.user.name}</p>
                        </div>,
                        '—',
                        '—',
                        '—',
                        '—',
                        <div key={s.id} className="flex gap-2">
                          <Link className={gold} href={`/classroom/${s.courseId}`}>
                            {ui("دخول كمراقب")}
                          </Link>
                          <Link className={soft} href={`/admin?screen=scheduling&sessionId=${encodeURIComponent(s.id)}`}>
                            {ui("دعم فني")}
                          </Link>
                        </div>,
                      ])}
                  />
                ) : (
                  <Blank />
                )}
              </>
            )}
            {screen === 'placement' && (
              <>
                <Table
                  heads={[
                    ui('الطالب'),
                    ui('المسار العمري'),
                    ui('المقيّم'),
                    ui('الدرجة والمستوى الموصى به'),
                    ui('حالة التحويل'),
                    ui('الإجراء'),
                  ]}
                  rows={(data?.attempts || []).map((a) => [
                    a.student.user.name,
                    `${number(a.student.age)} ${ui("سنوات")}`,
                    a.assignedTeacher?.user.name || ui('بانتظار الإسناد'),
                    a.recommendedLevel || ui('بانتظار التقييم'),
                    code(a.status),
                    <button
                      key={a.id}
                      className={soft}
                      onClick={() => {
                        setSelected(a.id);
                        setModal('assign-placement');
                      }}
                    >
                      {ui("إسناد لمعلم")}
                    </button>,
                  ])}
                />
              </>
            )}
            {screen === 'placement-builder' && (
              <>
                <div className="px-gutter-md py-1.5 rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">
                  {ui("المسار: بحسب المعيار المعتمد")}
                </div>
                <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
                  <Box>
                    <div className="flex justify-between">
                      <h2 className="font-title text-title-lg text-primary-navy">
                        {ui("أقسام التقييم والوزن النسبي")}
                      </h2>
                      <button
                        className="font-label text-label-sm text-primary-navy"
                        onClick={() => setModal('rubric')}
                      >
                        {ui("+ إضافة قسم")}
                      </button>
                    </div>
                    {data?.rubrics.length ? (
                      data.rubrics[0].skills.map((skill, i) => (
                        <div
                          key={skill.key}
                          className="p-gutter-md rounded-xl bg-soft-canvas flex items-center justify-between"
                        >
                          <div>
                            <p className="font-title text-title-md text-primary-navy">
                              {number(i + 1)}. {skill.label}
                            </p>
                            <p className="font-body text-body-md text-light-on-surface-variant">
                              {number(skill.options.length)} {ui("خيارات تقييم")}
                            </p>
                          </div>
                          <span className="font-label text-label-sm text-primary-navy tabular-nums">
                            {data.rubrics[0].weights?.[skill.key] ?? '—'}%
                          </span>
                        </div>
                      ))
                    ) : (
                      <p>{ui("لا توجد معايير منشورة.")}</p>
                    )}
                  </Box>
                  <Box>
                    <h2 className="font-title text-title-lg text-primary-navy">
                      {ui("عتبات التسكين التلقائي للمستويات")}
                    </h2>
                    {data?.rubrics[0]?.levels.map((level, i) => (
                      <div
                        key={level}
                        className="p-gutter-sm rounded-full border border-light-outline-variant/50 flex justify-between gap-2"
                      >
                        <strong className="font-title text-title-md text-primary-navy">
                          {level}
                        </strong>
                        <span className="font-label text-label-sm">
                          {data.rubrics[0].thresholds?.[level] === undefined
                            ? '—'
                            : `${data.rubrics[0].thresholds?.[level]}%`}
                          {i < data.rubrics[0].levels.length - 1 &&
                          data.rubrics[0].thresholds?.[data.rubrics[0].levels[i + 1]] !== undefined
                            ? ` – ${data.rubrics[0].thresholds![data.rubrics[0].levels[i + 1]] - 1}%`
                            : ''}
                        </span>
                      </div>
                    ))}
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {ui("تعرض العتبات للإدارة فقط؛ اعتماد المستوى النهائي بيد المعلم.")}
                    </p>
                  </Box>
                </section>
                <Box>
                  <h2 className="font-title text-title-lg text-primary-navy">{ui("أسئلة التقييم")}</h2>
                  <button className={gold} onClick={() => setModal('question')}>
                    {ui("+ إضافة سؤال")}
                  </button>
                  {data?.questions.map((q) => (
                    <div
                      key={q.id}
                      className="p-gutter-md rounded-xl bg-soft-canvas flex justify-between gap-2"
                    >
                      <span>
                        {number(q.position)}. {q.prompt}
                      </span>
                      <button
                        className={soft}
                        onClick={() =>
                          void run(() =>
                            call(
                              `/questions/${q.id}`,
                              'PATCH',
                              { active: !q.active },
                              '/api/placement'
                            )
                          )
                        }
                      >
                        {q.active ? ui('إيقاف') : ui('نشر')}
                      </button>
                    </div>
                  ))}
                </Box>
              </>
            )}
          </main>
        </div>
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant/40 px-gutter-sm h-20 grid grid-cols-5 items-center"
          aria-label={ui("تنقل الجوال للإدارة")}
        >
          {[
            ['dashboard', ui('الرئيسية'), '/admin'],
            ['group', ui('الحسابات'), url('people')],
            ['school', ui('التعليم'), url('curricula')],
            ['payments', ui('المالية'), url('finance')],
            ['tune', ui('المزيد'), url('security')],
          ].map(([symbol, label, href]) => (
            <Link
              href={href}
              key={href}
              className={`flex flex-col items-center justify-center gap-1 min-h-12 ${href.includes(screen) ? 'text-primary-navy' : 'text-light-on-surface-variant'}`}
            >
              {ico(symbol, 22)}
              <span className="font-label text-label-sm">{label}</span>
            </Link>
          ))}
        </nav>
      </div>
      {modal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 p-4 flex items-center justify-center"
        >
          <div
            className={`${panel} w-full max-w-lg max-h-[90vh] overflow-y-auto p-gutter-lg flex flex-col gap-gutter-md`}
          >
            <button className="self-end" aria-label={ui("إغلاق")} onClick={() => setModal('')}>
              {ico('close')}
            </button>
            <h2 className="font-title text-title-lg text-primary-navy">
              {modal === 'progression'
                ? ui('شروط تقدم المستوى')
                : modal === 'course-preview'
                  ? ui('معاينة الدورة')
                  : modal === 'assign-placement'
                    ? ui('إسناد التقييم')
                    : modal === 'attach'
                      ? ui('إرفاق المادة بالدورة')
                      : modal === 'program'
                        ? ui('برنامج جديد')
                        : modal === 'node'
                          ? ui('عنصر جديد')
                          : modal === 'asset'
                            ? ui('مادة تعليمية')
                            : modal === 'enroll'
                              ? ui('تسجيل مباشر')
                              : modal === 'session'
                                ? ui('جدولة حصة')
                                : modal === 'reschedule'
                                  ? ui('تعديل الموعد')
                                  : modal === 'substitute'
                                    ? ui('إسناد لمعلم بديل')
                                    : modal === 'question'
                                      ? ui('سؤال تقييم')
                                      : modal === 'rubric'
                                        ? ui('معيار تقييم')
                                        : ui('مراجعة الطلب')}
            </h2>
            {modal === 'progression' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = form(e);
                  await run(
                    () =>
                      call(
                        '/progression/rules',
                        'PUT',
                        {
                          courseId: val(f, 'courseId'),
                          fromLevel: val(f, 'fromLevel'),
                          toLevel: val(f, 'toLevel'),
                          minCompletedLessons: Number(val(f, 'minCompletedLessons')),
                          minAchievedSkills: Number(val(f, 'minAchievedSkills')),
                          minPublishedReports: Number(val(f, 'minPublishedReports')),
                          active: true,
                        },
                        '/api/teacher/batch-c'
                      ),
                    ui('تم حفظ شروط التقدم')
                  );
                }}
                className="flex flex-col gap-3"
              >
                <Select name="courseId" label={ui("الدورة")}>
                  <option value="">{ui("اختر الدورة")}</option>
                  {opts((data?.courses || []).filter((c) => c.curriculumId === program?.id))}
                </Select>
                <Input name="fromLevel" label={ui("المستوى الحالي")} />
                <Input name="toLevel" label={ui("المستوى التالي")} />
                <Input
                  name="minCompletedLessons"
                  label={ui("الحد الأدنى للدروس المكتملة")}
                  type="number"
                />
                <Input name="minAchievedSkills" label={ui("الحد الأدنى للمهارات")} type="number" />
                <Input
                  name="minPublishedReports"
                  label={ui("الحد الأدنى للتقارير المنشورة")}
                  type="number"
                />
                <button disabled={busy} className={gold}>
                  {ui("حفظ الشروط")}
                </button>
              </form>
            )}
            {modal === 'course-preview' && preview && (
              <div className="flex flex-col gap-3">
                <p>
                  <strong>{ui("الدورة:")}</strong> {preview.title}
                </p>
                <p>
                  <strong>{ui("المستوى:")}</strong> {level(preview.level)}
                </p>
                <p>
                  <strong>{ui("النمط:")}</strong> {code(preview.format)}
                </p>
                <p>
                  <strong>{ui("السعة:")}</strong> {preview.maxStudents && number(Number(preview.maxStudents))}
                </p>
                <p>
                  <strong>{ui("السعر:")}</strong> {preview.price && number(Number(preview.price))} {preview.currency}
                </p>
                <p>
                  <strong>{ui("الحالة:")}</strong>{' '}
                  {preview.publicationStatus === 'PUBLISHED' ? ui('منشورة') : ui('مسودة')}
                </p>
                <button
                  className={gold}
                  onClick={() => {
                    setModal('');
                    (
                      document.getElementById('course-builder-form') as HTMLFormElement | null
                    )?.requestSubmit();
                  }}
                >
                  {ui("تأكيد الحفظ")}
                </button>
              </div>
            )}
            {modal === 'assign-placement' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = form(e);
                  await run(
                    () =>
                      call(
                        `/attempts/${selected}/assign`,
                        'PATCH',
                        { teacherId: val(f, 'teacherId') },
                        '/api/placement'
                      ),
                    ui('تم إسناد التقييم')
                  );
                }}
                className="flex flex-col gap-3"
              >
                <Select name="teacherId" label={ui("المعلم")}>
                  <option value="">{ui("اختر المعلم")}</option>
                  {(data?.teachers || []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.user.name}
                    </option>
                  ))}
                </Select>
                <button disabled={busy} className={gold}>
                  {ui("تأكيد الإسناد")}
                </button>
              </form>
            )}
            {modal === 'attach' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = form(e);
                  await run(
                    () =>
                      call(`/batch-b/courses/${val(f, 'courseId')}/content`, 'POST', {
                        assetId: selected,
                        order: Number(val(f, 'order')),
                      }),
                    ui('تم إرفاق المادة')
                  );
                }}
                className="flex flex-col gap-3"
              >
                <Select name="courseId" label={ui("الدورة")}>
                  <option value="">{ui("اختر الدورة")}</option>
                  {opts(data?.courses || [])}
                </Select>
                <Input name="order" label={ui("ترتيب المادة")} type="number" defaultValue={0} />
                <button disabled={busy} className={gold}>
                  {ui("إرفاق")}
                </button>
              </form>
            )}
            {modal === 'program' && (
              <form onSubmit={submitProgram} className="flex flex-col gap-3">
                <Input name="title" label={ui("اسم البرنامج")} />
                <Input name="description" label={ui("الوصف")} required={false} />
                <Select name="audience" label={ui("الجمهور")}>
                  <option value="ALL">{ui("الجميع")}</option>
                  <option value="ARABIC_SPEAKERS">{ui("الناطقون بالعربية")}</option>
                  <option value="NON_ARABIC_SPEAKERS">{ui("غير الناطقين بالعربية")}</option>
                </Select>
                <button disabled={busy} className={gold}>
                  {ui("إنشاء")}
                </button>
              </form>
            )}
            {modal === 'node' && (
              <form onSubmit={submitNode} className="flex flex-col gap-3">
                <Select name="kind" label={ui("النوع")}>
                  <option value="LEVEL">{ui("مستوى")}</option>
                  <option value="UNIT">{ui("وحدة")}</option>
                  <option value="LESSON">{ui("درس")}</option>
                  <option value="SKILL">{ui("مهارة")}</option>
                </Select>
                <Select name="parentId" label={ui("العنصر الأب")}>
                  <option value="">{ui("لا يوجد")}</option>
                  {(program?.nodes || []).map((n) => (
                    <option key={n.id} value={n.id}>
                      {code(n.kind)}: {n.title}
                    </option>
                  ))}
                </Select>
                <Input name="title" label={ui("العنوان")} />
                <Input name="description" label={ui("الوصف")} required={false} />
                <Input
                  name="position"
                  label={ui("الترتيب")}
                  type="number"
                  defaultValue={program?.nodes.length || 0}
                />
                <label>
                  {ui("المواد المعتمدة")}
                  <select name="assetIds" multiple className={field}>
                    {(data?.assets || [])
                      .filter((a) => a.approved)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  {ui("الألعاب المنشورة")}
                  <select name="gameIds" multiple className={field}>
                    {(data?.games || []).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                </label>
                <button disabled={busy} className={gold}>
                  {ui("إضافة")}
                </button>
              </form>
            )}
            {modal === 'asset' && (
              <form onSubmit={submitAsset} className="flex flex-col gap-3">
                <Input name="title" label={ui("العنوان")} />
                <Input name="description" label={ui("الوصف")} required={false} />
                <Select name="type" label={ui("النوع")}>
                  <option value="IMAGE">{ui("صورة")}</option>
                  <option value="PDF">PDF</option>
                  <option value="VIDEO">{ui("فيديو")}</option>
                  <option value="EXERCISE">{ui("تمرين")}</option>
                </Select>
                <Input
                  name="url"
                  label={ui("رابط الملف المعتمد، أو اختر ملفًا")}
                  type="url"
                  required={false}
                />
                <label>
                  {ui("ملف المادة")}
                  <input
                    name="file"
                    type="file"
                    accept="image/*,application/pdf,video/mp4,video/webm"
                    className={field}
                  />
                </label>
                <label>
                  <input type="checkbox" name="approved" /> {ui("اعتماد للنشر")}
                </label>
                <button disabled={busy} className={gold}>
                  {ui("حفظ المادة")}
                </button>
              </form>
            )}
            {modal === 'enroll' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = form(e);
                  await run(
                    () =>
                      call(`/courses/${val(f, 'courseId')}/enrollments`, 'POST', {
                        studentId: val(f, 'studentId'),
                      }),
                    ui('تم التسجيل')
                  );
                }}
                className="flex flex-col gap-3"
              >
                <Select name="courseId" label={ui("الدورة")}>
                  <option value="">{ui("اختر الدورة")}</option>
                  {opts(data?.courses || [])}
                </Select>
                <Select name="studentId" label={ui("الطالب")}>
                  <option value="">{ui("اختر الطالب")}</option>
                  {(data?.students || []).map((student) => (
                    <option value={student.id} key={student.id}>
                      {student.user.name}
                    </option>
                  ))}
                </Select>
                <button disabled={busy} className={gold}>
                  {ui("تأكيد التسجيل")}
                </button>
              </form>
            )}
            {modal === 'session' && (
              <form onSubmit={submitSession} className="flex flex-col gap-3">
                <Select name="courseId" label={ui("الدورة")}>
                  <option value="">{ui("اختر الدورة")}</option>
                  {opts(data?.courses || [])}
                </Select>
                <Input name="title" label={ui("عنوان الحصة")} />
                <Input name="scheduledAt" label={ui("الموعد")} type="datetime-local" />
                <Input
                  name="durationMinutes"
                  label={ui("المدة بالدقائق")}
                  type="number"
                  defaultValue={60}
                />
                <button disabled={busy} className={gold}>
                  {ui("جدولة")}
                </button>
              </form>
            )}
            {modal === 'reschedule' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = form(e);
                  const current = data?.sessions.find((s) => s.id === selected);
                  if (!current) return;
                  await run(
                    () =>
                      call(
                        `/sessions/${selected}/schedule`,
                        'PATCH',
                        {
                          action: 'RESCHEDULE',
                          updatedAt: current.updatedAt,
                          reason: val(f, 'reason'),
                          scheduledAt: new Date(val(f, 'scheduledAt')).toISOString(),
                          durationMinutes: Number(val(f, 'durationMinutes')),
                        },
                        '/api/academy'
                      ),
                    ui('تم تعديل الموعد')
                  );
                }}
                className="flex flex-col gap-3"
              >
                <Input name="scheduledAt" label={ui("الموعد الجديد")} type="datetime-local" />
                <Input
                  name="durationMinutes"
                  label={ui("المدة")}
                  type="number"
                  defaultValue={
                    data?.sessions.find((s) => s.id === selected)?.durationMinutes || 60
                  }
                />
                <Input name="reason" label={ui("سبب التعديل")} />
                <button disabled={busy} className={gold}>
                  {ui("تأكيد")}
                </button>
              </form>
            )}
            {modal === 'substitute' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = form(e);
                  await run(
                    () =>
                      call(`/batch-b/sessions/${selected}/teacher`, 'PATCH', {
                        teacherId: val(f, 'teacherId'),
                        reason: val(f, 'reason'),
                      }),
                    ui('تم تحديث المعلم')
                  );
                }}
                className="flex flex-col gap-3"
              >
                <Select name="teacherId" label={ui("المعلم البديل")}>
                  <option value="">{ui("اختر المعلم")}</option>
                  {(data?.teachers || []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.user.name}
                    </option>
                  ))}
                </Select>
                <Input name="reason" label={ui("سبب التغيير")} />
                <button disabled={busy} className={gold}>
                  {ui("تأكيد الإسناد")}
                </button>
              </form>
            )}
            {modal === 'question' && (
              <form onSubmit={submitQuestion} className="flex flex-col gap-3">
                <Input name="prompt" label={ui("السؤال")} />
                <Input name="stimulus" label={ui("النص المساعد")} required={false} />
                <label>
                  {ui("الخيارات، سطر لكل خيار")}
                  <textarea dir="auto" name="choices" required className={`${field} min-h-28`} />
                </label>
                <Input
                  name="position"
                  label={ui("الترتيب")}
                  type="number"
                  defaultValue={data?.questions.length || 0}
                />
                <label>
                  <input type="checkbox" name="active" /> {ui("نشر السؤال")}
                </label>
                <button disabled={busy} className={gold}>
                  {ui("حفظ السؤال")}
                </button>
              </form>
            )}
            {modal === 'rubric' && (
              <form onSubmit={submitRubric} className="flex flex-col gap-3">
                <Input name="title" label={ui("عنوان المعيار")} />
                <label>
                  {ui("المهارات (key|الاسم|خيارات مفصولة بفواصل|الوزن)، سطر لكل مهارة")}
                  <textarea dir="auto" name="skills" required className={`${field} min-h-28`} />
                </label>
                <label>
                  {ui("المستويات وعتباتها (الاسم|الحد الأدنى)، سطر لكل مستوى")}
                  <textarea dir="auto" name="levels" required className={`${field} min-h-28`} />
                </label>
                <button disabled={busy} className={gold}>
                  {ui("حفظ كمسودة")}
                </button>
              </form>
            )}
            {modal === 'application' && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = form(e);
                  const a = data?.applications.find((x) => x.id === selected);
                  if (!a) return;
                  await run(
                    () =>
                      call(
                        `/applications/${a.id}`,
                        'PATCH',
                        {
                          version: a.version,
                          action: val(f, 'action'),
                          response: val(f, 'response'),
                        },
                        '/api/academy'
                      ),
                    ui('تم تحديث الطلب')
                  );
                }}
                className="flex flex-col gap-3"
              >
                <Select name="action" label={ui("القرار")}>
                  <option value="APPROVE">{ui("اعتماد")}</option>
                  <option value="WAITLIST">{ui("قائمة الانتظار")}</option>
                  <option value="REJECT">{ui("رفض")}</option>
                  <option value="REQUEST_PAYMENT">{ui("طلب الدفع")}</option>
                </Select>
                <Input name="response" label={ui("السبب أو الرد")} required={false} />
                <button disabled={busy} className={gold}>
                  {ui("حفظ القرار")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
