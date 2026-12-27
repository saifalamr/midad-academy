import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { previewLogin } from './fixtures/preview-auth';

test('E4 bilingual coupon setup, removal, pricing and non-cash enrollment document', async ({
  browser,
  request,
}) => {
  test.setTimeout(150000);
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const db = new PrismaClient();
  try {
    const student = await db.studentProfile.findFirstOrThrow({
      where: { user: { email: 'student@preview.midad.test' } },
    });
    const source = await db.course.findUniqueOrThrow({ where: { id: 'preview-arabic' } });
    const course = await db.course.create({
      data: {
        title: 'Language study',
        description: 'Family',
        teacherId: source.teacherId,
        price: 30,
        level: 'beginner',
        ageGroup: '8',
        month: new Date(Date.now() + 86400000 * 30).toISOString().slice(0, 7),
      },
    });
    const auth = async (role: string, language: string) => {
      const { token } = await previewLogin(request, role + '@preview.midad.test');
      const page = await browser.newPage();
      await page.addInitScript(
        ({ token, language }) => {
          if (window === window.top && !sessionStorage.started) {
            localStorage.setItem('token', token);
            localStorage.setItem('midad-language:guest', language);
            sessionStorage.started = '1';
          }
        },
        { token, language }
      );
      return { page, token };
    };
    const { page: admin, token } = await auth('admin', 'en');
    await admin.goto('/admin?screen=coupons');
    const form = admin.locator('#coupon-form');
    await form.locator('[name=code]').fill('FAMILY100');
    await form.locator('[name=value]').fill('100');
    await form.locator('[name=active]').check();
    await form.locator('[name=published]').check();
    await form.locator('[name=maxRedemptions]').fill('1');
    const save = admin.waitForResponse((r) => r.url().endsWith('/batch-d/coupons'));
    await form.locator('button').last().click();
    expect((await save).status()).toBe(201);
    await expect(admin.getByText('FAMILY100', { exact: true })).toBeVisible();

    const order = await db.courseApplication.create({
      data: {
        courseId: course.id,
        studentId: student.id,
        parentId: student.parentId!,
        quotedAmount: 30,
        currency: course.currency,
        status: 'PAYMENT_READY',
      },
    });
    for (const language of ['ar', 'en']) {
      const en = language === 'en';
      const { page } = await auth('parent', language);
      await page.goto('/enrollment/payment?application=' + order.id);
      for (const width of [390, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.getByLabel(en ? 'Coupon code' : 'رمز الكوبون').fill('family100');
        await page.getByRole('button', { name: en ? 'Apply coupon' : 'تطبيق الكوبون' }).click();
        await expect(page.getByText(en ? /No payment due/ : /لا يتطلب الطلب/)).toBeVisible();
        await expect(page.getByText(en ? /Coupon discount/ : /خصم الكوبون/)).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
        ).toBe(true);
        if (!en || width !== 1440) {
          await page.getByRole('button', { name: en ? 'Remove coupon' : 'إزالة الكوبون' }).click();
          await expect(page.getByText(en ? /No payment due/ : /لا يتطلب الطلب/)).toHaveCount(0);
        }
      }
      if (en) {
        const updated = await db.courseApplication.findUniqueOrThrow({ where: { id: order.id } });
        const result = await request.patch(
          'http://127.0.0.1:4000/api/academy/applications/' + order.id,
          {
            headers: { Authorization: 'Bearer ' + token },
            data: { action: 'APPROVE', version: updated.version },
          }
        );
        expect(result.status()).toBe(200);
        await page.goto('/enrollment/confirmation?application=' + order.id);
        await expect(page.getByText('Full discount. No payment received.')).toBeVisible();
        expect(await db.payment.count({ where: { courseId: course.id } })).toBe(0);
      }
      await page.close();
    }
    const child = await db.user.create({
      data: {
        role: 'STUDENT',
        name: 'Sibling',
        email: 'e4sibling@preview.midad.test',
        passwordHash: 'no-login',
        studentProfile: { create: { age: 8, parentId: student.parentId } },
      },
      include: { studentProfile: true },
    });
    const sibling = admin.locator('form').filter({ has: admin.locator('input[name="percent"]') });
    await sibling.locator('input[name="enabled"]').check();
    await sibling.locator('[name=percent]').fill('25');
    await sibling.locator('[name=minimum]').fill('1');
    await sibling.locator('[value=ACTIVE]').check();
    const saved = admin.waitForResponse((r) => r.url().endsWith('/batch-d/sibling'));
    await sibling.getByRole('button').click();
    expect((await saved).status()).toBe(200);
    const { token: parentToken } = await previewLogin(request, 'parent@preview.midad.test');
    const submission = await request.post('http://127.0.0.1:4000/api/academy/applications', {
      headers: { Authorization: 'Bearer ' + parentToken },
      data: { studentId: child.studentProfile!.id, courseId: course.id },
    });
    expect(submission.status()).toBe(201);
    const discounted = (await submission.json()).data;
    expect(discounted.quotedAmount).toBe(22.5);
    const approval = await request.patch(
      'http://127.0.0.1:4000/api/academy/applications/' + discounted.id,
      {
        headers: { Authorization: 'Bearer ' + token },
        data: {
          action: 'APPROVE',
          paymentStatus: 'PAID',
          paymentReference: 'LOCAL-E4-TEST',
          version: discounted.version,
        },
      }
    );
    expect(approval.status()).toBe(200);
    await admin.goto('/admin?screen=payments');
    await admin.locator('select[name=paymentId]').selectOption('application:' + discounted.id);
    await admin.locator('input[name=invoiceNumber]').fill('E4-local');
    await admin.getByRole('button', { name: 'Print receipt or save PDF' }).click();
    const receipt = admin.frames().at(-1)!.locator('body');
    await expect(receipt).toContainText('Original price');
    await expect(receipt).toContainText('Discount');
    await expect(receipt).toContainText('7.5');
    await expect(receipt).toContainText('22.5');
    await admin.close();
  } finally {
    await db.$disconnect();
  }
});
