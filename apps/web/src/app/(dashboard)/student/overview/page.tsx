'use client';
import { levelLabel } from '@/components/shared/locale';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { studentText } from '@/components/student-stitch/localization';

import { PopupNotice } from '@/components/FeedbackProvider';
import Icon from '@/components/Icon';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AddToCalendar from '@/components/AddToCalendar';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { API_URL } from '@/lib/config';
import { useAuth } from '@/components/AuthProvider';

type Enrollment = {
  id: string;
  status: string;
  isLive: boolean;
  course: {
    id: string;
    title: string;
    ageGroup: string;
    price: number;
    currency: string;
    teacherName: string;
  };
};

type UpcomingSession = {
  id: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  course: { id: string; title: string };
  teacherName: string;
};

type QuizResult = {
  id: string;
  quizId: string;
  quizTitle: string;
  courseTitle: string;
  score: number;
  passed: boolean;
  passingScore: number;
  status: 'COMPLETE' | 'PENDING_REVIEW';
  completedAt: string;
  answers: {
    questionId: string;
    text: string;
    questionType: 'MCQ' | 'WRITTEN' | 'TRUE_FALSE';
    answerText: string;
    status: 'GRADED' | 'PENDING';
    correct: boolean | null;
    points: number;
    pointsAwarded: number | null;
    feedback: string | null;
  }[];
};

type StudentStats = {
  badges?: { name: string; description: string; iconUrl: string }[];
  totalPoints: number;
  level: string;
  streak: number;
  lessonsCompleted: number;
  totalLessons: number;
  materialProgress: {
    courseId: string;
    title: string;
    total: number;
    completed: number;
    nextLesson: { id: string; title: string } | null;
  }[];
  courseProgress: { courseId: string; title: string; completed: number; total: number }[];
  quizResults: {
    quizTitle: string;
    score: number;
    passed: boolean;
    createdAt: string;
    status: 'PENDING_REVIEW' | 'COMPLETE';
  }[];
  recentSessions: { title: string; scheduledAt: string; attended: boolean }[];
};

function authFetch(path: string, options: RequestInit = {}) {
  const token =
    typeof window !== 'undefined'
      ? (localStorage.getItem('token') ?? sessionStorage.getItem('token'))
      : null;
  return fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
}

const THUMBS = ['th-1', 'th-2', 'th-3', 'th-4', 'th-5', 'th-6'];

