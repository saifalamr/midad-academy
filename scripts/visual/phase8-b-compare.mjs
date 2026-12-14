import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { chromiumPath } from '../chromium.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const out = resolve('docs/product/phase8-batch-b-visuals');
await mkdir(out, { recursive: true });
const css = '/tmp/phase8-b-reference.css';
await writeFile(
  '/tmp/phase8-b-tailwind.css',
  '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n'
);
execFileSync(
  resolve('node_modules/.bin/tailwindcss'),
  [
    '-c',
    'apps/web/tailwind.config.ts',
    '-i',
    '/tmp/phase8-b-tailwind.css',
    '-o',
    css,
    '--content',
    'design/stitch/screens/teacher/p9-*.html',
  ],
  { stdio: 'ignore' }
);
const browser = await chromium.launch({
  headless: true,
  executablePath: await chromiumPath(),
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const stamp = '2026-12-03T13:30:00Z';
const questionId = 'c083cacf-2aa2-4c7b-aa3b-1c85b3058571';
const question2 = 'c083cacf-2aa2-4c7b-aa3b-1c85b3058572';
const questions = [
  {
    id: questionId,
    text: 'ترتيب الجملة الاسمية',
    type: 'ORDERING',
    points: 50,
    options: ['العلمُ', 'نورٌ', 'يضيءُ', 'العقولَ'],
    correctOrder: ['العلمُ', 'نورٌ', 'يضيءُ', 'العقولَ'],
  },
  {
    id: question2,
    text: 'اختيار الحرف الممدود',
    type: 'MCQ',
    points: 50,
    options: ['ه', 'ة'],
    correctAnswer: 'ة',
  },
];
const course = {
  title: 'نادي القراءة',
  level: 'مستوى 3',
  timeZone: 'Asia/Riyadh',
  enrollments: [
    { studentId: 'st1', student: { user: { name: 'زيد بن طارق' } } },
    { studentId: 'st2', student: { user: { name: 'نورة سعد' } } },
  ],
};
const homework = {
  title: 'ترتيب جمل القصة القصيرة',
  instructions: 'استمع للكلمة ثم اختر الحرف الممدود الصحيح واكتب الكلمة بخط جميل.',
  dueAt: '2026-12-03T20:59:00Z',
  version: 1,
  publishedAt: stamp,
  questions,
};
const session = {
  id: 's1',
  courseId: 'c1',
  teacherId: 't1',
  title: 'الوحدة 4: الحركات القصيرة',
  description: 'الأهداف: تمييز الفتحة والضمة والكسرة نطقاً وقراءةً في كلمات ثلاثية.',
  scheduledAt: stamp,
  status: 'SCHEDULED',
  materialsVersion: 0,
  individualStudentId: 'st1',
  individualStudent: { user: { name: 'زيد بن طارق' } },
  course,
  materials: [
    {
      id: 'm1',
      contentId: 'ct1',
      title: 'بطاقات الحركات الثلاث المصورة',
      type: 'IMAGE',
      contentUrl: 'https://example.test/one.png',
      description: '',
    },
    {
      id: 'm2',
      contentId: 'ct2',
      title: 'مقطع صوتي: نطق الباء والتاء بالحركات',
      type: 'VIDEO',
      contentUrl: 'https://example.test/two.mp4',
      description: '',
    },
  ],
  teacherGames: [{ id: 'a1', mode: 'CLASSROOM', game: { title: 'مغامرة الحركات والمدود' } }],
  homework: { ...homework, title: 'تدريب كتابة حرف الجيم والحاء مع التشكيل.' },
};
const materials = [
  {
    id: 'ct1',
    category: 'LETTERS_VOCABULARY',
    type: 'IMAGE',
    title: 'بطاقات الحركات الثلاث المصورة',
    description: '28 بطاقة تفاعلية مع النطق الصحيح والأمثلة المصورة.',
    contentUrl: 'https://example.test/one.png',
  },
  {
    id: 'ct2',
    category: 'AUDIO',
    type: 'VIDEO',
    title: 'مقاطع التمييز السمعي للمدود',
    description: '12 تسجيلاً صوتياً عالي النقاء للمقارنة بين المد والحركة القصيرة.',
    contentUrl: 'https://example.test/two.mp4',
  },
  {
    id: 'ct3',
    category: 'WORKSHEET',
    type: 'PDF',
    title: 'ورقة تدريب كتابة الجيم والحاء',
    description: 'نسخة PDF للطباعة أو التطبيق المباشر على اللوح التفاعلي.',
    contentUrl: 'https://example.test/three.pdf',
  },
];
const games = [
  {
    id: 'g1',
    title: 'صيد الحروف المضيئة',
    description: 'الهدف: تمييز أشكال الحروف في أول ووسط الكلمة.',
    imageUrl: '/stitch/game_world_letters.png',
    difficulty: 'متوسط',
    type: 'LETTER_RECOGNITION',
    world: { title: 'موصى بها لزيد' },
  },
  {
    id: 'g2',
    title: 'سفينة الأصوات والمدود',
    description: 'الهدف: التفريق السمعي بين الفتحة وألف المد.',
    imageUrl: '/stitch/world_listening_island.png',
    difficulty: 'سهل',
    type: 'LISTENING_SOUND',
    world: { title: 'استماع ونطق' },
  },
  {
    id: 'g3',
    title: 'جسر تركيب الجمل',
    description: 'الهدف: ترتيب الكلمات لتكوين جملة اسمية صحيحة.',
    imageUrl: '/stitch/world_reading_castle.png',
    difficulty: 'متوسط',
    type: 'SENTENCE_BUILDING',
    world: { title: 'قراءة وجمل' },
  },
];
const sub = {
  id: 'sub1',
  studentId: 'st2',
  studentName: 'نورة سعد',
  submittedAt: stamp,
  publishedAt: null,
  version: 1,
  answers: { [questionId]: ['العلمُ', 'نورٌ', 'يضيءُ', 'العقولَ'], [question2]: 'ه' },
  grades: { [questionId]: 50, [question2]: 38 },
  feedback: 'أداء رائع في ترتيب الجمل، انتبهي فقط للفرق بين التاء المربوطة والهاء.',
  reviewedAudio: [],
};
const manage = [
  {
    ...session,
    homework: {
      ...homework,
      title: 'كتابة حرف الجيم والحاء بالتشكيل',
      submissions: [{ ...sub, id: 'sub1', studentName: 'زيد بن طارق' }],
    },
  },
  {
    ...session,
    id: 's2',
    course: { ...course, title: 'نادي القراءة' },
    homework: { ...homework, submissions: [sub] },
  },
  {
    ...session,
    id: 's3',
    homework: { ...homework, title: 'تمييز حروف المد الثلاثة', publishedAt: null, submissions: [] },
  },
];
const screens = [
  ['p9-07-lesson-preparation', '/teacher/lessons/s1/prepare'],
  ['p9-08-educational-content-library', '/teacher/library?sessionId=s1'],
  ['p9-09-educational-game-library', '/teacher/games?sessionId=s1'],
  ['p9-10-homework-management', '/teacher/homework'],
  ['p9-11-create-homework', '/teacher/homework/new?sessionId=s3'],
  ['p9-12-homework-grading', '/teacher/homework/s2/grade?submissionId=sub1'],
].filter(([id]) => !process.env.VISUAL_ONLY || id === process.env.VISUAL_ONLY);
const rows = [];
async function setup(page, language = 'ar', dark = false) {
  await page.addInitScript(
    ({ language, dark }) => {
      localStorage.setItem('token', 'fixture');
      localStorage.setItem('midad-auth-language', language);
      localStorage.setItem('midad-home-theme', dark ? 'dark' : 'light');
      const NativeDate = Date;
      const fixed = new NativeDate('2026-12-03T13:16:00Z');
      globalThis.Date = class extends NativeDate {
        constructor(...args) {
          super(...(args.length ? args : [fixed.getTime()]));
        }
        static now() {
          return fixed.getTime();
        }
      };
    },
    { language, dark }
  );
  const mock = (pattern, data) => page.route(pattern, (r) => r.fulfill({ json: { data } }));
  await mock('**/api/auth/me', {
    id: 'teacher',
    name: 'أ. سارة المنصور',
    avatarUrl: '/stitch/teacher_sara_avatar.png',
    role: 'TEACHER',
  });
  await mock('**/api/teacher/experience', {
    sessions: [
      {
        id: 's3',
        status: 'SCHEDULED',
        title: 'زيد بن طارق (فردي)',
        course: { title: course.title },
      },
    ],
  });
  await mock('**/api/teacher/batch-b/sessions/s1/prepare', session);
  await mock('**/api/teacher/batch-b/sessions/s3/prepare', {
    ...session,
    id: 's3',
    homework: { ...homework, title: 'تمييز حروف المد الثلاثة', questions: [] },
  });
  await mock('**/api/teacher/batch-b/library*', { session, content: materials });
  await mock('**/api/teacher/batch-b/games*', { session, games });
  await mock('**/api/teacher/batch-b/homework', manage);
  await mock('**/api/homework/s2', { session: manage[1], homework, submissions: [sub] });
}
const fontFace =
  [400, 500, 600, 700]
    .map(
      (w) =>
        `@font-face {font-family:'IBM Plex Sans Arabic';font-style:normal;font-weight:${w};src:url('file://${resolve('node_modules/@fontsource/ibm-plex-sans-arabic/files', `ibm-plex-sans-arabic-arabic-${w}-normal.woff2`)}') format('woff2');}`
    )
    .join('') +
  `@font-face {font-family:'Material Symbols Outlined';src:url('file://${resolve('apps/web/public/fonts/material-symbols-outlined.ttf')}') format('truetype');}.material-symbols-outlined{font-family:'Material Symbols Outlined';font-weight:normal;font-style:normal;letter-spacing:normal;text-transform:none;}`;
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
    await ref.route('**/game_world_letters.jpg', (r) =>
      r.fulfill({
        path: resolve('design/stitch/assets/game_world_letters.jpeg'),
        contentType: 'image/png',
      })
    );
    await ref.goto(`file://${resolve('design/stitch/screens/teacher', `${id}.html`)}`, {
      waitUntil: 'domcontentloaded',
    });
    await ref.addStyleTag({ path: css });
    await ref.addStyleTag({ content: fontFace });
    await ref.evaluate(async () => document.fonts.ready);
    // Match the controlled fixture and functional tab state without modifying Stitch files.
    if (id === 'p9-07-lesson-preparation')
      await ref.evaluate(() => {
        const title = document.querySelector('header h1');
        if (title) title.textContent = 'تحضير الدرس: الوحدة 4: الحركات القصيرة';
        const detail = document.querySelector('main aside .bg-pastel-butter span.font-label');
        if (detail) detail.textContent = 'نشاط الفصل';
      });
    if (id === 'p9-12-homework-grading')
      await ref.evaluate(() => {
        const badge = document.querySelector('header span.tabular-nums');
        if (badge) badge.textContent = 'الأسئلة المقيمة: 2 / 2';
      });
    if (id === 'p9-10-homework-management')
      await ref.evaluate(() => {
        const tabs = [...document.querySelectorAll('main > div.flex.flex-wrap > button')];
        ['بانتظار التصحيح (2)', 'مسندة (0)', 'مسودة (1)', 'منشورة النتائج (0)'].forEach(
          (value, i) => {
            if (tabs[i]) tabs[i].textContent = value;
          }
        );
        const cards = [...document.querySelectorAll('main section article')];
        if (cards[0]) {
          const tag = cards[0].querySelector('span.font-label.text-light-on-surface-variant');
          if (tag) tag.textContent = 'نادي القراءة • زيد بن طارق';
          const action = cards[0].querySelector('button');
          if (action) action.textContent = 'تصحيح الواجب';
        }
        if (cards[1]) {
          const tag = cards[1].querySelector('span.bg-light-info-container');
          if (tag) {
            tag.textContent = 'بانتظار التصحيح';
            tag.className =
              'px-gutter-sm py-0.5 rounded-full bg-light-warning-container text-light-on-warning-container font-label text-label-sm';
          }
          cards[1].className = cards[0].className;
          const action = cards[1].querySelector('button');
          if (action) {
            action.textContent = 'تصحيح الواجب';
            action.className = cards[0].querySelector('button').className;
          }
        }
        cards.slice(2).forEach((card) => card.remove());
      });
    const refPath = `${out}/${id}-${width}-reference.png`;
    await ref.screenshot({ path: refPath, fullPage: true });
    const page = await context.newPage();
    await setup(page);
    await page.goto(`http://127.0.0.1:3000${path}`, {
      waitUntil: 'domcontentloaded',
      timeout: 60000,
    });
    await page.locator('.teacher-stitch').waitFor();
    await page.waitForTimeout(600);
    await page.evaluate(async () => document.fonts.ready);
    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
    const appPath = `${out}/${id}-${width}-implementation.png`;
    await page.screenshot({ path: appPath, fullPage: true });
    const a = sharp(await readFile(refPath)),
      b = sharp(await readFile(appPath));
    const am = await a.metadata(),
      bm = await b.metadata();
    const h = Math.min(am.height, bm.height);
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
    await page.waitForTimeout(350);
    const state = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      direction: document.querySelector('.teacher-stitch')?.getAttribute('dir'),
      background: getComputedStyle(document.querySelector('.teacher-stitch')).backgroundColor,
    }));
    responsive.push({ id, width, language, dark, ...state });
    await context.close();
  }
