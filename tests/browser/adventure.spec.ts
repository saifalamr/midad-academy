import { expect, test, type BrowserContext } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { previewLogin } from './fixtures/preview-auth';

test('admin publishes a stage and student continues across languages and widths', async ({
  browser,
  request,
}) => {
  const url = new URL(process.env.DATABASE_URL!);
  expect(['127.0.0.1', 'localhost']).toContain(url.hostname);
  expect(url.port).toBe('5433');
  const db = new PrismaClient();
  const contexts: BrowserContext[] = [];
  async function as(role: string) {
    const user = await previewLogin(request, role + '@preview.midad.test');
    const context = await browser.newContext({
      viewport: { width: role === 'student' ? 390 : 1024, height: 900 },
    });
    contexts.push(context);
    await context.addInitScript((token) => localStorage.setItem('token', token), user.token);
    return context.newPage();
  }
  try {
    const course = await db.course.findUniqueOrThrow({ where: { id: 'preview-arabic' } });
    const admin = await db.user.findUniqueOrThrow({ where: { email: 'admin@preview.midad.test' } });
    const world = await db.educationalGameWorld.create({
      data: {
        slug: 'path-preview',
        title: 'عالم الاختبار',
        description: 'Test',
        allowedLevels: ['beginner'],
        publishedAt: new Date(),
        courses: { create: { courseId: course.id } },
      },
    });
    await db.educationalGame.create({
      data: {
        title: 'اختبار مسار الحروف',
        type: 'LETTER_RECOGNITION',
        worldId: world.id,
        createdById: admin.id,
        description: 'Test',
        instructions: 'اختر',
        assignments: { create: { courseId: course.id, assignedById: admin.id } },
        versions: {
          create: {
            version: 1,
            stageOnly: true,
            publishedAt: new Date(),
            content: {
              type: 'LETTER_RECOGNITION',
              items: [
                {
                  id: 'letter',
                  prompt: 'ب',
                  points: 4,
                  options: [
                    { id: 'a', label: 'أ' },
                    { id: 'b', label: 'ب' },
                  ],
                  answerId: 'b',
                },
              ],
            },
          },
        },
      },
    });
    const page = await as('admin');
    await page.goto('/admin?screen=game-city');
    const editor = page.getByTestId('edit-' + world.id);
    await editor.locator('summary').click();
    await editor.getByLabel('منشور').check();
    await editor.getByText('إضافة مرحلة', { exact: true }).click();
    const stage = editor.getByTestId('stage-editor');
    await stage.getByLabel('منشور').check();
    await stage.getByLabel('الاسم العربي').fill('مرحلة الحروف');
    await stage.getByLabel('الاسم الإنجليزي').fill('Letters stage');
    await stage.getByLabel('نسخة اللعبة').selectOption({ index: 1 });
    await stage.getByLabel('مطلوبة للإكمال').check();
    await editor.getByText('تحقق', { exact: true }).click();
    await expect(editor).toContainText('المسار صالح');
    await editor.getByText('حفظ وتطبيق الإصدار').click();
    await expect(editor).toContainText('تم حفظ الإصدار');
    const student = await as('student');
    const urlPath = '/student/games/worlds?path=' + world.id;
    await student.goto('/student/games');
    const marker = student.locator('.city-atlas a[href*="' + world.id + '"]');
    await expect(marker).toBeVisible();
    await marker.press('Enter');
    await expect(student).toHaveURL(new RegExp('worlds[?]path=' + world.id));
    await student.goto(urlPath);
    const map = student.getByTestId('map-' + world.id);
    for (const en of [false, true]) {
      if (en) await student.getByRole('button', { name: 'Switch to English' }).first().click();
      for (const width of [390, 768, 1440]) {
        await student.setViewportSize({ width, height: 900 });
        await expect(map.getByText(en ? 'Letters stage' : 'مرحلة الحروف')).toBeVisible();
        await expect(map.getByRole('link')).toHaveAttribute('href', /play\?stage=/);
        expect(await map.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      }
    }
    await student.getByRole('button', { name: 'Switch to Arabic' }).first().click();
    await map.locator('.path-jump').last().press('Enter');
    await expect(map.locator('[id^=stage-]').last()).toBeFocused();
    await map.getByRole('link', { name: 'متابعة' }).click();
    await student.getByRole('button', { name: 'ب', exact: true }).click();
    await student.getByRole('button', { name: 'إنهاء اللعبة' }).click();
    await expect(student).toHaveURL(/\/result$/);
    await student.goto(urlPath);
    await student.reload();
    await expect(map.getByRole('link', { name: 'إعادة اللعب' })).toBeVisible();
    await expect(map.getByRole('progressbar')).toHaveAttribute('value', '1');
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
    await db.$disconnect();
  }
});
