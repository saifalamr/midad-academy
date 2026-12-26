'use client';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import Image from 'next/image';
import React, { useEffect, useState } from 'react';
import { formatNumber } from '../shared/locale';
import { useParams, useRouter } from 'next/navigation';
import { studentFetch } from './data';
import { studentText, studentError, localizeStudent, useStudentLanguage } from './localization';
import './student-stitch.css';
type Lesson = {
  id: string;
  courseId: string;
  title: string;
  description: string;
  contentUrl: string | null;
  type: string;
  quiz: { id: string; title: string } | null;
};
type Question = {
  id: string;
  text: string;
  questionType: 'MCQ' | 'TRUE_FALSE' | 'WRITTEN';
  options: string[] | null;
};
type Quiz = { id: string; revision: number; title: string; questions: Question[] };
function quizFetch(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  return fetch(`/api/quiz${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  }).then(async (r) => {
    const b = await r.json();
    if (!r.ok) throw Error(b.error || 'تعذر تحميل الدرس');
    return b.data;
  });
}
export default function InteractiveLessonStitch() {
  const router = useRouter();
  const { contentId } = useParams<{ contentId: string }>();
  const [lesson, setLesson] = useState<Lesson | null>(null),
    [quiz, setQuiz] = useState<Quiz | null>(null),
    [error, setError] = useState(''),
    [answers, setAnswers] = useState<Record<string, string>>({}),
    [index, setIndex] = useState(0),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState<{ score: number; status: string; passed: boolean } | null>(null);
  const [submissionKey] = useState(() => crypto.randomUUID());
  const english = useStudentLanguage();
  useEffect(() => {
    studentFetch(`/lessons/${contentId}`)
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw Error(b.error);
        setLesson(b.data);
        if (b.data.quiz) setQuiz(await quizFetch(`/${b.data.quiz.id}`));
      })
      .catch((e) => setError(e.message));
  }, [contentId]);
  const q = quiz?.questions[index];
  const initial = lesson?.title?.match(/^[\u0621-\u064A][\u064B-\u065F]*/)?.[0];
  const speak = () => {
    if (!q || !('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(q.text);
    utterance.lang = 'ar-SA';
    speechSynthesis.speak(utterance);
  };
  useEffect(() => {
    if (!q?.text || localStorage.getItem('midad-student-auto-speak') !== 'true' || !('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(q.text);
    utterance.lang = 'ar-SA';
    speechSynthesis.cancel(); speechSynthesis.speak(utterance);
    return () => speechSynthesis.cancel();
  }, [q?.id, q?.text]);
  async function submit() {
    if (!quiz || busy || quiz.questions.some((x) => !answers[x.id])) return;
    setBusy(true);
    try {
      const b = await quizFetch(`/${quiz.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({
          answers,
          quizRevision: quiz.revision,
          submissionKey,
        }),
      });
      setResult(b);
      setError('');
      if (b.passed) {
        const token = localStorage.getItem('token') || sessionStorage.getItem('token');
        const completion = await fetch(`/api/learning/lessons/${contentId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ completed: true }),
        });
        if (!completion.ok) setError((await completion.json()).error || 'تعذر حفظ تقدم الدرس');
        else router.push(`/student/celebration/${contentId}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر تسليم الإجابات');
    } finally {
      setBusy(false);
    }
  }
  async function completeMaterial() {
    if (!lesson || lesson.quiz || busy) return;
    setBusy(true);
    try {
      const token = localStorage.getItem('token') || sessionStorage.getItem('token');
      const response = await fetch(`/api/learning/lessons/${contentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ completed: true }),
      });
      if (!response.ok) throw new Error((await response.json()).error || 'تعذر حفظ تقدم الدرس');
      router.push(`/student/celebration/${contentId}`);
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  const ui = (
    <div
      className="student-stitch bg-soft-blue dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased"
      dir="rtl"
    >
      <div className="min-h-[1024px] flex flex-col">
        <header className="bg-light-surface-container-lowest dark:bg-dark-surface-container border-b border-light-outline-variant/40">
          <div className="max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl h-20 flex items-center justify-between gap-gutter-md">
            <a
              href={lesson ? `/student/courses/${lesson.courseId}` : '/student/journey'}
              aria-label="إغلاق الدرس"
              className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-soft-blue text-primary-navy hover:bg-light-surface-container-high shrink-0"
            >
              <span className="material-symbols-outlined text-[24px]">close</span>
            </a>
            <div className="flex-1 max-w-xl flex items-center gap-gutter-md">
              <div className="flex-1 h-4 rounded-full bg-soft-blue dark:bg-dark-surface-container-high overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary-gold"
                  style={{
                    width: `${quiz?.questions.length ? ((index + 1) / quiz.questions.length) * 100 : 0}%`,
                  }}
                />
              </div>
              <span className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface tabular-nums shrink-0">
                {index + 1} / {quiz?.questions.length || 0}
              </span>
            </div>
            <LanguageSwitcher />
            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm tabular-nums shrink-0">
              <span className="material-symbols-outlined text-[18px] text-light-secondary">
                bolt
              </span>
              {lesson?.title ? <bdi dir="auto">{lesson?.title}</bdi> : 'الدرس'}
            </span>
          </div>
        </header>
        <main className="flex-1 max-w-[1040px] w-full mx-auto px-page-margin lg:px-gutter-xl py-gutter-lg flex flex-col justify-between gap-gutter-lg">
          <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            <div className="lg:col-span-6 flex flex-col items-center text-center gap-gutter-md">
              <div className="w-40 h-40 rounded-2xl bg-warm-cream border-4 border-primary-gold/40 flex items-center justify-center">
                <span className="font-display text-display-lg text-primary-navy">
                  {initial ? `${initial}ـ` : lesson?.title?.slice(0, 1) || 'ش'}
                </span>
              </div>
              <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-primary-navy dark:text-dark-on-surface">
                {lesson?.title ? <bdi dir="auto">{lesson?.title}</bdi> : 'الدرس التفاعلي'}
              </h1>
              <button
                type="button"
                onClick={speak}
                disabled={!q || !('speechSynthesis' in window)}
                className="inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-xl rounded-full bg-primary-navy text-light-on-primary font-label text-label-lg hover:bg-deep-navy"
              >
                <span className="material-symbols-outlined text-[24px] text-bright-gold">
                  volume_up
                </span>
                <span>استمع إلى النطق</span>
              </button>
            </div>
            <div className="lg:col-span-6 flex flex-col gap-gutter-md">
              <Image width={640} height={208} unoptimized loading="eager"
                src={
                  lesson?.type === 'IMAGE' && lesson.contentUrl
                    ? lesson.contentUrl
                    : '/stitch/lesson_sun_3d.png'
                }
                dir="auto" alt={lesson?.title || studentText('شمس مشرقة', english)}
                className="w-full h-52 object-cover rounded-xl border border-light-outline-variant/30"
              />
              <div className="bg-soft-blue/70 dark:bg-dark-surface-container-high rounded-xl p-gutter-md flex flex-col gap-gutter-sm">
                <p className="font-title text-title-md text-primary-navy dark:text-dark-on-surface">
                  {q?.text || lesson?.description ? <bdi dir="auto">{q?.text || lesson?.description}</bdi> : 'مواد الدرس'}
                </p>
                {!lesson?.quiz && lesson?.contentUrl ? <a href={lesson.contentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary-navy text-light-on-primary px-gutter-lg font-label text-label-sm">فتح مواد الدرس</a> : q?.questionType === 'WRITTEN' ? (
                  <textarea
                    dir="auto" aria-label={q.text}
                    value={answers[q.id] || ''}
                    onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                    className="w-full min-h-20 p-gutter-sm rounded-xl bg-light-surface-container-lowest text-primary-navy"
                  />
                ) : (
                  <div className="grid grid-cols-3 gap-gutter-sm">
                    {q?.options?.map((option) => (
                      <button
                        type="button"
                        key={option}
                        onClick={() => setAnswers({ ...answers, [q.id]: option })}
                        aria-pressed={answers[q.id] === option}
                        className={`min-h-14 rounded-xl bg-light-surface-container-lowest text-primary-navy font-title text-title-lg flex items-center justify-center gap-1 ${answers[q.id] === option ? 'border-4 border-primary-gold' : 'border-2 border-light-outline-variant/60 hover:border-primary-gold'}`}
                      >
                        <bdi dir="auto">{option}</bdi>
                        {answers[q.id] === option && (
                          <span className="material-symbols-outlined text-primary-gold text-[20px]">
                            check_circle
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
          <section className="flex flex-col sm:flex-row items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md bg-pastel-mint text-on-pastel-mint px-gutter-lg py-gutter-sm rounded-2xl border border-on-pastel-mint/15 w-full sm:w-auto">
              <Image width={1024} height={1024} sizes="48px" loading="eager"
                src="/stitch/pet_fox_companion.png"
                alt="الثعلب نور"
                className="w-12 h-12 rounded-full object-cover shrink-0"
              />
              <div>
                <p className="font-title text-title-md">{result ? 'أحسنت!' : 'واصل التعلم!'}</p>
                <p className="font-body text-label-sm">
                  {result ? `${studentText('النتيجة:', english)} ${formatNumber(english ? 'en' : 'ar', result.score)}%` : 'اختر إجابتك ثم انتقل إلى السؤال التالي.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-gutter-md w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => setIndex(Math.max(0, index - 1))}
                disabled={index === 0}
                className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy border border-light-outline-variant font-label text-label-lg"
              >
                <span className="material-symbols-outlined reading-arrow text-[20px]" aria-hidden="true">arrow_forward</span>السابق
              </button>
              {!lesson?.quiz && lesson ? <button type="button" onClick={completeMaterial} disabled={busy} className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B]">{busy ? 'جارٍ الحفظ…' : 'إكمال الدرس'}</button> : quiz && index < quiz.questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setIndex(index + 1)}
                  disabled={!q || !answers[q.id]}
                  className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B]"
                >
                  البطاقة التالية
                  <span className="material-symbols-outlined reading-arrow text-[20px]" aria-hidden="true">arrow_back</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={submit}
                  disabled={!quiz || !!result || busy}
                  className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B]"
                >
                  {busy ? 'جارٍ التسليم…' : 'تسليم الإجابات'}
                </button>
              )}
            </div>
          </section>
          {error && (
            <p role="alert" className="text-red-700">
              {studentError(error, english)}
            </p>
          )}
        </main>
      </div>
    </div>
  );
  return localizeStudent(ui, english) as React.ReactElement;
}
