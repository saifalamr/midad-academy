'use client';
import { formatNumber } from '@/components/shared/locale';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { PopupNotice } from '@/components/FeedbackProvider';
import '@/components/course-times.css';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { API_URL } from '@/lib/config';
import { useAuth } from '@/components/AuthProvider';
import { enrollmentError } from '@/lib/enrollment-errors';
import { courseInquiryUrl, courseMonth, sessionDate } from '@/lib/academy-contact';
import Icon from '@/components/Icon';
import './courses.css';
type Course = {
  id: string;
  title: string;
  description: string;
  ageGroup: string;
  price: number;
  currency: string;
  month: string | null;
  teacherName: string;
  availableSeats: number;
  timeZone: string;
  sessions: { scheduledAt: string; durationMinutes: number }[];
};
export default function CoursesPage() {
  const { english: en, language, dir } = useLanguage();
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [age, setAge] = useState('All');
  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/api/courses/browse`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token')}`,
      },
      cache: 'no-store',
    })
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        return j.data;
      })
      .then((d) => {
        if (active) setCourses(d);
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
  const ageGroups = [...new Set(courses.map((course) => course.ageGroup))].sort(
    (first, second) => Number(first.split(/[–-]/)[0]) - Number(second.split(/[–-]/)[0])
  );
  const filtered = courses.filter(
    (c) =>
      (age === 'All' || c.ageGroup === age) &&
      `${c.title} ${c.description}`.toLowerCase().includes(search.toLowerCase())
  );
  return (
    <main
      className={`wrap${user?.role === 'ADMIN' ? ' admin-courses-page' : ''}`}
      style={{ padding: '32px 24px' }}
      dir={dir}
    >
      <span className="eyebrow">
        {en ? 'Monthly courses' : 'MONTHLY COURSES · الدورات الشهرية'}
      </span>
      <h1 className="sec-h2">
        {user?.role === 'STUDENT'
          ? en
            ? 'My enrolled courses'
            : 'دوراتي المسجل فيها'
          : en
            ? 'Monthly courses'
            : 'الدورات الشهرية'}
      </h1>
      <p className="sec-sub">
        {user?.role === 'PARENT'
          ? en
            ? 'Choose a course and submit a request from your account. You can check the decision here.'
            : 'اختر الدورة وأرسل طلب التسجيل من حسابك؛ ستصلك حالة الاعتماد داخل الموقع.'
          : en
            ? 'The academy manages courses, teachers and schedules.'
            : 'الدورات والمعلمون والمواعيد تنظّمها إدارة الأكاديمية.'}
      </p>
      <label className="field">
        {en ? 'Search courses' : 'ابحث عن دورة'}
        <input
          className="input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={en ? 'Course name or description' : 'اسم الدورة أو وصفها'}
        />
      </label>
      <div className="age-filter" style={{ marginBottom: 24 }}>
        {['All', ...ageGroups].map((a) => (
          <button key={a} className={`chip-f${age === a ? ' on' : ''}`} onClick={() => setAge(a)}>
            {a === 'All' ? (en ? 'All ages' : 'كل الأعمار') : a}
          </button>
        ))}
      </div>
      {error && (
        <PopupNotice className="auth-error" role="alert">
          {enrollmentError(error, en)}
        </PopupNotice>
      )}
      {loading ? (
        <p role="status">{en ? 'Loading courses…' : 'جارٍ تحميل الدورات…'}</p>
      ) : (
        <div className="course-browser-grid">
          {filtered.map((c, i) => (
            <article className="course card" key={c.id}>
              <div className={`co-thumb th-${(i % 6) + 1}`}>
                <Icon name="book" size={44} />
              </div>
              <div className="pad">
                <span className="tag">
                  {c.month ? courseMonth(c.month, language) : en ? 'Past course' : 'دورة سابقة'}{' '}
                  {en ? '· Ages' : '· الأعمار'} {c.ageGroup} {en ? 'years' : 'سنوات'}
                </span>
                <h3 dir="auto">{c.title}</h3>
                <p dir="auto">{c.description}</p>
                <p>{c.teacherName}</p>
                {user?.role === 'PARENT' && (
                  <div className="course-times">
                    <strong>{en ? 'Upcoming sessions' : 'المواعيد القادمة'}</strong>
                    {c.sessions.length ? (
                      <ul>
                        {c.sessions.map((s) => (
                          <li key={s.scheduledAt}>
                            {sessionDate(s.scheduledAt, c.timeZone, language)} ·{' '}
                            {formatNumber(en ? 'en' : 'ar', s.durationMinutes)}{' '}
                            {en ? 'min' : 'دقيقة'}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p>{en ? 'No upcoming times listed.' : 'لا توجد مواعيد قادمة معروضة.'}</p>
                    )}
                    <small>
                      {en ? 'Time zone' : 'توقيت'} {c.timeZone}
                    </small>
                  </div>
                )}
                {user?.role === 'PARENT' && (
                  <p>
                    {formatNumber(en ? 'en' : 'ar', c.availableSeats)}{' '}
                    {en ? 'open seats ·' : 'مقاعد متاحة ·'}{' '}
                    {new Intl.NumberFormat(language, {
                      style: 'currency',
                      currency: c.currency,
                    }).format(c.price)}{' '}
                    {en ? '/ month' : '/ شهر'}
                  </p>
                )}
                {user?.role === 'PARENT' ? (
                  <div className="flow-actions">
                    <Link
                      className="btn btn-gold"
                      href={`/academy?course=${encodeURIComponent(c.id)}`}
                    >
                      {c.availableSeats > 0
                        ? en
                          ? 'Enroll your child'
                          : 'سجّل طفلك'
                        : en
                          ? 'Full — join the waitlist'
                          : 'مكتملة — الانضمام لقائمة الانتظار'}
                    </Link>
                    <a
                      className="btn btn-outline"
                      href={courseInquiryUrl(c, language)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {en ? 'Ask on WhatsApp' : 'استفسار عبر واتساب'}
                    </a>
                  </div>
                ) : (
                  <Link
                    className="btn btn-gold"
                    href={`/courses/${c.id}/${user?.role === 'ADMIN' ? 'content' : 'lessons'}`}
                  >
                    <Icon name="book" />
                    {user?.role === 'ADMIN'
                      ? en
                        ? 'Manage curriculum'
                        : 'إدارة المنهج'
                      : en
                        ? 'View materials'
                        : 'عرض المواد'}
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {!loading && !error && !filtered.length && (
        <div className="card pad">
          <h2>{en ? 'No courses yet' : 'لا توجد دورات هنا بعد'}</h2>
          <p>
            {user?.role === 'STUDENT'
              ? en
                ? 'Your course will appear when the academy enrolls you with your parent’s help.'
                : 'ستظهر دورتك عندما تسجّلك الإدارة فيها بالتنسيق مع ولي أمرك.'
              : en
                ? 'No courses match your search.'
                : 'لا توجد دورات تطابق البحث.'}
          </p>
        </div>
      )}
    </main>
  );
}
