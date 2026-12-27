'use client';
import AccountMenu from '@/components/shared/AccountMenu';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useAdminLabels } from '@/components/admin/admin-labels';
import MidadLogo from '@/components/MidadLogo';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { API_URL } from '@/lib/config';
import { useFeedback } from '@/components/FeedbackProvider';
import './admin-stitch.css';
type Row = Record<string, any>;
type Data = {
  requests: Row[];
  support: Row[];
  messages: Row[];
  announcements: Row[];
  templates: Row[];
  policy: Row | null;
  settings: Row;
  auditRows: Row[];
  finance: Record<"totals"|"refunded"|"net"|"monthly",Record<string,number>>;
  metrics: Record<string, number>;
};
const pages = [
  'requests',
  'communication',
  'notifications',
  'reports',
  'audit',
  'academy-settings',
];
const titles = [
  'إدارة طلبات الخدمة والدعم',
  'مركز التواصل والإعلانات',
  'إدارة الإشعارات والتنبيهات الآلية',
  'التقارير والتحليلات',
  'سجل التدقيق والعمليات',
  'إعدادات الأكاديمية العامة',
];
const descriptions = [
  'مراجعة طلبات الأسر والدعم والرد عليها.',
  'إرسال رسائل داخل التطبيق ومتابعة المحادثات الخاضعة لإشراف الأكاديمية.',
  'إعداد قوالب الإشعارات داخل التطبيق ومراجعة حالتها.',
  'مؤشرات تعليمية من السجلات الموثقة في قاعدة البيانات.',
  'توثيق زمني للإجراءات الإدارية والتغييرات الحساسة.',
  'تخصيص الهوية، المنطقة الزمنية، اللغات الافتراضية، وإعدادات الفصول الافتراضية.',
];
const url = (s: string) => `/admin?screen=${s}`;
const card =
  'bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl border border-light-outline-variant/50 dark:border-dark-outline-variant/50';
const field =
  'min-h-11 w-full rounded-xl border border-light-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-sm font-body text-body-md';
