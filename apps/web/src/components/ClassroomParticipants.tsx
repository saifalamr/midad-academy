'use client';
import { useClassroomLabels } from '@/components/classroom-labels';

import { useCallback, useEffect, useState } from 'react';
import { API_URL } from '@/lib/config';

type Participant = { userId: string; name: string; connected: boolean; microphone: boolean; camera: boolean; drawing: boolean };
type State = { sessionId: string; microphoneVersion: number; cameraVersion: number; students: Participant[] };
const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token') ?? sessionStorage.getItem('token')}` });

export default function ClassroomParticipants({ courseId, onClose }: { courseId: string; onClose: () => void }) {
  const { ui, dir, problem } = useClassroomLabels();
  const [data, setData] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    const response = await fetch(`${API_URL}/api/sessions/participants/${encodeURIComponent(courseId)}`, { headers: headers(), cache: 'no-store' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? 'تعذر قراءة الصلاحيات');
    setData(result.data);
  }, [courseId]);
  useEffect(() => { void load().catch(err => setError(err.message)); const timer = setInterval(() => void load().catch(() => {}), 10000); return () => clearInterval(timer); }, [load]);
  async function change(student: Participant, type: 'microphone' | 'camera' | 'drawing') {
    if (!data || busy) return;
    setBusy(true); setError('');
    try {
      const path = type === 'drawing' ? '/api/sessions/drawing-permission' : `/api/sessions/${type === 'camera' ? 'cameras' : 'microphones'}/${encodeURIComponent(courseId)}`;
      const body = type === 'drawing' ? { roomName: courseId, studentId: student.userId, canDraw: !student.drawing }
        : { sessionId: data.sessionId, version: type === 'camera' ? data.cameraVersion : data.microphoneVersion, userId: student.userId, allowed: !student[type] };
      const response = await fetch(`${API_URL}${path}`, { method: type === 'drawing' ? 'POST' : 'PUT', headers: headers(), body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'تعذر تغيير الصلاحية');
      await load();
    } catch (cause) { setError((cause as Error).message); await load().catch(() => {}); }
    finally { setBusy(false); }
  }
  async function muteAll() {
    if (!data || busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`${API_URL}/api/sessions/microphones/${encodeURIComponent(courseId)}`, { method: 'PUT', headers: headers(), body: JSON.stringify({ sessionId: data.sessionId, version: data.microphoneVersion, allowed: false }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'تعذر كتم الجميع');
      await load();
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  return <main className="fixed inset-0 z-[85] bg-light-surface dark:bg-dark-surface overflow-y-auto" dir={dir}><section className="max-w-[1240px] mx-auto px-page-margin lg:px-gutter-lg py-gutter-md flex flex-col gap-gutter-lg"><header className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-md border-b border-light-outline-variant/40"><h1 className="font-title text-title-md text-primary-navy dark:text-dark-on-surface">{ui("المشاركون وصلاحيات الفصل (")}{data?.students.length ?? 0} {ui("طلاب)")}</h1><div className="flex gap-gutter-sm"><button type="button" disabled={busy} onClick={() => void muteAll()} className="min-h-10 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">{ui("كتم الجميع")}</button><button type="button" onClick={onClose} className="min-h-10 px-gutter-md rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm">{ui("العودة للفصل")}</button></div></header>{error && <p role="alert" className="text-light-error">{problem(error)}</p>}<div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">{data?.students.map(student => <article key={student.userId} className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-md border border-light-outline-variant/50 flex flex-col gap-gutter-sm"><div className="flex items-center gap-gutter-sm"><div className="w-12 h-12 rounded-full bg-soft-blue text-primary-navy flex items-center justify-center font-title">{student.name.charAt(0)}</div><div><h2 className="font-title text-title-md text-primary-navy dark:text-dark-on-surface">{student.name}</h2><p className="font-label text-label-sm text-light-on-surface-variant">{student.connected ? ui('اتصال مستقر') : ui('غير متصل')}</p></div></div><div className="flex flex-wrap gap-gutter-sm">{(['microphone', 'camera', 'drawing'] as const).map(type => <button key={type} type="button" disabled={busy} onClick={() => void change(student, type)} className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${student[type] ? 'bg-light-success-container text-light-on-success-container' : 'bg-soft-canvas text-light-on-surface-variant'}`}>{type === 'microphone' ? ui('ميكروفون') : type === 'camera' ? ui('كاميرا') : ui('رسم')}: {student[type] ? ui('مسموح') : ui('موقوف')}</button>)}</div></article>)}</div></section></main>;
}
