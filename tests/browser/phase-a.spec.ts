import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, role: string) {
  await page.addInitScript(() => localStorage.setItem('token', 'fixture'));
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { data: { id: role, name: 'اختبار', role } } })
  );
}

const student = { id: 'student', level: 'beginner', name: 'زيد', user: { name: 'زيد' } };
const rewards = { lifetimeXp: 0, coins: 0, coursePoints: 0 };

async function studentPage(page: Page) {
  await signIn(page, 'STUDENT');
  await page.route('**/api/student-experience/overview', (route) =>
    route.fulfill({
      json: {
        data: {
          student,
          rewards,
          courses: [],
          notifications: [],
          unreadCount: 0,
          achievements: [],
          upcoming: [],
        },
      },
    })
  );
}

test('dashboard uses eligible server progress and distinguishes empty and failed reads', async ({
  page,
}) => {
  await studentPage(page);
  const daily = {
    id: 'daily',
    cadence: 'DAILY',
    title: 'اختبار التقدم',
    metric: 'GAMES_COMPLETED',
    eligibleCourseIds: ['course'],
    progress: 2,
    target: 5,
    endsAt: new Date(Date.now() + 3600000).toISOString(),
  };
  let challenges = [daily];
  let failed = false;
  await page.route('**/api/game-city/challenges/active', (route) =>
    route.fulfill({
      status: failed ? 503 : 200,
      json: failed ? { error: 'Unavailable' } : { data: { challenges } },
    })
  );
  await page.goto('/student');
  const bar = page.getByRole('progressbar', { name: 'الألعاب المكتملة' });
  await expect(bar).toHaveAttribute('aria-valuenow', '2');
  await expect(bar).toHaveAttribute('aria-valuemax', '5');
  await expect(bar.locator('div')).toHaveAttribute('style', /width: 40%/);
  await expect(page.getByRole('heading', { name: daily.title })).toBeVisible();
  await expect(page.getByRole('link', { name: 'عرض التحديات' })).toHaveAttribute(
    'href',
    '/student/games/challenges'
  );
  await expect(page.getByRole('link', { name: 'استكشف مدينة الألعاب' })).toHaveAttribute(
    'href',
    '/student/games'
  );
  await expect(page.locator('main')).not.toContainText('قريباً');
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      .toBe(true);
    await bar.locator('xpath=../..').screenshot({ path: `test-results/challenge-${width}.png` });
  }
  challenges = [
    { ...daily, progress: 5 },
    { ...daily, id: 'weekly', cadence: 'WEEKLY', progress: 0 },
  ];
  await page.reload();
  await expect(page.getByText('تحدي الأسبوع')).toBeVisible();
  await expect(bar).toHaveAttribute('aria-valuenow', '0');
  challenges = [{ ...daily, progress: 5 }];
  await page.reload();
  await expect(bar).toHaveAttribute('aria-valuenow', '5');
  challenges = [
    { ...daily, eligibleCourseIds: [] },
    { ...daily, endsAt: '2000-01-01T00:00:00Z' },
  ];
  await page.reload();
  await expect(page.getByText('لا توجد تحديات نشطة لك الآن.')).toBeVisible();
  await expect(bar).toHaveCount(0);
  failed = true;
  await page.reload();
  await expect(page.getByText('تعذر تحميل التحديات.')).toBeVisible();
  await expect(bar).toHaveCount(0);
});

test('profile offers only approved owned frames and clears the selected item', async ({ page }) => {
  await studentPage(page);
  let selection: string | null = 'frame';
  await page.route('**/api/student-experience/profile', (route) =>
    route.fulfill({
      json: {
        data: {
          student,
          rewards,
          preferences: { language: 'ar', theme: 'light', autoSpeak: false },
          achievementCount: 0,
          cosmetics: [{ kind: 'FRAME', name: 'إطار الاختبار', id: 'frame', imageUrl: null }],
          selections: { FRAME: selection },
        },
      },
    })
  );
  await page.route('**/api/student-experience/profile/cosmetics/FRAME', (route) => {
    selection = route.request().postDataJSON().itemId;
    return route.fulfill({ json: { data: {} } });
  });
  await page.route('**/api/pets/current', (route) => route.fulfill({ json: { data: null } }));
  await page.goto('/student/profile');
  const frame = page.getByRole('button', { name: 'إطار الاختبار' });
  await expect(frame).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('إطار النجوم')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'مقتنياتي' })).toHaveAttribute(
    'href',
    '/student/inventory'
  );
  await page.getByRole('button', { name: 'الإطار الافتراضي' }).click();
  await expect(frame).toHaveAttribute('aria-pressed', 'false');
  expect(selection).toBeNull();
  await frame.click();
  await expect(frame).toHaveAttribute('aria-pressed', 'true');
});

