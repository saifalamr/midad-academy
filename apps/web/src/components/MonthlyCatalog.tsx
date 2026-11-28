'use client';
import '@/components/course-times.css';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { API_URL } from '@/lib/config';
import { courseInquiryUrl, sessionDate } from '@/lib/academy-contact';
import { PopupNotice } from './FeedbackProvider';
type Course = {
  id: string;
  title: string;
  description: string;
  month: string;
  ageGroup: string;
  price: number;
  currency: string;
  teacherName: string;
  availableSeats: number;
  timeZone: string;
  sessions: { scheduledAt: string; durationMinutes: number }[];
};

const arabicDigits = new Intl.NumberFormat('ar-EG-u-nu-arab', { useGrouping: false });
const currencyNames: Record<string, string> = {
  USD: 'دولار أمريكي',
  SAR: 'ريال سعودي',
  EGP: 'جنيه مصري',
  TRY: 'ليرة تركية',
};
const cityNames: Record<string, string> = {
  'Africa/Cairo': 'القاهرة',
  'Europe/Istanbul': 'إسطنبول',
  'Asia/Riyadh': 'الرياض',
  UTC: 'التوقيت العالمي',
};

function courseMonth(value: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return 'دورة شهرية';
  return new Intl.DateTimeFormat('ar-EG-u-nu-arab', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${value}-01T12:00:00Z`));
}

function courseTitle(value: string) {
  return value.split('·').map((part) => part.trim()).find((part) => /[\u0600-\u06ff]/.test(part)) || value;
}

function courseDescription(value: string) {
  if (/[\u0600-\u06ff]/.test(value)) return value;
  if (value.trim() === 'Practice Arabic letters, words and simple sentences with your teacher.')
    return 'يتدرّب طفلك على الحروف والكلمات والجمل العربية البسيطة مع المعلّم.';
  return 'اسأل الأكاديمية عن أهداف الدورة ومحتواها قبل التسجيل.';
}

function coursePrice(price: number, currency: string) {
  if (price === 0) return 'تؤكّدها الأكاديمية قبل التسجيل';
  const amount = new Intl.NumberFormat('ar-EG-u-nu-arab', {
    maximumFractionDigits: 2,
  }).format(price);
  const unit = currencyNames[currency] || new Intl.DisplayNames(['ar'], { type: 'currency' }).of(currency);
  return `${amount} ${unit}`;
}

function courseTimeZone(timeZone: string) {
  if (cityNames[timeZone]) return cityNames[timeZone];
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone,
      timeZoneName: 'longGeneric',
    }).formatToParts(new Date()).find((part) => part.type === 'timeZoneName')?.value || 'المنطقة المحلية';
  } catch {
    return 'المنطقة المحلية';
  }
}

export default function MonthlyCatalog() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [state, setState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setState('loading');
    let active = true;
    fetch(`${API_URL}/api/courses/catalog`)
      .then(async (r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((j) => {
        if (active) {
          setCourses(j.data);
          setState('ready');
        }
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  return (
    <section className="wrap sec" id="monthly-courses" dir="rtl">
      <div className="catalog-intro">
        <span className="eyebrow">الدورات الشهرية</span>
        <h2 className="sec-h2">اختر بداية تناسب طفلك.</h2>
        <p className="sec-sub">
          تصفّح الدورات، ثم أرسل طلب تسجيل طفلك من حساب ولي الأمر. تؤكد الأكاديمية التسجيل بعد
          المراجعة.
        </p>
      </div>
      <div className="catalog-results">
        {state === 'loading' ? (
          <p role="status">جارٍ عرض الدورات…</p>
        ) : state === 'error' ? (
          <PopupNotice>
            تعذر تحميل الدورات الآن.
            <button className="btn btn-outline" onClick={() => setAttempt((a) => a + 1)}>
              إعادة المحاولة
            </button>
          </PopupNotice>
        ) : !courses.length ? (
          <p>سيتم الإعلان عن الدورات الشهرية هنا قريبًا.</p>
        ) : (
          <div className="catalog-grid">
            {courses.map((c) => (
              <article key={c.id} className="card pad catalog-card">
                <span className="tag">
                  {courseMonth(c.month)} · الأعمار{' '}
                  {c.ageGroup.replace(/\d+/g, (age) => arabicDigits.format(Number(age)))} سنوات
                </span>
                <h3 dir="auto">{courseTitle(c.title)}</h3>
                <p>{courseDescription(c.description)}</p>
                <div className="catalog-meta">
                  <span>المعلّم: {c.teacherName}</span>
                  <span>
                    {c.availableSeats > 0
                      ? `المقاعد المتاحة: ${arabicDigits.format(c.availableSeats)}`
                      : 'الدورة مكتملة'}
                  </span>
                </div>
                <p className="catalog-price">
                  <span>الرسوم الشهرية</span>
                  <strong>{coursePrice(c.price, c.currency)}</strong>
                </p>
                <div className="course-times">
                  <strong>المواعيد القادمة</strong>
                  {c.sessions.length ? (
                    <ul>
                      {c.sessions.map((s) => (
                        <li key={s.scheduledAt}>
                          {sessionDate(s.scheduledAt, c.timeZone)} · {s.durationMinutes} دقيقة
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>تحدد الأكاديمية المواعيد قريبًا.</p>
                  )}
                  {c.sessions.length > 0 && <small>بتوقيت {courseTimeZone(c.timeZone)}</small>}
                </div>
                <div className="catalog-actions">
                  <Link
                    className="btn btn-gold"
                    href={`/academy?course=${encodeURIComponent(c.id)}`}
                  >
                    {c.availableSeats > 0 ? 'سجّل طفلك' : 'انضم لقائمة الانتظار'}
                  </Link>
                  <a
                    className="catalog-question"
                    href={courseInquiryUrl({
                      ...c,
                      title: courseTitle(c.title),
                      monthDisplayName: courseMonth(c.month),
                      timeZoneDisplayName: courseTimeZone(c.timeZone),
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    استفسار عن الدورة
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
