import { expect, test, type Page, type APIRequestContext } from '@playwright/test';
import { previewLogin } from './fixtures/preview-auth';

const api = 'http://127.0.0.1:4000/api';
async function status(request: APIRequestContext, token: string) {
  return (
    await request.get(api + '/auth/me', { headers: { Authorization: 'Bearer ' + token } })
  ).status();
}

async function enter(page: Page, token: string, path: string) {
  await page.addInitScript((value) => {
    if (!sessionStorage.started) {
      sessionStorage.started = 'yes';
      localStorage.setItem('token', value);
    }
  }, token);
  await page.goto(path);
}

const actions = {
  admin: ['/account', '/admin?screen=security'],
  parent: ['/parent/settings', '/parent/settings#security'],
  teacher: ['/account', '/teacher/security'],
  student: ['/student/profile', '/student/profile?settings=security'],
};

for (const [role, [account, security]] of Object.entries(actions)) {
  test(
    role + ' avatar, keyboard, appearance and single session logout',
    async ({ page, request }) => {
      test.setTimeout(90000);
      const { token } = await previewLogin(request, role + '@preview.midad.test');
      await enter(page, token, '/' + role);
      const trigger = page.getByRole('button', { name: /^(قائمة الحساب|Account menu)$/ });
      const menu = page.getByRole('navigation', { name: /^(قائمة الحساب|Account menu)$/ });
      for (const width of [390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        for (const english of [false, true]) {
          await expect(page.locator('html')).toHaveAttribute('dir', english ? 'ltr' : 'rtl');
          await page.evaluate(
            (dark) => (document.documentElement.dataset.midadTheme = dark ? 'dark' : 'light'),
            english
          );
          await expect(trigger).toBeInViewport();
          await trigger.press('Enter');
          await expect(menu).toBeInViewport({ ratio: 1 });
          await expect(
            menu.getByRole('link', { name: english ? 'Account settings' : 'إعدادات الحساب' })
          ).toHaveAttribute('href', account);
          await expect(
            menu.getByRole('link', { name: english ? 'Security settings' : 'إعدادات الأمان' })
          ).toHaveAttribute('href', security);
          await expect(
            menu.getByRole('button', { name: english ? 'Sign out' : 'تسجيل الخروج' })
          ).toBeVisible();
          if (width === 390)
            await page.screenshot({
              path: test.info().outputPath(role + english + '.png'),
              clip: { x: 0, y: 0, width, height: 290 },
            });
          await page.keyboard.press('Tab');
          await expect(menu.getByRole('link').first()).toBeFocused();
          await page.keyboard.press('Escape');
          await expect(trigger).toBeFocused();
          await expect(menu).toBeHidden();
          await page
            .locator('header')
            .getByRole('button', { name: english ? 'Switch to Arabic' : 'Switch to English' })
            .click();
          await expect(page.locator('html')).toHaveAttribute('lang', english ? 'ar' : 'en');
        }
      }
      await trigger.click();
      await menu.getByRole('link').first().click();
      await expect(page).toHaveURL(account);
      await page.goto('/' + role);
      await trigger.click();
      await menu.getByRole('link').last().click();
      await expect(page).toHaveURL(security);
      if (role === 'student')
        await expect(page.getByRole('dialog', { name: 'إعدادات الحساب' })).toBeVisible();
      await page.setViewportSize({
        width: role === 'teacher' ? 768 : role === 'admin' ? 1440 : 390,
        height: 900,
      });
      await page.goto('/' + role);
      await trigger.click();
      await menu.getByRole('button').click();
      const response = page.waitForResponse('**/api/auth/logout');
      await page
        .getByRole('alertdialog')
        .getByRole('button', { name: 'تسجيل الخروج', exact: true })
        .click();
      expect((await response).status()).toBe(200);
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByRole('alertdialog')).toHaveCount(0);
      expect(await status(request, token)).toBe(401);
    }
  );
}

test('admin security revokes one other session then ends all with one confirmation', async ({
  page,
  request,
  playwright,
}) => {
  test.setTimeout(145000);
  const login = () => previewLogin(request, 'admin@preview.midad.test');
  const { token } = await login();
  const mobile = await playwright.request.newContext({
    userAgent:
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/125.0 Mobile Safari/537.36',
  });
  const other = await previewLogin(mobile, 'admin@preview.midad.test');
  await mobile.dispose();
  await enter(page, token, '/admin?screen=security');
  const device = page.getByText('هاتف · Chrome · Android', { exact: true });
  await expect(device).toBeVisible();
  await expect(page.getByText(/Mozilla\//)).toHaveCount(0);
  await device.locator('../..').getByRole('button', { name: 'إنهاء', exact: true }).click();
  const dialog = page.getByRole('alertdialog');
  const revoke = page.waitForResponse(/security\/sessions\/[^/]+\/revoke$/);
  await dialog.getByRole('button', { name: 'إنهاء', exact: true }).click();
  const response = await revoke;
  expect(response.status()).toBe(200);
  expect(response.request().headers()['content-type']).toBeUndefined();
  await expect(device).toHaveCount(0);
  expect(await status(request, other.token)).toBe(401);
  expect(await status(request, token)).toBe(200);
  const another = await login();
  await page.getByRole('button', { name: 'إنهاء جميع الجلسات', exact: true }).click();
  const all = page.waitForResponse(/security\/logout-all$/);
  await dialog.getByRole('button', { name: 'تسجيل الخروج', exact: true }).click();
  expect((await all).status()).toBe(200);
  await expect(page).toHaveURL(/\/login$/);
  await expect(dialog).toHaveCount(0);
  expect(await status(request, token)).toBe(401);
  expect(await status(request, another.token)).toBe(401);
});

test('parent can cancel logout-all, then sign out both devices', async ({ page, request }) => {
  const email = 'parent@preview.midad.test';
  const current = await previewLogin(request, email);
  const other = await previewLogin(request, email);
  await enter(page, current.token, '/parent/settings');
  const signOut = page.getByRole('button', { name: 'تسجيل الخروج من جميع الأجهزة' });
  await signOut.click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'إلغاء' }).click();
  expect(await status(request, current.token)).toBe(200);
  expect(await status(request, other.token)).toBe(200);
  await signOut.click();
  const response = page.waitForResponse('**/api/parent/settings/logout-all');
  await dialog.getByRole('button', { name: 'تسجيل الخروج', exact: true }).click();
  expect((await response).status()).toBe(200);
  await expect(page).toHaveURL(/\/login$/);
  await expect(dialog).toHaveCount(0);
  expect(await status(request, current.token)).toBe(401);
  expect(await status(request, other.token)).toBe(401);
});
