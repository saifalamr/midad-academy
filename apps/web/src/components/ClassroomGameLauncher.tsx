'use client';
import { useClassroomLabels } from '@/components/classroom-labels';

import MidadLogo from '@/components/MidadLogo';
import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { academyApi } from '@/lib/academy-workflow';

type Game = { id: string; title: string; description: string; imageUrl: string | null; type: string; difficulty: string | null; world: { title: string } };
const category = (type: string) => type === 'LETTER_RECOGNITION' ? 'الحروف' : type === 'LISTENING_SOUND' || type === 'VOWEL_MADD' ? 'الاستماع' : 'المفردات';
const labels = ['الكل', 'الحروف', 'الاستماع', 'المفردات'];

export default function ClassroomGameLauncher({ sessionId, courseId, onClose, onLaunch }: { sessionId: string; courseId: string; onClose: () => void; onLaunch: () => void }) {
  const { ui, dir, problem } = useClassroomLabels();
  const [games, setGames] = useState<Game[]>([]);
  const [filter, setFilter] = useState('الكل');
  const [mode, setMode] = useState<'INDIVIDUAL' | 'GROUP'>('INDIVIDUAL');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    academyApi<{ games: Game[] }>(`/teacher/batch-b/games?sessionId=${encodeURIComponent(sessionId)}`)
      .then(data => { if (active) setGames(data.games.filter(game=>!['LANGUAGE_MAZE','WORD_RACING','INTERACTIVE_STORY','TREASURE_HUNT'].includes(game.type))); })
      .catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'تعذر تحميل الألعاب'); });
    return () => { active = false; };
  }, [sessionId]);
  const visible = useMemo(() => games.filter(game => filter === 'الكل' || category(game.type) === filter), [games, filter]);
  const launch = async (gameId: string) => {
    setBusy(gameId); setError('');
    try {
      await academyApi('/sessions/games/launch', 'POST', { courseId, gameId, mode });
      onLaunch(); onClose();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر إطلاق اللعبة'); }
    finally { setBusy(''); }
  };
  return <section className="classroom-batch-b-panel classroom-stitch bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased" dir={dir} aria-label={ui("مشغل الألعاب التعليمية داخل الفصل")}>
    <header className="bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40"><div className="max-w-[1440px] mx-auto px-page-margin lg:px-gutter-lg h-16 flex items-center justify-between gap-gutter-sm"><div className="flex items-center gap-gutter-sm min-w-0"><MidadLogo className="h-9 w-auto shrink-0" /><h1 className="font-title text-title-md text-primary-navy dark:text-dark-on-surface leading-tight">{ui("مشغل الألعاب التعليمية داخل الفصل")}</h1></div><button type="button" onClick={onClose} className="min-h-10 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm shrink-0">{ui("العودة للفصل")}</button></div></header>
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-page-margin lg:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-lg">
      <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-md border border-light-outline-variant/50 flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md"><div className="flex flex-wrap items-center gap-gutter-xs">{labels.map(label => <button key={label} type="button" onClick={() => setFilter(label)} className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${filter === label ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}>{ui(label)}</button>)}</div><div className="flex flex-wrap items-center gap-gutter-sm"><span className="font-label text-label-sm text-light-on-surface-variant">{ui("وضع التشغيل:")}</span><div className="flex flex-col lg:flex-row items-start lg:items-center gap-gutter-xs"><button type="button" aria-pressed={mode === 'INDIVIDUAL'} onClick={() => setMode('INDIVIDUAL')} className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${mode === 'INDIVIDUAL' ? 'bg-pastel-mint text-on-pastel-mint' : 'border border-light-outline-variant text-primary-navy'}`}>{ui("نشاط فردي داخل الفصل")}</button><button type="button" aria-pressed={mode === 'GROUP'} onClick={() => setMode('GROUP')} className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${mode === 'GROUP' ? 'bg-pastel-mint text-on-pastel-mint' : 'border border-light-outline-variant text-primary-navy'}`}>{ui("النشاط الجماعي المتزامن")}</button></div></div></section>
      {error && <p role="alert" className="text-light-error">{problem(error)}</p>}
      {!error && !games.length && <p role="status" className="bg-light-surface-container-lowest rounded-2xl p-gutter-lg">{ui("لا توجد ألعاب منشورة ومعتمدة لهذه الدورة بعد.")}</p>}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md items-stretch">{visible.map((game, index) => <article key={game.id} className={`bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl overflow-hidden border ${index === 0 ? 'border-2 border-primary-gold' : 'border-light-outline-variant/50'} flex flex-col h-full`}>{game.imageUrl ? <Image width={640} height={176} unoptimized loading="eager" src={game.imageUrl} alt={game.title} className="w-full h-44 object-cover" /> : <div className="w-full h-44 bg-warm-cream flex items-center justify-center"><span className="material-symbols-outlined text-[64px] text-primary-navy" aria-hidden="true">sports_esports</span></div>}<div className="p-gutter-lg flex flex-col gap-gutter-sm flex-1"><div className="flex items-center justify-between"><span className="px-gutter-sm py-0.5 rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm">{ui(category(game.type))}{game.difficulty ? ` • ${game.difficulty}` : ''}</span><span className="font-label text-label-sm text-light-on-surface-variant">{game.world.title}</span></div><h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">{game.title}</h2><p className="font-body text-body-md text-light-on-surface-variant">{game.description}</p><button type="button" disabled={!!busy} onClick={() => void launch(game.id)} className={`mt-auto min-h-11 rounded-full font-label text-label-lg ${index === 0 ? 'bg-primary-gold text-deep-navy' : 'bg-primary-navy text-light-on-primary'}`}>{busy === game.id ? ui('جارٍ الإطلاق…') : ui('إطلاق اللعبة للطلاب')}</button></div></article>)}</section>
    </main>
  </section>;
}
