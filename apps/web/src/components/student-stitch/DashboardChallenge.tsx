import Link from 'next/link';
import { formatNumber } from '../shared/locale';
import { useEffect, useState } from 'react';
import { activeChallenges, type Challenge } from '../game-city/data';

type State = 'loading' | 'empty' | 'error' | Challenge;

export default function DashboardChallenge({ english }: { english: boolean }) {
  const [state, setState] = useState<State>('loading');
  useEffect(() => {
    let controller: AbortController | undefined;
    let expiry: number | undefined;
    async function refresh() {
      controller?.abort();
      window.clearTimeout(expiry);
      controller = new AbortController();
      const { signal } = controller;
      try {
        const { challenges } = await activeChallenges(signal);
        if (signal.aborted) return;
        // The API orders daily before weekly, then by closing time.
        const eligible = challenges.filter(
          (c) => c.eligibleCourseIds.length && Date.parse(c.endsAt) > Date.now()
        );
        const current = eligible.find((c) => c.progress < c.target) ?? eligible[0];
        setState(current ?? 'empty');
        if (current) {
          expiry = window.setTimeout(
            () => {
              setState('loading');
              void refresh();
            },
            Date.parse(current.endsAt) - Date.now()
          );
        }
      } catch {
        if (!signal.aborted) setState('error');
      }
    }
    void refresh();
    window.addEventListener('focus', refresh);
    return () => {
      controller?.abort();
      window.clearTimeout(expiry);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  const challenge = typeof state === 'object' ? state : null;
  const label =
    challenge?.cadence === 'DAILY'
      ? english
        ? 'Daily challenge'
        : 'تحدي اليوم'
      : challenge
        ? english
          ? 'Weekly challenge'
          : 'تحدي الأسبوع'
        : english
          ? 'Challenges'
          : 'التحديات';
  const metric =
    challenge?.metric === 'EARNED_XP'
      ? english
        ? 'XP earned'
        : 'نقاط الخبرة المكتسبة'
      : english
        ? 'Games completed'
        : 'الألعاب المكتملة';
  const message =
    state === 'loading'
      ? english
        ? 'Loading challenges…'
        : 'جارٍ تحميل التحديات…'
      : state === 'error'
        ? english
          ? 'Could not load challenges.'
          : 'تعذر تحميل التحديات.'
        : english
          ? 'No active challenges for you right now.'
          : 'لا توجد تحديات نشطة لك الآن.';

  return (
    <article
      aria-label={label}
      className="lg:col-span-5 bg-pastel-lavender text-on-pastel-lavender rounded-xl p-gutter-lg border border-on-pastel-lavender/10 flex flex-col justify-between gap-gutter-md h-full"
    >
      <div className="flex items-start justify-between gap-gutter-md">
        <div className="min-w-0">
          <span className="inline-block px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-on-pastel-lavender font-label text-label-sm mb-2">
            {label}
          </span>
          <h2
            dir="auto"
            data-design-text-token="title-lg"
            className="font-title text-title-lg text-on-pastel-lavender break-words"
          >
            {challenge?.title ?? (english ? 'Game City' : 'مدينة الألعاب')}
          </h2>
        </div>
        <div className="w-12 h-12 rounded-md bg-light-surface-container-lowest text-on-pastel-lavender flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
            emoji_events
          </span>
        </div>
      </div>
      {challenge ? (
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between text-label-sm tabular-nums">
            <span>{metric}</span>
            <bdi dir="ltr">
              {formatNumber(english ? 'en' : 'ar', challenge.progress)} / {formatNumber(english ? 'en' : 'ar', challenge.target)}
            </bdi>
          </div>
          <div
            role="progressbar"
            aria-label={metric}
            aria-valuemin={0}
            aria-valuenow={challenge.progress}
            aria-valuemax={challenge.target}
            className="w-full h-3 rounded-full bg-light-surface-container-lowest/80 overflow-hidden"
          >
            <div
              style={{ width: `${(100 * challenge.progress) / challenge.target}%` }}
              className="h-full rounded-full bg-on-pastel-lavender"
            />
          </div>
        </div>
      ) : (
        <p role="status" className="text-label-sm">
          {message}
        </p>
      )}
      <Link
        prefetch={false}
        href={state === 'empty' ? '/student/games' : '/student/games/challenges'}
        className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-lg self-start hover:bg-warm-cream"
      >
        {state === 'empty'
          ? english
            ? 'Browse games'
            : 'تصفّح الألعاب'
          : english
            ? 'View challenges'
            : 'عرض التحديات'}
        <span className="material-symbols-outlined reading-arrow text-[18px]" aria-hidden="true">
          arrow_back
        </span>
      </Link>
    </article>
  );
}
