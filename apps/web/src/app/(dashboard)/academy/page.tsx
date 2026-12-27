'use client';
import {Discount,Breakdown} from '@/components/Discount';
import { enrollmentError } from '@/lib/enrollment-errors';
import { formatNumber } from '@/components/shared/locale';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { PopupNotice, showPopup } from '@/components/FeedbackProvider';
import { academyContactUrl, courseMonth } from '@/lib/academy-contact';
import {
  academyApi as api,
  statusLabels,
  englishStatusLabels,
  localTime as displayTime,
  courseEnd as displayEnd,
  type Child,
  type Course,
  type ScheduleItem,
  type Application,
  type ServiceRequest,
  type Notice,
  type Policy,
  type Skills,
} from '@/lib/academy-workflow';
import '@/components/academy-workflow.css';
type Ops = {
  pending: number;
  requests: number;
  sessions: {
    id: string;
    title: string;
    courseTitle: string;
    missingReports: number;
    pendingHomework: number;
    absent: number;
  }[];
};
type Audit = {
  id: string;
  createdAt: string;
  action: string;
  targetId: string;
  details: unknown;
  actor: { name: string } | null;
};
function useAcademyLanguage() {
  const { english: en, language, dir } = useLanguage();
  return {
    en,
    dir,
    language,
    labels: en ? englishStatusLabels : statusLabels,
    localTime: (value: string) => displayTime(value, language),
    courseEnd: (month: string | null) => displayEnd(month, language),
  };
}
export default function AcademyPage() {
  const { en, dir, language, labels, localTime, courseEnd } = useAcademyLanguage();
  const { user } = useAuth();
  const role = user?.role;
  const admin = role === 'ADMIN',
    parent = role === 'PARENT',
    staff = admin || role === 'TEACHER';
  const [tab, setTab] = useState('home');
  const [children, setChildren] = useState<Child[]>([]),
    [courses, setCourses] = useState<Course[]>([]),
    [catalog, setCatalog] = useState<Course[]>([]);
  const [applications, setApplications] = useState<Application[]>([]),
    [requests, setRequests] = useState<ServiceRequest[]>([]),
    [schedule, setSchedule] = useState<ScheduleItem[]>([]),
    [notices, setNotices] = useState<Notice[]>([]);
  const [policy, setPolicy] = useState<Policy | null>(null),
    [ops, setOps] = useState<Ops | null>(null),
    [audit, setAudit] = useState<Audit[]>([]);
  const [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0);
  const [selectedCourse, setSelectedCourse] = useState(''),
    [skillData, setSkillData] = useState<Skills | null>(null);
  const [discountKind,setDiscountKind]=useState('NEW');
  const [coupon,setCoupon]=useState({key:'',code:''});
  const [enrollmentChild, setEnrollmentChild] = useState('new');
  const intentLoaded = useRef(false);
  const loadedFor = useRef<string | null>(null);
  const selectTab = useCallback(
    (next: string) => {
      setTab(next);
      if (admin) {
        const url = next === 'home' ? '/academy' : `/academy?view=${next}`;
        window.history.pushState(null, '', url);
        window.dispatchEvent(new Event('midad-admin-location'));
      }
    },
    [admin]
  );
  useEffect(() => {
    if (!admin) return;
    const syncLocation = () => {
      const view = new URLSearchParams(window.location.search).get('view');
      setTab(
        ['applications', 'requests', 'schedule', 'skills', 'policy', 'audit', 'notices'].includes(
          view || ''
        )
          ? view!
          : 'home'
      );
    };
    syncLocation();
    window.addEventListener('popstate', syncLocation);
    return () => window.removeEventListener('popstate', syncLocation);
  }, [admin]);
  useEffect(() => {
    const openNotices = () => selectTab('notices');
    window.addEventListener('midad-open-notices', openNotices);
    return () => window.removeEventListener('midad-open-notices', openNotices);
  }, [selectTab]);
  useEffect(() => {
    if (!user) return;
    // Apply the incoming course intent once, before loading; late responses must
    // not replace a tab the parent has already selected or is editing.
    if (!intentLoaded.current) {
      intentLoaded.current = true;
      const pending = new URLSearchParams(location.search).get('course');
      if (pending && parent) {
        setSelectedCourse(pending);
        const requestedChild = new URLSearchParams(location.search).get('child');
        if (requestedChild) setEnrollmentChild(requestedChild);
        setTab('apply');
      } else if (parent && new URLSearchParams(location.search).get('start') === '1') {
        setTab('apply');
      } else if (parent && new URLSearchParams(location.search).get('view') === 'applications') {
        setTab('applications');
      } else if (new URLSearchParams(location.search).get('view') === 'notices') {
        setTab('notices');
      }
    }
    let active = true;
    if (loadedFor.current !== user.id) setLoading(true);
    setError('');
    Promise.allSettled([
      api<Course[]>('/academy/courses'),
      api<ScheduleItem[]>('/academy/schedule'),
      api<Notice[]>('/academy/notices'),
      api<Policy | null>('/academy/policy'),
      ...(parent || admin
        ? [api<Application[]>('/academy/applications'), api<ServiceRequest[]>('/academy/requests')]
        : []),
      ...(parent ? [api<Child[]>('/academy/children'), api<Course[]>('/courses/catalog')] : []),
      ...(admin ? [api<Ops>('/academy/operations'), api<Audit[]>('/academy/audit')] : []),
    ])
      .then((results) => {
        if (!active) return;
        const values = results.map((result) =>
          result.status === 'fulfilled' ? result.value : undefined
        );
        if (values[0] !== undefined) setCourses(values[0] as Course[]);
        if (values[1] !== undefined) setSchedule(values[1] as ScheduleItem[]);
        if (values[2] !== undefined) setNotices(values[2] as Notice[]);
        if (values[3] !== undefined) setPolicy(values[3] as Policy | null);
        if (parent || admin) {
          if (values[4] !== undefined) setApplications(values[4] as Application[]);
          if (values[5] !== undefined) setRequests(values[5] as ServiceRequest[]);
        }
        if (parent) {
          if (values[6] !== undefined) setChildren(values[6] as Child[]);
          if (values[7] !== undefined) setCatalog(values[7] as Course[]);
        }
        if (admin) {
          if (values[6] !== undefined) setOps(values[6] as Ops);
          if (values[7] !== undefined) setAudit(values[7] as Audit[]);
        }
        if (results.some((result) => result.status === 'rejected'))
          setError(
            en
              ? 'Some information could not be updated. Check your connection and select Refresh.'
              : 'تعذر تحديث بعض البيانات. تحقق من الاتصال ثم اضغط تحديث البيانات.'
          );
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) {
          loadedFor.current = user.id;
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [user, parent, admin, revision, en]);
  async function action(
    work: () => Promise<unknown>,
    success = en ? 'Changes saved' : 'تم حفظ التحديث بنجاح'
  ) {
    setBusy(true);
    setError('');
    try {
      await work();
      setRevision((x) => x + 1);
      window.dispatchEvent(new Event('midad-notices-changed'));
      showPopup(success);
    } catch (e) {
      setError(e instanceof Error ? e.message : en ? 'Could not save' : 'تعذر الحفظ');
    } finally {
      setBusy(false);
    }
  }
  async function openSkills(id: string) {
    setSelectedCourse(id);
    setSkillData(null);
    selectTab('skills');
    setError('');
    try {
      setSkillData(await api<Skills>(`/academy/courses/${id}/skills`));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : en ? 'Could not load skills' : 'تعذر تحميل المهارات'
      );
    }
  }
  const tabs = [
    { id: 'home', title: en ? 'Next step' : 'الخطوة التالية' },
    ...(parent
      ? [
          { id: 'children', title: en ? 'Children and sign-in' : 'أبنائي ودخولهم' },
          { id: 'apply', title: en ? 'Enrollment and renewal' : 'تسجيل وتجديد' },
        ]
      : []),
    ...(parent || admin
      ? [
          {
            id: 'applications',
            title: admin
              ? en
                ? 'Enrollment and payment requests'
                : 'طلبات التسجيل والدفع'
              : en
                ? 'My enrollments and payments'
                : 'تسجيلاتي والدفع',
          },
          {
            id: 'requests',
            title: en ? 'Absence, makeup lessons and help' : 'الغياب والتعويض والمساعدة',
          },
        ]
      : []),
    { id: 'schedule', title: en ? 'Classes' : 'الحصص' },
    { id: 'skills', title: en ? 'Learning skills' : 'مهارات التعلّم' },
    { id: 'policy', title: en ? 'Academy policies' : 'سياسات الأكاديمية' },
    ...(admin ? [{ id: 'audit', title: en ? 'Change log' : 'سجل التعديلات' }] : []),
  ];
  const nextApplication = parent
    ? (applications.find(
        (a) => a.status === 'PENDING' || a.status === 'WAITLIST' || a.status === 'PAYMENT_READY'
      ) ?? applications[0])
    : undefined;
  return (
    <main className={`academy-flow wrap${admin ? ' academy-flow--admin' : ''}`} dir={dir}>
      <header className="flow-head">
        <div>
          <span className="eyebrow">{en ? 'Midad Academy' : 'مداد أكاديمي'}</span>
          <h1>
            {admin
              ? en
                ? 'Academy operations'
                : 'متابعة تشغيل الأكاديمية'
              : parent
                ? en
                  ? 'Your family’s journey with Midad'
                  : 'رحلة أسرتك مع مداد'
                : en
                  ? 'Your classes and next step'
                  : 'حصصك وخطوتك القادمة'}
          </h1>
          <p>
            {admin
              ? en
                ? 'Requests, classes, assessments and policies.'
                : 'الطلبات والحصص والتقييم والسياسات.'
              : en
                ? 'Manage enrollment, schedules and learning in one place.'
                : 'التسجيل، المواعيد، التعلم والمتابعة في مكان واحد.'}
          </p>
        </div>
        <button
          className="btn btn-outline"
          disabled={loading || busy}
          onClick={() => setRevision((x) => x + 1)}
        >
          {en ? 'Refresh' : 'تحديث البيانات'}
        </button>
      </header>
      {admin && (
        <label className="flow-admin-picker">
          {en ? 'Section' : 'قسم المتابعة'}
          <select className="input" value={tab} onChange={(event) => selectTab(event.target.value)}>
            {tabs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <nav className="flow-tabs" aria-label={en ? 'Academy sections' : 'أقسام المتابعة'}>
        {tabs.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'active' : ''}
            aria-pressed={tab === t.id}
            onClick={() => selectTab(t.id)}
          >
            {t.title}
          </button>
        ))}
      </nav>
      {admin && (
        <div className="flow-admin-context" aria-live="polite">
          <h2>{tabs.find((item) => item.id === tab)?.title}</h2>
          <p>
            {
              (
                {
                  home: en
                    ? 'Tasks that need your attention.'
                    : 'أهم الأعمال التي تحتاج متابعة الآن.',
                  applications: en
                    ? 'Review enrollment and payment requests and respond on each card.'
                    : 'راجع طلبات التسجيل والدفع واتخذ القرار من بطاقة كل طلب.',
                  requests: en
                    ? 'Review absence, makeup and support requests and reply to families.'
                    : 'تابع طلبات الغياب والتعويض والمساعدة وردّ على الأسرة.',
                  schedule: en
                    ? 'Check course schedules and classes.'
                    : 'راجع المواعيد والحصص المرتبطة بالدورات.',
                  skills: en
                    ? 'Choose a course to review student skills.'
                    : 'اختر دورة لمراجعة تقييمات مهارات الطلاب.',
                  policy: en
                    ? 'Review and update the approved policy when needed.'
                    : 'راجع النص المعتمد وعدّل سياسة الأكاديمية عند الحاجة.',
                  audit: en
                    ? 'Review recent changes at the academy.'
                    : 'راجع آخر التغييرات المسجلة في الأكاديمية.',
                  notices: en
                    ? 'Read new notifications and their details.'
                    : 'راجع التنبيهات الجديدة وتفاصيلها.',
                } as Record<string, string>
              )[tab]
            }
          </p>
        </div>
      )}
      {error && <PopupNotice>{enrollmentError(error, en)}</PopupNotice>}
      {loading && <p role="status">{en ? 'Updating records…' : 'جارٍ تحديث بيانات المتابعة…'}</p>}
      {!loading && (
        <fieldset disabled={busy} className="flow-body">
          {tab === 'home' && (
            <>
              <section className="flow-grid">
                {parent && (
                  <article className="card pad">
                    {nextApplication ? (
                      <>
                        <span className="tag">{labels[nextApplication.status]}</span>
                        <h2>
                          {en ? 'Request' : 'طلب'} {nextApplication.student.user.name}
                        </h2>
                        <p>{nextApplication.course.title}</p>
                        <p>
                          {nextApplication.status === 'PENDING'
                            ? en
                              ? 'The academy received your request. Check here for the decision. Wait for seat confirmation before paying.'
                              : 'وصل طلبك للإدارة. ستجد القرار هنا بعد مراجعته؛ لا تدفع قبل تأكيد المقعد.'
                            : nextApplication.status === 'WAITLIST'
                              ? en
                                ? 'You are on the waitlist. Check here for updates.'
                                : 'الطلب في قائمة الانتظار. ستظهر لك أي تحديثات من الإدارة هنا.'
                              : nextApplication.status === 'PAYMENT_READY'
                                ? en
                                  ? 'Review the available payment methods. Enrollment requires verified payment.'
                                  : 'راجع وسائل الدفع المتاحة لهذا الطلب. لا يتأكد التسجيل حتى يُتحقق من الدفع.'
                                : nextApplication.status === 'APPROVED'
                                  ? en
                                    ? 'Enrollment confirmed. Check your next class below. Times will appear once scheduled.'
                                    : 'تأكد التسجيل. راجع الحصة القادمة أدناه، وستظهر المواعيد عندما تحددها الأكاديمية.'
                                  : en
                                    ? 'This request is closed. Choose another course or review the academy’s reply.'
                                    : 'هذا الطلب مغلق. تستطيع اختيار دورة أخرى أو مراجعة رد الإدارة.'}
                        </p>
                        <button className="btn btn-gold" onClick={() => selectTab('applications')}>
                          {en ? 'Request details' : 'تفاصيل الطلب'}
                        </button>
                      </>
                    ) : (
                      <>
                        <h2>{en ? 'Enroll your child' : 'سجّل طفلك في رحلته القادمة'}</h2>
                        <p>
                          {en
                            ? 'Choose a course, add or select a child and submit your request here.'
                            : 'اختر الدورة وأضف طفلك أو اختره من أبنائك، ثم أرسل الطلب من مكان واحد.'}
                        </p>
                        <button className="btn btn-gold" onClick={() => setTab('apply')}>
                          {en ? 'Start enrollment' : 'ابدأ التسجيل'}
                        </button>
                      </>
                    )}
                  </article>
                )}
                {admin && ops && (
                  <article className="card pad">
                    <h2>{en ? 'Awaiting academy review' : 'بانتظار الإدارة'}</h2>
                    <p>
                      {formatNumber(language, ops.pending)}{' '}
                      {en ? 'enrollment or waitlist requests ·' : 'طلب تسجيل أو انتظار ·'}{' '}
                      {formatNumber(language, ops.requests)}{' '}
                      {en ? 'open service requests.' : 'طلب خدمة مفتوح.'}
                    </p>
                    <button className="btn btn-gold" onClick={() => selectTab('applications')}>
                      {en ? 'Review requests' : 'مراجعة الطلبات'}
                    </button>
                  </article>
                )}
                <article className="card pad">
                  <h2>{en ? 'Next class' : 'الحصة القادمة'}</h2>
                  {schedule
                    .filter(
                      (s) =>
                        s.status === 'LIVE' ||
                        (s.status === 'SCHEDULED' && new Date(s.scheduledAt) > new Date())
                    )
                    .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
                    .slice(0, 1)
                    .map((s) => (
                      <div key={s.id}>
                        <h3>{s.title}</h3>
                        <p>
                          {s.course.title} · {localTime(s.scheduledAt)}
                        </p>
                        <Link className="btn btn-gold" href={`/sessions/${s.id}`}>
                          {en ? 'Open class page' : 'فتح صفحة الحصة'}
                        </Link>
                      </div>
                    ))}
                  {!schedule.some(
                    (s) =>
                      s.status === 'LIVE' ||
                      (s.status === 'SCHEDULED' && new Date(s.scheduledAt) > new Date())
                  ) && (
                    <p>
                      {en
                        ? 'No upcoming class. Check your enrollment or contact the academy.'
                        : 'لا توجد حصة قادمة حاليًا. راجع حالة التسجيل أو تواصل مع الإدارة.'}
                    </p>
                  )}
                </article>
              </section>
              {admin &&
                ops?.sessions
                  .filter((s) => s.missingReports || s.pendingHomework || s.absent)
                  .map((s) => (
                    <article className="card pad" key={s.id}>
                      <h3>
                        {s.courseTitle} — {s.title}
                      </h3>
                      <p>
                        {formatNumber(language, s.missingReports)}{' '}
                        {en ? 'unpublished reports ·' : 'تقرير لم يُنشر ·'}{' '}
                        {formatNumber(language, s.pendingHomework)}{' '}
                        {en ? 'homework submissions awaiting grading ·' : 'واجب ينتظر التصحيح ·'}{' '}
                        {formatNumber(language, s.absent)}{' '}
                        {en ? 'missing attendance records.' : 'لم يسجل له حضور.'}
                      </p>
                      <Link href={`/sessions/${s.id}`} className="btn btn-outline">
                        {en ? 'Review class' : 'مراجعة الحصة'}
                      </Link>
                    </article>
                  ))}
              <details
                className={`flow-home-courses${admin ? '' : ' flow-home-courses--always'}`}
                open={!admin}
              >
                <summary>
                  {admin
                    ? en
                      ? 'View courses and monthly progress'
                      : 'عرض الدورات ومتابعة الشهر'
                    : en
                      ? 'Your courses and monthly progress'
                      : 'دوراتك ومتابعة الشهر'}
                </summary>
                <h2>{en ? 'Your courses and monthly progress' : 'دوراتك ومتابعة الشهر'}</h2>
                <section className="flow-grid">
                  {courses.map((c) => (
                    <article className="card pad" key={c.id}>
                      <h3 dir="auto">{c.title}</h3>
                      <p>
                        {en ? 'Month' : 'شهر'}{' '}
                        {c.month ? courseMonth(c.month, language) : en ? 'Unspecified' : 'غير محدد'}{' '}
                        {en ? '· Month ends:' : '· نهاية الشهر:'} {courseEnd(c.month)}
                      </p>
                      {c.enrollments?.map((e) => (
                        <p key={e.studentId}>
                          {e.student.user.name}: {e.status==='EXPIRED'?(en?'Expired':'منتهي'):labels[e.status] || e.status}
                        </p>
                      ))}
                      <div className="flow-actions">
                        <button className="btn btn-outline" onClick={() => void openSkills(c.id)}>
                          {en ? 'Progress and skills' : 'التقدم والمهارات'}
                        </button>
                        {parent && (
                          <button
                            className="btn btn-outline"
                            onClick={() => {
                              setSelectedCourse('');
                              setTab('apply');
                            }}
                          >
                            {en ? 'Choose a renewal course' : 'اختيار دورة للتجديد'}
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </section>
                {!courses.length && (
                  <p>
                    {en
                      ? 'Courses will appear here once enrollment is confirmed.'
                      : 'ستظهر الدورات هنا بعد تأكيد التسجيل.'}
                  </p>
                )}
              </details>
            </>
          )}
          {tab === 'children' && parent && (
            <section className="flow-grid">
              <article className="card pad">
                <h2>{en ? 'Add a child' : 'إضافة طفل'}</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = e.currentTarget,
                      d = new FormData(f);
                    void action(async () => {
                      await api('/academy/children', 'POST', {
                        name: d.get('name'),
                        age: Number(d.get('age')),
                      });
                      f.reset();
                    });
                  }}
                >
                  <label className="field">
                    {en ? 'Child’s name' : 'اسم الطفل'}
                    <input name="name" className="input" required minLength={2} maxLength={100} />
                  </label>
                  <label className="field">
                    {en ? 'Age' : 'العمر'}
                    <input name="age" type="number" className="input" required min={5} max={15} />
                  </label>
                  <button className="btn btn-gold">{en ? 'Add child' : 'إضافة الطفل'}</button>
                </form>
              </article>
              {children.map((c) => (
                <article className="card pad" key={c.id}>
                  <h3>{c.user.name}</h3>
                  <p>
                    {formatNumber(language, c.age)} {en ? 'years' : 'سنوات'}
                  </p>
                  <p>
                    {en ? 'Username:' : 'اسم الدخول:'}{' '}
                    <b dir="ltr">
                      {c.user.username || (en ? 'Contact the academy' : 'تواصل مع الإدارة')}
                    </b>
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = e.currentTarget;
                      const password = new FormData(f).get('password');
                      void action(async () => {
                        await api(`/academy/children/${c.id}/password`, 'POST', { password });
                        f.reset();
                      });
                    }}
                  >
                    <label className="field">
                      {en ? 'New password for your child' : 'كلمة مرور جديدة للطفل'}
                      <input
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        className="input"
                        minLength={10}
                        maxLength={128}
                        required
                      />
                    </label>
                    <p className="flow-muted">
                      {en
                        ? 'Use at least 10 characters. Saving signs your child out of previous sessions. Keep your own password private.'
                        : '10 أحرف على الأقل. حفظها يغلق جلسات الطفل السابقة. لا تشارك كلمة مرور حسابك أنت.'}
                    </p>
                    <button className="btn btn-outline">
                      {en ? 'Set up or restore child sign-in' : 'تجهيز / استعادة دخول الطفل'}
                    </button>
                  </form>
                </article>
              ))}
            </section>
          )}
          {tab === 'apply' && parent && (
            <article className="card pad">
              <h2>{en ? 'Enroll your child in a course' : 'سجّل طفلك في دورة'}</h2>
              <p>
                {en
                  ? 'Submit your child’s details and course selection together. Set up the separate child login later under Children and sign-in.'
                  : 'بيانات الطفل والدورة في طلب واحد. دخول الطفل مستقل ويمكن تفعيله لاحقًا من «أبنائي ودخولهم».'}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const d = new FormData(e.currentTarget);
                  void action(
                    async () => {
                      let studentId = enrollmentChild;
                      if (studentId === 'new') {
                        const name = String(d.get('childName'));
                        const age = Number(d.get('childAge'));
                        const created = await api<{ id: string }>('/academy/children', 'POST', {
                          name,
                          age,
                        });
                        studentId = created.id;
                        // Keep the child selected if submitting the course request fails.
                        setChildren((current) => [
                          ...current,
                          { id: created.id, age, level: '', user: { name, username: null } },
                        ]);
                        setEnrollmentChild(created.id);
                      }
                      await api('/academy/applications', 'POST', {
                        studentId,
                        courseId: selectedCourse,
                        kind: d.get('kind'),couponCode:coupon.key===[selectedCourse,enrollmentChild,discountKind].join(':')?coupon.code:undefined,
                        preferredTime: d.get('preferredTime'),
                        levelNotes: d.get('levelNotes'),
                        needsAssessment: d.get('assessment') === 'on',
                      });
                      history.replaceState(history.state, '', '/academy');
                      setEnrollmentChild('new');
                      setTab('applications');
                    },
                    en
                      ? 'Request received. Check here for the decision. Wait for seat confirmation before paying.'
                      : 'وصل طلب التسجيل. ستظهر نتيجة مراجعة الإدارة هنا؛ لا تدفع قبل تأكيد المقعد.'
                  );
                }}
              >
                <div className="flow-grid">
                  <label className="field">
                    {en ? 'Child' : 'الطفل'}
                    <select
                      className="input"
                      value={enrollmentChild}
                      onChange={(e) => {setCoupon({key:'',code:''});setEnrollmentChild(e.target.value)}}
                      required
                    >
                      <option value="new">{en ? 'Add a new child' : 'إضافة طفل جديد'}</option>
                      {children.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.user.name} — {formatNumber(language, c.age)} {en ? 'years' : 'سنوات'}
                        </option>
                      ))}
                    </select>
                  </label>
                  {enrollmentChild === 'new' && (
                    <>
                      <label className="field">
                        {en ? 'Child’s name' : 'اسم الطفل'}
                        <input
                          name="childName"
                          className="input"
                          minLength={2}
                          maxLength={100}
                          required
                        />
                      </label>
                      <label className="field">
                        {en ? 'Child’s age' : 'عمر الطفل'}
                        <input
                          name="childAge"
                          type="number"
                          min={5}
                          max={15}
                          className="input"
                          required
                        />
                      </label>
                    </>
                  )}
                  <label className="field">
                    {en ? 'Course' : 'الدورة'}
                    <select
                      className="input"
                      value={selectedCourse}
                      onChange={(e) => {setCoupon({key:'',code:''});setSelectedCourse(e.target.value)}}
                      required
                    >
                      <option value="">{en ? 'Choose a course' : 'اختر الدورة'}</option>
                      {catalog.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title} · {courseMonth(c.month || '', language)}{' '}
                          {en ? '· Ages' : '· الأعمار'} {c.ageGroup} ·{' '}
                          {formatNumber(language, c.price)} {c.currency} ·{' '}
                          {c.availableSeats
                            ? `${formatNumber(language, c.availableSeats)} ${en ? 'seats' : 'مقاعد'}`
                            : en
                              ? 'Full — waitlist'
                              : 'مكتملة — قائمة انتظار'}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="field">
                  {en ? 'Request type' : 'نوع الطلب'}
                  <select name="kind" className="input" value={discountKind} onChange={e=>{setCoupon({key:'',code:''});setDiscountKind(e.target.value)}}>
                    <option value="NEW">{en ? 'New enrollment' : 'تسجيل جديد'}</option>
                    <option value="RENEWAL">
                      {en ? 'Renew for next month’s course' : 'تجديد لدورة الشهر القادم'}
                    </option>
                  </select>
                </label>
                {selectedCourse&&enrollmentChild!=='new'&&<Discount key={[selectedCourse,enrollmentChild,discountKind].join(':')} target={{courseId:selectedCourse,studentId:enrollmentChild,kind:discountKind}} en={en} onCode={code=>setCoupon({key:[selectedCourse,enrollmentChild,discountKind].join(':'),code})}/>}
                <label className="field">
                  {en
                    ? 'Preferred time for the academy to review'
                    : 'الوقت المناسب لكم (تراجع الإدارة الخيارات)'}
                  <input
                    name="preferredTime"
                    className="input"
                    maxLength={1000}
                    placeholder={
                      en
                        ? 'For example, Tuesday evening in Istanbul'
                        : 'مثال: مساء الثلاثاء بتوقيت إسطنبول'
                    }
                  />
                </label>
                <label className="field">
                  {en ? 'What Arabic does your child know?' : 'ما الذي يعرفه طفلك بالعربية؟'}
                  <textarea
                    name="levelNotes"
                    className="input"
                    maxLength={3000}
                    placeholder={
                      en
                        ? 'Can they recognize letters or read words?'
                        : 'هل يعرف الحروف؟ هل يقرأ كلمات؟'
                    }
                  />
                </label>
                <label className="flow-check">
                  <input type="checkbox" name="assessment" />{' '}
                  {en
                    ? 'We need help with placement before starting'
                    : 'نحتاج مساعدة في تحديد المستوى قبل البداية'}
                </label>
                <p>
                  {en
                    ? 'Submitting a request does not reserve a seat or charge you. Wait for confirmation before paying. Renew by choosing a new course for next month.'
                    : 'إرسال الطلب لا يحجز مقعدًا ولا يخصم مبلغًا. لا تدفع قبل تأكيد الإدارة. التجديد يكون في دورة جديدة للشهر القادم.'}
                </p>
                <button className="btn btn-gold">
                  {en ? 'Submit enrollment request' : 'إرسال طلب التسجيل'}
                </button>
              </form>
            </article>
          )}
          {tab === 'applications' && (
            <>
              <p>
                {en
                  ? 'Check here for the academy’s decision. No seat is reserved or payment required at submission. Prices reflect the time of submission. The academy records payment after the transaction.'
                  : 'تابع قرار الإدارة وردها هنا. إرسال الطلب لا يؤكد المقعد ولا يتطلب دفعًا الآن. الأسعار المسجلة تخص وقت الإرسال، ويسجل المسؤول الدفع بعد العملية الفعلية.'}
              </p>
              {applications.map((a) => (
                <ApplicationCard
                  key={`${a.id}-${a.version}`}
                  item={a}
                  admin={admin}
                  action={action}
                />
              ))}
              {!applications.length && (
                <p>{en ? 'No enrollment requests yet.' : 'لا توجد طلبات تسجيل بعد.'}</p>
              )}
            </>
          )}
          {tab === 'requests' && (
            <>
              {admin && !requests.length && (
                <p>
                  {en
                    ? 'No absence, makeup or support requests.'
                    : 'لا توجد طلبات غياب أو تعويض أو مساعدة الآن.'}
                </p>
              )}
              {parent && (
                <article className="card pad">
                  <h2>
                    {en
                      ? 'Request an absence, makeup lesson or help'
                      : 'طلب غياب أو تعويض أو مساعدة'}
                  </h2>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = e.currentTarget,
                        d = new FormData(f),
                        sid = String(d.get('sessionId') || '');
                      void action(async () => {
                        await api('/academy/requests', 'POST', {
                          studentId: d.get('studentId'),
                          courseId: d.get('courseId'),
                          ...(sid ? { sessionId: sid } : {}),
                          kind: d.get('kind'),
                          reason: d.get('reason'),
                        });
                        f.reset();
                      });
                    }}
                  >
                    <div className="flow-grid">
                      <label className="field">
                        {en ? 'Child' : 'الطفل'}
                        <select name="studentId" className="input" required>
                          <option value="">{en ? 'Select a child' : 'اختر الطفل'}</option>
                          {children.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.user.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        {en ? 'Course' : 'الدورة'}
                        <select name="courseId" className="input" required>
                          <option value="">{en ? 'Choose a course' : 'اختر الدورة'}</option>
                          {courses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        {en ? 'Request type' : 'نوع الطلب'}
                        <select name="kind" className="input">
                          {['ABSENCE', 'MAKEUP', 'WITHDRAWAL', 'REFUND', 'SUPPORT'].map((k) => (
                            <option key={k} value={k}>
                              {labels[k]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        {en
                          ? 'Class (required for absence and makeup requests)'
                          : 'الحصة (ضرورية للغياب والتعويض)'}
                        <select name="sessionId" className="input">
                          <option value="">{en ? 'No specific class' : 'بدون حصة محددة'}</option>
                          {schedule.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.course.title} — {s.title} · {localTime(s.scheduledAt)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <label className="field">
                      {en ? 'Reason or issue details' : 'السبب أو تفاصيل المشكلة'}
                      <textarea
                        name="reason"
                        className="input"
                        minLength={3}
                        maxLength={3000}
                        required
                      />
                    </label>
                    <button className="btn btn-gold">
                      {en ? 'Submit request' : 'إرسال الطلب'}
                    </button>
                  </form>
                </article>
              )}
              {requests.map((r) => (
                <article key={`${r.id}-${r.version}`} className="card pad">
                  <h3>
                    {labels[r.kind]} · {r.student.user.name}
                  </h3>
                  <p>
                    {r.course.title}
                    {r.session ? ` — ${r.session.title}` : ''}
                  </p>
                  <b>{labels[r.status]}</b>
                  <div
                    className="flow-conversation"
                    role="group"
                    aria-label={`${en ? 'Conversation' : 'محادثة'} ${labels[r.kind]}`}
                  >
                    <div className={`flow-message ${parent ? 'is-sent' : 'is-received'}`}>
                      <small>
                        {en ? 'Parent ·' : 'ولي الأمر ·'} {localTime(r.createdAt)}
                      </small>
                      <p>{r.reason}</p>
                    </div>
                    {r.response && (
                      <div className={`flow-message ${admin ? 'is-sent' : 'is-received'}`}>
                        <small>
                          {en ? 'Academy ·' : 'إدارة الأكاديمية ·'} {localTime(r.updatedAt)}
                        </small>
                        <p>{r.response}</p>
                      </div>
                    )}
                    {!r.response && (
                      <small className="flow-awaiting">
                        {en ? 'Awaiting academy reply' : 'بانتظار رد الإدارة'}
                      </small>
                    )}
                  </div>
                  {r.kind === 'REFUND' && (
                    <small>
                      {en
                        ? 'A reply does not confirm a transfer. Check the enrollment record for refund confirmation.'
                        : 'الرد على الطلب لا يعني تنفيذ التحويل. تأكيد الاسترجاع المالي يظهر في سجل التسجيل.'}
                    </small>
                  )}
                  {admin && r.status === 'OPEN' && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const d = new FormData(e.currentTarget);
                        void action(() =>
                          api(`/academy/requests/${r.id}`, 'PATCH', {
                            version: r.version,
                            status: d.get('status'),
                            response: d.get('response'),
                          })
                        );
                      }}
                    >
                      <label className="field">
                        {en ? 'Reply to family' : 'الرد للأسرة'}
                        <textarea name="response" className="input" required minLength={3} />
                      </label>
                      <label className="field">
                        {en ? 'Decision' : 'القرار'}
                        <select name="status" className="input">
                          <option value="RESOLVED">
                            {en ? 'Resolved' : 'تمت المعالجة'}
                            {r.kind === 'WITHDRAWAL'
                              ? en
                                ? '— Cancel enrollment and retain the record'
                                : ' — إلغاء التسجيل وحفظ السجل'
                              : ''}
                          </option>
                          <option value="DECLINED">{en ? 'Declined' : 'لم يعتمد'}</option>
                        </select>
                      </label>
                      <button className="btn btn-gold">{en ? 'Save reply' : 'حفظ الرد'}</button>
                    </form>
                  )}
                </article>
              ))}
            </>
          )}
          {tab === 'schedule' && (
            <>
              <p>
                {en ? 'Times below use your device time zone:' : 'المواعيد أدناه بتوقيت جهازك:'}{' '}
                {Intl.DateTimeFormat().resolvedOptions().timeZone}
                {en
                  ? '. Each class page also shows academy time.'
                  : '. صفحة كل حصة تعرض أيضًا توقيت الأكاديمية.'}
              </p>
              {schedule.map((s) => (
                <article key={s.id} className="card pad">
                  <span className="tag">{labels[s.status]}</span>
                  <h3>{s.title}</h3>
                  <p>
                    {s.course.title} · {localTime(s.scheduledAt)} ·{' '}
                    {formatNumber(language, s.durationMinutes)} {en ? 'min' : 'دقيقة'}
                  </p>
                  {s.changeReason && (
                    <p>
                      {en ? 'Schedule update:' : 'تحديث الموعد:'} {s.changeReason}
                    </p>
                  )}
                  <Link className="btn btn-outline" href={`/sessions/${s.id}`}>
                    {en
                      ? 'Schedule, materials, homework and report'
                      : 'الموعد والمحتوى والواجب والتقرير'}
                  </Link>
                </article>
              ))}
              {!schedule.length && (
                <p>{en ? 'No classes scheduled yet.' : 'لا توجد حصص مجدولة بعد.'}</p>
              )}
            </>
          )}
          {tab === 'skills' && (
            <>
              <label className="field">
                {en ? 'Choose a course' : 'اختر الدورة'}
                <select
                  className="input"
                  value={selectedCourse}
                  onChange={(e) => void openSkills(e.target.value)}
                >
                  <option value="">{en ? 'Choose a course' : 'اختر الدورة'}</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </label>
              {skillData && (
                <SkillPanel
                  key={skillData.course.id}
                  data={skillData}
                  staff={staff}
                  action={async (work) => {
                    await action(async () => {
                      await work();
                      setSkillData(await api<Skills>(`/academy/courses/${selectedCourse}/skills`));
                    });
                  }}
                />
              )}
            </>
          )}
          {tab === 'notices' && (
            <>
              {!notices.length && <p>{en ? 'No new notifications.' : 'لا توجد إشعارات جديدة.'}</p>}
              {notices.map((n) => (
                <article key={n.id} className="card pad">
                  <h3>
                    {n.title}
                    {!n.readAt ? (en ? '· New' : ' · جديد') : ''}
                  </h3>
                  <p>{n.body}</p>
                  <small>{localTime(n.createdAt)}</small>
                  <div className="flow-actions">
                    <Link className="btn btn-outline" href={n.href}>
                      {en ? 'View details' : 'فتح التفاصيل'}
                    </Link>
                    {!n.readAt && (
                      <button
                        className="btn btn-outline"
                        onClick={() =>
                          void action(() => api(`/academy/notices/${n.id}/read`, 'PATCH'))
                        }
                      >
                        {en ? 'Mark as read' : 'اطلعت على الإشعار'}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </>
          )}
          {tab === 'policy' && (
            <article className="card pad">
              <h2>
                {en
                  ? 'Absence, makeup, cancellation and refunds'
                  : 'الغياب والتعويض والإلغاء والاسترجاع'}
              </h2>
              {admin ? (
                <form
                  key={policy?.version || 0}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const d = new FormData(e.currentTarget);
                    void action(() =>
                      api('/academy/policy', 'PUT', {
                        content: d.get('content'),
                        published: d.get('published') === 'on',
                        version: policy?.version || 0,
                      })
                    );
                  }}
                >
                  <p>
                    {en
                      ? 'Enter the approved notice period, makeup eligibility, cancellation and refund rules. Publishing makes them visible to families.'
                      : 'اكتب قواعد الأكاديمية المعتمدة: موعد الإبلاغ عن الغياب، استحقاق التعويض، الإلغاء والاسترجاع. نشر النص يجعله ظاهرًا للأسر.'}
                  </p>
                  <label className="field">
                    {en ? 'Policy text' : 'نص السياسات'}
                    <textarea
                      name="content"
                      className="input"
                      defaultValue={policy?.content || ''}
                      required
                      minLength={10}
                      maxLength={12000}
                      rows={12}
                    />
                  </label>
                  <label className="flow-check">
                    <input type="checkbox" name="published" defaultChecked={policy?.published} />{' '}
                    {en ? 'Publish approved policy for families' : 'نشر النص المعتمد للأسر'}
                  </label>
                  <button className="btn btn-gold">{en ? 'Save policies' : 'حفظ السياسات'}</button>
                </form>
              ) : policy?.published ? (
                <div className="flow-text">{policy.content}</div>
              ) : (
                <p>
                  {en
                    ? 'The academy has not published its absence, makeup and refund policies yet. Ask before paying.'
                    : 'لم تنشر الأكاديمية سياسات الغياب والتعويض والاسترجاع بعد. اطلب توضيحها قبل الدفع.'}
                </p>
              )}
            </article>
          )}
          {tab === 'audit' && admin && (
            <>
              <p>
                {en
                  ? 'Latest 100 changes. Login details and passwords are excluded.'
                  : 'أحدث 100 تعديل. بيانات الدخول وكلمات المرور لا تُحفظ في السجل.'}
              </p>
              {audit.map((a) => (
                <details className="card pad" key={a.id}>
                  <summary>
                    {a.actor?.name || (en ? 'Former user' : 'مستخدم سابق')} ·{' '}
                    {localTime(a.createdAt)} · {a.action}
                  </summary>
                  <p dir="ltr">{a.targetId}</p>
                  <pre dir="ltr">{JSON.stringify(a.details, null, 2)}</pre>
                </details>
              ))}
              {!audit.length && <p>{en ? 'No changes recorded.' : 'لا توجد تعديلات مسجلة بعد.'}</p>}
            </>
          )}
        </fieldset>
      )}
      <footer className="flow-support">
        <p>
          {en
            ? 'Classroom issue? Rejoin, check your microphone permissions or request help.'
            : 'مشكلة في الحصة؟ أعد الدخول وتأكد من أذونات الصوت، أو أرسل طلب مساعدة.'}
        </p>
        <Link href="/help">{en ? 'Help steps' : 'خطوات المساعدة'}</Link>
        <a href={academyContactUrl} target="_blank" rel="noopener noreferrer">
          {en ? 'Contact the academy' : 'تواصل مع الأكاديمية'}
        </a>
      </footer>
    </main>
  );
}
function ApplicationCard({
  item: a,
  admin,
  action,
}: {
  item: Application;
  admin: boolean;
  action: (work: () => Promise<unknown>, success?: string) => Promise<void>;
}) {
  const { en, language, labels, localTime } = useAcademyLanguage();
  const [decision, setDecision] = useState('');
  return (
    <article className="card pad">
      <span className="tag">{labels[a.status]}</span>
      <h3>
        {a.student.user.name} · {a.course.title}
      </h3>
      <p>
        {en ? 'Month' : 'شهر'} {courseMonth(a.course.month || '', language)} ·{' '}
        {formatNumber(language, a.quotedAmount)} {a.currency} · {labels[a.paymentStatus]}
      </p>
       {admin&&a.pricing&&a.couponState!=='RELEASED'&&<Breakdown q={a.pricing} en={en}/>}
      {a.paymentStatus==='PROMOTIONAL'&&!admin&&<Link href={'/enrollment/confirmation?application='+a.id}>{en?'Enrollment document':'وثيقة التسجيل'}</Link>}
      {!admin&&<Discount key={a.id+a.version} order={a} en={en} reload={()=>action(async()=>undefined)}/>}
      {admin && a.needsAssessment && (
        <p className="flow-muted">
          {en ? 'Placement needed before starting.' : 'يحتاج تقييم مستوى قبل البداية.'}
        </p>
      )}
      {a.paidAt && (
        <p>
          {en ? 'Payment recorded:' : 'سُجل الدفع:'} {localTime(a.paidAt)}
        </p>
      )}
      {a.paymentReference && (
        <p>
          {en ? 'Transaction reference:' : 'مرجع العملية:'} {a.paymentReference}
        </p>
      )}
      {a.bankTransferReference && (
        <p>
          {en ? 'Submitted transfer reference:' : 'مرجع التحويل المقدم:'} {a.bankTransferReference}{' '}
          {en ? '· Awaiting verification' : '· بانتظار تحقق الإدارة'}
        </p>
      )}
      {!admin && a.status === 'PAYMENT_READY' && (
        <a
          className="btn btn-gold"
          href={`/enrollment/payment?application=${encodeURIComponent(a.id)}`}
        >
          {en ? 'Payment methods and request status' : 'وسائل الدفع ومتابعة الطلب'}
        </a>
      )}
      {a.response && (
        <p>
          {en ? 'Academy reply:' : 'رد الإدارة:'} {a.response}
        </p>
      )}
      {admin && (
        <details className="flow-application-details">
          <summary>{en ? 'Family and child details' : 'بيانات الأسرة والطفل'}</summary>
          <p>
            {en ? 'Parent:' : 'ولي الأمر:'} {a.parent.user.name} · {a.parent.user.email}
          </p>
          <p>
            {en ? 'Preferred time:' : 'الوقت المفضل:'}{' '}
            {a.preferredTime || (en ? 'Unspecified' : 'لم يحدد')}
          </p>
          {a.levelNotes && (
            <p>
              {en ? 'Placement notes:' : 'ملاحظات المستوى:'} {a.levelNotes}
            </p>
          )}
        </details>
      )}
      {['PENDING', 'WAITLIST', 'PAYMENT_READY'].includes(a.status) &&
        (admin ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              void action(
                () =>
                  api(`/academy/applications/${a.id}`, 'PATCH', {
                    version: a.version,
                    action: decision,
                    response: d.get('response'),
                    ...(decision === 'APPROVE' && a.quotedAmount > 0 && a.paymentStatus !== 'PAID'
                      ? {
                          paymentStatus: d.get('paymentStatus'),
                          paymentReference: d.get('paymentReference'),
                        }
                      : {}),
                  }),
                decision === 'APPROVE'
                  ? en
                    ? 'Seat confirmed. The parent will see the decision. Schedule the class next.'
                    : 'تأكد مقعد الطفل. سيظهر القرار لولي الأمر؛ الخطوة التالية هي تجهيز موعد الحصة.'
                  : decision === 'REQUEST_PAYMENT'
                    ? en
                      ? 'Approved payment methods are available to the parent. Enrollment is still pending.'
                      : 'أصبحت وسائل الدفع المعتمدة متاحة لولي الأمر. التسجيل لم يتأكد بعد.'
                    : decision === 'WAITLIST'
                      ? en
                        ? 'Moved to the waitlist. The parent will see the update.'
                        : 'نُقل الطلب إلى الانتظار. سيظهر التحديث لولي الأمر.'
                      : en
                        ? 'Decision saved. The parent will see your reply.'
                        : 'حُفظ قرار عدم الاعتماد وسيظهر ردك لولي الأمر.'
              );
            }}
          >
            <label className="field">
              {en ? 'Academy decision' : 'قرار الإدارة'}
              <select
                className="input"
                value={decision}
                onChange={(e) => setDecision(e.target.value)}
                required
              >
                <option value="" disabled>
                  {en ? 'Choose a decision after review' : 'اختر القرار بعد المراجعة'}
                </option>
                <option value="APPROVE" disabled={a.couponState==='RELEASED'}>
                  {en ? 'Confirm enrollment and seat' : 'تأكيد التسجيل والمقعد'}
                </option>
                {a.status !== 'PAYMENT_READY' && a.quotedAmount>0 && a.couponState!=='RELEASED' &&
                  (a.course.onlinePaymentEnabled || a.course.bankTransferEnabled) && (
                    <option value="REQUEST_PAYMENT">
                      {en
                        ? 'Enable payment after checking the seat'
                        : 'إتاحة الدفع بعد مراجعة المقعد'}
                    </option>
                  )}
                <option value="WAITLIST">{en ? 'Waitlist' : 'قائمة الانتظار'}</option>
                <option value="REJECT">{en ? 'Decline request' : 'عدم اعتماد الطلب'}</option>
              </select>
            </label>
            {decision === 'APPROVE' && a.quotedAmount > 0 && a.paymentStatus !== 'PAID' && (
              <>
                <label className="field">
                  {en ? 'Payment status' : 'حالة الدفع'}
                  <select name="paymentStatus" className="input" required defaultValue="">
                    <option value="" disabled>
                      {en
                        ? 'Select after verifying payment or waiver'
                        : 'اختر بعد التأكد من الدفع أو الإعفاء'}
                    </option>
                    <option value="PAID">
                      {en ? 'Payment received' : 'تم استلام الدفع فعليًا'}
                    </option>
                    <option value="WAIVED">
                      {en ? 'Free or approved waiver' : 'مجاني / إعفاء معتمد'}
                    </option>
                  </select>
                </label>
                <label className="field">
                  {en ? 'Payment reference or reason for waiver' : 'مرجع الدفع أو سبب الإعفاء'}
                  <input
                    name="paymentReference"
                    className="input"
                    required={a.quotedAmount > 0}
                    maxLength={200}
                    defaultValue={a.bankTransferReference || ''}
                  />
                </label>
              </>
            )}
            <label className="field">
              {en ? 'Reply visible to family' : 'رد يظهر للأسرة'}
              <textarea name="response" className="input" maxLength={3000} />
            </label>
            <button className="btn btn-gold">{en ? 'Save decision' : 'حفظ القرار'}</button>
          </form>
        ) : (
          <button
            className="btn btn-outline"
            onClick={() =>
              void action(
                () =>
                  api(`/academy/applications/${a.id}`, 'PATCH', {
                    version: a.version,
                    action: 'CANCEL',
                  }),
                en
                  ? 'Request cancelled. Choose another course under Enrollment and renewal.'
                  : 'أُلغي الطلب. يمكنك اختيار دورة أخرى من «تسجيل وتجديد».'
              )
            }
          >
            {en ? 'Cancel request' : 'إلغاء الطلب'}
          </button>
        ))}
      {admin && a.status === 'APPROVED' && a.paymentStatus!=='PROMOTIONAL' && (
        <details>
          <summary>
            {en ? 'Record a completed transaction' : 'تسجيل تحديث مالي بعد العملية الفعلية'}
          </summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              void action(() =>
                api(`/academy/applications/${a.id}`, 'PATCH', {
                  version: a.version,
                  action: 'PAYMENT',
                  paymentStatus: d.get('paymentStatus'),
                  paymentReference: d.get('paymentReference'),
                  response: d.get('response'),
                })
              );
            }}
          >
            <label className="field">
              {en ? 'Transaction' : 'العملية'}
              <select name="paymentStatus" className="input">
                <option value="PAID">{en ? 'Payment received' : 'دفع فعلي'}</option>
                <option value="WAIVED">{en ? 'Approved waiver' : 'إعفاء معتمد'}</option>
                <option value="REFUNDED">
                  {en ? 'Request full refund for review' : 'طلب استرداد كامل للمراجعة'}
                </option>
              </select>
            </label>
            <label className="field">
              {en ? 'Transaction reference or refund reason' : 'مرجع العملية أو سبب الاسترداد'}
              <input name="paymentReference" className="input" required maxLength={200} />
            </label>
            <label className="field">
              {en ? 'Explanation for family' : 'توضيح للأسرة'}
              <textarea name="response" className="input" />
            </label>
            <button className="btn btn-outline">
              {en ? 'Record transaction' : 'تسجيل العملية'}
            </button>
          </form>
        </details>
      )}
    </article>
  );
}
function SkillPanel({
  data,
  staff,
  action,
}: {
  data: Skills;
  staff: boolean;
  action: (work: () => Promise<unknown>) => Promise<void>;
}) {
  const { en, labels } = useAcademyLanguage();
  return (
    <>
      <p>
        {en
          ? 'Teachers assess learning. Completing materials alone does not establish mastery.'
          : 'التقييم يسجله المعلم بناءً على تعلّم الطفل. إكمال المواد وحده لا يعني إتقان المهارة.'}
      </p>
      {staff && (
        <form
          className="card pad"
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget;
            void action(async () => {
              await api(`/academy/courses/${data.course.id}/skills`, 'POST', {
                title: new FormData(f).get('title'),
              });
              f.reset();
            });
          }}
        >
          <label className="field">
            {en ? 'Course skill' : 'مهارة من منهج الدورة'}
            <input
              name="title"
              className="input"
              required
              minLength={3}
              maxLength={200}
              placeholder={
                en
                  ? 'For example, recognize the sound of the letter ب'
                  : 'مثال: يميّز صوت حرف الباء'
              }
            />
          </label>
          <button className="btn btn-gold">
            {en ? 'Add skill to track' : 'إضافة مهارة للمتابعة'}
          </button>
        </form>
      )}
      {!data.skills.length && (
        <p>
          {en ? 'The teacher has not added any skills yet.' : 'لم يضف المعلم مهارات المنهج بعد.'}
        </p>
      )}
      {data.students.map((s) => (
        <article key={s.id} className="card pad">
          <h2>{s.user.name}</h2>
          <p>
            {en ? 'Mastered' : 'أتقن'}{' '}
            {
              data.skills.filter((k) =>
                k.progress.some((p) => p.studentId === s.id && p.status === 'MASTERED')
              ).length
            }{' '}
            {en ? 'of' : 'من'} {data.skills.length} {en ? 'skills.' : 'مهارات.'}
          </p>
          {data.skills.map((k) => {
            const p = k.progress.find((p) => p.studentId === s.id);
            return (
              <section className="flow-skill" key={`${k.id}-${p?.version || 0}`}>
                <h3>{k.title}</h3>
                {staff ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const d = new FormData(e.currentTarget);
                      void action(() =>
                        api(`/academy/skills/${k.id}/progress`, 'PUT', {
                          studentId: s.id,
                          version: p?.version || 0,
                          status: d.get('status'),
                          note: d.get('note'),
                        })
                      );
                    }}
                  >
                    <label className="field">
                      {en ? 'Assessment' : 'التقييم'}
                      <select
                        name="status"
                        defaultValue={p?.status || 'NOT_STARTED'}
                        className="input"
                      >
                        {['NOT_STARTED', 'PRACTICING', 'MASTERED'].map((v) => (
                          <option key={v} value={v}>
                            {labels[v]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      {en ? 'What should the child review at home?' : 'ما الذي يراجع في البيت؟'}
                      <textarea
                        name="note"
                        className="input"
                        maxLength={1000}
                        defaultValue={p?.note || ''}
                      />
                    </label>
                    <button className="btn btn-outline">
                      {en ? 'Save assessment' : 'حفظ تقييم المهارة'}
                    </button>
                  </form>
                ) : (
                  <>
                    <b>{labels[p?.status || 'NOT_STARTED']}</b>
                    {p?.note && <p>{p.note}</p>}
                  </>
                )}
              </section>
            );
          })}
        </article>
      ))}
    </>
  );
}
