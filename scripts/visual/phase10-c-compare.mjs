import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { chromiumPath } from '../chromium.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const out = resolve('docs/product/phase10-batch-c-visuals');
await mkdir(out, { recursive: true });
const css = resolve('/tmp/phase10-c-reference.css');
await writeFile(
  '/tmp/phase10-c-input.css',
  '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n'
);
execFileSync(resolve('node_modules/.bin/tailwindcss'), [
  '-c',
  'apps/web/tailwind.config.ts',
  '-i',
  '/tmp/phase10-c-input.css',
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
  ['18', 'game-city-mgmt', 'game-city'],
  ['19', 'game-content-builder', 'game-builder'],
  ['20', 'gamification-mgmt', 'gamification'],
  ['21', 'rewards-store-mgmt', 'store'],
  ['22', 'virtual-pet-mgmt', 'pets'],
];
const fixture = {
  worlds: [
    {
      id: 'w1',
      slug: 'letters',
      title: 'مملكة الحروف',
      description: 'عالم تعليمي',
      sortOrder: 0,
      allowedLevels: ['beginner'],
      publishedAt: '2027-01-01',
      courses: [{ courseId: 'c1' }],
      _count: { games: 12 },
    },
    {
      id: 'w2',
      slug: 'words',
      title: 'غابة الكلمات',
      description: 'عالم الكلمات',
      sortOrder: 1,
      allowedLevels: ['beginner'],
      publishedAt: '2027-01-01',
      courses: [{ courseId: 'c1' }],
      _count: { games: 9 },
    },
    {
      id: 'w3',
      slug: 'reading',
      title: 'قلعة القراءة',
      description: 'القراءة',
      sortOrder: 2,
      allowedLevels: ['beginner'],
      publishedAt: '2027-01-01',
      courses: [{ courseId: 'c1' }],
      _count: { games: 8 },
    },
  ],
  courses: [{ id: 'c1', title: 'التأسيس الصوتي', level: 'beginner' }],
  games: [
    {
      id: 'g1',
      worldId: 'w1',
      title: 'صائد حرف الضاد',
      type: 'LETTER_RECOGNITION',
      description: 'تعرف الحروف',
      difficulty: 'المستوى 1',
      instructions: 'اختر الحرف',
      instructionAudioUrl: 'https://example.test/audio-1.mp3',
      versions: [
        {
          version: 1,
          publishedAt: '2027-01-01',
          rewardXp: 40,
          rewardCoins: 15,
          rewardCoursePoints: 0,
          content: { type: 'LETTER_RECOGNITION', items: [] },
        },
      ],
      _count: { assignments: 1 },
    },
  ],
  audio: [
    { id: 'a1', label: 'الضاد', url: 'https://example.test/audio-1.mp3', verifiedAt: '2027-01-01' },
    { id: 'a2', label: 'الأرض', url: 'https://example.test/audio-2.mp3', verifiedAt: '2027-01-01' },
    { id: 'a3', label: 'ضوء', url: 'https://example.test/audio-3.mp3', verifiedAt: '2027-01-01' },
  ],
  challenges: [
    {
      id: 'ch1',
      title: 'تحدي الحروف اليومي',
      description: 'تعلم الحروف',
      cadence: 'DAILY',
      metric: 'GAMES_COMPLETED',
      target: 3,
      worldId: 'w1',
      rewardRuleEvent: null,
      activeFrom: '2027-01-01',
      activeUntil: '2027-12-31',
      publishedAt: '2027-01-01',
    },
  ],
  settings: { timeZone: 'Europe/Istanbul' },
  rules: [
    { event: 'game_complete', xp: 20, coins: 10, coursePoints: 5, enabled: true },
    { event: 'lesson_completed', xp: 15, coins: 5, coursePoints: 3, enabled: true },
  ],
  items: [
    {
      id: 'i1',
      kind: 'FRAME',
      name: 'إطار التاج الذهبي',
      description: 'إطار',
      imageUrl: null,
      priceCoins: 350,
      allowedLevels: [],
      published: true,
      cosmeticItemId: null,
      _count: { purchases: 418 },
    },
    {
      id: 'i2',
      kind: 'NAME_EFFECT',
      name: 'تأثير اسم الألعاب النارية',
      description: 'تأثير',
      imageUrl: null,
      priceCoins: 600,
      allowedLevels: [],
      published: true,
      cosmeticItemId: null,
      _count: { purchases: 192 },
    },
    {
      id: 'i3',
      kind: 'BACKGROUND',
      name: 'خلفية واحة النخيل',
      description: 'خلفية',
      imageUrl: null,
      priceCoins: 280,
      allowedLevels: [],
      published: true,
      cosmeticItemId: null,
      _count: { purchases: 524 },
    },
  ],
  pets: [
    {
      id: 'p1',
      name: 'البومة الحكيمة (مداد)',
      description: 'مرافق',
      imageUrl: '/stitch/pet.png',
      habitatUrl: null,
      starterEligible: true,
      published: true,
      storeItemId: null,
      stages: [{ stage: 2 }, { stage: 3 }, { stage: 4 }, { stage: 5 }],
      _count: { studentPets: 1840 },
    },
    {
      id: 'p2',
      name: 'غزال الواحة',
      description: 'مرافق',
      imageUrl: '/stitch/pet.png',
      habitatUrl: null,
      starterEligible: false,
      published: true,
      storeItemId: 'i2',
      stages: [{ stage: 2 }, { stage: 3 }, { stage: 4 }, { stage: 5 }],
      _count: { studentPets: 612 },
    },
  ],
  cards: [],
  ranks: [
    { id: 'r1', name: 'مستكشف مبتدئ', description: '', minimumXp: 0, published: true },
    { id: 'r2', name: 'قارئ واثق', description: '', minimumXp: 1000, published: true },
  ],
  cosmetics: [],
  badges: [],
};
fixture.worlds.push(
  {
    ...fixture.worlds[0],
    id: 'w4',
    slug: 'listening',
    title: 'جزيرة الاستماع',
    sortOrder: 3,
    _count: { games: 7 },
  },
  {
    ...fixture.worlds[0],
    id: 'w5',
    slug: 'writing',
    title: 'أكاديمية الكتابة',
    sortOrder: 4,
    _count: { games: 6 },
  },
  {
    ...fixture.worlds[0],
    id: 'w6',
    slug: 'challenges',
    title: 'ساحة التحديات',
    sortOrder: 5,
    _count: { games: 5 },
  }
);
fixture.pets.push({
  ...fixture.pets[1],
  id: 'p3',
  name: 'صقر الفصاحة',
  _count: { studentPets: 305 },
});
fixture.ranks.push(
  { id: 'r3', name: 'فارس الفصاحة', description: '', minimumXp: 3000, published: true },
  { id: 'r4', name: 'نجم مداد الذهبي', description: '', minimumXp: 7000, published: true }
);
const errors = [],
  results = [],
  responsive = [],
  interactions = [];
for (const width of [390, 1024]) {
  const context = await browser.newContext({
    viewport: { width, height: 1024 },
    deviceScaleFactor: 1,
  });
  await context.addInitScript(() => localStorage.setItem('token', 'cookie'));
  await context.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    const data =
      path === '/api/auth/me'
        ? { id: 'admin1', name: 'أ. نورة العلي', role: 'ADMIN' }
        : path === '/api/admin/batch-c/overview'
          ? fixture
          : null;
    return route.fulfill({
      status: data ? 200 : 404,
      contentType: 'application/json',
      body: JSON.stringify(data ? { data } : { error: 'unmocked' }),
    });
  });
  for (const [number, name, screen] of screens) {
    const ref = await context.newPage();
    await ref.goto(`file://${resolve(`design/stitch/screens/admin/p11-${number}-${name}.html`)}`);
    await ref.addStyleTag({ path: css });
    await ref.addStyleTag({
      content: `@font-face{font-family:'Material Symbols Outlined';src:url('file://${resolve('apps/web/public/fonts/material-symbols-outlined.ttf')}')} .material-symbols-outlined{font-family:'Material Symbols Outlined'!important;font-feature-settings:'liga';width:1em;display:inline-block;overflow:hidden;white-space:nowrap}`,
    });
    await ref.evaluate(() => document.fonts.ready);
    const refPath = resolve(out, `p11-${number}-reference-${width}.png`);
    await ref.screenshot({ path: refPath });
    const impl = await context.newPage();
    impl.on('pageerror', (e) => errors.push(`${name}/${width}: ${e.message}`));
    await impl.goto(`http://127.0.0.1:3006/admin?screen=${screen}`);
    await impl
      .getByRole('heading', { name: new RegExp('إدارة|منشئ') })
      .first()
      .waitFor();
    await impl.evaluate(() => document.fonts.ready);
    const implPath = resolve(out, `p11-${number}-implementation-${width}.png`);
    await impl.screenshot({ path: implPath });
    const box = async (page) =>
      page.evaluate(() => ({
        headingY: Math.round(document.querySelector('h1')?.getBoundingClientRect().y || 0),
        mainWidth: Math.round(document.querySelector('main')?.getBoundingClientRect().width || 0),
        overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
      }));
    const refBox = await box(ref),
      implBox = await box(impl);
    const a = await sharp(refPath)
        .extract({ left: 0, top: 0, width, height: 1024 })
        .raw()
        .toBuffer(),
      b = await sharp(implPath).extract({ left: 0, top: 0, width, height: 1024 }).raw().toBuffer();
    let total = 0;
    for (let i = 0; i < a.length; i++) total += Math.abs(a[i] - b[i]);
    results.push({
      screen: `p11-${number}`,
      width,
      reference: refBox,
      implementation: implBox,
      meanAbsoluteDifference: Number((total / a.length).toFixed(2)),
      note: 'Static Stitch sample records and controlled API fixture are not identical.',
    });
    await impl.locator('header button').first().click();
    interactions.push({
      screen: `p11-${number}`,
      width,
      createDialogOpened: await impl.locator('.fixed.inset-0').isVisible(),
    });
    await ref.close();
    await impl.close();
  }
  await context.close();
}
for (const width of [320, 1440]) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  await context.addInitScript(() => localStorage.setItem('token', 'cookie'));
  await context.route('**/api/**', (route) =>
    route.fulfill({ contentType: 'application/json', body: JSON.stringify({ data: fixture }) })
  );
  for (const [number, , screen] of screens) {
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`${number}/${width}: ${e.message}`));
    await page.goto(`http://127.0.0.1:3006/admin?screen=${screen}`);
    responsive.push({
      screen: `p11-${number}`,
      width,
      overflow: await page.evaluate(() =>
        Math.max(0, document.documentElement.scrollWidth - innerWidth)
      ),
    });
    await page.close();
  }
  await context.close();
}
await browser.close();
await writeFile(
  resolve(out, 'measurements.json'),
  JSON.stringify({ results, responsive, interactions, errors }, null, 2)
);
console.log(
  JSON.stringify({
    results: results.map(
      ({ screen, width, meanAbsoluteDifference, reference, implementation }) => ({
        screen,
        width,
        meanAbsoluteDifference,
        headingDelta: implementation.headingY - reference.headingY,
        mainWidthDelta: implementation.mainWidth - reference.mainWidth,
        overflow: implementation.overflow,
      })
    ),
    responsive,
    interactions,
    errors,
  })
);
