'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {preload} from 'react-dom';
import { useAuth } from '../AuthProvider';
import { useLanguage } from '../shared/LanguageProvider';
import { Actor } from '../game-city/AdventureArt';
import { PetSprite } from './PetSprite';
import { studentFetch } from '../student-stitch/data';
import { API_URL } from '@/lib/config';
import './room.css';

type Slot = 'desk' | 'shelf' | 'card' | 'badge';
type Entry = { id: string; name: string; description?: string; imageUrl: string };
type Display = Record<Slot, string | null> & { revision: string | null };
type Room = {
  userId: string;
  saved: Display;
  choices: Record<Slot, Entry[]>;
  rank: string | null;
  xp: number;
  pet: null | {
    id: string;
    name: string;
    stage: number;
    imageUrl: string;
    layers: string[];
  };
};
const slots: Slot[] = ['desk', 'shelf', 'badge', 'card'];
const poses = ['hello', 'read', 'rest', 'win', 'idle'] as const;
function Piece({ entry }: { entry: Entry }) {
  const [missing, fail] = useState(false);
  if (
    missing ||
    !/^\/(stitch|game-art|badges)\/[\w./-]+$/.test(entry.imageUrl) ||
    entry.imageUrl.includes('..')
  )
    return <span className="sr-only">{entry.name}</span>;
  return (
    <Image
      alt={entry.name}
      unoptimized
      width={170}
      height={170}
      src={entry.imageUrl}
      onError={() => fail(true)}
    />
  );
}
export default function PrivateRoom() {
  preload("/game-art/room/residence-720.webp",{as:"image",media:"(max-width:720px)"});
  preload("/game-art/room/residence-1440.webp",{as:"image",media:"(width > 720px)"});
  const { user } = useAuth();
  return <Residence key={user?.id} account={user?.role === 'STUDENT' ? user.id : ''} />;
}
function Residence({ account }: { account: string }) {
  const { english: en } = useLanguage();
  const t = (ar: string, eng: string) => (en ? eng : ar);
  const fmt = (x: number) => x.toLocaleString(en ? 'en' : 'ar');
  const [room, set] = useState<Room>();
  const [draft, preview] = useState<Display>();
  const [busy, saving] = useState(false);
  const [problem, notice] = useState('');
  const [pose, act] = useState<(typeof poses)[number]>('idle');
  const [petReaction, react] = useState(0);
  const pending = useRef<AbortController | null>(null);
  const load = useCallback(
    async (change?: Display) => {
      if (!account) return;
      pending.current?.abort();
      const ctrl = new AbortController();
      pending.current = ctrl;
      saving(true);
      notice('');
      try {
        const res = await studentFetch('/room', {
          credentials: 'include',
          cache: 'no-store',
          signal: ctrl.signal,
          method: change ? 'PATCH' : 'GET',
          body: change ? JSON.stringify({ ...change, account }) : undefined,
        });
        if (!res.ok) throw Error(String(res.status));
        const { data }: { data: Room } = await res.json();
        if (data.userId !== account) throw Error('403');
        if (!ctrl.signal.aborted) {
          set(data);
          preview(data.saved);
          notice(change ? 'saved' : '');
        }
      } catch (e) {
        if (!ctrl.signal.aborted) {
          set(undefined);
          preview(undefined);
          notice((e as Error).message);
        }
      } finally {
        if (!ctrl.signal.aborted) saving(false);
      }
    },
    [account]
  );
  useEffect(() => {
    void load();
    const reload = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const hide = () => {
      pending.current?.abort();
      set(undefined);
      preview(undefined);
    };
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) reload();
    };
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', restore);
    document.addEventListener('visibilitychange', reload);
    return () => {
      pending.current?.abort();
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', restore);
      document.removeEventListener('visibilitychange', reload);
    };
  }, [load]);
  const labels = {
    desk: t('زينة المكتب', 'Desk ornament'),
    shelf: t('زينة الرف', 'Shelf ornament'),
    card: t('بطاقة العرض', 'Featured card'),
    badge: t('شارة الإنجاز', 'Earned badge'),
  };
  const routes = [
    ['avatar', t('خزانتي', 'Wardrobe')],
    ['pets', t('رفقائي', 'Pets')],
    ['achievements', t('إنجازاتي', 'Achievements')],
    ['cards', t('بطاقاتي', 'Cards')],
    ['inventory', t('مقتنياتي', 'Inventory')],
    ['ranks', t('الرتب', 'Ranks')],
  ];
  const selected = (s: Slot) => room?.choices[s].find((x) => x.id === draft?.[s]);
  const pet = room?.pet;
  const dirty = slots.some((s) => draft?.[s] !== room?.saved[s]);
  async function play() {
    if (!pet || busy) return;
    const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
    try {
      const res = await fetch(API_URL + '/api/pets/' + pet.id + '/interactions', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token && token !== 'cookie' ? { Authorization: 'Bearer ' + token } : {}),
        },
        body: JSON.stringify({ kind: 'PLAY' }),
      });
      if (!res.ok) throw Error();
      react((n) => n + 1);
      notice('');
    } catch {
      notice('play');
    }
  }
  return (
    <main
      dir={en ? 'ltr' : 'rtl'}
      className="residence min-h-screen bg-warm-cream text-primary-navy dark:bg-dark-surface dark:text-dark-on-surface"
    >
      <div className="mx-auto max-w-[1260px]">
        <header className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <Link prefetch={false} href="/student/games" className="font-bold">
            {t('مدينة الألعاب', 'Game City')}
          </Link>
        </header>
        <div className="flex flex-wrap gap-3 justify-between items-center mb-5">
          <h1 className="text-3xl font-bold">{t('غرفتي', 'My room')}</h1>
          {room && (
            <Link prefetch={false} href="/student/ranks" className="room-stat">
              {room.rank && <bdi>{room.rank} · </bdi>}
              {fmt(room.xp)} {t('نقطة خبرة', 'Lifetime XP')}
            </Link>
          )}
        </div>
        {!room || !draft ? (
          <section role="status">
            {problem ? (
              <>
                <p>
                  {problem === '409'
                    ? t(
                        'تغيّرت الغرفة على جهاز آخر. حمّل أحدث ترتيب.',
                        'Room changed elsewhere. Reload the latest layout.'
                      )
                    : t(
                        'تعذّر فتح الغرفة. تحقق من جلستك.',
                        'Room unavailable. Check your session.'
                      )}
                </p>
                <button onClick={() => load()}>{t('إعادة التحميل', 'Reload')}</button>
              </>
            ) : (
              t('جارٍ فتح الغرفة…', 'Opening room…')
            )}
          </section>
        ) : (
          <div className="room-grid">
            <div className="min-w-0">
              <section
                className="room-scene"
                dir="ltr"
                aria-label={t('غرفة المغامر', 'Explorer residence')}
                data-testid="residence"
              >
                <picture>
                  <source media="(max-width:720px)" srcSet="/game-art/room/residence-720.webp" />
                  <Image
                    unoptimized
                    loading="eager"
                    fetchPriority="high"
                    src="/game-art/room/residence-1440.webp"
                    alt=""
                    width={1440}
                    height={960}
                  />
                </picture>
                <Link
                  prefetch={false}
                  className="room-door"
                  href="/student/avatar"
                  aria-label={routes[0][1]}
                />
                <button
                  className="room-hero"
                  onClick={() => act(pose === 'hello' ? 'idle' : 'hello')}
                  aria-label={t('تحية المغامر', 'Greet explorer')}
                >
                  <Actor action={pose} key={pose} />
                </button>
                {pet && (
                  <Link
                    prefetch={false}
                    className="room-pet"
                    href="/student/pets/current"
                    aria-label={pet.name}
                  >
                    <PetSprite
                      key={petReaction}
                      size={180}
                      animated
                      reaction={pose === 'rest' ? 'rest' : petReaction ? 'PLAY' : ''}
                      src={pet.imageUrl}
                      layers={pet.layers}
                    />
                  </Link>
                )}
                {slots.map((s) => {
                  const entry = selected(s);
                  return entry ? (
                    <div key={s + entry.id} className={'room-piece room-' + s} data-piece={s}>
                      <Piece entry={entry} />
                    </div>
                  ) : null;
                })}
              </section>
              <div className="room-actions">
                {poses.map((p, i) => (
                  <button key={p} aria-pressed={pose === p} onClick={() => act(p)}>
                    {
                      (en
                        ? ['Wave', 'Read', 'Rest', 'Celebrate', 'Idle']
                        : ['تحية', 'قراءة', 'راحة', 'احتفال', 'وقوف'])[i]
                    }
                  </button>
                ))}
              </div>
              <div className="room-actions">
                {pet ? (
                  <>
                    <Link prefetch={false} href="/student/pets/current">
                      <bdi>{pet.name}</bdi> · {t('المرحلة', 'Stage')} {fmt(pet.stage)}
                    </Link>
                    <button onClick={play}>{t('العب مع رفيقك', 'Play with pet')}</button>
                    <Link prefetch={false} href="/student/pets/evolution">
                      {t('التطور', 'Evolution')}
                    </Link>
                  </>
                ) : (
                  <Link prefetch={false} href="/student/pets">
                    {t('لا يوجد رفيق نشط · عرض الرفقاء', 'No active pet · View pets')}
                  </Link>
                )}
              </div>
              <nav className="room-actions" aria-label={t('استكشاف', 'Explore')}>
                {routes.map(([path, label]) => (
                  <Link prefetch={false} key={path} href={'/student/' + path}>
                    {label}
                  </Link>
                ))}
              </nav>
            </div>
            <section className="room-panel bg-white dark:bg-dark-surface-container">
              <h2 className="text-xl font-bold">{t('رتّب غرفتك', 'Arrange your room')}</h2>
              <p>{t('تظهر اختياراتك لك وحدك.', 'Only you can see your display.')}</p>
              <p className="font-bold">
                {fmt(room.choices.badge.length)} {t('شارة مكتسبة', 'earned badges')} ·{' '}
                {fmt(room.choices.card.length)} {t('بطاقة مملوكة', 'owned cards')}
              </p>
              {slots.map((s) => (
                <div key={s}>
                  <label>
                    {labels[s]}
                    <select
                      data-testid={'choose-' + s}
                      disabled={busy || !room.choices[s].length}
                      value={draft[s] ?? ''}
                      onChange={(e) => {
                        notice('');
                        preview({ ...draft, [s]: e.target.value || null });
                      }}
                    >
                      <option value="">
                        {room.choices[s].length
                          ? t('بدون', 'None')
                          : t('لا توجد عناصر متوافقة', 'No compatible items')}
                      </option>
                      {room.choices[s].map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {selected(s)?.description && (
                    <Link
                      prefetch={false}
                      className="underline"
                      href={
                        s === 'badge' ? '/student/achievements' : '/student/cards/' + draft.card
                      }
                    >
                      <bdi>{selected(s)?.description}</bdi>
                    </Link>
                  )}
                </div>
              ))}
              <button className="room-save" disabled={!dirty || busy} onClick={() => load(draft)}>
                {t('حفظ الترتيب', 'Save layout')}
              </button>
              <button
                disabled={busy}
                onClick={() => {
                  notice('');
                  preview({ ...draft, desk: null, shelf: null, card: null, badge: null });
                }}
              >
                {t('استعادة الترتيب الأصلي', 'Restore default')}
              </button>
              <p role="status">
                {dirty
                  ? t('معاينة غير محفوظة', 'Unsaved preview')
                  : problem === 'saved'
                    ? t('تم الحفظ', 'Saved')
                    : problem === 'play'
                      ? t('تعذّر اللعب', 'Could not play')
                      : ''}
              </p>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
