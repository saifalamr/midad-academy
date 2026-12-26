'use client';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import Link from 'next/link';
import React, { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { academyApi } from '@/lib/academy-workflow';
import { writingVerdict, type WritingAttempt, type WritingGuideResult, type WritingStrokes, type WritingTask } from '@/lib/writing';
import { studentError, localizeStudent, useStudentLanguage } from './localization';
import './student-stitch.css';

type Detail = { task: WritingTask; staff: boolean; canSubmit: boolean; attempts: WritingAttempt[]; sessionTitle: string };
export default function HandwritingPracticeStitch({ taskId }: { taskId: string }) {
  const { user } = useAuth();
  const english = useStudentLanguage();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [strokes, setStrokes] = useState<WritingStrokes>([]);
  const [current, setCurrent] = useState<{ x: number; y: number }[]>([]);
  const [guidance, setGuidance] = useState<WritingGuideResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [revision, setRevision] = useState(0);
  const [demoEpoch, setDemoEpoch] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const active = useRef<{ id: number; points: { x: number; y: number }[] } | null>(null);
  const storageKey = user ? `midad-writing-v1:${user.id}:${taskId}` : '';
  const attempt = detail?.attempts[0];

  useEffect(() => {
    let alive = true;
    setReady(false);
    academyApi<Detail>(`/writing/tasks/${taskId}`).then((result) => {
      if (!alive) return;
      setDetail(result);
      setError('');
      if (result.canSubmit && !result.attempts.length && storageKey) {
        try {
          const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
          if (saved && saved.at > Date.now() - 7 * 86400000 && Array.isArray(saved.strokes) && saved.strokes.length <= 64 && saved.strokes.every((stroke: unknown) => Array.isArray(stroke) && stroke.length > 0 && stroke.length <= 256 && stroke.every((point: { x: number; y: number }) => Number.isFinite(point?.x) && point.x >= 0 && point.x <= 1000 && Number.isFinite(point?.y) && point.y >= 0 && point.y <= 400))) setStrokes(saved.strokes);
        } catch { /* A damaged local draft must not block the server task. */ }
      }
      setReady(true);
    }).catch((reason) => { if (alive) setError(reason.message); });
    return () => { alive = false; };
  }, [taskId, storageKey, revision]);

  useEffect(() => {
    if (!ready || !storageKey || !detail?.canSubmit || detail.attempts.length) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify({ at: Date.now(), strokes })); } catch { setError('تعذر حفظ المسودة على هذا الجهاز.'); }
  }, [strokes, ready, storageKey, detail]);
  useEffect(() => {
    if (!strokes.length || !detail?.canSubmit || detail.attempts.length) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [strokes.length, detail]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const redraw = () => {
      const rect = canvas.getBoundingClientRect();
      const scale = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * scale);
      canvas.height = Math.round(rect.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.scale(canvas.width / 1000, canvas.height / 400);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 10 * 1000 / Math.max(rect.width, 1);
      ctx.strokeStyle = '#093B54'; ctx.fillStyle = '#093B54';
      for (const line of [...(attempt?.strokes ?? strokes), ...(current.length ? [current] : [])]) {
        if (!line.length) continue;
        if (line.length === 1) { ctx.beginPath(); ctx.arc(line[0].x, line[0].y, 5, 0, Math.PI * 2); ctx.fill(); continue; }
        ctx.beginPath(); ctx.moveTo(line[0].x, line[0].y);
        line.slice(1).forEach((point) => ctx.lineTo(point.x, point.y)); ctx.stroke();
      }
    };
    const observer = new ResizeObserver(redraw); observer.observe(canvas); redraw();
    return () => observer.disconnect();
  }, [strokes, current, attempt]);

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const box = canvasRef.current!.getBoundingClientRect();
    return { x: Math.round(Math.max(0, Math.min(1000, (event.clientX - box.left) * 1000 / box.width))), y: Math.round(Math.max(0, Math.min(400, (event.clientY - box.top) * 400 / box.height))) };
  };
  const finish = (event: PointerEvent<HTMLCanvasElement>, cancel = false) => {
    if (active.current?.id !== event.pointerId) return;
    const line = active.current.points;
    active.current = null;
    if (canvasRef.current?.hasPointerCapture(event.pointerId)) canvasRef.current.releasePointerCapture(event.pointerId);
    setCurrent([]);
    if (!cancel && line.length) { setStrokes((old) => [...old, line]); setGuidance(null); }
  };
  const submit = async () => {
    if (!strokes.length || !detail?.canSubmit || busy) return;
    setBusy(true); setError('');
    try {
      await academyApi(`/writing/tasks/${taskId}/submit`, 'POST', { strokes });
      if (storageKey) sessionStorage.removeItem(storageKey);
      setRevision((old) => old + 1);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إرسال المحاولة'); }
    finally { setBusy(false); }
  };
  const check = async () => {
    setBusy(true); setError('');
    try { setGuidance(await academyApi<WritingGuideResult>(`/writing/tasks/${taskId}/check`, 'POST', { strokes })); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر فحص التتبّع'); }
    finally { setBusy(false); }
  };
  const speak = () => {
    if (!detail || !('speechSynthesis' in window)) { setError('النطق غير متاح في هذا المتصفح.'); return; }
    const utterance = new SpeechSynthesisUtterance(detail.task.word); utterance.lang = 'ar-SA'; utterance.rate = 0.8; window.speechSynthesis.speak(utterance);
  };
  useEffect(() => {
    if (!detail?.task.word || localStorage.getItem('midad-student-auto-speak') !== 'true' || !('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(detail.task.word);
    utterance.lang = 'ar-SA'; utterance.rate = 0.8;
    speechSynthesis.cancel(); speechSynthesis.speak(utterance);
    return () => speechSynthesis.cancel();
  }, [detail?.task.word]);
  const task = detail?.task;
  return localizeStudent(<div className="student-stitch bg-soft-blue dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased" dir="rtl">
    <div className="min-h-[1024px] flex flex-col">
      <header className="bg-light-surface-container-lowest dark:bg-dark-surface-container border-b border-light-outline-variant/40">
        <div className="max-w-[1140px] mx-auto px-gutter-lg h-20 flex items-center justify-between gap-gutter-md">
          <Link prefetch={false} href="/student/homework" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm"><span className="material-symbols-outlined reading-arrow text-[18px]" aria-hidden="true">arrow_forward</span><span>العودة</span></Link>
          <h1 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface text-center">{task?.title ? <bdi dir="auto">{task.title}</bdi> : 'تدريب الكتابة والخط'}</h1>
          <LanguageSwitcher />
          <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm tabular-nums shrink-0">1 / 1</span>
        </div>
      </header>
      <main className="flex-1 max-w-[1140px] w-full mx-auto px-page-margin lg:px-gutter-xl py-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {error && <p role="alert" className="lg:col-span-12 text-red-700">{studentError(error, english)} <button type="button" onClick={() => setRevision((old) => old + 1)} className="underline">إعادة التحميل</button></p>}
        <aside className="lg:col-span-4 bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/50 flex flex-col items-center text-center gap-gutter-md">
          <span className="px-gutter-md py-gutter-xs rounded-full bg-warm-cream text-primary-navy font-label text-label-sm">الحرف المرجعي</span>
          <div className="w-36 h-36 rounded-2xl bg-warm-cream border-2 border-primary-gold/40 flex items-center justify-center"><span className="font-display text-display-lg text-primary-navy"><bdi lang="ar" dir="rtl">{task?.word || 'ش'}</bdi></span></div>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{task?.mode === 'GUIDED' ? 'اتبع المسارات التي راجعها معلمك ثم أرسل محاولتك.' : 'تتبّع الحرف المرجعي بإصبعك أو قلمك ثم أرسل محاولتك لمراجعة المعلم.'}</p>
          <button type="button" onClick={speak} disabled={!task} className="w-full inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-primary-navy text-light-on-primary font-label text-label-lg"><span className="material-symbols-outlined text-[22px] text-bright-gold" aria-hidden="true">volume_up</span><span>استمع لنطق الحرف</span></button>
        </aside>
        <section className="lg:col-span-8 bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/50 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm"><div className="flex items-center gap-gutter-sm">
            <button type="button" onClick={() => setStrokes((old) => old.slice(0, -1))} disabled={!strokes.length || !!attempt || busy} className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm"><span className="material-symbols-outlined text-[18px]" aria-hidden="true">undo</span><span>تراجع</span></button>
            <button type="button" onClick={() => setStrokes([])} disabled={!strokes.length || !!attempt || busy} className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-pastel-peach text-on-pastel-peach font-label text-label-sm"><span className="material-symbols-outlined text-[18px]" aria-hidden="true">ink_eraser</span><span>مسح اللوحة</span></button>
          </div><span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">يدعم اللمس والقلم الذكي والفأرة</span></div>
          <div className="relative w-full h-80 sm:h-96 rounded-xl bg-warm-cream border-2 border-dashed border-primary-navy/25 overflow-hidden touch-none flex items-center justify-center">
            <span aria-hidden="true" className="font-display text-[200px] leading-none text-primary-navy/45 select-none pointer-events-none"><bdi lang="ar" dir="rtl">{task?.word || 'ش'}</bdi></span>
            {task?.mode === 'GUIDED' && <svg viewBox="0 0 1000 400" aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none">
              {task.guides.map((line, index) => <g key={index}>
                {line.length > 1 && <polyline points={line.map((point) => `${point.x},${point.y}`).join(' ')} fill="none" stroke="#b7892e" strokeWidth="8" strokeDasharray="14 12" opacity="0.65" />}
                {line[0] && <><circle cx={line[0].x} cy={line[0].y} r="16" fill="#fff8e1" stroke="#b7892e" strokeWidth="3" /><text x={line[0].x} y={line[0].y + 7} textAnchor="middle" fontSize="20" fill="#735015">{index + 1}</text></>}
                {demoEpoch > 0 && line.length > 1 && <polyline key={`${demoEpoch}-${index}`} points={line.map((point) => `${point.x},${point.y}`).join(' ')} pathLength="1" fill="none" stroke="#093B54" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" className="student-writing-demo" style={{ animationDelay: `${index * 1.2}s` }} />}
              </g>)}
            </svg>}
            <canvas ref={canvasRef} aria-label="لوحة تتبع الحرف" className="absolute inset-0 w-full h-full cursor-crosshair" onPointerDown={(event) => { if (!detail?.canSubmit || attempt || busy || active.current || event.button !== 0) return; if (strokes.length >= 64 || strokes.reduce((sum, line) => sum + line.length, 0) >= 7744) { setError('وصلت لحد الحركات؛ تراجع أو امسح بعض الحركات.'); return; } event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); active.current = { id: event.pointerId, points: [point(event)] }; setCurrent([...active.current.points]); }} onPointerMove={(event) => { if (active.current?.id !== event.pointerId) return; const next = point(event); const line = active.current.points; const last = line[line.length - 1]; if (Math.hypot(next.x-last.x, next.y-last.y) < 2) return; if (line.length >= 256) line.splice(0, line.length, ...line.filter((_, index) => index % 2 === 0)); line.push(next); setCurrent([...line]); }} onPointerUp={(event) => finish(event)} onPointerCancel={(event) => finish(event, true)} onLostPointerCapture={(event) => { if (active.current?.id === event.pointerId) { active.current = null; setCurrent([]); } }} />
          </div>
          {attempt && <p role="status" className="font-body text-body-md text-primary-navy dark:text-dark-on-surface">{writingVerdict(attempt.verdict, english)}{attempt.feedback ? ` • ${attempt.feedback}` : ''}</p>}
          {attempt?.guidance && <div role="status" className="font-body text-body-md text-primary-navy dark:text-dark-on-surface"><p>{attempt.guidance.note}</p><ul>{attempt.guidance.steps.map((step) => <li key={step.index}>{step.message}</li>)}</ul></div>}
          {guidance && <div role="status" className="font-body text-body-md text-primary-navy dark:text-dark-on-surface">{guidance.note}<ul>{guidance.steps.map((step) => <li key={step.index}>{step.message}</li>)}</ul></div>}
          <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-xs">
            <button type="button" onClick={() => { setStrokes([]); setGuidance(null); }} disabled={!strokes.length || !!attempt || busy} className="min-h-12 px-gutter-lg rounded-full bg-light-surface-container text-primary-navy font-label text-label-lg">إعادة المحاولة</button>
            <div className="flex flex-wrap gap-gutter-sm">{task?.mode === 'GUIDED' && !attempt && <><button type="button" onClick={() => setDemoEpoch((old) => old + 1)} className="min-h-12 px-gutter-lg rounded-full bg-soft-blue text-primary-navy font-label text-label-lg">شاهد طريقة الكتابة</button><button type="button" onClick={check} disabled={!strokes.length || busy} className="min-h-12 px-gutter-lg rounded-full bg-soft-blue text-primary-navy font-label text-label-lg">تحقق من التتبّع</button></>}
              <button type="button" onClick={submit} disabled={!ready || !strokes.length || !!attempt || !detail?.canSubmit || busy} className="inline-flex items-center justify-center gap-gutter-xs min-h-[52px] px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B]"><span className="material-symbols-outlined text-[20px]" aria-hidden="true">check_circle</span><span>{attempt ? 'تم تسليم كتابتي' : busy ? 'جارٍ الإرسال…' : 'إرسال كتابتي'}</span></button>
            </div>
          </div>
        </section>
      </main>
    </div>
  </div>, english) as React.ReactElement;
}
