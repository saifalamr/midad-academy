'use client';
import { useEffect, useState } from 'react';
import { useLanguage } from '../shared/LanguageProvider';
import { formatNumber, formatDate, type Messages } from '../shared/locale';
import { gameFetch } from './data';

const ar = {
  title: 'واجبات الألعاب',
  PENDING: 'لم تبدأ',
  IN_PROGRESS: 'قيد التنفيذ',
  PAUSED: 'متوقفة مؤقتًا',
  COMPLETE: 'مكتملة',
  start: 'ابدأ اللعبة',
  resume: 'متابعة اللعبة',
  result: 'عرض نتيجة اللعبة',
  failure: 'تعذر تحميل واجبات الألعاب',
  retry: 'إعادة المحاولة',
  score: 'نتيجة اللعبة',
};
const messages = {
  ar,
  en: {
    title: 'Game homework',
    PENDING: 'Not started',
    IN_PROGRESS: 'In progress',
    PAUSED: 'Paused',
    COMPLETE: 'Completed',
    start: 'Start game',
    resume: 'Continue game',
    result: 'View game result',
    failure: 'Could not load game homework',
    retry: 'Retry',
    score: 'Game score',
  },
} satisfies Messages<keyof typeof ar>;

type Row = {
  assignmentId: string;
  gameId: string;
  title: string;
  studentId: string;
  studentName: string;
  session: string;
  course: string;
  attemptId: string | null;
  status: 'PENDING' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETE';
  result: { score: number; maxScore: number; completedAt: string } | null;
};
export function useGameHomework(params: Record<string, string> = {}) {
  const query = new URLSearchParams(params).toString();
  const [attempt, retry] = useState(0);
  const [state, setState] = useState<{ query: string; rows: Row[]; failed: boolean }>();
  useEffect(() => {
    const controller = new AbortController();
    gameFetch('/homework?' + query, { signal: controller.signal, cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const { data } = await r.json();
        if (!Array.isArray(data)) throw new Error();
        if (!controller.signal.aborted) setState({ query, rows: data, failed: false });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ query, rows: [], failed: true });
      });
    return () => controller.abort();
  }, [query, attempt]);
  return {
    rows: state?.query === query ? state.rows : [],
    failed: state?.query === query && state.failed,
    retry: () => retry((n) => n + 1),
  };
}

export function GameHomeworkReport({ params }: { params: Record<string, string> }) {
  const state = useGameHomework(params);
  return <GameHomework {...state} />;
}

export function GameHomework({
  rows,
  failed,
  retry,
  student = false,
}: ReturnType<typeof useGameHomework> & { student?: boolean }) {
  const { language, dir } = useLanguage();
  const copy = messages[language];
  if (failed)
    return (
      <p role="alert">
        {copy.failure}{' '}
        <button type="button" onClick={retry} className="underline">
          {copy.retry}
        </button>
      </p>
    );
  if (!rows.length) return null;
  return (
    <section aria-label={copy.title} dir={dir} className="flex flex-col gap-gutter-sm">
      <h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">
        {copy.title}
      </h2>
      {rows.map((row) => (
        <article
          key={row.assignmentId + ':' + row.studentId}
          className="flex flex-wrap gap-gutter-md items-center justify-between bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl border border-light-outline-variant/40 p-gutter-lg"
        >
          <div className="min-w-0 break-words">
            <h3 className="font-title text-title-md" dir="auto">
              {row.title}
            </h3>
            <p className="text-body-sm">
              {!student && (
                <>
                  <bdi>{row.studentName}</bdi> ·{' '}
                </>
              )}
              <bdi>{row.course}</bdi> · <bdi>{row.session}</bdi>
            </p>
            <p>
              {copy[row.status]}
              {row.result && (
                <>
                  {' '}
                  · {copy.score}{' '}
                  <bdi dir="ltr">
                    {formatNumber(language, row.result.score)}/
                    {formatNumber(language, row.result.maxScore)}
                  </bdi>{' '}
                  ·{' '}
                  {formatDate(language, new Date(row.result.completedAt), { dateStyle: 'medium' })}
                </>
              )}
            </p>
          </div>
          {student && (
            <a
              className="inline-flex items-center min-h-11 rounded-full px-gutter-lg bg-primary-navy text-light-on-primary font-label"
              href={
                row.result
                  ? `/student/games/attempts/${row.attemptId}/result`
                  : `/student/games/${row.gameId}/play?assignmentId=${row.assignmentId}`
              }
            >
              {row.result ? copy.result : row.attemptId ? copy.resume : copy.start}
            </a>
          )}
        </article>
      ))}
    </section>
  );
}