const icon = (s: string) => (
  <span className="material-symbols-outlined" aria-hidden="true">
    {s}
  </span>
);
async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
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
function downloadCsv(
  name: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
) {
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(','))
    .join('\n');
  const href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
  URL.revokeObjectURL(href);
}
export function AdminBatchE() {
  const { errorText, ui, dir, language, code, number } = useAdminLabels();
  const stamp = (s: string) => new Date(s).toLocaleString(language === 'ar' ? 'ar-SA' : 'en');
  const { confirm } = useFeedback();
  const screen = useSearchParams().get('screen') || 'requests';
  const index = Math.max(0, pages.indexOf(screen));
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState<Row | null>(null);
  const [reply, setReply] = useState<Row | null>(null);
  const [showTemplate, setShowTemplate] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);
  const load = useCallback(async () => {
    try {
      setData(await api<Data>('/api/admin/batch-e/overview'));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function action(fn: () => Promise<unknown>, message: string) {
    try {
      await fn();
      setEditing(null);
      setReply(null);
      setNotice(message);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function headerAction() {
    if (!data) return;
    if (index === 3) {
      downloadCsv('midad-verified-report.csv', ['metric', 'count', 'currency', 'amount'], [
        ...Object.entries(data.metrics),
        ...(['totals','refunded','net','monthly'] as const).flatMap(k=>Object.entries(data.finance[k]).map(([c,v])=>[k,null,c,v])),
      ]);
      return;
    }
    if (index === 5) {
      (document.getElementById('academy-form') as HTMLFormElement | null)?.requestSubmit();
      return;
    }
    if (index === 2) {
      setShowTemplate(true);
      setTimeout(
        () => document.getElementById('template-form')?.scrollIntoView({ behavior: 'smooth' }),
        0
      );
      return;
    }
    if (index === 4) {
      downloadCsv(
        'midad-audit.csv',
        ['date', 'action', 'actor', 'target'],
        data.auditRows.map((r) => [r.createdAt, r.action, r.actor?.name, r.targetId])
      );
      return;
    }
    document
      .getElementById(
        index === 1
          ? 'announcement-form'
          : index === 2
            ? 'template-form'
            : index === 5
              ? 'academy-form'
              : 'requests-list'
      )
      ?.scrollIntoView({ behavior: 'smooth' });
  }
  const nav: [string, string, string][] = [
    ['overview', ui('نظرة عامة'), 'dashboard'],
    ['users', ui('المستخدمون'), 'group'],
    ['courses', ui('التعليم'), 'school'],
    ['scheduling', ui('الجدولة والفصول'), 'calendar_month'],
    ['game-city', ui('الألعاب والمكافآت'), 'sports_esports'],
    ['finance', ui('المالية'), 'payments'],
    ['communication', ui('التواصل والدعم'), 'support_agent'],
    ['reports', ui('التقارير'), 'bar_chart'],
    ['academy-settings', ui('الإعدادات والأمان'), 'settings'],
  ];
  return (
    <div
      dir={dir}
      className="admin-stitch min-h-screen flex flex-col bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased"
    >
      <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40">
        <div className="admin-action-bar max-w-[1440px] mx-auto px-page-margin lg:px-gutter-lg h-16 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <MidadLogo className="h-9 w-auto" />
            <LanguageSwitcher />
            <span className="px-gutter-md py-0.5 rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm">
              {ui("الإدارة")}
            </span>
          </div>
          {[1, 2, 3, 4, 5].includes(index) && (
            <button
              type="button"
              onClick={headerAction}
              className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${index === 4 ? 'border border-light-outline-variant text-primary-navy' : 'bg-primary-gold text-deep-navy'}`}
            >
              {
                [
                  '',
                  ui('+ إعلان عام جديد'),
                  ui('+ قالب إشعار جديد'),
                  ui('تصدير تقرير شامل'),
                  ui('تصدير السجل'),
                  ui('حفظ الإعدادات'),
                ][index]
              }
            </button>
          )}
          <AccountMenu />
        </div>
      </header>
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex">
        <aside className="hidden lg:flex w-64 shrink-0 flex-col gap-gutter-xs p-gutter-md border-l border-light-outline-variant/40 bg-light-surface-container-lowest dark:bg-dark-surface-container">
          {nav.map(([p, t, i]) => (
            <Link
              key={p}
              href={url(p)}
              className={`flex items-center gap-gutter-sm min-h-11 px-gutter-md rounded-xl font-label text-label-lg ${p === (index === 3 ? 'reports' : index === 5 ? 'academy-settings' : 'communication') ? 'bg-soft-blue text-primary-navy' : 'text-light-on-surface-variant'}`}
            >
              {icon(i)}
              <span>{t}</span>
            </Link>
          ))}
        </aside>
        <main className="flex-1 px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg min-w-0">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">
              {ui(titles[index])}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {ui(descriptions[index])}
            </p>
          </div>
          {error && (
            <p role="alert" className="text-light-error">
              {errorText(error)}
            </p>
          )}
          {notice && (
            <p role="status" className="text-light-success">
              {ui(notice)}
            </p>
          )}
          {!data && !error && <p>{ui("جار التحميل...")}</p>}
          {data && index === 0 && (
            <section id="requests-list" className={`${card} overflow-x-auto`}>
              <table className="w-full text-start min-w-[650px]">
                <thead className="bg-soft-canvas border-b border-light-outline-variant/40">
                  <tr>
                    {[ui('الرقم'), ui('مقدم الطلب'), ui('نوع الطلب'), ui('الحالة'), ui('الإجراء')].map((h) => (
                      <th
                        key={h}
                        className="p-gutter-md font-label text-label-sm text-primary-navy"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant/30">
                  {(
                    [
                      ...data.requests.map((r) => ({ ...r, source: 'request' })),
                      ...data.support.map((r) => ({ ...r, source: 'support' })),
                    ] as Row[]
                  )
                    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                    .map((r) => (
                      <tr key={`${r.source}-${r.id}`}>
                        <td className="p-gutter-md font-label text-label-sm">{r.id.slice(-8)}</td>
                        <td className="p-gutter-md font-title text-title-md">
                          {r.source === 'request'
                            ? r.student?.parent?.user?.name || r.student?.user?.name
                            : r.parent?.user?.name}
                        </td>
                        <td className="p-gutter-md font-body text-body-md">
                          {r.source === 'request' ? `${code(r.kind)} — ${r.course?.title}` : r.subject}
                        </td>
                        <td className="p-gutter-md">{code(r.status)}</td>
                        <td className="p-gutter-md">
                          <button
                            type="button"
                            onClick={() => setReply(r)}
                            className="min-h-9 px-gutter-sm rounded-lg bg-primary-navy text-light-on-primary font-label text-label-sm"
                          >
                            {r.status === 'OPEN' ? ui('معالجة') : ui('عرض')}
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {!data.requests.length && !data.support.length && (
                <p className="p-gutter-md">{ui("لا توجد طلبات خدمة أو دعم")}</p>
              )}
            </section>
          )}
          {data && index === 0 && reply && (
            <section className={`${card} p-gutter-lg flex flex-col gap-gutter-sm`}>
              <h2 className="font-title text-title-lg">{reply.kind ? code(reply.kind) : reply.subject}</h2>
              <p dir="auto">{reply.reason || reply.body}</p>
              {reply.status === 'OPEN' ? (
                <form
                  className="flex flex-col gap-gutter-sm"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = new FormData(e.currentTarget);
                    void action(
                      () =>
                        reply.source === 'request'
                          ? api(`/api/academy/requests/${reply.id}`, 'PATCH', {
                              version: reply.version,
                              status: String(form.get('status')),
                              response: String(form.get('response')),
                            })
                          : api(`/api/parent/support/${reply.id}`, 'PATCH', {
                              response: String(form.get('response')),
                            }),
                      ui('تمت معالجة الطلب')
                    );
                  }}
                >
                  <textarea dir="auto"
                    name="response"
                    required
                    minLength={3}
                    className={field}
                    placeholder={ui("رد الإدارة للأسرة")}
                  />
                  <select name="status" className={field} disabled={reply.source === 'support'}>
                    <option value="RESOLVED">{ui("اعتماد / حل")}</option>
                    {reply.source === 'request' && <option value="DECLINED">{ui("رفض")}</option>}
                  </select>
                  <button className="min-h-11 px-gutter-md rounded-xl bg-primary-navy text-white self-start">
                    {ui("حفظ الرد")}
                  </button>
                </form>
              ) : (
                <p>{reply.response}</p>
              )}
            </section>
          )}
          {data && index === 1 && (
            <>
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
                <form
                  id="announcement-form"
                  className={`${card} p-gutter-lg flex flex-col gap-gutter-md`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void action(
                      () =>
                        api('/api/admin/batch-e/announcements', 'POST', {
                          audience: String(f.get('audience')),
                          title: String(f.get('title')),
                          body: String(f.get('body')),
                          href: String(f.get('href') || ''),
                        }),
                      ui('تم حفظ مسودة الإعلان')
                    );
                  }}
                >
                  <h2 className="font-title text-title-lg text-primary-navy">
                    {ui("إنشاء رسالة أو إعلان موجه")}
                  </h2>
                  <label className="font-label text-label-sm">
                    {ui("الفئة المستهدفة")}
                    <select name="audience" className={field}>
                      <option value="ACTIVE_PARENTS">{ui("جميع أولياء الأمور النشطين")}</option>
                      <option value="TEACHERS">{ui("جميع المعلمين")}</option>
                      <option value="GROUP_PARENTS">{ui("مشتركو الدورات الجماعية")}</option>
                    </select>
                  </label>
                  <label>
                    {ui("قالب معتمد")}
                    <select
                      className={field}
                      defaultValue=""
                      onChange={(e) => {
                        const selected = data.templates.find((t) => t.id === e.currentTarget.value);
                        const form = e.currentTarget.form;
                        if (selected && form) {
                          (form.elements.namedItem('title') as HTMLInputElement).value =
                            selected.title;
                          (form.elements.namedItem('body') as HTMLTextAreaElement).value =
                            selected.body;
                        }
                      }}
                    >
                      <option value="">{ui("اكتب رسالة جديدة")}</option>
                      {data.templates
                        .filter((t) => t.active)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    {ui("العنوان")}
                    <input dir="auto" name="title" className={field} minLength={3} required />
                  </label>
                  <label>
                    {ui("نص الرسالة")}
                    <textarea dir="auto" name="body" className={field} rows={3} minLength={10} required />
                  </label>
                  <label>
                    {ui("وجهة داخل التطبيق")}
                    <input name="href" className={field} placeholder="/parent/notifications" />
                  </label>
                  <button className="min-h-11 px-gutter-md rounded-xl bg-primary-navy text-light-on-primary font-label text-label-lg self-start">
                    {ui("حفظ مسودة")}
                  </button>
                </form>
                <div className={`${card} p-gutter-lg flex flex-col gap-gutter-md`}>
                  <h2 className="font-title text-title-lg text-primary-navy">{ui("آخر التعميمات")}</h2>
                  {data.announcements.map((a) => (
                    <div
                      key={a.id}
                      className="p-gutter-md rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-md text-primary-navy">
                          {a.title}
                        </span>
                        <span className="font-label text-label-sm">
                          {a.status === 'PUBLISHED' ? ui('تم الإرسال') : ui('مسودة')}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {a.status === 'PUBLISHED'
                          ? `${ui("المستلمون:")} ${a.recipientCount}`
                          : ui('لم ترسل بعد')}
                      </p>
                      {a.status === 'DRAFT' && (
                        <button
                          type="button"
                          className="underline text-primary-navy self-start"
                          onClick={() => {
                            void confirm(ui('إرسال إشعار داخل التطبيق إلى جميع المستلمين المؤهلين؟')).then((approved) => {
                              if (!approved) return;
                              void action(
                                () =>
                                  api(`/api/admin/batch-e/announcements/${a.id}/publish`, 'POST'),
                                ui('تم نشر الإعلان')
                              );
                            });
                          }}
                        >
                          {ui("إرسال الآن")}
                        </button>
                      )}
                    </div>
                  ))}
                  {!data.announcements.length && <p>{ui("لا توجد تعميمات")}</p>}
                </div>
              </section>
              <section className={`${card} p-gutter-md`}>
                <h2 className="font-title text-title-lg">
                  {ui("إشراف الأكاديمية على رسائل المعلمين والأسر")}
                </h2>
                {data.messages.map((m) => (
                  <div key={m.id} className="border-b py-2">
                    <span className="font-label text-label-sm">
                      {m.parent?.user?.name} ↔ {m.teacher?.user?.name} • {stamp(m.createdAt)}
                    </span>
                    <p className="font-body text-body-md">{m.body}</p>
                  </div>
                ))}
                {!data.messages.length && <p>{ui("لا توجد رسائل")}</p>}
              </section>
            </>
          )}
          {data && index === 2 && (
            <>
              <section className={`${card} overflow-x-auto`}>
                <table className="w-full text-start min-w-[600px]">
                  <thead className="bg-soft-canvas border-b">
                    <tr>
                      {[
                        ui('الحدث التلقائي'),
                        ui('القنوات المفعلة'),
                        ui('نسبة الوصول'),
                        ui('الحالة'),
                        ui('الإجراء'),
                      ].map((h) => (
                        <th
                          key={h}
                          className="p-gutter-md font-label text-label-sm text-primary-navy"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.templates.map((t) => (
                      <tr key={t.id}>
                        <td className="p-gutter-md font-title text-title-md">{t.title}</td>
                        <td className="p-gutter-md">{ui("داخل التطبيق")}</td>
                        <td className="p-gutter-md">{ui("غير متاحة")}</td>
                        <td className="p-gutter-md">{t.active ? ui('معد للاستخدام') : ui('مسودة')}</td>
                        <td className="p-gutter-md">
                          <button
                            type="button"
                            className="underline"
                            onClick={() => {
                              setEditing(t);
                              setShowTemplate(true);
                            }}
                          >
                            {ui("تعديل")}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!data.templates.length && <p className="p-gutter-md">{ui("لا توجد قوالب إدارية بعد")}</p>}
              </section>
              {showTemplate && (
                <form
                  id="template-form"
                  key={editing?.id || 'new'}
                  className={`${card} p-gutter-lg grid gap-gutter-md sm:grid-cols-2`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    const body = {
                      key: String(f.get('key')),
                      title: String(f.get('title')),
                      body: String(f.get('body')),
                      channel: 'IN_APP',
                      active: f.get('active') === 'on',
                    };
                    void action(
                      () =>
                        api(
                          `/api/admin/batch-e/templates${editing ? `/${editing.id}` : ''}`,
                          editing ? 'PUT' : 'POST',
                          body
                        ),
                      ui('تم حفظ القالب')
                    );
                  }}
                >
                  <h2 className="font-title text-title-lg sm:col-span-2">
                    {editing ? ui('تعديل قالب') : ui('قالب إشعار جديد')}
                  </h2>
                  <label>
                    {ui("مفتاح الحدث")}
                    <input name="key" className={field} defaultValue={editing?.key} required />
                  </label>
                  <label>
                    {ui("العنوان")}
                    <input dir="auto" name="title" className={field} defaultValue={editing?.title} required />
                  </label>
                  <label className="sm:col-span-2">
                    {ui("النص")}
                    <textarea dir="auto"
                      name="body"
                      className={field}
                      defaultValue={editing?.body}
                      minLength={10}
                      required
                    />
                  </label>
                  <label className="flex gap-2 items-center">
                    <input name="active" type="checkbox" defaultChecked={editing?.active} />
                    {ui("معد للاستخدام داخل التطبيق")}
                  </label>
                  <button className="min-h-11 px-gutter-md rounded-xl bg-primary-navy text-white">
                    {ui("حفظ القالب")}
                  </button>
                  <p className="sm:col-span-2 text-sm">
                    {ui("ربط القوالب بأحداث البريد وواتساب يحتاج إعداد المزود والقوالب المعتمدة. لا يرسل هذا النموذج رسائل خارجية.")}
                  </p>
                </form>
              )}
            </>
          )}
          {data && index === 3 && (
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
              {[
                [ui('التسجيلات النشطة'), data.metrics.activeEnrollments],
                [ui('الحصص المكتملة'), data.metrics.completedSessions],
                [ui('الدروس المكتملة ذاتيًا'), data.metrics.completedLearningStates],
                [ui('الألعاب المكتملة'), data.metrics.completedGameAttempts],
                [ui('الحصص المجدولة'), data.metrics.scheduledSessions],
                [ui('تقارير التقدم المنشورة'), data.metrics.publishedProgressReports],
                ...Object.entries(data.finance.net).map(([c,v])=>[(language==='ar'?'صافي المقبوضات':'Net receipts')+' '+c,v]),
              ].map(([label, value]) => (
                <div key={label} className={`p-gutter-md ${card}`}>
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    {label}
                  </span>
                  <p className="font-headline text-headline-md text-primary-navy tabular-nums mt-1">
                    {typeof value === 'number' ? number(value) : value}
                  </p>
                </div>
              ))}
            </section>
          )}
          {data && index === 4 && (
            <section className={`${card} overflow-x-auto`}>
              <table className="w-full text-start min-w-[650px]">
                <thead className="bg-soft-canvas border-b">
                  <tr>
                    {[ui('الوقت والتاريخ'), ui('الإجراء'), ui('العنصر المتأثر'), ui('المنفذ')].map((h) => (
                      <th
                        key={h}
                        className="p-gutter-md font-label text-label-sm text-primary-navy"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.auditRows.map((r) => (
                    <tr key={r.id}>
                      <td className="p-gutter-md font-label text-label-sm tabular-nums">
                        {stamp(r.createdAt)}
                      </td>
                      <td className="p-gutter-md font-title text-title-md">{code(r.action)}</td>
                      <td className="p-gutter-md font-body text-body-md">{r.targetId}</td>
                      <td className="p-gutter-md font-label text-label-sm">
                        {r.actor?.name || ui('النظام')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.auditRows.length && <p className="p-gutter-md">{ui("لا توجد سجلات تدقيق")}</p>}
            </section>
          )}
          {data && index === 5 && (
            <>
              <form
                id="academy-form"
                className={`${card} p-gutter-lg grid grid-cols-1 md:grid-cols-2 gap-gutter-md`}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  void action(
                    () =>
                      api('/api/admin/batch-e/settings', 'PUT', {
                        nameArabic: String(f.get('nameArabic')),
                        timeZone: String(f.get('timeZone')),
                        defaultLanguage: String(f.get('defaultLanguage')),
                        version: data.settings.version,
                      }),
                    ui('تم حفظ الإعدادات')
                  );
                }}
              >
                <label>
                  {ui("اسم المنصة (عربي)")}
                  <input
                    className={field}
                    name="nameArabic"
                    defaultValue={data.settings.nameArabic}
                    required
                  />
                </label>
                <label>
                  {ui("المنطقة الزمنية الافتراضية")}
                  <input
                    className={field}
                    name="timeZone"
                    defaultValue={data.settings.timeZone}
                    required
                  />
                </label>
                <label>
                  {ui("اللغة الافتراضية للواجهة")}
                  <select
                    className={field}
                    name="defaultLanguage"
                    defaultValue={data.settings.defaultLanguage}
                  >
                    <option value="ar">{ui("العربية (RTL)")}</option>
                    <option value="en">{ui("الإنجليزية (LTR)")}</option>
                  </select>
                </label>
                <div className="flex flex-col gap-gutter-xs">
                  <span>{ui("وضع الصيانة")}</span>
                  <div className="min-h-11 px-gutter-md rounded-xl bg-soft-canvas flex items-center justify-between">
                    <span>{ui("إيقاف الوصول المؤقت للصيانة")}</span>
                    <button type="button" className="min-h-10 px-gutter-md rounded-full bg-primary-navy text-white font-label text-label-sm"
                      onClick={() => {
                        const enabling = !data.settings.maintenanceEnabled;
                        void confirm(enabling ? ui('تفعيل الصيانة سيوقف وصول الطلاب والأسر والمعلمين مؤقتًا. هل تتابع؟') : ui('إيقاف وضع الصيانة وإعادة الوصول؟')).then((approved) => {
                          if (!approved) return;
                          void action(() => api('/api/admin/batch-e/maintenance', 'PUT', { enabled: enabling, version: data.settings.version }), enabling ? ui('تم تفعيل الصيانة') : ui('تم إيقاف الصيانة'));
                        });
                      }}>
                      {data.settings.maintenanceEnabled ? ui('مفعّل — إيقاف') : ui('معطل — تفعيل')}
                    </button>
                  </div>
                </div>
              </form>
              <button
                type="button"
                onClick={() => setShowPolicy(!showPolicy)}
                className="self-start text-primary-navy underline"
              >
                {ui("سياسة الأكاديمية المنشورة للأسر")}
              </button>
              {showPolicy && (
                <form
                  className={`${card} p-gutter-lg flex flex-col gap-gutter-md`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    void action(
                      () =>
                        api('/api/academy/policy', 'PUT', {
                          content: String(f.get('content')),
                          published: f.get('published') === 'on',
                          version: data.policy?.version ?? 0,
                        }),
                      ui('تم حفظ سياسات الأكاديمية')
                    );
                  }}
                >
                  <h2 className="font-title text-title-lg">{ui("سياسة الأكاديمية المنشورة للأسر")}</h2>
                  <textarea dir="auto"
                    name="content"
                    className={field}
                    rows={5}
                    minLength={10}
                    defaultValue={data.policy?.content || ''}
                    required
                  />
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      name="published"
                      defaultChecked={data.policy?.published}
                    />
                    {ui("منشورة")}
                  </label>
                  <button className="min-h-11 px-gutter-md rounded-xl bg-primary-navy text-white self-start">
                    {ui("حفظ السياسة")}
                  </button>
                </form>
              )}
            </>
          )}
        </main>
      </div>
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface dark:bg-dark-surface border-t border-light-outline-variant/40 px-gutter-sm h-20 grid grid-cols-5 items-center"
        aria-label={ui("تنقل الجوال للإدارة")}
      >
        {[
          ['overview', ui('الرئيسية'), 'dashboard'],
          ['users', ui('الحسابات'), 'group'],
          ['courses', ui('التعليم'), 'school'],
          ['finance', ui('المالية'), 'payments'],
          ['communication', ui('المزيد'), 'tune'],
        ].map(([p, t, i]) => (
          <Link
            key={p}
            href={url(p)}
            className={`flex flex-col items-center justify-center gap-1 min-h-12 ${p === 'communication' ? 'text-primary-navy' : 'text-light-on-surface-variant'}`}
          >
            {icon(i)}
            <span className="font-label text-label-sm">{t}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
