'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStudentLanguage } from '../student-stitch/localization';
import { gameFetch, type GameAttempt, type PresentedItem } from './data';
import '../student-stitch/student-stitch.css';
import './game-city.css';

type Feedback = { correct: boolean; points: number; answered: number; total: number };
type Completion = { score: number; maxScore: number; earned: { xp: number; coins: number; coursePoints: number } };

export default function GamePlayStitch({ gameId }: { gameId: string }) {
  const english = useStudentLanguage();
  const [attempt, setAttempt] = useState<GameAttempt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selected, setSelected] = useState('');
  const [wordToken, setWordToken] = useState('');
  const [imageToken, setImageToken] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [completion, setCompletion] = useState<Completion | null>(null);
  const [paused, setPaused] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const storageKey = `midad-game-attempt:${gameId}`;
  const request = useCallback(async (path: string, options: RequestInit = {}) => {
    const response = await gameFetch(path, options);
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || (english ? 'Game request failed' : 'تعذر إكمال اللعبة'));
    return body.data;
  }, [english]);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const saved = sessionStorage.getItem(storageKey);
        let data: GameAttempt | null = null;
        if (saved) try { data = await request(`/attempts/${saved}`); } catch { sessionStorage.removeItem(storageKey); }
        if (!data) data = await request(`/games/${gameId}/attempts`, { method: 'POST', body: '{}' });
        if (!data) throw new Error('Game attempt is unavailable');
        if (!alive) return;
        sessionStorage.setItem(storageKey, data.attemptId);
        setAttempt(data);
        if (data.status === 'COMPLETE') setCompletion({ score: data.score, maxScore: data.maxScore, earned: { xp: 0, coins: 0, coursePoints: 0 } });
        const first = data.content.items.findIndex((item) => !itemDone(item, data.answers));
        setActiveIndex(first < 0 ? data.content.items.length : first);
      } catch (cause) { if (alive) setError(cause instanceof Error ? cause.message : String(cause)); }
      finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; audio.current?.pause(); };
  }, [gameId, request, storageKey]);
  const item = attempt?.content.items[Math.min(activeIndex, Math.max(attempt.content.items.length - 1, 0))];
  const answered = attempt?.answers.length ?? 0;
  const total = attempt?.content.items.reduce((sum, entry) => sum + (attempt.gameType === 'WORD_MATCHING' ? entry.words?.length ?? 0 : 1), 0) ?? 0;
  const itemAnswers = useMemo(() => attempt?.answers.filter((entry) => entry.itemId === item?.id || entry.itemId.startsWith(`${item?.id}:`)) ?? [], [attempt, item]);
  const playAudio = (url: string | null | undefined, slow = false) => {
    if (!url) return;
    audio.current?.pause();
    const next = new Audio(url);
    next.playbackRate = slow ? 0.75 : 1;
    audio.current = next;
    next.play().catch(() => setError(english ? 'Audio could not be played.' : 'تعذر تشغيل الصوت الموثق.'));
  };
  const submit = async (response: unknown) => {
    if (!attempt || !item || busy || feedback || paused) return;
    setBusy(true); setError('');
    try {
      const result: Feedback & { itemId: string; score: number } = await request(`/attempts/${attempt.attemptId}/answers`, { method: 'POST', body: JSON.stringify({ itemId: item.id, response }) });
      setAttempt((previous) => previous ? { ...previous, score: result.score, answers: [...previous.answers, { itemId: result.itemId, response: response as GameAttempt['answers'][number]['response'], correct: result.correct, points: result.points }] } : previous);
      setFeedback(result);
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  };
  const next = async () => {
    if (!attempt) return;
    setFeedback(null); setSelected(''); setWordToken(''); setImageToken('');
    const nextIndex = attempt.content.items.findIndex((entry) => !itemDone(entry, attempt.answers));
    if (nextIndex >= 0) { setActiveIndex(nextIndex); return; }
    setBusy(true);
    try {
      const result: Completion & { status: 'COMPLETE' } = await request(`/attempts/${attempt.attemptId}/complete`, { method: 'POST', body: '{}' });
      setCompletion(result); setAttempt({ ...attempt, status: 'COMPLETE', score: result.score });
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  };
  const gameType = attempt?.gameType;
  const background = gameType === 'LISTENING_SOUND' ? 'bg-warm-cream' : gameType === 'WORD_MATCHING' ? 'bg-pastel-mint' : 'bg-soft-blue';
  if (loading) return <main className="student-stitch p-gutter-lg" role="status">{english ? 'Opening game…' : 'جارٍ فتح اللعبة…'}</main>;
  if (error && !attempt) return <main className="student-stitch p-gutter-lg" role="alert">{error} <a href="/student/games/library">{english ? 'Game library' : 'مكتبة الألعاب'}</a></main>;
  if (!attempt) return null;
  return <div className={`student-stitch game-city ${background} dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased`} dir={english ? 'ltr' : 'rtl'} lang={english ? 'en' : 'ar'}><div className="min-h-[1024px] flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">
    <header className="bg-light-surface-container-lowest dark:bg-dark-surface-container border-b border-light-outline-variant/40"><div className="max-w-[1140px] mx-auto px-gutter-lg h-20 flex items-center justify-between gap-gutter-md"><button type="button" onClick={() => { audio.current?.pause(); setPaused(true); }} aria-label={english ? 'Pause game' : 'إيقاف اللعبة'} className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-soft-blue text-primary-navy"><span className="material-symbols-outlined text-[24px]" aria-hidden="true">pause</span></button><div className="flex-1 max-w-md flex items-center gap-gutter-md"><div className="flex-1 h-4 rounded-full bg-soft-blue overflow-hidden"><div className="h-full rounded-full bg-primary-gold transition-[width] duration-300" style={{ width: `${total ? answered / total * 100 : 0}%` }} /></div><span className="font-label text-label-sm text-primary-navy tabular-nums whitespace-nowrap">{answered} / {total}{gameType === 'WORD_MATCHING' ? (english ? ' pairs' : ' أزواج') : ''}</span></div><span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm tabular-nums"><span className="material-symbols-outlined text-[18px] text-light-secondary" aria-hidden="true">star</span>{attempt.score} {english ? 'points' : 'نقطة'}</span></div></header>
    <main className="flex-1 max-w-[1040px] w-full mx-auto px-page-margin lg:px-gutter-xl py-gutter-lg flex flex-col justify-between gap-gutter-lg">
      {completion ? <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-xl text-center border border-light-outline-variant/40 flex flex-col items-center gap-gutter-md"><span className="material-symbols-outlined text-[64px] text-primary-gold" aria-hidden="true">stars</span><h1 className="font-headline text-headline-md text-primary-navy dark:text-dark-on-surface">{english ? 'Game completed!' : 'أكملت اللعبة!'}</h1><p className="font-title text-title-lg tabular-nums">{completion.score} / {completion.maxScore} {english ? 'points' : 'نقطة'}</p><p className="font-body text-body-md">{completion.earned.xp || completion.earned.coins || completion.earned.coursePoints ? (english ? `Earned ${completion.earned.xp} XP, ${completion.earned.coins} coins, ${completion.earned.coursePoints} course points` : `حصلت على ${completion.earned.xp} XP و${completion.earned.coins} عملة و${completion.earned.coursePoints} نقطة للدورة`) : (english ? 'Practice complete. Completion rewards are awarded only once.' : 'اكتمل التدريب. تُمنح مكافأة الإكمال مرة واحدة فقط.')}</p><div className="flex flex-wrap gap-gutter-sm justify-center"><button type="button" onClick={() => { sessionStorage.removeItem(storageKey); location.reload(); }} className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg">{english ? 'Practice again' : 'تدرّب مجدداً'}</button><a href="/student/games/library" className="min-h-12 px-gutter-xl rounded-full bg-soft-blue text-primary-navy font-label text-label-lg inline-flex items-center">{english ? 'Game library' : 'مكتبة الألعاب'}</a></div></section> : item && (gameType === 'WORD_MATCHING' ? <MatchingBoard item={item} english={english} answers={itemAnswers} selected={wordToken} selectedImage={imageToken} onWord={setWordToken} onImage={setImageToken} onPlay={playAudio} disabled={busy || Boolean(feedback)} /> : <ChoiceBoard item={item} listening={gameType === 'LISTENING_SOUND'} english={english} selected={selected} answer={itemAnswers[0]} onSelect={(token) => { setSelected(token); if (gameType === 'LETTER_RECOGNITION') void submit(token); }} onPlay={playAudio} disabled={busy || Boolean(feedback)} />)}
      {!completion && <section className={`${gameType === 'LETTER_RECOGNITION' ? 'bg-pastel-mint text-on-pastel-mint border border-on-pastel-mint/15' : gameType === 'LISTENING_SOUND' ? 'bg-soft-blue text-primary-navy' : 'text-on-pastel-mint'} ${gameType === 'LETTER_RECOGNITION' ? 'flex-col sm:flex-row' : 'flex-row'} rounded-2xl ${gameType === 'WORD_MATCHING' ? '' : 'p-gutter-md'} flex items-center justify-between gap-gutter-md`} aria-live="polite"><div className="flex items-center gap-gutter-md">{gameType !== 'WORD_MATCHING' && <img src="/stitch/pet_fox_companion.png" alt="نور" className="w-12 h-12 rounded-full object-cover shrink-0" />}<div><p className="font-title text-title-md">{feedback ? feedback.correct ? (english ? 'Well done! Correct answer.' : 'أحسنت! إجابة صحيحة.') : (english ? 'Good try. Keep learning!' : 'محاولة جيدة، واصل التعلم!') : gameType === 'LISTENING_SOUND' ? (selected ? (english ? 'Great! You can replay the word at any time.' : 'رائع! يمكنك إعادة سماع الكلمة في أي وقت.') : (english ? 'Listen again whenever you need.' : 'يمكنك إعادة سماع الكلمة في أي وقت.')) : gameType === 'WORD_MATCHING' ? (english ? 'Select a word, then its picture.' : 'اختر الكلمة ثم صورتها المطابقة.') : (english ? 'Choose the picture that matches the prompt.' : 'اختر الصورة المطابقة للسؤال.')}</p>{feedback && <p className="font-body text-label-sm">+{feedback.points} {english ? 'game points' : 'نقطة في اللعبة'}</p>}</div></div>{feedback || answered === total ? <button type="button" onClick={() => void next()} disabled={busy} className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B] shrink-0">{answered === total ? (english ? 'Finish game' : 'إنهاء اللعبة') : (english ? 'Next' : 'السؤال التالي')}</button> : gameType === 'LISTENING_SOUND' ? <button type="button" onClick={() => void submit(selected)} disabled={!selected || busy} className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B] shrink-0 disabled:opacity-50">{english ? 'Confirm choice' : 'تأكيد الاختيار'}</button> : gameType === 'WORD_MATCHING' ? <button type="button" onClick={() => void submit({ wordToken, imageToken })} disabled={!wordToken || !imageToken || busy} className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B] shrink-0 disabled:opacity-50">{english ? 'Confirm match' : 'متابعة'}</button> : null}</section>}
      {error && <p role="alert" className="font-body text-label-sm text-light-error">{error}</p>}
    </main>
    {paused && <div className="fixed inset-0 z-50 bg-primary-navy/40 flex items-center justify-center p-gutter-lg"><div role="dialog" aria-modal="true" aria-label={english ? 'Game paused' : 'اللعبة متوقفة'} className="w-full max-w-md bg-light-surface-container-lowest rounded-2xl p-gutter-xl flex flex-col gap-gutter-md text-center shadow-lg"><span className="material-symbols-outlined text-[48px] text-primary-gold" aria-hidden="true">pause_circle</span><h2 className="font-headline text-headline-md text-primary-navy">{english ? 'Game paused' : 'اللعبة متوقفة مؤقتاً'}</h2><p className="font-body text-body-md">{english ? 'Your answers are saved.' : 'إجاباتك محفوظة ويمكنك العودة لاحقاً.'}</p><button type="button" autoFocus onClick={() => setPaused(false)} className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg">{english ? 'Continue' : 'متابعة اللعب'}</button><a href="/student/games/library" className="min-h-12 px-gutter-xl rounded-full bg-soft-blue text-primary-navy font-label text-label-lg inline-flex items-center justify-center">{english ? 'Exit to library' : 'الخروج إلى المكتبة'}</a></div></div>}
  </div></div>;
}

function itemDone(item: PresentedItem, answers: GameAttempt['answers']) {
  return item.words ? item.words.every((word) => answers.some((answer) => answer.itemId === `${item.id}:${word.token}`)) : answers.some((answer) => answer.itemId === item.id);
}

function ChoiceBoard({ item, listening, english, selected, answer, onSelect, onPlay, disabled }: { item: PresentedItem; listening: boolean; english: boolean; selected: string; answer?: GameAttempt['answers'][number]; onSelect: (token: string) => void; onPlay: (url: string | null | undefined, slow?: boolean) => void; disabled: boolean }) {
  return <section className={`bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col items-center text-center ${listening ? 'gap-gutter-lg' : 'gap-gutter-md'}`}>
    {listening ? <><span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-lavender text-on-pastel-lavender font-label text-label-sm">{english ? 'Listening Island • Arabic sounds' : 'جزيرة الاستماع • نطق الكلمات'}</span><h1 data-design-text-token="headline-md" className="font-headline text-headline-md text-primary-navy">{item.prompt}</h1><div className="flex flex-wrap items-center justify-center gap-gutter-md"><button type="button" onClick={() => onPlay(item.promptAudioUrl)} disabled={!item.promptAudioUrl} className="inline-flex items-center justify-center gap-gutter-sm min-h-[64px] px-gutter-xl rounded-full bg-primary-navy text-light-on-primary font-title text-title-md shadow-sm disabled:opacity-50"><span className="material-symbols-outlined text-[30px] text-bright-gold" aria-hidden="true">volume_up</span><span>{english ? 'Play sound' : 'تشغيل الصوت'}</span></button><button type="button" onClick={() => onPlay(item.promptAudioUrl, true)} disabled={!item.promptAudioUrl} className="inline-flex items-center justify-center gap-gutter-xs min-h-[56px] px-gutter-lg rounded-full bg-soft-blue text-primary-navy font-label text-label-lg disabled:opacity-50"><span className="material-symbols-outlined text-[22px]" aria-hidden="true">slow_motion_video</span><span>{english ? 'Listen slowly' : 'استماع بطيء'}</span></button></div></> : <><p className="font-title text-title-lg text-primary-navy">{english ? 'Choose the matching picture:' : 'اختر الصورة التي تبدأ بحرف:'}</p><div className="flex items-center gap-gutter-lg"><div className="w-32 h-32 rounded-2xl bg-warm-cream border-4 border-primary-gold flex items-center justify-center"><span className="font-display text-display-lg text-primary-navy">{item.prompt}</span></div><button type="button" onClick={() => onPlay(item.promptAudioUrl)} disabled={!item.promptAudioUrl} aria-label={english ? 'Hear pronunciation' : 'استمع لنطق الحرف'} className="w-16 h-16 rounded-full bg-primary-navy text-light-on-primary flex items-center justify-center shadow-sm"><span className="material-symbols-outlined text-[30px] text-bright-gold" aria-hidden="true">volume_up</span></button></div></>}
    <div className={`grid grid-cols-1 sm:grid-cols-3 gap-gutter-md w-full ${listening ? '' : 'pt-gutter-sm'}`}>{item.options?.map((option) => { const chosen = selected === option.token; const isCorrect = chosen && answer?.correct; const isWrong = chosen && answer && !answer.correct; return <button key={option.token} type="button" onClick={() => onSelect(option.token)} disabled={disabled} aria-pressed={chosen} className={`p-gutter-md rounded-2xl flex flex-col items-center gap-gutter-sm transition-[transform,border-color] duration-150 active:scale-[0.98] ${isCorrect ? 'bg-light-success-container/40 border-4 border-light-success' : isWrong ? 'bg-light-error-container/40 border-2 border-light-error' : chosen ? 'bg-pastel-butter border-4 border-primary-gold' : 'bg-light-surface-container-low border-2 border-light-outline-variant/50 hover:border-primary-gold'}`}>
      {option.imageUrl && <img src={option.imageUrl} alt="" className={`w-full ${listening ? 'h-36' : 'h-40'} object-cover rounded-xl`} />}<span className="font-title text-title-lg text-primary-navy flex items-center gap-1">{option.label}{isCorrect && <span className="material-symbols-outlined text-light-success text-[22px]" aria-hidden="true">check_circle</span>}{isWrong && <span className="material-symbols-outlined text-light-error text-[20px]" aria-hidden="true">refresh</span>}</span></button>; })}</div>
  </section>;
}

function MatchingBoard({ item, english, answers, selected, selectedImage, onWord, onImage, onPlay, disabled }: { item: PresentedItem; english: boolean; answers: GameAttempt['answers']; selected: string; selectedImage: string; onWord: (token: string) => void; onImage: (token: string) => void; onPlay: (url: string | null | undefined) => void; disabled: boolean }) {
  const done = (token: string) => answers.find((answer) => answer.response.wordToken === token);
  const imageDone = (token: string) => answers.find((answer) => answer.response.imageToken === token && answer.correct);
  return <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col gap-gutter-lg"><div className="text-center"><h1 data-design-text-token="headline-md" className="font-headline text-headline-md text-primary-navy">{item.prompt}</h1><p className="font-body text-body-md text-light-on-surface-variant">{english ? 'Select a word, then its matching picture' : 'اضغط على الكلمة ثم اضغط على الصورة المطابقة'}</p></div><div className="grid grid-cols-2 gap-gutter-lg items-center"><div className="flex flex-col gap-gutter-md">{item.words?.map((word) => { const result = done(word.token); return <button key={word.token} type="button" onClick={() => { onWord(word.token); onPlay(word.audioUrl); }} disabled={disabled || Boolean(result)} aria-pressed={selected === word.token} className={`min-h-20 px-gutter-lg rounded-2xl font-title text-title-lg flex items-center justify-between transition-[transform,border-color] duration-150 active:scale-[0.98] ${result?.correct ? 'bg-light-success-container/50 border-2 border-light-success text-light-on-success-container' : result ? 'bg-light-error-container/40 border-2 border-light-error text-light-on-error-container' : selected === word.token ? 'bg-pastel-butter border-4 border-primary-gold text-on-pastel-butter' : 'bg-light-surface-container-low border-2 border-light-outline-variant/50 text-primary-navy'}`}><span>{word.label}</span><span className="material-symbols-outlined" aria-hidden="true">{result?.correct ? 'check_circle' : result ? 'refresh' : 'volume_up'}</span></button>; })}</div><div className="flex flex-col gap-gutter-md">{item.images?.map((picture, index) => <button key={picture.token} type="button" onClick={() => onImage(picture.token)} disabled={disabled || Boolean(imageDone(picture.token)) || !selected} aria-label={english ? `Picture ${index + 1}` : `الصورة ${index + 1}`} className={`h-20 p-2 rounded-2xl flex items-center justify-center transition-[transform,border-color] duration-150 active:scale-[0.98] ${imageDone(picture.token) ? 'bg-light-success-container/50 border-2 border-light-success' : selectedImage === picture.token ? 'bg-pastel-butter border-4 border-primary-gold' : 'bg-light-surface-container-low border-2 border-light-outline-variant/50 hover:border-primary-gold'}`}>{picture.imageUrl ? <img src={picture.imageUrl} alt="" className="h-full w-24 object-cover rounded-xl" /> : <span className="material-symbols-outlined text-[32px]" aria-hidden="true">image</span>}</button>)}</div></div></section>;
}
