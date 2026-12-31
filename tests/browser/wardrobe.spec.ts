import { captureJourney } from './fixtures/art-metrics';
import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { previewLogin } from './fixtures/preview-auth';
test('wardrobe persists across devices and renders only owned layers', async ({
  browser,
  request,
}) => {
  test.setTimeout(120000);
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const db = new PrismaClient();
  const context = await browser.newContext({ hasTouch: true, reducedMotion: 'no-preference' });
  try {
    // Each engine has a separate learner and independent activity history.
    const courseId = 'preview-arabic';
    const email = 'wardrobe@preview.midad.test';
    const { passwordHash } = await db.user.findUniqueOrThrow({
      where: { email: 'student@preview.midad.test' },
      select: { passwordHash: true },
    });
    const learner = await db.user.create({
      data: {
        email,
        passwordHash,
        name: 'Engine test',
        role: 'STUDENT',
        studentProfile: { create: { age: 9, enrollments: { create: { courseId } } } },
      },
    });

    const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId: learner.id } });
    for (const name of ['teal', 'compass', 'gold']) {
      await db.studentCosmeticItem.create({
        data: {
          name,
          kind: 'AVATAR',
          imageUrl: '/game-art/v1/wardrobe-' + name + '.webp',
          approved: true,
          ...(name === 'gold' ? {} : { ownerships: { create: { studentId: profile.id } } }),
        },
      });
    }
    const { token } = await previewLogin(request, email);
    await context.addInitScript((t) => localStorage.setItem('token', t), token);
    const page = await context.newPage();
    await page.goto('/student/avatar');
    const region = page.getByRole('region', { name: /خزانة المغامر|Explorer wardrobe/ });
    const button = (name: RegExp) => region.getByRole('button', { name });
    await expect(button(/^(ولد|Boy)$/)).toBeEnabled();
    await expect(region.locator('img[data-action=idle]')).toHaveAttribute('src', /boy-/);
    if (process.env.MIDAD_CAPTURE) {
      await region
        .locator('img[data-action=idle]')
        .evaluate((el) => (el as HTMLImageElement).decode());
      console.log(
        'Wardrobe baseline',
        await page.evaluate(() => ({
          ready: performance.now(),
          transfer: (
            performance.getEntriesByType('resource') as PerformanceResourceTiming[]
          ).reduce((n, r) => n + r.transferSize, 0),
          art: (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
            .filter((r) => r.name.includes('/game-art/'))
            .reduce((n, r) => n + r.transferSize, 0),
        }))
      );
      await page.screenshot({ path: process.env.MIDAD_CAPTURE + '/boy.png' });
    }
    await button(/^(بنت|Girl)$/).tap();
    await expect(button(/^(بنت|Girl)$/)).toHaveAttribute('aria-pressed', 'true');
    await expect(button(/gold/)).toHaveCount(0);
    for (const item of ['teal', 'compass']) await button(new RegExp(item)).tap();
    await expect(region.locator('[data-slot]')).toHaveCount(2);
    const capture = process.env.MIDAD_CAPTURE;
    for (const width of [320, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await region.scrollIntoViewIfNeeded();
      expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      if (capture) await page.screenshot({ path: capture + '/wardrobe-' + width + '.png' });
    }
    await page.setViewportSize({ width: 768, height: 900 });
    const stop = await captureJourney(page, 'wardrobe');
    for (const pose of ['down', 'up', 'run', 'walk', 'read', 'win']) {
      await region.getByRole('combobox').first().selectOption(pose);
      await expect(region.locator('[data-action="' + pose + '"]')).toBeVisible();
      await expect(region.locator('[data-slot=pin]')).toHaveCount(pose === 'up' ? 0 : 1);
      if (stop) await page.waitForTimeout(1200);
    }
    await stop?.();
    await page.getByRole('button', { name: 'Switch to English' }).first().click();
    await expect(region).toHaveAccessibleName('Explorer wardrobe');
    if (capture) await page.screenshot({ path: capture + '/wardrobe-en.png' });
    const other = await browser.newContext({ reducedMotion: 'reduce' });
    try {
      await other.addInitScript((t) => localStorage.setItem('token', t), token);
      const device = await other.newPage();
      await device.goto('/student/avatar');
      await expect(device.getByRole('button', { name: /^(بنت|Girl)$/ })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
      await expect(device.locator('[data-slot]')).toHaveCount(2);
      if (capture) await device.screenshot({ path: capture + '/reduced.png' });
      await device.goto('/student/games');
      await expect(device.locator('[data-slot=pin]').first()).toBeVisible();
    } finally {
      await other.close();
    }
    await button(/teal/).click();
    await expect(region.locator('[data-slot=scarf]')).toHaveCount(0);
    await button(/^(ولد|Boy)$/).tap();
    await expect(button(/^(ولد|Boy)$/)).toHaveAttribute('aria-pressed', 'true');
    await expect(region.locator('[data-slot=pin]')).toBeVisible();
    if (capture) await page.screenshot({ path: capture + '/pin-only.png' });
    const finish = await captureJourney(page, 'boy');
    await button(/teal/).tap();
    await expect(region.locator('[data-slot=scarf]')).toBeVisible();
    for (const pose of ['down', 'up', 'run', 'walk', 'find']) {
      await region.getByRole('combobox').first().selectOption(pose);
      const actor = region.locator('[data-action="' + pose + '"]');
      await expect(actor).toBeVisible();
      await expect(actor).toHaveAttribute('src', /boy-/);
      if (finish) await page.waitForTimeout(1250);
    }
    await finish?.();
    await button(/Restore default appearance|استعادة المظهر الأساسي/).tap();
    await expect(region.locator('[data-slot]')).toHaveCount(0);
  } finally {
    await context.close();
    await db.$disconnect();
  }
});
