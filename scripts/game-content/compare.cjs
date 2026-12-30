// Compare with staff-exported, individual Studio documents. No connection or write.
const fs = require('node:fs');
const { manifest, validateGame } = require('../../apps/api/src/lib/studio.ts');
const { build } = require('./package.cjs');
function signature(item) {
  // Keep Arabic diacritics, variant spellings, image semantics and audio distinctions.
  return JSON.stringify([
    item.prompt,
    item.options?.map((o) => [o.label, o.imageUrl, o.audioUrl]).sort(),
    item.tokens?.map((t) => t.text).sort(),
    item.pairs?.map((p) => [p.word ?? p.front, p.back, p.imageUrl]).sort(),
    item.imageUrl,
    item.promptAudioUrl,
  ]);
}
function compare(pack, exports) {
  const matches = [];
  for (const raw of exports) {
    const source = manifest.parse(raw);
    if (!['CONFIG', 'ACTIVITY'].includes(source.kind))
      throw Error('Use Studio CONFIG or ACTIVITY documents');
    const prior = validateGame(source.payload);
    const signatures = new Set(prior.items.map(signature));
    for (const candidate of pack.index) {
      const proposed = pack.files[candidate.file];
      const key = source.metadata.importKey === proposed.metadata.importKey;
      const items = proposed.payload.items
        .filter((i) => signatures.has(signature(i)))
        .map((i) => i.id);
      const objective = source.metadata.objective === candidate.objective;
      if (key || items.length || objective)
        matches.push({ candidate: candidate.id, source: source.title, key, objective, items });
    }
  }
  return matches;
}
module.exports = compare;
if (require.main === module) {
  const paths = process.argv.slice(2);
  if (!paths.length || paths.length > 100)
    throw Error('Pass 1 to 100 private Studio manifest paths');
  const docs = paths.map((name) => {
    const st = fs.statSync(name);
    if (!st.isFile() || st.size > 524288)
      throw Error('Expected an individual Studio document up to 512 KiB');
    return JSON.parse(fs.readFileSync(name, 'utf8'));
  });
  build().then((pack) => {
    const matches = compare(pack, docs);
    console.log(JSON.stringify({ examined: docs.length, matches }, null, 2));
    if (matches.length) process.exitCode = 2;
  });
}
