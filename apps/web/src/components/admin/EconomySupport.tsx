'use client';
import Image from 'next/image';
import { useState } from 'react';
type Named = { id: string; name: string };
type Cosmetic = Named & { kind: string; approved: boolean; imageUrl: string | null };
type Special = Named & {
  description: string;
  imageUrl: string | null;
  xp: number;
  coins: number;
  minimumXp: number | null;
  minimumGames: number | null;
  minimumLessons: number | null;
  published: boolean;
  requiredBadgeIds: string[];
};
type Receipt = {
  id: string;
  item: { name: string };
  priceCoins: number;
  refundedAt: string | null;
};
type Props = {
  en: boolean;
  api: <T>(base: string, path: string, method?: string, body?: unknown) => Promise<T>;
  refresh: () => void;
  cards: Record<string, unknown>[];
  badges: Record<string, unknown>[];
};
const cosmetics = '/api/student-experience',
  inventory = '/api/reward-inventory',
  store = '/api/reward-store';
export function EconomySupport({ api, en, refresh, cards, badges }: Props) {
  const t = (ar: string, english: string) => (en ? english : ar);
  const [students, list] = useState<{ id: string; user: { name: string } }[]>([]);
  const [decor, display] = useState<{ slot: string; url: string }[]>([]);
  const [assets, options] = useState<Cosmetic[]>([]);
  const [specials, rewards] = useState<Special[]>([]);
  const [editing, edit] = useState('');
  const current = specials.find((x) => x.id === editing);
  const [student, select] = useState('');
  const [reason, note] = useState('');
  const [busy, set] = useState(false);
  const [status, say] = useState('');
  const [events, log] = useState<
    {
      id: string;
      actor: { name: string } | null;
      action: string;
      targetId: string;
      createdAt: string;
      details: { reason?: string };
    }[]
  >([]);
  const [receipts, history] = useState<Receipt[]>([]);
  const [query, search] = useState('');
  const matches = (x: { name: string; id?: string }) =>
    x.name.toLowerCase().includes(query.trim().toLowerCase());
  async function load(id: string) {
    const [people, items, definitions, purchases, pieces] = await Promise.all([
      api<{ students: typeof students }>('/api/admin', '/overview'),
      api<Cosmetic[]>(cosmetics, '/cosmetics'),
      api<Special[]>(inventory, '/admin/special'),
      id ? api<Receipt[]>(store, '/admin/purchases?studentId=' + encodeURIComponent(id)) : [],
      api<typeof decor>('/api/student-experience', '/room/decorations'),
    ]);
    display(pieces);
    list(people.students);
    options(items);
    rewards(definitions);
    history(purchases);
    if (id)
      log(await api<typeof events>(store, '/admin/history?studentId=' + encodeURIComponent(id)));
  }
  async function run(fn?: () => Promise<unknown>, id = student, action = '') {
    if (busy) return;
    if (
      fn &&
      !window.confirm(
        [action, students.find((s) => s.id === id)?.user.name, reason].filter(Boolean).join(' · ') +
          '?'
      )
    )
      return;
    set(true);
    say('');
    try {
      if (fn) {
        await fn();
        note('');
        refresh();
        say(t('تم الحفظ', 'Saved'));
      }
      await load(id);
    } catch (e) {
      say((e as Error).message);
    } finally {
      set(false);
    }
  }
  const grant = t('منح', 'Grant');
  const blocked = !student || !reason.trim();
  const input = 'min-h-11 w-full min-w-0 max-w-full rounded-xl border bg-transparent px-3';
  const button =
    'rounded-xl min-h-11 px-4 bg-primary-gold text-deep-navy font-bold disabled:opacity-50';
  return (
    <details
      data-testid="economy-support"
      className="min-w-0 rounded-2xl p-4 border my-3 break-words"
      onToggle={(e) => {
        if (e.currentTarget.open) void run();
      }}
    >
      <summary className="min-h-11 cursor-pointer font-bold">
        {t(
          'إدارة المظاهر والمكافآت والمنح والاسترداد',
          'Cosmetics, special rewards, grants and refunds'
        )}
      </summary>
      {student && (
        <details>
          <summary className="min-h-11">{t('سجل الإجراءات الأخيرة', 'Recent actions')}</summary>
          {events.map((e) => (
            <p key={e.id} className="break-all">
              {new Date(e.createdAt).toLocaleString(en ? 'en' : 'ar')} · {e.actor?.name} ·{' '}
              {
                (
                  {
                    VIRTUAL_REFUND: t('استرداد', 'Refund'),
                    PET_GRANTED: t('منح رفيق', 'Pet grant'),
                    COSMETIC_GRANTED: t('منح مظهر', 'Cosmetic grant'),
                    CARD_GRANTED: t('منح بطاقة', 'Card grant'),
                    ADMIN_SPECIAL_REWARD_GRANTED: t('منح مكافأة', 'Reward grant'),
                  } as Record<string, string>
                )[e.action]
              }{' '}
              · {e.details.reason} · {e.targetId}
            </p>
          ))}
        </details>
      )}
      <p role="status">{status}</p>
      <fieldset disabled={busy} className="grid min-w-0 gap-3">
        <label>
          {t('الطالب', 'Student')}
          <select
            data-testid="recipient"
            className={input}
            value={student}
            onChange={(e) => {
              select(e.target.value);
              history([]);
              log([]);
              note('');
              void run(undefined, e.target.value);
            }}
          >
            <option value="">—</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.user.name} · {s.id}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('سبب المنح أو الاسترداد', 'Grant or refund reason')}
          <input
            data-testid="reason"
            className={input}
            maxLength={500}
            value={reason}
            onChange={(e) => note(e.target.value)}
          />
        </label>
        <label>
          {t('بحث بالاسم', 'Search by name')}
          <input
            type="search"
            className={input}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {receipts
          .filter((x) => matches(x.item))
          .map((x) => (
            <div key={x.id} className="break-words">
              {x.item.name} · {x.priceCoins} {t('عملة مداد', 'MIDAD Coins')} · <small>{x.id}</small>{' '}
              {x.refundedAt ? (
                t('مسترد', 'Refunded')
              ) : (
                <button
                  className={button}
                  disabled={blocked}
                  onClick={() =>
                    run(
                      () => api(store, '/admin/purchases/' + x.id + '/refund', 'POST', { reason }),
                      student,
                      t('استرداد', 'Refund') + ' ' + x.item.name + ' ' + x.priceCoins
                    )
                  }
                >
                  {t('استرداد', 'Refund')}
                </button>
              )}
            </div>
          ))}
        <h3>{t('بطاقات منشورة', 'Published cards')}</h3>
        {cards
          .filter((c) => c.published && matches({ id: String(c.id), name: String(c.name) }))
          .map((c) => (
            <div key={String(c.id)}>
              {String(c.name)}{' '}
              <button
                className={button}
                disabled={blocked}
                onClick={() =>
                  run(
                    () =>
                      api('/api/reward-collection', '/admin/cards/grants', 'POST', {
                        studentId: student,
                        cardId: c.id,
                        reason,
                      }),
                    student,
                    grant + ' ' + c.name
                  )
                }
              >
                {grant}
              </button>
            </div>
          ))}
        <h3>{t('مظاهر الحساب', 'Profile cosmetics')}</h3>
        {assets.filter(matches).map((c) => (
          <div key={c.id}>
            {c.imageUrl && (
              <Image
                unoptimized
                className="inline object-contain"
                width={52}
                height={52}
                loading="lazy"
                alt=""
                src={c.imageUrl}
              />
            )}{' '}
            {c.name} · {c.kind}{' '}
            {c.approved ? (
              <button
                disabled={blocked}
                className={button}
                onClick={() =>
                  run(
                    () =>
                      api(cosmetics, '/cosmetics/' + c.id + '/grants', 'POST', {
                        studentId: student,
                        reason,
                      }),
                    student,
                    grant + ' ' + c.name
                  )
                }
              >
                {grant}
              </button>
            ) : (
              <button
                className={button}
                onClick={() =>
                  run(
                    () =>
                      api(cosmetics, '/cosmetics/' + c.id + '/approval', 'PATCH', {
                        approved: true,
                      }),
                    student,
                    t('اعتماد', 'Approve') + ' ' + c.name
                  )
                }
              >
                {t('اعتماد', 'Approve')}
              </button>
            )}
          </div>
        ))}
        <form
          className="grid gap-2 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run(
              () =>
                api(cosmetics, '/cosmetics', 'POST', {
                  name: f.get('name'),
                  imageUrl: f.get('imageUrl') || null,
                  kind: f.get('kind'),
                }),
              student,
              t('إنشاء مظهر', 'Create cosmetic')
            );
          }}
        >
          <label>
            {t('الفئة', 'Category')}
            <select className={input} name="kind">
              {['AVATAR', 'FRAME', 'TITLE', 'BACKGROUND', 'NAME_EFFECT'].map((x, i) => (
                <option key={x} value={x}>
                  {en ? x : ['الصورة', 'الإطار', 'اللقب', 'الخلفية', 'تأثير الاسم'][i]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('الاسم', 'Name')}
            <input name="name" required className={input} />
          </label>
          <label>
            {t('مسار الصورة', 'Artwork path')}
            <input name="imageUrl" dir="ltr" className={input} />
          </label>
          <fieldset className="flex flex-wrap gap-2" data-testid="room-preview">
            <legend>
              {t('زينة الغرفة · خلفية متوافقة', 'Room decor · Compatible background')}
            </legend>
            {decor.map(({ slot, url }) => (
              <button
                key={url}
                type="button"
                onClick={(e) => {
                  const form = e.currentTarget.form!;
                  (form.elements.namedItem('kind') as HTMLSelectElement).value = 'BACKGROUND';
                  (form.elements.namedItem('imageUrl') as HTMLInputElement).value = url;
                }}
              >
                <Image
                  unoptimized
                  loading="lazy"
                  src={url}
                  alt={url.split('/').pop()!}
                  width={64}
                  height={64}
                />
                {slot === 'desk' ? t('المكتب', 'Desk') : t('الرف', 'Shelf')}
              </button>
            ))}
          </fieldset>
          <button className={button}>{t('إنشاء مظهر', 'Create cosmetic')}</button>
        </form>
        <label>
          {t('المكافآت الخاصة', 'Special rewards')}
          <select className={input} value={editing} onChange={(e) => edit(e.target.value)}>
            <option value="">{t('جديدة', 'New')}</option>
            {specials.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <form
          key={editing}
          className="grid gap-2 md:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const count = (key: string) => (f.get(key) ? Number(f.get(key)) : null);
            void run(
              () =>
                api(
                  inventory,
                  '/admin/special' + (current ? '/' + current.id : ''),
                  current ? 'PUT' : 'POST',
                  {
                    name: f.get('name'),
                    description: f.get('description'),
                    imageUrl: f.get('imageUrl') || null,
                    xp: count('xp'),
                    coins: count('coins'),
                    minimumXp: count('minimumXp'),
                    minimumGames: count('minimumGames'),
                    minimumLessons: count('minimumLessons'),
                    requiredBadgeIds: f.getAll('badge'),
                    published: f.has('published'),
                  }
                ),
              student,
              t('حفظ المكافأة', 'Save reward')
            );
          }}
        >
          {(
            [
              'name',
              'description',
              'imageUrl',
              'xp',
              'coins',
              'minimumXp',
              'minimumGames',
              'minimumLessons',
            ] as const
          ).map((k, i) => (
            <label key={k}>
              {en
                ? [
                    'Name',
                    'Description',
                    'Image URL',
                    'XP',
                    'Coins',
                    'Minimum XP',
                    'Games',
                    'Lessons',
                  ][i]
                : [
                    'الاسم',
                    'الوصف',
                    'الصورة',
                    'الخبرة',
                    'العملات',
                    'الحد الأدنى للخبرة',
                    'الألعاب',
                    'الدروس',
                  ][i]}
              <input
                className={input}
                name={k}
                required={[0, 1, 3, 4].includes(i)}
                defaultValue={current?.[k] ?? ''}
                type={i > 2 ? 'number' : 'text'}
                min={i > 4 ? 1 : 0}
              />
            </label>
          ))}
          <fieldset>
            <legend>{t('الشارات المطلوبة', 'Required badges')}</legend>
            {badges.map((b) => (
              <label className="block" key={String(b.id)}>
                <input
                  type="checkbox"
                  name="badge"
                  value={String(b.id)}
                  defaultChecked={current?.requiredBadgeIds.includes(String(b.id))}
                />{' '}
                {String(b.name)}
              </label>
            ))}
          </fieldset>
          <label>
            <input type="checkbox" name="published" defaultChecked={current?.published} />
            {t('منشورة', 'Published')}
          </label>
          <button className={button}>{t('حفظ المكافأة', 'Save reward')}</button>
        </form>
      </fieldset>
    </details>
  );
}
