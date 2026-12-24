'use client';
import { PopupNotice } from '@/components/FeedbackProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { API_URL } from '@/lib/config';
import './admin.css';
type Person = {
  id: string;
  name: string;
  email: string;
  username: string | null;
  whatsappPhone: string | null;
};
type Teacher = { id: string; user: Person };
type Parent = Teacher & { _count: { children: number } };
type Student = Teacher & { age: number; parent: Teacher | null };
type Session = {
  id: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
};
type Course = {
  id: string;
  title: string;
  description: string;
  month: string | null;
  timeZone: string;
  price: number;
  currency: string;
  ageGroup: string;
  maxStudents: number;
  format: string;
  onlinePaymentEnabled: boolean;
  bankTransferEnabled: boolean;
  bankTransferInstructions: string;
  teacher: Teacher;
  classSessions: Session[];
  enrollments: { studentId: string; status: string; student: { user: Person } }[];
};
type Overview = { teachers: Teacher[]; parents: Parent[]; students: Student[]; courses: Course[] };
const empty: Overview = { teachers: [], parents: [], students: [], courses: [] };
async function api(path: string, method = 'GET', body?: unknown) {
  const res = await fetch(`${API_URL}/api/admin${path}`, {
    method,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token')}`,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.issues?.[0]?.message || json.error || 'تعذر حفظ التعديل');
  return json.data;
}
function values(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form));
}
function Field({
  label,
  name,
  type = 'text',
  required = true,
  value,
  min,
  max,
  disabled = false,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  value?: string | number;
  min?: number;
  max?: number;
  disabled?: boolean;
}) {
  return (
    <label className="field">
      {label}
      <input
        className="input"
        name={name}
        type={type}
        required={required}
        disabled={disabled}
        step={name === 'price' ? '0.01' : undefined}
        defaultValue={value}
        min={min}
        max={max}
        minLength={type === 'password' ? 10 : undefined}
        autoComplete={type === 'password' ? 'new-password' : undefined}
      />
    </label>
  );
}
function CourseFields({ item, teachers }: { item?: Course; teachers: Teacher[] }) {
  const [ageMin = 5, ageMax = 7] = item?.ageGroup.split(/[–-]/).map(Number) ?? [];
  const [bankEnabled, setBankEnabled] = useState(item?.bankTransferEnabled ?? false);
  return (
    <>
      <Field label="اسم الدورة" name="title" value={item?.title} />
      <label className="field">
        وصف الدورة
        <textarea
          className="input"
          name="description"
          required
          minLength={10}
          defaultValue={item?.description}
          rows={3}
        />
      </label>
      <div className="admin-fields">
        <label className="field">
          المعلم المسؤول
          <select
            aria-label="المعلم المسؤول"
            className="input"
            name="teacherId"
            required
            defaultValue={item?.teacher.id ?? ''}
          >
            <option value="" disabled>
              اختر المعلم
            </option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.user.name}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="شهر الدورة"
          name="month"
          type="month"
          disabled={!!item && !item.month && item.classSessions.length > 0}
          value={item?.month ?? new Date().toISOString().slice(0, 7)}
        />
        <Field
          label="العمر من (سنوات)"
          name="ageMin"
          type="number"
          value={ageMin}
          min={5}
          max={15}
        />
        <Field
          label="العمر إلى (سنوات)"
          name="ageMax"
          type="number"
          value={ageMax}
          min={5}
          max={15}
        />
        <Field
          label="السعر الشهري بالدولار"
          name="price"
          type="number"
          value={item?.price ?? 0}
          min={0}
          max={100000}
        />
        <Field
          label="عدد المقاعد"
          name="maxStudents"
          type="number"
          value={item?.maxStudents ?? 10}
          min={1}
          max={100}
        />
        <label className="field">صيغة الدورة<select name="format" className="input" defaultValue={item?.format ?? 'UNSPECIFIED'}><option value="UNSPECIFIED">تحددها الإدارة لاحقاً</option><option value="GROUP">مجموعة صغيرة</option><option value="INDIVIDUAL">حصة فردية</option></select></label>
        <label className="field"><input type="checkbox" name="onlinePaymentEnabled" defaultChecked={item?.onlinePaymentEnabled ?? false} /> تفعيل دفع Stripe لهذه الدورة</label>
        <label className="field"><input type="checkbox" name="bankTransferEnabled" checked={bankEnabled} onChange={e=>setBankEnabled(e.target.checked)} /> تفعيل التحويل البنكي لهذه الدورة</label>
        <label className="field">تعليمات التحويل البنكي<textarea name="bankTransferInstructions" className="input" rows={3} maxLength={3000} required={bankEnabled} defaultValue={item?.bankTransferInstructions ?? ''} /></label>
        <label className="field">
          المنطقة الزمنية للدورة
          <select
            aria-label="المنطقة الزمنية للدورة"
            className="input"
            name="timeZone"
            defaultValue={item?.timeZone ?? 'Europe/Istanbul'}
          >
            {[
              'Europe/Istanbul',
              'Asia/Riyadh',
              'Asia/Dubai',
              'America/New_York',
              'America/Chicago',
              'America/Denver',
              'America/Los_Angeles',
              'Europe/London',
              'UTC',
            ].map((tz) => (
              <option key={tz}>{tz}</option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}
export default function AdminPage() {
  const [data, setData] = useState<Overview>(empty);
  const [tab, setTab] = useState('overview');
  const [selected, setSelected] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const mutation = useRef(false);
  const load = useCallback(async () => {
    setData(await api('/overview'));
  }, []);
  useEffect(() => {
    const syncLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const section = params.get('section');
      setTab(
        ['courses', 'parents', 'students', 'teachers'].includes(section || '')
          ? section!
          : 'overview'
      );
      setSelected(params.get('course') || '');
      setSearch('');
    };
    syncLocation();
    window.addEventListener('popstate', syncLocation);
    return () => window.removeEventListener('popstate', syncLocation);
  }, []);
  function openSection(section: string, courseId?: string) {
    const params = new URLSearchParams();
    if (section !== 'overview') params.set('section', section);
    if (courseId) params.set('course', courseId);
    const next = `/admin/legacy${params.size ? `?${params}` : ''}`;
    window.history.pushState(null, '', next);
    window.dispatchEvent(new Event('midad-admin-location'));
    setTab(section);
    setSelected(courseId || '');
    setSearch('');
  }
  useEffect(() => {
    let active = true;
    api('/overview')
      .then((d) => {
        if (active) setData(d);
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
  }, []);
  async function save(path: string, method: string, body?: unknown, form?: HTMLFormElement) {
    if (mutation.current) return;
    mutation.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await api(path, method, body);
      form?.reset();
      setMessage('تم حفظ التعديل.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر الاتصال');
    } finally {
      mutation.current = false;
      setBusy(false);
    }
  }
  function courseBody(form: HTMLFormElement) {
    const v = values(form);
    const { ageMin, ageMax, ...fields } = v;
    return {
      ...fields,
      ageGroup: `${ageMin}–${ageMax}`,
      price: Number(v.price),
      maxStudents: Number(v.maxStudents),
      onlinePaymentEnabled: new FormData(form).has('onlinePaymentEnabled'),
      bankTransferEnabled: new FormData(form).has('bankTransferEnabled'),
    };
  }
  const course = data.courses.find((c) => c.id === selected);
  const liveSessions = data.courses.reduce(
    (total, item) =>
      total + item.classSessions.filter((session) => session.status === 'LIVE').length,
    0
  );
  const sections = [
    {
      id: 'courses',
      label: 'الدورات والمواعيد',
      count: data.courses.length,
      icon: 'book' as const,
      description: 'إعداد الدورات، التسجيلات، ومواعيد الحصص.',
    },
    {
      id: 'students',
      label: 'الطلاب',
      count: data.students.length,
      icon: 'graduate' as const,
      description: 'حسابات الطلاب وربط كل طفل بولي أمره.',
    },
    {
      id: 'parents',
      label: 'أولياء الأمور',
      count: data.parents.length,
      icon: 'family' as const,
      description: 'دليل الأسر وحسابات أولياء الأمور.',
    },
    {
      id: 'teachers',
      label: 'المعلمون',
      count: data.teachers.length,
      icon: 'graduate' as const,
      description: 'أنشئ حسابات المعلمين وراجع من يمكن تعيينه للدورات.',
    },
  ];
  const activeSection = sections.find((section) => section.id === tab);
  const matches = (value: string) =>
    value.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());

  return (
    <main className="admin-page" dir="rtl">
      <header className="admin-heading">
        <div>
          <span className="eyebrow">MIDAD ACADEMY</span>
          <h1>{activeSection?.label || 'إدارة الأكاديمية'}</h1>
          <p>{activeSection?.description || 'ملخص العمل اليومي وخطوات المتابعة.'}</p>
        </div>
        <button
          className="btn btn-outline"
          disabled={busy || loading}
          onClick={async () => {
            setError('');
            setLoading(true);
            try {
              await load();
            } catch {
              setError('تعذر تحديث البيانات');
            } finally {
              setLoading(false);
            }
          }}
        >
          <Icon name="refresh" /> تحديث
        </button>
      </header>
      <Link className="btn btn-outline" href="/placement/manage">أسئلة تحديد المستوى ومواعيد التقييم</Link>
      {!loading && !error && tab === 'overview' && (
        <section className="admin-overview" aria-label="أرقام الأكاديمية">
          {[
            {
              label: 'الدورات',
              count: data.courses.length,
              icon: 'book' as const,
              destination: 'courses',
            },
            {
              label: 'حصص مباشرة',
              count: liveSessions,
              icon: 'video' as const,
              destination: 'courses',
            },
            {
              label: 'أولياء الأمور',
              count: data.parents.length,
              icon: 'family' as const,
              destination: 'parents',
            },
            {
              label: 'الطلاب',
              count: data.students.length,
              icon: 'graduate' as const,
              destination: 'students',
            },
            {
              label: 'المعلمون',
              count: data.teachers.length,
              icon: 'edit' as const,
              destination: 'teachers',
            },
          ].map((metric) => (
            <button
              type="button"
              className="admin-metric"
              key={metric.label}
              onClick={() => openSection(metric.destination)}
            >
              <Icon name={metric.icon} />
              <strong>{metric.count}</strong>
              <span>{metric.label}</span>
            </button>
          ))}
        </section>
      )}
      {!loading && !error && tab === 'overview' && (
        <section className="card pad admin-next" aria-label="الخطوة التالية للإدارة">
          <div>
            <span className="eyebrow">الخطوة التالية</span>
            <h2>
              {!data.teachers.length
                ? 'أضف المعلم الأول'
                : !data.courses.length
                  ? 'جهّز أول دورة'
                  : 'تابع طلبات الأسر'}
            </h2>
            <p>
              {!data.teachers.length
                ? 'أنشئ حساب المعلم، ثم عيّنه على دورة.'
                : !data.courses.length
                  ? 'أنشئ الدورة وحدد المعلم والمواعيد ليظهر التسجيل للأسر.'
                  : 'راجع طلبات التسجيل، ثم ارجع هنا لإدارة الدورات والحصص.'}
            </p>
          </div>
          {!data.teachers.length ? (
            <button className="btn btn-gold" onClick={() => openSection('teachers')}>
              إضافة معلم
            </button>
          ) : !data.courses.length ? (
            <button className="btn btn-gold" onClick={() => openSection('courses')}>
              إنشاء دورة
            </button>
          ) : (
            <Link className="btn btn-gold" href="/academy">
              طلبات التسجيل
            </Link>
          )}
        </section>
      )}
      {tab === 'overview' && (
        <nav className="admin-quick-links" aria-label="أقسام الإدارة">
          {sections.map((section) => (
            <button key={section.id} type="button" onClick={() => openSection(section.id)}>
              <Icon name={section.icon} />
              <span>{section.label}</span>
              <small>{section.count}</small>
            </button>
          ))}
        </nav>
      )}
      {activeSection && (
        <div className="admin-section-tools">
          <button type="button" className="admin-back" onClick={() => openSection('overview')}>
            العودة للملخص
          </button>
          <label className="field">
            بحث في {activeSection.label}
            <input
              className="input"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={
                tab === 'courses' ? 'اسم الدورة أو المعلم' : 'الاسم أو البريد الإلكتروني'
              }
            />
          </label>
        </div>
      )}
      {error && (
        <PopupNotice className="auth-error" role="alert">
          {error}
        </PopupNotice>
      )}
      {message && (
        <p className="admin-success" role="status">
          {message}
        </p>
      )}
      {loading && <p role="status">جارٍ تحميل بيانات الأكاديمية…</p>}
      {!loading && (
        <fieldset disabled={busy} className="admin-body">
          {tab === 'teachers' && (
            <div className="admin-columns">
              <section className="card pad">
                <span className="eyebrow">حساب جديد</span>
                <h2>إضافة معلم</h2>
                <details className="admin-create-panel" open={!data.teachers.length}>
                  <summary>
                    إضافة معلم جديد <Icon name="plus" />
                  </summary>
                  <p>سلّم المعلم بيانات دخوله بعد إنشاء الحساب.</p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      void save('/teachers', 'POST', values(form), form);
                    }}
                  >
                    <Field label="اسم المعلم" name="name" />
                    <Field label="البريد الإلكتروني" name="email" type="email" />
                    <Field
                      label="كلمة المرور (10 أحرف على الأقل)"
                      name="password"
                      type="password"
                    />
                    <button className="btn btn-gold">إنشاء حساب المعلم</button>
                  </form>
                </details>
              </section>
              <section className="card pad">
                <span className="eyebrow">دليل المعلمين</span>
                <h2>المعلمون ({data.teachers.length})</h2>
                {data.teachers
                  .filter((t) => matches(`${t.user.name} ${t.user.email}`))
                  .map((t) => (
                    <div className="admin-row" key={t.id}>
                      <b>{t.user.name}</b>
                      <span dir="ltr">{t.user.email}</span>
                      <small>
                        {data.courses.filter((c) => c.teacher.id === t.id).length} دورات
                      </small>
                    </div>
                  ))}
                {!data.teachers.length ? (
                  <p>أضف أول معلم لتعيينه على دورة.</p>
                ) : (
                  !data.teachers.some((t) => matches(`${t.user.name} ${t.user.email}`)) && (
                    <p>لا يوجد معلم يطابق البحث.</p>
                  )
                )}
              </section>
            </div>
          )}
          {(tab === 'parents' || tab === 'students') && (
            <>
              {tab === 'students' && (
                <div className="admin-student-layout">
                  <section className="card pad">
                    <span className="eyebrow">حساب الطالب</span>
                    <h2>إضافة ابن لولي الأمر</h2>
                    <details className="admin-create-panel" open={!data.students.length}>
                      <summary>
                        إنشاء حساب طالب <Icon name="plus" />
                      </summary>
                      <p>ولي الأمر يسجّل بنفسه؛ هنا ننشئ حساب الطفل ونربطه بأسرته.</p>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const form = e.currentTarget;
                          const v = values(form);
                          void save('/students', 'POST', { ...v, age: Number(v.age) }, form);
                        }}
                      >
                        <label className="field">
                          ولي الأمر
                          <select
                            aria-label="ولي الأمر"
                            name="parentId"
                            className="input"
                            required
                            defaultValue=""
                          >
                            <option value="" disabled>
                              اختر ولي الأمر
                            </option>
                            {data.parents.map((p) => (
                              <option value={p.id} key={p.id}>
                                {p.user.name} — {p.user.email}
                              </option>
                            ))}
                          </select>
                        </label>
                        <Field label="اسم الطالب" name="name" />
                        <Field label="اسم المستخدم (حروف إنجليزية وأرقام)" name="username" />
                        <Field
                          label="كلمة المرور (10 أحرف على الأقل)"
                          name="password"
                          type="password"
                        />
                        <Field label="العمر" name="age" type="number" min={5} max={15} />
                        <button className="btn btn-gold" disabled={!data.parents.length}>
                          إنشاء حساب الطالب
                        </button>
                      </form>
                      {!data.parents.length && (
                        <p>لا يوجد أولياء أمور بعد. يبدأ ولي الأمر من صفحة التسجيل.</p>
                      )}
                    </details>
                  </section>
                  <section className="card pad admin-student-list">
                    <span className="eyebrow">حسابات الطلاب</span>
                    <h2>الطلاب وربط الأسرة ({data.students.length})</h2>
                    {data.students
                      .filter((s) =>
                        matches(
                          `${s.user.name} ${s.user.username || ''} ${s.parent?.user.name || ''}`
                        )
                      )
                      .map((s) => (
                        <div className="admin-student" key={s.id}>
                          <div>
                            <b>{s.user.name}</b>
                            <span dir="ltr">{s.user.username || s.user.email}</span>
                            <small>
                              {s.age} سنوات · {s.parent?.user.name || 'غير مرتبط بولي أمر'}
                            </small>
                          </div>
                          <details className="admin-student-link">
                            <summary>تعديل ربط ولي الأمر</summary>
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                void save(
                                  `/students/${s.id}/parent`,
                                  'PATCH',
                                  values(e.currentTarget)
                                );
                              }}
                            >
                              <label className="field">
                                ولي أمر {s.user.name}
                                <select
                                  aria-label="ولي الأمر"
                                  className="input"
                                  name="parentId"
                                  defaultValue={s.parent?.id ?? ''}
                                  required
                                >
                                  <option value="" disabled>
                                    اختر ولي الأمر
                                  </option>
                                  {data.parents.map((p) => (
                                    <option key={p.id} value={p.id}>
                                      {p.user.name} — {p.user.email}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              <button className="btn btn-outline btn-sm">حفظ الربط</button>
                            </form>
                          </details>
                        </div>
                      ))}
                    {!data.students.length ? (
                      <p>لم تُضف حسابات الطلاب بعد.</p>
                    ) : (
                      !data.students.some((s) =>
                        matches(
                          `${s.user.name} ${s.user.username || ''} ${s.parent?.user.name || ''}`
                        )
                      ) && <p>لا يوجد طالب يطابق البحث.</p>
                    )}
                  </section>
                </div>
              )}
              {tab === 'parents' && (
                <section className="card pad">
                  <h2>أولياء الأمور ({data.parents.length})</h2>
                  <p>
                    ينشئ ولي الأمر حسابه من صفحة التسجيل. أنشئ حساب الطفل من قسم الطلاب بعد ذلك.
                  </p>
                  {data.parents
                    .filter((p) =>
                      matches(`${p.user.name} ${p.user.email} ${p.user.whatsappPhone || ''}`)
                    )
                    .map((p) => (
                      <div className="admin-row" key={p.id}>
                        <b>{p.user.name}</b>
                        <span dir="ltr">{p.user.email}</span>
                        <span dir="ltr">{p.user.whatsappPhone || 'رقم واتساب غير مضاف'}</span>
                        <small>{p._count.children} أبناء</small>
                      </div>
                    ))}
                  {!data.parents.some((p) =>
                    matches(`${p.user.name} ${p.user.email} ${p.user.whatsappPhone || ''}`)
                  ) && <p>لا توجد أسرة تطابق البحث.</p>}
                </section>
              )}
            </>
          )}
          {tab === 'courses' && (
            <div className="admin-course-workspace">
              <div className="admin-columns admin-courses-columns">
                <section className="card pad">
                  <span className="eyebrow">إنشاء جديد</span>
                  <h2>إنشاء دورة شهرية</h2>
                  <details className="admin-create-panel" open={!data.courses.length}>
                    <summary>
                      إنشاء دورة جديدة <Icon name="plus" />
                    </summary>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        void save('/courses', 'POST', courseBody(form), form);
                      }}
                    >
                      <CourseFields teachers={data.teachers} />
                      <button className="btn btn-gold" disabled={!data.teachers.length}>
                        إنشاء الدورة
                      </button>
                    </form>
                    {!data.teachers.length && <p>أضف المعلم من قسم المعلمين أولًا.</p>}
                  </details>
                </section>
                <section className="card pad">
                  <span className="eyebrow">اختر دورة لإدارتها</span>
                  <h2>الدورات ({data.courses.length})</h2>
                  <div className="admin-course-list">
                    {data.courses
                      .filter((c) => matches(`${c.title} ${c.teacher.user.name}`))
                      .map((c) => (
                        <button
                          key={c.id}
                          aria-pressed={selected === c.id}
                          className={selected === c.id ? 'selected' : ''}
                          onClick={() => openSection('courses', c.id)}
                        >
                          <b>{c.title}</b>
                          <span>
                            {c.month || 'دورة سابقة'} · {c.teacher.user.name}
                          </span>
                          <small>
                            {c.enrollments.filter((e) => e.status === 'ACTIVE').length} /{' '}
                            {c.maxStudents} طالب · ${c.price} / شهر
                          </small>
                        </button>
                      ))}
                  </div>
                  {!data.courses.length ? (
                    <p>ابدأ بإنشاء أول دورة شهرية.</p>
                  ) : (
                    !data.courses.some((c) => matches(`${c.title} ${c.teacher.user.name}`)) && (
                      <p>لا توجد دورة تطابق البحث.</p>
                    )
                  )}
                </section>
              </div>
              {course && (
                <section className="card pad admin-detail" key={course.id}>
                  <div className="admin-heading">
                    <div>
                      <span className="eyebrow">الدورة المختارة</span>
                      <h2>{course.title}</h2>
                    </div>
                    <Link className="btn btn-outline" href={`/courses/${course.id}/content`}>
                      <Icon name="book" /> إدارة المنهج والمواد
                    </Link>
                  </div>
                  <details>
                    <summary>تعديل بيانات الدورة وتعيين المعلم</summary>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void save(`/courses/${course.id}`, 'PATCH', courseBody(e.currentTarget));
                      }}
                    >
                      <CourseFields key={course.id} item={course} teachers={data.teachers} />
                      <button className="btn btn-gold">حفظ بيانات الدورة</button>
                    </form>
                  </details>
                  <div className="admin-columns">
                    <details
                      className="admin-work-panel"
                      open={!course.enrollments.some((en) => en.status === 'ACTIVE')}
                    >
                      <summary>
                        الطلاب المسجلون (
                        {course.enrollments.filter((en) => en.status === 'ACTIVE').length}) · إضافة
                        طالب
                      </summary>
                      {course.enrollments
                        .filter((e) => e.status === 'ACTIVE')
                        .map((en) => (
                          <div className="admin-row" key={en.studentId}>
                            <b>{en.student.user.name}</b>
                            <button
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `إلغاء تسجيل ${en.student.user.name} في هذه الدورة؟`
                                  )
                                )
                                  void save(
                                    `/courses/${course.id}/enrollments/${en.studentId}`,
                                    'DELETE'
                                  );
                              }}
                            >
                              إلغاء التسجيل
                            </button>
                          </div>
                        ))}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void save(
                            `/courses/${course.id}/enrollments`,
                            'POST',
                            values(e.currentTarget)
                          );
                        }}
                      >
                        <label className="field">
                          تسجيل طالب في الدورة
                          <select
                            aria-label="تسجيل طالب في الدورة"
                            className="input"
                            name="studentId"
                            required
                            defaultValue=""
                          >
                            <option value="" disabled>
                              اختر الطالب المرتبط بأسرته
                            </option>
                            {data.students
                              .filter(
                                (s) =>
                                  s.parent &&
                                  !course.enrollments.some(
                                    (en) => en.studentId === s.id && en.status === 'ACTIVE'
                                  )
                              )
                              .map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.user.name} — {s.parent?.user.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <button className="btn btn-gold">تسجيل الطالب</button>
                      </form>
                    </details>
                    <details className="admin-work-panel" open={!course.classSessions.length}>
                      <summary>إضافة موعد حصة</summary>
                      <p>
                        أدخل الموعد بتوقيت جهازك ({Intl.DateTimeFormat().resolvedOptions().timeZone}
                        ). تُراجع حدود الشهر بتوقيت الدورة: {course.timeZone}.
                      </p>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const form = e.currentTarget;
                          const v = values(form);
                          void save(
                            `/courses/${course.id}/sessions`,
                            'POST',
                            {
                              ...v,
                              scheduledAt: new Date(String(v.scheduledAt)).toISOString(),
                              durationMinutes: Number(v.durationMinutes),
                            },
                            form
                          );
                        }}
                      >
                        <Field label="عنوان الحصة" name="title" />
                        <Field
                          label="التاريخ والوقت بتوقيت جهازك"
                          name="scheduledAt"
                          type="datetime-local"
                        />
                        <Field
                          label="المدة بالدقائق"
                          name="durationMinutes"
                          type="number"
                          value={50}
                          min={5}
                          max={240}
                        />
                        <button className="btn btn-gold">إضافة الموعد</button>
                      </form>
                    </details>
                  </div>
                  <h3>مواعيد الدورة</h3>
                  {course.classSessions.map((s) => (
                    <div className="admin-session" key={s.id}>
                      <div>
                        <b>{s.title}</b>
                        <span>
                          {new Date(s.scheduledAt).toLocaleString('ar', {
                            timeZone: course.timeZone,
                          })}{' '}
                          · {course.timeZone} · {s.durationMinutes} دقيقة
                        </span>
                      </div>
                      <span className="admin-session-status">
                        {(
                          {
                            SCHEDULED: 'مجدولة',
                            LIVE: 'مباشرة',
                            COMPLETED: 'منتهية',
                            CANCELLED: 'ملغاة',
                          } as Record<string, string>
                        )[s.status] || s.status}
                      </span>
                      <div className="admin-session-actions">
                        <Link
                          className="btn btn-gold btn-sm"
                          href={`/admin/sessions/${s.id}/details`}
                        >
                          تفاصيل الحصة والحضور
                        </Link>
                        <Link
                          className="btn btn-outline btn-sm"
                          href={`/admin/sessions/${s.id}/materials`}
                        >
                          مواد الحصة
                        </Link>
                        <Link
                          className="btn btn-outline btn-sm"
                          href={`/admin/sessions/${s.id}/homework`}
                        >
                          واجب الحصة
                        </Link>
                        {s.status === 'LIVE' && (
                          <Link className="btn btn-gold btn-sm" href={`/classroom/${course.id}`}>
                            مراقبة الحصة
                          </Link>
                        )}
                        {s.status === 'SCHEDULED' && (
                          <button
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              if (window.confirm('إلغاء هذا الموعد؟'))
                                void save(`/sessions/${s.id}/cancel`, 'PATCH');
                            }}
                          >
                            إلغاء الموعد
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {!course.classSessions.length && <p>لا توجد مواعيد لهذه الدورة بعد.</p>}
                </section>
              )}
            </div>
          )}
        </fieldset>
      )}
      {busy && <p role="status">جارٍ حفظ التعديل…</p>}
    </main>
  );
}
