'use client';
import { statusLabel } from '@/components/parent-stitch/statusLabel';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { studentText } from '@/components/student-stitch/localization';
import { PopupNotice } from '@/components/FeedbackProvider';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import Icon from '@/components/Icon';
import { API_URL } from '@/lib/config';
import { academyContactUrl, sessionDate } from '@/lib/academy-contact';
import '../parent.css';
import { homeworkLabels, type Report } from '@/lib/session-reports';
import { academyApi, enrollmentStatus, type Application } from '@/lib/academy-workflow';
import ParentWritingProgress from '@/components/ParentWritingProgress';

type Session = {
  id: string;
  courseTitle: string;
  timeZone: string;
  lessonTitle: string;
  scheduledAt: string;
  attended: boolean;
};
type Course = {
  id: string;
  title: string;
  month: string | null;
  timeZone: string;
  teacherName: string;
  upcomingSessions: {
    id: string;
    title: string;
    scheduledAt: string;
    durationMinutes: number;
    status: string;
  }[];
  exercises: {
    id: string;
    title: string;
    status: string;
    score: number | null;
    submittedAt: string | null;
  }[];
};
type Child = {
  id: string;
  name: string;
  level: string;
  totalPoints: number;
  lessonsCompleted: number;
  totalLessons: number;
  courses: Course[];
  courseProgress: { courseId: string; total: number; completed: number }[];
  materialProgress: { courseId: string; total: number; completed: number }[];
  reports?: (Omit<Report, 'version' | 'publishedAt'> & {
    publishedAt: string;
    sessionTitle: string;
    scheduledAt: string;
    courseTitle: string;
    timeZone: string;
    teacherName: string;
    attended: boolean;
  })[];
  recentSessions: Session[];
};

