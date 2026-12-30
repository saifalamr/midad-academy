'use client';
import { useState, useEffect } from 'react';
import { art } from './AdventureArt';
import Image from 'next/image';
import { gameFetch } from './data';
export type Meta = {
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  image: string;
  objective: string;
  difficulty: string;
  order: number;
  published: boolean;
};
export type Region = Meta & { key: string; mapSlot?: number };
function positions(regions: Region[]) {
  const taken = new Set(regions.map((r) => r.mapSlot));
  let next = 1;
  return regions.map((r) => {
    while (taken.has(next)) next++;
    const slot = (r.mapSlot ?? next++) - 1;
    return { r, column: (slot % 2) + 1, row: Math.floor(slot / 2) + 1 };
  });
}
export type Stage = Region & {
  region: string | null;
  versionId: string;
  instructions: string;
  instructionsEn: string;
  required: boolean;
  mode: 'ALL' | 'ANY';
  needs: string[];
};
type MapData = {
  world: Meta;
  regions: Region[];
  stages: (Stage & {
    gameId: string;
    game: string;
    reason: string | null;
    missing: string[];
    completed: boolean;
    best: { score: number; max: number } | null;
    resume: string | null;
  })[];
  progress: { scope: string; total: number; count: number; earned?: string }[];
  continuation?: string;
};
export default function AdventureMap({ id, en }: { id: string; en: boolean }) {
  const [data, set] = useState<MapData>();
  const [failed, fail] = useState(false);
  const [open, show] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    show(new URLSearchParams(location.search).get('path') === id);
    gameFetch('/worlds/' + id + '/path', { signal: controller.signal, cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const body = await r.json();
        if (!controller.signal.aborted) set(body.data);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [id]);
  const t = (ar: string, english: string) => (en ? english : ar);
  const n = (v: number) => v.toLocaleString(en ? 'en' : 'ar');
  const title = (s: Meta) => (en && s.titleEn) || s.title;
  const reasons: Record<string, string> = {
    COURSE: t('يتطلب اشتراكًا متاحًا', 'Eligible enrollment required'),
    LEVEL: t('مستوى مختلف', 'Different level'),
    TIME: t('انتهى وقت اللعب', 'Play limit reached'),
    CONTENT: t('غير متاح', 'Unavailable'),
  };
  function progress(scope: string) {
    const p = data?.progress.find((x) => x.scope === scope);
    return (
      p && (
        <div>
          {p.earned && t('✓ اكتمل ', '✓ Completed ')}
          {p.total > 0 && (
            <>
              {t('المراحل المطلوبة', 'Required stages')}{' '}
              <bdi>
                {n(p.count)} / {n(p.total)}
              </bdi>
              <progress
                className="block w-full"
                aria-label={t('التقدم', 'Progress')}
                value={p.count}
                max={p.total}
              />
            </>
          )}
        </div>
      )
    );
  }
  function info(m: Meta) {
    return (
      <>
        {m.image && (
          <Image unoptimized src={m.image} alt="" width={240} height={120} className="rounded-xl" />
        )}
        <p>{(en && m.descriptionEn) || m.description}</p>
        <small>{[m.objective, m.difficulty].filter(Boolean).join(' · ')}</small>
      </>
    );
  }
  return (
    <details
      open={open}
      onToggle={(e) => show(e.currentTarget.open)}
      className="my-3 rounded-xl border p-3 break-words bg-white/70 dark:bg-slate-900 dark:text-white"
      data-testid={'map-' + id}
    >
      <summary className="cursor-pointer min-h-11 font-bold">
        {t('مسار التعلم', 'Learning path')}
        {progress('world')}
      </summary>
      {data && (
        <div>
          {open && data.regions.length > 0 && (
            <div
              className="region-trail"
              dir="ltr"
              role="group"
              aria-label={t('المناطق', 'Regions')}
            >
              <Image
                unoptimized
                src={data.world.image || art('coast-mobile')}
                width={740}
                height={420}
                alt=""
                className="region-landscape"
              />
              {positions(data.regions).map(({ r, column, row }) => (
                <button
                  className="path-jump"
                  style={{
                    gridColumn: data.regions.some((x) => x.mapSlot)
                      ? column
                      : data.regions.indexOf(r) % 2
                        ? 2
                        : 1,
                    gridRow: data.regions.some((x) => x.mapSlot)
                      ? row
                      : data.regions.indexOf(r) + 1,
                  }}
                  key={r.key}
                  onClick={() => document.getElementById('region-' + id + '-' + r.key)?.focus()}
                >
                  <Image
                    alt=""
                    unoptimized
                    width={26}
                    height={26}
                    src={art(
                      data.progress.some((p) => p.scope === 'region:' + r.key && p.earned)
                        ? 'interface-done'
                        : data.stages.some((s) => s.region === r.key && !s.reason)
                          ? 'interface-pin'
                          : 'interface-lock'
                    )}
                  />
                  <bdi>{title(r)}</bdi>
                </button>
              ))}
            </div>
          )}
          {data.stages.map((s, i) => (
            <button
              key={s.key}
              className="path-jump"
              aria-current={data.continuation === s.key ? 'step' : undefined}
              aria-label={
                title(s) +
                ' · ' +
                (s.completed
                  ? t('مكتملة', 'Completed')
                  : s.reason
                    ? t('مقفلة', 'Locked')
                    : t('متاحة', 'Available'))
              }
              onClick={() => document.getElementById('stage-' + id + '-' + s.key)?.focus()}
            >
              <Image
                unoptimized
                alt=""
                className="inline"
                width={24}
                height={24}
                src={art(
                  s.completed
                    ? 'interface-done'
                    : s.reason
                      ? 'interface-lock'
                      : data.continuation === s.key
                        ? 'interface-pin'
                        : 'interface-flag'
                )}
              />{' '}
              {n(i + 1)}
            </button>
          ))}
          <small>{[data.world.objective, data.world.difficulty].filter(Boolean).join(' · ')}</small>
        </div>
      )}
      {!data ? (
        <p role="status">
          {failed ? t('تعذر فتح المسار', 'Path unavailable') : t('جارٍ التحميل', 'Loading')}
        </p>
      ) : (
        [null, ...data.regions].map((r) => (
          <section tabIndex={-1} id={'region-' + id + '-' + r?.key} key={r?.key ?? ''}>
            {r && (
              <>
                <h3 className="font-bold">{title(r)}</h3>
                {info(r)}
                {progress('region:' + r.key)}
              </>
            )}
            {data.stages
              .filter((s) => s.region === (r?.key ?? null))
              .map((s) => (
                <div
                  tabIndex={-1}
                  id={'stage-' + id + '-' + s.key}
                  key={s.key}
                  className="my-3 border-s-4 ps-3"
                >
                  <h4 className="font-bold">
                    {s.completed ? '✓ ' : ''}
                    {title(s)}
                  </h4>
                  <small>
                    {s.game} · {s.required ? t('مطلوبة', 'Required') : t('اختيارية', 'Optional')}
                  </small>
                  {info(s)}
                  <p>{(en && s.instructionsEn) || s.instructions}</p>
                  {s.best && (
                    <p>
                      {t('أفضل نتيجة', 'Best score')}{' '}
                      <bdi>
                        {n(s.best.score)} / {n(s.best.max)}
                      </bdi>
                    </p>
                  )}
                  {s.reason ? (
                    <p>
                      {t('مقفلة', 'Locked')} ·{' '}
                      {s.reason === 'PATH'
                        ? [
                            s.mode === 'ALL'
                              ? t('أكمل الكل', 'Complete all')
                              : t('أكمل إحدى المراحل', 'Complete any'),
                            ...s.missing.map((k) => title(data.stages.find((v) => v.key === k)!)),
                          ].join(' · ')
                        : reasons[s.reason]}
                    </p>
                  ) : (
                    <a
                      className="inline-flex min-h-11 items-center rounded-full bg-teal-800 text-white px-4"
                      href={'/student/games/' + s.gameId + '/play?stage=' + s.key}
                    >
                      {s.resume
                        ? t('استئناف', 'Resume')
                        : s.completed
                          ? t('إعادة اللعب', 'Replay')
                          : s.key === data.continuation
                            ? t('متابعة', 'Continue')
                            : t('العب', 'Play')}
                    </a>
                  )}
                </div>
              ))}
          </section>
        ))
      )}
    </details>
  );
}
