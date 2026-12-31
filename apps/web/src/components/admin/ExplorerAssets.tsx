'use client';
import Image from 'next/image';
import { useState } from 'react';

type Item = { id: string; imageUrl: string; name: string; approved: boolean };
export function ExplorerAssets({
  en,
  api,
  refresh,
}: {
  en: boolean;
  api: <T>(base: string, path: string, method?: string, body?: unknown) => Promise<T>;
  refresh: () => Promise<unknown>;
}) {
  const [items, update] = useState<Item[]>([]);
  const [asset, pick] = useState('wardrobe-teal');
  const [busy, wait] = useState(false);
  const [failed, error] = useState(false);
  const base = '/api/student-experience';
  const labels: Record<string, string> = {
    'wardrobe-teal': en ? 'Teal scarf' : 'وشاح فيروزي',
    'wardrobe-gold': en ? 'Gold scarf' : 'وشاح ذهبي',
    'travel-badge': en ? 'Explorer pin' : 'دبوس المغامر',
    'wardrobe-compass': en ? 'Compass pin' : 'دبوس البوصلة',
  };
  const imageUrl = '/game-art/v1/' + asset + '.webp';
  async function request(write?: () => Promise<unknown>) {
    wait(true);
    error(false);
    try {
      if (write) {
        await write();
        await refresh();
      }
      update(await api<Item[]>(base, '/cosmetics/adventure'));
    } catch {
      error(true);
    } finally {
      wait(false);
    }
  }
  return (
    <details
      className="rounded-2xl border p-4 my-3"
      onToggle={(e) => {
        if (e.currentTarget.open) void request();
      }}
    >
      <summary className="cursor-pointer font-bold">
        {en ? 'Explorer equipment' : 'تجهيزات المغامر'}
      </summary>
      <p>
        {en
          ? 'Both explorers · cosmetic approval does not grant ownership or publish a product.'
          : 'للمغامرَين • اعتماد القطعة لا يمنحها لطالب ولا ينشر منتجًا.'}
      </p>
      <div className="flex flex-wrap items-center gap-3 py-3">
        <select
          aria-label={en ? 'Equipment' : 'التجهيزات'}
          className="p-2 bg-transparent"
          value={asset}
          onChange={(e) => pick(e.target.value)}
        >
          {Object.entries(labels).map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
        <Image src={imageUrl} width={64} height={64} alt={labels[asset]} unoptimized />
        <button
          className="min-h-11 underline disabled:opacity-50"
          type="button"
          disabled={busy || failed || items.some((i) => i.imageUrl === imageUrl)}
          onClick={() =>
            void request(() =>
              api(base, '/cosmetics', 'POST', { kind: 'AVATAR', name: labels[asset], imageUrl })
            )
          }
        >
          {en ? 'Create draft' : 'إنشاء مسودة'}
        </button>
      </div>
      {failed && <p role="alert">{en ? 'Unable to update' : 'تعذّر التحديث'}</p>}
      {items.map((i) => (
        <p key={i.id} className="flex gap-3 items-center">
          {i.name}{' '}
          {i.approved ? (
            en ? (
              'Approved'
            ) : (
              'معتمد'
            )
          ) : (
            <button
              type="button"
              className="min-h-11 underline"
              disabled={busy}
              onClick={() =>
                void request(() =>
                  api(base, '/cosmetics/' + i.id + '/approval', 'PATCH', { approved: true })
                )
              }
            >
              {en ? 'Approve' : 'اعتماد'}
            </button>
          )}
        </p>
      ))}
    </details>
  );
}
