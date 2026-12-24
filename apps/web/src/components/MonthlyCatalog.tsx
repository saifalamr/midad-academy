'use client';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { formatDate, formatNumber, type Language } from './shared/locale';
import { homeMessages } from '@/components/homeMessages';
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

function courseMonth(value: string, language: Language) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return homeMessages[language].monthFallback;
  return formatDate(language, new Date(`${value}-01T12:00:00Z`), {
    month: 'long',
    numberingSystem: language === 'ar' ? 'arab' : 'latn',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function courseTitle(value: string, language: Language) {
  if (language === 'en')
    return (
      value
        .split('·')
        .map((part) => part.trim())
        .find((part) => /^[A-Za-z]/.test(part)) || value
    );
  return (
    value
      .split('·')
      .map((part) => part.trim())
      .find((part) => /[\u0600-\u06ff]/.test(part)) || value
  );
}

function courseDescription(value: string, language: Language) {
  if (language === 'en') return value || homeMessages.en.aboutCourse;
  if (/[\u0600-\u06ff]/.test(value)) return value;
  if (value.trim() === 'Practice Arabic letters, words and simple sentences with your teacher.')
    return 'يتدرّب طفلك على الحروف والكلمات والجمل العربية البسيطة مع المعلّم.';
  return homeMessages.ar.aboutCourse;
}

function coursePrice(price: number, currency: string, language: Language) {
  if (price === 0) return homeMessages[language].priceFallback;
  if (language === 'en') return formatNumber(language, price, { style: 'currency', currency });
  const amount = new Intl.NumberFormat('ar-EG-u-nu-arab', {
    maximumFractionDigits: 2,
  }).format(price);
  const unit =
    currencyNames[currency] || new Intl.DisplayNames(['ar'], { type: 'currency' }).of(currency);
  return `${amount} ${unit}`;
}

function courseTimeZone(timeZone: string, language: Language) {
  if (language === 'en')
    return timeZone.split('/').pop()?.replaceAll('_', ' ') || homeMessages.en.localZone;
  if (cityNames[timeZone]) return cityNames[timeZone];
  try {
    return (
      new Intl.DateTimeFormat('ar-EG', {
        timeZone,
        timeZoneName: 'longGeneric',
      })
        .formatToParts(new Date())
        .find((part) => part.type === 'timeZoneName')?.value || homeMessages.ar.localZone
    );
  } catch {
    return homeMessages.ar.localZone;
  }
}

export default function MonthlyCatalog() {
  const { language, dir } = useLanguage();
  const copy = homeMessages[language];
  const number = (value: number) => formatNumber(language, value, { useGrouping: false });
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
    <section className="wrap sec" id="monthly-courses" dir={dir}>
      <div className="catalog-intro">
        <span className="eyebrow">{copy.monthly}</span>
        <h2 className="sec-h2">{copy.monthlyTitle}</h2>
        <p className="sec-sub">{copy.monthlyBody}</p>
      </div>
      <div className="catalog-results">
        {state === 'loading' ? (
          <p role="status">{copy.loading}</p>
        ) : state === 'error' ? (
          <PopupNotice>
            {copy.error}
            <button className="btn btn-outline" onClick={() => setAttempt((a) => a + 1)}>
              {copy.retry}
            </button>
          </PopupNotice>
        ) : !courses.length ? (
          <p>{copy.empty}</p>
        ) : (
          <div className="catalog-grid">
            {courses.map((c) => (
              <article key={c.id} className="card pad catalog-card">
                <span className="tag">
                  {courseMonth(c.month, language)} · {copy.ages}{' '}
                  {c.ageGroup.replace(/\d+/g, (age) => number(Number(age)))} {copy.years}
                </span>
                <h3 dir="auto">{courseTitle(c.title, language)}</h3>
                <p dir="auto">{courseDescription(c.description, language)}</p>
                <div className="catalog-meta">
                  <span>
                    {copy.teacher} <bdi>{c.teacherName}</bdi>
                  </span>
                  <span>
                    {c.availableSeats > 0
                      ? `${copy.seats}: ${number(c.availableSeats)}`
                      : copy.full}
                  </span>
                </div>
                <p className="catalog-price">
                  <span>{copy.fee}</span>
                  <strong>{coursePrice(c.price, c.currency, language)}</strong>
                </p>
                <div className="course-times">
                  <strong>{copy.upcoming}</strong>
                  {c.sessions.length ? (
                    <ul>
                      {c.sessions.map((s) => (
                        <li key={s.scheduledAt}>
                          {sessionDate(s.scheduledAt, c.timeZone, language)} ·{' '}
                          {number(s.durationMinutes)} {copy.minutes}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>{copy.noSchedule}</p>
                  )}
                  {c.sessions.length > 0 && (
                    <small>
                      {copy.zone} {courseTimeZone(c.timeZone, language)}
                    </small>
                  )}
                </div>
                <div className="catalog-actions">
                  <Link
                    className="btn btn-gold"
                    href={`/academy?course=${encodeURIComponent(c.id)}`}
                  >
                    {c.availableSeats > 0 ? copy.enroll : copy.waitlist}
                  </Link>
                  <a
                    className="catalog-question"
                    href={courseInquiryUrl(
                      {
                        ...c,
                        title: courseTitle(c.title, language),
                        monthDisplayName: courseMonth(c.month, language),
                        timeZoneDisplayName: courseTimeZone(c.timeZone, language),
                      },
                      language
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {copy.inquire}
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