test('teacher game request failure does not report an empty library', async ({ page }) => {
  await signIn(page, 'TEACHER');
  await page.route('**/api/teacher/batch-b/games?*', (route) =>
    route.fulfill({ status: 503, json: { error: 'تعذر التحميل' } })
  );
  await page.goto('/teacher/games?sessionId=lesson');
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('تعذر التحميل');
  await expect(page.getByText('لا توجد ألعاب منشورة ومعتمدة لهذه الدورة بعد.')).toHaveCount(0);
});

test('parent booking separates request failure from no open slots', async ({ page }) => {
  await signIn(page, 'PARENT');
  const child = { id: 'child', name: 'زيد' };
  const course = {
    childId: child.id,
    childName: child.name,
    id: 'sub',
    courseId: 'course',
    title: 'دورة',
    status: 'ACTIVE',
    format: 'INDIVIDUAL',
  };
  for (const [path, data] of Object.entries({
    overview: { children: [child] },
    'family-calendar': { events: [], courses: [], children: [child] },
    subscriptions: [course],
    payments: [],
    'schedule-requests': [],
  }))
    await page.route('**/api/parent/' + path, (route) => route.fulfill({ json: { data } }));
  let failure = true;
  await page.route('**/api/parent/lesson-slots?*', (route) =>
    route.fulfill({
      status: failure ? 503 : 200,
      json: failure ? { error: 'Unavailable' } : { data: [] },
    })
  );
  await page.goto('/parent/booking');
  await expect(page.getByText('تعذر تحميل المواعيد.')).toBeVisible();
  failure = false;
  await page.reload();
  await expect(page.getByText('لا توجد مواعيد متاحة للحجز لهذه الدورة.')).toBeVisible();
});

test('admin store distinguishes publication from availability and handles failed loads', async ({
  page,
}) => {
  await signIn(page, 'ADMIN');
  let failed = false;
  const item = {
    id: 'one',
    name: 'عنصر منشور',
    kind: 'FRAME',
    priceCoins: 20,
    published: true,
    _count: { purchases: 0 },
  };
  await page.route('**/api/admin/batch-c/overview', (route) =>
    route.fulfill({
      status: failed ? 503 : 200,
      json: failed
        ? { error: 'تعذر تحميل المتجر' }
        : {
            data: {
              games: [],
              worlds: [],
              courses: [],
              audio: [],
              challenges: [],
              settings: null,
              rules: [],
              items: [item, { ...item, id: 'two', name: 'عنصر ثان', published: false }],
              pets: [],
              cards: [],
              ranks: [],
              cosmetics: [],
              badges: [],
            },
          },
    })
  );
  await page.goto('/admin?screen=store');
  await expect(
    page.getByRole('row').filter({ hasText: item.name }).getByText('منشور', { exact: true })
  ).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'عنصر ثان' })).toContainText('مسودة');
  failed = true;
  await page.reload();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('تعذر تحميل المتجر');
  await expect(page.getByText('لا توجد سجلات بعد.')).toHaveCount(0);
});

test('weekly XP challenge keeps authored title and displays English progress', async ({ page }) => {
  await studentPage(page);
  await page.addInitScript(() => localStorage.setItem('midad-language:guest', 'en'));
  await page.route('**/api/game-city/challenges/active', (route) =>
    route.fulfill({
      json: {
        data: {
          challenges: [
            {
              title: 'تحدي الخبرة',
              cadence: 'WEEKLY',
              metric: 'EARNED_XP',
              eligibleCourseIds: ['course'],
              target: 100,
              progress: 35,
              endsAt: new Date(Date.now() + 3600000).toISOString(),
            },
          ],
        },
      },
    })
  );
  await page.goto('/student');
  const challenge = page.getByRole('article', { name: 'Weekly challenge' });
  await expect(challenge.getByRole('heading')).toHaveText('تحدي الخبرة');
  await expect(challenge.getByRole('progressbar', { name: 'XP earned' })).toHaveAttribute(
    'aria-valuenow',
    '35'
  );
  await expect(challenge.getByRole('link', { name: 'View challenges' })).toHaveAttribute(
    'href',
    '/student/games/challenges'
  );
});
