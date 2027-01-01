'use client';
import Image from 'next/image';
import { useState } from 'react';
import { Actor, art } from '../game-city/AdventureArt';
import { useAppearance } from '../game-city/useAppearance';

export function ExplorerWardrobe({ en }: { en: boolean }) {
  const { hero, items, sync, busy, error } = useAppearance();
  const [pose, set] = useState<'idle' | 'walk' | 'up' | 'down' | 'run' | 'read' | 'win' | 'find'>(
    'idle'
  );
  const [filter, show] = useState('all');
  const label = (ar: string, english: string) => (en ? english : ar);
  const button =
    'min-h-11 rounded-xl border px-3 py-2 text-sm aria-pressed:bg-primary-navy aria-pressed:text-white aria-pressed:ring-2 aria-pressed:ring-primary-gold disabled:opacity-60 focus-visible:ring-2';
  return (
    <section
      aria-label={label('خزانة المغامر', 'Explorer wardrobe')}
      className="lg:col-span-12 rounded-3xl border p-4 bg-light-surface dark:bg-dark-surface grid sm:grid-cols-2 gap-4 min-w-0"
    >
      <div className="min-w-0">
        <h2 className="font-bold text-xl mb-3">{label('خزانة المغامر', 'Explorer wardrobe')}</h2>
        <div
          className="rounded-3xl bg-cover bg-center flex justify-center h-56"
          dir="ltr"
          style={{ backgroundImage: 'url(' + art('places-court-small') + ')' }}
        >
          <Actor key={hero} action={pose} />
        </div>
        <div className="flex flex-wrap gap-2 mt-3">
          {(['boy', 'girl'] as const).map((name) => (
            <button
              type="button"
              key={name}
              disabled={busy}
              aria-pressed={name === hero}
              className={button}
              onClick={() => void sync({ action: 'choose', hero: name })}
            >
              {name === 'boy' ? label('ولد', 'Boy') : label('بنت', 'Girl')}
            </button>
          ))}
          <label className="flex items-center gap-2 text-sm">
            {label('الحركة', 'Motion')}
            <select
              className="p-2 min-h-11 bg-transparent"
              value={pose}
              onChange={(e) => set(e.target.value as typeof pose)}
            >
              {Object.entries({
                idle: label('وقوف', 'Idle'),
                walk: label('مشي', 'Walk'),
                up: label('للخلف', 'Rear'),
                down: label('للأمام', 'Front'),
                run: label('جري', 'Run'),
                read: label('قراءة', 'Read'),
                find: label('اكتشاف', 'Discover'),
                win: label('احتفال', 'Celebrate'),
              }).map(([key, title]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="min-w-0 space-y-3">
        <p>
          {label(
            'المغامران مجانيان. يُحفظ اختيارك تلقائيًا دون تغيير صورة ملفك.',
            'Both explorers are free. Choices save automatically and keep your profile portrait.'
          )}
        </p>
        <div className="flex gap-2 flex-wrap">
          {Object.entries({
            all: label('مقتنياتي', 'Owned'),
            hair: label('تسريحات', 'Hair'),
            hat: label('قبعات', 'Headwear'),
            shirt: label('قمصان', 'Shirts'),
            jacket: label('سترات', 'Jackets'),
            outfit: label('أزياء', 'Outfits'),
            trousers: label('سراويل', 'Trousers'),
            shoes: label('أحذية', 'Shoes'),
            pack: label('حقائب', 'Backpacks'),
            accent: label('حقائب كتف', 'Satchels'),
            scarf: label('الأوشحة', 'Scarves'),
            pin: label('الدبابيس', 'Pins'),
          }).map(([k, v]) => (
            <button
              key={k}
              type="button"
              aria-pressed={filter === k}
              className={button}
              onClick={() => show(k)}
            >
              {v}
            </button>
          ))}
        </div>
        <p className="text-sm">
          {label(
            'الزي يحل محل القميص والسترة والسروال. تبقى القطع في مقتنياتك.',
            'An outfit replaces shirt, jacket and trousers. Replaced items stay yours.'
          )}
        </p>
        <div aria-live="polite">
          {error ? (
            <button type="button" className={button} onClick={() => void sync()}>
              {label('تعذّر التحديث، أعد المحاولة', 'Update failed, retry')}
            </button>
          ) : null}
          {!busy && !error && !items.some((i) => filter === 'all' || i.slot === filter) && (
            <p>
              {label(
                'لا تملك قطعًا متوافقة في هذه الفئة.',
                'You don’t own matching items in this category yet.'
              )}
            </p>
          )}
          {items
            .filter((i) => filter === 'all' || i.slot === filter)
            .map((i) => (
              <div key={i.id} className="flex items-center gap-2 py-2 border-b">
                <Image src={i.imageUrl} alt="" width={52} height={52} unoptimized />
                <span className="flex-1 min-w-0 break-words">
                  {i.name}
                  {i.equipped && <small className="block">{label('مجهّز', 'Equipped')}</small>}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  className={button}
                  aria-label={
                    (i.equipped ? label('إزالة', 'Remove') : label('تجهيز', 'Equip')) + ' ' + i.name
                  }
                  onClick={() =>
                    void sync({ action: 'equip', slot: i.slot, itemId: i.equipped ? null : i.id })
                  }
                >
                  {i.equipped ? label('إزالة', 'Remove') : label('تجهيز', 'Equip')}
                </button>
              </div>
            ))}
        </div>
        <button
          type="button"
          disabled={busy}
          className={button}
          onClick={() => void sync({ action: 'reset' })}
        >
          {label('استعادة المظهر الأساسي', 'Restore default appearance')}
        </button>
      </div>
    </section>
  );
}
