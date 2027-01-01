'use client';
import { ActivePet } from '../rewards/PetSprite';
import type { Catalog } from './data';
import { useAppearance } from './useAppearance';
import Link from 'next/link';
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
  const { hero, sync, busy, error } = useAppearance();
  const level = Math.max(0, Math.min(100, Number(value.split(':')[1]) || 0));
  function save(name: string, n: number) {
    if (name !== hero) void sync({ action: 'choose', hero: name === 'girl' ? 'girl' : 'boy' });
    try {
      if (key) localStorage.setItem(key, name + ':' + n);
      window.dispatchEvent(new Event('midad-settings'));
    } catch {
      /* private storage unavailable */
    }
  }
  return { hero, level, save, busy, error };
}
// Coordinates are percentages of the unmirrored, square sprite. Neck and clasp
// move with the torso. A rear-facing pin is occluded by the character.
const necks: Record<string, [number, number]> = {
  front: [50, 36],
  angle: [53, 36],
  right: [55, 36],
  back: [50, 36],
  wave: [49, 38],
  win: [49, 40],
  jump: [52, 34],
  sit: [53, 50],
  think: [53, 35],
  stride1: [57, 33],
  stride2: [54, 33],
  stride3: [56, 33],
  stride4: [55, 34],
  'actions-run1': [59, 32],
  'actions-run2': [59, 36],
  'actions-run3': [56, 32],
  'actions-run4': [59, 34],
  'actions-read1': [50, 35],
  'actions-read2': [50, 35],
  'actions-read3': [50, 35],
  'actions-read4': [50, 35],
  'actions-reach1': [56, 36],
  'actions-reach2': [58, 38],
  'actions-reach3': [56, 37],
  'actions-reach4': [55, 36],
};
// Percent of the stable square sprite, relative to the pose's neck.
const stack = [
  'pack',
  'trousers',
  'shoes',
  'shirt',
  'outfit',
  'jacket',
  'accent',
  'hair',
  'hat',
  'scarf',
  'pin',
];
function attachment(slot: string, side: boolean, rear: boolean, pose: string): number[] {
  const seated = pose === 'sit';
  const profile = side || pose === 'angle';
  const anchors: Record<string, number[]> = {
    hair: [profile ? -3 : 0, -32, profile ? 26 : 27, 17],
    hat: [profile ? -2 : 0, -35, 32, 18],
    shirt: [0, 1, profile ? 17 : 23, 21],
    jacket: [0, 1, profile ? 18 : 24, 23],
    outfit: [0, 1, profile ? 17 : 22, seated ? 18 : 30],
    trousers: [0, 19, profile ? 17 : 24, 22],
    shoes: [0, 42, 25, 16],
    pack: [side ? -14 : rear ? 0 : -10, 1, side ? 14 : 21, 23],
    accent: [side ? -7 : 10, 5, 13, 23],
    scarf: [0, -2, side ? 17 : 23, 19],
    pin: [side ? 4 : 6, 5, 10, 10],
  };
  return anchors[slot];
}
export function Actor({ action, reverse = false }: { action: Action; reverse?: boolean }) {
  const { hero, items } = useAppearance();
  const [index, set] = useState(0);
  const [ready, loaded] = useState(false);
  const frames = clips[action].split(' ');
  const count = frames.length;
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let timer: number;
    function begin() {
      clearTimeout(timer);
      if(document.hidden)return;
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
                ? action === 'run'
                  ? 105
                  : 145
                : 320;
        i = (i + 1) % count;
        timer = window.setTimeout(tick, delay);
      };
      if (motion.matches) set(['idle', 'look', 'run', 'walk'].includes(action) ? 0 : count - 1);
      else tick();
    }
    begin();
    document.addEventListener('visibilitychange',begin);
    motion.addEventListener('change', begin);
    return () => {
      document.removeEventListener('visibilitychange',begin);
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
      onLoad={() => loaded(true)}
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
  if (id.startsWith('guide-')) return sprite;
  const rear = action === 'up' || pose === 'back';
  const side = action === 'walk' || action === 'run' || pose === 'right';
  const layers = items
    .filter(
      (i) =>
        i.equipped &&
        stack.includes(i.slot) &&
        !(rear && ['pin', 'accent'].includes(i.slot)) &&
        !(pose === 'sit' && ['trousers', 'shoes'].includes(i.slot))
    )
    .sort((a, b) => stack.indexOf(a.slot) - stack.indexOf(b.slot));
  const alternate = pose === 'up3' || pose === 'down3';
  if (!layers.length && action !== 'up' && action !== 'down') return sprite;
  const [x, y] = necks[pose] ?? [50, 36];
  return (
    <span className="explorer-stack" style={{ isolation: 'isolate' }} data-pose={pose}>
      <span style={{ clipPath: alternate ? 'inset(0 0 30% 0)' : undefined }}>{sprite}</span>
      {alternate && (
        <span
          aria-hidden="true"
          style={{
            clipPath: 'inset(69% 0 0)',
            transform: 'scaleX(-1)',
            background: 'center/contain no-repeat url(' + art(id) + ')',
          }}
        />
      )}
      {layers.map((layer) => {
        const scarf = layer.slot === 'scarf';
        const [dx, dy, w, h] = attachment(layer.slot, side, rear, pose);
        const cx = x + dx;
        const legs = ['trousers', 'shoes'].includes(layer.slot);
        const behind = layer.slot === 'pack' && !rear;
        const top = legs ? (layer.slot === 'shoes' ? 79 : 55) : Math.max(0, y + dy);
        if (
          legs &&
          (side || rear || action === 'down' || pose.includes('reach') || pose === 'jump')
        ) {
          // Preserve the actual leg silhouette, occlusion and stride. Sample the
          // chosen fabric through each frame instead of sliding a static pair.
          const flip = reverse !== alternate;
          return (
            <span
              key={layer.id}
              aria-hidden
              data-slot={layer.slot}
              style={{
                position: 'absolute',
                inset: 0,
                visibility: ready ? 'visible' : 'hidden',
                mask: 'center/contain no-repeat url(' + art(id) + ')',
                transform: flip ? 'scaleX(-1)' : undefined,
                background:
                  'center ' +
                  (layer.slot === 'shoes' ? 'bottom' : '70%') +
                  ' / 100% 45% no-repeat url(' +
                  layer.imageUrl +
                  ')',
                clipPath: layer.slot === 'shoes' ? 'inset(78% 0 0)' : 'inset(54% 0 22%)',
                mixBlendMode: 'color',
              }}
            />
          );
        }
        return (
          <Image
            key={layer.id}
            data-slot={layer.slot}
            alt=""
            unoptimized
            src={side && layer.slot === 'pack' ? art('wardrobe-pack-side') : layer.imageUrl}
            width={48}
            height={48}
            style={{
              position: 'absolute',
              visibility: ready ? 'visible' : 'hidden',
              width: w + '%',
              height: h + '%',
              objectFit: 'fill',
              zIndex: behind ? -1 : undefined,
              left: (reverse ? 100 - cx : cx) - w / 2 + '%',
              top: top + '%',
              filter: 'none',
              transform: reverse ? 'scaleX(-1)' : undefined,
              clipPath: scarf && rear ? 'inset(0 0 58% 0 round 30%)' : undefined,
            }}
            onError={(e) => {
              e.currentTarget.hidden = true;
            }}
          />
        );
      })}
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
  const { hero, level, save, busy, error } = useSettings();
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
    action === 'read'
      ? 'observe'
      : action === 'rest'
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
        <Actor key={action + eventId + turning} action={turning ? 'turn' : action} />
        <Actor key={bird + eventId} action={bird} />
      </div>
      <ActivePet
        reaction={
          action === 'find' ? 'PLAY' : action === 'correct' || action === 'win' ? 'win' : ''
        }
      />
      <details>
        <summary>{en ? 'Explorer & effects' : 'المغامر والمؤثرات'}</summary>
        <label>
          {en ? 'Explorer' : 'المغامر'}{' '}
          <select
            disabled={busy}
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
        <Link href="/student/avatar" className="inline-block p-3 underline">
          {en ? 'Wardrobe' : 'خزانة المغامر'}
        </Link>
        {error && <span role="alert">{en ? 'Appearance unavailable' : 'تعذّر تحميل المظهر'}</span>}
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
      <ActivePet />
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
            <Actor action="idle" />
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
