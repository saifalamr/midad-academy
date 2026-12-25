'use client';
import { teacherError, localizeTeacher, teacherText } from '@/components/teacher/teacher-localization';
import { useStudentLanguage } from '@/components/student-stitch/localization';

import { PopupNotice } from '@/components/FeedbackProvider';
import Icon from '@/components/Icon';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { API_URL } from '@/lib/config';

type PendingAnswer = {
  id: string;
  resultId: string;
  studentName: string;
  courseTitle: string;
  quizTitle: string;
  questionText: string;
  answerText: string;
  points: number;
  completedAt: string;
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

export default function ReviewAnswersPage() {
  const english = useStudentLanguage();
  const router = useRouter();
  const [pending, setPending] = useState<PendingAnswer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { points: string; feedback: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState('');

  useEffect(() => {
    authFetch('/api/teacher/pending-reviews')
      .then(async (res) => {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || 'تعذر تحميل الإجابات التي تنتظر المراجعة');
          return;
        }
        setPending(json.data ?? []);
      })
      .catch(() => setError('تعذر الاتصال بالخادم. أعد المحاولة.'))
      .finally(() => setLoading(false));
  }, [router]);

  function getDraft(a: PendingAnswer) {
    return drafts[a.id] ?? { points: String(a.points), feedback: '' };
  }

  function updateDraft(id: string, patch: Partial<{ points: string; feedback: string }>) {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] ?? {
          points: String(pending.find((answer) => answer.id === id)?.points ?? ''),
          feedback: '',
        }),
        ...patch,
      },
    }));
  }

  async function handleGrade(a: PendingAnswer) {
    const draft = getDraft(a);
    const pointsAwarded = Number(draft.points);
    if (
      !draft.points.trim() ||
      !Number.isInteger(pointsAwarded) ||
      pointsAwarded < 0 ||
      pointsAwarded > a.points
    ) {
      setError(`${teacherText('درجة «', english)}${a.questionText}${teacherText('» يجب أن تكون بين 0 و', english)}${a.points}.`);
      return;
    }
    if (savingId) return;
    setError('');
    setSavedMessage('');
    setSavingId(a.id);
    try {
      const res = await authFetch(`/api/teacher/answers/${a.id}/grade`, {
        method: 'PATCH',
        body: JSON.stringify({ pointsAwarded, feedback: draft.feedback.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'تعذر حفظ الدرجة');
        return;
      }
      setPending((prev) => prev.filter((p) => p.id !== a.id));
      setSavedMessage(
        `${teacherText('حُفظ تصحيح إجابة', english)} ${a.studentName}${teacherText('. ستظهر النتيجة للطالب وولي أمره بعد اكتمال تصحيح الاختبار.', english)}`
      );
    } catch {
      setError('تعذر الاتصال بالخادم. أعد المحاولة.');
    } finally {
      setSavingId(null);
    }
  }

  return localizeTeacher(
    <div className="midad" dir="rtl" style={{ background: 'var(--paper)', minHeight: '100vh' }}>
      <div className="wrap" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <button
          className="btn btn-sm btn-outline"
          onClick={() => router.push('/teacher')}
          style={{ marginBottom: 16 }}
        >
          <Icon name="left" /> العودة إلى حصصي
        </button>

        <div className="page-head" style={{ marginBottom: 24 }}>
          <div>
            <h1 className="dh-title">مراجعة الإجابات الكتابية</h1>
            <p className="dh-hi">صحّح الإجابات المعلّقة، وأضف ملاحظة واضحة للطالب عند الحاجة.</p>
          </div>
        </div>

        {error && (
          <PopupNotice role="alert" className="auth-error" style={{ marginBottom: 16 }}>
            {teacherError(error, english)}
          </PopupNotice>
        )}
        {savedMessage && (
          <p className="admin-success" role="status">
            {savedMessage}
          </p>
        )}

        {loading ? (
          <div
            className="card pad"
            style={{ textAlign: 'center', color: 'var(--ink-3)', fontSize: 14 }}
          >
            جارٍ تحميل الإجابات…
          </div>
        ) : pending.length === 0 ? (
          <div
            className="card pad"
            style={{ textAlign: 'center', color: 'var(--ink-3)', fontSize: 14 }}
          >
            <Icon name="celebration" /> لا توجد إجابات تنتظر المراجعة الآن.
          </div>
        ) : (
          pending.map((a) => {
            const draft = getDraft(a);
            return (
              <div key={a.id} className="card pad" style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 12, color: 'var(--ink-3)', marginBottom: 6 }}>
                  <bdi dir="auto">{a.courseTitle}</bdi> · <bdi dir="auto">{a.quizTitle}</bdi> · <bdi dir="auto">{a.studentName}</bdi>
                </div>
                <b style={{ fontSize: 14, display: 'block', marginBottom: 8 }}><bdi dir="auto">{a.questionText}</bdi></b>
                <div
                  className="card pad"
                  style={{
                    background: 'var(--paper)',
                    marginBottom: 12,
                    fontSize: 14,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  {a.answerText ? <bdi dir="auto">{a.answerText}</bdi> : <i style={{ color: 'var(--ink-3)' }}>لم تُقدّم إجابة</i>}
                </div>

                <div className="grid-2">
                  <div className="field">
                    <label htmlFor={`grade-${a.id}`}>الدرجة من {a.points}</label>
                    <input
                      id={`grade-${a.id}`}
                      className="input"
                      type="number"
                      min="0"
                      max={a.points}
                      step="1"
                      value={draft.points}
                      onChange={(e) => updateDraft(a.id, { points: e.target.value })}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor={`feedback-${a.id}`}>
                    ملاحظة للطالب{' '}
                    <span className="muted" style={{ fontSize: 12 }}>
                      (اختيارية)
                    </span>
                  </label>
                  <textarea
                    id={`feedback-${a.id}`}
                    maxLength={5000}
                    className="input"
                    rows={2}
                    placeholder="اكتب ملاحظة تساعد الطالب…"
                    value={draft.feedback}
                    onChange={(e) => updateDraft(a.id, { feedback: e.target.value })}
                    style={{ height: 60, padding: '12px 16px' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    className="btn btn-gold btn-sm"
                    disabled={savingId !== null}
                    style={{ opacity: savingId === a.id ? 0.65 : 1 }}
                    onClick={() => handleGrade(a)}
                  >
                    {savingId === a.id ? 'جارٍ الحفظ…' : 'حفظ التصحيح'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>,
    english
  );
}
