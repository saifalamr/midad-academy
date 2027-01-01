'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { useAuth } from '../AuthProvider';
import { useLanguage } from '../shared/LanguageProvider';
import './pet-sprite.css';
export type Accessory = {
  slot: 'collar' | 'badge';
  id: string;
  name: string;
  imageUrl: string | null;
  compatible: boolean;
  selected: boolean;
  equipped: boolean;
};
type Companion = {
  userId: string;
  name: string;
  imageUrl: string;
  layers: string[];
  accessory: string | null;
};
const cub = '/game-art/pets/fox-0.webp';
const adult = '/game-art/pets/fox-5.webp';
const sequences = {
  idle: [0, 1, 0, 2, 0],
  PLAY: [0, 2, 5, 6, 7, 8, 5, 6, 7, 8, 3, 4, 3, 0],
  rest: [0, 1, 9, 10],
  PET: [0, 1, 0, 3, 0],
  win: [0, 3, 4, 3, 4, 0],
};
export function PetSprite({
  src,
  accessory,
  layers,
  size = 80,
  reaction = '',
  animated = false,
}: {
  src: string;
  layers?: (string | null)[];
  accessory?: string | null;
  size?: number;
  reaction?: string;
  animated?: boolean;
}) {
  const { english } = useLanguage();
  const [frame, show] = useState(0);
  const [failed, fail] = useState('');
  const clip =
    reaction === 'rest'
      ? 'rest'
      : reaction === 'PLAY' || reaction === 'PET' || reaction === 'win'
        ? reaction
        : 'idle';
  useEffect(() => {
    if ((src !== cub && src !== adult) || !animated) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let timer: number;
    const begin = () => {
      clearTimeout(timer);
      if(document.hidden)return;
      let i = 0;
      const tick = () => {
        const poses = sequences[clip];
        show(poses[i]);
        if (media.matches) {
          show(clip === 'rest' ? 10 : 0);
          return;
        }
        if (i === poses.length - 1) {
          if (clip === 'idle') timer = window.setTimeout(begin, 2600);
          return;
        }
        const delay = clip === 'idle' ? [1700, 155, 900, 650][i] : 165;
        i++;
        timer = window.setTimeout(tick, delay);
      };
      tick();
    };
    begin();
    document.addEventListener('visibilitychange',begin);
    media.addEventListener('change', begin);
    return () => {
      document.removeEventListener('visibilitychange',begin);
      clearTimeout(timer);
      media.removeEventListener('change', begin);
    };
  }, [src, animated, clip]);
  const pose = src === cub || src === adult ? frame : 0;
  const moving = pose >= 5 && pose <= 8;
  const resting = pose >= 9;
  const image =
    pose >= 5
      ? '/game-art/pets/' + (src === adult ? 'star' : 'cub') + '-' + pose + '.webp'
      : src === adult
        ? adult.replace('5.webp', String(5 + pose) + '.webp')
        : src === cub
          ? cub.replace('0.webp', pose + '.webp')
          : src;
  const sorted = [...new Set(layers ?? [accessory])]
    .filter((a): a is string => !!a)
    .sort((a, b) => Number(/teal|gold/.test(b)) - Number(/teal|gold/.test(a)));
  if (!src || failed === src)
    return <span className="text-xs">{english ? 'Art unavailable' : 'الرسم غير متوفر'}</span>;
  return (
    <span
      className="pet-sprite"
      data-reaction={reaction}
      data-frame={pose}
      dir="ltr"
      style={{ width: size }}
    >
      <Image
        unoptimized
        src={image}
        alt=""
        width={size}
        height={size}
        style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: 12 }}
        onError={() => fail(src)}
      />
      {sorted.map((accessory) => {
        const scarf = accessory?.includes('wardrobe-teal') || accessory?.includes('wardrobe-gold');
        const legacy = src === '/stitch/pet_fox_companion.png';
        const compatible =
          src === cub ||
          (src === adult && !accessory?.includes('wardrobe-teal')) ||
          (legacy && accessory?.endsWith('travel-badge.webp'));
        return !compatible || resting ? null : (
          <Image
            key={accessory}
            data-pet-layer={scarf ? 'collar' : 'badge'}
            unoptimized
            src={accessory}
            width={48}
            height={48}
            alt=""
            style={{
              position: 'absolute',
              width: scarf ? '25%' : '12%',
              height: 'auto',
              top: moving
                ? scarf
                  ? '56%'
                  : '62%'
                : (legacy
                    ? 58
                    : src === adult
                      ? 51
                      : pose === 2
                        ? 50
                        : pose === 3 || pose === 4
                          ? 54
                          : 51) +
                  (scarf ? -2 : 4) +
                  '%',
              left: moving
                ? '69%'
                : (legacy
                    ? 55
                    : src === adult
                      ? [43, 43, 40, 44, 43][pose]
                      : [43, 43, 43, 47, 45][pose]) + '%',
              transform: 'translateX(-50%)',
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
export function ActivePet({ reaction = '' }: { reaction?: string }) {
  const { user } = useAuth();
  const [pet, update] = useState<Companion | null>(null);
  const id = user?.role === 'STUDENT' ? user.id : '';
  useEffect(() => {
    if (!id) return;
    let pending: AbortController;
    const load = async () => {
      pending?.abort();
      const task = new AbortController();
      pending = task;
      try {
        const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
        const res = await fetch('/api/pets/companion', {
          cache: 'no-store',
          credentials: 'include',
          signal: task.signal,
          headers: token && token !== 'cookie' ? { Authorization: 'Bearer ' + token } : {},
        });
        const data = res.ok ? (await res.json()).data : null;
        if (!task.signal.aborted) update(data?.userId === id ? data : null);
      } catch {
        if (!task.signal.aborted) update(null);
      }
    };
    void load();
    window.addEventListener('focus', load);
    window.addEventListener('online', load);
    return () => {
      pending.abort();
      window.removeEventListener('focus', load);
      window.removeEventListener('online', load);
    };
  }, [id]);
  if (!pet || pet.userId !== id) return null;
  return (
    <span
      data-active-pet=""
      className="inline-flex items-center gap-2 max-w-full px-2 rounded-xl bg-warm-cream text-primary-navy"
    >
      <PetSprite
        animated
        src={pet.imageUrl}
        size={48}
        layers={pet.layers}
        accessory={pet.accessory}
        reaction={reaction}
      />
      <bdi className="text-sm truncate">{pet.name}</bdi>
    </span>
  );
}
