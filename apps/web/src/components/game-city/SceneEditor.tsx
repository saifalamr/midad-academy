'use client';
import { useState } from 'react';
import ScenePlay, { type Scene, type Book, type Spot, type Page } from './ScenePlay';
import type { Command, Turn } from './SpatialBoard';
import { gameFetch, type PresentedItem } from './data';

const blank = (id: string): Scene => ({
  id,
  chapter: '',
  chapterEn: '',
  label: '',
  en: '',
  passage: '',
  review: false,
  ending: true,
  objects: [],
  routes: [],
});
export const emptyBook = (): Book => ({ entry: 'start', scenes: [blank('start')] });
type Preview = Turn & { scene: Page; presentation: unknown; content: { items: PresentedItem[] } };
export default function SceneEditor({
  book: b,
  onChange,
  en,
  type,
  items,
  remove,
}: {
  book: Book;
  onChange: (v: Book) => void;
  en: boolean;
  type: string;
  items: Record<string, unknown>[];
  remove: (i: number) => void;
}) {
  const [index, pick] = useState(0),
    [preview, show] = useState<Preview>(),
    [busy, wait] = useState(false),
    [error, notify] = useState('');
  const n = Math.min(index, b.scenes.length - 1),
    s = b.scenes[n];
  const t = (a: string, e: string) => (en ? e : a);
  const hunt = type === 'TREASURE_HUNT';
  function save(next: Book) {
    show(undefined);
    notify('');
    onChange(next);
  }
  function patch(change: Partial<Scene>) {
    save({ ...b, scenes: b.scenes.map((v, i) => (n === i ? { ...v, ...change } : v)) });
  }
  async function simulate(action?: Command) {
    wait(true);
    notify('');
    try {
      const r = await gameFetch('/spatial/preview', {
        method: 'POST',
        body: JSON.stringify({
          type,
          content: { type, board: b, items },
          ...(action ? { action, presentation: preview?.presentation } : {}),
        }),
      });
      const body = await r.json();
      if (!r.ok)
        throw Error(
          body.issues?.length
            ? t('راجع الحقل', 'Check field') + ' ' + body.issues[0].field
            : body.error
        );
      const next: Preview = body.data;
      show(next);
      return next;
    } catch (e) {
      notify(e instanceof Error ? e.message : t('تعذرت المعاينة', 'Preview failed'));
      throw e;
    } finally {
      wait(false);
    }
  }
  const options = b.scenes.map((v, i) => (
    <option value={v.id} key={v.id}>
      {i + 1} · {v.label} {v.en}
    </option>
  ));
  const field = (label: string, v: string | undefined, change: (v: string) => void) => (
    <label>
      {label}
      <input dir="auto" value={v ?? ''} onChange={(e) => change(e.target.value)} />
    </label>
  );
  const check = (label: string, v: boolean, change: (v: boolean) => void) => (
    <label>
      {label}
      <input type="checkbox" checked={v} onChange={(e) => change(e.target.checked)} />
    </label>
  );
  const button = (label: string, click: () => void, disabled = false) => (
    <button type="button" disabled={disabled || busy} onClick={click}>
      {label}
    </button>
  );
  return (
    <section className="scene-edit" data-testid="scene-editor">
      <strong>
        {hunt ? t('خريطة المواقع', 'Location map') : t('الفصول والمشاهد', 'Chapters and scenes')}
      </strong>
      <p>
        {t(
          'اربط كل نشاط بعنصر مطلوب مرة واحدة في كل مسار. لا حلقات. المتطلبات تسبق العناصر التابعة.',
          'Link every activity once per path to a required object. No cycles. Place prerequisites before dependent objects.'
        )}
      </p>
      <fieldset>
        <label>
          {t('البداية', 'Entry')}
          <select value={b.entry} onChange={(e) => save({ ...b, entry: e.target.value })}>
            {options}
          </select>
        </label>
        <label>
          {t('تحرير', 'Edit')}
          <select value={s.id} onChange={(e) => pick(e.target.selectedIndex)}>
            {options}
          </select>
        </label>
        {button(
          t('إضافة موقع أو مشهد', 'Add location or scene'),
          () => {
            pick(b.scenes.length);
            save({ ...b, scenes: [...b.scenes, blank(crypto.randomUUID())] });
          },
          b.scenes.length >= 32
        )}
        {button(
          t('تقديم', 'Move earlier'),
          () => {
            const scenes = b.scenes.slice();
            scenes.splice(n, 1);
            scenes.splice(n - 1, 0, s);
            pick(n - 1);
            save({ ...b, scenes });
          },
          !n
        )}
        {button(
          t('حذف المشهد', 'Remove scene'),
          () => {
            pick(0);
            save({ ...b, scenes: b.scenes.filter((v) => v !== s) });
          },
          s.id === b.entry
        )}
      </fieldset>
      <fieldset>
        {field(t('الفصل بالعربية', 'Chapter AR'), s.chapter, (chapter) => patch({ chapter }))}
        {field(t('الفصل بالإنجليزية', 'Chapter EN'), s.chapterEn, (chapterEn) =>
          patch({ chapterEn })
        )}
        {field(t('العنوان بالعربية', 'Title AR'), s.label, (label) => patch({ label }))}
        {field(t('العنوان بالإنجليزية', 'Title EN'), s.en, (en) => patch({ en }))}
        {field(t('الشخصية', 'Speaker'), s.speaker, (speaker) =>
          patch({ speaker: speaker || undefined })
        )}
        {field(t('صورة الشخصية', 'Portrait URL'), s.portrait, (portrait) =>
          patch({ portrait: portrait || undefined })
        )}
        {field(t('الخلفية', 'Scenery URL'), s.background, (background) =>
          patch({ background: background || undefined })
        )}
        {field(t('السرد', 'Narration URL'), s.audio, (audio) =>
          patch({ audio: audio || undefined })
        )}
        <label>
          {t('الحوار أو النص', 'Passage or dialogue')}
          <textarea
            dir="auto"
            rows={4}
            value={s.passage}
            onChange={(e) => patch({ passage: e.target.value })}
          />
        </label>
        {check(t('السماح بإعادة القراءة', 'Allow rereading'), s.review, (review) =>
          patch({ review })
        )}
        {check(t('نهاية بلا مسارات', 'Ending without exits'), s.ending, (ending) =>
          patch({ ending })
        )}
      </fieldset>
      {s.objects.map((o, i) => {
        const change = (p: Partial<Spot>) =>
          patch({ objects: s.objects.map((v) => (v === o ? { ...v, ...p } : v)) });
        return (
          <fieldset key={o.id}>
            <legend>
              {t('عنصر', 'Object')} {i + 1}
            </legend>
            {field(t('اسم العنصر', 'Object AR'), o.label, (label) => change({ label }))}
            {field(t('الاسم بالإنجليزية', 'Object EN'), o.en, (en) => change({ en }))}
            {field(t('الدليل', 'Clue'), o.clue, (clue) => change({ clue }))}
            {field(t('رابط الصورة', 'Art URL'), o.art, (art) => change({ art: art || undefined }))}
            {(['x', 'y', 'size'] as const).map((k) => (
              <label key={k}>
                {k === 'size' ? t('الحجم', 'Size') : k} %
                <input
                  type="number"
                  min={k === 'size' ? 8 : 0}
                  max={k === 'size' ? 30 : 100}
                  value={o[k]}
                  onChange={(e) => change({ [k]: Number(e.target.value) })}
                />
              </label>
            ))}
            {hunt &&
              check(
                t('إخفاء العلامة حتى الاكتشاف', 'Hide marker until discovered'),
                !!o.hidden,
                (hidden) => change({ hidden })
              )}
            {check(t('مطلوب', 'Required'), o.required, (required) => change({ required }))}
            <label>
              {t('بعد', 'Unlock after')}
              <select
                value={o.after ?? ''}
                onChange={(e) => change({ after: e.target.value || undefined })}
              >
                <option value="">—</option>
                {s.objects.slice(0, i).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} {v.en}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('النشاط', 'Activity')}
              <select
                value={o.item ?? ''}
                onChange={(e) => change({ item: e.target.value || undefined })}
              >
                <option value="">—</option>
                {items.map((v) => (
                  <option key={String(v.id)}>{String(v.id)}</option>
                ))}
              </select>
            </label>
            {button(t('حذف العنصر', 'Remove object'), () =>
              patch({ objects: s.objects.filter((v) => v !== o) })
            )}
          </fieldset>
        );
      })}
      {button(
        t('إضافة عنصر', 'Add object'),
        () =>
          patch({
            objects: [
              ...s.objects,
              {
                id: crypto.randomUUID(),
                label: '',
                en: '',
                clue: '',
                required: true,
                x: 5 + (s.objects.length % 4) * 24,
                y: 10 + Math.floor(s.objects.length / 4) * 30,
                size: 16,
              },
            ],
          }),
        s.objects.length >= 12
      )}
      {s.routes.map((r, i) => {
        const change = (p: Partial<typeof r>) =>
          patch({ routes: s.routes.map((v) => (v === r ? { ...r, ...p } : v)) });
        return (
          <fieldset key={i}>
            {field(t('الخيار', 'Choice AR'), r.label, (label) => change({ label }))}
            {field(t('الخيار بالإنجليزية', 'Choice EN'), r.en, (en) => change({ en }))}
            <label>
              {t('الوجهة', 'Destination')}
              <select value={r.to} onChange={(e) => change({ to: e.target.value })}>
                <option value="">—</option>
                {options}
              </select>
            </label>
            {button(t('حذف المسار', 'Remove path'), () =>
              patch({ routes: s.routes.filter((v) => v !== r) })
            )}
          </fieldset>
        );
      })}
      {button(
        t('إضافة مسار', 'Add path'),
        () => patch({ ending: false, routes: [...s.routes, { label: '', en: '', to: '' }] }),
        s.routes.length >= 6
      )}
      {items.map((v, i) => (
        <div key={i}>
          {String(v.prompt)}{' '}
          {button(t('حذف النشاط', 'Remove activity') + ' ' + String(v.id), () => remove(i))}
        </div>
      ))}
      {button(
        t('تحقق وجرّب', 'Validate and play'),
        () => void simulate().catch(() => show(undefined))
      )}
      <p role="status">{busy ? t('جارٍ التحقق', 'Checking…') : error}</p>
      {preview && (
        <ScenePlay
          key={preview.scene.id}
          scene={preview.scene}
          state={preview.state}
          items={preview.content.items}
          busy={busy}
          act={simulate}
          en={en}
          hunt={hunt}
        />
      )}
    </section>
  );
}
