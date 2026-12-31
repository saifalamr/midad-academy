'use client';
import { useState } from 'react';
import { PetSprite } from '../rewards/PetSprite';
type Student = { id: string; user: { name: string } };
export function PetSupport({
  en,
  id,
  src,
  published,
  api,
}: {
  en: boolean;
  id: string;
  src: string;
  published: boolean;
  api: <T>(base: string, path: string, method?: string, body?: unknown) => Promise<T>;
}) {
  const [students, list] = useState<Student[]>([]);
  const [status, say] = useState('');
  const [busy, set] = useState(false);
  const t = (ar: string, english: string) => (en ? english : ar);
  return (
    <details
      className="my-2"
      onToggle={async (e) => {
        if (!e.currentTarget.open || !published || students.length) return;
        try {
          list((await api<{ students: Student[] }>('/api/admin', '/overview')).students);
        } catch {
          say(t('تعذر التحميل', 'Could not load students'));
        }
      }}
    >
      <summary className="min-h-11 cursor-pointer">
        {t('معاينة ومنح الرفيق', 'Preview and grant pet')}
      </summary>
      <PetSprite src={src} animated />
      {published && (
        <form
          className="grid gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const form = e.currentTarget,
              f = new FormData(form);
            set(true);
            say('');
            try {
              await api('/api/pets', '/admin/grants', 'POST', {
                definitionId: id,
                studentId: f.get('studentId'),
                reason: f.get('reason'),
              });
              say(t('تم المنح', 'Granted'));
              form.reset();
            } catch {
              say(
                t(
                  'تعذر المنح، تحقق من الملكية والصلاحية',
                  'Grant failed. Check ownership and permissions.'
                )
              );
            } finally {
              set(false);
            }
          }}
        >
          <select
            required
            className="min-h-11 min-w-0 max-w-full bg-transparent"
            aria-label={t('الطالب', 'Student')}
            name="studentId"
          >
            <option value="">{t('اختر طالباً', 'Select student')}</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.user.name} • {s.id.slice(-6)}
              </option>
            ))}
          </select>
          <input
            required
            maxLength={250}
            name="reason"
            aria-label={t('السبب', 'Reason')}
            placeholder={t('سبب المنح', 'Reason for grant')}
            className="border p-2 min-w-0 bg-transparent"
          />
          <button disabled={busy} className="rounded-xl p-3 bg-primary-navy text-white">
            {t('تأكيد المنح', 'Confirm grant')}
          </button>
        </form>
      )}
      <p role="status">{status}</p>
    </details>
  );
}
export function PetArtInput({ en, initial = '' }: { en: boolean; initial?: string }) {
  const [src, change] = useState(initial);
  return (
    <div>
      <label>
        {en ? 'Artwork URL' : 'رابط الرسم'}
        <input
          name="imageUrl"
          required
          className="w-full border p-2 bg-transparent"
          value={src}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <p>
        {en
          ? 'Fox studies for review only. One accessory slot. Teal fits the cub only.'
          : 'دراسات الثعلب للمراجعة فقط. خانة واحدة، والوشاح الفيروزي للصغير فقط.'}
      </p>
      {[0, 5].map((i) => {
        const url = '/game-art/pets/fox-' + i + '.webp';
        return (
          <button
            key={i}
            type="button"
            onClick={() => change(url)}
            aria-pressed={src === url}
            className="aria-pressed:ring-2"
          >
            <PetSprite src={url} size={64} />
            {i === 0 ? (en ? 'Cub' : 'صغير') : en ? 'Grown' : 'بالغ'}
          </button>
        );
      })}
    </div>
  );
}
