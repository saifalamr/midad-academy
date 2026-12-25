'use client';
import { useAdminLabels } from '@/components/admin/admin-labels';
import { PopupNotice } from '@/components/FeedbackProvider';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { API_URL } from '@/lib/config';
import Icon from './Icon';
import './session-plan.css';

type Material = {
  id: string;
  contentId: string;
  title: string;
  type: string;
  description: string;
  contentUrl: string;
};
type LibraryItem = { id: string; title: string; type: string; description: string };
type Session = {
  id: string;
  title: string;
  courseId: string;
  status: string;
  scheduledAt: string;
  materialsVersion: number;
  materials: Material[];
  course?: { title: string; timeZone: string };
};
async function request(path: string, options: RequestInit = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token')}`,
    },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.issues?.[0]?.message || json.error || 'تعذر تحميل الخطة');
  return json.data;
}
export default function SessionPlan({
  sessionId,
  editable,
}: {
  sessionId: string;
  editable: boolean;
}) {
  const { errorText, ui, dir, language, number } = useAdminLabels();
  const [session, setSession] = useState<Session | null>(null);
  const [library, setLibrary] = useState<LibraryItem[]>([]);
  const [ids, setIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);
  const base = editable ? '/api/admin/sessions' : '/api/sessions';
  const dirty =
    !!session && JSON.stringify(ids) !== JSON.stringify(session.materials.map((m) => m.contentId));
  const canEdit = editable && session?.status === 'SCHEDULED';
  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const data = await request(`${base}/${sessionId}/materials`, { signal });
        if (signal.aborted) return;
        const item: Session = editable ? data.session : data;
        setSession(item);
        setLibrary(editable ? data.library : []);
        setIds(item.materials.map((m) => m.contentId));
      } catch (e) {
        if (!signal.aborted) setError(e instanceof Error ? e.message : 'تعذر التحميل');
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [base, editable, sessionId]
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reload]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const byId = new Map(library.map((item) => [item.id, item]));
  const snapshots = new Map(session?.materials.map((item) => [item.contentId, item]));
  function move(index: number, offset: number) {
    setIds((previous) => {
      const next = [...previous];
      [next[index], next[index + offset]] = [next[index + offset], next[index]];
      return next;
    });
    setMessage('');
  }
  async function save() {
    if (!session || saving) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated: Session = await request(`${base}/${sessionId}/materials`, {
        method: 'PUT',
        body: JSON.stringify({ version: session.materialsVersion, contentIds: ids }),
      });
      setSession(updated);
      setMessage('حُفظت مواد الحصة وترتيبها');
    } catch (e) {
      setError(e instanceof Error ? e.message : ui('تعذر الحفظ؛ اختياراتك باقية'));
    } finally {
      setSaving(false);
    }
  }
  return (
    <main className="session-plan" dir={dir}>
      <Link
        className="btn btn-outline btn-sm"
        href={editable ? `/admin/sessions/${sessionId}/details` : '/teacher'}
        onClick={(e) => {
          if (dirty && !window.confirm(ui('عندك تعديلات لم تُحفظ. تخرج من الصفحة؟')))
            e.preventDefault();
        }}
      >
        {ui("العودة إلى")} {editable ? ui('تفاصيل الحصة') : ui('حصصي')}
      </Link>
      <header>
        <span className="tag">
          <Icon name="book" /> {ui("منهج الحصة")}
        </span>
        <h1>{session?.title || ui('مواد الحصة')}</h1>
        <p>{ui("مواد تجهزها الإدارة للمعلم، مرتبة حسب خطوات الشرح.")}</p>
      </header>
      {loading && <p role="status">{ui("جارٍ تحميل خطة الحصة…")}</p>}
      {error && (
        <PopupNotice className="plan-error" role="alert">
          {errorText(error)}
          <button
            className="btn btn-outline btn-sm"
            disabled={saving}
            onClick={() => {
              if (!dirty || window.confirm(ui('إعادة التحميل ستستبدل تعديلاتك غير المحفوظة. تكمل؟'))) {
                setMessage('');
                setReload((n) => n + 1);
              }
            }}
          >
            {ui("إعادة تحميل الخطة")}
          </button>
        </PopupNotice>
      )}
      {message && (
        <p role="status" className="plan-success">
          {ui(message)}
        </p>
      )}
      {!loading && session && (
        <>
          <p>
            {new Date(session.scheduledAt).toLocaleString(language, {
              timeZone: session.course?.timeZone,
            })}{' '}
            ·{' '}
            {
              (
                {
                  SCHEDULED: ui('مجدولة'),
                  LIVE: ui('مباشرة'),
                  COMPLETED: ui('منتهية'),
                  CANCELLED: ui('ملغاة'),
                } as Record<string, string>
              )[session.status]
            }
          </p>
          {editable && !canEdit && (
            <p className="plan-info">
              {ui("مواد هذه الحصة محفوظة للعرض فقط. التعديل متاح قبل بداية الحصة.")}
            </p>
          )}
          <div className="plan-columns">
            <section className="card pad" aria-label={ui("ترتيب مواد الحصة")}>
              <h2>{ui("مواد الحصة (")}{number(ids.length)})</h2>
              <p>{ui("المعلم يشوف هذا الترتيب داخل الحصة.")}</p>
              {!ids.length && (
                <p>
                  {ui("لم تُخصص مواد لهذه الحصة بعد.")}{editable && ui(' اختر مواد من المنهج، ثم احفظ الخطة.')}
                </p>
              )}
              <ol className="plan-list">
                {ids.map((id, index) => {
                  const item = snapshots.get(id) ?? byId.get(id);
                  if (!item) return null;
                  return (
                    <li key={id} className="plan-item">
                      <span className="plan-number">{number(index + 1)}</span>
                      <div className="plan-copy">
                        <b>{item.title}</b>
                        <small>
                          {item.type === 'PDF'
                            ? ui('ملف PDF')
                            : item.type === 'IMAGE'
                              ? ui('صورة')
                              : ui('فيديو')}
                        </small>
                        {item.description && <p>{item.description}</p>}
                        {!editable &&
                          'contentUrl' in item &&
                          typeof item.contentUrl === 'string' && (
                            <a
                              className="btn btn-outline btn-sm"
                              href={item.contentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {ui("فتح المادة")}
                            </a>
                          )}
                      </div>
                      {canEdit && (
                        <div className="plan-actions">
                          <button
                            disabled={saving || index === 0}
                            aria-label={`${ui("تقديم")} ${item.title}`}
                            onClick={() => move(index, -1)}
                          >
                            {ui("تقديم")}
                          </button>
                          <button
                            disabled={saving || index === ids.length - 1}
                            aria-label={`${ui("تأخير")} ${item.title}`}
                            onClick={() => move(index, 1)}
                          >
                            {ui("تأخير")}
                          </button>
                          <button
                            disabled={saving}
                            aria-label={`${ui("إزالة")} ${item.title}`}
                            onClick={() => {
                              setIds((previous) => previous.filter((v) => v !== id));
                              setMessage('');
                            }}
                          >
                            {ui("إزالة")}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
              {canEdit && (
                <button
                  className="btn btn-gold"
                  disabled={saving || !dirty || loading}
                  onClick={() => void save()}
                >
                  {saving ? ui('جارٍ الحفظ…') : ui('حفظ مواد الحصة')}
                </button>
              )}
              {dirty && <p className="plan-info">{ui("عندك تغييرات لم تُحفظ بعد.")}</p>}
            </section>
            {canEdit && (
              <section className="card pad" aria-label={ui("مواد منهج الدورة")}>
                <h2>{ui("منهج الدورة")}</h2>
                <p>{ui("اختر حتى ٥٠ مادة. رفع الملفات والصور والفيديو من إدارة المنهج.")}</p>
                <Link
                  className="btn btn-outline btn-sm"
                  href={`/courses/${session.courseId}/content`}
                  onClick={(e) => {
                    if (dirty && !window.confirm(ui('احفظ تعديلاتك أولًا، أو اخرج بدون حفظ؟')))
                      e.preventDefault();
                  }}
                >
                  {ui("إدارة المنهج والمواد")}
                </Link>
                {!library.length && (
                  <p>
                    {ui("أضف ملفات PDF أو صورًا أو فيديو إلى منهج الدورة أولًا، ثم أعد تحميل هذه الصفحة.")}
                  </p>
                )}
                <ul className="plan-list">
                  {library.map((item) => (
                    <li key={item.id} className="plan-item">
                      <Icon name={item.type === 'PDF' ? 'file' : 'video'} />
                      <div className="plan-copy">
                        <b>{item.title}</b>
                        <small>
                          {item.type === 'PDF' ? 'PDF' : item.type === 'IMAGE' ? ui('صورة') : ui('فيديو')}
                        </small>
                      </div>
                      <button
                        className="btn btn-outline btn-sm"
                        disabled={saving || ids.includes(item.id) || ids.length >= 50}
                        aria-label={`${ui("إضافة")} ${item.title}`}
                        onClick={() => {
                          setIds((previous) => [...previous, item.id]);
                          setMessage('');
                        }}
                      >
                        {ids.includes(item.id) ? ui('مضافة') : ui('إضافة')}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </>
      )}
    </main>
  );
}
