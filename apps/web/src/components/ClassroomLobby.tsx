'use client';
import { useClassroomLabels } from '@/components/classroom-labels';

import MidadLogo from '@/components/MidadLogo';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import type { LocalUserChoices } from '@livekit/components-react';
import './classroom-stitch.css';

type Kind = 'audio' | 'video';
export type LessonInfo = { id?: string; title: string; courseId: string; scheduledAt: string; status: string; teacherName?: string; individualStudentId?: string | null; course: { title: string } };
const symbol = (name: string, size = 20) => <span className="material-symbols-outlined" style={{ fontSize: size }} aria-hidden="true">{name}</span>;
export default function ClassroomLobby({ name, lesson, onJoin, onBack }: { name: string; lesson?: LessonInfo | null; onJoin: (choices: LocalUserChoices) => void; onBack: () => void }) {
  const { ui, dir } = useClassroomLabels();
  const [enabled, setEnabled] = useState({ audio: false, video: false });
  const [busy, setBusy] = useState<Kind | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selected, setSelected] = useState({ audio: '', video: '', speaker: '' });
  const [errors, setErrors] = useState({ audio: '', video: '', speaker: '' });
  const [online, setOnline] = useState(true);
  const [level, setLevel] = useState(0);
  const streams = useRef<Partial<Record<Kind, MediaStream>>>({});
  const revisions = useRef({ audio: 0, video: 0 });
  const video = useRef<HTMLVideoElement>(null);
  const audioContext = useRef<AudioContext | null>(null);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update(); window.addEventListener('online', update); window.addEventListener('offline', update);
    navigator.mediaDevices?.enumerateDevices().then(setDevices).catch(() => {});
    const tracks = streams.current; const requests = revisions.current;
    return () => {
      window.removeEventListener('online', update); window.removeEventListener('offline', update);
      requests.audio++; requests.video++;
      Object.values(tracks).forEach(stream => stream?.getTracks().forEach(track => track.stop()));
      void audioContext.current?.close();
    };
  }, []);
  useEffect(() => { if (video.current) video.current.srcObject = enabled.video ? streams.current.video ?? null : null; }, [enabled.video, selected.video]);
  useEffect(() => {
    if (!enabled.audio || !streams.current.audio) { setLevel(0); return; }
    const context = new AudioContext(); audioContext.current = context;
    const source = context.createMediaStreamSource(streams.current.audio);
    const analyser = context.createAnalyser(); analyser.fftSize = 512; source.connect(analyser);
    const data = new Uint8Array(analyser.frequencyBinCount);
    const timer = window.setInterval(() => { analyser.getByteFrequencyData(data); setLevel(Math.min(100, Math.round(data.reduce((sum, value) => sum + value, 0) / data.length * 1.5))); }, 140);
    return () => { window.clearInterval(timer); source.disconnect(); void context.close(); if (audioContext.current === context) audioContext.current = null; };
  }, [enabled.audio, selected.audio]);
  async function change(kind: Kind, turnOn: boolean, deviceId = selected[kind]) {
    const revision = ++revisions.current[kind];
    streams.current[kind]?.getTracks().forEach(track => track.stop()); delete streams.current[kind];
    setEnabled(prev => ({ ...prev, [kind]: false })); setErrors(prev => ({ ...prev, [kind]: '' }));
    if (!turnOn) return;
    setBusy(kind);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Unsupported');
      const stream = await navigator.mediaDevices.getUserMedia({ [kind]: deviceId ? { deviceId: { exact: deviceId } } : true });
      if (revision !== revisions.current[kind]) { stream.getTracks().forEach(track => track.stop()); return; }
      streams.current[kind] = stream;
      const actualDevice = stream.getTracks()[0]?.getSettings().deviceId ?? deviceId;
      setSelected(prev => ({ ...prev, [kind]: actualDevice })); setEnabled(prev => ({ ...prev, [kind]: true }));
      stream.getTracks().forEach(track => track.addEventListener('ended', () => {
        if (revision !== revisions.current[kind]) return;
        setEnabled(prev => ({ ...prev, [kind]: false }));
        setErrors(prev => ({ ...prev, [kind]: kind === 'video' ? 'توقفت الكاميرا. اختر جهازًا آخر أو ادخل والكاميرا مغلقة.' : 'توقف الميكروفون. اختر جهازًا آخر أو ادخل والميكروفون مغلق.' }));
      }, { once: true }));
      navigator.mediaDevices.enumerateDevices().then(setDevices).catch(() => {});
    } catch (err) {
      if (revision !== revisions.current[kind]) return;
      const blocked = err instanceof DOMException && ['NotAllowedError', 'SecurityError'].includes(err.name);
      setErrors(prev => ({ ...prev, [kind]: blocked ? 'الإذن مرفوض. اسمح باستخدام الجهاز في إعدادات المتصفح، أو ادخل وهو مغلق.' : 'تعذر تشغيل الجهاز. تأكد أنه متصل، أو ادخل وهو مغلق.' }));
    } finally { if (revision === revisions.current[kind]) setBusy(null); }
  }
  async function testSpeaker() {
    try {
      const context = new AudioContext();
      const oscillator = context.createOscillator(); const gain = context.createGain();
      oscillator.type = 'sine'; oscillator.frequency.value = 440; gain.gain.value = 0.04;
      oscillator.connect(gain); gain.connect(context.destination);
      if (selected.speaker && 'setSinkId' in context) await (context as AudioContext & { setSinkId(id: string): Promise<void> }).setSinkId(selected.speaker);
      oscillator.start(); oscillator.stop(context.currentTime + 0.3);
      oscillator.onended = () => { void context.close(); };
      setErrors(prev => ({ ...prev, speaker: '' }));
    } catch { setErrors(prev => ({ ...prev, speaker: 'تعذر اختبار السماعات. تحقق من الجهاز المحدد.' })); }
  }
  const firstName = name.trim().split(' ')[0] || name;
  const error = Object.values(errors).filter(Boolean).map(ui).join(' ');
  return <div className="classroom-stitch bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased" dir={dir}>
    <div className="min-h-screen flex flex-col">
      <header className="bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
        <div className="max-w-[1240px] mx-auto px-page-margin lg:px-gutter-xl h-20 flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm"><MidadLogo className="h-11 w-auto" /><span className="px-gutter-md py-1 rounded-full bg-soft-blue dark:bg-dark-primary-container text-primary-navy dark:text-dark-on-primary-container font-label text-label-sm">{ui("فحص الجاهزية")}</span></div>
          <div className="flex items-center gap-gutter-sm"><span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm">{symbol(online ? 'wifi' : 'wifi_off', 18)}<span>{online ? ui('متصل بالإنترنت') : ui('لا يوجد اتصال')}</span></span><button type="button" onClick={onBack} className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-soft-blue dark:bg-dark-surface-container-high text-primary-navy dark:text-dark-on-surface font-label text-label-sm">{ui("عودة")}</button></div>
        </div>
      </header>
      <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl py-gutter-lg lg:py-section-sm flex flex-col gap-gutter-lg">
        <section className="bg-warm-cream dark:bg-dark-surface-container-low rounded-2xl p-gutter-lg border border-primary-gold/30 flex flex-col md:flex-row items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md"><Image width={951} height={694} sizes="64px" loading="eager" src="/stitch/hero_mascot_art.png" alt={ui("مرشد مداد")} className="w-16 h-16 rounded-2xl object-cover bg-light-surface-container-lowest p-1 shrink-0" /><div><h1 className="font-headline text-headline-lg-mobile lg:text-headline-md text-primary-navy dark:text-dark-on-surface">{ui("جاهز لحصة «")}{lesson?.title || ui('مداد')}{ui("» يا")} {firstName}{ui("؟")}</h1><p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{ui("راجع الكاميرا والميكروفون قبل دخول الحصة")}{lesson?.teacherName ? ` ${ui("مع")} ${lesson.teacherName}` : ''}.</p></div></div>
          <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm shrink-0">{enabled.audio && enabled.video ? ui('الأجهزة جاهزة') : ui('افحص أجهزتك')}</span>
        </section>
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
          <div className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/50 dark:border-dark-outline-variant/40 flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between"><h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">{ui("معاينة الكاميرا")}</h2><span className="inline-flex items-center gap-1 px-gutter-sm py-0.5 rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm">{symbol(enabled.video ? 'check_circle' : 'videocam_off', 16)}<span>{enabled.video ? ui('إذن الكاميرا مفعّل') : ui('الكاميرا مغلقة')}</span></span></div>
            <div className="relative rounded-2xl overflow-hidden bg-deep-navy aspect-video flex items-center justify-center"><video ref={video} autoPlay muted playsInline aria-label={ui("معاينة الكاميرا")} className="w-full h-full object-cover" hidden={!enabled.video} />{!enabled.video && <span className="text-white font-label text-label-lg">{busy === 'video' ? ui('جارٍ تشغيل الكاميرا…') : ui('شغّل الكاميرا لمعاينة صورتك')}</span>}<div className="absolute bottom-gutter-md inset-x-gutter-md flex items-center justify-between gap-gutter-sm"><span className="px-gutter-md py-1 rounded-full bg-deep-navy/85 text-light-on-primary font-label text-label-sm">{name}</span><div className="flex items-center gap-gutter-xs"><button type="button" onClick={() => void change('video', !enabled.video)} aria-pressed={enabled.video} aria-label={enabled.video ? ui('إيقاف الكاميرا') : ui('تشغيل الكاميرا')} className="w-11 h-11 rounded-full bg-light-surface-container-lowest text-primary-navy flex items-center justify-center">{symbol(enabled.video ? 'videocam' : 'videocam_off', 22)}</button><button type="button" onClick={() => void change('audio', !enabled.audio)} aria-pressed={enabled.audio} aria-label={enabled.audio ? ui('كتم الميكروفون') : ui('تشغيل الميكروفون')} className="w-11 h-11 rounded-full bg-light-surface-container-lowest text-primary-navy flex items-center justify-center">{symbol(enabled.audio ? 'mic' : 'mic_off', 22)}</button></div></div></div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">{([['video', ui('الكاميرا')], ['audio', ui('الميكروفون')]] as const).map(([kind, label]) => <div key={kind} className="p-gutter-sm rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high flex items-center gap-gutter-xs">{symbol(kind === 'video' ? 'videocam' : 'mic')}<span className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface">{label} {enabled[kind] ? ui('يعمل') : ui('مغلق')}</span></div>)}<div className="p-gutter-sm rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high flex items-center gap-gutter-xs">{symbol('volume_up')}<span className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface">{ui("اختبر السماعة")}</span></div></div>
          </div>
          <div className="lg:col-span-5 bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/50 dark:border-dark-outline-variant/40 flex flex-col gap-gutter-md justify-between"><div className="flex flex-col gap-gutter-md"><h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">{ui("إعدادات الصوت والأذونات")}</h2>
            <div className="p-gutter-md rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high flex flex-col gap-gutter-sm"><div className="flex items-center justify-between"><label htmlFor="mic-select" className="font-label text-label-lg text-primary-navy dark:text-dark-on-surface">{ui("الميكروفون")}</label><span className="px-gutter-sm py-0.5 rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm">{enabled.audio ? ui('مسموح') : ui('مغلق')}</span></div><select id="mic-select" className="w-full h-11 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface border border-light-outline-variant/60 font-body text-body-md text-primary-navy dark:text-dark-on-surface" value={selected.audio} onChange={event => { const id = event.target.value; setSelected(prev => ({ ...prev, audio: id })); if (enabled.audio) void change('audio', true, id); }}><option value="">{ui("الافتراضي")}</option>{devices.filter(d => d.kind === 'audioinput').map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `${ui("ميكروفون")} ${index + 1}`}</option>)}</select><div className="flex items-center gap-gutter-xs" aria-label={ui("مؤشر مستوى الصوت")}><span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{ui("مستوى الصوت:")}</span><div className="flex-1 h-2.5 rounded-full bg-soft-blue overflow-hidden"><div className="h-full rounded-full bg-light-success" style={{ width: `${level}%` }} /></div></div></div>
            <div className="p-gutter-md rounded-xl bg-soft-canvas dark:bg-dark-surface-container-high flex flex-col gap-gutter-sm"><div className="flex items-center justify-between"><label htmlFor="speaker-select" className="font-label text-label-lg text-primary-navy dark:text-dark-on-surface">{ui("السماعات")}</label><button type="button" onClick={() => void testSpeaker()} className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">{symbol('music_note', 18)}<span>{ui("اختبار الصوت")}</span></button></div><select id="speaker-select" className="w-full h-11 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface border border-light-outline-variant/60 font-body text-body-md text-primary-navy dark:text-dark-on-surface" value={selected.speaker} onChange={event => setSelected(prev => ({ ...prev, speaker: event.target.value }))}><option value="">{ui("سماعات الجهاز الافتراضية")}</option>{devices.filter(d => d.kind === 'audiooutput').map((device, index) => <option key={device.deviceId} value={device.deviceId}>{device.label || `${ui("سماعة")} ${index + 1}`}</option>)}</select></div>
            <div className="p-gutter-md rounded-xl bg-pastel-mint/70 text-on-pastel-mint flex items-center justify-between gap-gutter-sm"><div className="flex items-center gap-gutter-sm">{symbol(online ? 'signal_cellular_alt' : 'signal_cellular_off', 24)}<div><p className="font-label text-label-lg">{ui("حالة الاتصال")}</p><p className="font-label text-label-sm">{online ? ui('متصل بالإنترنت') : ui('غير متصل بالإنترنت')}</p></div></div></div>{error && <p role="alert" className="text-light-error font-label text-label-sm">{error}</p>}</div>
            <button type="button" disabled={!online} onClick={() => { revisions.current.audio++; revisions.current.video++; Object.values(streams.current).forEach(stream => stream?.getTracks().forEach(track => track.stop())); onJoin({ username: name, audioEnabled: enabled.audio, videoEnabled: enabled.video, audioDeviceId: selected.audio || 'default', videoDeviceId: selected.video || 'default' }); }} className="w-full min-h-14 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-title text-title-md flex items-center justify-center gap-gutter-sm hover:brightness-95 disabled:opacity-50">{symbol('meeting_room', 24)}<span>{ui("انضم إلى الفصل الآن")}</span></button>
          </div>
        </section>
      </main>
    </div>
  </div>;
}
