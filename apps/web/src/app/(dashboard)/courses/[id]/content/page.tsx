'use client';

import { PopupNotice } from '@/components/FeedbackProvider';
import Icon from '@/components/Icon';
import { useAuth, dashboardPath } from '@/components/AuthProvider';
import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { API_URL } from '@/lib/config';
import './admin-content.css';

type ContentType = 'VIDEO' | 'PDF' | 'IMAGE' | 'EXERCISE';

type QuizSummary = {
  id: string;
  title: string;
  passingScore: number;
};

type LessonItem = {
  id: string;
  courseId: string;
  title: string;
  description: string;
  order: number;
  type: ContentType;
  contentUrl: string;
  duration: number;
  quiz: QuizSummary | null;
};

type QuestionType = 'MCQ' | 'WRITTEN' | 'TRUE_FALSE';

type DraftQuestion = {
  id?: string; // present when editing an existing question; absent for new ones
  text: string;
  questionType: QuestionType;
  options: string[];
  correctAnswer: string;
  points: string;
};

// Shape of a question returned by GET /api/quiz/:id (teacher view).
type FetchedQuestion = {
  id: string;
  text: string;
  questionType: QuestionType;
  options: string[] | null;
  correctAnswer: string | null;
  points: number;
};

function emptyQuestion(): DraftQuestion {
  return { text: '', questionType: 'MCQ', options: ['', ''], correctAnswer: '', points: '1' };
}

// Builds the API payload for a single question, shared by create & edit flows.
function buildQuestionPayload(q: DraftQuestion): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    text: q.text.trim(),
    questionType: q.questionType,
    points: parseInt(q.points, 10) || 1,
  };
  if (q.questionType === 'MCQ') {
    payload.options = q.options.map((o) => o.trim()).filter(Boolean);
    payload.correctAnswer = q.correctAnswer.trim();
  } else if (q.questionType === 'TRUE_FALSE') {
    payload.correctAnswer = q.correctAnswer;
  }
  return payload;
}

const TYPE_ICON = { VIDEO: 'video', PDF: 'file', IMAGE: 'file', EXERCISE: 'edit' } as const;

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

