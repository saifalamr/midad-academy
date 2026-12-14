import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { chromiumPath } from '../chromium.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const out = resolve('docs/product/phase8-batch-c-visuals');
await mkdir(out, { recursive: true });
await writeFile(
  '/tmp/phase8-c-tailwind.css',
  '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n'
);
execFileSync(
  resolve('node_modules/.bin/tailwindcss'),
  [
    '-c',
    'apps/web/tailwind.config.ts',
    '-i',
    '/tmp/phase8-c-tailwind.css',
    '-o',
    '/tmp/phase8-c-reference.css',
    '--content',
    'design/stitch/screens/teacher/p9-1[3-8]-*.html',
  ],
  { stdio: 'ignore' }
);
const browser = await chromium.launch({
  headless: true,
  executablePath: await chromiumPath(),
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const stamp = '2026-12-03T16:15:00Z';
const attempt = {
  id: 'writing1',
  version: 1,
  verdict: 'PENDING',
  feedback: 'موضع النقطة تحت حرف الجيم ممتاز، والالتزام بالسطر واضح جداً.',
  strokes: [
    [
      { x: 300, y: 150 },
      { x: 350, y: 180 },
      { x: 400, y: 140 },
    ],
  ],
  guidance: { score: 89 },
  submittedAt: stamp,
  reviewedAt: null,
  student: { user: { name: 'زيد بن طارق' } },
  task: { title: 'تقييم الخط', word: 'جَ — حَ', guides: [], mode: 'GUIDED', sessionId: 'session1' },
};
const rubric = {
  id: 'rubric1',
  title: 'تقييم المهارات الأربع',
  skills: [
    { key: 'reading', label: 'القراءة', options: ['مبتدئ', 'متوسط (يقرأ كلمات ثلاثية)', 'متقدم'] },
    { key: 'listening', label: 'الاستماع', options: ['مبتدئ', 'جيد جداً (يميز الحركات)'] },
    { key: 'speaking', label: 'التحدث والنطق', options: ['واضح مع تردد بسيط', 'طلاقة عالية'] },
    { key: 'writing', label: 'الكتابة', options: ['يكتب الحروف المنفصلة', 'يكتب كلمات كاملة'] },
  ],
  levels: ['المستوى 2 — تكوين الكلمات والحركات'],
};
const placement = {
  id: 'placement1',
  studentId: 'student1',
  status: 'SUBMITTED',
  recommendedLevel: rubric.levels[0],
  teacherNote:
    'كريم متحمس للتعلم ويميز معظم الحروف؛ نوصي بالبدء في المستوى الثاني لتقوية القراءة المتصلة.',
  skillRatings: {
    reading: rubric.skills[0].options[1],
    listening: rubric.skills[1].options[1],
    speaking: rubric.skills[2].options[0],
    writing: rubric.skills[3].options[0],
  },
  publishedAt: null,
  answers: [],
  student: { age: 7, user: { name: 'كريم محمود' } },
  slots: [{ id: 'slot1', startsAt: stamp }],
};
const slots = [
  {
    id: 'slot1',
    startsAt: stamp,
    durationMinutes: 45,
    student: placement.student,
    attempt: { id: 'placement1', status: 'SUBMITTED', recommendedLevel: null, publishedAt: null },
  },
  {
    id: 'slot2',
    startsAt: '2026-11-18T16:00:00Z',
    durationMinutes: 45,
    student: { age: 6, user: { name: 'جود فيصل' } },
    attempt: {
      id: 'placement2',
      status: 'REVIEWED',
      recommendedLevel: 'المستوى 2',
      publishedAt: '2026-11-18T16:50:00Z',
    },
  },
];
const progress = {
  student: {
    id: 'student1',
    level: 'المستوى 3 — أساسيات القراءة والنطق',
    user: { name: 'زيد بن طارق' },
  },
  progress: [
    {
      rule: {
        id: 'rule1',
        course: { title: 'أساسيات القراءة' },
        fromLevel: 'المستوى 3 — أساسيات القراءة والنطق',
        toLevel: 'المستوى 4 — القراءة السلسة',
        minCompletedLessons: 18,
        minAchievedSkills: 16,
        minPublishedReports: 10,
      },
      completedLessons: 18,
      achievedSkills: 16,
      publishedReports: 10,
    },
  ],
  recommendation:
    'أتقن زيد جميع مهارات المستوى الثالث باستثناء سرعته في كتابة بعض الكلمات، وهو جاهز للانتقال للمستوى الرابع.',
};
const session = {
  id: 'session1',
  title: 'نادي القراءة السلسة',
  scheduledAt: stamp,
  durationMinutes: 45,
  status: 'COMPLETED',
  course: { title: 'نادي القراءة السلسة', timeZone: 'Asia/Riyadh' },
  materials: [{ title: 'بطاقات الحركات' }],
  teacherGames: [{ game: { title: 'لعبة المدود' } }],
};
const attendance = {
  session,
  students: [
    {
      id: 'nora',
      name: 'نورة سعد',
      verifiedJoined: true,
      verifiedMinutes: 45,
      status: 'PRESENT',
      note: '',
    },
    {
      id: 'omar',
      name: 'عمر خالد',
      verifiedJoined: true,
      verifiedMinutes: 32,
      status: 'LATE',
      note: '',
    },
    {
      id: 'yousef',
      name: 'يوسف علي',
      verifiedJoined: false,
      verifiedMinutes: 0,
      status: 'ABSENT',
      note: '',
    },
  ],
};
const report = {
  session,
  student: {
    id: 'student1',
    name: 'زيد بن طارق',
    verifiedJoined: true,
    verifiedMinutes: 45,
    status: 'PRESENT',
    note: '',
  },
  report: {
    performance: 'EXCELLENT',
    participationCount: 3,
    homework: 'COMPLETED',
    note: 'أبدع زيد اليوم في قراءة الكلمات الثلاثية بالحركات الثلاث، وأسندنا له تمرين خط لحرف الجيم والحاء.',
    version: 1,
    publishedAt: null,
  },
  activities: ['بطاقات الحركات', 'لعبة المدود'],
  assignedGames: [],
  gameAttempts: [{ score: 92, maxScore: 100 }],
};
const screens = [
  ['p9-13-handwriting-assessment', '/teacher/handwriting/writing1'],
  ['p9-14-placement-assessment-schedule', '/teacher/placement'],
  ['p9-15-placement-assessment-workspace', '/teacher/placement/placement1'],
  ['p9-16-student-level-progression', '/teacher/students/student1/progression'],
  ['p9-17-attendance-management', '/teacher/attendance'],
  ['p9-18-lesson-report-evaluation', '/teacher/lesson-report/session1/student1'],
].filter(([id]) => !process.env.VISUAL_ONLY || id === process.env.VISUAL_ONLY);
const fonts =
  [400, 500, 600, 700]
    .map(
      (w) =>
        `@font-face {font-family:'IBM Plex Sans Arabic';font-style:normal;font-weight:${w};src:url('file://${resolve('node_modules/@fontsource/ibm-plex-sans-arabic/files', `ibm-plex-sans-arabic-arabic-${w}-normal.woff2`)}') format('woff2');}`
    )
    .join('') +
  `@font-face {font-family:'Material Symbols Outlined';src:url('file://${resolve('apps/web/public/fonts/material-symbols-outlined.ttf')}') format('truetype');}.material-symbols-outlined{font-family:'Material Symbols Outlined';font-weight:normal;font-style:normal;letter-spacing:normal;text-transform:none;}`;
async function setup(page, language = 'ar', dark = false) {
  await page.addInitScript(
    ({ language, dark }) => {
      localStorage.setItem('token', 'fixture');
      localStorage.setItem('midad-auth-language', language);
      localStorage.setItem('midad-home-theme', dark ? 'dark' : 'light');
    },
    { language, dark }
  );
  const mock = (url, data) => page.route(url, (r) => r.fulfill({ json: { data } }));
  await mock('**/api/auth/me', {
    id: 'teacher',
    name: 'أ. سارة المنصور',
    avatarUrl: '/stitch/teacher_sara_avatar.png',
    role: 'TEACHER',
  });
  await mock('**/api/teacher/batch-c/writing/writing1', attempt);
  await mock('**/api/teacher/batch-c/placements/placement1', { attempt: placement, rubric });
  await mock('**/api/teacher/batch-c/placements', { slots, attempts: [] });
  await mock('**/api/teacher/batch-c/progression/student1', progress);
  await mock('**/api/teacher/batch-c/sessions/session1/attendance', attendance);
  await mock('**/api/teacher/batch-c/sessions/session1/report/student1', report);
  await mock('**/api/teacher/batch-c/sessions', [session]);
}
const rows = [];
if (!process.env.RESPONSIVE_ONLY)
  for (const [id, path] of screens)
    for (const width of [390, 1024]) {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        deviceScaleFactor: 1,
        locale: 'ar',
        timezoneId: 'Asia/Riyadh',
      });
      const ref = await context.newPage();
      await ref.route('https://cdn.tailwindcss.com/**', (r) => r.abort());
      await ref.route('https://fonts.googleapis.com/**', (r) => r.abort());
      await ref.goto(`file://${resolve('design/stitch/screens/teacher', `${id}.html`)}`, {
        waitUntil: 'domcontentloaded',
      });
      await ref.addStyleTag({ path: '/tmp/phase8-c-reference.css' });
      await ref.addStyleTag({ content: fonts });
      await ref.evaluate(async () => document.fonts.ready);
      const page = await context.newPage();
      await setup(page);
      await page.goto(`http://127.0.0.1:3000${path}`, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
      });
      await page.locator('.teacher-stitch').waitFor();
      await page.waitForTimeout(500);
      await page.evaluate(async () => document.fonts.ready);
      await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
      // Align only dynamic reference text to the controlled fixture; never change source HTML.
      if (id === 'p9-13-handwriting-assessment')
        await ref.evaluate(() => {
          const badge = document.querySelector('header span.tabular-nums');
          if (badge) badge.textContent = 'مؤشر آلي استرشادي';
        });
      if (id === 'p9-14-placement-assessment-schedule') {
        const values = await page
          .locator('main article')
          .evaluateAll((cards) =>
            cards.map((c) => ({
              badges: [
                ...c.querySelectorAll('span.rounded-full,span.text-light-on-surface-variant'),
              ].map((x) => x.textContent),
              description: c.querySelector('p')?.textContent,
            }))
          );
        await ref.evaluate((values) => {
          document.querySelectorAll('main article').forEach((card, i) => {
            const badges = card.querySelectorAll(
              'span.rounded-full,span.text-light-on-surface-variant'
            );
            badges.forEach((el, j) => {
              if (values[i]?.badges[j]) el.textContent = values[i].badges[j];
            });
            const desc = card.querySelector('p');
            if (desc && values[i]?.description) desc.textContent = values[i].description;
          });
        }, values);
      }
      if (id === 'p9-16-student-level-progression')
        await ref.evaluate(() => {
          const badge = document.querySelector('main section > div span.rounded-full');
          if (badge) badge.textContent = 'الدروس المكتملة: 18';
          const cards = document.querySelectorAll('main section .grid > div');
          const labels = ['الدروس المكتملة', 'المهارات المتقنة', 'المستوى المقترح'];
          const values = ['18 / 18', '16 / 16', 'المستوى 4 — القراءة السلسة'];
          cards.forEach((card, i) => {
            const label = card.querySelector('span'),
              value = card.querySelector('p');
            if (label) label.textContent = labels[i];
            if (value) value.textContent = values[i];
          });
        });
      if (id === 'p9-18-lesson-report-evaluation')
        await ref.evaluate(() => {
          const metric = document.querySelectorAll('main section:first-child p');
          if (metric[2]) metric[2].textContent = '3';
        });
      const refPath = `${out}/${id}-${width}-reference.png`,
        appPath = `${out}/${id}-${width}-implementation.png`;
      await ref.screenshot({ path: refPath, fullPage: true });
      await page.screenshot({ path: appPath, fullPage: true });
      const a = sharp(await readFile(refPath)),
        b = sharp(await readFile(appPath));
      const am = await a.metadata(),
        bm = await b.metadata(),
        h = Math.min(am.height, bm.height);
      const ar = await a
          .extract({ left: 0, top: 0, width, height: h })
          .removeAlpha()
          .raw()
          .toBuffer(),
        br = await b.extract({ left: 0, top: 0, width, height: h }).removeAlpha().raw().toBuffer();
      let sum = 0;
      for (let i = 0; i < ar.length; i++) sum += Math.abs(ar[i] - br[i]);
      const mae = +(sum / ar.length).toFixed(2);
      await sharp({ create: { width: width * 2, height: h, channels: 3, background: '#fff' } })
        .composite([
          {
            input: await a.extract({ left: 0, top: 0, width, height: h }).png().toBuffer(),
            left: 0,
            top: 0,
          },
          {
            input: await b.extract({ left: 0, top: 0, width, height: h }).png().toBuffer(),
            left: width,
            top: 0,
          },
        ])
        .webp({ quality: 80 })
        .toFile(`${out}/${id}-${width}-comparison.webp`);
      rows.push({ id, width, mae, referenceHeight: am.height, implementationHeight: bm.height });
      console.log(`${id} ${width}: ${mae} height ${am.height}/${bm.height}`);
      await context.close();
    }
if (rows.length) await writeFile(`${out}/metrics.json`, JSON.stringify(rows, null, 2));
const responsive = [];
for (const [id, path] of screens)
  for (const [width, language, dark] of [
    [320, 'ar', false],
    [768, 'en', true],
    [1440, 'ar', false],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height: 900 },
      locale: language,
    });
    const page = await context.newPage();
    await setup(page, language, dark);
    await page.goto(`http://127.0.0.1:3000${path}`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.locator('.teacher-stitch').waitFor();
    await page.waitForTimeout(300);
    const result = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      dir: document.querySelector('.teacher-stitch')?.getAttribute('dir'),
      dark: document.documentElement.dataset.midadTheme === 'dark',
      visible: !!document.querySelector('main'),
    }));
    responsive.push({ id, width, language, requestedDark: dark, ...result });
    await context.close();
  }
await writeFile(`${out}/responsive.json`, JSON.stringify(responsive, null, 2));
console.log(
  `Responsive ${responsive.length}: ${responsive.filter((x) => x.overflow || !x.visible || x.dir !== (x.language === 'en' ? 'ltr' : 'rtl') || x.dark !== x.requestedDark).length} issues`
);
await browser.close();
