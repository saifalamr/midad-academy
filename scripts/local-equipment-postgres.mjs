// Only an opt-in disposable local cluster, never the application DATABASE_URL.
import { spawnSync } from 'node:child_process';
import { statSync, realpathSync } from 'node:fs';
import { strict as assert } from 'node:assert';
const dir = '/tmp/e756pg/socket';
assert.equal(realpathSync(dir), dir);
assert.equal(statSync(dir).uid, process.getuid());
assert.equal(statSync(dir).mode & 0o077, 0);
assert(statSync(dir + '/.s.PGSQL.55476').isSocket());
const pattern =
  'Phase 6 Batch A serializes|Phase 6 Batch D claims|adventurer initialization|Pet layers require|Local pet repurchase|E754 stale|E755 private|E756';
const child = spawnSync(
  process.execPath,
  [
    '--env-file=.env.preview',
    '--import',
    'tsx',
    '--test',
    '--test-name-pattern=' + pattern,
    'tests/api.test.ts',
  ],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      MIDAD_LOCAL_PG_TEST: 'socket-55476',
      DATABASE_URL:
        'postgresql://midad@localhost:55476/postgres?host=/tmp/e756pg/socket&connection_limit=12',
    },
  }
);
process.exitCode = child.status ?? 1;
