'use client';
import {useAuth} from '../AuthProvider';
import {AttemptHistory,AvailabilityText} from '../AcademicControls';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import Image from 'next/image';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import AudioAnswer from '@/components/AudioAnswer';
import {
  homeworkApi,
  type HomeworkData,
  type HomeworkAnswer,
} from '@/lib/homework';
import { studentText, studentError, localizeStudent, useStudentLanguage } from './localization';
import './student-stitch.css';
export default function HomeworkActivityStitch() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const {user}=useAuth();
  return user?.role==='STUDENT'?<Activity key={user.id+':'+sessionId} userId={user.id} sessionId={sessionId}/>:null;
}
function Activity({userId,sessionId}:{userId:string;sessionId:string}){
  const [data, setData] = useState<HomeworkData | null>(null),
    [error, setError] = useState(''),
    [answers, setAnswers] = useState<Record<string, HomeworkAnswer>>({}),
    [index, setIndex] = useState(0),
    [busy, setBusy] = useState(false),
    [audioBusy, setAudioBusy] = useState(false),
    [submitted, setSubmitted] = useState(false);
  const english = useStudentLanguage();
  const keyFor=React.useCallback((d:HomeworkData)=>`midad.homework:${userId}:${sessionId}:${d.homework?.version}:${d.history.length+1}`,[userId,sessionId]);
  const restore=React.useCallback((d:HomeworkData):Record<string,HomeworkAnswer>=>{
    try{
      const draft=JSON.parse(localStorage.getItem(keyFor(d))??'{}');
      if(draft&&typeof draft==='object'&&!Array.isArray(draft))return draft;
    }catch{}
    return {};
  },[keyFor]);
  useEffect(()=>{
    const controller=new AbortController();
    homeworkApi('/'+sessionId,{signal:controller.signal}).then((d:HomeworkData)=>{
      if(controller.signal.aborted)return;
      setData(d);setAnswers(d.submission?.answers??restore(d));setSubmitted(!!d.submission);
    }).catch(e=>{if(!controller.signal.aborted)setError(e.message)});
    return ()=>controller.abort();
  },[sessionId,restore]);
  useEffect(()=>{
    if(data?.homework&&!submitted)try{localStorage.setItem(keyFor(data),JSON.stringify(answers))}catch{}
  },[answers,data,keyFor,submitted]);
  const questions = data?.homework?.questions || [];
  const q = questions[index];
  const selected = answers[q?.id];
  const options = q?.options || [];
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
  const setAnswer = (value: HomeworkAnswer) => setAnswers((old) => ({ ...old, [q.id]: value }));
  const advance = () => setIndex((i) => Math.min(questions.length - 1, i + 1));
  async function check() {
    if (index < questions.length - 1) {
      advance();
      return;
    }
    if (
      !data?.homework ||
      busy ||
      audioBusy ||
      questions.some((question) => {
        const a = answers[question.id];
        return (
          !a ||
          (Array.isArray(a) &&
            a.length !==
              (question.type === 'MATCHING' ? question.left?.length : question.options?.length))
        );
      })
    )
      return;
    setBusy(true);
    try {
      const submission = await homeworkApi(`/${sessionId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ version: data.homework.version, answers,attemptNo:data.history.length+1 }),
      });
      setData({ ...data, submission, history:[...data.history,submission] });
      setSubmitted(true);
      try{localStorage.removeItem(keyFor(data))}catch{}
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر تسليم الواجب');
    } finally {
      setBusy(false);
    }
  }
  const ui = (
    <div
      className="student-stitch bg-warm-cream dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased"
      dir="rtl"
    >
      <div className="min-h-[1024px] flex flex-col">
        <header className="bg-light-surface-container-lowest dark:bg-dark-surface-container border-b border-light-outline-variant/40">
          <div className="max-w-[1040px] mx-auto px-gutter-lg h-20 flex items-center justify-between gap-gutter-md">
            <Link prefetch={false}
              href="/student/homework"
              aria-label="العودة إلى الواجبات"
              className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-soft-blue text-primary-navy"
            >
              <span className="material-symbols-outlined reading-arrow text-[24px]" aria-hidden="true">arrow_forward</span>
            </Link>
            <div className="flex-1 max-w-md flex items-center gap-gutter-md">
              <div className="flex-1 h-4 rounded-full bg-soft-blue overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary-gold"
                  style={{
                    width: `${questions.length ? ((index + 1) / questions.length) * 100 : 0}%`,
                  }}
                />
              </div>
              <span className="font-label text-label-sm text-primary-navy tabular-nums">
                {index + 1} / {questions.length}
              </span>
            </div>
            <LanguageSwitcher />
            <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm tabular-nums">
              {data?.homework?.title ? <bdi dir="auto">{data?.homework?.title}</bdi> : 'واجب الحصة'}
            </span>
          </div>
        </header>
        <main className="flex-1 max-w-[1040px] w-full mx-auto px-page-margin lg:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg">
          <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col gap-gutter-lg">
            {data&&<>
              <AvailabilityText timing={data.timing} count={data.history.length}/>
              <AttemptHistory history={data.history}/>
              {submitted&&!data.timing.closed&&data.history.length<data.timing.allowedThrough&&<button type="button" className="min-h-11 rounded-full bg-primary-gold text-deep-navy" onClick={()=>{setAnswers(restore(data));setIndex(0);setSubmitted(false);setError('')}}>{english?'Start authorized retake':'بدء الإعادة المصرح بها'}</button>}
            </>}
            {data?.homework?.instructions && <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{data.homework.instructions}</p>}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
              <div>
                <span className="px-gutter-md py-gutter-xs rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">
                  {english ? 'Question' : 'السؤال'} {index + 1} •{' '}
                  {q?.type === 'AUDIO'
                    ? english ? 'Audio recording' : 'تسجيل صوتي'
                    : q?.type === 'ORDERING'
                      ? english ? 'Word order' : 'ترتيب الكلمات'
                      : q?.type === 'MATCHING'
                        ? english ? 'Matching' : 'توصيل'
                        : english ? 'Choice' : 'اختيار'}
                </span>
                <h1 className="font-headline text-headline-md text-primary-navy dark:text-dark-on-surface mt-2">
                  {q?.text ? <bdi dir="auto">{q?.text}</bdi> : 'جارٍ تحميل النشاط…'}
                </h1>
              </div>
              {q?.type !== 'AUDIO' && (
                <button
                  type="button"
                  onClick={speak}
                  disabled={!q || !('speechSynthesis' in window)}
                  className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-primary-navy text-light-on-primary font-label text-label-lg shrink-0"
                >
                  <span className="material-symbols-outlined text-[22px] text-bright-gold">
                    volume_up
                  </span>
                  تشغيل الصوت
                </button>
              )}
            </div>
            {q?.type === 'AUDIO' ? (
              <AudioAnswer
                sessionId={sessionId}
                questionId={q.id}
                maxSeconds={q.maxSeconds || 60}
                audioId={typeof selected === 'string' ? selected : undefined}
                disabled={submitted}
                onUploaded={setAnswer}
                onBusy={setAudioBusy}
              />
            ) : q?.type === 'MATCHING' ? (
              <div className="flex flex-col gap-gutter-md">
                {q.left?.map((left, i) => (
                  <div
                    key={left}
                    className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-center"
                  >
                    <span className="font-title text-title-md text-primary-navy"><bdi dir="auto">{left}</bdi></span>
                    <select
                      aria-label={`${studentText('مقابل', english)} ${left}`}
                      disabled={submitted}
                      value={Array.isArray(selected) ? selected[i] || '' : ''}
                      onChange={(e) => {
                        const next = Array.isArray(selected)
                          ? [...selected]
                          : Array(q.left?.length || 0).fill('');
                        next[i] = e.target.value;
                        setAnswer(next);
                      }}
                      className="min-h-12 px-gutter-md rounded-xl border border-light-outline-variant text-primary-navy"
                    >
                      <option value="">اختر الصورة أو الكلمة</option>
                      {options.map((option) => (
                        <option dir="auto" key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            ) : q?.type === 'ORDERING' ? (
              <div className="flex flex-col gap-gutter-md">
                <div className="p-gutter-md rounded-xl bg-soft-blue/50 border-2 border-dashed border-primary-navy/25 flex flex-wrap items-center gap-gutter-sm min-h-16">
                  {(Array.isArray(selected) ? selected : []).map((word, i) => (
                    <button
                      type="button"
                      key={word}
                      disabled={submitted}
                      onClick={() => setAnswer((selected as string[]).filter((_, at) => at !== i))}
                      className="px-gutter-lg py-gutter-sm rounded-full bg-primary-navy text-light-on-primary font-title text-title-md"
                    >
                      <bdi dir="auto">{word}</bdi>
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  {options
                    .filter((word) => !(Array.isArray(selected) ? selected : []).includes(word))
                    .map((word) => (
                      <button
                        type="button"
                        key={word}
                        disabled={submitted}
                        onClick={() =>
                          setAnswer([...(Array.isArray(selected) ? selected : []), word])
                        }
                        className="min-h-12 px-gutter-lg rounded-full bg-light-surface-container-low border border-light-outline-variant text-primary-navy font-title text-title-md hover:border-primary-gold"
                      >
                        <bdi dir="auto">{word}</bdi>
                      </button>
                    ))}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-stretch">
                {options.map((option) => (
                  <button
                    type="button"
                    key={option}
                    disabled={submitted}
                    onClick={() => setAnswer(option)}
                    aria-pressed={selected === option}
                    className={`p-gutter-md rounded-xl flex flex-col items-center gap-gutter-sm ${selected === option ? 'bg-pastel-butter border-4 border-primary-gold' : 'bg-light-surface-container-low border-2 border-light-outline-variant/50 hover:border-primary-gold'}`}
                  >
                    {q.optionImages?.[option] && (
                      <Image width={640} height={144} unoptimized loading="eager"
                        src={q.optionImages[option]}
                        dir="auto" alt={option}
                        className="w-full h-36 object-cover rounded-md"
                      />
                    )}
                    <span className="font-title text-title-lg text-primary-navy">
                      {option === 'true' ? 'صح' : option === 'false' ? 'خطأ' : <bdi dir="auto">{option}</bdi>}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
          {questions[index + 1]?.type === 'ORDERING' &&
            (() => {
              const next = questions[index + 1];
              const picked = Array.isArray(answers[next.id]) ? (answers[next.id] as string[]) : [];
              return (
                <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/40 flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <h2 className="font-title text-title-md text-primary-navy dark:text-dark-on-surface">
                      <bdi dir="auto">{next.text}</bdi>
                    </h2>
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      اضغط على الكلمات بالترتيب
                    </span>
                  </div>
                  <div className="p-gutter-md rounded-xl bg-soft-blue/50 border-2 border-dashed border-primary-navy/25 flex flex-wrap items-center gap-gutter-sm min-h-16">
                    {picked.map((word, i) => (
                      <button
                        type="button"
                        key={word}
                        disabled={submitted}
                        onClick={() =>
                          setAnswers((old) => ({
                            ...old,
                            [next.id]: picked.filter((_, at) => at !== i),
                          }))
                        }
                        className="px-gutter-lg py-gutter-sm rounded-full bg-primary-navy text-light-on-primary font-title text-title-md"
                      >
                        <bdi dir="auto">{word}</bdi>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    {next.options
                      ?.filter((word) => !picked.includes(word))
                      .map((word) => (
                        <button
                          type="button"
                          key={word}
                          disabled={submitted}
                          onClick={() =>
                            setAnswers((old) => ({ ...old, [next.id]: [...picked, word] }))
                          }
                          className="min-h-12 px-gutter-lg rounded-full bg-light-surface-container-low border border-light-outline-variant text-primary-navy font-title text-title-md hover:border-primary-gold"
                        >
                          <bdi dir="auto">{word}</bdi>
                        </button>
                      ))}
                  </div>
                </section>
              );
            })()}
          {q?.type === 'MATCHING' && !!q.optionImages && (
            <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/40 flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-md text-primary-navy">الصور المخصصة للسؤال</h2>
              <div className="flex flex-wrap gap-gutter-md">
                {Object.entries(q.optionImages).map(([label, url]) => (
                  <div key={label}>
                    <Image width={96} height={96} unoptimized loading="eager" src={url} alt={label} className="w-24 h-24 object-cover rounded-md" />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
          <div className="flex items-center justify-between gap-gutter-md">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex(Math.max(0, index - 1))}
                className="min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy border border-light-outline-variant font-label text-label-lg"
              >
                السابق
              </button>
            )}
            {!submitted ? (
              <div className={index === 0 ? 'contents' : 'flex gap-gutter-sm'}>
                <button
                  type="button"
                  onClick={advance}
                  disabled={index >= questions.length - 1}
                  className="min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy border border-light-outline-variant font-label text-label-lg"
                >
                  تخطي مؤقتاً
                </button>
                <button
                  type="button"
                  onClick={check}
                  disabled={busy || audioBusy || !q || !selected || data?.timing.closed}
                  className="inline-flex items-center justify-center gap-gutter-xs min-h-[52px] px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B]"
                >
                  {index === questions.length - 1 ? 'تسليم الواجب' : 'السؤال التالي'}
                  <span className="material-symbols-outlined text-[20px]">check</span>
                </button>
              </div>
            ) : (
              <p role="status" className="font-title text-title-md text-primary-navy">
                {data?.submission?.publishedAt
                  ? `${english ? 'Teacher-approved score' : 'اعتمد المعلم نتيجتك'}: ${Object.values(data.submission.grades ?? {}).reduce((a, b) => a + b, 0)} / ${questions.reduce((sum, question) => sum + question.points, 0)}`
                  : english ? 'Homework submitted • awaiting teacher review' : 'تم تسليم الواجب • بانتظار مراجعة المعلم'}
              </p>
            )}
          </div>
          {data?.submission?.publishedAt && data.submission.feedback && (
            <p className="font-body text-body-md text-primary-navy">
              {english ? 'Teacher feedback: ' : 'ملاحظة المعلم: '}<bdi dir="auto">{data.submission.feedback}</bdi>
            </p>
          )}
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
