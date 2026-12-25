'use client';
import { GameHomeworkReport } from '../game-city/GameHomework';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Shell, icon, request, useData } from './TeacherBatchA';
import { useStudentLanguage } from '@/components/student-stitch/localization';
import { useLanguage } from '../shared/LanguageProvider';
import { levelLabel, formatDate, formatNumber } from '../shared/locale';
import { teacherError, localizeTeacher, teacherText } from './teacher-localization';

const root = '/api/teacher/batch-c';
const card =
  'bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/40 flex flex-col gap-gutter-md';
const main =
  'flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg';
const grid =
  'flex-1 max-w-[1140px] w-full mx-auto px-page-margin lg:px-gutter-lg py-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start';
const small = 'font-label text-label-sm text-light-on-surface-variant';
const title = 'font-title text-title-lg text-primary-navy dark:text-dark-on-surface';
const field =
  'p-gutter-md rounded-md bg-light-surface dark:bg-dark-surface-container border border-light-outline-variant text-body-md';
const gold =
  'inline-flex items-center justify-center min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B] disabled:opacity-50';
const soft =
  'inline-flex items-center justify-center min-h-11 px-gutter-lg rounded-full bg-soft-blue text-primary-navy font-label text-label-sm disabled:opacity-50';
function State({ loading, error, empty }: { loading: boolean; error: string; empty?: boolean }) {
  const english = useStudentLanguage();
  return loading ? (
    <p role="status">{english ? 'Loading data…' : 'جارٍ تحميل البيانات…'}</p>
  ) : error ? (
    <p role="alert" className="text-light-error">
      {teacherError(error, english)}
    </p>
  ) : empty ? (
    <p className={small}>{english ? 'No data available yet.' : 'لا توجد بيانات متاحة بعد.'}</p>
  ) : null;
}
function Feedback({ error, message }: { error: string; message: string }) {
  const english = useStudentLanguage();
  return error ? (
    <p role="alert" className="text-light-error">
      {teacherError(error, english)}
    </p>
  ) : message ? (
    <p role="status" className="text-light-success">
      {localizeTeacher(message, english)}
    </p>
  ) : null;
}
function useLessonTime() {
  const { language } = useLanguage();
  return (value: string) => formatDate(language, new Date(value), { dateStyle: 'medium', timeStyle: 'short' });
}

