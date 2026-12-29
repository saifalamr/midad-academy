'use client';
import { useEffect, useRef, useState } from 'react';
import { Actor, art } from './AdventureArt';
import Image from 'next/image';
import { useGameAudio } from './useGameAudio';
import type { Page } from './ScenePlay';
import type { PresentedItem } from './data';
import './spatial.css';

export type Board = {
  rows: string[];
  checks: { at: number; id: string; required: boolean }[];
  gates: { at: number; id: string }[];
  objects: { at: number; label: string; required: boolean }[];
  theme: 'oasis' | 'twilight' | 'sand';
  player?: string;
  background?: string;
};
export type Position = {
  found?: string[];
  at: number;
  revision: number;
  solved: string[];
  collected: number[];
  misses: number;
};
type Direction = 'up' | 'left' | 'down' | 'right';
export type Command =
  | { kind: 'explore'; mode: 'travel' | 'discover'; target: string; revision: number }
  | { kind: 'move'; steps: Direction[]; revision: number }
  | { kind: 'solve'; itemId: string; response: string | string[]; revision: number };
export type Turn = { scene?: Page; state: Position; score: number; correct?: boolean };
const arrows = { up: '↑', left: '←', down: '↓', right: '→' };
const directions = Object.keys(arrows) as Direction[];
function position(at: number, width: number) {
  return 'translate(' + (at % width) * 100 + '%,' + Math.floor(at / width) * 100 + '%)';
}
function terrain(rows: string[], i: number) {
  const w = rows[0].length,
    x = i % w,
    y = Math.floor(i / w);
  const sides = [rows[y - 1]?.[x], rows[y][x + 1], rows[y + 1]?.[x], rows[y][x - 1]].map(
    (c) => c === '#'
  );
  const count = sides.filter(Boolean).length;
  if (count === 4) return 'cross';
  if (count === 3) return 'tee';
  if (count === 2 && sides[0] !== sides[2]) return 'corner';
  return count ? 'wall' : 'block';
}
export default function SpatialBoard({
  board: b,
  state: s,
  items,
  race,
  en,
  act,
  finish,
  busy,
  preview = false,
}: {
  board: Board;
  state: Position;
  items: PresentedItem[];
  race: boolean;
  en: boolean;
  act: (cmd: Command) => Promise<Turn>;
  finish: () => void;
  busy: boolean;
  preview?: boolean;
}) {
  const t = (ar: string, english: string) => (en ? english : ar);
  const n = (v: number) => v.toLocaleString(en ? 'en' : 'ar');
  const [order, arrange] = useState<string[]>([]);

  const rider = useRef<HTMLDivElement>(null);
  const motion = useRef<Animation | null>(null);
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const cancel = () => motion.current?.cancel();
    preference.addEventListener('change', cancel);
    return () => {
      preference.removeEventListener('change', cancel);
      cancel();
    };
  }, []);
  const [direction, face] = useState<Direction>();
  useEffect(() => {
    if (!direction) return;
    const timer = setTimeout(() => face(undefined), 560);
    return () => clearTimeout(timer);
  }, [direction, s.revision]);
  const [notice, say] = useState('');
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const view = useRef<HTMLDivElement>(null);
  const tiles = b.rows.join(''),
    w = b.rows[0].length;
  const goal = tiles[s.at] === 'E';
  const check = b.checks.find((c) => c.at === s.at && !s.solved.includes(c.id));
  const item = items.find((i) => i.id === check?.id);
  const sound = useGameAudio(item?.id, en);
  const locked = (cell: number) => b.gates.some((g) => g.at === cell && !s.solved.includes(g.id));
  const remaining =
    b.checks.filter((c) => c.required && !s.solved.includes(c.id)).length +
    b.objects.filter((c) => c.required && !s.collected.includes(c.at)).length;
  const disabled = busy || sending || goal;
  const blocked = (cell: number) =>
    !tiles[cell] ||
    tiles[cell] === '#' ||
    locked(cell) ||
    (tiles[cell] === 'E' && remaining > 0) ||
    (race && b.checks.some((c) => c.required && cell % w > c.at % w && !s.solved.includes(c.id)));
  const coords = (i: number) => n(1 + Math.floor(i / w)) + ' · ' + n(1 + (i % w));
  const target = (p: number, d: Direction) => p + { up: -w, left: -1, down: w, right: 1 }[d];
  const legal = (i: number, j: number) => Math.abs((i % w) - (j % w)) <= 1 && !blocked(j);
  const moveHint = t(
    'طريق مغلق. ابحث عن المحطة أو أكمل الأهداف.',
    'Blocked. Find the checkpoint or finish the objectives.'
  );
  useEffect(() => {
    const el = view.current;
    if (el) {
      el.scrollLeft = (((s.at % w) + 0.5) * el.scrollWidth) / w - el.clientWidth / 2;
      el.scrollTop =
        ((Math.floor(s.at / w) + 0.5) * el.scrollHeight) / b.rows.length - el.clientHeight / 2;
    }
  }, [s.at, w, b.rows.length]);
  async function send(cmd: Command) {
    if (disabled || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    try {
      const result = await act(cmd);
      if (cmd.kind === 'move') {
        face(cmd.steps.at(-1));
        // Animate only an acknowledged route. The rider's resting position always comes from state.
        motion.current?.cancel();
        const route = [s.at];
        for (const step of cmd.steps) route.push(target(route[route.length - 1], step));
        if (
          route.at(-1) === result.state.at &&
          rider.current?.animate &&
          !matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
          motion.current = rider.current.animate(
            route.map((at) => ({ transform: position(at, w) })),
            { duration: Math.min(650, cmd.steps.length * 210), easing: 'linear' }
          );
        }
      }
      arrange([]);
      say(
        result.correct === false
          ? t('حاول مرة أخرى', 'Try again')
          : result.correct
            ? t('أحسنت! فُتح الطريق', 'Well done! Path open')
            : result.state.collected.length > s.collected.length
              ? t('جمعت عنصرًا', 'Object collected')
              : ''
      );
    } catch {
      say(t('تعذّر التحديث. استعد التقدم.', 'Update failed. Restore progress.'));
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }
  function step(d: Direction) {
    if (!legal(s.at, target(s.at, d))) say(moveHint);
    else void send({ kind: 'move', steps: [d], revision: s.revision });
  }
  function travel(to: number) {
    if (to === s.at || disabled) return;
    // Taps propose a short path. Every edge is validated again on the server.
    const queue = [{ at: s.at, steps: [] as Direction[] }],
      seen = new Set([s.at]);
    for (const path of queue) {
      if (path.steps.length >= 24) continue;
      for (const d of directions) {
        const at = target(path.at, d);
        if (seen.has(at) || !legal(path.at, at)) continue;
        const steps = [...path.steps, d];
        if (at === to) {
          void send({ kind: 'move', steps, revision: s.revision });
          return;
        }
        seen.add(at);
        if (tiles[at] !== 'E') queue.push({ at, steps });
      }
    }
    say(blocked(to) ? moveHint : t('اختر مسارًا أقرب', 'Choose a nearer path'));
  }
  function key(e: React.KeyboardEvent) {
    const dir = directions.find((d) => e.key.toLowerCase() === 'arrow' + d);
    if (dir && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault();
      if (!e.repeat) step(dir);
    }
  }
  const cellName = (i: number) => {
    const c = b.checks.find((x) => x.at === i);
    const obj = b.objects.find((o) => o.at === i && !s.collected.includes(i));
    return [
      coords(i),
      i === s.at ? t('موقعي', 'My position') : '',
      locked(i)
        ? t('بوابة مقفلة', 'Locked gate')
        : tiles[i] === 'E'
          ? t('الوصول', 'Finish')
          : c
            ? s.solved.includes(c.id)
              ? t('مكتمل', 'Solved')
              : t('محطة', 'Checkpoint') + ' ' + n(b.checks.indexOf(c) + 1)
            : obj?.label || t('مسار', 'Path'),
    ].join(' ');
  };
  return (
    <section
      onKeyDown={key}
      className={'spatial ' + b.theme + (race ? ' race' : ' maze')}
      data-testid="spatial"
      dir={en ? 'ltr' : 'rtl'}
    >
      <div className="journey-sky">
        <Image
          src={
            b.background ||
            art(
              (race ? 'places-arena' : b.theme === 'sand' ? 'regions-desert' : 'places-garden') +
                '-small'
            )
          }
          alt=""
          fill
          unoptimized
          className="object-cover"
        />
        <div className="journey-title">
          <strong>
            {race ? t('سباق الكلمات', 'Word Racing') : t('متاهة اللغة', 'Language Maze')}
          </strong>
          <span>
            {t('أهداف متبقية', 'Objectives left')} {n(remaining)}
          </span>
        </div>
        {race && (
          <progress
            dir="ltr"
            aria-label={t('المسافة', 'Track progress')}
            value={s.at % w}
            max={w - 1}
          />
        )}
      </div>
      <div
        className="terrain"
        ref={view}
        dir="ltr"
        tabIndex={0}
        role="group"
        aria-label={t('استخدم الأسهم أو المس المسار', 'Use arrow keys or tap a path')}
      >
        <div
          className="land"
          style={{
            gridTemplateColumns: 'repeat(' + w + ',1fr)',
            minWidth: w * 36,
            maxWidth: w * (race ? 138 : 86),
          }}
        >
          {tiles.split('').map((tile, i) => {
            const gate = b.gates.find((g) => g.at === i);
            const obj = b.objects.find((o) => o.at === i && !s.collected.includes(i));
            const checkpoint = b.checks.find((c) => c.at === i);
            const isSolved = checkpoint && s.solved.includes(checkpoint.id);
            return tile === '#' ? (
              <span
                key={i}
                className="rock"
                style={{
                  backgroundImage:
                    'url(' + art(race ? 'travel-barrier' : 'garden-' + terrain(b.rows, i)) + ')',
                }}
                aria-hidden="true"
              />
            ) : (
              <button
                type="button"
                key={i}
                data-cell={i}
                data-gate={gate ? (locked(i) ? 'locked' : 'open') : undefined}
                style={{
                  backgroundImage:
                    'url(' +
                    art(
                      gate
                        ? locked(i)
                          ? 'garden-closed'
                          : 'garden-open'
                        : race
                          ? tile === 'E'
                            ? 'travel-finish'
                            : tile === 'S'
                              ? 'travel-start'
                              : 'travel-road'
                          : tile === 'E'
                            ? 'garden-exit'
                            : tile === 'S'
                              ? 'garden-entry'
                              : checkpoint
                                ? 'garden-pad'
                                : 'garden-floor'
                    ) +
                    ')',
                }}
                disabled={disabled}
                className={'trail ' + (tile === 'E' ? 'end' : '')}
                aria-label={cellName(i)}
                onClick={() => travel(i)}
              >
                {gate && locked(i) ? (
                  <span className="gate">
                    <Image alt="" unoptimized width={22} height={22} src={art('interface-lock')} />
                    {n(1 + b.checks.findIndex((c) => c.id === gate.id))}
                  </span>
                ) : checkpoint ? (
                  <span className={'beacon ' + (isSolved ? 'done' : '')}>
                    {isSolved ? (
                      <Image unoptimized alt="" width={26} height={26} src={art('objects-key')} />
                    ) : (
                      n(1 + b.checks.indexOf(checkpoint))
                    )}
                  </span>
                ) : obj ? (
                  <b className="gem" lang="ar">
                    {obj.label}
                  </b>
                ) : tile === 'E' ? (
                  <span className="material-symbols-outlined flag">flag</span>
                ) : null}
              </button>
            );
          })}
          <div
            ref={rider}
            className="rider"
            style={{
              width: 100 / w + '%',
              height: 100 / b.rows.length + '%',
              transform: position(s.at, w),
            }}
          >
            {b.player ? (
              <Image src={b.player} alt="" unoptimized width={86} height={86} />
            ) : race ? (
              <Image
                unoptimized
                src={art(direction ? 'travel-breeze' : 'travel-cart')}
                alt=""
                width={86}
                height={86}
              />
            ) : (
              <Actor
                key={s.revision}
                action={
                  direction === 'up' || direction === 'down'
                    ? direction
                    : direction
                      ? 'walk'
                      : 'idle'
                }
                reverse={direction === 'left'}
              />
            )}
          </div>
        </div>
      </div>
      <div className="journey-panel">
        <div className="pad" dir="ltr">
          {directions.map((d, i) => (
            <button
              key={d}
              type="button"
              disabled={disabled}
              aria-label={t(
                ['أعلى', 'يسار', 'أسفل', 'يمين'][i],
                ['Up', 'Left', 'Down', 'Right'][i]
              )}
              onClick={() => step(d)}
            >
              {arrows[d]}
            </button>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <p role="status">
            {goal
              ? t('وصلت إلى الهدف!', 'You reached the finish!')
              : notice ||
                t(
                  'المس الطريق أو استخدم الأسهم. أجب عند المحطات المرقمة.',
                  'Tap a path or use the arrows. Answer at numbered stops.'
                )}
          </p>
          <small aria-live="polite">
            {t('الموقع', 'Position')} <bdi>{coords(s.at)}</bdi> ·{' '}
            {b.checks.map((c, i) => (
              <span key={c.id}>
                {n(i + 1)}{' '}
                {s.solved.includes(c.id)
                  ? '✓'
                  : c.required
                    ? t('مطلوبة', 'Required')
                    : t('اختيارية', 'Optional')}{' '}
              </span>
            ))}
          </small>
          <p>
            {b.objects.map((o) => (
              <b key={o.at}>
                {o.label}{' '}
                {s.collected.includes(o.at)
                  ? '✓'
                  : o.required
                    ? t('مطلوب', 'Required')
                    : t('اختياري', 'Optional')}{' '}
              </b>
            ))}
          </p>
          {goal && !preview && (
            <button type="button" className="go" disabled={busy} onClick={finish}>
              {t('إنهاء اللعبة', 'Finish game')}
            </button>
          )}
        </div>
      </div>
      {item && check && (
        <div className="checkpoint" data-testid="checkpoint">
          <h2 dir="auto">{item.prompt}</h2>
          {item.imageUrl && (
            <Image unoptimized src={item.imageUrl} alt="" width={112} height={90} />
          )}
          {(item.promptAudioUrl || item.audioUrl) && (
            <>
              <button
                type="button"
                onClick={() => sound.play(item.promptAudioUrl || item.audioUrl)}
              >
                {t('استمع', 'Listen')}
              </button>
              <span role="status">{sound.label}</span>
            </>
          )}
          <div className="choices" dir="rtl">
            {item.options?.map((o) => (
              <button
                type="button"
                key={o.token}
                disabled={disabled}
                onClick={() =>
                  send({ kind: 'solve', itemId: item.id, response: o.token, revision: s.revision })
                }
              >
                {o.imageUrl && <Image unoptimized src={o.imageUrl} width={72} height={64} alt="" />}
                {o.label}
              </button>
            ))}
            {item.tokens && (
              <>
                <div className="w-full">
                  <bdi>
                    {order.map((v) => item.tokens?.find((i) => i.token === v)?.text).join(' ')}
                  </bdi>
                </div>
                {item.tokens.map((v) => (
                  <button
                    type="button"
                    key={v.token}
                    disabled={disabled || order.includes(v.token)}
                    onClick={() => arrange([...order, v.token])}
                  >
                    {v.text}
                  </button>
                ))}
                <button type="button" disabled={disabled} onClick={() => arrange([])}>
                  {t('إعادة الترتيب', 'Reset order')}
                </button>
                <button
                  className="go"
                  type="button"
                  disabled={disabled || order.length !== item.tokens.length}
                  onClick={() =>
                    send({ kind: 'solve', itemId: item.id, response: order, revision: s.revision })
                  }
                >
                  {t('تحقق', 'Check')}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
