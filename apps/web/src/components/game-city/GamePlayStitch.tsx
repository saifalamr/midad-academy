'use client';
import { Vista, art } from './AdventureArt';
import ScenePlay from './ScenePlay';
import SpatialBoard, { type Turn, type Command } from './SpatialBoard';
import { useGameAudio } from './useGameAudio';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import Image from 'next/image';
import Link from 'next/link';
import { formatNumber } from '../shared/locale';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { studentError, useStudentLanguage } from '../student-stitch/localization';
import { gameFetch, type GameAttempt, type PresentedItem } from './data';
import '../student-stitch/student-stitch.css';
import './game-city.css';

type Feedback = {
  correct: boolean;
  points: number;
  answered: number;
  total: number;
  feedbackMessage?: string | null;
  replayLabel?: string | null;
};
type Completion = {
  score: number;
  maxScore: number;
  earned: { xp: number; coins: number; coursePoints: number };
};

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
  const [sentenceOrder, setSentenceOrder] = useState<string[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [memoryFlipped, setMemoryFlipped] = useState<string[]>([]);
  const [motion, reactToTurn] = useState<'find' | 'correct' | 'retry' | 'walk' | 'run' | 'idle'>(
    'idle'
  );
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [completion, setCompletion] = useState<Completion | null>(null);
  const pending = useRef<number | undefined>(undefined);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    function lost() {
      setOffline(true);
    }
    function connected() {
      setError(
        english
          ? 'Connection restored. Reload verified progress.'
          : 'عاد الاتصال. استعد التقدم المحفوظ.'
      );
      setOffline(false);
    }
    window.addEventListener('offline', lost);
    window.addEventListener('online', connected);
    return () => {
      window.removeEventListener('offline', lost);
      window.removeEventListener('online', connected);
    };
  }, [english]);

  const request = useCallback(
    async (path: string, options: RequestInit = {}) => {
      const response = await gameFetch(path, options).catch(() => {
        throw new Error(
          english
            ? 'Connection interrupted. Restore saved progress.'
            : 'انقطع الاتصال. استعد التقدم المحفوظ.'
        );
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(
          response.status === 403
            ? english
              ? 'Check access and play time.'
              : 'تحقق من الاشتراك ووقت اللعب.'
            : english
              ? 'Game request failed'
              : 'تعذر إكمال اللعبة'
        );
      return body.data;
    },
    [english]
  );
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const assignmentId = new URLSearchParams(window.location.search).get('assignmentId');
        const stageKey = new URLSearchParams(window.location.search).get('stage');
        const params = new URLSearchParams(window.location.search);
        const saved = params.get('attempt');
        const restartId = params.get('restart') ?? undefined;
        const data: GameAttempt = saved
          ? await request('/attempts/' + encodeURIComponent(saved))
          : await request('/games/' + gameId + '/attempts', {
              method: 'POST',
              body: JSON.stringify(
                assignmentId
                  ? { assignmentId }
                  : stageKey
                    ? { stageKey }
                    : { recover: true, restartId }
              ),
            });
        if (
          !data ||
          data.gameId !== gameId ||
          (data.stageKey ?? null) !== stageKey ||
          (data.assignmentId ?? null) !== assignmentId
        )
          throw new Error('Game attempt is unavailable');
        if (!alive) return;
        if (data.pausedAt) {
          window.location.replace(`/student/games/attempts/${data.attemptId}/pause`);
          return;
        }
        if (data.status === 'COMPLETE') {
          window.location.replace(`/student/games/attempts/${data.attemptId}/result`);
          return;
        }

        if (!assignmentId) {
          params.delete('restart');
          params.set('attempt', data.attemptId);
          history.replaceState(history.state, '', location.pathname + '?' + params);
        }
        setAttempt(data);
        const first = data.content.items.findIndex((item) => !itemDone(item, data.answers));
        const index = first < 0 ? data.content.items.length - 1 : first;
        setActiveIndex(index);
        setMemoryFlipped(
          data.content.items[index].cards
            ?.filter(
              (c) =>
                c.kind &&
                !data.answers.some(
                  (a) =>
                    a.correct &&
                    (a.response.wordToken === c.token || a.response.imageToken === c.token)
                )
            )
            .map((c) => c.token) ?? []
        );
        // A response may have been lost after the server committed the last answer.
        const savedAnswer = data.answers.find((a) => a.itemId === data.content.items[index].id);
        setFeedback(
          savedAnswer
            ? {
                correct: savedAnswer.correct,
                points: savedAnswer.points,
                answered: data.answers.length,
                total: data.content.items.length,
              }
            : null
        );
        setSelected(savedAnswer?.response.token ?? '');
        setSentenceOrder(savedAnswer?.response.tokens ?? []);
        setWordToken('');
        setImageToken('');
      } catch (cause) {
        if (alive) setError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
      window.clearTimeout(pending.current);
    };
  }, [gameId, request]);
  const activeId =
    attempt?.status === 'IN_PROGRESS' && !attempt.assignmentId ? attempt.attemptId : null;
  useEffect(() => {
    if (!activeId) return;
    let recent = Date.now(),
      busy = false,
      closed = false;
    const touch = () => {
      recent = Date.now();
    };
    const tick = async () => {
      if (busy || document.hidden || Date.now() - recent > 30000) return;
      busy = true;
      try {
        const r = await gameFetch('/attempts/' + activeId + '/activity', {
          method: 'POST',
          body: '{}',
        });
        if (!closed && r.status === 403)
          setError(
            english
              ? 'Play unavailable. Check access or daily time.'
              : 'اللعب غير متاح. تحقق من صلاحية الاشتراك أو وقت اللعب.'
          );
      } catch {
        /* No backfill during interruption. */
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(() => void tick(), 10000);
    const events = ['pointerdown', 'keydown', 'visibilitychange'];
    events.forEach((name) => document.addEventListener(name, touch));
    return () => {
      closed = true;
      clearInterval(timer);
      events.forEach((name) => document.removeEventListener(name, touch));
    };
  }, [activeId, english]);
  const item =
    attempt?.content.items[Math.min(activeIndex, Math.max(attempt.content.items.length - 1, 0))];
  const answered = attempt?.state
    ? attempt.state.solved.length
    : attempt?.gameType === 'MEMORY_MATCHING'
      ? attempt.answers.filter((answer) => answer.correct).length
      : (attempt?.answers.length ?? 0);
  const total =
    attempt?.content.items.reduce(
      (sum, entry) =>
        sum +
        (attempt.gameType === 'WORD_MATCHING'
          ? (entry.words?.length ?? 0)
          : attempt.gameType === 'MEMORY_MATCHING'
            ? (entry.cards?.length ?? 0) / 2
            : 1),
      0
    ) ?? 0;
  const itemAnswers = useMemo(
    () =>
      attempt?.answers.filter(
        (entry) => entry.itemId === item?.id || entry.itemId.startsWith(`${item?.id}:`)
      ) ?? [],
    [attempt, item]
  );
  const sound = useGameAudio(item?.id, english);
  const playAudio = sound.play;
  const retry = (
    <button
      type="button"
      className="min-h-12 px-4 rounded-full bg-primary-navy text-white"
      onClick={() => {
        setLoading(true);
        location.reload();
      }}
    >
      {english ? 'Restore progress' : 'استعادة التقدم'}
    </button>
  );
  const submit = async (response: unknown) => {
    if (
      !attempt ||
      !item ||
      busy ||
      feedback ||
      offline ||
      (attempt.gameType === 'LISTENING_SOUND' && !sound.heard)
    )
      return;
    setBusy(true);
    setError('');
    try {
      const result: Feedback & { itemId: string; score: number } = await request(
        `/attempts/${attempt.attemptId}/answers`,
        { method: 'POST', body: JSON.stringify({ itemId: item.id, response }) }
      );
      setAttempt((previous) =>
        previous
          ? {
              ...previous,
              score: result.score,
              answers: [
                ...previous.answers,
                {
                  itemId: result.itemId,
                  response: response as GameAttempt['answers'][number]['response'],
                  correct: result.correct,
                  points: result.points,
                },
              ],
            }
          : previous
      );
      setFeedback(result);
      if (attempt.gameType === 'MEMORY_MATCHING') {
        pending.current = window.setTimeout(async () => {
          setMemoryFlipped([]);
          setFeedback(null);
          if (result.answered === result.total) {
            try {
              const done: Completion = await request(`/attempts/${attempt.attemptId}/complete`, {
                method: 'POST',
                body: '{}',
              });
              setCompletion(done);
              setAttempt((previous) =>
                previous ? { ...previous, status: 'COMPLETE', score: done.score } : previous
              );
              window.location.assign(`/student/games/attempts/${attempt.attemptId}/result`);
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : String(cause));
            }
          } else if (
            result.correct &&
            item.cards &&
            itemAnswers.filter((answer) => answer.correct).length + 1 === item.cards.length / 2
          ) {
            setActiveIndex((index) => index + 1);
          }
        }, 650);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };
  const next = async () => {
    if (!attempt) return;
    setFeedback(null);
    setSelected('');
    setWordToken('');
    setImageToken('');
    setSentenceOrder([]);
    sound.stop();
    setShowHint(false);
    setMemoryFlipped([]);
    const nextIndex = attempt.content.items.findIndex((entry) => !itemDone(entry, attempt.answers));
    if (!attempt.scene && !attempt.board && nextIndex >= 0) {
      setActiveIndex(nextIndex);
      return;
    }
    setBusy(true);
    try {
      const result: Completion & { status: 'COMPLETE' } = await request(
        `/attempts/${attempt.attemptId}/complete`,
        { method: 'POST', body: '{}' }
      );
      setCompletion(result);
      setAttempt({ ...attempt, status: 'COMPLETE', score: result.score });
      window.location.assign(`/student/games/attempts/${attempt.attemptId}/result`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };
  const gameType = attempt?.gameType;
  const background =
    gameType === 'LISTENING_SOUND'
      ? 'bg-warm-cream'
      : gameType === 'WORD_MATCHING'
        ? 'bg-pastel-mint'
        : gameType === 'VOWEL_MADD'
          ? 'bg-pastel-butter'
          : gameType === 'MEMORY_MATCHING'
            ? 'bg-pastel-lavender'
            : 'bg-soft-blue';
  const flipMemory = async (token: string) => {
    if (!attempt || !item?.cards || busy || feedback) return;
    const current = item.cards.find((card) => card.token === token);
    if (
      !current ||
      memoryFlipped.includes(token) ||
      itemAnswers.some(
        (answer) =>
          answer.correct &&
          (answer.response.wordToken === token || answer.response.imageToken === token)
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      const result: { card: NonNullable<PresentedItem['cards']>[number]; openTokens: string[] } =
        await request(`/attempts/${attempt.attemptId}/flip`, {
          method: 'POST',
          body: JSON.stringify({ itemId: item.id, token }),
        });
      setAttempt((previous) =>
        previous
          ? {
              ...previous,
              content: {
                ...previous.content,
                items: previous.content.items.map((entry) =>
                  entry.id === item.id
                    ? {
                        ...entry,
                        cards: entry.cards?.map((card) =>
                          card.token === token ? result.card : card
                        ),
                      }
                    : entry
                ),
              },
            }
          : previous
      );
      setMemoryFlipped(result.openTokens);
      if (result.openTokens.length === 2) {
        const first = item.cards.find((card) => card.token === result.openTokens[0]);
        const second = result.card;
        if (first?.kind === 'word' || second.kind === 'word')
          await submit({
            wordToken: first?.kind === 'word' ? first.token : second.token,
            imageToken: first?.kind === 'image' ? first.token : second.token,
          });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };
  if (loading)
    return (
      <main className="student-stitch p-gutter-lg" role="status">
        {english ? 'Opening game…' : 'جارٍ فتح اللعبة…'}
      </main>
    );
  if (offline || error)
    return (
      <main
        className="student-stitch p-gutter-lg flex flex-wrap gap-3"
        dir={english ? 'ltr' : 'rtl'}
        role="alert"
      >
        {offline
          ? english
            ? 'Disconnected. Your verified progress is saved.'
            : 'انقطع الاتصال. تقدمك المؤكد محفوظ.'
          : studentError(error, english)}{' '}
        {retry}
        <Link prefetch={false} href="/student/games/library">
          {english ? 'Game library' : 'مكتبة الألعاب'}
        </Link>
      </main>
    );
  if (!attempt) return null;
  const playTurn = async (command: Command) => {
    setBusy(true);
    try {
      const turn: Turn = await request('/attempts/' + attempt.attemptId + '/spatial', {
        method: 'POST',
        body: JSON.stringify(command),
      });
      reactToTurn(
        turn.correct === false
          ? 'retry'
          : turn.correct
            ? 'correct'
            : command.kind === 'explore' && command.mode === 'discover'
              ? 'find'
              : turn.state.collected.length > (attempt.state?.collected.length ?? 0)
                ? 'run'
                : 'walk'
      );
      setAttempt({ ...attempt, scene: turn.scene, state: turn.state, score: turn.score });
      return turn;
    } catch (error) {
      setError(english ? 'Restore the latest saved position.' : 'استعد آخر موقع محفوظ.');
      throw error;
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      className={`student-stitch game-city engine-play ${background} dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased`}
      dir={english ? 'ltr' : 'rtl'}
      lang={english ? 'en' : 'ar'}
    >
      <div className="min-h-screen flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">
        <header className="bg-light-surface-container-lowest dark:bg-dark-surface-container border-b border-light-outline-variant/40">
          <div className="max-w-[1140px] mx-auto px-gutter-lg min-h-20 flex-wrap flex items-center justify-between gap-gutter-md">
            <button
              type="button"
              onClick={() => {
                sound.stop();
                request(`/attempts/${attempt.attemptId}/pause`, { method: 'POST', body: '{}' })
                  .then(() =>
                    window.location.assign(`/student/games/attempts/${attempt.attemptId}/pause`)
                  )
                  .catch((cause) =>
                    setError(cause instanceof Error ? cause.message : String(cause))
                  );
              }}
              aria-label={english ? 'Pause game' : 'إيقاف اللعبة'}
              className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-soft-blue text-primary-navy"
            >
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                pause
              </span>
            </button>
            {gameType === 'MEMORY_MATCHING' ? (
              <div className="flex items-center gap-gutter-md font-label text-label-lg text-primary-navy tabular-nums">
                <span>
                  {english ? `Pairs: ${answered} / ${total}` : `الأزواج: ${answered} / ${total}`}
                </span>
                <span>•</span>
                <span>
                  {english
                    ? `Attempts: ${attempt.answers.length}`
                    : `المحاولات: ${attempt.answers.length}`}
                </span>
              </div>
            ) : (
              <div className="flex-1 max-w-md flex items-center gap-gutter-md">
                <div
                  role="progressbar"
                  aria-label={english ? 'Progress' : 'التقدم'}
                  aria-valuenow={answered}
                  aria-valuemax={total}
                  className="flex-1 h-4 rounded-full bg-soft-blue overflow-hidden"
                >
                  <div
                    className="h-full rounded-full bg-primary-gold transition-[width] duration-300"
                    style={{ width: `${total ? (answered / total) * 100 : 0}%` }}
                  />
                </div>
                <span className="font-label text-label-sm text-primary-navy tabular-nums whitespace-nowrap">
                  <bdi dir="ltr">
                    {formatNumber(english ? 'en' : 'ar', answered)} /{' '}
                    {formatNumber(english ? 'en' : 'ar', total)}
                  </bdi>
                  {gameType === 'WORD_MATCHING' ? (english ? ' pairs' : ' أزواج') : ''}
                </span>
              </div>
            )}
            <LanguageSwitcher />
            <span
              className={`px-gutter-md py-gutter-xs rounded-full ${gameType === 'VOWEL_MADD' ? 'bg-pastel-mint text-on-pastel-mint' : 'bg-pastel-butter text-on-pastel-butter'} font-label text-label-sm tabular-nums`}
            >
              {gameType === 'MEMORY_MATCHING' ||
              gameType === 'VOWEL_MADD' ||
              gameType === 'SENTENCE_BUILDING' ? null : (
                <span
                  className="material-symbols-outlined text-[18px] text-light-secondary"
                  aria-hidden="true"
                >
                  star
                </span>
              )}
              {formatNumber(english ? 'en' : 'ar', attempt.score)} {english ? 'points' : 'نقطة'}
            </span>
          </div>
        </header>
        <main
          className={`flex-1 ${gameType === 'MEMORY_MATCHING' ? 'max-w-[960px] justify-center' : 'max-w-[1040px] justify-between'} w-full mx-auto px-page-margin lg:px-gutter-xl py-gutter-lg flex flex-col gap-gutter-lg`}
        >
          <Vista
            en={english}
            engine={gameType}
            eventId={attempt.state?.revision}
            action={
              feedback
                ? feedback.correct
                  ? 'correct'
                  : 'retry'
                : attempt.state
                  ? motion
                  : gameType === 'SENTENCE_BUILDING'
                    ? 'read'
                    : gameType === 'LISTENING_SOUND'
                      ? sound.playing
                        ? 'read'
                        : 'think'
                      : 'idle'
            }
          />
          {attempt.scene && attempt.state ? (
            <ScenePlay
              key={attempt.scene.id}
              scene={attempt.scene}
              state={attempt.state}
              hunt={gameType === 'TREASURE_HUNT'}
              items={attempt.content.items}
              en={english}
              busy={busy}
              finish={() => void next()}
              act={playTurn}
            />
          ) : attempt.board && attempt.state ? (
            <SpatialBoard
              board={attempt.board}
              state={attempt.state}
              race={gameType === 'WORD_RACING'}
              items={attempt.content.items}
              en={english}
              busy={busy}
              finish={() => void next()}
              act={playTurn}
            />
          ) : (
            <>
              {item &&
                (item.promptAudioUrl || item.audioUrl || item.words?.some((w) => w.audioUrl)) && (
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <label className="flex items-center gap-2">
                      {english ? 'Volume' : 'الصوت'}
                      <input
                        type="range"
                        min="0.05"
                        max="1"
                        step="0.05"
                        value={sound.volume}
                        onChange={(e) => sound.change(Number(e.target.value))}
                      />
                    </label>
                    <span role="status">{sound.label}</span>
                  </div>
                )}
              {gameType === 'MEMORY_MATCHING' && (
                <div role="status" className="text-center font-bold">
                  {feedback ? (
                    feedback.correct ? (
                      english ? (
                        'Matched!'
                      ) : (
                        'تطابق!'
                      )
                    ) : english ? (
                      'Try another pair'
                    ) : (
                      'جرّب زوجًا آخر'
                    )
                  ) : answered === total ? (
                    <button
                      className="min-h-12 rounded-full bg-primary-gold px-4"
                      disabled={busy}
                      onClick={() => void next()}
                    >
                      {english ? 'Finish game' : 'إنهاء اللعبة'}
                    </button>
                  ) : (
                    memoryFlipped.length === 2 && (
                      <button
                        disabled={busy}
                        className="min-h-12 px-4 rounded-full bg-primary-gold"
                        onClick={() => {
                          const pair = item?.cards?.filter((c) => memoryFlipped.includes(c.token));
                          void submit({
                            wordToken: pair?.find((c) => c.kind === 'word')?.token,
                            imageToken: pair?.find((c) => c.kind === 'image')?.token,
                          });
                        }}
                      >
                        {english ? 'Check pair' : 'تحقق من الزوج'}
                      </button>
                    )
                  )}
                </div>
              )}
              {completion ? (
                <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-xl text-center border border-light-outline-variant/40 flex flex-col items-center gap-gutter-md">
                  <span
                    className="material-symbols-outlined text-[64px] text-primary-gold"
                    aria-hidden="true"
                  >
                    stars
                  </span>
                  <h1 className="font-headline text-headline-md text-primary-navy dark:text-dark-on-surface">
                    {english ? 'Game completed!' : 'أكملت اللعبة!'}
                  </h1>
                  <p className="font-title text-title-lg tabular-nums">
                    {formatNumber(english ? 'en' : 'ar', completion.score)} /{' '}
                    {formatNumber(english ? 'en' : 'ar', completion.maxScore)}{' '}
                    {english ? 'points' : 'نقطة'}
                  </p>
                  <p className="font-body text-body-md">
                    {completion.earned.xp ||
                    completion.earned.coins ||
                    completion.earned.coursePoints
                      ? english
                        ? `Earned ${completion.earned.xp} XP, ${completion.earned.coins} coins, ${completion.earned.coursePoints} course points`
                        : `حصلت على ${completion.earned.xp} XP و${completion.earned.coins} عملة و${completion.earned.coursePoints} نقطة للدورة`
                      : english
                        ? 'Practice complete. Completion rewards are awarded only once.'
                        : 'اكتمل التدريب. تُمنح مكافأة الإكمال مرة واحدة فقط.'}
                  </p>
                  <div className="flex flex-wrap gap-gutter-sm justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        window.location.assign(
                          '/student/games/attempts/' + attempt.attemptId + '/result'
                        );
                      }}
                      className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg"
                    >
                      {english ? 'Practice again' : 'تدرّب مجدداً'}
                    </button>
                    <Link
                      prefetch={false}
                      href="/student/games/library"
                      className="min-h-12 px-gutter-xl rounded-full bg-soft-blue text-primary-navy font-label text-label-lg inline-flex items-center"
                    >
                      {english ? 'Game library' : 'مكتبة الألعاب'}
                    </Link>
                  </div>
                </section>
              ) : (
                item &&
                (gameType === 'SENTENCE_BUILDING' ? (
                  <SentenceBoard
                    key={item.id}
                    item={item}
                    english={english}
                    order={sentenceOrder}
                    onOrder={setSentenceOrder}
                    onAdd={(token) => setSentenceOrder((old) => [...old, token])}
                    onRemove={(token) =>
                      setSentenceOrder((old) => old.filter((value) => value !== token))
                    }
                    showHint={showHint}
                    feedback={feedback}
                    onHint={() => setShowHint(true)}
                    onPlay={playAudio}
                    disabled={busy || Boolean(feedback)}
                  />
                ) : gameType === 'VOWEL_MADD' ? (
                  <VowelBoard
                    key={item.id}
                    item={item}
                    english={english}
                    selected={selected}
                    answer={itemAnswers[0]}
                    replayLabel={feedback?.replayLabel}
                    onSelect={(token) => {
                      setSelected(token);
                      void submit(token);
                    }}
                    onPlay={playAudio}
                    disabled={busy || Boolean(feedback)}
                  />
                ) : gameType === 'MEMORY_MATCHING' ? (
                  <MemoryBoard
                    key={item.id}
                    item={item}
                    english={english}
                    answers={itemAnswers}
                    flipped={memoryFlipped}
                    feedback={feedback}
                    onFlip={(token) => void flipMemory(token)}
                    disabled={busy || Boolean(feedback)}
                  />
                ) : gameType === 'WORD_MATCHING' ? (
                  <MatchingBoard
                    key={item.id}
                    item={item}
                    english={english}
                    answers={itemAnswers}
                    selected={wordToken}
                    selectedImage={imageToken}
                    onWord={setWordToken}
                    onImage={setImageToken}
                    onPlay={playAudio}
                    disabled={busy || Boolean(feedback)}
                  />
                ) : (
                  <ChoiceBoard
                    key={item.id}
                    item={item}
                    heard={sound.heard}
                    playing={sound.playing}
                    listening={gameType === 'LISTENING_SOUND'}
                    english={english}
                    selected={selected}
                    answer={itemAnswers[0]}
                    onSelect={(token) => {
                      setSelected(token);
                      if (gameType === 'LETTER_RECOGNITION') void submit(token);
                    }}
                    onPlay={playAudio}
                    disabled={busy || Boolean(feedback)}
                  />
                ))
              )}
              {!completion && gameType === 'SENTENCE_BUILDING' && (
                <div className="flex items-center justify-between gap-gutter-md">
                  <button
                    type="button"
                    onClick={() => setSentenceOrder([])}
                    disabled={busy || Boolean(feedback)}
                    className="min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-lg"
                  >
                    {english ? 'Reset order' : 'إعادة الترتيب'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      feedback || answered === total ? void next() : void submit(sentenceOrder)
                    }
                    disabled={
                      busy ||
                      (!feedback &&
                        answered !== total &&
                        sentenceOrder.length !== item?.tokens?.length)
                    }
                    className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B] disabled:opacity-50"
                  >
                    {feedback || answered === total
                      ? answered === total
                        ? english
                          ? 'Finish game'
                          : 'إنهاء اللعبة'
                        : english
                          ? 'Next'
                          : 'التالي'
                      : english
                        ? 'Check sentence'
                        : 'تحقق من الجملة'}
                  </button>
                </div>
              )}
              {!completion && gameType === 'VOWEL_MADD' && (
                <div
                  className="flex items-center justify-between gap-gutter-md bg-light-surface-container-lowest p-gutter-md rounded-2xl"
                  aria-live="polite"
                >
                  <span className="font-title text-title-md text-light-success">
                    {feedback
                      ? feedback.correct
                        ? (feedback.feedbackMessage ??
                          (english ? 'Excellent! Correct sound.' : 'ممتاز! الإجابة صحيحة.'))
                        : english
                          ? 'Keep practicing this sound.'
                          : 'واصل التدريب على الصوت.'
                      : english
                        ? 'Choose the correct vowel or Madd.'
                        : 'اختر الحركة أو المد الصحيح.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void next()}
                    disabled={busy || (!feedback && answered !== total)}
                    className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B] shrink-0 disabled:opacity-50"
                  >
                    {answered === total
                      ? english
                        ? 'Finish game'
                        : 'إنهاء اللعبة'
                      : english
                        ? 'Next'
                        : 'التالي'}
                  </button>
                </div>
              )}
              {!completion &&
                !['SENTENCE_BUILDING', 'VOWEL_MADD', 'MEMORY_MATCHING'].includes(
                  gameType ?? ''
                ) && (
                  <section
                    className={`${gameType === 'LETTER_RECOGNITION' ? 'bg-pastel-mint text-on-pastel-mint border border-on-pastel-mint/15' : gameType === 'LISTENING_SOUND' ? 'bg-soft-blue text-primary-navy' : 'text-on-pastel-mint'} ${gameType === 'LETTER_RECOGNITION' ? 'flex-col sm:flex-row' : 'flex-row'} rounded-2xl ${gameType === 'WORD_MATCHING' ? '' : 'p-gutter-md'} flex items-center justify-between gap-gutter-md`}
                    aria-live="polite"
                  >
                    <div className="flex items-center gap-gutter-md">
                      {gameType !== 'WORD_MATCHING' && (
                        <Image
                          width={64}
                          height={64}
                          unoptimized
                          src={art(
                            feedback
                              ? feedback.correct
                                ? 'interface-done'
                                : 'interface-replay'
                              : 'guide-point'
                          )}
                          alt=""
                          className="w-12 h-12 rounded-full object-cover shrink-0"
                        />
                      )}
                      <div>
                        <p className="font-title text-title-md">
                          {feedback?.feedbackMessage ??
                            (feedback
                              ? feedback.correct
                                ? english
                                  ? 'Well done! Correct answer.'
                                  : 'أحسنت! إجابة صحيحة.'
                                : english
                                  ? 'Good try. Keep learning!'
                                  : 'محاولة جيدة، واصل التعلم!'
                              : gameType === 'LISTENING_SOUND'
                                ? selected
                                  ? english
                                    ? 'Great! You can replay the word at any time.'
                                    : 'رائع! يمكنك إعادة سماع الكلمة في أي وقت.'
                                  : english
                                    ? 'Listen again whenever you need.'
                                    : 'يمكنك إعادة سماع الكلمة في أي وقت.'
                                : gameType === 'WORD_MATCHING'
                                  ? english
                                    ? 'Select a word, then its picture.'
                                    : 'اختر الكلمة ثم صورتها المطابقة.'
                                  : english
                                    ? 'Choose an answer.'
                                    : 'اختر إجابة.')}
                        </p>
                        {feedback && (
                          <p className="font-body text-label-sm">
                            +{formatNumber(english ? 'en' : 'ar', feedback.points)}{' '}
                            {english ? 'game points' : 'نقطة في اللعبة'}
                          </p>
                        )}
                      </div>
                    </div>
                    {feedback || answered === total ? (
                      <button
                        type="button"
                        onClick={() => void next()}
                        disabled={busy}
                        className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B] shrink-0"
                      >
                        {answered === total
                          ? english
                            ? 'Finish game'
                            : 'إنهاء اللعبة'
                          : english
                            ? 'Next'
                            : 'السؤال التالي'}
                      </button>
                    ) : gameType === 'LISTENING_SOUND' ? (
                      <button
                        type="button"
                        onClick={() => void submit(selected)}
                        disabled={!selected || busy || !sound.heard}
                        className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B] shrink-0 disabled:opacity-50"
                      >
                        {english ? 'Confirm choice' : 'تأكيد الاختيار'}
                      </button>
                    ) : gameType === 'WORD_MATCHING' ? (
                      <button
                        type="button"
                        onClick={() => void submit({ wordToken, imageToken })}
                        disabled={!wordToken || !imageToken || busy}
                        className="min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B] shrink-0 disabled:opacity-50"
                      >
                        {english ? 'Confirm match' : 'متابعة'}
                      </button>
                    ) : null}
                  </section>
                )}
              {error && (
                <p role="alert" className="font-body text-label-sm text-light-error">
                  {studentError(error, english)}
                </p>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function itemDone(item: PresentedItem, answers: GameAttempt['answers']) {
  if (item.words)
    return item.words.every((word) =>
      answers.some((answer) => answer.itemId === `${item.id}:${word.token}`)
    );
  if (item.cards)
    return (
      answers.filter((a) => a.correct && item.cards?.some((c) => c.token === a.response.wordToken))
        .length ===
      item.cards.length / 2
    );
  return answers.some((answer) => answer.itemId === item.id);
}

function ChoiceBoard({
  item,
  heard,
  playing,
  listening,
  english,
  selected,
  answer,
  onSelect,
  onPlay,
  disabled,
}: {
  item: PresentedItem;
  heard: boolean;
  playing: boolean;
  listening: boolean;
  english: boolean;
  selected: string;
  answer?: GameAttempt['answers'][number];
  onSelect: (token: string) => void;
  onPlay: (url: string | null | undefined, slow?: boolean) => void;
  disabled: boolean;
}) {
  return (
    <section
      className={`bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col items-center text-center ${listening ? 'gap-gutter-lg' : 'gap-gutter-md'}`}
    >
      {listening ? (
        <>
          <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-lavender text-on-pastel-lavender font-label text-label-sm">
            {english ? 'Listening Island • Arabic sounds' : 'جزيرة الاستماع • نطق الكلمات'}
          </span>
          <h1
            data-design-text-token="headline-md"
            className="font-headline text-headline-md text-primary-navy"
          >
            {item.prompt}
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-gutter-md">
            <button
              type="button"
              onClick={() => onPlay(item.promptAudioUrl)}
              disabled={!item.promptAudioUrl}
              className="inline-flex items-center justify-center gap-gutter-sm min-h-[64px] px-gutter-xl rounded-full bg-primary-navy text-light-on-primary font-title text-title-md shadow-sm disabled:opacity-50"
            >
              <Image
                alt=""
                unoptimized
                width={32}
                height={32}
                src={art(playing ? 'interface-playing' : 'interface-listen')}
              />
              <span>{english ? 'Play sound' : 'تشغيل الصوت'}</span>
            </button>
            <button
              type="button"
              onClick={() => onPlay(item.promptAudioUrl, true)}
              disabled={!item.promptAudioUrl}
              className="inline-flex items-center justify-center gap-gutter-xs min-h-[56px] px-gutter-lg rounded-full bg-soft-blue text-primary-navy font-label text-label-lg disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                slow_motion_video
              </span>
              <span>{english ? 'Listen slowly' : 'استماع بطيء'}</span>
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="font-title text-title-lg text-primary-navy">
            {item.options?.every((o) => o.imageUrl)
              ? english
                ? 'Choose the matching picture:'
                : 'اختر الصورة المطابقة:'
              : english
                ? 'Choose the matching answer'
                : 'اختر الإجابة المطابقة'}
          </p>
          {item.imageUrl && (
            <Image
              unoptimized
              width={240}
              height={144}
              className="rounded-xl object-contain"
              src={item.imageUrl}
              alt=""
            />
          )}
          <div className="flex items-center gap-gutter-lg">
            <div className="min-w-32 min-h-32 p-2 rounded-2xl bg-warm-cream border-4 border-primary-gold flex items-center justify-center">
              <span dir="rtl" lang="ar" className="font-display text-display-lg text-primary-navy">
                {item.prompt}
              </span>
            </div>
            {item.promptAudioUrl && (
              <button
                type="button"
                onClick={() => onPlay(item.promptAudioUrl)}
                disabled={!item.promptAudioUrl}
                aria-label={english ? 'Hear pronunciation' : 'استمع لنطق الحرف'}
                className="w-16 h-16 rounded-full bg-primary-navy text-light-on-primary flex items-center justify-center shadow-sm"
              >
                <span
                  className="material-symbols-outlined text-[30px] text-bright-gold"
                  aria-hidden="true"
                >
                  volume_up
                </span>
              </button>
            )}
          </div>
        </>
      )}
      <div
        className={`grid grid-cols-1 sm:grid-cols-3 gap-gutter-md w-full ${listening ? '' : 'pt-gutter-sm'}`}
      >
        {item.options?.map((option) => {
          const chosen = selected === option.token;
          const isCorrect = chosen && answer?.correct;
          const isWrong = chosen && answer && !answer.correct;
          return (
            <button
              key={option.token}
              type="button"
              onClick={() => onSelect(option.token)}
              disabled={disabled || (listening && !heard)}
              aria-pressed={chosen}
              data-choice=""
              className={`p-gutter-md rounded-2xl flex flex-col items-center gap-gutter-sm transition-[transform,border-color] duration-150 active:scale-[0.98] ${isCorrect ? 'bg-light-success-container/40 border-4 border-light-success' : isWrong ? 'bg-light-error-container/40 border-2 border-light-error' : chosen ? 'bg-pastel-butter border-4 border-primary-gold' : 'bg-light-surface-container-low border-2 border-light-outline-variant/50 hover:border-primary-gold'}`}
            >
              {option.imageUrl && (
                <Image
                  width={640}
                  height={144}
                  unoptimized
                  loading="eager"
                  src={option.imageUrl}
                  alt=""
                  className={`w-full ${listening ? 'h-36' : 'h-40'} object-cover rounded-xl`}
                />
              )}
              <span
                dir="rtl"
                lang="ar"
                className="font-title text-title-lg text-primary-navy flex items-center gap-1"
              >
                {option.label}
                {isCorrect && (
                  <span
                    className="material-symbols-outlined text-light-success text-[22px]"
                    aria-hidden="true"
                  >
                    check_circle
                  </span>
                )}
                {isWrong && (
                  <span
                    className="material-symbols-outlined text-light-error text-[20px]"
                    aria-hidden="true"
                  >
                    refresh
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function MatchingBoard({
  item,
  english,
  answers,
  selected,
  selectedImage,
  onWord,
  onImage,
  onPlay,
  disabled,
}: {
  item: PresentedItem;
  english: boolean;
  answers: GameAttempt['answers'];
  selected: string;
  selectedImage: string;
  onWord: (token: string) => void;
  onImage: (token: string) => void;
  onPlay: (url: string | null | undefined) => void;
  disabled: boolean;
}) {
  const done = (token: string) => answers.find((answer) => answer.response.wordToken === token);
  const imageDone = (token: string) =>
    answers.find((answer) => answer.response.imageToken === token && answer.correct);
  return (
    <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col gap-gutter-lg">
      <div className="text-center">
        <h1
          data-design-text-token="headline-md"
          className="font-headline text-headline-md text-primary-navy"
        >
          {item.prompt}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant">
          {english
            ? 'Select a word, then its matching picture'
            : 'اضغط على الكلمة ثم اضغط على الصورة المطابقة'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-gutter-lg items-center">
        <div className="flex flex-col gap-gutter-md">
          {item.words?.map((word) => {
            const result = done(word.token);
            return (
              <button
                key={word.token}
                draggable={!disabled && !result}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', word.token);
                  onWord(word.token);
                }}
                type="button"
                onClick={() => {
                  onWord(word.token);
                  onPlay(word.audioUrl);
                }}
                disabled={disabled || Boolean(result)}
                aria-pressed={selected === word.token}
                className={`min-h-20 px-gutter-lg rounded-2xl font-title text-title-lg flex items-center justify-between transition-[transform,border-color] duration-150 active:scale-[0.98] ${result?.correct ? 'bg-light-success-container/50 border-2 border-light-success text-light-on-success-container' : result ? 'bg-light-error-container/40 border-2 border-light-error text-light-on-error-container' : selected === word.token ? 'bg-pastel-butter border-4 border-primary-gold text-on-pastel-butter' : 'bg-light-surface-container-low border-2 border-light-outline-variant/50 text-primary-navy'}`}
              >
                <span>{word.label}</span>
                <span className="material-symbols-outlined" aria-hidden="true">
                  {result?.correct
                    ? 'check_circle'
                    : result
                      ? 'refresh'
                      : word.audioUrl
                        ? 'volume_up'
                        : 'touch_app'}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-col gap-gutter-md">
          {item.images?.map((picture, index) => (
            <button
              key={picture.token}
              aria-pressed={picture.token === selectedImage}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (
                  !disabled &&
                  selected &&
                  e.dataTransfer.getData('text/plain') === selected &&
                  !imageDone(picture.token)
                )
                  onImage(picture.token);
              }}
              type="button"
              onClick={() => onImage(picture.token)}
              disabled={disabled || Boolean(imageDone(picture.token)) || !selected}
              aria-label={english ? `Picture ${index + 1}` : `الصورة ${index + 1}`}
              className={`h-20 p-2 rounded-2xl flex items-center justify-center transition-[transform,border-color] duration-150 active:scale-[0.98] ${imageDone(picture.token) ? 'bg-light-success-container/50 border-2 border-light-success' : selectedImage === picture.token ? 'bg-pastel-butter border-4 border-primary-gold' : 'bg-light-surface-container-low border-2 border-light-outline-variant/50 hover:border-primary-gold'}`}
            >
              {picture.imageUrl ? (
                <Image
                  width={96}
                  height={96}
                  unoptimized
                  loading="eager"
                  src={picture.imageUrl}
                  alt=""
                  className="h-full w-24 object-cover rounded-xl"
                />
              ) : (
                <span className="material-symbols-outlined text-[32px]" aria-hidden="true">
                  image
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function SentenceBoard({
  item,
  english,
  order,
  onOrder,
  onAdd,
  onRemove,
  showHint,
  feedback,
  onHint,
  onPlay,
  disabled,
}: {
  item: PresentedItem;
  english: boolean;
  order: string[];
  onOrder: (order: string[]) => void;
  onAdd: (token: string) => void;
  onRemove: (token: string) => void;
  showHint: boolean;
  feedback: Feedback | null;
  onHint: () => void;
  onPlay: (url: string | null | undefined) => void;
  disabled: boolean;
}) {
  const tokens = item.tokens ?? [];
  function insert(token: string, index: number) {
    if (disabled || !tokens.some((t) => t.token === token)) return;
    const old = order.indexOf(token);
    const values = order.filter((t) => t !== token);
    values.splice(old >= 0 && old < index ? index - 1 : index, 0, token);
    onOrder(values);
  }
  const drop = (index: number) => ({
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      insert(e.dataTransfer.getData('text/plain'), index);
    },
  });
  const drag = (token: string) => ({
    draggable: !disabled,
    onDragStart: (e: React.DragEvent) => e.dataTransfer.setData('text/plain', token),
  });
  return (
    <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col gap-gutter-lg">
      <div className="flex flex-col sm:flex-row items-center gap-gutter-lg">
        {item.imageUrl ? (
          <Image
            width={128}
            height={128}
            unoptimized
            loading="eager"
            src={item.imageUrl}
            alt=""
            className="min-w-32 min-h-32 p-2 rounded-2xl object-cover border-2 border-warm-cream shrink-0"
          />
        ) : (
          <div className="min-w-32 min-h-32 p-2 rounded-2xl bg-warm-cream border-2 border-warm-cream shrink-0 flex items-center justify-center">
            <span className="material-symbols-outlined text-[48px]" aria-hidden="true">
              image
            </span>
          </div>
        )}
        <div className="flex flex-col gap-gutter-xs text-center sm:text-right">
          <span className="self-center sm:self-start px-gutter-md py-0.5 rounded-full bg-pastel-peach text-on-pastel-peach font-label text-label-sm">
            {english ? 'Reading Castle • Sentence building' : 'قلعة القراءة • تركيب الجمل'}
          </span>
          <h1
            data-design-text-token="headline-md"
            className="font-headline text-headline-md text-primary-navy"
          >
            {item.prompt}
          </h1>
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-gutter-sm pt-1">
            <button
              type="button"
              onClick={() => onPlay(item.audioUrl)}
              disabled={!item.audioUrl}
              className="inline-flex items-center gap-1 min-h-10 px-gutter-md rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm"
            >
              <span
                className="material-symbols-outlined text-[18px] text-bright-gold"
                aria-hidden="true"
              >
                volume_up
              </span>
              <span>{english ? 'Hear sentence' : 'اسمع الجملة'}</span>
            </button>
            <button
              type="button"
              onClick={onHint}
              disabled={!item.hint}
              className="inline-flex items-center gap-1 min-h-10 px-gutter-md rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                lightbulb
              </span>
              <span>{english ? 'Hint' : 'تلميح'}</span>
            </button>
          </div>
        </div>
      </div>
      {showHint && item.hint && (
        <p role="status" className="font-body text-body-md text-primary-navy">
          {item.hint}
        </p>
      )}
      {feedback && (
        <p
          role="status"
          className={`font-title text-title-md ${feedback.correct ? 'text-light-success' : 'text-light-error'}`}
        >
          {feedback.correct
            ? english
              ? 'Correct sentence!'
              : 'أحسنت! ترتيب صحيح.'
            : english
              ? 'Keep practicing the word order.'
              : 'حاول ترتيب الكلمات من جديد في المحاولة التالية.'}
        </p>
      )}
      <div
        className="p-gutter-lg rounded-2xl bg-warm-cream border-2 border-dashed border-primary-gold flex flex-wrap items-center gap-gutter-sm min-h-24"
        {...drop(order.length)}
        aria-label={english ? 'Sentence order' : 'ترتيب الجملة'}
        dir="rtl"
      >
        {order.map((token, index) => (
          <span
            key={token}
            className="inline-flex items-center rounded-2xl bg-white text-primary-navy"
            {...drop(index)}
          >
            <button
              type="button"
              className="size-11"
              disabled={disabled || !index}
              aria-label={(english ? 'Move earlier ' : 'تقديم ') + (index + 1)}
              onClick={() => insert(token, index - 1)}
            >
              →
            </button>
            <button
              {...drag(token)}
              type="button"
              onClick={() => onRemove(token)}
              disabled={disabled}
              className="min-h-12 px-gutter-lg rounded-full bg-primary-navy text-light-on-primary font-title text-title-md transition-transform active:scale-[0.98]"
            >
              {tokens.find((entry) => entry.token === token)?.text}
            </button>
            <button
              type="button"
              className="size-11"
              disabled={disabled || index === order.length - 1}
              aria-label={(english ? 'Move later ' : 'تأخير ') + (index + 1)}
              onClick={() => insert(token, index + 2)}
            >
              ←
            </button>
          </span>
        ))}
        {order.length < tokens.length && (
          <span className="min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest/70 border border-primary-navy/20 text-light-on-surface-variant font-label text-label-sm flex items-center">
            ...
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-gutter-md" dir="rtl">
        {tokens
          .filter((token) => !order.includes(token.token))
          .map((token) => (
            <button
              key={token.token}
              {...drag(token.token)}
              type="button"
              style={{
                backgroundImage: 'url(' + art('interface-tile') + ')',
                backgroundSize: '108% 218%',
                backgroundPosition: 'center',
                color: '#093b54',
              }}
              onClick={() => onAdd(token.token)}
              disabled={disabled}
              className="min-h-14 px-gutter-xl rounded-full bg-light-surface-container-low border-2 border-light-outline-variant text-primary-navy font-title text-title-lg hover:border-primary-gold transition-transform active:scale-[0.98]"
            >
              {token.text}
            </button>
          ))}
      </div>
    </section>
  );
}

function VowelBoard({
  item,
  english,
  selected,
  answer,
  replayLabel,
  onSelect,
  onPlay,
  disabled,
}: {
  item: PresentedItem;
  english: boolean;
  selected: string;
  answer?: GameAttempt['answers'][number];
  replayLabel?: string | null;
  onSelect: (token: string) => void;
  onPlay: (url: string | null | undefined) => void;
  disabled: boolean;
}) {
  return (
    <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col items-center text-center gap-gutter-lg">
      <span className="px-gutter-md py-gutter-xs rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">
        {english ? 'Short vowels and long Madd' : 'الحركات القصيرة والمدود الطويلة'}
      </span>
      <h1
        data-design-text-token="headline-md"
        className="font-headline text-headline-md text-primary-navy"
      >
        {item.prompt}
      </h1>
      {item.promptAudioUrl && (
        <button
          type="button"
          onClick={() => onPlay(item.promptAudioUrl)}
          disabled={!item.promptAudioUrl}
          className="inline-flex items-center justify-center gap-gutter-sm min-h-[60px] px-gutter-xl rounded-full bg-primary-navy text-light-on-primary font-title text-title-md"
        >
          <span
            className="material-symbols-outlined text-[28px] text-bright-gold"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            volume_up
          </span>
          <span>{replayLabel ?? (english ? 'Listen' : 'استمع')}</span>
        </button>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md w-full">
        {item.options?.map((option) => {
          const chosen = selected === option.token;
          const correct = chosen && answer?.correct;
          const wrong = chosen && answer && !answer.correct;
          return (
            <button
              key={option.token}
              type="button"
              onClick={() => onSelect(option.token)}
              disabled={disabled}
              aria-pressed={chosen}
              data-choice=""
              className={`min-h-32 rounded-2xl flex flex-col items-center justify-center gap-1 transition-[transform,border-color] active:scale-[0.98] ${correct ? 'bg-light-success-container/40 border-4 border-light-success' : wrong ? 'bg-light-error-container/40 border-2 border-light-error' : chosen ? 'bg-pastel-butter border-4 border-primary-gold' : 'bg-light-surface-container-low border-2 border-light-outline-variant/50 hover:border-primary-gold'}`}
            >
              <span
                className={`font-display text-display-lg ${correct ? 'text-light-on-success-container' : 'text-primary-navy'}`}
                dir="rtl"
              >
                {option.label}
              </span>
              <span
                className={`font-label text-label-sm ${correct ? 'text-light-on-success-container' : 'text-light-on-surface-variant'}`}
              >
                {option.description}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function MemoryBoard({
  item,
  english,
  answers,
  flipped,
  feedback,
  onFlip,
  disabled,
}: {
  item: PresentedItem;
  english: boolean;
  answers: GameAttempt['answers'];
  flipped: string[];
  feedback: Feedback | null;
  onFlip: (token: string) => void;
  disabled: boolean;
}) {
  const matched = new Set(
    answers
      .filter((answer) => answer.correct)
      .flatMap((answer) => [answer.response.wordToken, answer.response.imageToken])
  );
  return (
    <>
      <div className="text-center">
        <h1
          data-design-text-token="headline-md"
          className="font-headline text-headline-md text-on-pastel-lavender"
        >
          {item.prompt}
        </h1>
      </div>
      <section className="memory-grid grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
        {item.cards?.map((card, index) => {
          const done = matched.has(card.token);
          const faceUp = done || flipped.includes(card.token);
          const wrong = !done && faceUp && feedback && !feedback.correct;
          return (
            <button
              key={card.token}
              data-revealed={faceUp}
              type="button"
              onClick={() => onFlip(card.token)}
              disabled={disabled || done}
              aria-label={
                faceUp
                  ? (card.label ?? undefined)
                  : (english ? 'Face-down card ' : 'بطاقة مغلقة ') +
                    formatNumber(english ? 'en' : 'ar', index + 1)
              }
              className={`h-36 rounded-2xl border-4 flex flex-col items-center justify-center gap-1 transition-[transform,background-color] duration-150 active:scale-[0.98] ${done ? 'bg-light-success-container/60 border-light-success p-2' : faceUp ? (wrong ? 'bg-light-error-container/40 border-light-error p-2' : 'bg-light-surface-container-lowest border-primary-gold p-2') : 'bg-primary-navy text-light-on-primary border-light-surface-container-lowest shadow-sm'}`}
            >
              {faceUp ? (
                <>
                  {card.kind === 'image' && card.imageUrl ? (
                    <Image
                      width={80}
                      height={80}
                      unoptimized
                      loading="eager"
                      src={card.imageUrl}
                      alt=""
                      className="w-20 h-20 object-cover rounded-xl"
                    />
                  ) : (
                    <span
                      className="font-headline text-headline-md text-light-on-success-container"
                      dir="rtl"
                    >
                      {card.label}
                    </span>
                  )}
                  {done &&
                    (card.kind === 'image' ? (
                      <span className="font-label text-label-sm text-light-on-success-container">
                        {english ? 'Matched' : 'متطابق'}
                      </span>
                    ) : (
                      <span
                        className="material-symbols-outlined text-light-success text-[22px]"
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                    ))}
                </>
              ) : (
                <Image unoptimized alt="" width={108} height={108} src={art('interface-back')} />
              )}
            </button>
          );
        })}
      </section>
    </>
  );
}