export default function CourseContentPage() {
  const router = useRouter();
  const { user } = useAuth();
  useEffect(() => {
    if (user && user.role !== 'ADMIN') router.replace(dashboardPath(user.role));
  }, [user, router]);
  const params = useParams();
  const courseId = params.id as string;

  const [lessons, setLessons] = useState<LessonItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<ContentType>('VIDEO');
  const [contentUrl, setContentUrl] = useState('');
  const [duration, setDuration] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // ── Quiz builder / editor modal ───────────────────────────────────────────
  const [quizLesson, setQuizLesson] = useState<LessonItem | null>(null);
  const [quizMode, setQuizMode] = useState<'create' | 'edit'>('create');
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  // Ids of questions that existed when the editor opened — used to detect which
  // ones the teacher removed so they can be DELETEd on save.
  const [originalQuestionIds, setOriginalQuestionIds] = useState<string[]>([]);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizTitle, setQuizTitle] = useState('');
  const [passingScore, setPassingScore] = useState('70');
  const [questions, setQuestions] = useState<DraftQuestion[]>([emptyQuestion()]);
  const [quizError, setQuizError] = useState('');
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  useEffect(() => {
    if (!showModal && !quizLesson) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowModal(false);
        setQuizLesson(null);
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [showModal, quizLesson]);

  useEffect(() => {
    authFetch(`/api/courses/${courseId}/lessons`)
      .then(async (res) => {
        if (res.status === 401) {
          router.push('/login');
          return;
        }
        const json = await res.json();
        setLessons(json.data ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [courseId, router]);

  async function handleAddLesson(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      const res = await authFetch(`/api/courses/${courseId}/lessons`, {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          type,
          contentUrl,
          duration: parseInt(duration, 10) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError('تعذر إضافة المادة. راجع الحقول وحاول مرة أخرى.');
        return;
      }
      setLessons((prev) => [...prev, json.data]);
      setShowModal(false);
      setTitle('');
      setDescription('');
      setType('VIDEO');
      setContentUrl('');
      setDuration('');
    } catch {
      setFormError('تعذر الاتصال بالخدمة. حاول مرة أخرى.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleUploadClick() {
    setUploadError('');
    fileInputRef.current?.click();
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting the same file later
    if (!file) return;

    setUploadError('');
    setUploading(true);
    try {
      const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(`${API_URL}/api/upload`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setUploadError(json.error || 'تعذر رفع الملف. أعد المحاولة.');
        return;
      }

      // Pre-fill the Add Lesson modal with the uploaded file's URL.
      setTitle('');
      setDescription('');
      setType(
        file.type === 'application/pdf' ? 'PDF' : file.type.startsWith('image/') ? 'IMAGE' : 'VIDEO'
      );
      setContentUrl(json.data.url);
      setDuration('');
      setFormError('');
      setShowModal(true);
    } catch {
      setUploadError('تعذر الاتصال بخدمة الملفات. أعد المحاولة.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(id: string) {
    const lesson = lessons.find((item) => item.id === id);
    if (!window.confirm(`حذف ${lesson?.title || 'المادة'} من المنهج؟`)) return;
    const prev = lessons;
    setLessons((cur) => cur.filter((l) => l.id !== id));
    try {
      const res = await authFetch(`/api/lessons/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
    } catch {
      setLessons(prev);
      setUploadError('تعذر حذف المادة. حاول مرة أخرى.');
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= lessons.length) return;

    const a = lessons[index];
    const b = lessons[target];

    const reordered = [...lessons];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setLessons(reordered);

    try {
      const responses = await Promise.all([
        authFetch(`/api/lessons/${a.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ order: b.order }),
        }),
        authFetch(`/api/lessons/${b.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ order: a.order }),
        }),
      ]);
      if (responses.some((response) => !response.ok)) throw new Error();
    } catch {
      try {
        const refreshed = await authFetch(`/api/courses/${courseId}/lessons`);
        if (!refreshed.ok) throw new Error();
        const result = await refreshed.json();
        setLessons(result.data ?? lessons);
      } catch {
        setLessons(lessons);
      }
      setUploadError('تعذر تغيير الترتيب. أعد المحاولة.');
    }
  }

  function openQuizModal(lesson: LessonItem) {
    setQuizMode('create');
    setEditingQuizId(null);
    setOriginalQuestionIds([]);
    setQuizLoading(false);
    setQuizLesson(lesson);
    setQuizTitle(`${lesson.title} — Quiz`);
    setPassingScore('70');
    setQuestions([emptyQuestion()]);
    setQuizError('');
  }

  async function openEditQuiz(lesson: LessonItem) {
    if (!lesson.quiz) return;
    setQuizMode('edit');
    setEditingQuizId(lesson.quiz.id);
    setQuizLesson(lesson);
    setQuizError('');
    setQuizLoading(true);
    // Seed with what we already know; the GET fills in questions.
    setQuizTitle(lesson.quiz.title);
    setPassingScore(String(lesson.quiz.passingScore));
    setQuestions([]);
    setOriginalQuestionIds([]);

    try {
      const res = await authFetch(`/api/quiz/${lesson.quiz.id}`);
      const json = await res.json();
      if (!res.ok) {
        setQuizError('تعذر تحميل الاختبار. حاول مرة أخرى.');
        return;
      }

      const fetched: FetchedQuestion[] = json.data?.questions ?? [];
      const drafts: DraftQuestion[] = fetched.map((q) => ({
        id: q.id,
        text: q.text ?? '',
        questionType: q.questionType ?? 'MCQ',
        options: Array.isArray(q.options)
          ? q.options.map(String)
          : q.questionType === 'TRUE_FALSE'
            ? ['True', 'False']
            : ['', ''],
        correctAnswer: q.correctAnswer ?? '',
        points: String(q.points ?? 1),
      }));

      setQuizTitle(json.data?.title ?? lesson.quiz.title);
      setPassingScore(String(json.data?.passingScore ?? lesson.quiz.passingScore));
      setQuestions(drafts.length ? drafts : [emptyQuestion()]);
      setOriginalQuestionIds(drafts.map((d) => d.id).filter((id): id is string => Boolean(id)));
    } catch {
      setQuizError('تعذر الاتصال بالخدمة. حاول مرة أخرى.');
    } finally {
      setQuizLoading(false);
    }
  }

  function updateQuestion(idx: number, patch: Partial<DraftQuestion>) {
    setQuestions((prev) => prev.map((q, i) => (i === idx ? { ...q, ...patch } : q)));
  }

  function updateOption(qIdx: number, oIdx: number, value: string) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const options = [...q.options];
        const oldValue = options[oIdx];
        options[oIdx] = value;
        // Keep correctAnswer in sync if it pointed at the option being edited.
        const correctAnswer = q.correctAnswer === oldValue ? value : q.correctAnswer;
        return { ...q, options, correctAnswer };
      })
    );
  }

  function addOption(qIdx: number) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === qIdx ? { ...q, options: [...q.options, ''] } : q))
    );
  }

  function removeOption(qIdx: number, oIdx: number) {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const removed = q.options[oIdx];
        const options = q.options.filter((_, j) => j !== oIdx);
        return { ...q, options, correctAnswer: q.correctAnswer === removed ? '' : q.correctAnswer };
      })
    );
  }

  function addQuestion() {
    setQuestions((prev) => [...prev, emptyQuestion()]);
  }

  function removeQuestion(idx: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSaveQuiz() {
    if (!quizLesson) return;
    setQuizError('');

    if (!quizTitle.trim()) {
      setQuizError('أدخل عنوان الاختبار.');
      return;
    }
    for (const [i, q] of questions.entries()) {
      if (!q.text.trim()) {
        setQuizError(`Question ${i + 1}: text is required`);
        return;
      }
      if (q.questionType === 'WRITTEN') continue;
      if (q.questionType === 'TRUE_FALSE') {
        if (q.correctAnswer !== 'True' && q.correctAnswer !== 'False') {
          setQuizError(`Question ${i + 1}: select True or False`);
          return;
        }
        continue;
      }
      const opts = q.options.map((o) => o.trim()).filter(Boolean);
      if (opts.length < 2) {
        setQuizError(`Question ${i + 1}: at least two options are required`);
        return;
      }
      if (!q.correctAnswer.trim() || !opts.includes(q.correctAnswer.trim())) {
        setQuizError(`Question ${i + 1}: select the correct answer`);
        return;
      }
    }

    const nextPassingScore = parseInt(passingScore, 10) || 70;
    setQuizSubmitting(true);
    try {
      if (quizMode === 'edit' && editingQuizId) {
        // 1. Update the quiz's title + passing score.
        const metaRes = await authFetch(`/api/quiz/${editingQuizId}`, {
          method: 'PATCH',
          body: JSON.stringify({ title: quizTitle.trim(), passingScore: nextPassingScore }),
        });
        if (!metaRes.ok) {
          setQuizError('تعذر تحديث الاختبار. راجع البيانات وحاول مرة أخرى.');
          return;
        }

        // 2. Delete questions the teacher removed.
        const currentIds = new Set(questions.map((q) => q.id).filter(Boolean));
        const toDelete = originalQuestionIds.filter((id) => !currentIds.has(id));
        for (const qid of toDelete) {
          const delRes = await authFetch(`/api/quiz/${editingQuizId}/questions/${qid}`, {
            method: 'DELETE',
          });
          if (!delRes.ok && delRes.status !== 204) {
            setQuizError('تعذر حذف السؤال. حاول مرة أخرى.');
            return;
          }
        }

        // 3. Update existing questions; create newly-added ones.
        for (const q of questions) {
          const payload = buildQuestionPayload(q);
          const res = q.id
            ? await authFetch(`/api/quiz/${editingQuizId}/questions/${q.id}`, {
                method: 'PATCH',
                body: JSON.stringify(payload),
              })
            : await authFetch(`/api/quiz/${editingQuizId}/questions`, {
                method: 'POST',
                body: JSON.stringify(payload),
              });
          if (!res.ok) {
            setQuizError('تعذر حفظ السؤال. راجع البيانات وحاول مرة أخرى.');
            return;
          }
        }

        setLessons((prev) =>
          prev.map((l) =>
            l.id === quizLesson.id && l.quiz
              ? {
                  ...l,
                  quiz: { ...l.quiz, title: quizTitle.trim(), passingScore: nextPassingScore },
                }
              : l
          )
        );
        setQuizLesson(null);
        return;
      }

      // ── Create mode ──────────────────────────────────────────────────────
      const quizRes = await authFetch(`/api/content/${quizLesson.id}/quiz`, {
        method: 'POST',
        body: JSON.stringify({ title: quizTitle, passingScore: nextPassingScore }),
      });
      const quizJson = await quizRes.json();
      if (!quizRes.ok) {
        setQuizError('تعذر إنشاء الاختبار. راجع البيانات وحاول مرة أخرى.');
        return;
      }

      const quizId = quizJson.data.id as string;

      for (const q of questions) {
        const qRes = await authFetch(`/api/quiz/${quizId}/questions`, {
          method: 'POST',
          body: JSON.stringify(buildQuestionPayload(q)),
        });
        if (!qRes.ok) {
          setQuizError('تعذر إضافة السؤال. راجع البيانات وحاول مرة أخرى.');
          return;
        }
      }

      setLessons((prev) =>
        prev.map((l) =>
          l.id === quizLesson.id
            ? { ...l, quiz: { id: quizId, title: quizTitle, passingScore: nextPassingScore } }
            : l
        )
      );
      setQuizLesson(null);
    } catch {
      setQuizError('تعذر الاتصال بالخدمة. حاول مرة أخرى.');
    } finally {
      setQuizSubmitting(false);
    }
  }

  if (user?.role !== 'ADMIN')
    return <p role="status">هذه الصفحة لإدارة المنهج بواسطة الأكاديمية.</p>;

  return (
    <div className="midad" style={{ background: 'var(--paper)', minHeight: '100vh' }}>
      <div className="wrap" style={{ paddingTop: 32, paddingBottom: 48 }}>
        <button
          className="btn btn-sm btn-outline"
          onClick={() => router.push(`/admin?section=courses&course=${courseId}`)}
          style={{ marginBottom: 16 }}
        >
          <Icon name="left" /> العودة إلى الإدارة
        </button>

        <div className="page-head admin-content-head" style={{ marginBottom: 24 }}>
          <div>
            <h1 className="dh-title">إدارة المنهج والمواد</h1>
            <p className="dh-hi">أضف الملفات والوسائط هنا، ثم خصصها للحصة من خطة موادها.</p>
          </div>
          <div className="admin-content-head-actions">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/gif,image/webp,image/svg+xml,video/mp4,video/webm"
              style={{ display: 'none' }}
              onChange={handleFileSelected}
            />
            <button
              className="btn btn-outline btn-lg"
              onClick={handleUploadClick}
              disabled={uploading}
              style={{ opacity: uploading ? 0.65 : 1 }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M12 16V4M6 10l6-6 6 6M4 20h16" />
              </svg>
              {uploading ? 'جارٍ الرفع…' : 'رفع ملف أو وسيط'}
            </button>
            <button
              className="btn btn-gold btn-lg"
              onClick={() => {
                setTitle('');
                setDescription('');
                setType('VIDEO');
                setContentUrl('');
                setDuration('');
                setFormError('');
                setShowModal(true);
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M12 5v14M5 12h14" />
              </svg>
              إضافة مادة
            </button>
          </div>
        </div>

        {uploadError && (
          <PopupNotice className="auth-error" style={{ marginBottom: 16 }}>
            {uploadError}
          </PopupNotice>
        )}

        {loading ? (
          <div
            className="card pad"
            style={{ textAlign: 'center', color: 'var(--ink-3)', fontSize: 14 }}
          >
            جارٍ تحميل مواد المنهج…
          </div>
        ) : lessons.length === 0 ? (
          <div
            className="card pad"
            style={{ textAlign: 'center', color: 'var(--ink-3)', fontSize: 14 }}
          >
            لا توجد مواد بعد. أضف أول مادة للمنهج من الزر أعلاه.
          </div>
        ) : (
          <div className="card" style={{ overflow: 'hidden' }}>
            {lessons.map((lesson, idx) => (
              <div
                className="admin-curriculum-row"
                key={lesson.id}
                style={{
                  borderBottom:
                    idx < lessons.length - 1 ? '1px solid var(--line, #e5e7eb)' : 'none',
                }}
              >
                <div className="admin-curriculum-order" aria-label={`ترتيب ${lesson.title}`}>
                  <button
                    className="btn btn-sm btn-outline"
                    style={{ padding: '2px 8px', lineHeight: 1 }}
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`تقديم ${lesson.title}`}
                  >
                    ▲
                  </button>
                  <button
                    className="btn btn-sm btn-outline"
                    style={{ padding: '2px 8px', lineHeight: 1 }}
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === lessons.length - 1}
                    aria-label={`تأخير ${lesson.title}`}
                  >
                    ▼
                  </button>
                </div>

                <div className="admin-curriculum-icon">
                  <Icon name={TYPE_ICON[lesson.type]} size={26} />
                </div>

                <div className="admin-curriculum-copy">
                  <div style={{ fontWeight: 700 }}>{lesson.title}</div>
                  <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>{lesson.description}</div>
                </div>

                <div className="admin-curriculum-meta">
                  <span className="pill pill-navy">
                    {(
                      {
                        VIDEO: 'فيديو',
                        PDF: 'ملف PDF',
                        IMAGE: 'صورة',
                        EXERCISE: 'تمرين',
                      } as Record<string, string>
                    )[lesson.type] || lesson.type}
                  </span>
                  <span>{lesson.duration} دقيقة</span>
                </div>
                <div className="admin-curriculum-actions">
                  {lesson.quiz ? (
                    <>
                      <span
                        className="pill"
                        style={{
                          background: 'rgba(27,58,107,.08)',
                          color: 'var(--navy)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <Icon name="check" /> اختبار مضاف
                      </span>
                      <button
                        className="btn btn-sm btn-outline"
                        onClick={() => openEditQuiz(lesson)}
                      >
                        تعديل الاختبار
                      </button>
                    </>
                  ) : (
                    <button
                      className="btn btn-sm btn-outline"
                      onClick={() => openQuizModal(lesson)}
                    >
                      إضافة اختبار
                    </button>
                  )}
                  <button
                    className="btn btn-sm btn-outline"
                    style={{ color: '#dc2626', boxShadow: 'inset 0 0 0 1.5px #dc2626' }}
                    onClick={() => handleDelete(lesson.id)}
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Add lesson modal ── */}
      {showModal && (
        <div
          className="modal-bg"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowModal(false);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="lesson-dialog-title"
            dir="rtl"
          >
            <div className="modal-head">
              <div>
                <h3 id="lesson-dialog-title">إضافة مادة للمنهج</h3>
              </div>
              <button
                className="modal-x"
                aria-label="إغلاق نافذة إضافة المادة"
                onClick={() => setShowModal(false)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            <form ref={formRef} onSubmit={handleAddLesson} className="modal-body">
              <div className="field">
                <label htmlFor="l-title">اسم المادة</label>
                <input
                  id="l-title"
                  className="input"
                  type="text"
                  required
                  autoFocus
                  placeholder="مثال: مقدمة في الحروف العربية"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="field">
                <label htmlFor="l-desc">الوصف</label>
                <textarea
                  id="l-desc"
                  className="input"
                  rows={3}
                  required
                  placeholder="ما الذي تتناوله هذه المادة؟"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  style={{ height: 78, padding: '12px 16px' }}
                />
              </div>

              <div className="grid-2">
                <div className="field">
                  <label htmlFor="l-type">نوع المادة</label>
                  <select
                    id="l-type"
                    className="input"
                    value={type}
                    onChange={(e) => setType(e.target.value as ContentType)}
                  >
                    <option value="VIDEO">فيديو</option>
                    <option value="PDF">ملف PDF</option>
                    <option value="IMAGE">صورة</option>
                    <option value="EXERCISE">تمرين</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="l-duration">المدة بالدقائق</label>
                  <input
                    id="l-duration"
                    className="input"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="0"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="l-url">رابط المادة</label>
                <input
                  id="l-url"
                  className="input"
                  type="text"
                  required
                  placeholder="https://…"
                  value={contentUrl}
                  onChange={(e) => setContentUrl(e.target.value)}
                />
              </div>

              {formError && <PopupNotice className="auth-error">{formError}</PopupNotice>}
            </form>

            <div className="modal-foot">
              <button className="btn btn-outline" type="button" onClick={() => setShowModal(false)}>
                إلغاء
              </button>
              <button
                className="btn btn-gold"
                type="button"
                disabled={submitting}
                style={{ opacity: submitting ? 0.65 : 1 }}
                onClick={() => formRef.current?.requestSubmit()}
              >
                {submitting ? 'جارٍ الإضافة…' : 'إضافة المادة'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Add quiz modal ── */}
      {quizLesson && (
        <div
          className="modal-bg"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuizLesson(null);
          }}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="quiz-dialog-title"
            dir="rtl"
            style={{ maxWidth: 640 }}
          >
            <div className="modal-head">
              <div>
                <h3 id="quiz-dialog-title">
                  {quizMode === 'edit' ? 'تعديل الاختبار' : 'إضافة اختبار'}
                </h3>
                <p className="muted" style={{ fontSize: 13, margin: '4px 0 0' }}>
                  للمادة: {quizLesson.title}
                </p>
              </div>
              <button
                className="modal-x"
                aria-label="إغلاق نافذة الاختبار"
                onClick={() => setQuizLesson(null)}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>

            {quizLoading ? (
              <div
                className="modal-body"
                style={{
                  textAlign: 'center',
                  color: 'var(--ink-3)',
                  fontSize: 14,
                  padding: '32px 28px',
                }}
              >
                جارٍ تحميل الاختبار…
              </div>
            ) : (
              <div className="modal-body" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="q-title">عنوان الاختبار</label>
                    <input
                      id="q-title"
                      className="input"
                      type="text"
                      required
                      value={quizTitle}
                      onChange={(e) => setQuizTitle(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="q-pass">درجة النجاح (%)</label>
                    <input
                      id="q-pass"
                      className="input"
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      value={passingScore}
                      onChange={(e) => setPassingScore(e.target.value)}
                    />
                  </div>
                </div>

                {questions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="card pad"
                    style={{ marginTop: 16, background: 'var(--paper)' }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8,
                      }}
                    >
                      <b style={{ fontSize: 14 }}>السؤال {qIdx + 1}</b>
                      {questions.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          style={{
                            color: '#dc2626',
                            boxShadow: 'inset 0 0 0 1.5px #dc2626',
                            padding: '2px 10px',
                          }}
                          onClick={() => removeQuestion(qIdx)}
                        >
                          حذف السؤال
                        </button>
                      )}
                    </div>

                    <div className="field">
                      <label>نص السؤال</label>
                      <input
                        className="input"
                        type="text"
                        value={q.text}
                        onChange={(e) => updateQuestion(qIdx, { text: e.target.value })}
                        placeholder="مثال: ما الحرف الذي تبدأ به كلمة أسد؟"
                      />
                    </div>

                    <div className="field">
                      <label>نوع السؤال</label>
                      <select
                        className="input"
                        value={q.questionType}
                        onChange={(e) => {
                          const questionType = e.target.value as QuestionType;
                          if (questionType === 'TRUE_FALSE') {
                            updateQuestion(qIdx, {
                              questionType,
                              options: ['True', 'False'],
                              correctAnswer: '',
                            });
                          } else if (questionType === 'WRITTEN') {
                            updateQuestion(qIdx, { questionType, options: [], correctAnswer: '' });
                          } else {
                            updateQuestion(qIdx, {
                              questionType,
                              options: ['', ''],
                              correctAnswer: '',
                            });
                          }
                        }}
                      >
                        <option value="MCQ">اختيار من متعدد</option>
                        <option value="TRUE_FALSE">صح أو خطأ</option>
                        <option value="WRITTEN">إجابة كتابية</option>
                      </select>
                    </div>

                    {q.questionType === 'MCQ' && (
                      <div className="field">
                        <label>الخيارات والإجابة الصحيحة</label>
                        {q.options.map((opt, oIdx) => (
                          <div
                            key={oIdx}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              marginBottom: 6,
                            }}
                          >
                            <input
                              type="radio"
                              name={`correct-${qIdx}`}
                              checked={!!opt && q.correctAnswer === opt}
                              onChange={() => updateQuestion(qIdx, { correctAnswer: opt })}
                              aria-label={`تحديد الخيار ${oIdx + 1} إجابة صحيحة`}
                            />
                            <input
                              className="input"
                              type="text"
                              style={{ flex: 1 }}
                              value={opt}
                              placeholder={`الخيار ${oIdx + 1}`}
                              onChange={(e) => updateOption(qIdx, oIdx, e.target.value)}
                            />
                            {q.options.length > 2 && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                style={{ padding: '4px 10px' }}
                                onClick={() => removeOption(qIdx, oIdx)}
                                aria-label="حذف الخيار"
                              >
                                <Icon name="close" />
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() => addOption(qIdx)}
                        >
                          إضافة خيار
                        </button>
                      </div>
                    )}

                    {q.questionType === 'TRUE_FALSE' && (
                      <div className="field">
                        <label>الإجابة الصحيحة</label>
                        {(['True', 'False'] as const).map((opt) => (
                          <label
                            key={opt}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              marginBottom: 6,
                              fontSize: 14,
                              cursor: 'pointer',
                            }}
                          >
                            <input
                              type="radio"
                              name={`correct-${qIdx}`}
                              checked={q.correctAnswer === opt}
                              onChange={() => updateQuestion(qIdx, { correctAnswer: opt })}
                            />
                            {opt === 'True' ? 'صح' : 'خطأ'}
                          </label>
                        ))}
                      </div>
                    )}

                    {q.questionType === 'WRITTEN' && (
                      <p className="muted" style={{ fontSize: 13 }}>
                        يكتب الطالب إجابته، ثم يراجعها المعلم ويقيّمها.
                      </p>
                    )}

                    <div className="field" style={{ maxWidth: 140 }}>
                      <label>النقاط</label>
                      <input
                        className="input"
                        type="number"
                        min="1"
                        step="1"
                        value={q.points}
                        onChange={(e) => updateQuestion(qIdx, { points: e.target.value })}
                      />
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ marginTop: 16 }}
                  onClick={addQuestion}
                >
                  إضافة سؤال
                </button>

                {quizError && (
                  <PopupNotice className="auth-error" style={{ marginTop: 16 }}>
                    {quizError}
                  </PopupNotice>
                )}
              </div>
            )}

            <div className="modal-foot">
              <button className="btn btn-outline" type="button" onClick={() => setQuizLesson(null)}>
                إلغاء
              </button>
              <button
                className="btn btn-gold"
                type="button"
                disabled={quizSubmitting || quizLoading}
                style={{ opacity: quizSubmitting || quizLoading ? 0.65 : 1 }}
                onClick={handleSaveQuiz}
              >
                {quizSubmitting
                  ? 'جارٍ الحفظ…'
                  : quizMode === 'edit'
                    ? 'حفظ التعديلات'
                    : 'حفظ الاختبار'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
