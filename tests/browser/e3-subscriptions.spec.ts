import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { previewLogin } from './fixtures/preview-auth';

test('E3 expired term and manual renewal across family workspaces', async ({
  browser,
  request,
}) => {
  test.setTimeout(120000);
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const db = new PrismaClient();
  try {
    const course = await db.course.findUniqueOrThrow({ where: { id: 'preview-arabic' } });
    const next = await db.course.create({
      data: {
        teacherId: course.teacherId,
        title: 'Successor',
        description: course.description,
        level: course.level,
        ageGroup: course.ageGroup,
        price: 50,
        publicationStatus: 'PUBLISHED',
        month: new Date(Date.now() + 864000000).toISOString().slice(0, 7),
      },
    });
    await db.course.update({
      where: { id: course.id },
      data: {
        subscriptionEndsAt: new Date(Date.now() - 1000),
        includedLessons: 4,
        renewalCourseId: next.id,
      },
    });
    for (const role of ['student', 'parent']) {
      for (const language of ['ar', 'en']) {
        const { token } = await previewLogin(request, role + '@preview.midad.test');
        if (role === 'student')
          await db.studentProfile.updateMany({
            where: { user: { email: 'student@preview.midad.test' } },
            data: { uiLanguage: language },
          });
        const page = await browser.newPage();
        await page.addInitScript(
          ({ token, language }) => {
            if (window === window.top && !sessionStorage.chosen) {
              localStorage.setItem('token', token);
              localStorage.setItem('midad-language:guest', language);
              sessionStorage.chosen = '1';
            }
          },
          { token, language }
        );
        await page.goto(role === 'student' ? '/student/courses' : '/parent/subscriptions');
        for (const width of [390, 768, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          await expect(
            page
              .getByText(
                role === 'student'
                  ? language === 'ar'
                    ? /انتهى الاشتراك/
                    : /Subscription expired/
                  : language === 'ar'
                    ? 'منتهي'
                    : 'Expired'
              )
              .first()
          ).toBeVisible();
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
          ).toBe(true);
        }
        if (role === 'student') {
          await page.locator('a[href="/access-expired"]').first().click();
          await expect(page.locator('a[href="/student/progress"]').first()).toBeVisible();
        } else if (language === 'en') {
          await page
            .getByRole('link', { name: 'Subscription and renewal details' })
            .first()
            .click();
          const apply = page.getByRole('button', { name: 'Apply to renew' });
          await apply.click();
          await expect(page.getByText('Renewal application submitted')).toBeVisible();
          await expect(apply).toBeDisabled();
          const application = await db.courseApplication.findFirstOrThrow({
            where: { courseId: next.id },
          });
          expect(application.kind).toBe('RENEWAL');
          expect(application.renewalEnrollmentId).toBeTruthy();
          expect(await db.enrollment.count({ where: { courseId: next.id } })).toBe(0);
        }
        await page.close();
      }
    }
  } finally {
    await db.$disconnect();
  }
});
