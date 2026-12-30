'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { studio } from './StudioPreview';
import PathEditor, { type Plan } from '../game-city/PathEditor';
import './studio.css';

type Data = Record<string, unknown>;
type Revision = {
  id: string;
  family: string;
  title: string;
  kind: string;
  category: string;
  status: string;
  revision: number;
  metadata: Data;
  payload: Data;
  issue: string;
  decisions: { status: string; feedback: string; actor: { name: string }; createdAt: string }[];
  usages: { consumer: { id: string; title: string; revision: number } }[];
  sources: { sourceId: string }[];
  version?: { version: number; gameId: string };
};
type Game = { id: string; title: string; type: string; instructions: string; difficulty: string };
type Inventory = {
  count: number;
  rows: Revision[];
  courses: { id: string; title: string; lessons: { id: string; title: string }[] }[];
  storage: boolean;
  bundled: string[];
  legacy: { id: string; label: string; url: string; verifiedAt: string | null }[];
  worlds: {
    id: string;
    title: string;
    publishedAt: string | null;
    courses: { courseId: string }[];
    games: Game[];
    paths: { metadata: { regions: unknown[] }; _count: { stages: number } }[];
  }[];
  versions: {
    id: string;
    version: number;
    gameId: string;
    publishedAt: string | null;
    pathStages: { key: string }[];
    studio?: { id: string; status: string };
  }[];
};
export type Source = { revisionId: string; itemId?: string };
type Selection = { kind: string; id: string; payload: Data };
const states: Record<string, [string, string]> = {
  DRAFT: ['مسودة', 'Draft'],
  REVIEW: ['قيد المراجعة', 'In review'],
  APPROVED: ['معتمد', 'Approved'],
  CHANGES: ['تعديلات مطلوبة', 'Changes requested'],
  PUBLISHED: ['منشور', 'Published'],
  ARCHIVED: ['مؤرشف', 'Archived'],
  UNPUBLISHED: ['غير منشور', 'Unpublished'],
  TEXT: ['نص', 'Text'],
  ACTIVITY: ['نشاط', 'Activity'],
  CONFIG: ['إعداد لعبة', 'Game configuration'],
  GAME: ['إصدار لعبة', 'Game version'],
  PATH: ['مسار', 'Path'],
  ASSET: ['ملف', 'Asset'],
  ASSET_METADATA: ['بيانات الملف', 'Asset metadata'],
  ORIGINAL: ['أصلي', 'Original'],
  LICENSED: ['مرخّص', 'Licensed'],
  AUTHORIZED: ['مصرح به', 'Authorized'],
  UNKNOWN: ['غير موثق', 'Unverified'],
  FIXTURE: ['للاختبار', 'Fixture'],
};
const transitions: Record<string, string[]> = {
  DRAFT: ['REVIEW', 'ARCHIVED'],
  REVIEW: ['APPROVED', 'CHANGES'],
  CHANGES: ['ARCHIVED'],
  APPROVED: ['PUBLISHED', 'ARCHIVED'],
  PUBLISHED: ['ARCHIVED'],
};
const printable = (v: unknown) => JSON.stringify(v, null, 2);
const raw = (v: FormData, key: string) => String(v.get(key) ?? '').trim();
function exportFile(doc: unknown) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([printable(doc)], { type: 'application/json' }));
  a.download = 'midad-content.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function exchange(row: Revision) {
  const { kind, title, category, metadata, payload } = row;
  return {
    schema: 1,
    title,
    category,
    kind: kind === 'GAME' ? 'CONFIG' : kind === 'ASSET' ? 'ASSET_METADATA' : kind,
    metadata: kind === 'ASSET' ? {} : metadata,
    payload: kind === 'ASSET' ? metadata : payload,
  };
}
export default function ContentStudio({
  en,
  templates,
  refresh,
  publish,
  select,
  engine,
}: {
  en: boolean;
  templates: Record<string, string>;
  refresh: number;
  publish?: (game: string, version: number) => Promise<unknown>;
  select?: (v: Selection) => void;
  engine?: string;
}) {
  const t = (a: string, b: string) => (en ? b : a);
  const label = (k: string) => states[k]?.[en ? 1 : 0] ?? templates[k] ?? k;
  const n = (k: number) => k.toLocaleString(en ? 'en' : 'ar');
  const [open, toggle] = useState(false),
    [data, set] = useState<Inventory>(),
    [busy, wait] = useState(false),
    [message, notify] = useState(''),
    [direct, link] = useState<{ id: string; url: string }>();
  const [filter, query] = useState(''),
    [offset, skip] = useState(0),
    [seq, update] = useState(0),
    [course, scope] = useState(''),
    [type, choose] = useState('');
  const [draft, write] = useState(''),
    [valid, preview] = useState<Data>(),
    [previous, revise] = useState<string>(),
    [replacement, replace] = useState<Revision>(),
    [lessonCourse, assign] = useState('');
  const [error, fail] = useState('');
  const picking = !!select;
  useEffect(() => {
    if (!open) return;
    let live = true;
    studio<Inventory>('?' + filter + '&offset=' + offset + (picking ? '&status=PUBLISHED' : ''))
      .then((x) => {
        if (live) set(x);
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [filter, open, offset, seq, refresh, picking]);
  const [feedback, comment] = useState('');
  async function run(task: () => Promise<void>) {
    wait(true);
    fail('');
    notify('');
    try {
      await task();
    } catch (e) {
      fail(e instanceof Error ? e.message : t('فشل الطلب', 'Request failed'));
    } finally {
      wait(false);
    }
  }
  const success = () => {
    update((x) => x + 1);
    notify(t('تم الحفظ', 'Saved'));
  };
  function edit(doc: unknown, id?: string) {
    write(printable(doc));
    preview(undefined);
    revise(id);
  }
  function field(key: string, text: string, required = false, initial = '', type = 'text') {
    return (
      <label key={key}>
        {text}
        <input name={key} required={required} type={type} defaultValue={initial} />
      </label>
    );
  }
  async function submitAsset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget,
      f = new FormData(form);
    await run(async () => {
      const metadata = {
        ...Object.fromEntries(
          [
            'source',
            'rights',
            'license',
            'evidence',
            'use',
            'language',
            'transcript',
            'alt',
            'tags',
          ].map((k) => [k, raw(f, k)])
        ),
        decorative: f.has('decorative'),
        anchorX: Number(f.get('anchorX')),
        anchorY: Number(f.get('anchorY')),
      };
      const body = new FormData();
      body.append(
        'details',
        JSON.stringify({
          title: raw(f, 'title'),
          category: raw(f, 'category'),
          previous: replacement?.id,
          metadata,
        })
      );
      body.append('file', f.get('file') as File);
      await studio('assets', body);
      form.reset();
      replace(undefined);
      success();
    });
  }
  const options = (keys: string[]) =>
    keys.map((k) => (
      <option key={k} value={k}>
        {label(k)}
      </option>
    ));
  const courses = data?.courses.map((c) => (
    <option key={c.id} value={c.id}>
      {c.title}
    </option>
  ));
  const change = (text: string) => {
    write(text);
    preview(undefined);
  };
  const worlds =
    data?.worlds.filter((w) => !course || w.courses.some((c) => c.courseId === course)) ?? [];
  const games = worlds.flatMap((w) => w.games).filter((g) => !type || g.type === type);
  const versions = data?.versions.filter((v) => games.some((g) => g.id === v.gameId)) ?? [];
  const editor = () =>
    document.getElementById('studio-exchange')?.scrollIntoView({ block: 'center' });
  return (
    <details
      className="studio"
      data-testid={select ? 'library-picker' : 'studio'}
      onToggle={(e) => {
        if (e.target === e.currentTarget) toggle(e.currentTarget.open);
      }}
    >
      <summary>
        {select
          ? t('إعادة استخدام المحتوى والملفات', 'Reuse content and assets')
          : t('استوديو محتوى الألعاب', 'Game Content Studio')}
      </summary>
      {open && (
        <>
          <p role="alert">{error}</p>
          <p role="status">{busy ? t('جارٍ الحفظ…', 'Working…') : message}</p>
          {!data && !error && <p>{t('جارٍ التحميل', 'Loading…')}</p>}
          {data && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  const params = new URLSearchParams();
                  f.forEach((v, k) => {
                    if (v) params.set(k, String(v));
                  });
                  scope(raw(f, 'courseId'));
                  choose(raw(f, 'engine'));
                  query(params.toString());
                  skip(0);
                  update((x) => x + 1);
                }}
              >
                {field('q', t('العنوان أو الوسوم', 'Title or tags'))}
                <label>
                  {t('النوع', 'Type')}
                  <select name="kind">
                    <option value="">—</option>
                    {options([
                      'TEXT',
                      'ACTIVITY',
                      'CONFIG',
                      'GAME',
                      'ASSET',
                      'PATH',
                      'ASSET_METADATA',
                    ])}
                  </select>
                </label>
                {!select && (
                  <label>
                    {t('الحالة', 'Status')}
                    <select name="status">
                      <option value="">—</option>
                      {options(Object.keys(transitions).concat('ARCHIVED'))}
                    </select>
                  </label>
                )}
                {field('category', t('التصنيف', 'Category'))}
                {field('level', t('المستوى', 'Level'))}
                <label>
                  {t('المقرر', 'Course')}
                  <select name="courseId">
                    <option value="">—</option>
                    {courses}
                  </select>
                </label>
                <label>
                  {t('المحرك', 'Engine')}
                  <select name="engine">
                    <option value="">—</option>
                    {options(Object.keys(templates))}
                  </select>
                </label>
                <button>{t('بحث', 'Search')}</button>
              </form>
              {!select && (
                <>
                  <div className="counts">
                    {[
                      t('عوالم', 'Worlds'),
                      t('مناطق', 'Regions'),
                      t('ألعاب', 'Games'),
                      t('مراحل', 'Stages'),
                      t('منشور', 'Published'),
                      t('قيد المراجعة', 'In review'),
                      t('مسودة', 'Draft'),
                    ].map((k, i) => (
                      <span key={k}>
                        {k}{' '}
                        <b>
                          {n(
                            [
                              worlds.length,
                              worlds.reduce(
                                (a, w) => a + (w.paths[0]?.metadata.regions?.length ?? 0),
                                0
                              ),
                              games.length,
                              worlds.reduce((a, w) => a + (w.paths[0]?._count.stages ?? 0), 0),
                              versions.filter((v) => v.publishedAt).length,
                              versions.filter((v) => v.studio?.status === 'REVIEW').length,
                              versions.filter((v) => !v.publishedAt && v.studio?.status === 'DRAFT')
                                .length,
                            ][i]
                          )}
                        </b>
                      </span>
                    ))}
                  </div>
                  <details>
                    <summary>
                      {t('العوالم والإصدارات والمراحل', 'Worlds, versions and stages')}
                    </summary>
                    <Link href="/admin?screen=game-city">
                      {t('إدارة العوالم', 'Manage worlds')}
                    </Link>
                    {worlds.map((w) => (
                      <article key={w.id}>
                        <strong>
                          {w.title} · {label(w.publishedAt ? 'PUBLISHED' : 'UNPUBLISHED')}
                        </strong>
                        <button
                          type="button"
                          onClick={() =>
                            void run(async () => exportFile(await studio('path/' + w.id)))
                          }
                        >
                          {t('تصدير المسار', 'Export path')}
                        </button>
                        <PathEditor id={w.id} en={en} />
                        {w.games
                          .filter((g) => games.includes(g))
                          .map((g) => (
                            <details key={g.id}>
                              <summary>
                                {label(g.type)} · {g.title} · {g.difficulty}
                              </summary>
                              <p dir="auto">{g.instructions}</p>
                              {versions
                                .filter((v) => v.gameId === g.id)
                                .map((v) => (
                                  <p key={v.id}>
                                    {n(v.version)} ·{' '}
                                    {label(
                                      v.publishedAt
                                        ? 'PUBLISHED'
                                        : (v.studio?.status ?? 'UNPUBLISHED')
                                    )}{' '}
                                    · {v.pathStages.map((s) => s.key).join(' / ')}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void run(async () =>
                                          exportFile(await studio('version/' + v.id))
                                        )
                                      }
                                    >
                                      {t('تصدير الإعداد', 'Export configuration')}
                                    </button>
                                  </p>
                                ))}
                            </details>
                          ))}
                      </article>
                    ))}
                  </details>
                  <details>
                    <summary>{t('إضافة نص تعليمي', 'New educational text')}</summary>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        const metadata = Object.fromEntries(
                          [
                            'courseId',
                            'lessonId',
                            'level',
                            'tags',
                            'objective',
                            'skill',
                            'difficulty',
                            'ageMin',
                            'ageMax',
                            'competency',
                            'prerequisites',
                          ]
                            .filter((k) => raw(f, k))
                            .map((k) => [k, k.startsWith('age') ? Number(raw(f, k)) : raw(f, k)])
                        );
                        edit({
                          schema: 1,
                          title: raw(f, 'title'),
                          kind: 'TEXT',
                          category: raw(f, 'category'),
                          metadata,
                          payload: { text: raw(f, 'text') },
                        });
                        editor();
                      }}
                    >
                      {field('title', t('العنوان', 'Title'), true)}
                      {field('category', t('التصنيف', 'Category'), true)}
                      <label>
                        {t('المحتوى', 'Content')}
                        <textarea name="text" dir="auto" required />
                      </label>
                      <label>
                        {t('المقرر', 'Course')}
                        <select
                          name="courseId"
                          value={lessonCourse}
                          onChange={(e) => assign(e.target.value)}
                        >
                          <option value="">—</option>
                          {courses}
                        </select>
                      </label>
                      <label>
                        {t('الدرس', 'Lesson')}
                        <select name="lessonId" key={lessonCourse}>
                          <option value="">—</option>
                          {data.courses
                            .find((c) => c.id === lessonCourse)
                            ?.lessons.map((l) => (
                              <option value={l.id} key={l.id}>
                                {l.title}
                              </option>
                            ))}
                        </select>
                      </label>
                      {[
                        ['level', 'المستوى', 'Level'],
                        ['tags', 'الوسوم', 'Tags'],
                        ['objective', 'الهدف', 'Objective'],
                        ['skill', 'المهارة', 'Skill'],
                        ['difficulty', 'الصعوبة', 'Difficulty'],
                        ['competency', 'الكفاءة', 'Competency'],
                        ['prerequisites', 'المتطلبات', 'Prerequisites'],
                        ['ageMin', 'أدنى عمر مقترح', 'Suggested minimum age'],
                        ['ageMax', 'أعلى عمر مقترح', 'Suggested maximum age'],
                      ].map(([k, a, b]) =>
                        field(k, t(a, b), false, '', k.startsWith('age') ? 'number' : 'text')
                      )}
                      <button>{t('نقل للمراجعة أدناه', 'Open in editor below')}</button>
                    </form>
                  </details>
                  <section id="studio-exchange">
                    <label>
                      {t('استيراد أو تحرير JSON', 'Import or edit JSON')}
                      <input
                        type="file"
                        accept=".json"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f)
                            void run(async () => {
                              if (f.size > 524288) throw Error(t('ملف كبير', 'File too large'));
                              revise(undefined);
                              change(await f.text());
                            });
                        }}
                      />
                    </label>
                    <textarea
                      aria-label={t('المستند', 'Manifest')}
                      dir="ltr"
                      value={draft}
                      onChange={(e) => change(e.target.value)}
                      rows={6}
                    />
                    <button
                      type="button"
                      disabled={!draft || busy}
                      onClick={() =>
                        void run(async () =>
                          preview(
                            await studio('exchange', { document: JSON.parse(draft), previous, save: false })
                          )
                        )
                      }
                    >
                      {t('تحقق ومعاينة', 'Validate manifest')}
                    </button>
                    {valid && (
                      <>
                        <pre>{printable(valid)}</pre>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await studio('exchange', { document: valid, previous, save: true });
                              change('');
                              revise(undefined);
                              success();
                            })
                          }
                        >
                          {previous
                            ? t('حفظ مراجعة جديدة', 'Save new revision')
                            : t('حفظ كمسودة', 'Save draft')}
                        </button>
                      </>
                    )}
                  </section>
                  <details key={replacement?.id ?? 'upload'} open={!!replacement}>
                    <summary>
                      {t('رفع ملف خاص', 'Upload private asset')} {replacement?.title}
                    </summary>
                    <p>
                      {data.storage
                        ? t(
                            'مهيأ · تحقق من الاتصال عند الرفع',
                            'Configured · connectivity checked on upload'
                          )
                        : t('التخزين غير مهيأ', 'Storage not configured')}
                    </p>
                    <form onSubmit={submitAsset}>
                      {field('title', t('العنوان', 'Title'), true, replacement?.title)}
                      {field('category', t('التصنيف', 'Category'), true, replacement?.category)}
                      <label>
                        {t('الحقوق', 'Rights')}
                        <select name="rights">
                          {options(['UNKNOWN', 'ORIGINAL', 'AUTHORIZED', 'LICENSED', 'FIXTURE'])}
                        </select>
                      </label>
                      {[
                        ['source', 'المصدر أو المبدع', 'Creator or source'],
                        ['license', 'الترخيص', 'License'],
                        ['evidence', 'دليل الإذن', 'Authorization evidence'],
                        ['use', 'الاستخدام', 'Intended use'],
                        ['language', 'اللغة', 'Language'],
                        ['tags', 'الوسوم', 'Tags'],
                        ['alt', 'النص البديل', 'Accessible label'],
                        ['transcript', 'النص العربي', 'Arabic transcript'],
                      ].map(([k, a, b]) =>
                        field(k, t(a, b), ['source', 'language', 'use'].includes(k))
                      )}
                      <label>
                        <input type="checkbox" name="decorative" />
                        {t('زخرفي', 'Decorative')}
                      </label>
                      {['X', 'Y'].map((k) => (
                        <label key={k}>
                          {t('المرساة', 'Anchor')} {k}
                          <input
                            type="number"
                            name={'anchor' + k}
                            min="0"
                            max="1"
                            defaultValue="0.5"
                            step="0.01"
                            required
                          />
                        </label>
                      ))}
                      <input
                        type="file"
                        aria-label={t('الملف', 'File')}
                        required
                        name="file"
                        accept="image/png,image/webp,image/jpeg,audio/wav"
                      />
                      <small>PNG · JPEG · WebP · PCM16 WAV · 5 MiB</small>
                      <button disabled={!data.storage || busy}>
                        {t('رفع مسودة', 'Upload draft')}
                      </button>
                      {replacement && (
                        <button type="button" onClick={() => replace(undefined)}>
                          {t('إلغاء الاستبدال', 'Cancel replacement')}
                        </button>
                      )}
                    </form>
                  </details>
                </>
              )}
              <details>
                <summary>
                  {t('الملفات المضمنة والتسجيلات السابقة', 'Bundled art and existing recordings')}
                </summary>
                {data.bundled.map((url) => (
                  <article key={url}>
                    <Image unoptimized src={url} alt={url} width={60} height={60} />
                    <code>{url}</code>
                  </article>
                ))}
                {data.legacy.map((a) => (
                  <p key={a.id}>
                    {a.label} ·{' '}
                    {a.verifiedAt ? t('موثّق', 'Verified') : t('يحتاج مراجعة', 'Needs review')}{' '}
                    <code>{a.url}</code>
                  </p>
                ))}
              </details>
              <h3>
                {t('المكتبة', 'Library')} · {n(data.count)}
              </h3>
              {!select && (
                <label>
                  {t(
                    'ملاحظات القرار · يلزم تحقق بشري من الدقة والحقوق',
                    'Decision feedback · human accuracy and rights checks required'
                  )}
                  <textarea
                    value={feedback}
                    onChange={(e) => comment(e.target.value)}
                    maxLength={1500}
                  />
                </label>
              )}
              {!data.rows.length && <p>{t('لا نتائج', 'No results')}</p>}
              {data.rows.map((row) => {
                const file = row.kind === 'ASSET',
                  id = row.id,
                  doc = exchange(row);
                const path = row.payload as { worldId?: string; path?: Plan };
                return (
                  <details key={id} data-testid={'revision-' + id}>
                    <summary>
                      <b>{row.title}</b> · {label(row.kind)} · {n(row.revision)} ·{' '}
                      {label(row.status)} {row.issue && '⚠'}
                    </summary>
                    <p>
                      {label(row.category)} ·{' '}
                      {row.issue || t('اجتاز الفحص التقني', 'Technical checks passed')}
                    </p>
                    {row.status !== 'APPROVED' && row.status !== 'PUBLISHED' && (
                      <p>{t('غير جاهز للنشر', 'Not ready to publish')}</p>
                    )}
                    <p>
                      {t('مراجع الاستخدام', 'Used by')} ·{' '}
                      {row.usages
                        .map((u) => u.consumer.title + ' v' + n(u.consumer.revision))
                        .join(' · ') || '—'}
                    </p>
                    {row.sources.map((s) => (
                      <code key={s.sourceId}>{s.sourceId}</code>
                    ))}
                    {file && (
                      <>
                        <code>{String(row.payload.ref)}</code>
                        <button
                          type="button"
                          onClick={() =>
                            void run(async () => link({ id, url: await studio('assets/' + id) }))
                          }
                        >
                          {t('معاينة الملف', 'Preview asset')}
                        </button>
                        {direct?.id === id &&
                          (row.payload.format === 'wav' ? (
                            <audio controls src={direct.url} />
                          ) : (
                            <Image
                              unoptimized
                              src={direct.url}
                              alt={String(row.metadata.alt)}
                              width={240}
                              height={160}
                            />
                          ))}
                        {!select && (
                          <button
                            type="button"
                            onClick={() => {
                              replace(row);
                              editor();
                            }}
                          >
                            {t('رفع بديل', 'Upload replacement')}
                          </button>
                        )}
                      </>
                    )}
                    <pre dir="auto">
                      {printable({ metadata: row.metadata, payload: row.payload })}
                    </pre>
                    {row.decisions.map((d, i) => (
                      <p key={i}>
                        {d.actor.name} · {label(d.status)} ·{' '}
                        {new Date(d.createdAt).toLocaleString(en ? 'en-GB' : 'ar', {
                          timeZone: 'UTC',
                        })}{' '}
                        UTC · {d.feedback}
                      </p>
                    ))}
                    {select ? (
                      <>
                        {['TEXT', 'ACTIVITY', 'CONFIG'].includes(row.kind) && (
                          <button
                            type="button"
                            disabled={row.kind === 'CONFIG' && row.payload.type !== engine}
                            onClick={() => select({ kind: row.kind, id, payload: row.payload })}
                          >
                            {row.kind === 'TEXT'
                              ? t('ربط النص بعد نسخه', 'Link after copying text')
                              : t('استخدام في الإصدار', 'Use in version')}
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <button type="button" onClick={() => exportFile(doc)}>
                          {t('تصدير', 'Export')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            edit(doc);
                            editor();
                          }}
                        >
                          {t('نسخ إلى المحرر', 'Duplicate in editor')}
                        </button>
                        {!file && row.kind !== 'GAME' && (
                          <button
                            type="button"
                            onClick={() => {
                              edit(doc, id);
                              editor();
                            }}
                          >
                            {t('تعديل كمراجعة', 'Edit as revision')}
                          </button>
                        )}
                        {row.kind === 'PATH' &&
                          row.status === 'PUBLISHED' &&
                          path.worldId &&
                          path.path && (
                            <PathEditor en={en} id={path.worldId} imported={path.path} />
                          )}
                        {transitions[row.status]
                          ?.filter(
                            (k) =>
                              !(
                                k === 'ARCHIVED' &&
                                (row.usages.length || (row.version && row.status === 'PUBLISHED'))
                              )
                          )
                          .map((k) => (
                            <button
                              type="button"
                              key={k}
                              disabled={
                                busy ||
                                (!feedback.trim() && !(k === 'PUBLISHED' && row.version)) ||
                                (!!row.issue && ['PUBLISHED', 'APPROVED'].includes(k))
                              }
                              onClick={() =>
                                void run(async () => {
                                  if (k === 'PUBLISHED' && row.version && publish)
                                    await publish(row.version.gameId, row.version.version);
                                  else await studio('review', { id, status: k, feedback });
                                  comment('');
                                  success();
                                })
                              }
                            >
                              {k === 'PUBLISHED'
                                ? t('نشر', 'Publish')
                                : k === 'APPROVED'
                                  ? t('اعتماد', 'Approve')
                                  : k === 'CHANGES'
                                    ? t('طلب تعديل', 'Request changes')
                                    : k === 'REVIEW'
                                      ? t('إرسال للمراجعة', 'Submit for review')
                                      : t('أرشفة', 'Archive')}
                            </button>
                          ))}
                      </>
                    )}
                  </details>
                );
              })}
              <div>
                <button type="button" disabled={!offset} onClick={() => skip(offset - 30)}>
                  {t('السابق', 'Previous')}
                </button>
                <button
                  type="button"
                  disabled={offset + 30 >= data.count}
                  onClick={() => skip(offset + 30)}
                >
                  {t('التالي', 'Next')}
                </button>
              </div>
            </>
          )}
        </>
      )}
    </details>
  );
}
