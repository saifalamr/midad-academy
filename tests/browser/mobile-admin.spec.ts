import { test, expect } from '@playwright/test';
import { previewLogin } from './fixtures/preview-auth';
test('admin dashboard mobile navigation opens Game City and Studio', async ({ page, request }) => {
  const user = await previewLogin(request, 'admin@preview.midad.test');
  await page.addInitScript((token) => localStorage.setItem('token', token), user.token);
  await page.goto('/admin');
  const more = page.getByRole('button', { name: /^(المزيد|More)$/ });
  const dialog = page.getByRole('dialog', { name: /المزيد|More/ });
  for (const width of [320, 390, 430, 768]) {
    await page.setViewportSize({ width, height: 820 });
    await more.click();
    if (process.env.MIDAD_CAPTURE)
      await page.screenshot({
        path: process.env.MIDAD_CAPTURE + '/menu-' + page.viewportSize()?.width + '.png',
      });
    await expect(dialog.getByRole('link')).toHaveCount(27);
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
  }
  await more.click();
  if (process.env.MIDAD_CAPTURE)
    await page.screenshot({
      path: process.env.MIDAD_CAPTURE + '/menu-' + page.viewportSize()?.width + '.png',
    });
  await dialog.getByRole('link', { name: /مدينة الألعاب|Game City/ }).click();
  await expect(page).toHaveURL(/screen=game-city/);
  await more.click();
  if (process.env.MIDAD_CAPTURE)
    await page.screenshot({
      path: process.env.MIDAD_CAPTURE + '/menu-' + page.viewportSize()?.width + '.png',
    });
  await dialog.getByRole('link', { name: /منشئ الألعاب|Game Builder/ }).click();
  await page
    .locator('summary')
    .filter({ hasText: /استوديو محتوى الألعاب|Game Content Studio/ })
    .click();
  await expect(page.locator('details[open]')).not.toHaveCount(0);
  if (process.env.MIDAD_CAPTURE)
    await page.screenshot({ path: process.env.MIDAD_CAPTURE + '/studio.png' });
  await page.goBack();
  await expect(page).toHaveURL(/screen=game-city/);

  await page.getByRole('button', { name: 'Switch to English' }).first().click();
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(dialog.getByRole('link', { name: /Game City/ })).toHaveAttribute(
    'aria-current',
    'page'
  );
  if (process.env.MIDAD_CAPTURE)
    await page.screenshot({ path: process.env.MIDAD_CAPTURE + '/menu-en.png' });
});
