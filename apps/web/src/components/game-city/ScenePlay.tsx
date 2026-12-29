'use client';
import { useState, useRef } from 'react';
import Image from 'next/image';
import type { PresentedItem } from './data';
import type { Position, Turn, Command } from './SpatialBoard';
import { useGameAudio } from './useGameAudio';
import './scene.css';
type Label = { label: string; en: string };
export type Spot = Label & {
  id: string;
  x: number;
  y: number;
  size: number;
  required: boolean;
  art?: string;
  hidden?: boolean;
  clue: string;
  after?: string;
  item?: string;
};
export type Scene = Label & {
  id: string;
  chapter: string;
  chapterEn: string;
  passage: string;
  speaker?: string;
  portrait?: string;
  audio?: string;
  background?: string;
  review: boolean;
  ending: boolean;
  objects: Spot[];
  routes: (Label & { to: string; chapter?: string; chapterEn?: string })[];
};
export type Page = Scene & {
  open: boolean;
  journal: Pick<Spot, 'id' | 'label' | 'en' | 'clue'>[];

  history: Pick<Scene, 'id' | 'label' | 'en' | 'passage'>[];
};
export type Book = { entry: string; scenes: Scene[] };
export default function ScenePlay({
  scene: p,
  state: s,
  hunt,
  en,
  items,
  busy,
  act,
  finish,
}: {
  scene: Page;
  state: Position;
  hunt: boolean;
  en: boolean;
  items: PresentedItem[];
  busy: boolean;
  act: (cmd: Command) => Promise<Turn>;
  finish?: () => void;
}) {
  const t = (a: string, b: string) => (en ? b : a);
  const title = (v: Label) => (en ? v.en : v.label);
  const found = (o: Spot) => s.found?.includes(o.id);
  const done = (o: Spot) => found(o) && (!o.item || s.solved.includes(o.item));
  const locked = (o: Spot) => p.objects.some((v) => v.id === o.after && !done(v));
  const [reveal, toggle] = useState(false);
  const [notice, say] = useState('');
  const [selected, select] = useState('');
  const [order, setOrder] = useState<string[]>([]);
  const sending = useRef(false);
  const active =
    p.objects.find((o) => o.id === selected && found(o)) ??
    p.objects.find((o) => found(o) && !done(o));
  const item = items.find((i) => i.id === active?.item && !s.solved.includes(i.id));
  const audio = useGameAudio(p.id + '/' + active?.id, en);
  async function send(cmd: Command) {
    if (busy || sending.current) return;
    sending.current = true;
    try {
      const result = await act(cmd);
      setOrder([]);
      say(
        result.correct === false
          ? t('حاول مرة أخرى', 'Try again')
          : result.correct
            ? t('أحسنت!', 'Well done!')
            : cmd.kind === 'explore' && cmd.mode === 'discover'
              ? t('اكتشاف جديد', 'New discovery')
              : ''
      );
    } catch {
      say(t('استعد التقدم', 'Restore progress'));
    } finally {
      sending.current = false;
    }
  }
  function discover(o: Spot) {
    if (busy || locked(o)) return;
    select(o.id);
    setOrder([]);
    say('');
    if (!found(o))
      void send({ kind: 'explore', mode: 'discover', target: o.id, revision: s.revision });
  }
  const solve = (response: string | string[]) =>
    item && void send({ kind: 'solve', itemId: item.id, response, revision: s.revision });
  return (
    <section
      className={'scene-play ' + (hunt ? 'hunt' : 'story')}
      data-testid="scene"
      dir={en ? 'ltr' : 'rtl'}
    >
      <header>
        <small>{en ? p.chapterEn : p.chapter}</small>
        <h2>{title(p)}</h2>
      </header>
      <div className="illustration" dir="ltr" key={p.id}>
        <svg viewBox="0 0 400 240" preserveAspectRatio="none" aria-hidden="true">
          {hunt ? (
            <g>
              <rect width="400" height="240" fill="#228fa2" />
              {[20, 70, 120, 170, 220].map((y) => (
                <path
                  key={y}
                  d={
                    'M0 ' + y + ' q20 -9 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0'
                  }
                  fill="none"
                  stroke="#74d5d8"
                  strokeWidth="3"
                />
              ))}
              <path
                d="M35 126Q55 48 148 65T288 54Q346 25 371 108T321 206Q263 222 212 181T92 207Q20 208 35 126"
                fill="#ffdc90"
                stroke="#b5ebdc"
                strokeWidth="7"
              />
              <path
                d="M90 163Q73 97 168 128T277 125T313 148"
                stroke="#ac5837"
                strokeDasharray="6 7"
                strokeWidth="4"
                fill="none"
              />
              <path d="M193 106L177 60 210 40 241 68 221 106Z" fill="#22846e" />
              <path d="M206 54L213 109" stroke="#885639" strokeWidth="11" />
              <circle cx="57" cy="41" r="28" fill="#fff5d1" stroke="#b76925" strokeWidth="4" />
              <path d="M45 56L51 32 70 23 63 48Z" fill="#173e60" />
              <path d="M45 56L51 32 63 48Z" fill="#f57039" />
              {p.ending && p.open && (
                <g>
                  <rect
                    x="152"
                    y="108"
                    width="96"
                    height="68"
                    rx="14"
                    fill="#bd5c21"
                    stroke="#ffba25"
                    strokeWidth="7"
                  />
                  <path d="M152 138H248 M200 122V152" stroke="#ffe483" strokeWidth="12" />
                  <path
                    d="M200 55L207 74 226 80 207 86 200 104 193 86 174 80 193 74Z"
                    fill="#fff5af"
                  />
                </g>
              )}
            </g>
          ) : (
            <g>
              <circle cx="310" cy="50" r="30" fill="#ffdf85" />
              <path d="M0 150L98 49 228 171 318 95 400 162V240H0Z" fill="#559aa2" />
              <path d="M0 144Q90 99 210 157T400 145V240H0Z" fill="#28ab90" />
              <path d="M0 195Q82 144 198 191T400 170V240H0Z" fill={hunt ? '#edbf7a' : '#bde08e'} />
              <path
                d="M183 240Q315 195 199 166T195 139"
                stroke="#fff4c4"
                strokeWidth="12"
                strokeDasharray={hunt ? '10 6' : 'none'}
                fill="none"
              />
              <path d="M118 145V98H166V145Z" fill="#fff3d8" />
              <path d="M107 100L142 72 177 100Z" fill="#ec7756" />
              <path d="M134 145V121Q142 109 150 121V145" fill="#275372" />
              {p.ending && <path d="M0 184 Q72 157 180 189 T400 191V240H0Z" fill="#4ebbd2" />}
            </g>
          )}
        </svg>
        {p.background && <Image unoptimized fill alt="" src={p.background} />}
        {p.objects.map((o, i) => (
          <button
            key={o.id}
            disabled={busy || locked(o)}
            title={title(o)}
            aria-label={title(o)}
            className={'spot' + (hunt && o.hidden && !reveal && !found(o) ? ' concealed' : '')}
            style={{ left: o.x + '%', top: o.y + '%', width: o.size + '%', height: o.size + '%' }}
            onClick={() => discover(o)}
          >
            {o.art ? (
              <Image unoptimized fill alt="" src={o.art} />
            ) : done(o) ? (
              '✓'
            ) : locked(o) ? (
              '◇'
            ) : hunt ? (
              '✧'
            ) : (
              (i + 1).toLocaleString(en ? 'en' : 'ar')
            )}
          </button>
        ))}
      </div>
      <div className="dialogue" dir="auto">
        {p.portrait && <Image unoptimized src={p.portrait} width={55} height={55} alt="" />}
        <strong>{p.speaker}</strong>
        <p>{p.passage}</p>
      </div>
      {p.audio && (
        <button onClick={() => audio.play(p.audio)}>{t('استمع للسرد', 'Play narration')}</button>
      )}
      {hunt && p.objects.some((o) => o.hidden && !found(o)) && (
        <button aria-pressed={reveal} onClick={() => toggle(!reveal)}>
          {reveal ? t('إخفاء العلامات', 'Hide markers') : t('إظهار العلامات', 'Show markers')}
        </button>
      )}
      <nav aria-label={t('استكشف', 'Explore')}>
        {p.objects.map((o) => (
          <button
            type="button"
            data-testid={'find-' + o.id}
            key={o.id}
            disabled={busy || locked(o)}
            onClick={() => discover(o)}
          >
            {done(o) ? '✓ ' : ''}
            {title(o)} ·{' '}
            {locked(o)
              ? t('مغلق', 'Locked')
              : o.required
                ? t('مطلوب', 'Required')
                : t('اختياري', 'Optional')}
          </button>
        ))}
      </nav>
      <p role="status">
        {notice} {audio.label}
      </p>
      {active && <aside dir="auto">{active.clue}</aside>}
      {item && (
        <div data-testid="scene-puzzle" dir="rtl">
          <strong>{item.prompt}</strong>
          {item.imageUrl && <Image unoptimized src={item.imageUrl} width={90} height={75} alt="" />}
          {item.promptAudioUrl && (
            <button onClick={() => audio.play(item.promptAudioUrl)}>{t('استمع', 'Listen')}</button>
          )}
          <nav>
            {item.options?.map((o) => (
              <button key={o.token} disabled={busy} onClick={() => solve(o.token)}>
                {o.imageUrl && <Image unoptimized src={o.imageUrl} width={64} height={56} alt="" />}
                {o.label}
              </button>
            ))}
          </nav>
          {item.tokens && (
            <>
              <p>{order.map((k) => item.tokens?.find((v) => v.token === k)?.text).join(' ')}</p>
              {item.tokens.map((v) => (
                <button
                  key={v.token}
                  disabled={order.includes(v.token) || busy}
                  onClick={() => setOrder([...order, v.token])}
                >
                  {v.text}
                </button>
              ))}
              <button onClick={() => setOrder([])}>{t('إعادة الترتيب', 'Reset')}</button>
              <button
                disabled={busy || order.length !== item.tokens.length}
                onClick={() => solve(order)}
              >
                {t('تحقق', 'Check')}
              </button>
            </>
          )}
        </div>
      )}
      {p.routes.length > 0 && (
        <>
          <strong>
            {hunt
              ? t('المواقع', 'Locations')
              : t('اختر مسار القصة · بلا نقاط', 'Choose a story path · unscored')}
          </strong>
          <nav>
            {p.routes.map((r) => (
              <button
                className="path"
                key={r.to}
                data-testid={'travel-' + r.to}
                disabled={busy || !p.open}
                onClick={() =>
                  void send({ kind: 'explore', mode: 'travel', target: r.to, revision: s.revision })
                }
              >
                {!p.open ? t('مغلق · ', 'Locked · ') : '✦ '}
                {title(r)} {!hunt && r.chapter && <> · {en ? r.chapterEn : r.chapter}</>}
              </button>
            ))}
          </nav>
        </>
      )}
      {p.open && p.ending && (
        <div className="ending">
          <strong>
            ✦ {hunt ? t('وجدت الكنز!', 'Treasure found!') : t('نهاية القصة', 'Story ending')} ✦
          </strong>
          {finish && (
            <button className="path" disabled={busy} onClick={finish}>
              {t('إنهاء اللعبة', 'Finish game')}
            </button>
          )}
        </div>
      )}
      {p.journal.length > 0 && (
        <details>
          <summary>{t('سجل الاكتشافات', 'Discovery journal')}</summary>
          {p.journal.map((o) => (
            <p key={o.id}>
              {title(o)} · <bdi>{o.clue}</bdi>
            </p>
          ))}
        </details>
      )}
      {p.history.map((h) => (
        <details key={h.id}>
          <summary>
            {t('اقرأ مجددًا', 'Read again')} · {title(h)}
          </summary>
          <p dir="auto">{h.passage}</p>
        </details>
      ))}
    </section>
  );
}
