'use client';
import type { Catalog } from './data';
import { API_URL } from '@/lib/config';
import type { CSSProperties } from 'react';
import Image from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useAuth } from '../AuthProvider';
import './adventure-art.css';
export const art = (id: string) => '/game-art/v1/' + id + '.webp';
import clips from './motion.json';
type Action = keyof typeof clips;
function soundAllowed() {
  try {
    return localStorage.getItem('midad-game-audio-enabled') !== 'false';
  } catch {
    return false;
  }
}
const subscribe = (cb: () => void) => {
  window.addEventListener('midad-settings', cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener('midad-settings', cb);
    window.removeEventListener('storage', cb);
  };
};
export function useSettings() {
  const { user } = useAuth();
  const key = user ? 'midad-art:' + user.id : '';
  const value = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return (key && localStorage.getItem(key)) || '';
      } catch {
        return '';
      }
    },
    () => ''
  );
  const hero = value.startsWith('girl:') ? 'girl' : 'boy';
  const level = Math.max(0, Math.min(100, Number(value.split(':')[1]) || 0));
  function save(name: string, n: number) {
    try {
      if (key) localStorage.setItem(key, name + ':' + n);
      window.dispatchEvent(new Event('midad-settings'));
    } catch {
      /* private storage unavailable */
    }
  }
  return { hero, level, save };
}
// A skin is opt-in by exact public art reference and server-selected ownership.
// Front-facing brooches only. No implicit mapping from display names or pet IDs.
type Equipped = { selected: boolean; kind: string; imageUrl: string | null };
function useBrooch() {
  const { user } = useAuth();
  const id = user?.role === 'STUDENT' ? user.id : null;
  const [owner, setOwner] = useState<string>();
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    async function check() {
      const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
      const response = await fetch(API_URL + '/api/reward-inventory/inventory', {
        credentials: 'include',
        cache: 'no-store',
        signal: controller.signal,
        headers: token && token !== 'cookie' ? { Authorization: 'Bearer ' + token } : {},
      });
      if (!response.ok) return;
      const { data } = await response.json();
      if (!controller.signal.aborted)
        setOwner(
          data.items.some(
            (item: Equipped) =>
              item.selected && item.kind === 'AVATAR' && item.imageUrl === art('travel-badge')
          )
            ? (id ?? undefined)
            : undefined
        );
    }
    void check().catch(() => {});
    return () => controller.abort();
  }, [id]);
  return !!id && owner === id;
}
// Percentages on the 280px canvas. Omit profile/back frames that occlude the pin.
const badges: Record<string, [number, number]> = {
  front: [58, 43],
  'actions-idle': [57, 43],
  'actions-blink': [57, 43],
  'actions-breathe': [57, 43],
  wave: [56, 43],
  win: [56, 44],
  angle: [56, 43],
  think: [55, 43],
};
export function Actor({
  action,
  reverse = false,
  brooch = false,
}: {
  action: Action;
  reverse?: boolean;
  brooch?: boolean;
}) {
  const { hero } = useSettings();
  const [index, set] = useState(0);
  const frames = clips[action].split(' ');
  const count = frames.length;
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let timer: number;
    function begin() {
      clearTimeout(timer);
      let i = 0;
      const tick = () => {
        set(i);
        if (i === count - 1 && !['idle', 'look'].includes(action)) return;
        const delay =
          action === 'idle'
            ? [2200, 700, 1100, 140, 400][i]
            : action === 'look'
              ? [900, 900, 800, 1400, 150, 400][i]
              : ['run', 'walk', 'up', 'down'].includes(action)
                ? 145
                : 320;
        i = (i + 1) % count;
        timer = window.setTimeout(tick, delay);
      };
      if (motion.matches) set(['idle', 'look', 'run', 'walk'].includes(action) ? 0 : count - 1);
      else tick();
    }
    begin();
    motion.addEventListener('change', begin);
    return () => {
      clearTimeout(timer);
      motion.removeEventListener('change', begin);
    };
  }, [count, action]);
  const pose = frames[index] || frames[0];
  const id =
    action === 'up' || action === 'down'
      ? 'steps-' + hero + '-' + pose
      : pose.startsWith('guide-')
        ? pose
        : pose.startsWith('@')
          ? 'turn-' + hero + '-' + pose.slice(1)
          : hero + '-' + pose;
  const sprite = (
    <Image
      className="adventure-actor"
      data-action={action}
      style={{ transform: reverse ? 'scaleX(-1)' : undefined }}
      alt=""
      unoptimized
      width={280}
      height={280}
      src={art(id)}
      onError={(e) => {
        const el = e.currentTarget;
        if (!el.src.endsWith('front.webp'))
          el.src = art(id.startsWith('guide-') ? 'guide-front' : hero + '-front');
      }}
    />
  );
  const anchor = brooch ? badges[pose] : undefined;
  if (!anchor) return sprite;
  return (
    <span style={{ position: 'relative', height: '100%', aspectRatio: 1 }}>
      {sprite}
      <Image
        alt=""
        unoptimized
        src={art('travel-badge')}
        width={32}
        height={32}
        style={{
          position: 'absolute',
          width: '12%',
          height: 'auto',
          left: anchor[0] - 6 + '%',
          top: anchor[1] - 6 + '%',
        }}
      />
    </span>
  );
}
let narration: HTMLAudioElement | undefined;
export function instructional(clip: HTMLAudioElement) {
  narration = clip;
  window.dispatchEvent(new Event('midad-quiet'));
}
const scenes: Record<string, string> = {
  LANGUAGE_MAZE: 'places-garden',
  WORD_RACING: 'places-arena',
  INTERACTIVE_STORY: 'places-library',
  TREASURE_HUNT: 'regions-harbor',
  MEMORY_MATCHING: 'regions-forest',
  SENTENCE_BUILDING: 'places-library',
  VOWEL_MADD: 'regions-desert',
  WORD_MATCHING: 'places-garden',
  LISTENING_SOUND: 'regions-mountain',
};
export const scenery = (engine: string) => scenes[engine] || 'places-court';
const cues: Partial<Record<Action, number>> = {
  correct: 3,
  retry: 1,
  find: 4,
  win: 5,
  walk: 0,
  run: 2,
};
export function Vista({
  en,
  action = 'idle',
  engine = '',
  eventId = 0,
}: {
  en: boolean;
  action?: Action;
  engine?: string;
  eventId?: number;
}) {
  const { hero, level, save } = useSettings();
  const brooch = useBrooch();
  const [turning, turn] = useState(false);
  useEffect(() => {
    if (!turning) return;
    const timer = setTimeout(() => turn(false), 1300);
    return () => clearTimeout(timer);
  }, [turning, hero]);
  const audio = useRef<HTMLAudioElement | null>(null);
  const last = useRef('');
  useEffect(() => {
    const stop = () => audio.current?.pause();
    const token = action + eventId;
    const cue = cues[action];
    if (
      last.current !== token &&
      soundAllowed() &&
      level &&
      cue !== undefined &&
      (!narration || narration.paused || narration.ended)
    ) {
      const clip = new Audio('/game-art/v1/cue' + cue + '.wav');
      audio.current = clip;
      clip.volume = level / 100;
      void clip.play().catch(() => {});
    }
    last.current = token;
    window.addEventListener('midad-quiet', stop);
    return () => {
      stop();
      window.removeEventListener('midad-quiet', stop);
    };
  }, [level, action, eventId]);
  const bird: Action =
    action === 'rest'
      ? 'sleep'
      : action === 'win' || action === 'correct'
        ? 'cheer'
        : action === 'retry' || action === 'think'
          ? 'hint'
          : action === 'hello' || action === 'turn'
            ? 'fly'
            : action === 'walk'
              ? 'hop'
              : action === 'idle'
                ? 'look'
                : 'point';
  const bg = action === 'win' ? 'places-garden' : scenery(engine);
  return (
    <div className="adventure-vista" data-testid="vista">
      <div
        className="adventure-view"
        dir="ltr"
        style={
          {
            '--scene': 'url(' + art(bg) + ')',
            '--compact': 'url(' + art(bg + '-small') + ')',
          } as CSSProperties
        }
      >
        <Actor
          brooch={brooch}
          key={action + eventId + turning}
          action={turning ? 'turn' : action}
        />
        <Actor key={bird + eventId} action={bird} />
      </div>
      <details>
        <summary>{en ? 'Explorer & effects' : 'المغامر والمؤثرات'}</summary>
        <label>
          {en ? 'Explorer' : 'المغامر'}{' '}
          <select
            value={hero}
            onChange={(e) => {
              save(e.target.value, level);
              turn(true);
            }}
          >
            <option value="boy">{en ? 'Boy' : 'ولد'}</option>
            <option value="girl">{en ? 'Girl' : 'بنت'}</option>
          </select>
        </label>
        <label>
          <Image
            alt=""
            unoptimized
            width={28}
            height={28}
            src={art(level ? 'interface-playing' : 'interface-mute')}
          />
          {en ? 'Effects' : 'المؤثرات'}{' '}
          <input
            aria-label={en ? 'Effect volume' : 'مستوى المؤثرات'}
            type="range"
            min="0"
            max="100"
            value={level}
            onChange={(e) => save(hero, +e.target.value)}
          />
          {level ? new Intl.NumberFormat(en ? 'en' : 'ar').format(level) : en ? 'Off' : 'متوقفة'}
        </label>
      </details>
    </div>
  );
}
export function Atlas({ worlds, en }: { worlds: Catalog['worlds']; en: boolean }) {
  const slots = [
    [50, 47],
    [23, 40],
    [77, 65],
    [42, 80],
    [77, 25],
    [21, 73],
    [45, 17],
    [90, 44],
  ];
  const [page, set] = useState(0);
  const [zoom, scale] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = viewport.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [zoom]);

  return (
    <section className="atlas-frame">
      <div ref={viewport} dir="ltr" aria-label={en ? 'Explore' : 'استكشف'} className="city-atlas">
        <div
          dir="ltr"
          style={{
            position: 'relative',
            width: zoom ? '145%' : '100%',
            minWidth: zoom ? 900 : 610,
          }}
        >
          <picture>
            <source media="(max-width: 680px)" srcSet={art('coast-mobile')} />
            <Image
              alt=""
              loading="eager"
              unoptimized
              width={1500}
              height={844}
              style={{ width: '100%', height: 'auto' }}
              src={art('coast-world')}
            />
          </picture>
          <div className="map-guide">
            <Actor action="look" />
          </div>
          {worlds.slice(page * 8, page * 8 + 8).map((w, i) => {
            const label = (en && w.path?.titleEn) || w.path?.title || w.title;
            return (
              <a
                key={w.id}
                href={
                  '/student/games/worlds?' +
                  (w.unlocked ? 'path' : 'world') +
                  '=' +
                  encodeURIComponent(w.id) +
                  '#world-' +
                  encodeURIComponent(w.id)
                }
                style={{ left: slots[i][0] + '%', top: slots[i][1] + '%' }}
                aria-label={(w.unlocked ? '' : en ? 'Locked ' : 'مقفل ') + label}
                title={label}
              >
                <Image
                  unoptimized
                  width={34}
                  height={34}
                  alt=""
                  src={art(w.unlocked ? 'interface-pin' : 'interface-lock')}
                />
                <bdi>{label}</bdi>
              </a>
            );
          })}
        </div>
      </div>
      <button className="path-jump" aria-pressed={zoom} onClick={() => scale(!zoom)}>
        {zoom ? (en ? 'Zoom out' : 'تصغير') : en ? 'Zoom in' : 'تكبير'}
      </button>
      {worlds.length > 8 && (
        <button
          className="path-jump"
          onClick={() => set((page + 1) % Math.ceil(worlds.length / 8))}
        >
          {en ? 'More worlds' : 'عوالم أخرى'}
        </button>
      )}
    </section>
  );
}
