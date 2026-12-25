import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { previewLogin } from './preview-auth';
const routes = [
  [
    ['dashboard', 'لوحة الإدارة الرئيسية', 'Admin dashboard'],
    ['people', 'دليل المستخدمين الموحد', 'User directory'],
    ['students', 'إدارة الطلاب', 'Student management'],
    ['parents', 'دليل أولياء الأمور', 'Parent directory'],
    ['teachers', 'دليل المعلمين', 'Teacher directory'],
    ['student-profile', 'Preview Student', 'Preview Student'],
    ['teacher-assignment', 'Preview Teacher', 'Preview Teacher'],
    ['security', 'أمان حساب الإدارة', 'Admin account security'],
    ['curricula', 'نظام إدارة المناهج الهرمي', 'Curriculum hierarchy'],
    ['curriculum-builder', 'منشئ المناهج', 'Curriculum builder'],
    ['content', 'مكتبة المحتوى التعليمي للإدارة', 'Admin content library'],
    ['courses', 'إدارة الدورات التعليمية', 'Course management'],
    ['course-builder', 'منشئ الدورات التعليمية', 'Course builder'],
    ['applications', 'إدارة طلبات التسجيل', 'Enrollment requests'],
    ['scheduling', 'الجدولة المركزية للأكاديمية', 'Academy scheduling'],
    ['classrooms', 'مراقبة الفصول الافتراضية المباشرة', 'Live classroom monitoring'],
    ['placement', 'إدارة اختبارات تحديد المستوى', 'Placement assessments'],
    ['placement-builder', 'بناء اختبار تحديد المستوى', 'Placement test builder'],
  ],
  [
    ['game-city', 'إدارة مدينة الألعاب التعليمية', 'Game City management'],
    ['game-builder', 'منشئ محتوى الألعاب التعليمية', 'Educational game builder'],
    ['gamification', 'إدارة نظام التحفيز والنقاط', 'Motivation and points'],
    ['store', 'إدارة متجر المكافآت', 'Reward store management'],
    ['pets', 'إدارة المرافقين الافتراضيين', 'Virtual pet management'],
    ['finance', 'لوحة الإدارة المالية', 'Finance dashboard'],
    ['payments', 'إدارة المدفوعات والفواتير', 'Payments and invoices'],
    ['subscriptions', 'إدارة الاشتراكات والباقات', 'Subscriptions and plans'],
    ['coupons', 'إدارة الخصومات والكوبونات', 'Discounts and coupons'],
    ['requests', 'إدارة طلبات الخدمة والدعم', 'Service and support requests'],
    ['communication', 'مركز التواصل والإعلانات', 'Communication and announcements'],
    ['notifications', 'إدارة الإشعارات والتنبيهات الآلية', 'Notifications and automated alerts'],
    ['reports', 'التقارير والتحليلات', 'Reports and analytics'],
    ['audit', 'سجل التدقيق والعمليات', 'Audit and activity log'],
    ['academy-settings', 'إعدادات الأكاديمية العامة', 'General academy settings'],
  ],
  [
    ['/admin/legacy', 'إدارة الأكاديمية', 'Academy management'],
    ['/admin/legacy?section=students', 'الطلاب', 'Students'],
    ['/admin/legacy?section=parents', 'أولياء الأمور', 'Parents'],
    ['/admin/legacy?section=teachers', 'المعلمون', 'Teachers'],
    ['/admin/legacy?section=courses', 'الدورات والمواعيد', 'Courses and scheduling'],
    ['/admin/game-city', 'إدارة مدينة الألعاب', 'Manage Game City'],
    ['/admin/notifications', 'إعدادات التنبيهات', 'Notification settings'],
    ['/admin/sessions/ID/details', 'الطلاب', 'الطلاب'],
    ['/admin/sessions/ID/materials', 'الطلاب', 'الطلاب'],
    ['/admin/sessions/ID/homework', 'الطلاب', 'الطلاب'],
    ['/account', 'حسابي', 'My account'],
  ],
  [
    ['/academy', 'متابعة تشغيل الأكاديمية', 'Academy operations'],
    ['/academy?view=applications', 'متابعة تشغيل الأكاديمية', 'Academy operations'],
    ['/academy?view=requests', 'متابعة تشغيل الأكاديمية', 'Academy operations'],
    ['/academy?view=schedule', 'متابعة تشغيل الأكاديمية', 'Academy operations'],
    ['/academy?view=skills', 'متابعة تشغيل الأكاديمية', 'Academy operations'],
    ['/academy?view=policy', 'متابعة تشغيل الأكاديمية', 'Academy operations'],
    ['/academy?view=audit', 'متابعة تشغيل الأكاديمية', 'Academy operations'],
    ['/academy?view=notices', 'متابعة تشغيل الأكاديمية', 'Academy operations'],
    ['/courses', 'الدورات الشهرية', 'Monthly courses'],
    ['/placement/manage', 'إدارة تحديد المستوى', 'Placement management'],
    ['/courses/preview-arabic/content', 'إدارة المنهج والمواد', 'Manage curriculum and materials'],
  ],
] as const;
export function adminRoutes(language: 'ar' | 'en', group: number) {
  test(language + ' admin ' + group, async ({ page, request }, info) => {
    test.setTimeout(120000);
    expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
    const db = new PrismaClient();
    const teacher = await db.teacherProfile.findFirstOrThrow({
      where: { user: { email: 'teacher@preview.midad.test' } },
    });
    const student = await db.studentProfile.findFirstOrThrow({
      where: { user: { email: 'student@preview.midad.test' } },
    });
    const session = await db.classSession.create({
      data: {
        teacherId: teacher.id,
        courseId: 'preview-arabic',
        title: 'الطلاب',
        scheduledAt: new Date(Date.now() + 3600000),
      },
    });
    await db.$disconnect();
    const { token } = await previewLogin(request, 'admin@preview.midad.test');
    await page.addInitScript(
      ({ token, language }) => {
        if (!sessionStorage.chosen) {
          localStorage.setItem('token', token);
          localStorage.setItem('midad-language:guest', language);
          sessionStorage.chosen = '1';
        }
      },
      { token, language }
    );
    const en = language === 'en',
      dir = en ? 'ltr' : 'rtl';
    for (const [i, [key, arTitle, enTitle]] of routes[group].entries()) {
      await test.step(key, async () => {
        const path = key.startsWith('/')
          ? key.replace('ID', session.id)
          : '/admin?screen=' +
            key +
            (key === 'student-profile'
              ? '&id=' + student.id
              : key === 'teacher-assignment'
                ? '&id=' + teacher.id
                : '');
        await page.setViewportSize({ width: [390, 768, 1440][i % 3], height: 850 });
        await page.goto(path);

        await expect(page.locator('html')).toHaveAttribute('lang', language);
        const heading = page
          .getByRole('heading', { name: en ? enTitle : arTitle, exact: true })
          .first();
        await expect(heading).toBeVisible();
        await expect(heading).toHaveCSS('direction', dir);
        if (key === 'people') {
          await page
            .getByRole('button', { name: en ? 'Create account' : 'إنشاء حساب جديد' })
            .click();
          const dialog = page.getByRole('dialog');
          await expect(dialog.getByLabel(en ? 'Name' : 'الاسم', { exact: true })).toBeVisible();
          await dialog.getByRole('button', { name: en ? 'Close' : 'إغلاق' }).click();
        }
        if (key === 'teacher-assignment') {
          await expect(
            page
              .getByRole('combobox', {
                name: en ? /Substitute teacher for/ : /المعلم البديل لدورة/,
              })
              .first()
          ).toBeVisible();
        }
        if (key === 'coupons') {
          await expect(page.locator('#coupon-form input[name="code"]')).toBeVisible();
          await expect(
            page.locator('#coupon-form select[name="kind"] option[value="PERCENT"]')
          ).toHaveText(en ? 'Percentage' : 'نسبة مئوية');
        }
        if (key === 'academy-settings') {
          const off = en ? 'Disabled — Turn on' : 'معطل — تفعيل',
            on = en ? 'Enabled — Turn off' : 'مفعّل — إيقاف';
          for (const [before, after] of [
            [off, on],
            [on, off],
          ]) {
            await page.getByRole('button', { name: before, exact: true }).click();
            await page
              .getByRole('alertdialog')
              .getByRole('button', { name: en ? 'Confirm' : 'تأكيد', exact: true })
              .click();
            await expect(page.getByRole('button', { name: after, exact: true })).toBeVisible();
            await page.reload();
            await expect(page.getByRole('button', { name: after, exact: true })).toBeVisible();
          }
        }
        if (key === '/admin/notifications')
          await expect(
            page.getByText(en ? 'WhatsApp provider access token:' : 'رمز وصول مزود واتساب:', {
              exact: true,
            })
          ).toBeVisible();
        if (key === '/courses/preview-arabic/content') {
          await page
            .getByRole('button', { name: en ? 'Add material' : 'إضافة مادة', exact: true })
            .click();
          const dialog = page.getByRole('dialog', {
            name: en ? 'Add curriculum material' : 'إضافة مادة للمنهج',
          });
          await expect(dialog).toHaveCSS('direction', dir);
          const name = dialog.locator('input[type=text]').first();
          await name.fill('الطلاب');
          await expect(name).toHaveValue('الطلاب');
          await expect(name).toHaveCSS('direction', 'rtl');
          await dialog
            .getByRole('button', {
              name: en ? 'Close material dialog' : 'إغلاق نافذة إضافة المادة',
            })
            .click();
        }
        for (const width of [390, 768, 1440]) {
          await page.setViewportSize({ width, height: 850 });
          await expect(heading).toBeVisible();
          await expect
            .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
            .toBeLessThanOrEqual(1);
        }
        await page.setViewportSize({ width: [390, 768, 1440][i % 3], height: 850 });
        if (i % 5 === 0 || key === 'teacher-assignment')
          await page.screenshot({
            path: info.outputPath('d4-' + language + '-' + group + '-' + i + '.png'),
          });
      });
    }
  });
}
