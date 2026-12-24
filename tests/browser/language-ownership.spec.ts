import { test, expect, type Page } from '@playwright/test';

async function check(page: Page, lang: 'en' | 'ar') {
  await expect(page.locator('html')).toHaveAttribute('lang', lang);
  await expect(page.locator('html')).toHaveAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
}

test('guest choice follows registration routes and synchronizes between tabs', async ({
  page,
  context,
}) => {
  await context.route('**/api/system/status', (route) =>
    route.fulfill({ json: { data: { defaultLanguage: 'en' } } })
  );
  // Earlier versions also wrote the signed-in student's language here.
  await context.addInitScript(() => localStorage.setItem('midad-auth-language', 'ar'));
  const other = await context.newPage();
  await page.goto('/login');
  await other.goto('/register');
  await check(page, 'en');
  await check(other, 'en');
  await page.locator('.phase2-language').click();
  await check(other, 'ar');
  await expect(other.locator('.phase2-auth')).toHaveAttribute('dir', 'rtl');
  await other.reload();
  await expect(other.getByRole('heading', { name: 'أنشئ حسابك وابدأ رحلة طفلك' })).toBeVisible();
  await other.locator('.phase2-language').click();
  await check(page, 'en');
  await page.reload();
  await expect(page.locator('.phase2-auth')).toHaveAttribute('dir', 'ltr');
});

test('verified identities restore parent and child choices without leaking to another family', async ({
  page,
  context,
}) => {
  let user: { id: string; role: string; studentProfile?: { uiLanguage: string } } | null = null;
  await context.route('**/api/auth/me', (route) =>
    route.fulfill({ status: user ? 200 : 401, json: { data: user } })
  );
  await context.route('**/api/system/status', (route) =>
    route.fulfill({ json: { data: { defaultLanguage: 'ar' } } })
  );
  await page.goto('/login');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await check(page, 'en');
  const parent = { id: 'p1', role: 'PARENT' };
  user = parent;
  await page.goto('/forbidden');
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('midad-language:user:p1')))
    .toBe('en');
  expect(await page.evaluate(() => localStorage.getItem('midad-language:guest'))).toBeNull();
  const other = await context.newPage();
  await other.goto('/forbidden');
  await check(other, 'en');
  async function switchTo(next: typeof user | null) {
    user = next;
    await page.evaluate(() => window.dispatchEvent(new Event('midad-auth')));
  }
  await switchTo({ id: 'child', role: 'STUDENT', studentProfile: { uiLanguage: 'ar' } });
  await check(page, 'ar');
  await check(other, 'ar');
  await switchTo(parent);
  await check(page, 'en');
  await check(other, 'en');
  await switchTo({ id: 'different', role: 'PARENT' });
  await check(page, 'ar');
  await check(other, 'ar');
  await switchTo(parent);
  await check(page, 'en');
  await switchTo(null);
  await check(page, 'ar');
});
