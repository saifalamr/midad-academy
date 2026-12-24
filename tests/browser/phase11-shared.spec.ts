import { test, expect } from '@playwright/test';

test('shared system states honor language, theme, and mobile width', async ({ page }) => {
  await page.goto('/a-page-that-does-not-exist');
  await expect(page.getByRole('heading', { name: 'الصفحة غير موجودة' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.evaluate(() => { localStorage.setItem('midad-language:guest','en'); localStorage.setItem('midad-home-theme','dark'); });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  expect(await page.evaluate(() => [document.documentElement.dir,document.documentElement.dataset.midadTheme])).toEqual(['ltr','dark']);
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/forbidden');
  await expect(page.getByRole('heading', { name: 'Access denied (403)' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('maintenance view replaces protected dashboards for each non-admin role', async ({ page }) => {
  await page.route('**/api/system/status', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"data":{"maintenance":true}}' }));
  for (const role of ['STUDENT','PARENT','TEACHER'] as const) {
    await page.route('**/api/auth/me', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { id: role.toLowerCase(), name: role, role } }) }));
    await page.goto(`/${role.toLowerCase()}`);
    await expect(page.getByRole('heading', { name: 'نطوّر المنصة لأجلكم' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.unroute('**/api/auth/me');
  }
  await page.route('**/api/auth/me', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"data":{"id":"admin","name":"Admin","role":"ADMIN"}}' }));
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'نطوّر المنصة لأجلكم' })).toHaveCount(0);
});

test('an upstream 503 preserves the session and offers retry, while explicit maintenance blocks access', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('token', 'cookie'));
  let unavailable = true;
  await page.route('**/api/auth/me', route => route.fulfill({
    status: 503, json: unavailable ? { error: 'Offline' } : { code: 'MAINTENANCE_MODE' },
  }));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'تعذر تحميل حسابك' })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('token'))).toBe('cookie');
  unavailable = false;
  await page.getByRole('button', { name: 'إعادة المحاولة', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'نطوّر المنصة لأجلكم' })).toBeVisible();
});
