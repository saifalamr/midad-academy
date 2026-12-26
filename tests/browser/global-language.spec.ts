import { expect, test } from '@playwright/test';
import { previewLogin } from './fixtures/preview-auth';

const areas = {
  public: [
    '/',
    '/about',
    '/login',
    '/register',
    '/catalog',
    '/lesson-sample',
    '/payment/cancel',
    '/payment/success',
  ],
  student: [
    '/student',
    '/student/courses',
    '/student/profile',
    '/student/games',
    '/student/rewards',
    '/student/inventory',
    '/student/pets',
    '/student/cards',
  ],
  parent: ['/parent', '/parent/children', '/parent/reports'],
  teacher: ['/teacher', '/teacher/calendar', '/teacher/homework'],
  admin: [
    '/admin',
    '/admin/notifications',
    '/admin/game-city',
    '/admin?screen=applications',
    '/admin?screen=finance',
    '/admin?screen=reports',
    '/admin?screen=game-city',
  ],
};

for (const [area, routes] of Object.entries(areas)) {
  test(
    area + ' top navigation switches language and persists after reload',
    async ({ page, request }) => {
      test.setTimeout(100000);
      if (area !== 'public') {
        const { token } = await previewLogin(request, area + '@preview.midad.test');
        await page.addInitScript((value) => localStorage.setItem('token', value), token);
      }
      const root = page.locator('html');
      const button = page
        .locator('header')
        .getByRole('button', { name: /^Switch to (English|Arabic)$/ });
      for (const route of routes) {
        await test.step(route, async () => {
          await page.goto(route);
          await expect(button).toBeVisible();
          await expect(page).toHaveURL(route);
          for (const width of [390, 768, 1440]) {
            await page.setViewportSize({ width, height: 850 });
            for (const lang of ['ar', 'en']) {
              await expect(root).toHaveAttribute('lang', lang);
              await expect(root).toHaveAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
              if (route === '/payment/success')
                await page.locator('dialog[open] .feedback-close').click();
              await expect(button).toBeInViewport({ ratio: 1 });
              await expect
                .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
                .toBeLessThanOrEqual(1);
              if (
                width === 390 &&
                (route === routes[0] || route === '/admin/notifications' || route === '/about')
              )
                await page
                  .locator('header')
                  .first()
                  .screenshot({
                    path: test.info().outputPath(route.replaceAll('/', '-') + lang + '.png'),
                  });
              await button.click();
              await expect(root).toHaveAttribute('lang', lang === 'ar' ? 'en' : 'ar');
              if (width === 390 && lang === 'ar' && route === routes[0]) {
                await page.reload();
                await expect(button).toHaveAccessibleName('Switch to Arabic');
              }
            }
          }
        });
      }
    }
  );
}
