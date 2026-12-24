import { expect, test, type BrowserContext } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { previewLogin } from './fixtures/preview-auth';

test('teacher assigns published game, child resumes one attempt and family sees verified performance', async ({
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
    const session = await db.classSession.create({
      data: {
        courseId: course.id,
        teacherId: course.teacherId,
        title: 'حصة اختبار الواجب',
        scheduledAt: new Date(Date.now() + 3600000),
      },
    });
    const world = await db.educationalGameWorld.create({
      data: {
        slug: 'homework-preview',
        title: 'عالم الاختبار',
        description: 'Test',
        allowedLevels: ['beginner'],
        publishedAt: new Date(),
        courses: { create: { courseId: course.id } },
      },
    });
    const game = await db.educationalGame.create({
      data: {
        title: 'اختبار واجب الحروف',
        type: 'LETTER_RECOGNITION',
        worldId: world.id,
        createdById: admin.id,
        description: 'Test',
        instructions: 'اختر',
        versions: {
          create: {
            version: 1,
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
    const teacher = await as('teacher');
    await teacher.goto('/teacher/games?sessionId=' + session.id);
    await teacher.getByRole('button', { name: 'إسناد كواجب' }).click();
    const assigned = teacher.waitForResponse(
      (r) => r.request().method() === 'POST' && r.url().endsWith('/games')
    );
    await teacher.getByRole('button', { name: 'تأكيد الإسناد' }).click();
    expect((await assigned).status()).toBe(201);
    const student = await as('student');
    await student.goto('/student/homework');
    const panel = student.getByRole('region', { name: 'واجبات الألعاب' });
    await expect(panel).toContainText(game.title);
    await panel.getByRole('link', { name: 'ابدأ اللعبة' }).click();
    await student.getByRole('button', { name: 'إيقاف اللعبة' }).click();
    await expect(student).toHaveURL(/\/pause$/);
    const id = student.url().split('/').at(-2);
    await student.getByRole('link', { name: 'العودة إلى الواجبات' }).click();
    await panel.getByRole('link', { name: 'متابعة اللعبة' }).click();
    await student.getByRole('button', { name: 'استئناف اللعب' }).click();
    await expect(student).toHaveURL(/play\?assignmentId=/);
    await student.getByRole('button', { name: 'ب', exact: true }).click();
    await student.getByRole('button', { name: 'إنهاء اللعبة' }).click();
    await expect(student).toHaveURL(new RegExp(id + '/result$'));
    await student.getByRole('link', { name: 'العودة إلى الواجبات' }).click();
    await expect(panel).toContainText('مكتملة');
    const score = await student.evaluate(() => [4, 4].map((n) => n.toLocaleString('ar')).join('/'));
    await expect(panel).toContainText(score);
    await panel.screenshot({ path: 'test-results/student-game-homework.png' });
    await teacher.goto('/teacher/homework');
    const parent = await as('parent');
    await parent.addInitScript(() => localStorage.setItem('midad-language:guest', 'en'));
    await parent.goto('/parent/progress');
    for (const page of [teacher, parent]) {
      const report = page.getByRole('region', {
        name: page === teacher ? 'واجبات الألعاب' : 'Game homework',
      });
      await expect(report).toContainText(game.title);
      await expect(report).toContainText(page === teacher ? score : '4/4');
      await report.screenshot({
        path: 'test-results/' + (page === teacher ? 'teacher' : 'parent') + '-game-homework.png',
      });
    }
    expect(await db.educationalGameAttempt.count({ where: { version: { gameId: game.id } } })).toBe(
      1
    );
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
    await db.$disconnect();
  }
});
