import { test, expect, type Page } from '@playwright/test';

async function englishHome(page: Page) {
  await page.goto('/');
  const control = page.locator('.stitch-language');
  await expect(control).toHaveAccessibleName('Switch to English');
  await control.press('Enter');
  await expect(page.getByRole('heading', { name: 'Learn Arabic through play' })).toBeVisible();
  await expect(control).toHaveAccessibleName('Switch to Arabic');
}

test('homepage switches both layouts, navigation and footer without overflow', async ({ page }) => {
  await page.route('**/api/courses/catalog', (route) => route.fulfill({ json: { data: [] } }));
  await englishHome(page);
  for (const width of [280, 320, 390, 411, 430, 768, 1024, 1180, 1251, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByText('No monthly courses are listed right now.')).toBeVisible();
    if (width < 1024) await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.locator('header nav:visible a')).toHaveCount(5);
    expect((await page.locator('.stitch-home').innerText()).replace('العربية', '')).not.toMatch(
      /[ء-ي]/
    );
    if (width < 1024) await page.getByRole('button', { name: 'Close menu' }).click();
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              Math.max(
                document.documentElement.scrollWidth,
                document.querySelector('.stitch-header-inner')!.scrollWidth
              ) - innerWidth
          ),
        { message: String(width) }
      )
      .toBeLessThanOrEqual(1);
    if ([390, 1024].includes(width))
      await page.screenshot({ path: `test-results/home-en-${width}.png` });
  }
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-midad-theme', 'dark');
  await page.locator('.stitch-footer-language').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
});

test('English catalog recovers from errors and keeps Arabic course content', async ({ page }) => {
  let failed = false;
  await page.route('**/api/courses/catalog', (route) =>
    failed
      ? route.fulfill({ status: 503 })
      : route.fulfill({
          json: {
            data: [
              {
                id: 'localized',
                title: 'القراءة',
                description: 'نص الدرس',
                month: '2026-11',
                ageGroup: '6–9',
                price: 59.5,
                currency: 'USD',
                teacherName: 'ليلى',
                availableSeats: 2,
                timeZone: 'Africa/Cairo',
                sessions: [],
              },
            ],
          },
        })
  );
  await englishHome(page);
  await expect(page.locator('.catalog-card')).toContainText('القراءة');
  await expect(page.locator('.catalog-card')).toContainText('$59.50');
  const url = await page.getByRole('link', { name: 'Ask about the course' }).getAttribute('href');
  expect(new URL(url!).searchParams.get('text')).toContain('Hello,');
  failed = true;
  await page.reload();
  await expect(page.getByText('Could not load courses.')).toBeVisible();
  failed = false;
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.locator('.catalog-card')).toContainText('November 2026');
});

for (const registration of [false, true]) {
  test(
    'homepage language survives ' + (registration ? 'registration' : 'login') + ' and reload',
    async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await englishHome(page);
      await page.locator(registration ? '.stitch-join' : '.stitch-login').click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await page
        .locator('#email')
        .fill(registration ? 'language-parent@midad.test' : 'parent@preview.midad.test');
      await page
        .locator('#password')
        .fill(registration ? 'TestingPassword2026!' : 'MidadPreview2026!');
      if (registration) {
        await page.locator('#name').fill('Browser parent');
        await page.locator('#whatsappPhone').fill('+905001234567');
        await page.getByRole('checkbox').last().check();
      }
      await page.locator('form button[type=submit]').click();
      await expect(page).toHaveURL(registration ? /\/academy\?start=1$/ : /\/parent$/);
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    }
  );
}
