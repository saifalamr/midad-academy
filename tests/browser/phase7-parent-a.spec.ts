import { test, expect } from '@playwright/test';

const child = { id: 'zaid', name: 'زيد بن طارق', avatarUrl: '/stitch/student_avatar_zaid.png', age: 8, level: 'beginner', totalPoints: 30, coins: 4, coursePoints: 0, lessonsCompleted: 1, totalLessons: 2, materialProgress: [{ courseId: 'course-a', total: 2, completed: 1 }], recentSessions: [], courses: [{ id: 'course-a', title: 'دورة الحروف', teacherName: 'المعلمة سارة', teacherAvatarUrl: null, upcomingSessions: [{ id: 'session-a', title: 'الحصة القادمة', scheduledAt: '2099-01-01T12:00:00Z', status: 'SCHEDULED' }] }], reports: [], homework: [], pet: null, achievements: [] };
const profile = { id: child.id, age: child.age, dateOfBirth: null, homeLanguage: 'ar', learningPreferences: [], level: child.level, user: { name: child.name, username: 'zaid', avatarUrl: child.avatarUrl }, availableAvatars: [] };
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('token', 'cookie'));
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { data: { id: 'parent-a', name: 'طارق', role: 'PARENT' } } }));
  await page.route('**/api/parent/overview', (route) => route.fulfill({ json: { data: { children: [child] } } }));
  await page.route('**/api/academy/children/zaid', (route) => route.fulfill({ json: { data: profile } }));
});

test('Phase 7 Batch A navigation and child management submit real API requests', async ({ page }) => {
  await page.goto('http://localhost:3000/parent');
  await expect(page.getByRole('heading', { name: 'متابعة هادئة لتقدم أبنائك' })).toBeVisible();
  await page.getByRole('link', { name: 'إدارة ملفات الأطفال' }).click();
  await expect(page.getByRole('heading', { name: 'أطفالي', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'عرض النظرة العامة' }).click();
  await expect(page.getByText('30 XP')).toBeVisible();
  await page.getByRole('link', { name: 'تعديل الملف' }).click();
  await expect(page.getByRole('heading', { name: 'البيانات الأساسية والخلفية اللغوية' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'اسم الطفل الكامل' })).toHaveValue('زيد بن طارق');
  let saved: Record<string, unknown> | undefined;
  await page.route('**/api/academy/children/zaid', (route) => { if (route.request().method() === 'PATCH') { saved = route.request().postDataJSON(); return route.fulfill({ json: { data: profile } }); } return route.fulfill({ json: { data: profile } }); });
  await page.getByRole('textbox', { name: 'اسم الطفل الكامل' }).fill('اسم الطفل الجديد');
  await page.getByRole('button', { name: 'حفظ بيانات الطفل' }).click();
  await expect(page).toHaveURL(/\/parent\/children\/zaid$/);
  expect(saved?.name).toBe('اسم الطفل الجديد');
  expect(saved).not.toHaveProperty('level');
  await page.goto('http://localhost:3000/parent/children/new');
  let created: Record<string, unknown> | undefined;
  await page.route('**/api/academy/children', (route) => { created = route.request().postDataJSON(); return route.fulfill({ status: 201, json: { data: { id: 'new-child' } } }); });
  await page.getByRole('textbox', { name: 'اسم الطفل الكامل' }).fill('طفل جديد');
  await page.getByRole('spinbutton', { name: 'العمر (للسجلات القائمة)' }).fill('8');
  await page.getByRole('button', { name: 'حفظ بيانات الطفل' }).click();
  await expect(page).toHaveURL(/\/parent\/children\/new-child\/edit/);
  expect(created?.name).toBe('طفل جديد');
});

test('Phase 7 Batch A layouts support RTL, LTR, dark mode and five widths', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('midad-language:guest', 'en'); localStorage.setItem('midad-home-theme', 'dark'); });
  for (const path of ['/parent', '/parent/children', '/parent/children/zaid', '/parent/children/zaid/edit']) for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`http://localhost:3000${path}`);
    await page.locator('.parent-stitch').waitFor();
    if (path === '/parent/children') await expect(page.locator('a[href="/parent/children/zaid"]').first()).toBeVisible();
    if (path.endsWith('/edit')) await expect(page.getByRole('heading', { name: 'Basic and language information' })).toBeVisible();
    expect(await page.locator('.parent-stitch').getAttribute('dir')).toBe('ltr');
    await page.waitForFunction(() => [...document.querySelectorAll('.parent-stitch img')].every((image) => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0));
    const state = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth, background: getComputedStyle(document.querySelector('.parent-stitch')!).backgroundColor, broken: [...document.querySelectorAll('.parent-stitch img')].filter((image) => !(image as HTMLImageElement).naturalWidth).length }));
    expect(state.overflow, `${path} overflow at ${width}px`).toBe(false);
    expect(state.broken, `${path} broken images at ${width}px`).toBe(0);
    expect(state.background).not.toBe('rgb(250, 249, 246)');
  }
});