export default function StudentDashboard() {
  const { english: en, dir, language } = useLanguage();
  const router = useRouter();
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState('');
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<UpcomingSession[]>([]);
  const [stats, setStats] = useState<StudentStats | null>(null);
  const [showProgress, setShowProgress] = useState(false);
  const userName = user?.name ?? (en ? 'Student' : 'الطالب');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const load = async <T,>(path: string, apply: (data: T) => void, fallback: T) => {
      const res = await authFetch(path, { signal: controller.signal });
      if (res.status === 401) {
        router.push('/login');
        throw new Error('Unauthorized');
      }
      if (!res.ok) throw new Error('Unavailable');
      const json = await res.json();
      if (!controller.signal.aborted) apply(json.data ?? fallback);
    };
    void Promise.allSettled([
      load<StudentStats | null>('/api/students/me', setStats, null),
      load<Enrollment[]>('/api/enrollments', setEnrollments, []),
      load<QuizResult[]>('/api/students/results', setQuizResults, []),
      load<UpcomingSession[]>('/api/sessions/upcoming', setUpcomingSessions, []),
    ]).then((results) => {
      if (controller.signal.aborted) return;
      if (results.some((result) => result.status === 'rejected'))
        setError(
          en
            ? 'Some data could not be refreshed. Try again. Previously loaded data is still available.'
            : 'تعذر تحديث بعض بياناتك. يمكنك إعادة المحاولة؛ البيانات التي تم تحميلها تبقى متاحة.'
        );
      setLoading(false);
    });
    return () => controller.abort();
  }, [router, reload, en]);

  function handleJoinClass(courseId: string) {
    router.push(`/classroom/${courseId}`);
  }

  const liveEnrollments = enrollments.filter((e) => e.isLive);

  const nextSession = upcomingSessions
    .filter((session) => session.status === 'LIVE' || session.status === 'SCHEDULED')
    .sort(
      (a, b) =>
        (a.status === 'LIVE' ? 0 : 1) - (b.status === 'LIVE' ? 0 : 1) ||
        Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt)
    )[0];

  const activeCourseId =
    liveEnrollments[0]?.course.id ??
    (nextSession?.status === 'LIVE' ? nextSession.course.id : null);

  // ── Real progress, derived from /api/students/me (falls back to 0 / empty) ──
  const totalPoints = stats?.totalPoints ?? 0;
  const level = stats?.level ?? 'beginner';
  const streak = stats?.streak ?? 0;
  const lessonsCompleted = stats?.lessonsCompleted ?? 0;

  // XP progresses in 500-point bands toward the next level threshold.
  const xpInLevel = totalPoints % 500;
  const xpPct = Math.round((xpInLevel / 500) * 100);
  const xpToNext = 500 - xpInLevel;
  const nextThreshold = (Math.floor(totalPoints / 500) + 1) * 500;

  // Streak-week strip: the last 7 calendar days, marked done if a session that
  // day was attended (today gets the dashed marker).
  const todayKey = new Date().toISOString().split('T')[0];
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().split('T')[0];
    const attended = (stats?.recentSessions ?? []).some(
      (s) => s.attended && new Date(s.scheduledAt).toISOString().split('T')[0] === key
    );
    return {
      letter: d.toLocaleDateString(language, { weekday: 'narrow' }),
      attended,
      isToday: key === todayKey,
    };
  });

  // ── Recharts datasets ──────────────────────────────────────────────────────
  const quizChart = (stats?.quizResults ?? [])
    .slice()
    .reverse() // chronological for the line
    .filter((q) => q.status === 'COMPLETE')
    .map((q) => ({ name: q.quizTitle.slice(0, 10), score: q.score }));

  const courseChart = (stats?.courseProgress ?? []).map((c) => ({
    name: c.title.slice(0, 10),
    completed: c.completed,
    total: c.total,
  }));

  const attendanceChart = (stats?.recentSessions ?? [])
    .slice(0, 7)
    .reverse() // recentSessions is newest-first; show oldest → newest
    .map((s) => ({
      name: new Date(s.scheduledAt).toLocaleDateString(language, { weekday: 'short' }),
      attended: s.attended ? 1 : 0,
    }));

  return (
    <div className="midad" dir={dir} style={{ minHeight: '100vh', background: 'var(--cream)' }}>
      {/* ── App bar ── */}

      <main className="dash" aria-busy={loading}>
        {/* ── Hero banner ── */}
        <div className="dash-hero card">
          <div>
            <p className="dh-hi">
              {en ? 'Hello,' : 'أهلًا،'} <b>{userName}</b>
            </p>
            <h1 className="dh-title">{en ? 'Your next step' : 'خطوتك التالية'}</h1>
            <p className="dh-sub">
              {liveEnrollments.length > 0 ? (
                <>
                  {liveEnrollments.length === 1
                    ? en
                      ? 'Your live class is waiting.'
                      : 'حصتك المباشرة بانتظارك الآن.'
                    : `${liveEnrollments.length} ${en ? 'live classes are waiting.' : 'حصص مباشرة بانتظارك الآن.'}`}
                </>
              ) : loading ? (
                en ? (
                  'Preparing your classes and next step…'
                ) : (
                  'نجهّز حصصك وخطوتك التالية…'
                )
              ) : nextSession ? (
                en ? (
                  'Your next class appears here. You can join when your teacher starts it.'
                ) : (
                  'موعد حصتك القادمة واضح هنا. تظهر لك دعوة الدخول عندما يبدأ المعلم.'
                )
              ) : enrollments.length ? (
                en ? (
                  'No live class now. You can continue with your course materials.'
                ) : (
                  'لا توجد حصة مباشرة الآن. تستطيع متابعة مواد دورتك.'
                )
              ) : en ? (
                'Choose a course to see your classes and materials here.'
              ) : (
                'ابدأ باختيار دورة تناسبك، ثم تظهر حصصك وموادك هنا.'
              )}
            </p>
            {!loading && activeCourseId && (
              <button
                className="btn btn-gold"
                style={{ marginTop: 16 }}
                onClick={() => handleJoinClass(activeCourseId)}
              >
                {en ? 'Prepare and join class' : 'تجهيز ودخول الحصة'}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            )}
            {!loading && nextSession && (
              <div className="student-next-session" dir={dir}>
                <span className="pill">
                  <Icon name="calendar" />
                  {nextSession.status === 'LIVE'
                    ? en
                      ? 'Live class now'
                      : 'حصة مباشرة الآن'
                    : en
                      ? 'Next class'
                      : 'الحصة القادمة'}
                </span>
                <h2>{nextSession.title}</h2>
                <p>
                  {nextSession.course.title} · {nextSession.teacherName}
                </p>
                <p>
                  {new Date(nextSession.scheduledAt).toLocaleString(language, {
                    weekday: 'long',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  · {nextSession.durationMinutes} {en ? 'minutes' : 'دقيقة'}
                </p>
                <small>
                  {en ? 'Times are shown in your device time zone' : 'الموعد حسب توقيت جهازك'}
                </small>
              </div>
            )}
            {!loading && !activeCourseId && (
              <div className="learning-actions" style={{ marginTop: 16 }}>
                <Link
                  className="btn btn-gold"
                  href={
                    enrollments.length ? `/courses/${enrollments[0].course.id}/lessons` : '/courses'
                  }
                >
                  {enrollments.length
                    ? en
                      ? 'Continue course materials'
                      : 'متابعة مواد الدورة'
                    : en
                      ? 'Explore courses'
                      : 'استكشف الدورات'}
                </Link>
                {enrollments.length > 0 && (
                  <a className="btn btn-outline" href="#student-agenda">
                    {en ? 'My class schedule' : 'مواعيد حصصي'}
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Stats row ── */}
        {!loading && stats && (
          <details className="student-metrics">
            <summary>{en ? 'My achievements in numbers' : 'إنجازاتي بالأرقام'}</summary>
            <div className="dh-level">
              <div className="lvl-ring" style={{ '--p': `${xpPct}%` } as React.CSSProperties}>
                <div className="lvl-in">
                  <b>{levelLabel(level, en)}</b>
                  <span>{studentText('المستوى', en)}</span>
                </div>
              </div>
              <div className="lvl-meta">
                <div className="lvl-row">
                  <span>{totalPoints} XP</span>
                  <span>{nextThreshold}</span>
                </div>
                <div className="bar">
                  <i style={{ width: `${xpPct}%` }}></i>
                </div>
                <p className="lvl-note">
                  {en ? 'Remaining' : 'بقي'}{' '}
                  <b>
                    {xpToNext} {en ? 'points' : 'نقطة'}
                  </b>{' '}
                  {en ? 'to the next level' : 'للمستوى التالي'}
                </p>
              </div>
            </div>
            <div className="stat-row">
              <div className="stat card">
                <div className="st-ic st-gold">
                  <Icon name="star" />
                </div>
                <div>
                  <b>{totalPoints}</b>
                  <span>{en ? 'Total points' : 'مجموع النقاط'}</span>
                </div>
              </div>
              <div className="stat card">
                <div className="st-ic st-fire">
                  <Icon name="flame" />
                </div>
                <div>
                  <b>
                    {streak} {en ? 'days' : 'أيام'}
                  </b>
                  <span>{en ? 'Streak' : 'المواظبة'}</span>
                </div>
              </div>
              <div className="stat card">
                <div className="st-ic st-navy">
                  <Icon name="book" />
                </div>
                <div>
                  <b>{lessonsCompleted}</b>
                  <span>{en ? 'Completed materials' : 'مواد مكتملة'}</span>
                </div>
              </div>
              <div className="stat card">
                <div className="st-ic st-green">
                  <Icon name="check" />
                </div>
                <div>
                  <b>{enrollments.length}</b>
                  <span>{en ? 'Enrolled courses' : 'دورات مسجلة'}</span>
                </div>
              </div>
            </div>
          </details>
        )}

        {error && (
          <PopupNotice className="auth-error student-data-error" role="alert" dir={dir}>
            <span>{error}</span>
            <button
              className="btn btn-outline btn-sm"
              disabled={loading}
              onClick={() => setReload((value) => value + 1)}
            >
              {loading ? (en ? 'Updating…' : 'جارٍ التحديث…') : studentText('إعادة المحاولة', en)}
            </button>
          </PopupNotice>
        )}

        <div className="dash-grid">
          {stats?.materialProgress?.some((course) => course.total > 0) && (
            <section
              className="card pad"
              style={{ gridColumn: '1 / -1' }}
              dir={dir}
              aria-label={en ? 'Keep learning' : 'تابع التعلم'}
            >
              <h2 style={{ fontSize: 22, marginBottom: 12 }}>
                {en ? 'Continue where you left off' : 'تابع من حيث توقفت'}
              </h2>
              <div className="learning-actions">
                {stats.materialProgress
                  .filter((course) => course.total > 0)
                  .map((course) => (
                    <div key={course.courseId} style={{ flex: '1 1 220px', minWidth: 0 }}>
                      <h3 style={{ fontSize: 16 }}>{course.title}</h3>
                      <p className="muted">
                        {course.completed}/{course.total}{' '}
                        {en ? 'Completed materials' : 'مواد مكتملة'}
                      </p>
                      <progress
                        aria-label={`${en ? 'Material progress for' : 'إنجاز مواد'} ${course.title}`}
                        max={course.total}
                        value={course.completed}
                        style={{ width: '100%', accentColor: 'var(--gold)', marginBottom: 12 }}
                      />
                      <Link
                        className="btn btn-gold btn-sm"
                        href={`/courses/${course.courseId}/lessons${course.nextLesson ? `#lesson-${course.nextLesson.id}` : ''}`}
                      >
                        {course.nextLesson ? (
                          `${en ? 'Continue:' : 'تابع:'} ${course.nextLesson.title}`
                        ) : (
                          <>
                            <Icon name="check" />{' '}
                            {en
                              ? 'Materials complete · Review course'
                              : 'اكتملت المواد · مراجعة الدورة'}
                          </>
                        )}
                      </Link>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* ── My Classes column ── */}
          <div className="dash-col">
            <div className="col-head">
              <h2>{en ? 'My classes' : 'صفوفي'}</h2>
              <Link href="/courses" className="link-gold">
                {en ? 'View my courses' : 'عرض دوراتي'} <Icon name="right" />
              </Link>
            </div>

            {loading ? (
              <div
                className="card pad"
                style={{ textAlign: 'center', color: 'var(--ink-3)', fontSize: 14 }}
              >
                {en ? 'Loading your classes…' : 'جارٍ تحميل صفوفك…'}
              </div>
            ) : enrollments.length === 0 ? (
              <div className="card pad" style={{ textAlign: 'center' }}>
                <p style={{ color: 'var(--ink-3)', fontSize: 14, marginBottom: 14 }}>
                  {error
                    ? en
                      ? 'Could not confirm your classes. Retry above.'
                      : 'تعذر تأكيد صفوفك. أعد المحاولة أعلاه.'
                    : en
                      ? 'No courses assigned yet. Your parent can contact the academy to enroll you.'
                      : 'لا توجد دورة معيّنة لك بعد. يتواصل ولي أمرك مع الأكاديمية لتسجيلك.'}
                </p>
                <Link href="/courses" className="btn btn-gold btn-sm">
                  {en ? 'View my courses' : 'عرض دوراتي'}
                </Link>
              </div>
            ) : (
              enrollments.map((enrollment, idx) => {
                const { course } = enrollment;
                return (
                  <div
                    key={enrollment.id}
                    className={`class-card card${enrollment.isLive ? ' live' : ''}`}
                  >
                    {enrollment.isLive && (
                      <div className="cc-badge">
                        <span className="badge-live">
                          <span className="dot"></span> {en ? 'Live now' : 'مباشرة الآن'}
                        </span>
                      </div>
                    )}
                    <div className="cc-body">
                      <div className={`cc-thumb ${THUMBS[idx % THUMBS.length]}`}>
                        <span className="ar">{course.title.slice(0, 3)}</span>
                      </div>
                      <div className="cc-info">
                        <div className="cc-title ar">{course.title}</div>
                        <div className="cc-en">
                          {en ? 'Ages' : 'الأعمار'} {course.ageGroup}
                        </div>
                        <div className="cc-meta">
                          <span className="avatar" style={{ width: 24, height: 24 }}>
                            {course.teacherName.charAt(0)}
                          </span>
                          {course.teacherName}
                        </div>
                      </div>
                      <div className="student-class-actions">
                        <Link
                          href={`/courses/${course.id}/lessons`}
                          className="btn btn-sm btn-outline"
                        >
                          {en ? 'Course materials' : 'مواد الدورة'}
                        </Link>
                        {enrollment.isLive ? (
                          <button
                            className="btn btn-gold btn-sm"
                            onClick={() => handleJoinClass(course.id)}
                            disabled={loading}
                          >
                            {en ? 'Prepare and join class' : 'تجهيز ودخول الحصة'}
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                            >
                              <path d="M5 12h14M13 6l6 6-6 6" />
                            </svg>
                          </button>
                        ) : (
                          <span className="cc-soon">
                            {upcomingSessions.some((session) => session.course.id === course.id)
                              ? en
                                ? 'Class has not started'
                                : 'الحصة لم تبدأ بعد'
                              : en
                                ? 'No new date'
                                : 'لا يوجد موعد جديد'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* ── Side column ── */}
          <div className="dash-col">
            <div id="student-agenda" className="card pad">
              <div className="col-head sm">
                <h3>{en ? 'Upcoming classes' : 'الحصص القادمة'}</h3>
              </div>
              {upcomingSessions.length === 0 ? (
                <p style={{ fontSize: 14, color: 'var(--ink-3)' }}>
                  {loading
                    ? en
                      ? 'Loading your schedule…'
                      : 'جارٍ تحميل مواعيدك…'
                    : error
                      ? en
                        ? 'Could not confirm your schedule. Retry above.'
                        : 'تعذر تأكيد المواعيد. أعد المحاولة أعلاه.'
                      : en
                        ? 'Your teacher has not scheduled another class yet. Materials are available in My classes.'
                        : 'لم يحدد المعلم موعدًا جديدًا بعد. مواد دورتك متاحة في صفوفك.'}
                </p>
              ) : (
                <ul className="agenda">
                  {upcomingSessions.map((session) => {
                    const dt = new Date(session.scheduledAt);
                    return (
                      <li key={session.id}>
                        <span className="ag-time">
                          {dt.toLocaleDateString(language, { month: 'short', day: 'numeric' })}
                          <br />
                          {dt.toLocaleTimeString(language, { hour: 'numeric', minute: '2-digit' })}
                        </span>
                        <div>
                          <b>{session.title}</b>
                          <span>
                            {session.course.title} · {session.teacherName} ·{' '}
                            {session.durationMinutes} {en ? 'minutes' : 'دقيقة'}
                          </span>
                          <AddToCalendar english={en} session={session} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <details
              className="student-progress card"
              open={showProgress}
              onToggle={(event) => setShowProgress(event.currentTarget.open)}
            >
              <summary>
                {en ? 'My progress and achievements' : 'تقدمي وإنجازاتي'}{' '}
                <small>
                  {en ? 'Badges, performance and attendance' : 'الأوسمة والأداء والحضور'}
                </small>
              </summary>
              {showProgress && (
                <div className="student-progress-content">
                  <div className="card pad">
                    <div className="col-head sm">
                      <h3>{en ? 'My badges' : 'أوسمتي'}</h3>
                    </div>
                    <div className="badge-grid">
                      {stats?.badges?.length ? (
                        stats.badges.map((badge) => (
                          <div key={badge.name} className="bg-item">
                            <div className="bg-ic">
                              <Icon name="star" />
                            </div>
                            <span title={badge.description}>{badge.name}</span>
                          </div>
                        ))
                      ) : (
                        <p className="muted">
                          {en
                            ? 'Get a perfect quiz score to earn your first badge.'
                            : 'أكمل اختبارًا بدرجة كاملة لتحصل على أول وسام.'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="card pad">
                    <div className="col-head sm">
                      <h3>{en ? 'Streak' : 'المواظبة'}</h3>
                      <span className="pill">
                        <Icon name="flame" /> {streak} {en ? 'days' : 'أيام'}
                      </span>
                    </div>
                    <div className="streak-week">
                      {last7Days.map((d, i) => (
                        <div
                          key={i}
                          className={`sw-day${d.attended ? ' done' : ''}${d.isToday ? ' today' : ''}`}
                        >
                          <i></i>
                          <span>{d.letter}</span>
                        </div>
                      ))}
                    </div>
                    <p className="streak-note">
                      {streak > 0 ? (
                        <>
                          <Icon name="flame" /> {en ? 'Streak of' : 'مواظبة'} {streak}{' '}
                          {en ? 'days. Keep going!' : 'أيام، واصل التقدّم!'}
                        </>
                      ) : en ? (
                        'Attend a class to start your streak.'
                      ) : (
                        'احضر حصة لتبدأ سلسلة مواظبتك.'
                      )}
                    </p>
                  </div>

                  {/* ── Quiz performance (LineChart) ── */}
                  <div className="card pad">
                    <div className="col-head sm">
                      <h3>{en ? 'Quiz performance' : 'أداء الاختبارات'}</h3>
                    </div>
                    {quizChart.length === 0 ? (
                      <p style={{ fontSize: 14, color: 'var(--ink-3)' }}>
                        {en ? 'No quiz results yet.' : 'لا توجد نتائج اختبارات بعد.'}
                      </p>
                    ) : (
                      <ResponsiveContainer width="100%" height={200}>
                        <LineChart
                          data={quizChart}
                          margin={{ top: 8, right: 10, bottom: 0, left: -18 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="score"
                            stroke="#C9922A"
                            strokeWidth={2}
                            dot={{ r: 3 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  {/* ── Lesson progress by course (BarChart) ── */}
                  <div className="card pad">
                    <div className="col-head sm">
                      <h3>{en ? 'Course progress' : 'التقدّم في الدورات'}</h3>
                    </div>
                    {courseChart.length === 0 ? (
                      <p style={{ fontSize: 14, color: 'var(--ink-3)' }}>
                        {en ? 'No progress data yet.' : 'لا توجد بيانات تقدّم بعد.'}
                      </p>
                    ) : (
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart
                          data={courseChart}
                          margin={{ top: 8, right: 10, bottom: 0, left: -18 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar
                            dataKey="total"
                            fill="#1B3A6B"
                            fillOpacity={0.3}
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar dataKey="completed" fill="#C9922A" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>

                  {/* ── Recent attendance (BarChart, green = attended / red = missed) ── */}
                  <div className="card pad">
                    <div className="col-head sm">
                      <h3>{en ? 'Recent attendance' : 'الحضور الأخير'}</h3>
                    </div>
                    {attendanceChart.length === 0 ? (
                      <p style={{ fontSize: 14, color: 'var(--ink-3)' }}>
                        {en ? 'No attendance data yet.' : 'لا توجد بيانات حضور بعد.'}
                      </p>
                    ) : (
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart
                          data={attendanceChart}
                          margin={{ top: 8, right: 10, bottom: 0, left: -18 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                          <YAxis
                            domain={[0, 1]}
                            ticks={[0, 1]}
                            allowDecimals={false}
                            tick={{ fontSize: 11 }}
                          />
                          <Tooltip />
                          <Bar dataKey="attended" radius={[4, 4, 0, 0]}>
                            {attendanceChart.map((d, i) => (
                              <Cell key={i} fill={d.attended ? '#2f8f5b' : '#dc2626'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              )}
            </details>

            {/* ── Quiz results feed ── */}
            <div className="card pad">
              <div className="col-head sm">
                <h3>{en ? 'Quiz results' : 'نتائج الاختبارات'}</h3>
              </div>
              {quizResults.length === 0 ? (
                <p style={{ fontSize: 14, color: 'var(--ink-3)' }}>
                  {en ? 'You have not completed a quiz yet.' : 'لم تُكمل اختبارًا بعد.'}
                </p>
              ) : (
                <ul className="feed">
                  {quizResults.map((r) => {
                    const dotStyle =
                      r.status === 'PENDING_REVIEW'
                        ? { background: '#d97706' }
                        : !r.passed
                          ? { background: '#dc2626' }
                          : undefined;
                    const feedbacks = r.answers.filter((a) => a.feedback);
                    return (
                      <li key={r.id}>
                        <span
                          className={`fd-dot ${r.status === 'COMPLETE' && r.passed ? 'ok' : ''}`}
                          style={dotStyle}
                        ></span>
                        <div>
                          <b>{r.quizTitle}</b> — {r.courseTitle}
                          <br />
                          <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>
                            {r.status === 'PENDING_REVIEW' ? (
                              <>
                                <Icon name="clock" />{' '}
                                {en ? 'Awaiting teacher review ·' : 'بانتظار مراجعة المعلم ·'}{' '}
                                {r.score}
                                {en ? '% so far' : '% حتى الآن'}
                              </>
                            ) : (
                              <>
                                {en ? 'Score:' : 'الدرجة:'} {r.score}% ·{' '}
                                {r.passed
                                  ? en
                                    ? 'Passed'
                                    : 'ناجح'
                                  : en
                                    ? 'Needs review'
                                    : 'يحتاج مراجعة'}
                              </>
                            )}
                          </span>
                          {feedbacks.length > 0 && (
                            <ul
                              style={{
                                marginTop: 4,
                                paddingLeft: 16,
                                fontSize: 12,
                                color: 'var(--ink-3)',
                              }}
                            >
                              {feedbacks.map((a) => (
                                <li key={a.questionId}>
                                  <b>{a.text}:</b> {a.pointsAwarded}/{a.points} — {a.feedback}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
