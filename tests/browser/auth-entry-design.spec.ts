import { test, expect } from '@playwright/test';

test('Phase 2 entry screens retain parent registration, language, theme, and narrow layouts', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.fulfill({ status: 401, json: { error: 'Unauthorized' } }));
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'مرحباً بعودتك' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'أنشئ حساب ولي أمر' })).toHaveAttribute('href', '/register');
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
  await page.getByRole('button', { name: 'تفعيل الوضع الداكن' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-midad-theme', 'dark');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.locator('.phase2-auth')).toHaveAttribute('dir', 'ltr');
  await page.getByRole('link', { name: 'Create a parent account' }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.locator('.phase2-auth')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('html')).toHaveAttribute('data-midad-theme', 'dark');
  await expect(page.getByRole('heading', { name: 'Create your account and start your child’s journey' })).toBeVisible();
  expect(await page.locator('input[type="email"]').count()).toBe(1);
  expect(await page.locator('input[type="tel"]').count()).toBe(1);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
});
