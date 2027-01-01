import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

// A preview owns its in-memory database, MFA authenticator directory and API
// rate limits. Isolate staff-heavy journeys instead of relaxing production limits.
const selected = process.argv.slice(2);
const batches = [];
const withMedia = !selected.length && Boolean(process.env.LIVEKIT_SERVER_BINARY);
if (selected.length) {
  batches.push(selected);
} else {
  const remaining = new Set(
    readdirSync('tests/browser', { recursive: true }).filter((path) => path.endsWith('.spec.ts'))
  );
  for (const group of [
    ['account-menu'],
    ['economy'],
    ['room'],
    // Authoring a published path and changing language must not alter homework fixtures.
    ['adventure'],
    ['engines'],
    ['content-library'],
    ['e2-finance'],
    ['e3-subscriptions'],
    ['e4-discounts'],
    ['global-language'],
    ['d4-0'],
    ['d4-1'],
    ['d4-2'],
    ['d4-3'],
    ['d4-0-ar'],
    ['d4-1-ar'],
    ['d4-2-ar'],
    ['d4-3-ar'],
    ['d3-teacher'],
    ['d3-teacher-ar'],
    ['d3-teacher-tasks'],
    ['d3-teacher-tasks-ar'],
    ['d2-localization'],
    ['d2-games'],
    ['d2-localization-ar'],
    ['d2-games-ar'],
    ['homework', 'session-materials'],
    ['admin-workspace', 'journey', 'role-workspaces'],
    ['academy-workflow', 'writing'],
    ['entry-feedback', 'whiteboard'],
    ['admin-theme-account', 'academy-conversation', 'notifications'],
    ['workspace-focus', 'admin-responsive'],
    ['academy', 'admin-session-details'],
    ['admin', 'reports', 'parent', 'lobby'],
    ['maintenance-recovery', 'phase3-workflow'],
  ]) {
    const specs = group.map((name) => name + '.spec.ts');
    for (const spec of specs) {
      if (!remaining.delete(spec)) throw new Error('Missing or duplicate browser spec: ' + spec);
    }
    batches.push(specs);
  }
  // When LiveKit is available, run the media spec once in its own server.
  // CI provides the binary separately in the test:classroom step.
  if (withMedia) {
    if (!remaining.delete('classroom.spec.ts')) throw new Error('Missing classroom spec');
    batches.push(['--classroom']);
  }
  // Include all other and future browser specs.
  if (remaining.size) batches.push([...remaining]);
}

for (const specs of batches) {
  const args = specs[0] === '--classroom' ? specs : ['--test', ...specs];
  console.log('Starting isolated preview for', specs.join(', '));
  const result = spawnSync(process.execPath, ['scripts/preview.mjs', ...args], {
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.signal) process.exit(1);
  if (result.status !== 0) process.exitCode = 1;
}
