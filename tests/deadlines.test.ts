import { test } from 'node:test';
import assert from 'node:assert/strict';
import { academyInstant, classify } from '../apps/api/src/lib/deadline';

test('E5 academy calendar end and exact time across DST', () => {
  const zone = 'America/New_York';
  assert.equal(academyInstant('2026-03-08', zone).toISOString(), '2026-03-09T03:59:59.999Z');
  assert.equal(academyInstant('2026-11-01', zone).toISOString(), '2026-11-02T04:59:59.999Z');
  assert.equal(
    academyInstant('2026-02-12T00:01', 'Asia/Kathmandu').toISOString(),
    '2026-02-11T18:16:00.000Z'
  );
  for (const invalid of ['2026-03-08T02:30', '2026-11-01T01:15', '2026-02-30T09:00'])
    assert.throws(() => academyInstant(invalid, zone));
});
test('E5 inclusive cutoff, late policy and unrestricted homework', () => {
  const dueAt = new Date(100);
  assert.equal(classify({ dueAt, latePolicy: 'REJECT' }, dueAt), false);
  assert.throws(() => classify({ dueAt, latePolicy: 'REJECT' }, new Date(101)));
  assert.equal(classify({ dueAt, latePolicy: 'ACCEPT' }, new Date(101)), true);
  assert.equal(classify({ dueAt: null, latePolicy: 'REJECT' }, new Date()), false);
});
