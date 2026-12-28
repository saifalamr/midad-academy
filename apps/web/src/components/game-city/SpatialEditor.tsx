'use client';
import { useState } from 'react';
import SpatialBoard, { type Board, type Turn, type Command } from './SpatialBoard';
import { gameFetch, type PresentedItem } from './data';

export function blankBoard(race: boolean): Board {
  return {
    rows: race ? ['S.....E', '.......', '.......'] : ['S....', '.....', '.....', '.....', '....E'],
    checks: [],
    objects: [],
    gates: [],
    theme: 'oasis',
  };
}
type Preview = Turn & { presentation: unknown; content: { items: PresentedItem[] } };
export default function SpatialEditor({
  board: b,
  onChange,
  en,
  type,
  items,
  remove,
}: {
  board: Board;
  onChange: (board: Board) => void;
  en: boolean;
  type: string;
  items: Record<string, unknown>[];
  remove: (index: number) => void;
}) {
  const t = (a: string, e: string) => (en ? e : a);
  const [tool, select] = useState('wall');
  const [linked, choose] = useState('');
  const [required, requireItem] = useState(true);
  const [label, name] = useState('');
  const [preview, show] = useState<Preview>();
  const [message, notify] = useState('');
  const [busy, wait] = useState(false);
  const w = b.rows[0].length,
    h = b.rows.length;
  const ids = items.map((item) => String(item.id));
  const id = ids.includes(linked) ? linked : ids[0];
  const tools = {
    wall: t('حاجز', 'Obstacle'),
    path: t('مسار', 'Path'),
    start: t('البداية', 'Start'),
    end: t('النهاية', 'Finish'),
    check: t('محطة', 'Checkpoint'),
    gate: t('بوابة', 'Gate'),
    object: t('عنصر تعليمي', 'Learning object'),
  };
  function edit(patch: Partial<Board>) {
    show(undefined);
    notify('');
    onChange({ ...b, ...patch });
  }
  function resize(width: number, height: number) {
    if (width < 3 || height < 2 || width > 24 || height > 24) return;
    const shift = <T extends { at: number }>(list: T[]) =>
      list.map((x) => ({ ...x, at: Math.floor(x.at / w) * width + (x.at % w) }));
    if (
      [...b.checks, ...b.objects, ...b.gates].some(
        (x) => x.at % w >= width || Math.floor(x.at / w) >= height
      )
    ) {
      notify(t('امسح العناصر خارج النطاق أولاً', 'Clear objects outside the new bounds first'));
      return;
    }
    edit({
      rows: Array.from({ length: height }, (_, i) =>
        (b.rows[i] || '').slice(0, width).padEnd(width, '.')
      ),
      checks: shift(b.checks),
      objects: shift(b.objects),
      gates: shift(b.gates),
    });
  }
  function paint(at: number) {
    if ((tool === 'gate' || tool === 'check') && !id) {
      notify(t('أضف نشاطًا أولاً', 'Add an activity first'));
      return;
    }
    if (tool === 'object' && !label.trim()) {
      notify(t('أدخل نص العنصر', 'Enter the object label'));
      return;
    }
    const tile = tool === 'wall' ? '#' : tool === 'start' ? 'S' : tool === 'end' ? 'E' : '.';
    const rows = b.rows.map((r, y) =>
      r
        .split('')
        .map((c, x) =>
          y * w + x === at ? tile : (tile === 'S' || tile === 'E') && tile === c ? '.' : c
        )
        .join('')
    );
    const checks = b.checks.filter((c) => c.at !== at && (tool !== 'check' || c.id !== id)),
      objects = b.objects.filter((c) => c.at !== at),
      gates = b.gates.filter((c) => c.at !== at);
    if (tool === 'check') checks.push({ at, id, required });
    if (tool === 'gate') gates.push({ at, id });
    if (tool === 'object') objects.push({ at, label, required });
    edit({ rows, checks, gates, objects });
  }
  async function simulate(action?: Command) {
    wait(true);
    notify('');
    try {
      const res = await gameFetch('/spatial/preview', {
        method: 'POST',
        body: JSON.stringify({
          type,
          content: { type, board: b, items },
          ...(action ? { action, presentation: preview?.presentation } : {}),
        }),
      });
      const result = await res.json();
      if (!res.ok)
        throw Error(
          result.issues?.length
            ? t('راجع الحقل', 'Check field') + ' ' + result.issues[0].field
            : result.error
        );
      show(result.data);
      return result.data as Preview;
    } catch (error) {
      notify(error instanceof Error ? error.message : t('تعذر التحقق', 'Validation failed'));
      throw error;
    } finally {
      wait(false);
    }
  }
  const btn = 'min-h-11 border px-3 rounded-xl font-bold';
  return (
    <section data-testid="layout-editor" className="grid gap-3 min-w-0 border p-3 rounded-2xl">
      <h3 className="font-bold">
        {type === 'LANGUAGE_MAZE'
          ? t('خريطة المتاهة', 'Maze layout')
          : t('مقاطع المضمار', 'Track sections')}
      </h3>
      <p>
        {t(
          'اختر أداة ثم المس خلية. اربط كل نشاط بمحطة واحدة على الأقل واجعل إحداها مطلوبة. افتح البوابة بحل محطتها.',
          'Choose a tool and tap a cell. Place each activity once. Require at least one. Solving a checkpoint unlocks its gates.'
        )}
      </p>
      {type === 'WORD_RACING' && (
        <p>
          {t(
            'البداية في العمود الأول والنهاية في الأخير. كل محطة مطلوبة تمنع تجاوز عمودها.',
            'Start in the first column and finish in the last. Each required stop blocks travel past its column.'
          )}
        </p>
      )}
      <fieldset
        disabled={busy}
        className="flex flex-wrap gap-3 min-w-0 [&_select]:rounded-lg [&_select]:border [&_select]:p-2 [&_select]:text-slate-900 [&_select]:bg-white"
      >
        {[true, false].map((horizontal) => (
          <label key={String(horizontal)}>
            {horizontal ? t('الأعمدة', 'Columns') : t('الصفوف', 'Rows')}{' '}
            <select
              value={horizontal ? w : h}
              onChange={(e) =>
                horizontal ? resize(+e.target.value, h) : resize(w, +e.target.value)
              }
            >
              {Array.from({ length: horizontal ? 22 : 23 }, (_, i) => i + (horizontal ? 3 : 2)).map(
                (k) => (
                  <option key={k} value={k}>
                    {k.toLocaleString(en ? 'en' : 'ar')}
                  </option>
                )
              )}
            </select>
          </label>
        ))}
        <label>
          {t('المشهد', 'Scenery')}{' '}
          <select
            value={b.theme}
            onChange={(e) => edit({ theme: e.target.value as Board['theme'] })}
          >
            <option value="oasis">{t('واحة', 'Oasis')}</option>
            <option value="sand">{t('رمال', 'Sand')}</option>
            <option value="twilight">{t('غروب', 'Twilight')}</option>
          </select>
        </label>
        {(['player', 'background'] as const).map((k) => (
          <label key={k}>
            {k === 'player' ? t('صورة اللاعب', 'Player artwork') : t('خلفية', 'Backdrop')}
            <input
              dir="ltr"
              className="rounded-lg border w-full p-2 bg-transparent"
              value={b[k] ?? ''}
              onChange={(e) => edit({ [k]: e.target.value || undefined })}
            />
          </label>
        ))}
        <label>
          {t('الأداة', 'Tool')}{' '}
          <select value={tool} onChange={(e) => select(e.target.value)}>
            {Object.entries(tools).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {['gate', 'check'].includes(tool) && (
          <label>
            {t('النشاط المرتبط', 'Linked activity')}{' '}
            <select value={id ?? ''} onChange={(e) => choose(e.target.value)}>
              {ids.map((k, i) => (
                <option key={i} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
        )}
        {tool === 'object' && (
          <label>
            {t('نص العنصر', 'Object label')}
            <input
              className="rounded border bg-transparent"
              maxLength={24}
              value={label}
              onChange={(e) => name(e.target.value)}
            />
          </label>
        )}
        {['object', 'check'].includes(tool) && (
          <label>
            <input
              type="checkbox"
              checked={required}
              onChange={(e) => requireItem(e.target.checked)}
            />
            {t('مطلوب', 'Required')}
          </label>
        )}
        <div
          className="w-full overflow-auto grid gap-1"
          dir="ltr"
          style={{ gridTemplateColumns: 'repeat(' + w + ',minmax(44px,1fr))' }}
        >
          {b.rows
            .join('')
            .split('')
            .map((c, i) => {
              const check = b.checks.find((x) => x.at === i),
                gate = b.gates.find((x) => x.at === i),
                obj = b.objects.find((x) => x.at === i);
              const icon = check
                ? '◆' + (ids.indexOf(check.id) + 1)
                : gate
                  ? '🔒' + (ids.indexOf(gate.id) + 1)
                  : obj?.label ||
                    ({ S: '▶', E: '⚑', '#': '■', '·': '·' } as Record<string, string>)[c] ||
                    '·';
              return (
                <button
                  type="button"
                  data-tile={i}
                  key={i}
                  aria-label={
                    t('خلية', 'Cell') +
                    ' ' +
                    (1 + Math.floor(i / w)) +
                    ', ' +
                    (1 + (i % w)) +
                    ' ' +
                    icon
                  }
                  onClick={() => paint(i)}
                  className={
                    'rounded-lg min-h-11 text-sm break-all ' +
                    (c === '#'
                      ? 'bg-slate-700 text-white'
                      : check
                        ? 'bg-amber-300 text-slate-900'
                        : 'bg-teal-100 text-slate-950')
                  }
                >
                  {icon}
                  {check?.required || obj?.required ? '*' : ''}
                </button>
              );
            })}
        </div>
        {ids.map((key, i) => (
          <button
            className={btn}
            key={i}
            type="button"
            onClick={() => {
              edit({
                checks: b.checks.filter((x) => x.id !== key),
                gates: b.gates.filter((x) => x.id !== key),
              });
              remove(i);
            }}
          >
            {t('إزالة', 'Remove')} {i + 1} · {key}
          </button>
        ))}
        <button
          type="button"
          className={btn}
          onClick={() => void simulate().catch(() => show(undefined))}
        >
          {t('تحقق وجرّب', 'Validate and play')}
        </button>
      </fieldset>
      <p role="status">{busy ? t('جارٍ التحقق', 'Checking…') : message}</p>
      {preview && (
        <>
          <p>{t('تجربة دون نقاط أو سجلات', 'Preview without rewards or records')}</p>
          <SpatialBoard
            board={b}
            state={preview.state}
            items={preview.content.items}
            race={type === 'WORD_RACING'}
            en={en}
            act={simulate}
            finish={() => undefined}
            busy={busy}
            preview
          />
        </>
      )}
    </section>
  );
}
