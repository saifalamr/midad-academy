'use client';
import { useState } from 'react';
import { gameFetch } from './data';
import type { Meta, Region, Stage } from './AdventureMap';
export type Plan = { revision: number; world: Meta; regions: Region[]; stages: Stage[] };
type Catalog = {
  path: Plan;
  versions: {
    id: string;
    game: { title: string };
    version: number;
    publishedAt: string | null;
    stageOnly: boolean;
  }[];
  counts: { scope: string; _count: number }[];
};
function named(order: number): Region {
  return {
    key: crypto.randomUUID(),
    title: '',
    titleEn: '',
    description: '',
    descriptionEn: '',
    image: '',
    objective: '',
    difficulty: '',
    order,
    published: false,
  };
}
export default function PathEditor({
  id,
  en,
  imported,
}: {
  id: string;
  en: boolean;
  imported?: Plan;
}) {
  const [data, set] = useState<Catalog>();
  const [busy, wait] = useState(false);
  const [message, notify] = useState('');
  const t = (a: string, e: string) => (en ? e : a);
  const n = (v: number) => v.toLocaleString(en ? 'en' : 'ar');
  const d = data?.path;
  async function request(action = '') {
    wait(true);
    notify('');
    try {
      const r = await gameFetch(
        '/worlds/' + id + '/path' + action,
        action ? { method: 'POST', body: JSON.stringify(d) } : { cache: 'no-store' }
      );
      const body = await r.json();
      if (!r.ok) {
        notify(body.error || t('تعذر الحفظ', 'Unable to save'));
        return;
      }
      if (!action) set(imported ? { ...body.data, path: imported } : body.data);
      else if (data) {
        set({ ...data, path: body.data });
        notify(
          action === '/validate'
            ? t('المسار صالح', 'Valid path')
            : t('تم حفظ الإصدار', 'Revision saved')
        );
      }
    } catch {
      notify(t('تعذر الاتصال', 'Connection failed'));
    } finally {
      wait(false);
    }
  }
  function edit(change: Partial<Plan>) {
    if (data && d) {
      notify('');
      set({ ...data, path: { ...d, ...change } });
    }
  }
  const css =
    'grid min-w-0 gap-2 rounded-xl border p-3 my-2 [&_input]:border [&_select]:border [&_input]:rounded [&_select]:rounded [&_select]:w-full [&_input]:p-1 [&_select]:p-1 [&_input]:bg-transparent [&_select]:bg-transparent [&_option]:text-black';
  function fields(m: Meta, update: (v: Partial<Meta>) => void) {
    const labels = {
      title: t('الاسم العربي', 'Arabic name'),
      titleEn: t('الاسم الإنجليزي', 'English name'),
      description: t('الوصف العربي', 'Arabic description'),
      descriptionEn: t('الوصف الإنجليزي', 'English description'),
      difficulty: t('الصعوبة', 'Difficulty'),
      objective: t('الهدف', 'Objective'),
      image: t('رابط الصورة', 'Artwork URL'),
    };
    return (
      <>
        <label>
          <input
            type="checkbox"
            checked={m.published}
            onChange={(e) => update({ published: e.target.checked })}
          />{' '}
          {t('منشور', 'Published')}
        </label>
        {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
          <label key={k}>
            {labels[k]}
            <input
              dir="auto"
              className="w-full"
              value={m[k]}
              onChange={(e) => update({ [k]: e.target.value })}
            />
          </label>
        ))}
        {m !== d?.world && (
          <label>
            {t('الترتيب', 'Order')}{' '}
            <input
              type="number"
              min="0"
              className="w-full"
              value={m.order}
              onChange={(e) => update({ order: Number(e.target.value) })}
            />
          </label>
        )}
      </>
    );
  }
  const btn = 'border rounded-full min-h-11 px-3 font-bold';
  return (
    <details
      data-testid={'edit-' + id}
      className="min-w-0 w-full break-words"
      onToggle={(e) => {
        if (e.currentTarget.open && !data && !busy) void request();
      }}
    >
      <summary className="cursor-pointer min-h-11">{t('إدارة المسار', 'Manage path')}</summary>
      {d && data && (
        <fieldset className={css} disabled={busy}>
          <legend>
            {t('الإصدار', 'Revision')} {n(d.revision)}
          </legend>
          {data.counts.map((c) => (
            <p key={c.scope}>
              {c.scope === 'world'
                ? t('إكمال العالم', 'World completions')
                : c.scope === 'entry'
                  ? t('دخول', 'Entries')
                  : d.regions.find((r) => 'region:' + r.key === c.scope)?.title ||
                    t('منطقة سابقة', 'Previous region')}{' '}
              · {n(c._count)}
            </p>
          ))}
          {fields(d.world, (v) => edit({ world: { ...d.world, ...v } }))}
          {d.regions.map((r) => (
            <fieldset className={css} key={r.key}>
              <legend>
                {t('منطقة', 'Region')} {r.title}
              </legend>
              <label>
                {t(
                  'موضع الخريطة من اليسار، خانتان في كل صف (اختياري)',
                  'Map slot from left, two per row (optional)'
                )}
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={r.mapSlot ?? ''}
                  onChange={(e) =>
                    edit({
                      regions: d.regions.map((x) =>
                        x === r
                          ? { ...x, mapSlot: e.target.value ? Number(e.target.value) : undefined }
                          : x
                      ),
                    })
                  }
                />
              </label>
              {fields(r, (v) =>
                edit({ regions: d.regions.map((x) => (x === r ? { ...x, ...v } : x)) })
              )}
            </fieldset>
          ))}
          <button
            type="button"
            className={btn}
            onClick={() => edit({ regions: [...d.regions, named(d.regions.length)] })}
          >
            {t('إضافة منطقة', 'Add region')}
          </button>
          <p>
            {t(
              'اترك المتطلبات فارغة لمرحلة البداية. اختر نسخة خاصة بالمراحل لمنع اللعب الحر. إلغاء نشر المسار يخفيه بالكامل.',
              'No prerequisites means entry. Select stage-only content to exclude free play. Unpublishing the path hides it entirely.'
            )}
          </p>
          {d.stages.map((s, i) => {
            function change(v: Partial<Stage>) {
              if (d) edit({ stages: d.stages.map((x) => (x === s ? { ...s, ...v } : x)) });
            }
            return (
              <fieldset className={css} key={s.key} data-testid="stage-editor">
                <legend>
                  {t('مرحلة', 'Stage')} {n(i + 1)}
                </legend>
                {fields(s, change)}
                <label>
                  {t('المنطقة', 'Region')}
                  <select
                    value={s.region || ''}
                    onChange={(e) => change({ region: e.target.value || null })}
                  >
                    <option value="">{t('العالم', 'World')}</option>
                    {d.regions.map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('نسخة اللعبة', 'Game version')}
                  <select
                    value={s.versionId}
                    onChange={(e) => change({ versionId: e.target.value })}
                  >
                    <option value="">—</option>
                    {data.versions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.game.title} · {n(v.version)}{' '}
                        {v.stageOnly ? t('للمراحل', 'Stage only') : ''}{' '}
                        {v.publishedAt ? '' : t('مسودة', 'Draft')}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t('تعليمات عربية', 'Arabic instructions')}
                  <input
                    className="w-full"
                    value={s.instructions}
                    onChange={(e) => change({ instructions: e.target.value })}
                  />
                </label>
                <label>
                  {t('تعليمات إنجليزية', 'English instructions')}
                  <input
                    className="w-full"
                    value={s.instructionsEn}
                    onChange={(e) => change({ instructionsEn: e.target.value })}
                  />
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={s.required}
                    onChange={(e) => change({ required: e.target.checked })}
                  />{' '}
                  {t('مطلوبة للإكمال', 'Required for completion')}
                </label>
                <label>
                  {t('شروط الفتح', 'Unlock conditions')}
                  <select
                    value={s.mode}
                    onChange={(e) => change({ mode: e.target.value === 'ALL' ? 'ALL' : 'ANY' })}
                  >
                    <option value="ALL">{t('كل المتطلبات', 'All prerequisites')}</option>
                    <option value="ANY">{t('أي متطلب', 'Any prerequisite')}</option>
                  </select>
                </label>
                {d.stages
                  .filter((x) => x !== s)
                  .map((x) => (
                    <label key={x.key}>
                      <input
                        type="checkbox"
                        checked={s.needs.includes(x.key)}
                        onChange={(e) =>
                          change({
                            needs: e.target.checked
                              ? [...s.needs, x.key]
                              : s.needs.filter((k) => k !== x.key),
                          })
                        }
                      />{' '}
                      {x.title}
                    </label>
                  ))}
              </fieldset>
            );
          })}
          <button
            className={btn}
            type="button"
            onClick={() =>
              edit({
                stages: [
                  ...d.stages,
                  {
                    ...named(d.stages.length),
                    region: null,
                    versionId: '',
                    instructions: '',
                    instructionsEn: '',
                    required: false,
                    mode: 'ALL',
                    needs: [],
                  },
                ],
              })
            }
          >
            {t('إضافة مرحلة', 'Add stage')}
          </button>
          <strong>{t('معاينة المسار', 'Path preview')}</strong>
          {d.stages.map((s) => (
            <p key={s.key}>
              {s.title} ·{' '}
              {s.needs
                .map((k) => d.stages.find((x) => x.key === k)?.title)
                .join(s.mode === 'ALL' ? t(' و ', ' and ') : t(' أو ', ' or ')) ||
                t('بداية', 'Entry')}
            </p>
          ))}
          <button type="button" className={btn} onClick={() => request('/validate')}>
            {t('تحقق', 'Validate')}
          </button>
          <button type="button" className={btn} onClick={() => request('/publish')}>
            {t('حفظ وتطبيق الإصدار', 'Save and apply revision')}
          </button>
        </fieldset>
      )}
      <p role="status">{busy ? t('جارٍ المعالجة', 'Working…') : message}</p>
    </details>
  );
}
