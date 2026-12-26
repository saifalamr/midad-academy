'use client';
import { useClassroomLabels } from '@/components/classroom-labels';

import MidadLogo from '@/components/MidadLogo';
import { useEffect, useState } from 'react';
import { ParticipantTile, type TrackReferenceOrPlaceholder } from '@livekit/components-react';
import WritingBoard from '@/components/WritingBoard';
import { academyApi } from '@/lib/academy-workflow';
import type { WritingAttempt, WritingStrokes, WritingTask } from '@/lib/writing';

type TaskDetail = { task: WritingTask; attempts: WritingAttempt[]; canSubmit: boolean; staff: boolean };
type TaskSummary = { id: string; title: string; word: string; useAs: string };

export default function ClassroomHandwritingPanel({ sessionId, isTeacher, mediaTracks, onClose }: { sessionId: string; isTeacher: boolean; mediaTracks: TrackReferenceOrPlaceholder[]; onClose: () => void }) {
  const { ui, dir, problem } = useClassroomLabels();
  const [tasks, setTasks] = useState<TaskSummary[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState<TaskDetail | null>(null);
  const [strokes, setStrokes] = useState<WritingStrokes>([]);
  const [selectedAttempt, setSelectedAttempt] = useState('');
  const [feedback, setFeedback] = useState('');
  const [verdict, setVerdict] = useState<'ACHIEVED'|'PRACTICE'>('ACHIEVED');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    academyApi<{ tasks: TaskSummary[] }>(`/writing/sessions/${sessionId}`)
      .then(data => { if (active) { const available = data.tasks.filter(task => task.useAs === 'ACTIVITY'); setTasks(available); setSelectedId(current => current || available[0]?.id || ''); } })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'تعذر تحميل أنشطة الكتابة'); });
    return () => { active = false; };
  }, [sessionId, revision]);
  useEffect(() => {
    if (!selectedId) { setDetail(null); return; }
    let active = true;
    academyApi<TaskDetail>(`/writing/tasks/${selectedId}`)
      .then(data => { if (active) { setDetail(data); setSelectedAttempt(current => data.attempts.some(item => item.id === current) ? current : data.attempts[0]?.id || ''); } })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'تعذر تحميل تمرين الكتابة'); });
    return () => { active = false; };
  }, [selectedId, revision]);
  const attempt = detail?.attempts.find(item => item.id === selectedAttempt) || detail?.attempts[0];
  const task = detail?.task;
  const submit = async () => {
    if (!task || !strokes.length) return;
    setBusy(true); setError('');
    try { await academyApi(`/writing/tasks/${task.id}/submit`, 'POST', { strokes }); setStrokes([]); setRevision(value => value + 1); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إرسال المحاولة'); }
    finally { setBusy(false); }
  };
  const review = async () => {
    if (!attempt || feedback.trim().length < 2) return;
    setBusy(true); setError('');
    try { await academyApi(`/writing/attempts/${attempt.id}/review`, 'PATCH', { version: attempt.version, verdict, feedback }); setRevision(value => value + 1); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر نشر التقييم'); }
    finally { setBusy(false); }
  };
  return <section className="classroom-batch-b-panel classroom-stitch bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased" dir={dir} aria-label={ui("فصل الخط العربي")}>
    <header className="bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40"><div className="max-w-[1440px] mx-auto px-page-margin lg:px-gutter-lg h-16 flex items-center justify-between gap-gutter-sm"><div className="flex items-center gap-gutter-sm min-w-0"><MidadLogo className="h-9 w-auto" /><span className="px-gutter-sm py-0.5 rounded-full bg-pastel-peach text-on-pastel-peach font-label text-label-sm shrink-0">{ui("فصل الخط العربي")}</span><h1 className="hidden sm:block font-title text-title-md text-primary-navy dark:text-dark-on-surface truncate">{task?.title || ui('أنشطة الكتابة')}</h1></div><button type="button" onClick={onClose} className="min-h-10 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">{ui("العودة للفصل")}</button></div></header>
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-page-margin lg:px-gutter-lg py-gutter-md grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
      <section className="lg:col-span-9 bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl border border-light-outline-variant/50 p-gutter-lg flex flex-col justify-between gap-gutter-md min-h-[460px]"><div className="flex flex-wrap items-center justify-between gap-gutter-sm"><div className="flex items-center gap-gutter-xs"><span className="px-gutter-md py-1 rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">{task?.title || ui('اختر تمرينًا')}</span><span className="px-gutter-md py-1 rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm">{task?.mode === 'GUIDED' ? ui('تتبّع المسار') : ui('كتابة حرة')}</span></div><div className="flex items-center gap-gutter-xs">{!isTeacher && <button type="button" disabled={!strokes.length || busy} onClick={() => setStrokes([])} className="min-h-10 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">{ui("مسح محاولتي")}</button>}{isTeacher && <a target="_blank" rel="noopener noreferrer" href={`/teacher/sessions/${sessionId}/writing?embedded=1`} className="min-h-10 px-gutter-md rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm inline-flex items-center">{ui("إضافة تمرين")}</a>}</div></div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md flex-1"><div className="rounded-2xl bg-warm-cream/70 border border-primary-gold/40 p-gutter-lg flex flex-col items-center justify-center gap-gutter-md"><span className="px-gutter-md py-0.5 rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm">{ui("النموذج المعتمد")}</span><div className="w-full border-b-2 border-primary-navy/30 pb-gutter-md text-center"><span className="font-display text-display-lg text-primary-navy">{task?.word || '—'}</span></div><p className="font-body text-body-md text-primary-navy text-center">{task?.mode === 'GUIDED' ? ui('تتبّع المسارات التي راجعها معلمك.') : ui('اكتب الكلمة ثم أرسل محاولتك للمعلم.')}</p></div><div className="rounded-2xl bg-soft-canvas border-2 border-dashed border-primary-navy/30 p-gutter-lg flex flex-col gap-gutter-md min-h-[300px]"><span className="self-center px-gutter-md py-0.5 rounded-full bg-primary-gold text-deep-navy font-label text-label-sm">{isTeacher ? attempt?.student.user.name || ui('اختر محاولة طالب') : ui('مساحة كتابتي')}</span>{task && <WritingBoard word={task.word} fontSize={task.fontSize} guides={task.guides} strokes={isTeacher ? attempt?.strokes || [] : detail?.attempts[0]?.strokes || strokes} onChange={!isTeacher && !detail?.attempts.length && detail?.canSubmit ? setStrokes : undefined} readOnly={isTeacher || !!detail?.attempts.length || !detail?.canSubmit} label={ui("مساحة كتابة الطالب")} />}</div></div>
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/40"><div className="flex items-center gap-gutter-sm"><span className="font-label text-label-sm text-light-on-surface-variant">{ui("أشكال الكلمة المرجعية:")}</span><span className="px-gutter-md py-1 rounded-xl bg-soft-blue font-title text-title-md text-primary-navy">{task?.word || '—'}</span></div>{!isTeacher && <button type="button" disabled={busy || !strokes.length || !!detail?.attempts.length || !detail?.canSubmit} onClick={() => void submit()} className="min-h-11 px-gutter-lg rounded-full bg-primary-gold text-deep-navy font-label text-label-lg">{detail?.attempts.length ? ui('تم تسليم كتابتي') : busy ? ui('جارٍ الإرسال…') : ui('إرسال كتابتي')}</button>}</div>{error && <p role="alert" className="text-light-error">{problem(error)}</p>}</section>
      <aside className="lg:col-span-3 flex flex-col gap-gutter-md">{!!mediaTracks.length && <div className="classroom-writing-media grid grid-cols-1 gap-gutter-sm">{mediaTracks.slice(0, 2).map(track => <div key={track.participant.identity} className="relative overflow-hidden rounded-2xl min-h-[130px] bg-primary-navy"><ParticipantTile trackRef={track} /><span className="absolute bottom-2 right-2 rounded-full bg-primary-navy text-white px-gutter-sm py-0.5 font-label text-label-sm">{track.participant.name || ui('مشارك في الفصل')}</span></div>)}</div>}<div className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-md border border-light-outline-variant/50 flex flex-col gap-gutter-sm"><h2 className="font-title text-title-md text-primary-navy dark:text-dark-on-surface">{ui("أنشطة الحصة")}</h2>{tasks.map(item => <button key={item.id} type="button" onClick={() => { setSelectedId(item.id); setStrokes([]); }} className={`min-h-10 rounded-xl px-gutter-md text-start font-label text-label-sm ${selectedId === item.id ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}>{item.title}</button>)}{!tasks.length && <p>{ui("لم يضف المعلم تمرينًا بعد.")}</p>}</div>{isTeacher && <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-md border border-light-outline-variant/50 flex flex-col gap-gutter-sm"><h2 className="font-title text-title-md text-primary-navy dark:text-dark-on-surface">{ui("محاولات الطلاب")}</h2>{detail?.attempts.map(item => <button key={item.id} type="button" onClick={() => { setSelectedAttempt(item.id); setFeedback(item.feedback); }} className={`min-h-10 rounded-xl px-gutter-md text-start font-label text-label-sm ${selectedAttempt === item.id ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}>{item.student.user.name} • {item.verdict === 'PENDING' ? ui('بانتظار التقييم') : item.verdict === 'ACHIEVED' ? ui('متقن') : ui('يحتاج تدريبًا')}</button>)}{attempt && <><select value={verdict} onChange={event => setVerdict(event.target.value as 'ACHIEVED'|'PRACTICE')} aria-label={ui("نتيجة التقييم")} className="min-h-10 rounded-xl"><option value="ACHIEVED">{ui("متقن")}</option><option value="PRACTICE">{ui("يحتاج تدريبًا")}</option></select><textarea value={feedback} onChange={event => setFeedback(event.target.value)} aria-label={ui("تعليق المعلم")} className="min-h-20 rounded-xl p-gutter-sm border border-light-outline-variant" placeholder={ui("تعليق المعلم")} /><button type="button" disabled={busy || feedback.trim().length < 2} onClick={() => void review()} className="min-h-10 rounded-xl bg-primary-gold text-deep-navy font-label text-label-sm">{ui("نشر التقييم والتعليق")}</button></>}</div>}</aside>
    </main>
  </section>;
}
