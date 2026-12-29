import { sceneAction, type book } from './scenes';
import { z } from 'zod';
import { httpError } from './access';

const cell = z.number().int().nonnegative().max(575);
const ref = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,64}$/)
  .refine((id) => !(id in Object.prototype));
const art = z
  .string()
  .max(2048)
  .regex(/^(\/stitch\/|https:\/\/)/)
  .optional();
export const boardSchema = z
  .object({
    rows: z
      .array(
        z
          .string()
          .min(3)
          .max(24)
          .regex(/^[.#SE]+$/)
      )
      .min(2)
      .max(24),
    checks: z
      .array(z.object({ at: cell, id: ref, required: z.boolean() }).strict())
      .min(1)
      .max(40),
    gates: z.array(z.object({ at: cell, id: ref }).strict()).max(80),
    objects: z
      .array(
        z
          .object({ at: cell, label: z.string().trim().min(1).max(24), required: z.boolean() })
          .strict()
      )
      .max(80),
    theme: z.enum(['oasis', 'twilight', 'sand']),
    background: art,
    player: art,
  })
  .strict();
type Board = z.infer<typeof boardSchema>;
export const spatialState = z.object({
  at: cell,
  revision: z.number().int().nonnegative(),
  solved: z.array(ref).max(40),
  collected: z.array(cell).max(80),
  found: z.array(ref).max(384).optional(),
  trail: z.array(cell).max(32).optional(),
  misses: z.number().int().nonnegative(),
});
type State = z.infer<typeof spatialState>;
export const action = z.discriminatedUnion('kind', [
  sceneAction,
  z
    .object({
      kind: z.literal('move'),
      revision: z.number().int().nonnegative(),
      steps: z
        .array(z.enum(['up', 'down', 'left', 'right']))
        .min(1)
        .max(24),
    })
    .strict(),
  z
    .object({
      kind: z.literal('solve'),
      revision: z.number().int().nonnegative(),
      itemId: ref,
      response: z.union([z.string().uuid(), z.array(z.string().uuid()).max(12)]),
    })
    .strict(),
]);
export function initial(board: Board | z.infer<typeof book>): State {
  return {
    at:
      'scenes' in board
        ? board.scenes.findIndex((n) => n.id === board.entry)
        : board.rows.join('').indexOf('S'),
    revision: 0,
    solved: [],
    collected: [],
    misses: 0,
  };
}
export function ready(b: Board, s: State) {
  return (
    b.checks.every((c) => !c.required || s.solved.includes(c.id)) &&
    b.objects.every((o) => !o.required || s.collected.includes(o.at))
  );
}
function pass(b: Board, s: State, to: number, race: boolean) {
  const w = b.rows[0].length;
  const tile = b.rows[Math.floor(to / w)]?.[to % w];
  if (!tile || tile === '#' || (tile === 'E' && !ready(b, s))) return false;
  if (b.gates.some((g) => g.at === to && !s.solved.includes(g.id))) return false;
  return (
    !race || !b.checks.some((c) => c.required && to % w > c.at % w && !s.solved.includes(c.id))
  );
}
export function coast(b: Board, s: State) {
  const next = s.at + 1;
  if (next % b.rows[0].length !== 0 && pass(b, s, next, true)) move(b, s, ['right'], true);
}
export function move(
  b: Board,
  s: State,
  steps: Extract<z.infer<typeof action>, { kind: 'move' }>['steps'],
  race: boolean
) {
  const w = b.rows[0].length;
  for (const direction of steps) {
    const to = s.at + { up: -w, down: w, left: -1, right: 1 }[direction];
    if (
      Math.abs((s.at % w) - (to % w)) > 1 ||
      !pass(b, s, to, race) ||
      b.rows.join('')[s.at] === 'E'
    )
      throw httpError(409, 'Blocked path / طريق مغلق');
    s.at = to;
    if (b.objects.some((o) => o.at === to) && !s.collected.includes(to)) s.collected.push(to);
  }
}
export function validateBoard(b: Board, ids: string[], race: boolean) {
  const w = b.rows[0].length,
    tiles = b.rows.join('');
  const bad = (message: string): never => {
    throw httpError(400, message);
  };
  if (
    b.rows.some((r) => r.length !== w) ||
    tiles.split('S').length !== 2 ||
    tiles.split('E').length !== 2 ||
    (race && (tiles.indexOf('S') % w !== 0 || tiles.indexOf('E') % w !== w - 1))
  )
    bad('Check dimensions, start and finish / تحقق من الأبعاد والبداية والنهاية');
  const all = [...b.checks, ...b.gates, ...b.objects];
  if (new Set(all.map((c) => c.at)).size !== all.length || all.some((c) => tiles[c.at] !== '.'))
    bad('Use distinct path cells / اختر خلايا مسار مختلفة');
  if (
    !b.checks.some((c) => c.required) ||
    ids.length !== b.checks.length ||
    new Set(b.checks.map((c) => c.id)).size !== ids.length ||
    [...b.checks, ...b.gates].some((c) => !ids.includes(c.id))
  )
    bad('Check required checkpoints and gate links / راجع المحطات المطلوبة والبوابات');
  // Monotone flood fill. Revisit blocked edges only after reaching another objective.
  const state = initial(b);
  const visited = new Set([state.at]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const pos of visited) {
      if (tiles[pos] === 'E') continue;
      for (const to of [pos - w, pos + w, pos + 1, pos - 1]) {
        if (visited.has(to) || Math.abs((pos % w) - (to % w)) > 1 || !pass(b, state, to, race))
          continue;
        visited.add(to);
        const check = b.checks.find((c) => c.at === to);
        if (check) {
          state.solved.push(check.id);
          changed = true;
        }
        if (b.objects.some((o) => o.at === to)) {
          state.collected.push(to);
          changed = true;
        }
      }
    }
  }
  if (!visited.has(tiles.indexOf('E')) || all.some((c) => !visited.has(c.at)))
    bad('Unreachable objective or circular gate / هدف غير متاح أو بوابة دائرية');
}