export default function ParentDashboard() {
  const { english: en, dir, language } = useLanguage();
  const { user } = useAuth();
  const [children, setChildren] = useState<Child[]>([]);
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [applications, setApplications] = useState<Application[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
    let refreshing = false;
    async function refresh(initial = false) {
      if (refreshing || controller.signal.aborted) return;
      refreshing = true;
      try {
        const r = await fetch(`${API_URL}/api/parent/overview`, {
          signal: controller.signal,
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!r.ok) throw new Error();
        const j = await r.json();
        if (!controller.signal.aborted) {
          setChildren(j.data.children);
          setError('');
        }
      } catch (e) {
        if (initial && !controller.signal.aborted)
          setError(
            en
              ? 'Could not load your children’s information. Try again.'
              : 'تعذر تحميل بيانات أبنائك. حاول مرة أخرى.'
          );
      } finally {
        refreshing = false;
        if (initial && !controller.signal.aborted) setLoading(false);
      }
    }
    void refresh(true);
    let active = true;
    void academyApi<Application[]>('/academy/applications')
      .then((items) => {
        if (active) setApplications(items);
      })
      .catch(() => {
        /* The family overview remains usable if status is temporarily unavailable. */
      });
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 30000);
    const focus = () => {
      void refresh();
    };
    window.addEventListener('focus', focus);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', focus);
      controller.abort();
      active = false;
    };
  }, [reload, en]);
  const child = children.find((c) => c.id === selected) ?? children[0];
  const application =
    child &&
    (applications.find(
      (a) => a.student.id === child.id && ['PENDING', 'WAITLIST'].includes(a.status)
    ) ??
      applications.find((a) => a.student.id === child.id));
  const next = child?.courses
    .flatMap((course) => course.upcomingSessions.map((s) => ({ ...s, course })))
    .sort((a, b) =>
      a.status === 'LIVE'
        ? -1
        : b.status === 'LIVE'
          ? 1
          : new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
    )[0];
  function downloadReport() {
    const cell = (value: string | boolean) =>
      '"' +
      String(value)
        .replace(/^[=+@-]/, "'")
        .replace(/"/g, '""') +
      '"';
    const rows = [
      [
        en ? 'Child' : 'الطفل',
        en ? 'Course' : 'الدورة',
        en ? 'Class' : 'الحصة',
        en ? 'Date and time' : 'الموعد',
        en ? 'Attendance' : 'الحضور',
      ],
      ...children.flatMap((c) =>
        c.recentSessions.map((s) => [
          c.name,
          s.courseTitle,
          s.lessonTitle,
          sessionDate(s.scheduledAt, s.timeZone, language),
          s.attended ? (en ? 'Present' : 'حضر') : en ? 'Absent' : 'غاب',
        ])
      ),
    ];
    const url = URL.createObjectURL(
      new Blob(['\ufeff' + rows.map((row) => row.map(cell).join(',')).join('\r\n')], {
        type: 'text/csv;charset=utf-8',
      })
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = 'midad-recent-attendance.csv';
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <main className="dash family-dashboard" dir={dir}>
      <header className="family-heading">
        <div>
          <p className="eyebrow">
            {en ? 'Hello' : 'مرحبًا'} {user?.name}
          </p>
          <h1>{en ? 'My children’s progress' : 'متابعة أبنائك'}</h1>
          <p className="muted">
            {en
              ? 'Courses, schedules, attendance and exercises in one place.'
              : 'الدورات والمواعيد والحضور والتمارين، في مكان واحد.'}
          </p>
        </div>
        <Link href="/academy?start=1" className="btn btn-gold">
          <Icon name="book" />
          {en ? 'Enroll a child' : 'تسجيل طفل في دورة'}
        </Link>
      </header>
      {loading ? (
        <section className="card pad" role="status">
          {en ? 'Loading family information…' : 'جارٍ تحميل بيانات الأسرة…'}
        </section>
      ) : error ? (
        <PopupNotice className="card pad" role="alert">
          <p>{error}</p>
          <button className="btn btn-outline" onClick={() => setReload((v) => v + 1)}>
            {studentText('إعادة المحاولة', en)}
          </button>
        </PopupNotice>
      ) : !child ? (
        <section className="card pad family-empty">
          <Icon name="family" size={42} />
          <h2>{en ? 'Start your children’s journey' : 'لنبدأ رحلة أبنائك'}</h2>
          <p>
            {en
              ? 'Choose a course and add your child in one request. Follow the request under Enrollment and tracking.'
              : 'اختر الدورة وأضف طفلك في طلب واحد. ستتابع حالة الطلب في «التسجيل والمتابعة».'}
          </p>
          <Link className="btn btn-gold" href="/academy?start=1">
            {en ? 'Start enrollment' : 'ابدأ تسجيل طفلك'}
          </Link>
        </section>
      ) : (
        <>
          <nav
            className="family-children"
            aria-label={en ? 'Select child' : 'اختيار الطفل'}
            id="children"
          >
            {children.map((c) => (
              <button
                key={c.id}
                className={`family-child${child.id === c.id ? ' selected' : ''}`}
                aria-pressed={child.id === c.id}
                onClick={() => setSelected(c.id)}
              >
                <span className="avatar">{c.name.charAt(0)}</span>
                <span>
                  {c.name}
                  <small>
                    {c.courses.length} {en ? 'Enrolled courses' : 'دورات مسجل فيها'}
                  </small>
                </span>
              </button>
            ))}
          </nav>
          <section
            className="family-next card pad"
            aria-label={en ? 'Next class' : 'الحصة القادمة'}
          >
            <Icon name="calendar" size={32} />
            <div>
              <span className="eyebrow">
                {next?.status === 'LIVE'
                  ? en
                    ? 'Class in progress'
                    : 'حصة جارية الآن'
                  : en
                    ? 'Next class'
                    : 'الحصة القادمة'}
              </span>
              <h2>{next ? next.title : en ? 'No upcoming class yet' : 'لا توجد حصة قادمة بعد'}</h2>
              <p>
                {next
                  ? `${next.course.title} · ${sessionDate(next.scheduledAt, next.course.timeZone, language)}`
                  : en
                    ? 'Dates scheduled by the academy for your child’s courses will appear here.'
                    : 'ستظهر هنا المواعيد التي تضيفها الأكاديمية لدورات طفلك.'}
              </p>
              {next && (
                <small>
                  {next.durationMinutes} {en ? 'minutes · Time zone' : 'دقيقة · توقيت'}{' '}
                  {next.course.timeZone}
                </small>
              )}
            </div>
            {next?.status === 'LIVE' && (
              <Link className="btn btn-gold" href={`/classroom/${next.course.id}`}>
                {en ? 'View class' : 'مشاهدة الحصة'}
              </Link>
            )}
          </section>
          <details className="family-stats-disclosure">
            <summary>
              {en ? 'Attendance' : 'حضور'} {child.name} {en ? 'In numbers' : 'بالأرقام'}
            </summary>
            <div className="family-stats">
              <section className="card pad">
                <Icon name="book" />
                <b>{child.courses.length}</b>
                <span>{en ? 'Enrolled courses' : 'الدورات المسجل فيها'}</span>
              </section>
              <section className="card pad">
                <Icon name="check" />
                <b>{child.lessonsCompleted}</b>
                <span>{en ? 'Classes attended' : 'حصص حضرها'}</span>
              </section>
              <section className="card pad">
                <Icon name="calendar" />
                <b>{child.totalLessons - child.lessonsCompleted}</b>
                <span>{en ? 'Classes missed' : 'حصص غاب عنها'}</span>
              </section>
            </div>
          </details>
          <div className="family-section-title">
            <h2>
              {en ? 'Courses' : 'دورات'} {child.name}
            </h2>
            <span className="muted">
              {en
                ? 'Attendance is independent of material completion and grades'
                : 'الحضور مستقل عن إنجاز المواد والدرجات'}
            </span>
          </div>
          {!child.courses.length ? (
            <section className="card pad">
              {application ? (
                <>
                  <span className="tag">{enrollmentStatus(application.status, en)}</span>
                  <p>{application.course.title}</p>
                  <p>
                    {application.status === 'PENDING'
                      ? en
                        ? 'The academy received your request. Wait for seat confirmation before paying.'
                        : 'وصل طلب التسجيل للإدارة. انتظر تأكيد المقعد قبل الدفع.'
                      : application.status === 'WAITLIST'
                        ? en
                          ? 'Your child is on the waiting list. Check the request details for updates.'
                          : 'طفلك في قائمة الانتظار. تابع أي تحديث من الإدارة في تفاصيل الطلب.'
                        : en
                          ? 'See the request details for the academy’s decision and next step.'
                          : 'راجع قرار الإدارة والخطوة التالية في تفاصيل الطلب.'}
                  </p>
                </>
              ) : (
                <p>
                  {en
                    ? 'Choose a course and submit an enrollment request to see its status here.'
                    : 'اختر دورة لطفلك وأرسل طلب التسجيل؛ ستظهر حالته هنا.'}
                </p>
              )}
              <Link
                href={application ? '/academy?view=applications' : '/academy?start=1'}
                className="link-gold"
              >
                {application
                  ? en
                    ? 'Request details'
                    : 'تفاصيل الطلب'
                  : en
                    ? 'Choose a course and apply'
                    : 'اختيار دورة وإرسال الطلب'}
              </Link>
            </section>
          ) : (
            <div className="family-courses">
              {child.courses.map((course) => {
                const attendance = child.courseProgress.find((c) => c.courseId === course.id);
                const materials = child.materialProgress.find((c) => c.courseId === course.id);
                const attended = attendance?.completed ?? 0,
                  total = attendance?.total ?? 0;
                return (
                  <article key={course.id} className="card pad family-course">
                    <div className="family-course-overview">
                      <span className="tag">
                        {course.month
                          ? `${en ? 'Monthly course' : 'دورة شهر'} ${course.month}`
                          : en
                            ? 'Enrolled course'
                            : 'دورة مسجل فيها'}
                      </span>
                      <h3>{course.title}</h3>
                      <p className="muted">
                        {en ? 'Teacher:' : 'المعلم:'} {course.teacherName}
                      </p>
                      <div className="family-course-summary">
                        <span>
                          {en ? 'Attendance' : 'الحضور'}{' '}
                          <b>
                            {attended} {studentText('من', en)} {total}
                          </b>
                        </span>
                        <span>
                          {en ? 'Absence' : 'الغياب'} <b>{total - attended}</b>
                        </span>
                      </div>
                      <p className="family-note">
                        {en
                          ? 'Only completed classes since enrollment count. Canceled and upcoming classes never count as absences.'
                          : 'تُحسب الحصص المكتملة منذ تسجيل الطفل؛ الحصص الملغاة والقادمة لا تُحسب غيابًا.'}
                      </p>
                      {materials && materials.total > 0 && (
                        <div className="family-materials">
                          <label htmlFor={`progress-${child.id}-${course.id}`}>
                            {en ? 'Material completion:' : 'إنجاز المواد:'} {materials.completed}{' '}
                            {studentText('من', en)} {materials.total}
                          </label>
                          <progress
                            id={`progress-${child.id}-${course.id}`}
                            value={materials.completed}
                            max={materials.total}
                          />
                          <small>
                            {en
                              ? 'Progress recorded by the student, separate from the teacher’s assessment.'
                              : 'إنجاز يسجله الطالب؛ لا يمثل تقييم المعلم لمستواه.'}
                          </small>
                        </div>
                      )}
                      {course.upcomingSessions.some((s) => s.status === 'LIVE') && (
                        <Link className="btn btn-gold btn-sm" href={`/classroom/${course.id}`}>
                          {en ? 'View class ·' : 'مشاهدة الحصة ·'} {course.title}
                        </Link>
                      )}
                    </div>
                    <div className="family-course-details">
                      <details>
                        <summary>
                          {en ? 'Upcoming classes (' : 'المواعيد القادمة ('}
                          {course.upcomingSessions.length})
                        </summary>
                        {course.upcomingSessions.length ? (
                          <ul className="family-list">
                            {course.upcomingSessions.map((s) => (
                              <li key={s.id}>
                                <b>{s.title}</b>
                                <span>{sessionDate(s.scheduledAt, course.timeZone, language)}</span>
                                <small>
                                  {s.durationMinutes} {en ? 'minutes ·' : 'دقيقة ·'}{' '}
                                  {s.status === 'LIVE'
                                    ? en
                                      ? 'In progress'
                                      : 'جارية الآن'
                                    : en
                                      ? 'Scheduled'
                                      : 'مجدولة'}{' '}
                                  · {course.timeZone}
                                </small>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>{en ? 'No upcoming classes.' : 'لا توجد مواعيد قادمة.'}</p>
                        )}
                      </details>
                      <details>
                        <summary>
                          {en ? 'Course exercises and grades (' : 'تمارين الدورة والدرجات ('}
                          {course.exercises.length})
                        </summary>
                        <p className="family-note">
                          {en
                            ? 'Latest submission for each exercise. Final grades appear after grading.'
                            : 'آخر تسليم لكل تمرين، وتظهر الدرجة النهائية بعد اكتمال التصحيح.'}
                        </p>
                        {course.exercises.length ? (
                          <ul className="family-list">
                            {course.exercises.map((e) => (
                              <li key={e.id}>
                                <b>{e.title}</b>
                                <span
                                  className={`family-status ${e.status === 'COMPLETE' ? 'complete' : ''}`}
                                >
                                  {e.status === 'NOT_SUBMITTED'
                                    ? en
                                      ? 'Not submitted'
                                      : 'لم تُسلّم'
                                    : e.status === 'PENDING_REVIEW'
                                      ? en
                                        ? 'Awaiting grading'
                                        : 'بانتظار تصحيح المعلم'
                                      : `${en ? 'Final grade:' : 'الدرجة النهائية:'} ${e.score}%`}
                                </span>
                                {e.submittedAt && (
                                  <small>
                                    {en ? 'Last submitted:' : 'آخر تسليم:'}{' '}
                                    {sessionDate(e.submittedAt, course.timeZone, language)}
                                  </small>
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p>
                            {en
                              ? 'The academy has not added exercises to this course yet.'
                              : 'لم تضف الإدارة تمارين لهذه الدورة بعد.'}
                          </p>
                        )}
                      </details>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <section className="card pad" id="reports">
            <div className="family-section-title">
              <h2>{en ? 'Recent completed classes' : 'آخر الحصص المكتملة'}</h2>
              <button
                className="btn btn-outline"
                onClick={downloadReport}
                disabled={!children.some((c) => c.recentSessions.length)}
              >
                {en ? 'Download recent attendance' : 'تحميل سجل الحضور الأخير'}
              </button>
            </div>
            {!child.recentSessions.length ? (
              <p className="muted">
                {en
                  ? 'Attendance will appear after classes are complete.'
                  : 'سيظهر سجل الحضور بعد اكتمال الحصص.'}
              </p>
            ) : (
              <ul className="family-list family-attendance">
                {child.recentSessions.map((s) => (
                  <li key={s.id}>
                    <div>
                      <b>{s.lessonTitle}</b>
                      <span>
                        {s.courseTitle} · {sessionDate(s.scheduledAt, s.timeZone, language)}
                      </span>
                    </div>
                    <span className={`family-status ${s.attended ? 'complete' : 'missed'}`}>
                      {s.attended ? (en ? 'Present' : 'حضر') : en ? 'Absent' : 'غاب'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <ParentWritingProgress studentId={child.id} studentName={child.name} />
          <section
            className="card pad family-reports"
            aria-label={en ? 'Teacher reports' : 'تقارير المعلم'}
          >
            <h2>
              {en ? 'Teacher reports for' : 'تقارير المعلم عن'} {child.name}
            </h2>
            <p className="muted">
              {en
                ? 'Teacher assessments after each class. Only approved reports appear here.'
                : 'تقييم المعلم بعد كل حصة. تظهر هنا التقارير المعتمدة فقط.'}
            </p>
            {!child.reports?.length ? (
              <p>{en ? 'No approved reports yet.' : 'لا توجد تقارير معتمدة بعد.'}</p>
            ) : (
              child.reports.map((report) => (
                <article key={report.id} className="family-report">
                  <header>
                    <div>
                      <h3>{report.sessionTitle}</h3>
                      <p>
                        {report.courseTitle} ·{' '}
                        {sessionDate(report.scheduledAt, report.timeZone, language)}
                      </p>
                      <small>
                        {en ? 'Teacher:' : 'المعلم:'} {report.teacherName}
                      </small>
                    </div>
                    <span className="chip">
                      {report.attended
                        ? en
                          ? 'Attended'
                          : 'حضر الحصة'
                        : en
                          ? 'No attendance recorded'
                          : 'لا يوجد حضور مسجل'}
                    </span>
                  </header>
                  <dl>
                    <div>
                      <dt>{en ? 'Class performance' : 'المستوى في الحصة'}</dt>
                      <dd>{statusLabel(report.performance, en)}</dd>
                    </div>
                    <div>
                      <dt>{en ? 'Contributions' : 'المشاركات'}</dt>
                      <dd>{report.participationCount}</dd>
                    </div>
                    <div>
                      <dt>{en ? 'Homework' : 'الواجب'}</dt>
                      <dd>{en ? statusLabel(report.homework, en) : homeworkLabels[report.homework]}</dd>
                    </div>
                  </dl>
                  <p className="family-report-note">{report.note}</p>
                  <small className="muted">
                    {en ? 'Approved on' : 'اعتمد في'}{' '}
                    {sessionDate(report.publishedAt, report.timeZone, language)}
                  </small>
                </article>
              ))
            )}
            <small className="muted">
              {en
                ? 'The teacher records homework status and contributions in the class assessment.'
                : 'حالة الواجب وعدد المشاركات يسجلهما المعلم ضمن تقييمه للحصة.'}
            </small>
          </section>
          <footer className="card pad family-support">
            <div>
              <h3>
                {en
                  ? 'Need to update an account or enroll in a course?'
                  : 'تحتاج تعديل حساب أو تسجيل دورة؟'}
              </h3>
              <p>
                {en
                  ? 'The academy manages child accounts and enrollment.'
                  : 'تتولى الأكاديمية إدارة حسابات الأبناء وتسجيلهم.'}
              </p>
            </div>
            <a
              className="btn btn-outline"
              href={academyContactUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {en ? 'Contact via WhatsApp' : 'تواصل عبر واتساب'}
            </a>
          </footer>
        </>
      )}
    </main>
  );
}
