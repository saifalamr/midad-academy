// Run from repository root with node --env-file=.env.preview --import tsx.
// Never connects to a database. The real Studio checks asset IDs and access again.
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { stages, pictures } = require('./collection.cjs');
require('./routes.cjs');
const { manifest, inspect, mediaCheck } = require('../../apps/api/src/lib/studio.ts');
const { mediaRefs } = require('../../apps/api/src/lib/studio-media.ts');
const { scoreGameAnswer } = require('../../apps/api/src/lib/educational-games.ts');
const { initial, move, ready, coast } = require('../../apps/api/src/lib/spatial.ts');
const { explore, cleared } = require('../../apps/api/src/lib/scenes.ts');
function verify(game) {
  for (const it of game.items) {
    const labels =
      it.options?.map((o) => o.label) ??
      it.pairs?.map((p) => p.imageUrl) ??
      it.tokens.map((t) => t.text);
    assert.equal(labels.length, new Set(labels).size, it.id);
    const good =
      it.answerId ?? it.correctOrder ?? Object.fromEntries(it.pairs.map((p) => [p.id, p.id]));
    assert(scoreGameAnswer(game, it.id, good).correct);
    for (const bad of it.options?.map((o) => o.id).filter((id) => id !== good) ?? [
      it.tokens ? [...good].reverse() : {},
    ])
      assert(!scoreGameAnswer(game, it.id, bad).correct);
  }
  const b = game.board;
  if (!b) return;
  if (b.scenes) {
    function visit(s) {
      const here = b.scenes[s.at];
      for (const o of here.objects) {
        explore(b, s, { mode: 'discover', target: o.id });
        assert.throws(() => explore(b, s, { mode: 'discover', target: o.id }));
        if (o.item) s.solved.push(o.item);
      }
      assert(cleared(b, s));
      for (const r of here.routes) {
        const next = structuredClone(s);
        explore(b, next, { mode: 'travel', target: r.to });
        visit(next);
      }
    }
    visit(initial(b));
    return;
  }
  // Walk a complete legal route including required pickups and gates.
  const queue = [[initial(b), '']],
    seen = new Set();
  for (const [s, route] of queue) {
    const c = b.checks.find((c) => c.at === s.at);
    if (c && !s.solved.includes(c.id)) {
      s.solved.push(c.id);
      if (game.type === 'WORD_RACING') coast(b, s);
    }
    const sig = JSON.stringify(s);
    if (seen.has(sig)) continue;
    seen.add(sig);
    if (b.rows.join('')[s.at] === 'E') {
      assert(ready(b, s));
      return route;
    }
    for (const dir of ['left', 'right', 'up', 'down']) {
      const next = structuredClone(s);
      try {
        move(b, next, [dir], game.type === 'WORD_RACING');
      } catch (err) {
        if (err.statusCode !== 409) throw err;
        continue;
      }
      queue.push([next, route + dir[0]]);
    }
  }
  assert.fail('No route');
}
async function build(out, recordings = {}) {
  const files = {},
    index = [],
    audio = [],
    review = [],
    media = {},
    ids = new Set(),
    fingerprints = new Set();
  const add = (key, data) => {
    assert(!(key in files));
    files[key] = data;
  };
  for (const s of stages) {
    const { id, type, title, en, objective, area, practice, board } = s;
    const difficulty = practice ? 'تطبيق / Application' : 'تمهيد / Introduction';
    const items = s.items.map(({ script, ...it }, itemIndex) => {
      assert(!ids.has(it.id));
      ids.add(it.id);
      const fingerprint = JSON.stringify([
        it.prompt,
        it.options?.map((o) => o.label).sort(),
        it.pairs?.map((p) => p.id).sort(),
        it.tokens?.map((t) => t.text).sort(),
        script,
      ]);
      assert(!fingerprints.has(fingerprint), it.id);
      fingerprints.add(fingerprint);
      if (script) {
        assert.equal(script, it.options.find((o) => o.id === it.answerId).label);
        const ref = recordings[it.id];
        if (ref) {
          assert.match(ref, /^\/stitch\/studio\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
          it.promptAudioUrl = ref;
        }
        audio.push({
          id: it.id,
          stage: id,
          script,
          context: objective,
          delivery:
            type === 'VOWEL_MADD'
              ? 'مقطع منفرد دون إضافة اسم الحرف أو إطالة الحركة القصيرة'
              : 'فصحى واضحة مع مراجعة الوقف',
          source: ref ?? null,
          required: true,
        });
      }
      review.push({
        id: it.id,
        stage: id,
        type,
        objective,
        difficulty,
        prompt: it.prompt,
        target:
          it.options?.find((o) => o.id === it.answerId).label ??
          it.tokens?.map((t) => t.text).join(' ') ??
          it.pairs,
        distractors: it.options?.filter((o) => o.id !== it.answerId).map((o) => o.label) ?? [],
        alternatives: it.acceptedOrders ?? [],
        feedback: it.correctFeedback ?? 'Standard engine feedback',
        media: [
          ...mediaRefs(it).keys(),
          ...(board?.scenes ?? []).flatMap((scene) =>
            scene.objects.filter((o) => o.item === it.id).map((o) => o.art)
          ),
        ],
        targetLetter:
          type === 'LETTER_RECOGNITION'
            ? { 'ar-dots1': ['ب', 'ث', 'ح', 'ز'], 'ar-dots2': ['ج', 'ب', 'ش', 'ل'] }[id][itemIndex]
            : undefined,
        recording: script ? it.id : null,
        concern: script
          ? 'النطق والوقف'
          : it.tokens
            ? 'تحقق من البدائل مع قيد البداية'
            : it.pairs
              ? 'وضوح الصور وتميز الأزواج'
              : 'وضوح السؤال وانفراد الإجابة',
        course: null,
        status: 'DRAFT',
      });
      return it;
    });
    for (const scene of board?.scenes ?? [])
      if (type === 'INTERACTIVE_STORY')
        audio.push({
          id: id + '-' + scene.id,
          stage: id,
          script: scene.passage,
          context: scene.label,
          delivery: 'سرد هادئ مع الوقف',
          source: null,
          required: false,
        });
    const doc = manifest.parse({
      schema: 1,
      title: title + ' · ' + en,
      category: type,
      kind: 'CONFIG',
      metadata: {
        objective,
        difficulty,
        skill: type,
        tags: [id, area, 'E743'].join(' '),
        importKey: 'e743-' + id,
      },
      payload: JSON.parse(JSON.stringify({ type, items, board })),
    });
    const missing = audio.filter((a) => a.stage === id && a.required && !a.source).map((a) => a.id);
    const file = (missing.length ? 'blocked/' : 'studio/') + id + '.json';
    let route;
    if (missing.length) {
      await assert.rejects(inspect({}, doc));
    } else {
      const game = await inspect({}, doc);
      if (!items.some((i) => i.promptAudioUrl)) await mediaCheck({}, game, false);
      route = verify(game);
    }
    for (const ref of mediaRefs(doc.payload).keys()) {
      if (!ref.startsWith('/stitch/studio/')) {
        const buf = fs.readFileSync('apps/web/public' + ref);
        media[ref] ??= {
          bytes: buf.length,
          sha256: createHash('sha256').update(buf).digest('hex'),
          uses: [],
          rights: 'Repository illustration • review reuse',
        };
        media[ref].uses.push(id);
      }
    }
    add(file, doc);
    index.push({
      id,
      title,
      en,
      type,
      area,
      objective,
      difficulty,
      course: null,
      courseName: null,
      track: null,
      curriculumNodeId: null,
      existingCoverage: 'No verified source match in repository. TEST unknown.',
      priority: board ? 'B' : 'A',
      reviewFocus: 'Arabic accuracy, age, curriculum placement, alternatives, media and rights',
      level: null,
      unit: null,
      lesson: null,
      orderSuggestion: practice ? 2 : 1,
      priorPractice: practice ? id.slice(0, -1) + '1' : null,
      requiredPrerequisites: [],
      completion: 'Existing engine finish',
      version: 1,
      file,
      route,
      items: items.length,
      media: [...mediaRefs(doc.payload).keys()],
      missing,
      validation: missing.length ? 'BLOCKED' : 'SCHEMA_PASS',
      status: 'DRAFT',
      academic: 'PENDING',
      rights: 'PENDING',
      published: false,
    });
  }
  assert.equal(index.length, 20);
  assert.equal(new Set(index.map((s) => s.type)).size, 10);
  for (const s of index)
    if (s.priorPractice) assert(index.some((t) => t.id === s.priorPractice && t.type === s.type));
  for (const key of Object.keys(recordings)) assert(audio.some((a) => a.required && key === a.id));
  for (const row of audio)
    Object.assign(row, {
      language: 'ar',
      availability: row.source ? 'CHECK_STUDIO' : 'MISSING',
      review: 'PENDING',
      published: false,
      format: 'WAV PCM16',
      rights: 'PENDING',
    });
  add(
    'vocabulary.json',
    Object.entries(pictures).map(([key, [arabic, file]]) => ({
      key,
      arabic,
      image: '/stitch/' + file + '.png',
      status: 'DRAFT',
      stages: media['/stitch/' + file + '.png'].uses,
    }))
  );
  add('sources.json', require('./sources.json'));
  add('runtime-inventory.json', require('../game-art/runtime.json').assets);
  add('index.json', index);
  add('recordings.json', audio);
  add('illustrations.json', media);
  add('review.json', review);
  if (out) {
    fs.mkdirSync(out, { recursive: true });
    assert.equal(fs.readdirSync(out).length, 0, 'Use an empty output directory');
    await require('./reviewer.cjs')(out, { index, review, audio, files, media });
    for (const [name, value] of Object.entries(files)) {
      const dest = path.join(out, name);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' });
    }
  }
  return { index, audio, review, media, files };
}
module.exports = { build, verify };
if (require.main === module)
  build(process.argv[2], process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3])) : {}).then(
    ({ index, audio, review, media }) =>
      console.log({
        stages: index.length,
        valid: index.filter((s) => !s.missing.length).length,
        items: review.length,
        required: audio.filter((a) => a.required).length,
        images: Object.keys(media).length,
      })
  );
