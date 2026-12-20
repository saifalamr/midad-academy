import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { chromiumPath } from '../chromium.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const out = resolve('docs/product/phase10-batch-b-visuals');
await mkdir(out, { recursive: true });
const css = resolve('/tmp/phase10-b-reference.css');
await writeFile(
  '/tmp/phase10-b-input.css',
  '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n'
);
execFileSync(resolve('node_modules/.bin/tailwindcss'), [
  '-c',
  'apps/web/tailwind.config.ts',
  '-i',
  '/tmp/phase10-b-input.css',
  '-o',
  css,
  '--content',
  'design/stitch/screens/admin/p11-*.html',
]);
const browser = await chromium.launch({
  headless: true,
  executablePath: await chromiumPath(),
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const screens = [
  ['08', 'curriculum-mgmt', 'curricula'],
  ['09', 'curriculum-builder', 'curriculum-builder&id=p1'],
  ['10', 'content-management', 'content'],
  ['11', 'course-management', 'courses'],
  ['12', 'course-builder', 'course-builder'],
  ['13', 'enrollment-mgmt', 'applications'],
  ['14', 'academy-scheduling', 'scheduling'],
  ['15', 'classroom-mgmt', 'classrooms'],
  ['16', 'placement-mgmt', 'placement'],
  ['17', 'placement-builder', 'placement-builder'],
];
const user = { id: 'admin1', name: 'أ. نورة العلي', role: 'ADMIN' };
const program = {
  id: 'p1',
  title: 'برنامج التأسيس الصوتي',
  description: 'برنامج تعليمي',
  audience: 'ARABIC_SPEAKERS',
  status: 'PUBLISHED',
  nodes: [
    {
      id: 'n1',
      programId: 'p1',
      parentId: null,
      kind: 'LEVEL',
      title: 'المستوى 2: الحروف بالحركات',
      description: '',
      position: 0,
    },
    {
      id: 'n2',
      programId: 'p1',
      parentId: 'n1',
      kind: 'UNIT',
      title: 'الحركات الثلاث',
      description: '',
      position: 0,
    },
    {
      id: 'n3',
      programId: 'p1',
      parentId: 'n2',
      kind: 'LESSON',
      title: 'الدرس 1: الفتحة والكسرة والضمة',
      description: '',
      position: 0,
    },
    {
      id: 'n4',
      programId: 'p1',
      parentId: null,
      kind: 'LEVEL',
      title: 'المستوى 3: المدود والتنوين',
      description: '',
      position: 1,
    },
    {
      id: 'n5',
      programId: 'p1',
      parentId: 'n2',
      kind: 'LESSON',
      title: 'الدرس 2: كتابة الحروف بالحركات',
      description: '',
      position: 1,
    },
  ],
  _count: { courses: 1 },
};
const course = {
  id: 'c1',
  title: 'التأسيس الصوتي والخط',
  description: 'دورة تعليمية لتنمية مهارات اللغة العربية',
  teacherId: 't1',
  level: 'المستوى 2',
  ageGroup: '8–10',
  format: 'INDIVIDUAL',
  maxStudents: 15,
  price: 650,
  currency: 'SAR',
  month: '2027-01',
  timeZone: 'Europe/Istanbul',
  billingPeriod: 'MONTHLY',
  onlinePaymentEnabled: false,
  bankTransferEnabled: false,
  bankTransferInstructions: '',
  publicationStatus: 'PUBLISHED',
  curriculumId: 'p1',
  curriculum: { title: program.title },
  teacher: { user: { name: 'أ. سارة المنصور' } },
  _count: { enrollments: 12, classSessions: 2 },
  progressionRules: [],
};
const fixture = {
  programs: [program],
  assets: [
    {
      id: 'a1',
      title: 'بطاقات الحركات الثلاث',
      description: 'مادة تعليمية معتمدة',
      type: 'IMAGE',
      url: 'https://example.test/asset.png',
      approved: true,
    },
  ],
  courses: [course],
  applications: [
    {
      id: 'ap1',
      version: 1,
      status: 'PENDING',
      studentId: 'st1',
      courseId: 'c1',
      needsAssessment: false,
      student: { user: { name: 'ريان السبيعي' } },
      parent: { user: { name: 'طارق السبيعي' } },
      course: { title: course.title },
      createdAt: '2027-01-01T10:00:00.000Z',
      updatedAt: '2027-01-02T10:00:00.000Z',
    },
  ],
  sessions: [
    {
      id: 's1',
      title: 'التأسيس الصوتي والخط — ريان السبيعي',
      courseId: 'c1',
      teacherId: 't1',
      scheduledAt: '2027-01-04T16:00:00.000Z',
      durationMinutes: 60,
      status: 'LIVE',
      updatedAt: '2027-01-01T00:00:00.000Z',
      course: { title: course.title },
      teacher: { user: { name: 'أ. سارة المنصور' } },
    },
  ],
  questions: [
    {
      id: 'q1',
      prompt: 'اختر الحرف الصحيح',
      stimulus: 'ب',
      choices: ['ب', 'ت'],
      position: 0,
      active: true,
    },
  ],
  rubrics: [
    {
      id: 'r1',
      title: 'معيار التأسيس',
      skills: [
        { key: 'letters', label: 'تمييز الحروف والأصوات', options: ['مبتدئ', 'متقدم'] },
        { key: 'words', label: 'تركيب الكلمات والحركات', options: ['مبتدئ', 'متقدم'] },
        { key: 'reading', label: 'الفهم القرائي المبكر', options: ['مبتدئ', 'متقدم'] },
      ],
      levels: ['المستوى 1 (التأسيسي)', 'المستوى 2 (الانطلاق)', 'المستوى 3 (الطلاقة المبكرة)'],
      weights: { letters: 30, words: 40, reading: 30 },
      thresholds: {
        'المستوى 1 (التأسيسي)': 0,
        'المستوى 2 (الانطلاق)': 46,
        'المستوى 3 (الطلاقة المبكرة)': 76,
      },
      active: true,
    },
  ],
  attempts: [
    {
      id: 'at1',
      status: 'REVIEWED',
      recommendedLevel: 'المستوى 2',
      student: { age: 8, user: { name: 'ريان السبيعي' } },
      assignedTeacher: { user: { name: 'أ. سارة المنصور' } },
    },
  ],
  teachers: [{ id: 't1', user: { name: 'أ. سارة المنصور' } }],
  students: [{ id: 'st1', user: { name: 'ريان السبيعي' } }],
  games: [],
};
fixture.courses.push({
  ...course,
  id: 'c2',
  title: 'نادي القراءة السلسة',
  level: 'المستوى 4',
  format: 'GROUP',
  maxStudents: 16,
  price: 420,
  teacher: { user: { name: 'أ. عمر القحطاني' } },
  _count: { enrollments: 16, classSessions: 1 },
});
fixture.assets.push(
  {
    id: 'a2',
    title: 'تسجيلات مخارج الحروف',
    description: 'مادة صوتية معتمدة',
    type: 'VIDEO',
    url: 'https://example.test/audio.mp4',
    approved: true,
  },
  {
    id: 'a3',
    title: 'كراسة خط النسخ للمبتدئين',
    description: 'كراسة تمارين',
    type: 'PDF',
    url: 'https://example.test/book.pdf',
    approved: true,
  }
);
fixture.sessions.push(
  {
    ...fixture.sessions[0],
    id: 's2',
    title: 'نادي القراءة السلسة — المستوى 4',
    courseId: 'c2',
    scheduledAt: '2027-01-04T17:00:00.000Z',
    status: 'LIVE',
    course: { title: 'نادي القراءة السلسة' },
    teacher: { user: { name: 'أ. عمر القحطاني' } },
  },
  {
    ...fixture.sessions[0],
    id: 's3',
    title: 'تقييم تحديد مستوى — طارق العمري',
    scheduledAt: '2027-01-04T18:00:00.000Z',
    status: 'SCHEDULED',
  }
);
const results = [],
  interactions = [],
  errors = [];
for (const width of [390, 1024]) {
  const context = await browser.newContext({
    viewport: { width, height: 1024 },
    deviceScaleFactor: 1,
  });
  await context.addInitScript(() => localStorage.setItem('token', 'cookie'));
  await context.route('**/api/**', (route) => {
    const p = new URL(route.request().url()).pathname;
    const data = p === '/api/auth/me' ? user : p === '/api/admin/batch-b/overview' ? fixture : null;
    return route.fulfill({
      status: data ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(data ? { data } : { error: 'unmocked' }),
    });
  });
  for (const [number, name, screen] of screens) {
    const reference = await context.newPage();
    await reference.goto(
      `file://${resolve(`design/stitch/screens/admin/p11-${number}-${name}.html`)}`
    );
    await reference.addStyleTag({ path: css });
    await reference.addStyleTag({
      content: `@font-face{font-family:'Material Symbols Outlined';src:url('file://${resolve('apps/web/public/fonts/material-symbols-outlined.ttf')}')} .material-symbols-outlined{font-family:'Material Symbols Outlined'!important;font-feature-settings:'liga';width:1em;display:inline-block;overflow:hidden;white-space:nowrap}`,
    });
    await reference.evaluate(() => document.fonts.ready);
    const refPath = resolve(out, `p11-${number}-reference-${width}.png`);
    await reference.screenshot({ path: refPath, fullPage: true });
    const impl = await context.newPage();
    impl.on('pageerror', (e) => errors.push(`${name}/${width}: ${e.message}`));
    await impl.goto(`http://127.0.0.1:3005/admin?screen=${screen}`);
    await impl.waitForSelector('main h1', { timeout: 20000 });
    await impl.waitForTimeout(250);
    await impl.evaluate(() => document.fonts.ready);
    await impl.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
    const impPath = resolve(out, `p11-${number}-implementation-${width}.png`);
    await impl.screenshot({ path: impPath, fullPage: true });
    const metric = () => ({
      title: document.querySelector('h1')?.textContent,
      headingY: Math.round(document.querySelector('h1')?.getBoundingClientRect().y || 0),
      mainWidth: Math.round(document.querySelector('main')?.getBoundingClientRect().width || 0),
      overflow: document.documentElement.scrollWidth - innerWidth,
    });
    const [ref, implementation] = await Promise.all([
      reference.evaluate(metric),
      impl.evaluate(metric),
    ]);
    const [rawA, rawB] = await Promise.all([
      sharp(refPath).extract({ left: 0, top: 0, width, height: 1024 }).raw().toBuffer(),
      sharp(impPath).extract({ left: 0, top: 0, width, height: 1024 }).raw().toBuffer(),
    ]);
    let sum = 0;
    for (let i = 0; i < rawA.length; i++) sum += Math.abs(rawA[i] - rawB[i]);
    const meanAbsoluteDifference = Number((sum / rawA.length).toFixed(2));
    results.push({
      screen: `p11-${number}`,
      width,
      ref,
      implementation,
      headingDelta: implementation.headingY - ref.headingY,
      mainWidthDelta: implementation.mainWidth - ref.mainWidth,
      meanAbsoluteDifference,
      comparisonNote:
        'Static Stitch sample data differs from browser fixture; pixel value includes content differences.',
    });
    if (width === 390) {
      const actions = {
        '08': 'برنامج تعليمي جديد',
        '09': 'إضافة عنصر',
        10: 'رفع مادة تعليمية',
        13: 'تسجيل مباشر',
        14: 'جدولة حصة',
        17: 'إضافة قسم',
      };
      const action = actions[number];
      if (action) {
        await impl
          .getByRole('button', { name: new RegExp(action) })
          .first()
          .click();
        const opened = await impl.locator('[role="dialog"]').isVisible();
        interactions.push({ screen: `p11-${number}`, action, opened });
        if (!opened) errors.push(`Interaction failed for p11-${number}: ${action}`);
      }
    }
    await reference.close();
    await impl.close();
  }
  await context.close();
}
const responsive = [];
for (const width of [320, 1440]) {
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    deviceScaleFactor: 1,
  });
  await context.addInitScript(() => localStorage.setItem('token', 'cookie'));
  await context.route('**/api/**', (route) => {
    const p = new URL(route.request().url()).pathname;
    const data = p === '/api/auth/me' ? user : p === '/api/admin/batch-b/overview' ? fixture : null;
    return route.fulfill({
      status: data ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(data ? { data } : { error: 'unmocked' }),
    });
  });
  for (const [number, , screen] of screens) {
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`${number}/${width}: ${e.message}`));
    await page.goto(`http://127.0.0.1:3005/admin?screen=${screen}`);
    await page.waitForSelector('main h1');
    for (const theme of ['light', 'dark']) {
      await page.evaluate(
        (theme) => document.documentElement.setAttribute('data-midad-theme', theme),
        theme
      );
      responsive.push({
        screen: `p11-${number}`,
        width,
        theme,
        overflow: await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      });
    }
    await page.close();
  }
  await context.close();
}
await browser.close();
await writeFile(
  resolve(out, 'measurements.json'),
  JSON.stringify({ results, responsive, interactions, errors }, null, 2)
);
console.log(JSON.stringify({ results, responsive, interactions, errors }));
if (
  errors.length ||
  results.some((r) => r.implementation.overflow > 0) ||
  responsive.some((r) => r.overflow > 0)
)
  process.exitCode = 1;