const smoke = [];
for (const [id, path] of screens) {
  const context = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const page = await context.newPage();
  await setup(page);
  await page.route('**/api/teacher/batch-b/sessions/s1/games', (route) =>
    route.fulfill({ json: { data: session } })
  );
  await page.goto(`http://127.0.0.1:3000${path}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.teacher-stitch').waitFor();
  if (id.startsWith('p9-07')) await page.getByRole('link', { name: /إضافة من المكتبة/ }).waitFor();
  if (id.startsWith('p9-08')) {
    await page.getByRole('button', { name: 'الصوتيات' }).click();
    if ((await page.locator('main article').count()) !== 1) throw Error('Content filter failed');
  }
  if (id.startsWith('p9-09')) {
    await page.getByRole('button', { name: 'إضافة للحصة' }).first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'إلغاء' }).click();
  }
  if (id.startsWith('p9-10')) {
    await page.getByRole('button', { name: /مسودة/ }).click();
    if ((await page.locator('main article').count()) !== 1) throw Error('Homework tab failed');
  }
  if (id.startsWith('p9-11')) {
    await page.getByRole('button', { name: /اختيار من متعدد/ }).click();
    await page.getByRole('button', { name: 'معاينة' }).click();
    await page.getByRole('dialog').waitFor();
  }
  if (id.startsWith('p9-12')) {
    await page.getByRole('button', { name: 'تعديل الأسئلة' }).click();
    if ((await page.locator('main section input[type=number]').count()) !== 2)
      throw Error('Question grading controls failed');
  }
  smoke.push({ id, passed: true });
  await context.close();
}
await writeFile(`${out}/metrics.json`, JSON.stringify({ rows, responsive, smoke }, null, 2));
await browser.close();
