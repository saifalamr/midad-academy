'use client';
import Image from 'next/image';
import { useState } from 'react';
import { gameFetch, type PresentedItem } from '../game-city/data';
import { useGameAudio } from '../game-city/useGameAudio';
export async function studio<T>(path: string, body?: unknown): Promise<T> {
  const file = body instanceof FormData;
  const response = await gameFetch(
    '/studio/' + path,
    body === undefined
      ? { cache: 'no-store' }
      : { method: 'POST', body: file ? body : JSON.stringify(body) }
  );
  const result = await response.json();
  if (!response.ok)
    throw Error(
      result.issues?.length
        ? result.issues[0].field + ' · ' + result.issues[0].message
        : result.error || result.message
    );
  return result.data;
}
type Preview = { presentation: unknown; content: { items: PresentedItem[] } };
type Card = { token: string; kind: string; imageUrl?: string; label: string };
export default function StudioPreview({ config, en }: { config: unknown; en: boolean }) {
  const t = (a: string, b: string) => (en ? b : a);
  const [preview, set] = useState<Preview>(),
    [index, go] = useState(0),
    [notice, say] = useState(''),
    [busy, wait] = useState(false),
    [order, arrange] = useState<string[]>([]),
    [matched, save] = useState<string[]>([]),
    [card, show] = useState<Card>(),
    [flips, remember] = useState<unknown>();
  const item = preview?.content.items[index];
  const audio = useGameAudio(item?.id, en);
  const picture = (url?: string | null, alt = '') =>
    url ? <Image src={url} unoptimized alt={alt} width={84} height={80} /> : null;
  async function run(fn: () => Promise<void>) {
    wait(true);
    say('');
    try {
      await fn();
    } catch (e) {
      say(e instanceof Error ? e.message : t('تعذرت المعاينة', 'Preview failed'));
    } finally {
      wait(false);
    }
  }
  function clear() {
    arrange([]);
    save([]);
    show(undefined);
    remember(undefined);
  }
  async function check(response: unknown, presentation = preview?.presentation, pair?: string[]) {
    const result = await studio<{ correct: boolean }>('try', {
      config,
      presentation,
      itemId: item?.id,
      response,
    });
    say(result.correct ? t('أحسنت', 'Correct') : t('حاول مجدداً', 'Try again'));
    arrange([]);
    show(undefined);
    remember(undefined);
    if (!result.correct) return;
    if (pair) {
      const next = [...matched, ...pair];
      if (next.length < (item?.cards?.length ?? (item?.words?.length ?? 0) * 2)) {
        save(next);
        return;
      }
    }
    clear();
    go(index + 1);
  }
  async function flip(token: string) {
    const next = await studio<{ presentation: unknown; card: Card }>('try', {
      config,
      presentation: flips ?? preview?.presentation,
      itemId: item?.id,
      flip: token,
    });
    const second = next.card;
    if (!card || card.kind === second.kind) {
      show(second);
      remember(next.presentation);
      return;
    }
    const [word, image] = card.kind === 'word' ? [card, second] : [second, card];
    await check({ wordToken: word.token, imageToken: image.token }, next.presentation, [
      word.token,
      image.token,
    ]);
  }
  return (
    <section className="studio" data-testid="classic-preview">
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            set(await studio<Preview>('preview', config));
            go(0);
            clear();
          })
        }
      >
        {t('تحقق وجرّب', 'Validate and play')}
      </button>
      <p>{t('معاينة بلا درجات أو مكافآت', 'Preview without grades or rewards')}</p>
      {item && (
        <fieldset disabled={busy} dir="rtl">
          <legend>{item.prompt}</legend>
          {picture(item.imageUrl)}
          {(item.promptAudioUrl || item.audioUrl) && (
            <button type="button" onClick={() => audio.play(item.promptAudioUrl || item.audioUrl)}>
              {t('استمع', 'Listen')}
            </button>
          )}
          {item.options?.map((o) => (
            <button key={o.token} type="button" onClick={() => void run(() => check(o.token))}>
              {picture(o.imageUrl)}
              {o.label}
            </button>
          ))}
          {item.tokens && (
            <>
              <p>{order.map((k) => item.tokens?.find((a) => a.token === k)?.text).join(' ')}</p>
              {item.tokens.map((o) => (
                <button
                  key={o.token}
                  type="button"
                  disabled={order.includes(o.token)}
                  onClick={() => arrange([...order, o.token])}
                >
                  {o.text}
                </button>
              ))}
              <button type="button" onClick={() => arrange([])}>
                {t('إعادة', 'Reset')}
              </button>
              <button
                type="button"
                disabled={order.length !== item.tokens.length}
                onClick={() => void run(() => check(order))}
              >
                {t('تحقق', 'Check')}
              </button>
            </>
          )}
          {item.words?.map((w) => (
            <button
              type="button"
              key={w.token}
              aria-pressed={order.includes(w.token)}
              disabled={matched.includes(w.token)}
              onClick={() => {
                arrange([w.token]);
                if (w.audioUrl) audio.play(w.audioUrl);
              }}
            >
              {w.label}
            </button>
          ))}
          {item.images?.map((o, i) => (
            <button
              key={o.token}
              type="button"
              disabled={!order.length || matched.includes(o.token)}
              onClick={() =>
                void run(() =>
                  check({ wordToken: order[0], imageToken: o.token }, preview?.presentation, [
                    order[0],
                    o.token,
                  ])
                )
              }
            >
              {picture(o.imageUrl, t('صورة ', 'Image ') + (i + 1))}
            </button>
          ))}
          {item.cards?.map((o, i) => (
            <button
              type="button"
              key={o.token}
              disabled={matched.includes(o.token)}
              onClick={() => void run(() => flip(o.token))}
            >
              {card?.token === o.token ? (
                <>
                  {picture(card.imageUrl)}
                  {card.label}
                </>
              ) : matched.includes(o.token) ? (
                '✓'
              ) : (
                (i + 1).toLocaleString(en ? 'en' : 'ar')
              )}
            </button>
          ))}
        </fieldset>
      )}
      <p role="status">
        {busy ? t('جارٍ التحقق', 'Checking…') : notice} {audio.label}
      </p>
      {preview && !item && <strong>{t('اكتملت المعاينة', 'Preview complete')}</strong>}
    </section>
  );
}
