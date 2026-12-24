import { completeStaffMfa } from './fixtures/preview-auth';
import { expect, test } from '@playwright/test';

test('academy opening keeps the Midad theme and respects reduced motion', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/auth/me', async (route) => {
    await pending;
    await route.continue();
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const loading = page.getByRole('status', { name: /نجهّز عالم الحروف/ });
  await expect(loading).toBeVisible();
  await expect(loading.locator('img')).toBeVisible();
  expect(
    await loading
      .locator('.shared-loading-track span')
      .evaluate((el) => getComputedStyle(el).animationName)
  ).toBe('none');
  for (const width of [320, 820, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
    ).toBeTruthy();
  }
  release();
  await expect(loading).toBeHidden();
});

async function signIn(page: import('@playwright/test').Page, email: string) {
  await page.goto('/login');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill('MidadPreview2026!');
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  if (/^(teacher|admin)@/.test(email)) await completeStaffMfa(page, email);
}

test('each role can reach grouped destinations from the RTL drawer', async ({ page }) => {
  for (const [email, destination, primary, secondary, navName] of [
    ['student@preview.midad.test', '/student', 'خطوتي التالية', 'واجباتي', 'تنقل مساحة العمل'],
    ['teacher@preview.midad.test', '/teacher', 'حصصي', 'تقارير الحصص', 'تنقل مساحة العمل'],
    ['admin@preview.midad.test', '/admin', 'لوحة الإدارة', 'إعدادات التنبيهات', 'أقسام الإدارة'],
    ['parent@preview.midad.test', '/parent', 'ملخص أبنائي', 'واجبات أبنائي', 'تنقل مساحة العمل'],
  ]) {
    await signIn(page, email);
    await expect(page).toHaveURL(new RegExp(`${destination}$`));
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await page.goto('/account');
    const nav = page.getByRole('navigation', { name: navName });
    const toggle = page.getByRole('button', { name: /فتح قائمة (الصفحات|الإدارة)/ });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(nav.getByRole('link', { name: secondary, exact: true })).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(nav.getByRole('link', { name: primary, exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: secondary, exact: true })).toBeVisible();
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
      ).toBeTruthy();
    }
    const link = nav.getByRole('link', { name: secondary, exact: true });
    const target = await link.getAttribute('href');
    await link.click();
    await expect(page).toHaveURL(target!);
    if (destination === '/student' || destination === '/parent') {
      await expect(page.locator('.student-stitch').first()).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL('/account');
    }
    await expect(nav.getByRole('link', { name: secondary, exact: true })).toBeHidden();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(nav.getByRole('link', { name: secondary, exact: true })).toBeVisible();
    for (const width of [820, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
      ).toBeTruthy();
    }
    await page.getByRole('button', { name: 'Log out · خروج' }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'تسجيل الخروج', exact: true })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    await page.setViewportSize({ width: 390, height: 844 });
  }
});

test('student, teacher and admin home screens lead with the next action', async ({ page }) => {
  await signIn(page, 'student@preview.midad.test');
  await expect(page.getByRole('button', { name: /واصل التعلم|استعرض دوراتي/ })).toBeVisible();
  await expect(page.locator('a[href="/student/progress"]').first()).toBeVisible();
  await page.goto('/student/overview');
  await expect(page.getByRole('heading', { name: 'خطوتك التالية' })).toBeVisible();
  await expect(page.locator('main').getByText('إنجازاتي بالأرقام')).toBeVisible();
  await page.getByRole('button', { name: 'Log out · خروج' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'تسجيل الخروج', exact: true })
    .click();

  await signIn(page, 'teacher@preview.midad.test');
  await expect(page.getByRole('link', { name: 'عرض الجدول الكامل' })).toHaveAttribute('href', '/teacher/calendar');
  await page.goto('/account');
  await expect(page.locator('#workspace-navigation a[href="/teacher/reports"]')).toHaveText(/تقارير الحصص/);
  await page.getByRole('button', { name: 'Log out · خروج' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'تسجيل الخروج', exact: true })
    .click();

  await signIn(page, 'admin@preview.midad.test');
  for (const action of ['إنشاء دورة', 'إضافة مستخدم', 'جدولة حصة'])
    await expect(page.getByRole('link', { name: action }).first()).toBeVisible();
});
