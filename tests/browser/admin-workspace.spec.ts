import { completeStaffMfa } from './fixtures/preview-auth';
import { expect, test } from '@playwright/test';

test('admin navigation follows work groups, keeps actions accessible, and stays RTL at every target width', async ({
  page,
}) => {
  await page.goto('/login');
  await page.locator('#email').fill('admin@preview.midad.test');
  await page.locator('#password').fill('MidadPreview2026!');
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await completeStaffMfa(page, 'admin@preview.midad.test');
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'لوحة الإدارة الرئيسية' })).toBeVisible();
  await page.goto('/admin/legacy');
  await expect(page.locator('.admin-overview .admin-metric')).toHaveCount(5);

  const nav = page.locator('.workspace-nav');
  for (const label of [
    'لوحة الإدارة',
    'طلبات التسجيل',
    'طلبات الأسر',
    'الحصص والمتابعة',
    'الطلاب',
    'أولياء الأمور',
    'المعلمون',
    'الدورات والمواعيد',
    'المنهج والمحتوى',
    'تقييم المهارات',
    'سياسات الأكاديمية',
    'سجل التعديلات',
    'إعدادات التنبيهات',
    'حسابي',
    'زيارة الموقع',
  ]) {
    await expect(nav.getByRole('link', { name: label, includeHidden: true })).toHaveCount(1);
  }

  await page.locator('.admin-quick-links button').filter({ hasText: 'الطلاب' }).click();
  await expect(page).toHaveURL(/section=students/);
  await expect(page.getByRole('heading', { name: 'الطلاب', exact: true })).toBeVisible();
  await page.getByText('إنشاء حساب طالب', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'إنشاء حساب الطالب' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'بحث في الطلاب' }).fill('لا يوجد طالب بهذا الاسم');
  await expect(page.getByText('لا يوجد طالب يطابق البحث.')).toBeVisible();
  await page.getByRole('searchbox', { name: 'بحث في الطلاب' }).clear();

  await page.getByRole('button', { name: 'العودة للملخص' }).click();
  await page.locator('.admin-quick-links button').filter({ hasText: 'المعلمون' }).click();
  await page.getByText('إضافة معلم جديد', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'إنشاء حساب المعلم' })).toBeVisible();
  await page.getByRole('button', { name: 'العودة للملخص' }).click();
  await page.locator('.admin-quick-links button').filter({ hasText: 'الدورات والمواعيد' }).click();
  await page.getByText('إنشاء دورة جديدة', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'إنشاء الدورة' })).toBeVisible();

  for (const width of [320, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 850 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true
    );
    if (width <= 700) {
      await page.getByRole('button', { name: 'فتح قائمة الإدارة' }).click();
      await expect(nav.getByRole('link', { name: 'الدورات والمواعيد' })).toBeVisible();
      await expect
        .poll(async () => {
          const bounds = await nav.boundingBox();
          return Math.abs(bounds!.x + bounds!.width - width);
        })
        .toBeLessThan(1);
      await page.keyboard.press('Escape');
      await expect(nav.getByRole('link', { name: 'الدورات والمواعيد' })).toBeHidden();
    } else {
      const bounds = await nav.boundingBox();
      expect(bounds!.x + bounds!.width).toBeCloseTo(width, 0);
      await expect(nav.getByRole('link', { name: 'الدورات والمواعيد' })).toHaveAttribute(
        'aria-current',
        'page'
      );
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await nav.getByRole('link', { name: 'طلبات التسجيل' }).click();
  await expect(page).toHaveURL(/view=applications/);
  await expect(page.getByRole('heading', { name: 'طلبات التسجيل والدفع' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'طلبات التسجيل' })).toHaveAttribute(
    'aria-current',
    'page'
  );
});
