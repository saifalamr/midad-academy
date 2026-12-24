import { test, expect } from '@playwright/test';
const child = {
  id: 'zaid',
  name: 'زيد بن طارق',
  avatarUrl: '/stitch/student_avatar_zaid.png',
  age: 8,
  level: 'beginner',
  totalPoints: 1240,
  coins: 4,
  coursePoints: 0,
  lessonsCompleted: 1,
  totalLessons: 2,
  materialProgress: [],
  recentSessions: [],
  courses: [],
  reports: [],
  homework: [],
  pet: null,
  achievements: [],
};
const monitor = {
  child: {
    id: child.id,
    name: child.name,
    avatarUrl: child.avatarUrl,
    level: 'beginner',
    lifetimeXp: 1240,
  },
  courses: [{ id: 'course-a', title: 'أساسيات القراءة والنطق', timeZone: 'Europe/Istanbul' }],
  progress: {
    material: [{ courseId: 'course-a', title: 'أساسيات القراءة والنطق', total: 10, completed: 8 }],
    classes: [{ courseId: 'course-a', title: 'أساسيات القراءة والنطق', total: 2, completed: 1 }],
  },
  skills: [
    {
      id: 'skill-a',
      courseId: 'course-a',
      title: 'مهارة القراءة',
      status: 'PRACTICING',
      note: 'تقدم موثق',
      updatedAt: '2026-11-24T12:00:00Z',
    },
  ],
  reports: [
    {
      id: 'report-a',
      courseId: 'course-a',
      sessionId: 'session-a',
      sessionTitle: 'التقرير الأسبوعي',
      scheduledAt: '2026-11-24T12:00:00Z',
      performance: 'GOOD',
      participationCount: 2,
      homework: 'COMPLETED',
      note: 'توصية موثقة من المعلمة',
      publishedAt: '2026-11-24T12:00:00Z',
      teacherName: 'أ. سارة المنصور',
      teacherAvatarUrl: '/stitch/teacher_sara_avatar.png',
    },
  ],
  attendance: [
    {
      id: 'session-a',
      courseId: 'course-a',
      title: 'حصة القراءة',
      scheduledAt: '2026-11-24T12:00:00Z',
      durationMinutes: 45,
      status: 'COMPLETED',
      attended: true,
      joinedAt: '2026-11-24T12:00:00Z',
    },
  ],
  homework: [
    {
      sessionId: 'session-a',
      courseId: 'course-a',
      title: 'تدريب كتابة حرف الجيم والحاء',
      dueAt: '2026-11-28T12:00:00Z',
      submittedAt: '2026-11-25T12:00:00Z',
      publishedAt: '2026-11-26T12:00:00Z',
      feedback: 'خط مرتب',
      gradePercent: 95,
    },
  ],
  games: [
    {
      id: 'game-a',
      courseId: 'course-a',
      title: 'الحركات والمدود',
      type: 'VOWEL_MADD',
      score: 92,
      maxScore: 100,
      completedAt: '2026-11-24T12:00:00Z',
    },
  ],
  achievements: [
    {
      id: 'achievement-a',
      earnedAt: '2026-11-24T12:00:00Z',
      badge: { name: 'نجم القراءة', iconUrl: '/stitch/badge_trophy_gold.png' },
    },
  ],
  requests: [],
};
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('token', 'cookie'));
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { data: { id: 'parent', name: 'طارق', role: 'PARENT' } } })
  );
  await page.route('**/api/parent/overview', (route) =>
    route.fulfill({ json: { data: { children: [child] } } })
  );
  await page.route('**/api/parent/children/zaid/monitoring**', (route) =>
    route.fulfill({ json: { data: monitor } })
  );
});
test('Phase 7 Batch B reads each monitoring screen and filters data', async ({ page }) => {
  for (const [route, heading] of [
    ['progress', 'مهارة القراءة'],
    ['reports', 'التقرير الأسبوعي'],
    ['attendance', 'تقويم الحضور'],
    ['homework', 'تدريب كتابة حرف الجيم والحاء'],
  ]) {
    await page.goto(`http://localhost:3000/parent/${route}`);
    await expect(page.getByText(heading, { exact: route !== 'attendance' }).first()).toBeVisible();
  }
  await page.getByRole('button', { name: /عرض تفاصيل الواجب/ }).click();
  await expect(page.getByText('خط مرتب').first()).toBeVisible();
  await page.getByRole('button', { name: /معلّق/ }).click();
  await expect(page.getByText('لا توجد واجبات في هذا التصنيف.')).toBeVisible();
  await page.goto('http://localhost:3000/parent/reports');
  await page.getByRole('button', { name: 'عرض التفاصيل' }).click();
  await expect(page.getByText('توصية موثقة من المعلمة')).toBeVisible();
  await page.waitForFunction(() => [...document.querySelectorAll('.parent-stitch img')].every((image) => (image as HTMLImageElement).complete));
  expect(await page.evaluate(() => [...document.querySelectorAll('.parent-stitch img')].every((image) => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
});
test('Phase 7 Batch B responsive RTL, LTR and dark mode', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('midad-language:guest', 'en');
    localStorage.setItem('midad-home-theme', 'dark');
  });
  for (const route of ['progress', 'reports', 'attendance', 'homework'])
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`http://localhost:3000/parent/${route}`);
      await page.locator('.parent-stitch').waitFor();
      await expect(page.locator('.parent-stitch')).toHaveAttribute('dir', 'ltr');
      await expect(
        page.locator('select[aria-label="Course"] option[value="course-a"]')
      ).toHaveCount(1);
      const state = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth,
        background: getComputedStyle(document.querySelector('.parent-stitch')!).backgroundColor,
      }));
      expect(state.overflow, `${route} overflow at ${width}px`).toBe(false);
      expect(state.background).not.toBe('rgb(250, 249, 246)');
    }
});

test('Phase 7 Batch B Arabic RTL layouts fit the reference widths', async ({ page }) => {
  for (const route of ['progress', 'reports', 'attendance', 'homework'])
    for (const width of [390, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`http://localhost:3000/parent/${route}`);
      await expect(page.locator('.parent-stitch')).toHaveAttribute('dir', 'rtl');
      await expect(
        page.locator('select[aria-label="الدورة"] option[value="course-a"]')
      ).toHaveCount(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        `${route} overflow at ${width}px`
      ).toBe(false);
    }
});
