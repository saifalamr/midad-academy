import { completeStaffMfa } from './fixtures/preview-auth';
import { expect, test } from '@playwright/test';

const roles = [
  { name: 'parent', home: '/parent', current: 'ملخص أبنائي', secondary: 'واجبات أبنائي' },
  { name: 'student', home: '/student', current: 'خطوتي التالية', secondary: 'واجباتي' },
  { name: 'teacher', home: '/teacher', current: 'حصصي', secondary: 'تقارير الحصص' },
] as const;

test('role workspaces preserve actions and fit phone, tablet, and desktop', async ({ browser }) => {
  test.setTimeout(180000);
  const widths = [320, 390, 430, 768, 1024, 1440, 1920];
  const output = process.env.ROLE_UI_CAPTURE_DIR;
  for (const role of roles) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto('/login');
    await page.locator('#email').fill(`${role.name}@preview.midad.test`);
    await page.locator('#password').fill('MidadPreview2026!');
    await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
    if (role.name === 'teacher') await completeStaffMfa(page, 'teacher@preview.midad.test');
    await expect(page).toHaveURL(new RegExp(`${role.home}$`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.student-stitch').first()).toBeVisible();
    const logo = page.locator('header img.midad-logo:visible').first();
    await expect(logo).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(logo).toHaveCSS('padding', '0px');
    await expect(logo).toHaveCSS('object-fit', 'contain');
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
      await expect.poll(
        () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        { message: `${role.name} dashboard overflows at ${width}px` }
      ).toBe(true);
      if (output && [390, 768, 1440].includes(width))
        await page.screenshot({ path: `${output}/${role.name}-${width}.png`, fullPage: true });
    }
    await page.goto('/account');
    const nav = page.locator('#workspace-navigation');
    const current = nav.locator('a').filter({ hasText: role.current });
    const secondary = nav.locator('a').filter({ hasText: role.secondary });
    await expect(current).toHaveAttribute('href', role.home);
    await expect(nav.locator('a[href="/account"]')).toHaveAttribute('aria-current', 'page');
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 800 ? 844 : 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        `${role.name} overflows at ${width}px`
      ).toBeTruthy();
      if (width <= 700) {
        const toggle = page.getByRole('button', { name: 'فتح قائمة الصفحات' });
        await expect(toggle).toBeVisible();
        await toggle.click();
        await expect(current).toBeVisible();
        await expect(secondary).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(secondary).toBeHidden();
      } else {
        await expect(current).toBeVisible();
        await expect(secondary).toBeVisible();
      }
      if (output && [390, 768, 1440].includes(width))
        await page.screenshot({ path: `${output}/${role.name}-account-${width}.png`, fullPage: true });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'فتح قائمة الصفحات' }).click();
    await secondary.click();
    await expect(page).toHaveURL(
      new RegExp(
        role.name === 'parent'
          ? '/parent/homework$'
          : role.name === 'student'
            ? '/student/homework$'
            : '/teacher/reports$'
      )
    );
    if (role.name !== 'teacher') {
      await expect(page.locator('.student-stitch').first()).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL('/account');
      await expect(page.locator('.account-grid')).toBeVisible();
      await expect(nav.locator('a[href="/account"]')).toHaveAttribute('aria-current', 'page');
    } else await expect(secondary).toHaveAttribute('aria-current', 'page');
    // A student can already have dark mode saved in the profile.
    const light = page.getByRole('button', { name: 'تفعيل الوضع الفاتح' });
    const dark = page.getByRole('button', { name: 'تفعيل الوضع الداكن' });
    await expect(light.or(dark)).toBeVisible();
    if (await light.isVisible()) {
      await light.click();
      await expect(page.locator('html')).toHaveAttribute('data-midad-theme', 'light');
    }
    await dark.click();
    await expect(light).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('html')).toHaveAttribute('data-midad-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-midad-theme', 'dark');
    if (output && role.name === 'parent')
      await page.screenshot({ path: `${output}/parent-dark-390.png`, fullPage: true });
    await context.close();
  }
});
