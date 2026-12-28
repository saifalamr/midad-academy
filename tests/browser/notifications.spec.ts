import { previewLogin } from './fixtures/preview-auth';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
test('parents control WhatsApp consent and administration sees the honest integration status on all screen sizes', async ({
  page,
  request,
  browser,
}) => {
  const login = async (email: string) => (await previewLogin(request, email)).token;
  const url = new URL(process.env.DATABASE_URL!);
  expect(['127.0.0.1', 'localhost']).toContain(url.hostname);
  expect(url.port).toBe('5433');
  const prisma = new PrismaClient();
  await prisma.user.update({
    where: { email: 'parent@preview.midad.test' },
    data: { whatsappPhone: '201000000000', whatsappOptIn: false },
  });
  await prisma.$disconnect();
  const parentToken = await login('parent@preview.midad.test');
  await page.addInitScript((token) => localStorage.setItem('token', token), parentToken);
  await page.goto('/parent/notifications');
  await expect(page.getByRole('heading', { name: 'مركز الإشعارات' })).toBeVisible();
  await page.goto('/parent/settings');
  const consent = page.getByRole('checkbox', { name: 'إشعارات واتساب' });
  await expect(page.getByRole('textbox', { name: 'رقم الجوال' })).toHaveValue('201000000000');
  await expect(consent).not.toBeChecked();
  await consent.check();
  await page.getByRole('button', { name: 'حفظ الإعدادات' }).click();
  await expect(page.getByRole('status')).toContainText('حُفظت الإعدادات');
  await page.reload();
  await expect(consent).toBeChecked();
  await consent.uncheck();
  await page.getByRole('button', { name: 'حفظ الإعدادات' }).click();
  await expect(page.getByRole('status')).toContainText('حُفظت الإعدادات');
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'رقم الجوال' })).toHaveValue('+201000000000');
  await expect(consent).not.toBeChecked();
  const optional = page.locator('details').filter({ hasText: 'الإشعارات الاختيارية واللغة' });
  await optional.locator('summary').first().click();
  await optional.locator('select[name=language]').selectOption('en');
  await optional.locator('input[name=email]').check();
  await optional.locator('input[value=HOMEWORK]').check();
  await optional.getByRole('button', { name: 'حفظ تفضيلات الإرسال' }).click();
  await expect(optional.getByRole('status')).toHaveText('تم حفظ التفضيلات');
  await page.reload();
  await optional.locator('summary').first().click();
  await expect(optional.locator('input[value=HOMEWORK]')).toBeChecked();
  await page.locator('header').getByRole('button', { name: 'Switch to English' }).click();
  await expect(
    page.getByText('Optional notifications and language', { exact: true })
  ).toBeVisible();
  for (const width of [320, 820, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
    ).toBeTruthy();
  }
  const admin = await login('admin@preview.midad.test');
  const context = await browser.newContext();
  await context.addInitScript((token) => localStorage.setItem('token', token), admin);
  const adminPage = await context.newPage();
  await adminPage.goto('http://127.0.0.1:3000/admin/notifications');
  await expect(
    adminPage.getByRole('heading', { name: 'الإرسال التلقائي غير مفعّل' })
  ).toBeVisible();
  await expect(
    adminPage
      .getByRole('list', { name: 'جاهزية خدمة واتساب' })
      .getByRole('listitem')
      .filter({ hasText: 'رمز وصول مزود واتساب' })
  ).toContainText(/رمز وصول مزود واتساب:\s*يحتاج إعداد/);
  await expect(adminPage.getByText('رسائل تأكيد التسجيل', { exact: false })).toBeVisible();
  await adminPage.getByText('قواعد الإرسال والقوالب', { exact: true }).click();
  const rules = adminPage.locator('details').filter({ hasText: 'قواعد الإرسال والقوالب' });
  await rules.getByRole('combobox').selectOption('REMINDER');
  await rules.locator('[name=minutes]').fill('25');
  await rules.locator('[name=en]').fill('Upcoming class');
  await expect(rules.getByText('Preview · Upcoming class')).toBeVisible();
  await rules.getByRole('button', { name: 'حفظ تفضيلات الإرسال' }).click();
  await expect(rules.getByRole('status')).toHaveText('تم حفظ التفضيلات');
  for (const width of [320, 820, 1440]) {
    await adminPage.setViewportSize({ width, height: 900 });
    expect(
      await adminPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
    ).toBeTruthy();
  }
  await adminPage.locator('header').getByRole('button', { name: 'Switch to English' }).click();
  await expect(adminPage.getByText('Delivery rules and templates', { exact: true })).toBeVisible();
  for (const width of [320, 820, 1440]) {
    await adminPage.setViewportSize({ width, height: 900 });
    await expect(adminPage.locator('html')).toHaveAttribute('dir', 'ltr');
    expect(
      await adminPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
    ).toBeTruthy();
  }
  await context.close();
});
