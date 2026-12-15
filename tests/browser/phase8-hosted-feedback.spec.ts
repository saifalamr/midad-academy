import { expect, test } from '@playwright/test';

const teacher = { id: 'teacher', name: 'أ. سارة المنصور', role: 'TEACHER' };
const overview = { courses: [], sessions: [], upcomingPlacements: [], counts: { courses: 0, students: 1, pendingHomework: 1, pendingWriting: 0, pendingReports: 1, placements: 0 }, messages: [] };

test('first teacher MFA confirmation keeps recovery codes and continues to the redesigned dashboard', async ({ page, context }) => {
  let verified = false;
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.route('**/api/auth/me', async (route) => {
    if (verified) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      await route.fulfill({ json: { data: teacher } });
    } else await route.fulfill({ status: 401, json: { error: 'Unauthorized' } });
  });
  await page.route('**/api/auth/login', (route) => route.fulfill({ json: { data: { mfaRequired: true, mode: 'setup' } } }));
  await page.route('**/api/auth/mfa/enroll', (route) => route.fulfill({ json: { data: { secret: 'JBSWY3DPEHPK3PXP', otpauthUrl: 'otpauth://totp/MIDAD:teacher%40example.test?secret=JBSWY3DPEHPK3PXP&issuer=MIDAD&digits=6&period=30' } } }));
  await page.route('**/api/auth/mfa/confirm', (route) => { verified = true; return route.fulfill({ json: { data: { user: teacher }, recoveryCodes: ['ABCD1234ABCD1234ABCD', 'DCBA4321DCBA4321DCBA'] } }); });
  await page.route('**/api/teacher/experience', (route) => route.fulfill({ json: { data: overview } }));
  await page.goto('/login');
  await page.locator('#email').fill('teacher@example.test');
  await page.locator('#password').fill('valid-password');
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await page.getByRole('button', { name: 'بدء إعداد المصادقة' }).click();
  await expect(page.locator('.phase2-mfa-qr')).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(page.locator('.phase2-mfa-key code')).toHaveText('JBSW Y3DP EHPK 3PXP');
  await page.getByRole('button', { name: 'نسخ المفتاح' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('JBSWY3DPEHPK3PXP');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.locator('.phase2-auth')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: 'Set up an authenticator' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch to Arabic' }).click();
  await page.locator('input[autocomplete="one-time-code"]').fill('123456');
  await page.getByRole('button', { name: 'تأكيد الرمز' }).click();
  await expect(page.getByText('ABCD1234ABCD1234ABCD')).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByText('ABCD1234ABCD1234ABCD')).toBeVisible();
  await expect(page.locator('#email')).toHaveCount(0);
  await page.getByRole('button', { name: 'تم حفظ الرموز — المتابعة' }).click();
  await expect(page).toHaveURL(/\/teacher$/);
  await expect(page.locator('.teacher-stitch')).toBeVisible();
});

test('teacher More stays in Phase 8 and language follows the saved setting', async ({ page }) => {
  let assignments = 5;
  await page.route('**/api/auth/me', (route) => route.fulfill({ json: { data: teacher } }));
  await page.route('**/api/teacher/experience', (route) => route.fulfill({ json: { data: { ...overview, counts: { ...overview.counts, pendingHomework: assignments } } } }));
  await page.route('**/api/teacher/batch-d/security', (route) => route.fulfill({ json: { data: { name: teacher.name, email: 'teacher@example.test', avatarUrl: null, mfaEnabled: true, remainingRecoveryCodes: 10 } } }));
  await page.goto('/teacher');
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  await page.getByRole('link', { name: 'المزيد', exact: true }).last().click();
  await expect(page).toHaveURL(/\/teacher\/more$/);
  await expect(page.locator('.teacher-more')).toBeVisible();
  await expect(page.locator('.teacher-more a[href="/teacher/legacy"]')).toHaveCount(0);
  await expect(page.locator('.teacher-more a[href="/teacher/communication"]')).toBeVisible();
  await page.goto('/teacher/security');
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  await page.getByRole('combobox', { name: 'لغة لوحة التحكم' }).selectOption('en');
  await expect(page.getByText('Enabled and required • 10 recovery codes remaining')).toBeVisible();
  await page.goto('/teacher/more');
  await expect(page.locator('.teacher-stitch')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: 'Teaching and content' })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto('/teacher');
  await expect(page.getByText('5 assignments')).toBeVisible();
  expect(await page.locator('main section.grid article').evaluateAll((cards) => cards.every((card) => card.scrollWidth <= card.clientWidth))).toBe(true);
  assignments = 1;
  await page.reload();
  await expect(page.getByText('1 assignment')).toBeVisible();
  await page.goto('/login');
  await expect(page.locator('.phase2-auth')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});
