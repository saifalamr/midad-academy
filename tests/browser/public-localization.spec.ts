import { expect, test } from '@playwright/test';

test('public information switches language across routes and responsive menus', async ({
  page,
}) => {
  await page.goto('/about');
  await expect(page.locator('h1')).toHaveText('عن مداد');
  await page.setViewportSize({ width: 390, height: 840 });
  await page.locator('.nav-burger').click();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  for (const [i, route] of [
    'about',
    'curriculum',
    'teachers',
    'help',
    'contact',
    'terms',
    'privacy',
  ].entries()) {
    await page.setViewportSize({ width: [390, 768, 1440][i % 3], height: 850 });
    await page.goto('/' + route);
    await expect(page.locator('main')).toHaveAttribute('dir', 'ltr');
    expect(await page.locator('main').innerText()).not.toMatch(/[ء-ي]/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true
    );
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Switch to Arabic' }).click();
  for (const route of ['about', 'curriculum', 'teachers', 'help', 'contact', 'terms', 'privacy']) {
    await page.goto('/' + route);
    await expect(page.locator('main')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('h1')).toHaveText(/[ء-ي]/);
  }
});
test('checkout returns translate cancellation, missing session, review and active enrollment', async ({
  page,
}) => {
  await page.goto('/payment/cancel');
  await expect(page.locator('h1')).toHaveText('أُلغي الدفع');
  await page.goto('/payment/success');
  await expect(page.locator('h1')).toHaveText('تعذر تأكيد الدفع');
  await page.goto('/login');
  await page.locator('.phase2-language').click();
  await page.goto('/payment/cancel');
  await expect(page.locator('h1')).toHaveText('Payment cancelled');
  await page.route('**/api/auth/me', (r) =>
    r.fulfill({
      json: { data: { id: 'return-test', role: 'STUDENT', studentProfile: { uiLanguage: 'en' } } },
    })
  );
  await page.addInitScript(() => localStorage.setItem('token', 'cookie'));
  let review = true;
  let payment = { amount: 42, currency: 'USD' };
  await page.route('**/api/payments/confirm', (r) =>
    r.fulfill({
      json: {
        data: {
          requiresReview: review,
          enrollment: { status: 'ACTIVE' },
          course: { title: 'القراءة', price: 42, currency: 'USD' },
          payment,
        },
      },
    })
  );
  await page.goto('/payment/success?session_id=example');
  await expect(page.getByText(/Do not pay again/)).toBeVisible();
  review = false;
  await page.reload();
  await expect(page.locator('h1')).toHaveText('Payment successful!');
  await expect(page.locator('body')).toContainText('42.00 USD');
  payment = { amount: 42, currency: 'JPY' };
  await page.reload();
  await expect(page.locator('body')).toContainText('42 JPY');
  payment = { amount: 42.123, currency: 'KWD' };
  await page.reload();
  await expect(page.locator('body')).toContainText('42.123 KWD');
  await expect(page.locator('body')).toContainText('القراءة');
});
