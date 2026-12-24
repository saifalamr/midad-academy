import { completeStaffMfa } from './fixtures/preview-auth';
import { expect, test } from '@playwright/test';

test('admin work areas remain reachable, readable, and free of horizontal overflow', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.goto('/login');
  await page.locator('#email').fill('admin@preview.midad.test');
  await page.locator('#password').fill('MidadPreview2026!');
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await completeStaffMfa(page, 'admin@preview.midad.test');
  await expect(page).toHaveURL(/\/admin$/);

  const areas = [
    { name: 'overview', url: '/admin/legacy', ready: '.admin-quick-links' },
    { name: 'students', url: '/admin/legacy?section=students', ready: '.admin-student-list' },
    { name: 'parents', url: '/admin/legacy?section=parents', ready: '.admin-section-tools' },
    { name: 'teachers', url: '/admin/legacy?section=teachers', ready: '.admin-section-tools' },
    { name: 'courses', url: '/admin/legacy?section=courses', ready: '.admin-course-list' },
    { name: 'enrollment', url: '/academy?view=applications', ready: '.flow-body' },
    { name: 'requests', url: '/academy?view=requests', ready: '.flow-body' },
    { name: 'schedule', url: '/academy?view=schedule', ready: '.flow-body' },
    { name: 'skills', url: '/academy?view=skills', ready: '.flow-body' },
    { name: 'policy', url: '/academy?view=policy', ready: '.flow-body' },
    { name: 'audit', url: '/academy?view=audit', ready: '.flow-body' },
    { name: 'curriculum-directory', url: '/courses', ready: '.course-browser-grid' },
    { name: 'notifications', url: '/admin/notifications', ready: '.notification-status' },
    { name: 'account', url: '/account', ready: '.account-grid' },
  ];
  let currentPath = '/admin';
  for (const area of areas) {
    const nextPath = area.url.split('?')[0];
    if (nextPath === currentPath && area.url.includes('?')) {
      await page.evaluate((url) => {
        window.history.pushState(null, '', url);
        window.dispatchEvent(new PopStateEvent('popstate'));
        window.dispatchEvent(new Event('midad-admin-location'));
      }, area.url);
    } else {
      await page.goto(area.url);
    }
    currentPath = nextPath;
    await expect(page.locator(area.ready)).toBeVisible();
    await expect(page.locator('main')).toHaveAttribute('dir', 'rtl');
    for (const width of [320, 390, 430, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `${area.name} at ${width}px`
      ).toBe(true);
      if (width === 390 || width === 1440) {
        await page.waitForTimeout(300);
        await page.screenshot({
          path: `test-results/admin-review/${area.name}-${width}.png`,
          fullPage: true,
        });
      }
    }
  }
  await page.goto('/admin/legacy?section=courses');
  await page.locator('.admin-course-list button').first().click();
  await page.getByRole('link', { name: 'إدارة المنهج والمواد' }).click();
  await expect(page.getByRole('heading', { name: 'إدارة المنهج والمواد' })).toBeVisible();
  for (const width of [320, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      `curriculum at ${width}px`
    ).toBe(true);
  }
  await page.getByRole('button', { name: 'إضافة مادة', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'إضافة مادة للمنهج' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'إضافة مادة للمنهج' })).toHaveCount(0);

  await page.evaluate(() => localStorage.setItem('midad-home-theme', 'dark'));
  await page.goto('/admin/legacy');
  await page.setViewportSize({ width: 390, height: 900 });
  await expect(page.locator('html')).toHaveAttribute('data-midad-theme', 'dark');
  await expect(page.locator('.admin-quick-links button').first()).toBeVisible();
  await page.screenshot({
    path: 'test-results/admin-review/overview-dark-390.png',
    fullPage: true,
  });
});
