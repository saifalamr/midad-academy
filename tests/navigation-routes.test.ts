import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';

const root = 'apps/web/src/components';
const modern = ['admin', 'teacher', 'student-stitch', 'parent-stitch'].flatMap(directory =>
  readdirSync(`${root}/${directory}`).filter(name => name.endsWith('.tsx')).map(name => `${directory}/${name}`)
).concat('ClassroomHandwritingPanel.tsx');

test('modern role navigation contains no normal legacy entry points', () => {
  const forbidden = [/\/admin\/legacy/, /\/student\/homework\/legacy/, /\/parent\/workspace/, /\/academy\?view=/, /\/placement\/manage/, /href="\/account"/, /href=\{`\/courses\//, /router\.push\(`\/sessions\//];
  for (const file of modern) {
    const source = readFileSync(`${root}/${file}`, 'utf8');
    for (const pattern of forbidden) assert.doesNotMatch(source, pattern, `${file}: ${pattern}`);
  }
});

test('repaired nested role destinations exist', () => {
  for (const path of [
    'teacher/sessions/[sessionId]/materials', 'teacher/sessions/[sessionId]/writing', 'teacher/writing/[taskId]',
    'student/lessons/[contentId]', 'student/homework', 'parent/calendar', 'parent/observation', 'admin',
  ]) assert.ok(existsSync(`apps/web/src/app/(dashboard)/${path}/page.tsx`), path);
});
