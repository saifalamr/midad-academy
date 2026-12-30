const test = require('node:test'),
  assert = require('node:assert/strict');
const { build } = require('./package.cjs');
const { validateGraph, definition } = require('../../apps/api/src/lib/adventure.ts');
const { validateGame, mediaCheck, inspect, manifest } = require('../../apps/api/src/lib/studio.ts');
const { createPresentation } = require('../../apps/api/src/lib/game-play.ts');
const { transition } = require('../../apps/api/src/lib/spatial-transition.ts');
const { initial, ready } = require('../../apps/api/src/lib/spatial.ts');
const { cleared } = require('../../apps/api/src/lib/scenes.ts');
const pack = build();
test('source IDs, dry-run reproducibility and publication separation', async () => {
  const p = await pack;
  assert.deepEqual(p, await build());
  assert.equal(p.index.filter((s) => s.validation === 'SCHEMA_PASS').length, 16);
  assert(p.index.every((s) => s.status === 'DRAFT' && !s.published && !s.course));
  assert.equal(p.review.length, 48);
  assert.equal(p.audio.filter((a) => a.required).length, 12);
  assert.equal(p.audio.filter((a) => !a.required).length, 6);
  assert.equal(p.review.filter((a) => a.recording).length, 12);
  await assert.rejects(build(undefined, { bad: 'https://example.invalid/test' }));
});
test('missing image, wrong curriculum, malformed maps and broken endings fail', async () => {
  const { files } = await pack;
  await assert.rejects(mediaCheck({}, { imageUrl: '/stitch/missing.png' }, false));
  const d = files['studio/ar-trail1.json'];
  await assert.rejects(
    inspect(
      { course: { count: async () => 0 } },
      manifest.parse({ ...d, metadata: { courseId: 'missing' } })
    ),
    /Unknown course/
  );
  assert.throws(() =>
    validateGame({ ...d.payload, board: { ...d.payload.board, rows: ['S.#', '###', '..E'] } })
  );
  const story = structuredClone(files['studio/ar-tale1.json'].payload);
  story.board.scenes[0].routes[0].to = 'missing';
  assert.throws(() => validateGame(story));
});
test('stable map slots survive order changes, reject collisions and invalid geography', () => {
  const meta = {
    title: 'A',
    titleEn: 'A',
    image: '',
    description: '',
    descriptionEn: '',
    objective: '',
    difficulty: '',
    order: 0,
    published: false,
  };
  const d = definition.parse({
    revision: 1,
    world: meta,
    regions: [
      { ...meta, key: 'one', mapSlot: 2 },
      { ...meta, key: 'two', mapSlot: 1 },
    ],
    stages: [],
  });
  d.regions.reverse();
  assert.equal(d.regions[0].mapSlot, 1);
  validateGraph(d);
  d.regions[0].mapSlot = 2;
  assert.throws(() => validateGraph(d), /Duplicate map/);
  d.regions[0].mapSlot = -1;
  assert.throws(() => definition.parse(d));
});
test('all authored board routes and endings pass real token, retry and revision checks', async () => {
  const { index, files } = await pack;
  for (const row of index) {
    const game = files[row.file].payload,
      b = game.board;
    if (!b) continue;
    for (const end of b.scenes?.[0].routes ?? [null]) {
      let raw = { ...createPresentation(game), spatial: initial(b) };
      const act = (a) => {
        const input = { ...a, revision: raw.spatial.revision };
        const next = transition(game, raw, input);
        raw = JSON.parse(JSON.stringify(next.presentation));
        assert.throws(() => transition(game, raw, input), /Restore/);
        return next.answer;
      };
      function answer(id) {
        const it = game.items.find((i) => i.id === id);
        for (const correct of [false, true]) {
          const response = raw.items[id].options.find(
            (o) => (o.optionId === it.answerId) === correct
          ).token;
          assert.equal(act({ kind: 'solve', itemId: id, response }).correct, correct);
        }
      }
      if (end) {
        assert.throws(() => act({ kind: 'explore', mode: 'travel', target: end.to }));
        for (const loc of [b.scenes[0], b.scenes.find((s) => s.id === end.to)]) {
          if (loc.id !== b.entry) act({ kind: 'explore', mode: 'travel', target: end.to });
          for (const o of loc.objects) {
            act({ kind: 'explore', mode: 'discover', target: o.id });
            answer(o.item);
          }
          assert(cleared(b, raw.spatial));
        }
        assert(b.scenes[raw.spatial.at].ending);
      } else {
        for (const step of row.route) {
          act({ kind: 'move', steps: [{ r: 'right', l: 'left', u: 'up', d: 'down' }[step]] });
          const at = raw.spatial.at,
            c = b.checks.find((c) => c.at === at);
          if (c && !raw.spatial.solved.includes(c.id)) {
            answer(c.id);
          }
        }
        assert(ready(b, raw.spatial));
        assert.equal(b.rows.join('')[raw.spatial.at], 'E');
      }
      assert.equal(raw.spatial.misses, game.items.length);
    }
  }
});
test('staff overlap report detects equivalent choices despite order or new IDs', async () => {
  const compare = require('./compare.cjs');
  const p = await pack;
  const candidate = structuredClone(p.files['studio/ar-dots1.json']);
  candidate.metadata = {};
  candidate.payload.items = [candidate.payload.items[0]];
  candidate.payload.items[0].id = 'external';
  candidate.payload.items[0].options.reverse();
  assert.deepEqual(compare(p, [candidate])[0].items, ['ar-dots1-1']);
  candidate.payload.items[0].options[0].label += 'َ';
  assert.equal(compare(p, [candidate]).length, 0);
});
