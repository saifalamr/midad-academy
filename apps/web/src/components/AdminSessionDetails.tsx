'use client';
import { useAdminLabels } from '@/components/admin/admin-labels';
import { PopupNotice } from '@/components/FeedbackProvider';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { API_URL } from '@/lib/config';
import './admin-session-details.css';
type Visit = {
  id: string;
  joinedAt: string | null;
  leftAt: string | null;
  exitSource: string | null;
};
type Activity = {
  hasJoined: boolean;
  present: boolean | null;
  firstJoinedAt: string | null;
  lastLeftAt: string | null;
  entryCount: number;
  visits: Visit[];
};
type Detail = {
  id: string;
  courseId: string;
  title: string;
  courseTitle: string;
  timeZone: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  startedAt: string | null;
  endedAt: string | null;
  livePresenceAvailable: boolean;
  snapshotAt: string | null;
  teacher: Activity & { name: string };
  students: (Activity & { id: string; name: string; username: string | null })[];
  summary: { registered: number; attended: number; present: number | null; notJoined: number };
};
const labels: Record<string, string> = {
  SCHEDULED: 'مجدولة',
  LIVE: 'مباشرة الآن',
  COMPLETED: 'منتهية',
  CANCELLED: 'ملغاة',
};
function attendanceLabel(person: Activity, live: boolean) {
  return person.present === true
    ? 'داخل الحصة الآن'
    : live && person.present === null
      ? person.hasJoined
        ? 'دخل سابقًا · الاتصال الحالي غير مؤكد'
        : 'لا يوجد سجل دخول · الاتصال الحالي غير مؤكد'
      : person.hasJoined
        ? 'سُجّل دخوله'
        : 'لم يُسجّل دخوله';
}
export default function AdminSessionDetails({ sessionId }: { sessionId: string }) {
  const { errorText, ui, dir, language, number } = useAdminLabels();
  const [data, setData] = useState<Detail>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let reading = false;
    async function read() {
      if (reading || document.hidden) return;
      reading = true;
      try {
        const response = await fetch(`${API_URL}/api/admin/sessions/${sessionId}/details`, {
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token')}`,
          },
        });
        const json = await response.json();
        if (!response.ok) throw Error(json.error);
        if (!controller.signal.aborted) {
          setData(json.data);
          setError('');
        }
      } catch (e) {
        if (!controller.signal.aborted) setError((e as Error).message || 'تعذر تحميل الحصة');
      } finally {
        reading = false;
      }
    }
    void read();
    const timer = setInterval(() => void read(), 15000);
    const visible = () => {
      if (!document.hidden) void read();
    };
    document.addEventListener('visibilitychange', visible);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [sessionId, retry]);
  const date = (value: string | null) =>
    value ? new Date(value).toLocaleString(language, { timeZone: data?.timeZone }) : ui('غير مسجل');
  function history(person: Activity) {
    return (
      <details className="session-visit-history">
        <summary>{ui("سجل الدخول والخروج (")}{number(person.entryCount)})</summary>
        {person.visits.length ? (
          <ol>
            {person.visits.map((visit) => (
              <li key={visit.id}>
                <p>{ui("الدخول:")} {date(visit.joinedAt)}</p>
                <p>
                  {visit.exitSource === 'OBSERVED'
                    ? ui('رُصد الخروج:')
                    : visit.exitSource === 'SESSION_END'
                      ? ui('إغلاق بنهاية الحصة:')
                      : ui('الخروج:')}{' '}
                  {visit.leftAt
                    ? date(visit.leftAt)
                    : data?.status === 'LIVE'
                      ? ui('لم يسجّل خروجًا بعد')
                      : ui('غير مسجل')}
                </p>
                {visit.exitSource === 'OBSERVED' && (
                  <small>{ui("وقت الرصد تقريبي؛ قد يكون الخروج قبل هذا الوقت.")}</small>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <p>
            {person.hasJoined
              ? ui('يوجد سجل حضور سابق، دون تفاصيل اتصال محفوظة.')
              : ui('لا يوجد دخول مسجّل.')}
          </p>
        )}
      </details>
    );
  }
  return (
    <main className="admin-session-page" dir={dir}>
      <Link
        className="btn btn-outline"
        href={data ? `/admin?section=courses&course=${data.courseId}` : '/admin?section=courses'}
      >
        {ui("العودة إلى مواعيد الدورة")}
      </Link>
      <header>
        <span className="tag">{ui("متابعة الحصص")}</span>
        <h1>{data?.title || ui('تفاصيل الحصة')}</h1>
        {data && (
          <p>
            {data.courseTitle} · {ui(labels[data.status] || data.status)}
          </p>
        )}
      </header>
      {!data && !error && <p role="status">{ui("جارٍ تحميل بيانات الحصة…")}</p>}
      {error && (
        <PopupNotice role="alert" className="session-detail-error">
          {errorText(error)}{' '}
          <button className="btn btn-outline" onClick={() => setRetry((n) => n + 1)}>
            {ui("إعادة المحاولة")}
          </button>
        </PopupNotice>
      )}
      {data && (
        <>
          <section className="session-detail-card" aria-label={ui("موعد الحصة")}>
            <h2>{ui("موعد الحصة")}</h2>
            <dl className="session-detail-metadata">
              <div>
                <dt>{ui("الموعد المحدد")}</dt>
                <dd>{date(data.scheduledAt)}</dd>
              </div>
              <div>
                <dt>{ui("المدة")}</dt>
                <dd>{number(data.durationMinutes)} {ui("دقيقة")}</dd>
              </div>
              <div>
                <dt>{ui("بداية الحصة من المعلم")}</dt>
                <dd>{date(data.startedAt)}</dd>
              </div>
              <div>
                <dt>{ui("نهاية الحصة")}</dt>
                <dd>{date(data.endedAt)}</dd>
              </div>
            </dl>
            <p>
              {ui("الأوقات حسب منطقة الدورة:")} <span dir="ltr">{data.timeZone}</span>.
            </p>
            <div className="session-detail-actions">
              <Link className="btn btn-outline" href={`/admin/sessions/${data.id}/materials`}>
                {ui("مواد الحصة")}
              </Link>
              <Link className="btn btn-outline" href={`/admin/sessions/${data.id}/homework`}>
                {ui("واجب الحصة")}
              </Link>
              {data.status === 'LIVE' && (
                <Link className="btn btn-gold" href={`/classroom/${data.courseId}`}>
                  {ui("مراقبة الحصة")}
                </Link>
              )}
            </div>
          </section>
          {data.status === 'LIVE' && !data.livePresenceAvailable && (
            <PopupNotice role="alert" className="session-detail-error">
              {ui("تعذر التأكد من المتصلين الآن. نعرض سجل الدخول المحفوظ؛ هذا لا يعني أن المعلم أو الطلاب غائبون.")}
            </PopupNotice>
          )}
          <section className="session-attendance-counts" aria-label={ui("ملخص حضور الطلاب")}>
            <article>
              <b>{number(data.summary.registered)}</b>
              <span>{ui("طلاب الحصة")}</span>
            </article>
            <article>
              <b>{number(data.summary.attended)}</b>
              <span>{ui("سُجّل دخولهم")}</span>
            </article>
            <article>
              <b>{data.summary.present ?? '—'}</b>
              <span>{ui("داخل الحصة الآن")}</span>
            </article>
            <article>
              <b>{data.summary.notJoined}</b>
              <span>{ui("لم يُسجّل دخولهم")}</span>
            </article>
          </section>
          <section className="session-detail-card" aria-label={ui("حضور المعلم")}>
            <h2>{ui("المعلم ·")} {data.teacher.name}</h2>
            <b className={`session-presence ${data.teacher.present === true ? 'present' : ''}`}>
              {ui(attendanceLabel(data.teacher, data.status === 'LIVE'))}
            </b>
            {data.startedAt && !data.teacher.hasJoined && (
              <p>{ui("بدأ المعلم الحصة، لكن لم يُسجّل دخوله إلى المكالمة بعد.")}</p>
            )}
            <p>{ui("أول دخول:")} {date(data.teacher.firstJoinedAt)}</p>
            {history(data.teacher)}
          </section>
          <section aria-label={ui("حضور الطلاب")}>
            <h2>{ui("طلاب الحصة")}</h2>
            {!data.students.length && <p>{ui("لا يوجد طلاب في سجل هذه الحصة.")}</p>}
            <div className="session-students-grid">
              {data.students.map((student) => (
                <article
                  className="session-detail-card"
                  key={student.id}
                  aria-label={`${ui("حضور")} ${student.name}`}
                >
                  <h3>{student.name}</h3>
                  {student.username && <p dir="ltr">{student.username}</p>}
                  <b className={`session-presence ${student.present === true ? 'present' : ''}`}>
                    {ui(attendanceLabel(student, data.status === 'LIVE'))}
                  </b>
                  <p>{ui("أول دخول:")} {date(student.firstJoinedAt)}</p>
                  {history(student)}
                </article>
              ))}
            </div>
          </section>
          <p className="session-detail-footnote">
            {ui("يُسجّل الدخول بعد تأكيد الاتصال من خدمة المكالمة، وليس بمجرد الضغط على الزر. تتحدث الصفحة كل ١٥ ثانية. قد لا تتوفر تفاصيل الدخول والخروج للحصص السابقة.")}
          </p>
        </>
      )}
    </main>
  );
}
