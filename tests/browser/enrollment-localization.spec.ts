import { test, expect } from '@playwright/test';

test('localized validation distinguishes reset, registration and throttled recovery', async ({
  page,
}) => {
  await page.goto('/login');
  await page.locator('.phase2-language').click();
  await page.goto('/reset-password?token=' + 'a'.repeat(64));
  await page.locator('#password').fill('ExamplePassword1!');
  await page.locator('#confirmation').fill('ExamplePassword2!');
  await page.locator('form button[type=submit]').click();
  await expect(page.getByText('Passwords do not match.')).toBeVisible();
  await page.route('**/api/auth/forgot-password', (r) => r.fulfill({ status: 429, json: {} }));
  await page.goto('/forgot-password');
  await page.locator('input[type=email]').fill('family@example.test');
  await page.locator('form button[type=submit]').click();
  await expect(page.getByText(/Too many attempts/)).toBeVisible();
  await page.route('**/api/auth/register', (r) => r.fulfill({ status: 409, json: {} }));
  await page.goto('/register');
  await page.locator('#name').fill('Test parent');
  await page.locator('#email').fill('family@example.test');
  await page.locator('#password').fill('TestingPassword2026!');
  await page.locator('#whatsappPhone').fill('+905001234567');
  await page.getByRole('checkbox').last().check();
  await page.locator('form button[type=submit]').click();
  await expect(page.getByText(/already registered/)).toBeVisible();
});

test('English parent enrollment, placement and payment states follow the signed-in account', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/login');
  await page.locator('.phase2-language').click();
  await page.locator('#email').fill('parent@preview.midad.test');
  await page.locator('#password').fill('MidadPreview2026!');
  await page.locator('form button[type=submit]').click();
  await expect(page).toHaveURL(/\/parent$/);
  const child = { id: 'child', age: 8, user: { name: 'Student' } };
  const course = {
    id: 'example',
    title: 'القراءة',
    description: 'نص الدرس',
    price: 50,
    currency: 'USD',
    level: 'beginner',
    ageGroup: '7–9',
    sessions: [],
    availableSeats: 2,
    format: 'GROUP',
    timeZone: 'UTC',
    teacherName: 'Teacher',
    billingPeriod: 'MONTHLY',
  };
  for (const [path, data] of Object.entries({
    'courses/catalog': [course],
    'academy/children': [child],
    'academy/applications': [
      {
        id: 'app',
        student: child,
        course,
        status: 'WAITLIST',
        paymentStatus: 'UNPAID',
        currency: 'USD',
        quotedAmount: 50,
      },
    ],
    'placement/questions': [],
    'placement/slots': [],
    'placement/bookings': [],
  })) {
    await page.route('**/api/' + path, (r) => r.fulfill({ json: { data } }));
  }
  const routes = [
    ['/catalog', 'القراءة'],
    ['/catalog/example', 'Beginner'],
    ['/select-child?course=example', 'Student'],
    ['/placement', 'Discover your child'],
    ['/placement/book', 'Available times'],
    ['/placement/test?child=child', 'No assessment questions'],
    ['/placement/results', 'This assessment is not in your account.'],
    ['/placement/manage', 'Only teachers'],
    ['/enrollment?course=example&child=child', 'Student'],
    ['/enrollment/payment?application=app', 'Waitlist'],
    ['/enrollment/confirmation?application=app', 'Unpaid'],
    ['/enrollment/payment', 'Application not found'],
    ['/courses', 'Search courses'],
    ['/academy?start=1', 'Enroll your child in a course'],
  ];
  for (const [i, [url, expected]] of routes.entries()) {
    await page.setViewportSize({ width: [390, 768, 1440][i % 3], height: 900 });
    await page.goto(url);
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('body'), url).toContainText(expected);
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), {
        message: url,
      })
      .toBeLessThanOrEqual(1);
  }
  await page.goto('/enrollment/confirmation?application=app');
  await page.locator('.course-language').click();
  await expect(page.locator('main')).toContainText('قائمة الانتظار');
  await expect(page.locator('main')).toContainText('لم يسجل دفع');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
});
