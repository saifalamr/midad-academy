'use client';
import { teacherError, localizeTeacher } from '@/components/teacher/teacher-localization';
import { useStudentLanguage } from '@/components/student-stitch/localization';
import { PopupNotice } from '@/components/FeedbackProvider';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { API_URL } from '@/lib/config';
import { useAuth } from '@/components/AuthProvider';
import Icon from '@/components/Icon';
type Course = {
  id: string;
  title: string;
  description: string;
  month: string | null;
  ageGroup: string;
  _count: { enrollments: number };
};
type Session = {
  id: string;
  courseId: string;
  title: string;
  scheduledAt: string;
  status: string;
  course: { title: string };
};
async function api(path: string, method = 'GET') {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token')}`,
    },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'تعذر تحميل البيانات');
  return json.data;
}
export default function TeacherDashboard() {
  const english = useStudentLanguage();
  const { user } = useAuth();
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState('');
  useEffect(() => {
    let active = true;
    Promise.all([api('/api/courses'), api('/api/sessions/upcoming')])
      .then(([c, s]) => {
        if (active) {
          setCourses(c);
          setSessions(s);
        }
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
  async function start(s: Session) {
    if (starting) return;
    setStarting(s.id);
    setError('');
    try {
      if (s.status !== 'LIVE') await api(`/api/sessions/${s.id}/start`, 'PATCH');
      router.push(`/classroom/${s.courseId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر فتح الحصة');
      setStarting('');
    }
  }
  const nextSession = sessions.find((session) => session.status === 'LIVE') ?? sessions[0];
  return localizeTeacher(
    <main className="wrap teacher-home" dir="rtl">
      <header className="dash-head">
        <div>
          <p className="dh-hi">
            أهلاً، <b><bdi dir="auto">{user?.name}</bdi></b>
          </p>
          <h1 className="dh-title">ما التالي في حصصك؟</h1>
          <p>الحصة الأقرب أولًا. أدوات التحضير والمتابعة متاحة تحتها.</p>
        </div>
      </header>
      <Link className="btn btn-outline max-w-full whitespace-normal text-center" href="/placement/manage">مراجعة تقييمات المستوى المسندة إليك</Link>
      {error && (
        <PopupNotice className="auth-error" role="alert">
          {teacherError(error, english)}
        </PopupNotice>
      )}
      {loading ? (
        <p role="status">جارٍ تحميل دوراتك…</p>
      ) : (
        <>
          {nextSession ? (
            <section className="card pad teacher-next">
              <span className="pill">
                {nextSession.status === 'LIVE' ? 'مباشرة الآن' : 'حصتك القادمة'}
              </span>
              <h2><bdi dir="auto">{nextSession.title}</bdi></h2>
              <p>
                <bdi dir="auto">{nextSession.course.title}</bdi> ·{' '}
                {new Date(nextSession.scheduledAt).toLocaleString(english ? 'en' : 'ar', {
                  dateStyle: 'full',
                  timeStyle: 'short',
                })}
              </p>
              <button
                className="btn btn-gold"
                disabled={!!starting}
                onClick={() => void start(nextSession)}
              >
                {starting === nextSession.id
                  ? 'جارٍ فتح الحصة…'
                  : nextSession.status === 'LIVE'
                    ? 'العودة للحصة'
                    : 'بدء الحصة'}
              </button>
              <details className="teacher-session-tools">
                <summary>تحضير هذه الحصة</summary>
                <div className="learning-actions">
                  <Link
                    className="btn btn-outline btn-sm"
                    href={`/teacher/sessions/${nextSession.id}/materials`}
                  >
                    خطة الحصة والمواد
                  </Link>
                  <Link
                    className="btn btn-outline btn-sm"
                    href={`/sessions/${nextSession.id}/writing`}
                  >
                    تمارين الكتابة
                  </Link>
                </div>
              </details>
            </section>
          ) : (
            <section className="card pad teacher-next">
              <h2>لا توجد حصة قادمة بعد</h2>
              <p>ستظهر هنا عندما تحدد الإدارة الموعد. تستطيع متابعة الواجبات والتقارير الآن.</p>
              <Link className="btn btn-gold" href="/teacher/homework">
                تصحيح الواجبات
              </Link>
            </section>
          )}
          <nav className="teacher-quick-links" aria-label="أدوات المعلم">
            <Link href="/teacher/reports">
              <Icon name="edit" /> تقارير الحصص
            </Link>
            <Link href="/teacher/review-answers">
              <Icon name="edit" /> مراجعة الإجابات
            </Link>
            <Link href="/teacher/students">
              <Icon name="graduate" /> الطلاب
            </Link>
            <Link href="/teacher/placement"><Icon name="edit" /> تقييمات تحديد المستوى</Link>
            <Link href="/teacher/handwriting"><Icon name="edit" /> تقييم الخط والكتابة</Link>
            <Link href="/teacher/attendance"><Icon name="edit" /> إدارة الحضور والغياب</Link>
            <Link href="/teacher/progress-reports"><Icon name="edit" /> تقارير تقدم الطلاب</Link>
            <Link href="/teacher/communication"><Icon name="edit" /> التواصل مع أولياء الأمور</Link>
            <Link href="/teacher/notifications"><Icon name="edit" /> الإشعارات</Link>
            <Link href="/teacher/security"><Icon name="edit" /> أمان الحساب</Link>
          </nav>
          {sessions.length > 1 && (
            <details className="card pad teacher-more-sessions">
              <summary>بقية الحصص القادمة ({sessions.length - 1})</summary>
              {sessions
                .filter((s) => s.id !== nextSession?.id)
                .map((s) => (
                  <div className="teacher-session-row" key={s.id}>
                    <div>
                      <b><bdi dir="auto">{s.title}</bdi></b>
                      <p>
                        <bdi dir="auto">{s.course.title}</bdi> · {new Date(s.scheduledAt).toLocaleString(english ? 'en' : 'ar')}
                      </p>
                    </div>
                    <button
                      className="btn btn-outline btn-sm"
                      disabled={!!starting}
                      onClick={() => void start(s)}
                    >
                      {starting === s.id
                        ? 'جارٍ فتح الحصة…'
                        : s.status === 'LIVE'
                          ? 'العودة للحصة'
                          : 'بدء الحصة'}
                    </button>
                    <Link href={`/teacher/sessions/${s.id}/materials`}>خطة الحصة والمواد</Link>
                    <Link href={`/sessions/${s.id}/writing`}>تمارين الكتابة</Link>
                  </div>
                ))}
            </details>
          )}
          <div className="col-head">
            <h2>الدورات الشهرية ({courses.length})</h2>
          </div>
          <div className="teacher-course-grid">
            {courses.map((c) => (
              <article className="card pad teacher-course" key={c.id}>
                <span className="tag">
                  {c.month || 'دورة سابقة'} · الأعمار {c.ageGroup}
                </span>
                <h3><bdi dir="auto">{c.title}</bdi></h3>
                <p><bdi dir="auto">{c.description}</bdi></p>
                <p>{c._count.enrollments} طلاب مسجلين</p>
                <Link className="btn btn-outline" href={`/courses/${c.id}/lessons`}>
                  <Icon name="book" /> عرض المنهج
                </Link>
              </article>
            ))}
          </div>
          {!courses.length && (
            <section className="card pad">
              <h2>لا توجد دورات معيّنة لك بعد</h2>
              <p>ستظهر دورتك هنا بمجرد أن تعيّنها الإدارة لك.</p>
            </section>
          )}
        </>
      )}
    </main>,
    english
  );
}
