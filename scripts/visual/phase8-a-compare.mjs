import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { chromiumPath } from '../chromium.mjs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const out = resolve('docs/product/phase8-batch-a-visuals');
await mkdir(out, { recursive: true });
const css = '/tmp/phase8-reference.css',
  input = '/tmp/phase8-tailwind-input.css';
await writeFile(input, '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n');
execFileSync(
  resolve('node_modules/.bin/tailwindcss'),
  [
    '-c',
    'apps/web/tailwind.config.ts',
    '-i',
    input,
    '-o',
    css,
    '--content',
    'design/stitch/screens/teacher/p9-0*.html',
  ],
  { stdio: 'inherit' }
);
const browser = await chromium.launch({
  headless: true,
  executablePath: await chromiumPath(),
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});
const stamp = '2026-11-27T13:30:00Z';
const course = (id, title, format, level, students, units, next) => ({
  id,
  title,
  description: id === 'c1' ? 'مسار التأسيس الصوتي' : 'مسار الطلاقة اللغوية',
  level,
  format,
  timeZone: 'Asia/Riyadh',
  _count: { enrollments: students, content: units },
  taughtCount: id === 'c1' ? 14 : 8,
  classSessions: [{ id: next, scheduledAt: id === 'c1' ? stamp : '2026-11-27T15:00:00Z' }],
});
const courses = [
  course('c1', 'أساسيات القراءة والنطق — زيد بن طارق', 'INDIVIDUAL', 'المستوى 3', 1, 18, 's1'),
  course('c2', 'نادي القراءة السلسة والقصص', 'GROUP', 'المستوى 4', 4, 12, 's2'),
];
const sessions = [
  {
    id: 's1',
    courseId: 'c1',
    title: 'الحروف بالحركات الثلاث',
    scheduledAt: stamp,
    durationMinutes: 45,
    status: 'SCHEDULED',
    individualStudentId: 'st1',
    individualStudent: { user: { name: 'زيد بن طارق' } },
    course: { title: courses[0].title, timeZone: 'Asia/Riyadh', level: 'المستوى 3' },
  },
  {
    id: 's2',
    courseId: 'c2',
    title: 'نادي القراءة السلسة — الوحدة الثالثة',
    scheduledAt: '2026-11-27T15:00:00Z',
    durationMinutes: 45,
    status: 'SCHEDULED',
    individualStudentId: null,
    course: { title: courses[1].title, timeZone: 'Asia/Riyadh' },
  },
];
const overview = {
  courses,
  sessions,
  upcomingPlacements: [
    { id: 'p1', startsAt: '2026-11-27T16:15:00Z', student: { user: { name: 'كريم محمود' } } },
  ],
  counts: {
    courses: 4,
    students: 28,
    pendingHomework: 5,
    pendingWriting: 2,
    pendingReports: 3,
    placements: 2,
  },
  messages: [
    {
      id: 'm1',
      body: 'شكراً أستاذة سارة، تدرب زيد على ورقة حروف المد.',
      parent: { user: { name: 'طارق العتيبي' } },
      student: { user: { name: 'زيد' } },
    },
  ],
};
const calendar = {
  sessions: [
    ...sessions,
    {
      id: 's3',
      courseId: 'c2',
      title: 'نادي القراءة (مجموعة)',
      scheduledAt: '2026-11-26T14:00:00Z',
      durationMinutes: 45,
      status: 'COMPLETED',
      course: { title: courses[1].title, timeZone: 'Asia/Riyadh' },
    },
    {
      id: 's4',
      courseId: 'c1',
      title: 'حصة عمر خالد',
      scheduledAt: '2026-11-30T13:00:00Z',
      durationMinutes: 45,
      status: 'CANCELED',
      course: { title: courses[0].title, timeZone: 'Asia/Riyadh', level: 'المستوى 3' },
    },
  ],
  placements: [
    {
      id: 'p1',
      startsAt: '2026-11-27T16:15:00Z',
      durationMinutes: 30,
      student: { user: { name: 'كريم محمود' } },
    },
  ],
  proposals: [],
};
const students = [
  ['st1', 'زيد بن طارق', '/stitch/student_avatar_zaid.png', 'المستوى 3', 'c1', 19, 20, 1],
  ['st2', 'نورة سعد', '/stitch/avatar_scientist_3d.png', 'المستوى 4', 'c2', 20, 20, 0],
  ['st3', 'عمر خالد', '/stitch/avatar_knight_3d.png', 'المستوى 2', 'c2', 17, 20, 0],
].map(([id, name, avatarUrl, level, courseId, attended, total, pendingReports]) => ({
  id,
  name,
  avatarUrl,
  age: 8,
  level,
  courses: [{ id: courseId, title: courses.find((c) => c.id === courseId).title }],
  attendance: { attended, total },
  pendingReports,
}));
const detail = {
  course: {
    id: 'c2',
    title: courses[1].title,
    description: courses[1].description,
    level: 'المستوى 4',
    format: 'GROUP',
    content: [
      'قراءة الجمل الاسمية والفعلية',
      'القصص المصورة وعلامات الترقيم',
      'التعبير الشفهي وسرد القصة',
    ].map((title, i) => ({
      id: `item${i}`,
      title,
      description: '',
      order: i,
      type: 'PDF',
      taught: i === 0,
    })),
    enrollments: ['نورة سعد', 'سلمى أحمد', 'عمر خالد', 'يوسف علي'].map((name, i) => ({
      studentId: `st${i + 2}`,
      student: { level: 'المستوى 4', user: { name, avatarUrl: null } },
    })),
  },
  sessions: [
    {
      id: 's2',
      title: 'الوحدة الثالثة',
      scheduledAt: stamp,
      status: 'SCHEDULED',
      materials: [{ id: 'mat1', title: 'بطاقات مفردات القصة', type: 'IMAGE' }],
      homework: { title: 'واجب ترتيب الجمل', dueAt: null },
    },
  ],
  progress: [2, 2, 1, 1].map((completed, i) => ({
    studentId: `st${i + 2}`,
    completed,
    total: 3,
    attended: 8,
  })),
};
const profile = {
  student: {
    id: 'st1',
    age: 8,
    level: 'المستوى 3',
    totalPoints: 0,
    user: { name: 'زيد بن طارق', avatarUrl: '/stitch/student_avatar_zaid.png' },
    parent: { user: { name: 'طارق العتيبي' } },
  },
  course: { id: 'c1', title: 'أساسيات القراءة والنطق' },
  skills: ['القراءة', 'الكتابة', 'الاستماع', 'المفردات'].map((title) => ({
    status: 'متمكن',
    note: '',
    skill: { title },
  })),
  reports: [
    {
      id: 'r1',
      performance: 'GOOD',
      note: 'تطور واضح في نطق حروف المد الثلاثة.',
      publishedAt: stamp,
      session: { title: 'الأسبوع الثامن', scheduledAt: stamp },
    },
  ],
  attendance: { attended: 19, total: 20 },
  homework: { submitted: 12, graded: 11 },
  games: { completed: 18 },
  notes: [
    {
      id: 'n1',
      body: 'يركز زيد جيداً في الحصص الفردية ويحتاج لمزيد من التدريب.',
      createdAt: stamp,
    },
  ],
};
const screens = [
  ['p9-01-teacher-dashboard', '/teacher'],
  ['p9-02-teaching-calendar', '/teacher/calendar'],
  ['p9-03-my-courses', '/teacher/courses'],
  ['p9-04-course-workspace', '/teacher/courses/c2'],
  ['p9-05-my-students', '/teacher/students'],
  ['p9-06-student-profile', '/teacher/students/st1?courseId=c1'],
].filter(([id]) => !process.env.VISUAL_ONLY || id === process.env.VISUAL_ONLY);
const rows = [];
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
    await ref.addStyleTag({ path: css });
    await ref.addStyleTag({
      content:
        [400, 500, 600, 700]
          .map(
            (w) =>
              `@font-face {font-family:'IBM Plex Sans Arabic';font-style:normal;font-weight:${w};src:url('file://${resolve('node_modules/@fontsource/ibm-plex-sans-arabic/files', `ibm-plex-sans-arabic-arabic-${w}-normal.woff2`)}') format('woff2');}`
          )
          .join('') +
        `@font-face {font-family:'Material Symbols Outlined';src:url('file://${resolve('apps/web/public/fonts/material-symbols-outlined.ttf')}') format('truetype');}.material-symbols-outlined{font-family:'Material Symbols Outlined';font-weight:normal;font-style:normal;letter-spacing:normal;text-transform:none;}`,
    });
    await ref.evaluate(async () => document.fonts.ready);
    const refPath = `${out}/${id}-${width}-reference.png`;
    await ref.screenshot({ path: refPath, fullPage: true });
    const page = await context.newPage();
    await page.addInitScript(() => {
      localStorage.setItem('token', 'fixture');
      localStorage.setItem('midad-auth-language', 'ar');
      const NativeDate = Date;
      const fixed = new NativeDate('2026-11-27T13:16:00Z');
      globalThis.Date = class extends NativeDate {
        constructor(...a) {
          super(...(a.length ? a : [fixed.getTime()]));
        }
        static now() {
          return fixed.getTime();
        }
      };
    });
    await page.route('**/api/auth/me', (r) =>
      r.fulfill({
        json: {
          data: {
            id: 'teacher',
            name: 'أ. سارة المنصور',
            avatarUrl: '/stitch/teacher_sara_avatar.png',
            role: 'TEACHER',
          },
        },
      })
    );
    await page.route('**/api/teacher/experience/calendar*', (r) =>
      r.fulfill({ json: { data: calendar } })
    );
    await page.route('**/api/teacher/experience/students/st1*', (r) =>
      r.fulfill({ json: { data: profile } })
    );
    await page.route('**/api/teacher/experience/students', (r) =>
      r.fulfill({ json: { data: students } })
    );
    await page.route('**/api/teacher/experience/courses/c2', (r) =>
      r.fulfill({ json: { data: detail } })
    );
    await page.route('**/api/teacher/experience', (r) => r.fulfill({ json: { data: overview } }));
    await page.goto(`http://127.0.0.1:3000${path}`, {
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    await page.locator('.teacher-stitch').waitFor();
    await page.waitForTimeout(500);
    await page.evaluate(async () => document.fonts.ready);
    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
    const appPath = `${out}/${id}-${width}-implementation.png`;
    await page.screenshot({ path: appPath, fullPage: true });
    const a = sharp(await readFile(refPath)),
      b = sharp(await readFile(appPath)),
      am = await a.metadata(),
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
    await page.addInitScript(
      ({ language, dark }) => {
        localStorage.setItem('token', 'fixture');
        localStorage.setItem('midad-auth-language', language);
        localStorage.setItem('midad-home-theme', dark ? 'dark' : 'light');
      },
      { language, dark }
    );
    await page.route('**/api/auth/me', (r) =>
      r.fulfill({
        json: {
          data: {
            id: 'teacher',
            name: 'أ. سارة المنصور',
            avatarUrl: '/stitch/teacher_sara_avatar.png',
            role: 'TEACHER',
          },
        },
      })
    );
    await page.route('**/api/teacher/experience/calendar*', (r) =>
      r.fulfill({ json: { data: calendar } })
    );
    await page.route('**/api/teacher/experience/students/st1*', (r) =>
      r.fulfill({ json: { data: profile } })
    );
    await page.route('**/api/teacher/experience/students', (r) =>
      r.fulfill({ json: { data: students } })
    );
    await page.route('**/api/teacher/experience/courses/c2', (r) =>
      r.fulfill({ json: { data: detail } })
    );
    await page.route('**/api/teacher/experience', (r) => r.fulfill({ json: { data: overview } }));
    await page.goto(`http://127.0.0.1:3000${path}`, { waitUntil: 'domcontentloaded' });
    await page.locator('.teacher-stitch').waitFor();
    await page.waitForTimeout(300);
    const state = await page.evaluate(() => ({
      dir: document.querySelector('.teacher-stitch')?.getAttribute('dir'),
      overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
      dark: getComputedStyle(document.querySelector('.teacher-stitch')).backgroundColor,
    }));
    responsive.push({ id, width, language, dark, ...state });
    console.log(`${id} ${width} ${language} overflow=${state.overflow} dir=${state.dir}`);
    await context.close();
  }
await writeFile(`${out}/responsive.json`, JSON.stringify(responsive, null, 2));
await browser.close();
await writeFile(`${out}/metrics.json`, JSON.stringify(rows, null, 2));
