import { z } from 'zod';
import { httpError } from './access';
import type { spatialState } from './spatial';
const id = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,64}$/)
  .refine((v) => !(v in Object.prototype));
const text = z.string().trim().min(1).max(160);
const media = z
  .string()
  .max(1024)
  .refine(
    (v) =>
      (/^\/stitch\/[\w./-]+$/.test(v) && !v.includes('..')) ||
      (/^https:\/\//.test(v) && URL.canParse(v) && !new URL(v).username && !new URL(v).password)
  )
  .optional();
const label = { label: text, en: text };
const object = z
  .object({
    id,
    ...label,
    x: z.number().int().min(0).max(100),
    y: z.number().int().min(0).max(100),
    size: z.number().int().min(8).max(30),
    art: media,
    hidden: z.boolean().optional(),
    clue: z.string().trim().min(1).max(600),
    required: z.boolean(),
    after: id.optional(),
    item: id.optional(),
  })
  .strict();
const scene = z
  .object({
    id,
    ...label,
    chapter: text,
    chapterEn: text,
    passage: z.string().trim().min(1).max(2500),
    speaker: text.optional(),
    portrait: media,
    background: media,
    audio: media,
    review: z.boolean(),
    ending: z.boolean(),
    objects: z.array(object).max(12),
    routes: z.array(z.object({ ...label, to: id }).strict()).max(6),
  })
  .strict();
export const book = z.object({ entry: id, scenes: z.array(scene).min(1).max(32) }).strict();
type Book = z.infer<typeof book>;
type State = z.infer<typeof spatialState>;
export function validateBook(b: Book, items: string[], hunt: boolean) {
  const nodes = new Map(b.scenes.map((s) => [s.id, s]));
  const objects = b.scenes.flatMap((s) => s.objects);
  const reject = (msg: string): never => {
    throw httpError(400, msg);
  };
  if (
    nodes.size !== b.scenes.length ||
    !nodes.has(b.entry) ||
    new Set(objects.map((o) => o.id)).size !== objects.length ||
    !objects.length
  )
    reject('Check entry and unique IDs / راجع البداية والمعرّفات');
  if (objects.some((o) => o.item && (!items.includes(o.item) || !o.required)))
    reject('Link each puzzle to a required object / اربط النشاط بعنصر مطلوب');
  const visited = new Set<string>();
  let budget = 2048;
  function visit(key: string, path: string[], done: Set<string>) {
    const s = nodes.get(key);
    if (
      !s ||
      path.includes(key) ||
      --budget < 0 ||
      s.ending !== !s.routes.length ||
      new Set(s.routes.map((r) => r.to)).size !== s.routes.length
    )
      return reject('Invalid route, cycle, complexity or ending / تحقق من المسارات والنهايات');
    visited.add(key);
    const seen = new Set<string>();
    for (const o of s.objects) {
      if (
        (o.after && !seen.has(o.after)) ||
        o.x + o.size > 100 ||
        o.y + o.size > 100 ||
        s.objects.some(
          (p) =>
            p !== o &&
            o.x < p.x + p.size &&
            p.x < o.x + o.size &&
            o.y < p.y + p.size &&
            p.y < o.y + o.size
        )
      )
        reject('Separate objects and place prerequisites first / افصل العناصر ورتّب المتطلبات');
      seen.add(o.id);
      if (o.item) {
        if (done.has(o.item)) reject('Repeated puzzle on path / نشاط مكرر');
        done.add(o.item);
      }
    }
    if (
      s.ending &&
      (items.some((i) => !done.has(i)) ||
        (hunt && !s.objects.some((o) => o.required) && path.length === 0))
    )
      reject('Every path needs all puzzles / أكمل أنشطة كل مسار');
    for (const r of s.routes) visit(r.to, [...path, key], new Set(done));
  }
  visit(b.entry, [], new Set());
  if (visited.size !== nodes.size) reject('Unreachable scene / مشهد غير متاح');
}
export const sceneAction = z
  .object({
    kind: z.literal('explore'),
    revision: z.number().int().nonnegative(),
    target: id,
    mode: z.enum(['discover', 'travel']),
  })
  .strict();
export function cleared(b: Book, s: State) {
  return b.scenes[s.at].objects.every(
    (o) => !o.required || (s.found?.includes(o.id) && (!o.item || s.solved.includes(o.item)))
  );
}
export function explore(b: Book, s: State, a: z.infer<typeof sceneAction>) {
  const here = b.scenes[s.at];
  if (a.mode === 'travel' && cleared(b, s) && here.routes.some((r) => r.to === a.target)) {
    s.trail = [...(s.trail ?? []), s.at];
    s.at = b.scenes.findIndex((n) => n.id === a.target);
    return;
  }
  const o = here.objects.find((o) => o.id === a.target);
  if (a.mode !== 'discover' || !o || s.found?.includes(o.id))
    throw httpError(409, 'Unavailable object or path');
  const prev = here.objects.find((p) => p.id === o.after);
  if (prev && (!s.found?.includes(prev.id) || (prev.item && !s.solved.includes(prev.item))))
    throw httpError(409, 'Locked object');
  s.found = [...(s.found ?? []), o.id];
}
export function page(b: Book, s: State) {
  const here = b.scenes[s.at];
  return {
    ...here,
    objects: here.objects.map((o) =>
      s.found?.includes(o.id) ? o : { ...o, clue: '', item: undefined }
    ),
    routes: here.routes.map((r) => {
      const dest = b.scenes.find((v) => v.id === r.to)!;
      return { ...r, chapter: dest.chapter, chapterEn: dest.chapterEn };
    }),
    journal: (s.trail ?? []).flatMap((i) =>
      b.scenes[i].objects
        .filter((o) => s.found?.includes(o.id))
        .map(({ id, label, en, clue }) => ({ id, label, en, clue }))
    ),
    open: cleared(b, s),
    history: (s.trail ?? [])
      .map((i) => b.scenes[i])
      .filter((n) => n.review)
      .map((n) => ({ id: n.id, label: n.label, en: n.en, passage: n.passage })),
  };
}
