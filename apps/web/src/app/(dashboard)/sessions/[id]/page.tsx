'use client';
import { useClassroomLabels } from '@/components/classroom-labels';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { PopupNotice, showPopup } from '@/components/FeedbackProvider';
import {
  academyApi as api,
  enrollmentStatus,
  localTime,
  type Course,
} from '@/lib/academy-workflow';
import { academyContactUrl, sessionDate } from '@/lib/academy-contact';
import { performanceLabels, homeworkLabels, type Report } from '@/lib/session-reports';
import '@/components/academy-workflow.css';
type Detail = {
  id: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  updatedAt: string;
  changeReason: string | null;
  makeupForId: string | null;
  makeups: { id: string; scheduledAt: string; status: string }[];
  course: Pick<Course, 'id' | 'title' | 'timeZone' | 'month'>;
  teacherName: string;
  notificationReceipts?: {
    id: string;
    title: string;
    createdAt: string;
    readAt: string | null;
    user: { name: string; role: string };
  }[];
  materials: { title: string; type: string }[];
  canJoin: boolean;
  observer: boolean;
  students: {
    id: string;
    name: string;
    attended: boolean;
    report: Report | null;
    homework: {
      title: string;
      submission: { submittedAt: string; publishedAt: string | null } | null;
    } | null;
    assessment: string | null;
  }[];
};
export default function SessionWorkspace({ params }: { params: Promise<{ id: string }> }) {
  const { ui, dir, english, language, problem, count } = useClassroomLabels();
  const { id } = use(params);
  const { user } = useAuth();
  const [data, setData] = useState<Detail | null>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0);
  const [operation, setOperation] = useState('RESCHEDULE');
  useEffect(() => {
    let active = true;
    setError('');
    api<Detail>(`/academy/sessions/${id}`)
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, revision]);
  return (
    <main className="academy-flow wrap" dir={dir}>
      <Link href="/academy">{ui("العودة إلى المتابعة")}</Link>
      {error && (
        <PopupNotice>
          {problem(error)}
          <button className="btn btn-outline" onClick={() => setRevision((v) => v + 1)}>
            {ui("إعادة المحاولة")}
          </button>
        </PopupNotice>
      )}
      {!data ? (
        <p role="status">{ui("جارٍ فتح تفاصيل الحصة…")}</p>
      ) : (
        <>
          <header className="flow-head">
            <div>
              <span className="tag">{enrollmentStatus(data.status,english)}</span>
              <h1>{data.title}</h1>
              <p>
                {data.course.title} {ui("· المعلم:")} {data.teacherName}
              </p>
            </div>
            <button className="btn btn-outline" onClick={() => setRevision((v) => v + 1)}>
              {ui("تحديث حالة الحصة")}
            </button>
          </header>
          <section className="card pad">
            <h2>{ui("أنشطة الحصة")}</h2>
            <p>{ui("تدرّب على كتابة الحروف والكلمات المرتبطة بهذا الدرس، وتابع تقييم المعلم.")}</p>
            <Link className="btn btn-gold" href={'/sessions/' + data.id + '/writing'}>
              {user?.role === 'TEACHER' || user?.role === 'ADMIN'
                ? ui('إعداد ومتابعة تمارين الكتابة')
                : ui('نتدرّب على الكتابة')}
            </Link>
          </section>
          <section className="flow-grid">
            <article className="card pad">
              <h2>{ui("الموعد والدخول")}</h2>
              <p>
                <b>{localTime(data.scheduledAt,language)}</b> {ui("بتوقيت جهازك (")}
                {Intl.DateTimeFormat().resolvedOptions().timeZone})
              </p>
              <p>
                {ui("توقيت الأكاديمية:")} {sessionDate(data.scheduledAt, data.course.timeZone, language)} (
                {data.course.timeZone})
              </p>
              <p>{ui("المدة:")} {count(data.durationMinutes)} {ui("دقيقة")}</p>
              {data.changeReason && <p>{ui("سبب التحديث:")} {data.changeReason}</p>}
              {data.makeupForId && (
                <Link href={`/sessions/${data.makeupForId}`}>{ui("هذه حصة تعويضية — الحصة الأصلية")}</Link>
              )}
              {data.makeups.map((m) => (
                <p key={m.id}>
                  <Link href={`/sessions/${m.id}`}>
                    {ui("التعويض:")} {localTime(m.scheduledAt,language)} · {enrollmentStatus(m.status,english)}
                  </Link>
                </p>
              ))}
              {data.canJoin ? (
                <Link
                  className="btn btn-gold"
                  href={`/classroom/${data.course.id}${data.observer ? '?observer=1' : ''}`}
                >
                  {data.observer ? ui('مراقبة الحصة بدون مايك أو كاميرا') : ui('دخول الحصة')}
                </Link>
              ) : (
                <p>
                  {data.status === 'SCHEDULED'
                    ? ui('زر الدخول يتاح عندما يبدأ المعلم الحصة.')
                    : data.status === 'CANCELLED'
                      ? ui('الحصة ملغاة؛ راجع التعويض أو أرسل طلبًا للإدارة.')
                      : ui('انتهت الحصة؛ تابع الواجب والتقرير أدناه.')}
                </p>
              )}
              {user?.role === 'TEACHER' && data.status === 'SCHEDULED' && (
                <Link className="btn btn-gold" href={`/classroom/${data.course.id}`}>
                  {ui("تجهيز وبدء الحصة")}
                </Link>
              )}
            </article>
            <article className="card pad">
              <h2>{ui("محتوى الحصة")}</h2>
              {data.materials.length ? (
                <ul>
                  {data.materials.map((m, i) => (
                    <li key={i}>{m.title}</li>
                  ))}
                </ul>
              ) : (
                <p>{ui("لم تحدد مواد لهذه الحصة بعد.")}</p>
              )}
              {user?.role === 'STUDENT' && (
                <Link href={`/courses/${data.course.id}/lessons`} className="btn btn-outline">
                  {ui("فتح مواد الدورة")}
                </Link>
              )}
              {user?.role === 'TEACHER' && (
                <div className="flow-actions">
                  <Link href="/teacher/reports" className="btn btn-outline">
                    {ui("كتابة ونشر تقارير الطلاب")}
                  </Link>
                  <Link href="/teacher/homework" className="btn btn-outline">
                    {ui("تصحيح الواجبات")}
                  </Link>
                </div>
              )}
              {user?.role === 'ADMIN' && (
                <Link className="btn btn-outline" href="/admin">
                  {ui("إعداد المحتوى والواجب من الإدارة")}
                </Link>
              )}
              <Link className="btn btn-outline" href="/academy">
                {ui("مهارات المنهج ومتابعة التقدم")}
              </Link>
            </article>
          </section>
          <section className="flow-grid">
            {data.students.map((s) => (
              <article className="card pad" key={s.id}>
                <h2>{s.name}</h2>
                {data.status === 'COMPLETED' && (
                  <p>{ui("الحضور:")} {s.attended ? ui('سُجل حضور الطالب') : ui('لم يسجل حضور')}</p>
                )}
                {data.status !== 'COMPLETED' && <p>{ui("يُعرض ملخص الحضور بعد انتهاء الحصة.")}</p>}
                {s.assessment !== null && (
                  <p>{ui("ملاحظة طلب تحديد المستوى:")} {s.assessment || ui('يحتاج تقييمًا قبل البداية')}</p>
                )}
                <h3>{ui("الواجب")}</h3>
                {s.homework ? (
                  <>
                    <p>
                      {s.homework.title} ·{' '}
                      {!s.homework.submission
                        ? ui('بانتظار تسليم الطالب')
                        : s.homework.submission.publishedAt
                          ? ui('تم نشر التقييم')
                          : ui('سُلّم — بانتظار تصحيح المعلم')}
                    </p>
                    {user?.role !== 'ADMIN' && (
                      <Link
                        href={`/${user?.role.toLowerCase()}/homework/${data.id}`}
                        className="btn btn-outline"
                      >
                        {ui("فتح الواجب والتقييم")}
                      </Link>
                    )}
                  </>
                ) : (
                  <p>
                    {data.status === 'COMPLETED'
                      ? ui('لم يُكلف بواجب لهذه الحصة.')
                      : ui('الواجب يظهر بعد انتهاء الحصة.')}
                  </p>
                )}
                <h3>{ui("تقرير المعلم")}</h3>
                {s.report ? (
                  <>
                    <p>{s.report.publishedAt ? ui('منشور للأسرة') : ui('مسودة خاصة بالمعلم')}</p>
                    <p>
                      {ui("الأداء:")} {ui(performanceLabels[s.report.performance])} {ui("· المشاركات:")}{' '}
                      {count(s.report.participationCount)}
                    </p>
                    <p>{ui("الواجب:")} {ui(homeworkLabels[s.report.homework])}</p>
                    <div className="flow-text">{s.report.note}</div>
                  </>
                ) : (
                  <p>{ui("لم ينشر المعلم التقرير بعد.")}</p>
                )}
              </article>
            ))}
          </section>
          {user?.role === 'PARENT' && (
            <div className="flow-actions">
              <Link className="btn btn-outline" href="/academy">
                {ui("إبلاغ غياب أو طلب تعويض")}
              </Link>
            </div>
          )}
          {user?.role === 'ADMIN' && (
            <article className="card pad">
              <h2>{ui("إدارة الموعد والتعويض")}</h2>
              <p>
                {ui("كل تغيير يُحفظ في السجل ويصل كإشعار داخل حساب المعلم والأسرة والطالب. الاطلاع على الإشعار مسجّل، ولا نفترض وصول واتساب.")}
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const d = new FormData(e.currentTarget);
                  setBusy(true);
                  setError('');
                  try {
                    await api(`/academy/sessions/${data.id}/schedule`, 'PATCH', {
                      action: operation,
                      updatedAt: data.updatedAt,
                      reason: d.get('reason'),
                      ...(operation !== 'CANCEL'
                        ? {
                            scheduledAt: new Date(String(d.get('scheduledAt'))).toISOString(),
                            durationMinutes: Number(d.get('durationMinutes')),
                          }
                        : {}),
                    });
                    showPopup(ui('حُفظ الموعد وأُرسلت إشعارات داخل الحسابات'));
                    setRevision((v) => v + 1);
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'تعذر تحديث الموعد');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <fieldset disabled={busy} className="flow-body">
                  <label className="field">
                    {ui("الإجراء")}
                    <select
                      className="input"
                      value={operation}
                      onChange={(e) => setOperation(e.target.value)}
                    >
                      <option value="RESCHEDULE">{ui("تغيير الموعد")}</option>
                      <option value="CANCEL">{ui("إلغاء حصة قادمة")}</option>
                      <option value="MAKEUP">{ui("إنشاء حصة تعويضية للمجموعة كاملة")}</option>
                    </select>
                  </label>
                  {operation !== 'CANCEL' && (
                    <div className="flow-grid">
                      <label className="field">
                        {ui("الموعد الجديد بتوقيت جهازك")}
                        <input
                          name="scheduledAt"
                          type="datetime-local"
                          className="input"
                          required
                        />
                      </label>
                      <label className="field">
                        {ui("المدة بالدقائق")}
                        <input
                          name="durationMinutes"
                          type="number"
                          className="input"
                          min={5}
                          max={240}
                          required
                          defaultValue={data.durationMinutes}
                        />
                      </label>
                    </div>
                  )}
                  <label className="field">
                    {ui("سبب يظهر للأسرة")}
                    <textarea
                      className="input"
                      name="reason"
                      required
                      minLength={3}
                      maxLength={1000}
                    />
                  </label>
                  <button className="btn btn-gold">{ui("حفظ وإشعار المشاركين")}</button>
                </fieldset>
              </form>
              <h3>{ui("تأكيد الاطلاع على إشعارات هذه الحصة")}</h3>
              <p>{ui("التأكيد يظهر عندما يضغط المستلم «اطلعت على الإشعار». آخر 100 إشعار.")}</p>
              {data.notificationReceipts?.length ? (
                <ul>
                  {data.notificationReceipts.map((n) => (
                    <li key={n.id}>
                      {n.user.name} · {n.title} {ui("· أُرسل")} {localTime(n.createdAt,language)} ·{' '}
                      {n.readAt ? `${ui("أكد الاطلاع")} ${localTime(n.readAt,language)}` : ui('لم يؤكد الاطلاع بعد')}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{ui("لم تُرسل إشعارات تغيير لهذه الحصة بعد.")}</p>
              )}
            </article>
          )}
          <aside className="flow-help">
            <h2>{ui("تحتاج مساعدة في الدخول؟")}</h2>
            <p>
              {ui("تأكد من اتصال الإنترنت، واسمح للمتصفح باستخدام الميكروفون والكاميرا عند دخول الطالب أو المعلم. إذا انقطع الاتصال، أعد دخول الحصة من هذه الصفحة. ولي الأمر يراقب دون تشغيل أجهزة.")}
            </p>
            <Link href="/help">{ui("خطوات المساعدة")}</Link> ·{' '}
            <a href={academyContactUrl} target="_blank" rel="noopener noreferrer">
              {ui("التواصل مع الأكاديمية")}
            </a>
          </aside>
        </>
      )}
    </main>
  );
}