type Writing = {
  id: string;
  version: number;
  verdict: string;
  feedback: string;
  strokes: unknown;
  guidance: unknown;
  submittedAt: string;
  reviewedAt: string | null;
  student: { user: { name: string } };
  task: {
    id?: string;
    title: string;
    word: string;
    guides: unknown;
    mode: string;
    sessionId?: string;
    session?: { id: string; title: string; courseId: string };
  };
};
export function HandwritingQueue() {
  const time = useLessonTime();
  const { data, error, loading } = useData<Writing[]>(`${root}/writing`);
  return (
    <Shell active="students">
      <main className={main}>
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
            تقييم الخط والكتابة
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            محاولات الطلاب من حصصك فقط.
          </p>
        </div>
        <State loading={loading} error={error} empty={!data?.length} />
        <section className="flex flex-col gap-gutter-sm">
          {data?.map((a) => (
            <Link
              key={a.id}
              href={`/teacher/handwriting/${a.id}`}
              className={`${card} flex-row justify-between items-center`}
            >
              <div>
                <h2 className="font-title text-title-md text-primary-navy">
                  <bdi dir="auto">{a.student.user.name}</bdi> — <bdi dir="auto">{a.task.title}</bdi>
                </h2>
                <p className={small}>{time(a.submittedAt)}</p>
              </div>
              <span className={soft}>{a.reviewedAt ? 'عرض التقييم' : 'تقييم الخط'}</span>
            </Link>
          ))}
        </section>
      </main>
    </Shell>
  );
}
export function HandwritingAssessment({ attemptId }: { attemptId: string }) {
  const english = useStudentLanguage();
  const { data, error, loading, setData } = useData<Writing>(`${root}/writing/${attemptId}`);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const [tool, setTool] = useState<'draw' | 'comment'>('draw');
  useEffect(() => {
    if (data) setFeedback(data.feedback);
  }, [data]);
  async function review(verdict: 'ACHIEVED' | 'PRACTICE') {
    if (!data || busy) return;
    setBusy(true);
    setFailure('');
    try {
      const updated = await request<Writing>(`/api/writing/attempts/${attemptId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ version: data.version, verdict, feedback }),
      });
      setData({ ...data, ...updated });
      setNotice('نُشر تقييم الخط للطالب وولي أمره.');
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Shell
      active="students"
      contextual={{
        width: 1140,
        naturalTitle: true,
        title: `${teacherText('تقييم الخط:', english)} ${data?.student.user.name ?? ''}`,
        back: '/teacher/handwriting',
        backLabel: 'الواجبات',
        action: data?.guidance ? (
          <span className="px-gutter-md py-gutter-xs rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">
            مؤشر آلي استرشادي
          </span>
        ) : (
          <span />
        ),
      }}
    >
      <main className={grid}>
        <State loading={loading} error={error} />
        {data && (
          <>
            <section className={`${card} lg:col-span-7`}>
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-md text-primary-navy">
                  مقارنة كتابة الطالب بالحرف المرجعي
                </h2>
                <div className="flex gap-gutter-xs">
                  <button
                    type="button"
                    aria-label="قلم تصحيح"
                    aria-pressed={tool === 'draw'}
                    onClick={() => setTool('draw')}
                    className={`w-10 h-10 rounded-full flex items-center justify-center ${tool === 'draw' ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}
                  >
                    {icon('draw', 18)}
                  </button>
                  <button
                    type="button"
                    aria-label="إضافة تعليق على اللوحة"
                    aria-pressed={tool === 'comment'}
                    onClick={() => {
                      setTool('comment');
                      document.getElementById('writing-feedback')?.focus();
                    }}
                    className={`w-10 h-10 rounded-full flex items-center justify-center ${tool === 'comment' ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}
                  >
                    {icon('add_comment', 18)}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <div className="rounded-xl bg-warm-cream p-gutter-lg flex flex-col items-center justify-center min-h-[200px] border border-primary-gold/30">
                  <span className="font-label text-label-sm text-light-secondary mb-2">
                    الحرف المرجعي
                  </span>
                  <span className="font-display text-display-lg text-primary-navy">
                    <bdi dir="auto">{data.task.word}</bdi>
                  </span>
                </div>
                <div className="rounded-xl bg-soft-canvas p-gutter-lg flex flex-col items-center justify-center min-h-[200px] border-2 border-dashed border-primary-navy/30">
                  <span className={`${small} mb-2`}>كتابة الطالب المرسلة</span>
                  <WritingStrokes strokes={data.strokes} />
                </div>
              </div>
            </section>
            <aside className={`${card} lg:col-span-5`}>
              <h2 className={title}>القرار التعليمي النهائي</h2>
              <p className={small}>التقييم الآلي استرشادي فقط؛ المعلمة تعتمد النتيجة النهائية.</p>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-primary-navy">
                  ملاحظات الخط والنقاط
                </span>
                <textarea
                  id="writing-feedback"
                  rows={3}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  className={field}
                />
              </label>
              <Feedback error={failure} message={notice} />
              <button
                type="button"
                disabled={busy || feedback.trim().length < 2}
                onClick={() => void review('ACHIEVED')}
                className={gold}
              >
                اعتماد الخط ونشر النتيجة
              </button>
              <button
                type="button"
                disabled={busy || feedback.trim().length < 2}
                onClick={() => void review('PRACTICE')}
                className={soft}
              >
                طلب محاولة أخرى من الطالب
              </button>
            </aside>
          </>
        )}
      </main>
    </Shell>
  );
}
function WritingStrokes({ strokes }: { strokes: unknown }) {
  const paths = Array.isArray(strokes) ? (strokes as { x: number; y: number }[][]) : [];
  return (
    <svg viewBox="0 0 1000 400" role="img" aria-label="رسم الطالب" className="w-full h-16">
      <g fill="none" stroke="#093B54" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
        {paths.map((path, i) => (
          <polyline
            key={i}
            points={Array.isArray(path) ? path.map((p) => `${p.x},${p.y}`).join(' ') : ''}
          />
        ))}
      </g>
    </svg>
  );
}

type Placement = {
  id: string;
  studentId: string;
  status: string;
  recommendedLevel: string | null;
  teacherNote: string;
  skillRatings: Record<string, string> | null;
  publishedAt: string | null;
  answers: unknown;
  student: { age: number; user: { name: string } };
  slots: { id: string; startsAt: string }[];
};
type Slot = {
  id: string;
  startsAt: string;
  durationMinutes: number;
  student: Placement['student'] | null;
  attempt: {
    id: string;
    status: string;
    recommendedLevel: string | null;
    publishedAt: string | null;
  } | null;
};
export function PlacementSchedule() {
  const english = useStudentLanguage();
  const time = useLessonTime();
  const { data, error, loading } = useData<{ slots: Slot[]; attempts: Placement[] }>(
    `${root}/placements`
  );
  const router = useRouter();
  const [failure, setFailure] = useState('');
  const [starting, setStarting] = useState('');
  const entries = [
    ...(data?.slots.map((s) => ({
      id: s.attempt?.id ?? s.id,
      slotId: s.id,
      student: s.student,
      at: s.startsAt,
      status: s.attempt?.publishedAt ?? null,
      level: s.attempt?.recommendedLevel ?? null,
      hasAttempt: !!s.attempt,
    })) ?? []),
    ...(data?.attempts.map((a) => ({
      id: a.id,
      slotId: '',
      student: a.student,
      at: '',
      status: a.publishedAt,
      level: a.recommendedLevel,
      hasAttempt: true,
    })) ?? []),
  ];
  async function start(slotId: string) {
    setStarting(slotId);
    setFailure('');
    try {
      const attempt = await request<{ id: string }>(`${root}/placements/slots/${slotId}/start`, {
        method: 'POST',
      });
      router.push(`/teacher/placement/${attempt.id}`);
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setStarting('');
    }
  }
  return (
    <Shell active="schedule">
      <main className={main}>
        <div>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
            تقييمات تحديد المستوى
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            جلسات التقييم المجانية المجدولة مع مراجعة نتائج الاختبار التفاعلي المبدئي.
          </p>
        </div>
        <State loading={loading} error={error} empty={!entries.length} />
        <Feedback error={failure} message="" />
        <section className="flex flex-col gap-gutter-md">
          {entries.map((entry, i) => (
            <article
              key={entry.id}
              className={`${card} ${i === 0 ? 'border-2 border-primary-gold/40' : ''} sm:flex-row sm:items-center justify-between`}
            >
              <div>
                <div className="flex items-center gap-gutter-xs">
                  <span
                    className={`px-gutter-sm py-0.5 rounded-full font-label text-label-sm ${entry.status ? 'bg-light-success-container text-light-on-success-container' : 'bg-light-warning-container text-light-on-warning-container'}`}
                  >
                    {entry.status
                      ? `${teacherText('مكتمل •', english)} ${time(entry.status)}`
                      : entry.at
                        ? `${teacherText('قادم •', english)} ${time(entry.at)}`
                        : 'بانتظار التقييم'}
                  </span>
                  {entry.level ? (
                    <span className={small}>التوصية: {levelLabel(entry.level, english)}</span>
                  ) : (
                    <span className={small}>الاختبار: غير مصحح</span>
                  )}
                </div>
                <h2 className="font-title text-title-md text-primary-navy mt-1">
                  <bdi dir="auto">{entry.student?.user.name}</bdi>{' '}
                  {entry.student?.age ? `(${formatNumber(english ? 'en' : 'ar', entry.student.age)} ${teacherText('سنوات)', english)}` : ''}
                </h2>
                {!entry.status && (
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    راجع مهارات القراءة والنطق مع الطالب في الموعد المحدد.
                  </p>
                )}
              </div>
              {entry.hasAttempt ? (
                <Link
                  href={`/teacher/placement/${entry.id}`}
                  className={entry.status ? soft : gold}
                >
                  {entry.status ? 'عرض التقرير' : 'بدء التقييم'}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={starting === entry.slotId}
                  onClick={() => void start(entry.slotId)}
                  className={gold}
                >
                  بدء التقييم
                </button>
              )}
            </article>
          ))}
        </section>
      </main>
    </Shell>
  );
}
type Rubric = {
  id: string;
  title: string;
  skills: { key: string; label: string; options: string[] }[];
  levels: string[];
};
export function PlacementWorkspace({ attemptId }: { attemptId: string }) {
  const english = useStudentLanguage();
  const { data, error, loading, setData } = useData<{ attempt: Placement; rubric: Rubric | null }>(
    `${root}/placements/${attemptId}`
  );
  const [ratings, setRatings] = useState<Record<string, string>>({});
  const [level, setLevel] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (data) {
      setRatings(data.attempt.skillRatings ?? {});
      setLevel(data.attempt.recommendedLevel ?? '');
      setNote(data.attempt.teacherNote ?? '');
    }
  }, [data]);
  async function publish() {
    if (!data || busy) return;
    setBusy(true);
    setFailure('');
    try {
      const attempt = await request<Placement>(`${root}/placements/${attemptId}/publish`, {
        method: 'POST',
        body: JSON.stringify({ skillRatings: ratings, recommendedLevel: level, teacherNote: note }),
      });
      setData({ ...data, attempt });
      setMessage('نُشرت النتيجة للطالب وولي الأمر.');
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Shell
      active="schedule"
      contextual={{
        width: 1140,
        title: `${teacherText('تقييم تحديد المستوى:', english)} ${data?.attempt.student.user.name ?? ''}`,
        naturalTitle: true,
        back: '/teacher/placement',
        backLabel: 'جدول التقييمات',
        action: (
          <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm">
            {data?.attempt.student.age ?? '—'} سنوات
          </span>
        ),
      }}
    >
      <main className={grid}>
        <State loading={loading} error={error} />
        {data && (
          <>
            <section className={`${card} lg:col-span-7 relative`}>
              <h2 className={title}>قائمة تقييم المهارات الأربع</h2>
              {data.rubric ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                  {data.rubric.skills.map((skill, i) => (
                    <label
                      key={skill.key}
                      className="p-gutter-md rounded-xl bg-soft-canvas flex flex-col gap-gutter-xs"
                    >
                      <span className="font-title text-title-md text-primary-navy">
                        {i + 1}. {skill.label}
                      </span>
                      <select
                        disabled={!!data.attempt.publishedAt}
                        value={ratings[skill.key] ?? ''}
                        onChange={(e) => setRatings({ ...ratings, [skill.key]: e.target.value })}
                        className="min-h-11 rounded-md border-light-outline-variant text-body-md"
                      >
                        <option value="">اختر التقييم</option>
                        {skill.options.map((x) => (
                          <option key={x} value={x}>
                            {x}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              ) : (
                <p className={small}>لم تنشر الإدارة معايير التقييم بعد.</p>
              )}
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-primary-navy">
                  ملاحظات المعلمة لولي الأمر
                </span>
                <textarea
                  rows={3}
                  value={note}
                  disabled={!!data.attempt.publishedAt}
                  onChange={(e) => setNote(e.target.value)}
                  className={field}
                />
              </label>
              <details className="absolute top-6 left-6 text-label-sm text-primary-navy">
                <summary className="cursor-pointer" aria-label="إجابات الاختبار المبدئي">
                  {icon('quiz', 18)}
                </summary>
                <pre className="absolute left-0 top-full z-20 w-64 max-h-60 overflow-auto whitespace-pre-wrap rounded-xl bg-light-surface p-gutter-md shadow-lg">
                  {JSON.stringify(data.attempt.answers, null, 2)}
                </pre>
              </details>
            </section>
            <aside className={`${card} lg:col-span-5`}>
              <h2 className={title}>المستوى التعليمي الموصى به</h2>
              <div className="relative p-gutter-md rounded-xl bg-warm-cream border border-primary-gold/40">
                <span className="font-label text-label-sm text-light-secondary">
                  التوصية المعتمدة
                </span>
                <p className="font-title text-title-lg text-primary-navy mt-1">
                  {level ? levelLabel(level, english) : 'اختر المستوى'}
                </p>
                <select
                  aria-label="المستوى التعليمي الموصى به"
                  value={level}
                  disabled={!!data.attempt.publishedAt || !data.rubric}
                  onChange={(e) => setLevel(e.target.value)}
                  className="absolute inset-0 w-full h-full opacity-0"
                >
                  <option value="">اختر المستوى</option>
                  {data.rubric?.levels.map((x) => (
                    <option key={x} value={x}>
                      {levelLabel(x, english)}
                    </option>
                  ))}
                </select>
              </div>
              <Feedback error={failure} message={message} />
              <button
                type="button"
                onClick={() => void publish()}
                disabled={
                  busy ||
                  !!data.attempt.publishedAt ||
                  !data.rubric ||
                  !level ||
                  note.trim().length < 3 ||
                  data.rubric.skills.some((s) => !ratings[s.key])
                }
                className={gold}
              >
                اعتماد وإرسال النتيجة لولي الأمر
              </button>
            </aside>
          </>
        )}
      </main>
    </Shell>
  );
}

type Progress = {
  student: { id: string; level: string; user: { name: string } };
  progress: {
    rule: {
      id: string;
      course: { title: string };
      fromLevel: string;
      toLevel: string;
      minCompletedLessons: number;
      minAchievedSkills: number;
      minPublishedReports: number;
    };
    completedLessons: number;
    achievedSkills: number;
    publishedReports: number;
  }[];
  recommendation: string;
};
export function LevelProgression({ studentId }: { studentId: string }) {
  const english = useStudentLanguage();
  const { data, error, loading, setData } = useData<Progress>(`${root}/progression/${studentId}`);
  const [ruleId, setRuleId] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (data) setNote(data.recommendation ?? '');
  }, [data]);
  const selected = data?.progress.find((p) => p.rule.id === (ruleId || data.progress[0]?.rule.id));
  const eligible =
    !!selected &&
    selected.completedLessons >= selected.rule.minCompletedLessons &&
    selected.achievedSkills >= selected.rule.minAchievedSkills &&
    selected.publishedReports >= selected.rule.minPublishedReports;
  async function recommend() {
    if (!selected || busy) return;
    setBusy(true);
    setFailure('');
    try {
      await request(`${root}/progression/${studentId}/recommend`, {
        method: 'POST',
        body: JSON.stringify({ ruleId: selected.rule.id, recommendation: note }),
      });
      setMessage('حُفظت توصية التدريب في ملف الطالب.');
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function approve() {
    if (!selected || busy) return;
    setBusy(true);
    setFailure('');
    try {
      await request(`${root}/progression/${studentId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ ruleId: selected.rule.id, recommendation: note }),
      });
      setData({
        ...data!,
        student: { ...data!.student, level: selected.rule.toLevel },
        progress: [],
      });
      setMessage('اعتمد المستوى الجديد وأُبلغ الطالب.');
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Shell
      active="students"
      contextual={{
        width: 960,
        naturalTitle: true,
        title: 'ترقية مستوى الطالب',
        back: `/teacher/students/${studentId}`,
        backLabel: 'ملف الطالب',
        action: <span className={small}><bdi dir="auto">{data?.student.user.name}</bdi></span>,
      }}
    >
      <main className="flex-1 max-w-[960px] w-full mx-auto px-page-margin lg:px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
        <State loading={loading} error={error} />
        {data && (
          <section className={card}>
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <div>
                <span className={small}>المستوى الحالي</span>
                <h2 className="font-headline text-headline-md text-primary-navy">
                  {levelLabel(data.student.level, english)}
                </h2>
              </div>
              {selected && (
                <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm tabular-nums">
                  الدروس المكتملة: {formatNumber(english ? 'en' : 'ar', selected.completedLessons)}
                </span>
              )}
            </div>
            {data.progress.length ? (
              <>
                {data.progress.length > 1 && (
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-lg text-primary-navy">
                      معيار الترقية المعتمد
                    </span>
                    <select
                      value={selected?.rule.id ?? ''}
                      onChange={(e) => setRuleId(e.target.value)}
                      className={field}
                    >
                      {data.progress.map((p) => (
                        <option key={p.rule.id} value={p.rule.id}>
                          {p.rule.course.title} — {levelLabel(p.rule.toLevel, english)}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {selected && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                    <div className="p-gutter-md rounded-xl bg-soft-canvas">
                      <span className={small}>الدروس المكتملة</span>
                      <p className="font-title text-title-md text-primary-navy tabular-nums">
                        {formatNumber(english ? 'en' : 'ar', selected.completedLessons)} / {formatNumber(english ? 'en' : 'ar', selected.rule.minCompletedLessons)}
                      </p>
                    </div>
                    <div className="p-gutter-md rounded-xl bg-soft-canvas">
                      <span className={small}>المهارات المتقنة</span>
                      <p className="font-title text-title-md text-light-success tabular-nums">
                        {selected.achievedSkills} / {selected.rule.minAchievedSkills}
                      </p>
                    </div>
                    <div className="p-gutter-md rounded-xl bg-soft-canvas">
                      <span className={small}>المستوى المقترح</span>
                      <p className="font-title text-title-md text-primary-navy">
                        {levelLabel(selected.rule.toLevel, english)}
                      </p>
                    </div>
                  </div>
                )}
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-primary-navy">توصية المعلمة</span>
                  <textarea
                    rows={3}
                    className={field}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
                <Feedback error={failure} message={message} />
                <div className="flex flex-wrap gap-gutter-sm">
                  <button
                    type="button"
                    disabled={!eligible || busy || note.trim().length < 3}
                    onClick={() => void approve()}
                    className={`${gold} w-full sm:w-auto sm:flex-1`}
                  >
                    اعتماد الترقية ل{levelLabel(selected?.rule.toLevel.split(' —')[0] ?? '', english)}
                  </button>
                  <button
                    type="button"
                    title={
                      selected
                        ? `${teacherText('التقارير المنشورة:', english)} ${formatNumber(english ? 'en' : 'ar', selected.publishedReports)} / ${formatNumber(english ? 'en' : 'ar', selected.rule.minPublishedReports)}`
                        : undefined
                    }
                    disabled={busy || note.trim().length < 3}
                    onClick={() => void recommend()}
                    className={`${soft} w-full sm:w-auto`}
                  >
                    التوصية بتدريب إضافي أولاً
                  </button>
                </div>
              </>
            ) : (
              <p className={small}>لم تُعد الإدارة معيار ترقية لهذا المستوى والدورة بعد.</p>
            )}
          </section>
        )}
      </main>
    </Shell>
  );
}

type Session = {
  id: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  status: string;
  course: { title: string; timeZone: string };
  attendance?: unknown[];
};
type AttendanceRow = {
  id: string;
  name: string;
  verifiedJoined: boolean;
  verifiedMinutes: number;
  status: string;
  note: string;
};
export function AttendanceManagement() {
  const time = useLessonTime();
  const { data: sessionList, error, loading } = useData<Session[]>(`${root}/sessions`);
  const [sessionId, setSessionId] = useState('');
  const activeId = sessionId || sessionList?.[0]?.id || '';
  const {
    data,
    error: detailError,
    loading: detailLoading,
    setData,
  } = useData<{ session: Session; students: AttendanceRow[] }>(
    activeId ? `${root}/sessions/${activeId}/attendance` : ''
  );
  const [saving, setSaving] = useState('');
  const [failure, setFailure] = useState('');
  const [message, setMessage] = useState('');
  async function save(row: AttendanceRow, status: string, note: string) {
    if (!data || saving) return;
    setSaving(row.id);
    setFailure('');
    try {
      await request(`${root}/sessions/${activeId}/attendance/${row.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status, note }),
      });
      setData({
        ...data,
        students: data.students.map((s) => (s.id === row.id ? { ...s, status, note } : s)),
      });
      setMessage('حُفظت المراجعة مع الاحتفاظ بسجل دخول الفصل.');
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setSaving('');
    }
  }
  return (
    <Shell active="students">
      <main className={main}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
              إدارة الحضور والغياب
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              يُحتسب الحضور ومدة البقاء تلقائياً من الفصل الافتراضي مع إمكانية التعديل وإضافة
              ملاحظات.
            </p>
          </div>
          <select
            aria-label="اختر الحصة"
            value={activeId}
            onChange={(e) => setSessionId(e.target.value)}
            className="min-h-11 px-gutter-md rounded-full bg-soft-blue border-0 text-primary-navy font-label text-label-sm"
          >
            {sessionList?.map((s) => (
              <option dir="auto" key={s.id} value={s.id}>
                {s.course.title} — {s.title} {time(s.scheduledAt)}
              </option>
            ))}
          </select>
        </div>
        <State
          loading={loading || detailLoading}
          error={error || detailError}
          empty={!sessionList?.length}
        />
        <Feedback error={failure} message={message} />
        {data && (
          <section className={`${card} gap-gutter-sm`}>
            {data.students.map((row) => (
              <AttendanceEditor
                key={row.id}
                row={row}
                duration={data.session.durationMinutes}
                disabled={saving === row.id}
                onSave={save}
              />
            ))}
          </section>
        )}
      </main>
    </Shell>
  );
}
function AttendanceEditor({
  row,
  duration,
  disabled,
  onSave,
}: {
  row: AttendanceRow;
  duration: number;
  disabled: boolean;
  onSave: (row: AttendanceRow, status: string, note: string) => void;
}) {
  const english = useStudentLanguage();
  const [status, setStatus] = useState(row.status);
  const [note, setNote] = useState(row.note);
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    setStatus(row.status);
    setNote(row.note);
  }, [row]);
  const statusText: Record<string, string> = {
    PRESENT: 'حاضرة',
    LATE: 'متأخر',
    ABSENT: 'غائب',
    EXCUSED: 'بعذر',
  };
  const statusColor: Record<string, string> = {
    PRESENT: 'bg-light-success-container text-light-on-success-container',
    LATE: 'bg-light-warning-container text-light-on-warning-container',
    ABSENT: 'bg-light-error-container text-light-on-error-container',
    EXCUSED: 'bg-soft-blue text-primary-navy',
  };
  return localizeTeacher(
    <article className="p-gutter-md rounded-xl bg-soft-canvas flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
      <div>
        <h2 className="font-title text-title-md text-primary-navy"><bdi dir="auto">{row.name}</bdi></h2>
        <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
          مدة الحضور التلقائية: {formatNumber(english ? 'en' : 'ar', row.verifiedMinutes)} / {formatNumber(english ? 'en' : 'ar', duration)} دقيقة
        </span>
      </div>
      {!editing ? (
        <button
          type="button"
          aria-label={`${teacherText('تعديل حضور', english)} ${row.name}`}
          onClick={() => setEditing(true)}
          className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${statusColor[row.status] ?? statusColor.ABSENT}`}
        >
          {statusText[row.status] ?? row.status}
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-gutter-xs">
          <select
            aria-label={`${teacherText('حضور', english)} ${row.name}`}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-gutter-md py-gutter-xs rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm"
          >
            <option value="PRESENT">حاضر</option>
            <option value="LATE">متأخر</option>
            <option value="ABSENT">غائب</option>
            <option value="EXCUSED">بعذر</option>
          </select>
          <input
            aria-label={`${teacherText('ملاحظة', english)} ${row.name}`}
            placeholder="ملاحظة"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="min-h-10 max-w-36 rounded-md border border-light-outline-variant px-2 text-sm"
          />
          <button
            type="button"
            disabled={disabled || (status === row.status && note === row.note)}
            onClick={() => {
              onSave(row, status, note);
              setEditing(false);
            }}
            className={soft}
          >
            حفظ
          </button>
          <button type="button" onClick={() => setEditing(false)} className={soft}>
            إلغاء
          </button>
        </div>
      )}
    </article>,
    english
  );
}

type ReportData = {
  session: Session & {
    materials: { title: string }[];
    teacherGames: { game: { title: string } }[];
  };
  student: AttendanceRow;
  report: {
    performance: string;
    participationCount: number;
    homework: string;
    note: string;
    version: number;
    publishedAt: string | null;
  } | null;
  activities: string[];
  assignedGames: string[];
  gameAttempts: { score: number; maxScore: number }[];
};
export function LessonReport({ sessionId, studentId }: { sessionId: string; studentId: string }) {
  const english = useStudentLanguage();
  const { data, error, loading, setData } = useData<ReportData>(
    `${root}/sessions/${sessionId}/report/${studentId}`
  );
  const [note, setNote] = useState('');
  const [performance, setPerformance] = useState('NOT_ASSESSED');
  const [participation, setParticipation] = useState(0);
  const [homework, setHomework] = useState('NOT_ASSIGNED');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (data) {
      setNote(data.report?.note ?? '');
      setPerformance(data.report?.performance ?? 'NOT_ASSESSED');
      setParticipation(data.report?.participationCount ?? 0);
      setHomework(data.report?.homework ?? 'NOT_ASSIGNED');
    }
  }, [data]);
  async function save(publish: boolean) {
    if (!data || busy) return;
    setBusy(true);
    setFailure('');
    try {
      const report = await request<NonNullable<ReportData['report']>>(
        `/api/teacher/reports/${sessionId}/${studentId}`,
        {
          method: 'PUT',
          body: JSON.stringify({
            performance,
            participationCount: participation,
            homework,
            note,
            version: data.report?.version ?? 0,
            publish,
          }),
        }
      );
      setData({ ...data, report });
      setMessage(publish ? 'نُشر التقرير لولي الأمر.' : 'حُفظت المسودة.');
    } catch (e) {
      setFailure((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const total = data?.gameAttempts.reduce((n, g) => n + g.maxScore, 0) ?? 0;
  const score = data?.gameAttempts.reduce((n, g) => n + g.score, 0) ?? 0;
  return (
    <Shell
      active="students"
      contextual={{
        width: 1040,
        naturalTitle: true,
        title: `${teacherText('تقرير الحصة:', english)} ${data?.student.name ?? ''}`,
        back: '/teacher/progress-reports',
        backLabel: 'الرئيسية',
        action: (
          <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm">
            {data?.student.status === 'PRESENT' || data?.student.status === 'LATE'
              ? `${teacherText('حضر', english)} ${formatNumber(english ? 'en' : 'ar', data.student.verifiedMinutes)} ${teacherText('دقيقة', english)}`
              : 'لم يؤكد الحضور'}
          </span>
        ),
      }}
    >
      <main className="flex-1 max-w-[1040px] w-full mx-auto px-page-margin lg:px-gutter-lg py-gutter-xl flex flex-col gap-gutter-lg">
        <State loading={loading} error={error} />
        {data && (
          <>
            <GameHomeworkReport params={{ sessionId, studentId }} />
            <section className="bg-light-surface-container-lowest rounded-2xl p-gutter-lg border border-light-outline-variant/40 grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="p-gutter-md rounded-xl bg-soft-canvas">
                <span className={small}>الأنشطة المكتملة</span>
                <p className="font-title text-title-md text-primary-navy">
                  {data.activities.length ? data.activities.join(' + ') : 'لا توجد أنشطة مسجلة'}
                </p>
              </div>
              <div className="p-gutter-md rounded-xl bg-soft-canvas">
                <span className={small}>أداء الألعاب</span>
                <p className="font-title text-title-md text-light-success tabular-nums">
                  {total ? `${Math.round((score * 100) / total)}${teacherText('% دقة', english)}` : 'لا توجد نتائج'}
                </p>
              </div>
              <div className="p-gutter-md rounded-xl bg-soft-canvas">
                <span className={small}>المشاركة والتفاعل</span>
                <p className="font-title text-title-md text-primary-navy">
                  {data.report?.participationCount ?? 'لم تقيّم بعد'}
                </p>
              </div>
            </section>
            <section className={`${card} relative`}>
              <h2 className={title}>تقييم المعلمة وملاحظة ولي الأمر</h2>
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-lg text-primary-navy">
                  ملخص التقدم المرسل لولي الأمر
                </span>
                <textarea
                  rows={3}
                  value={note}
                  disabled={!!data.report?.publishedAt}
                  onChange={(e) => setNote(e.target.value)}
                  className={field}
                />
              </label>
              <details className="absolute top-6 left-6">
                <summary aria-label="تفاصيل التقييم" className="text-primary-navy cursor-pointer">
                  {icon('tune', 18)}
                </summary>
                <div className="absolute left-0 top-full z-20 w-72 flex flex-wrap gap-gutter-sm p-gutter-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xl shadow-lg">
                  <label>
                    الأداء
                    <select
                      value={performance}
                      onChange={(e) => setPerformance(e.target.value)}
                      disabled={
                        !!data.report?.publishedAt ||
                        !['PRESENT', 'LATE'].includes(data.student.status)
                      }
                      className={field}
                    >
                      <option value="NOT_ASSESSED">لم يقيّم</option>
                      <option value="EXCELLENT">ممتاز</option>
                      <option value="GOOD">جيد</option>
                      <option value="NEEDS_SUPPORT">يحتاج دعماً</option>
                    </select>
                  </label>
                  <label>
                    المشاركات
                    <input
                      type="number"
                      min="0"
                      max="200"
                      value={participation}
                      onChange={(e) => setParticipation(Number(e.target.value))}
                      disabled={
                        !!data.report?.publishedAt ||
                        !['PRESENT', 'LATE'].includes(data.student.status)
                      }
                      className={field}
                    />
                  </label>
                  <label>
                    الواجب
                    <select
                      value={homework}
                      onChange={(e) => setHomework(e.target.value)}
                      disabled={!!data.report?.publishedAt}
                      className={field}
                    >
                      <option value="NOT_ASSIGNED">لم يسند</option>
                      <option value="COMPLETED">مكتمل</option>
                      <option value="PARTIAL">جزئي</option>
                      <option value="NOT_DONE">غير مكتمل</option>
                    </select>
                  </label>
                </div>
              </details>
              {data.session.status !== 'COMPLETED' && <p className={small}>يُحفظ التقرير بعد اكتمال الحصة.</p>}
              <Feedback error={failure} message={message} />
              <div className="flex flex-wrap justify-end gap-gutter-sm">
                <button
                  type="button"
                  disabled={busy || !!data.report?.publishedAt || data.session.status !== 'COMPLETED'}
                  onClick={() => void save(false)}
                  className="min-h-12 px-gutter-xl rounded-full bg-soft-blue text-primary-navy font-label text-label-lg"
                >
                  حفظ كمسودة
                </button>
                <button
                  type="button"
                  disabled={busy || !!data.report?.publishedAt || data.session.status !== 'COMPLETED' || note.trim().length < 3}
                  onClick={() => void save(true)}
                  className={gold}
                >
                  نشر التقرير لولي الأمر
                </button>
              </div>
            </section>
          </>
        )}
      </main>
    </Shell>
  );
}
