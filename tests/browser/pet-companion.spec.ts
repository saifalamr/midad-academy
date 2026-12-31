import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { previewLogin } from './fixtures/preview-auth';
import { captureJourney } from './fixtures/art-metrics';
test('Pet acquisition, grant, active companion, equipment and confirmed growth', async ({
  browser,
  request,
}) => {
  test.setTimeout(150000);
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const db = new PrismaClient();
  const dir = process.env.PET_CAPTURE;
  const admin = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
  const student = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  try {
    const email = 'pet-journey@preview.midad.test';
    const { passwordHash } = await db.user.findUniqueOrThrow({
      where: { email: 'student@preview.midad.test' },
    });
    const learner = await db.user.create({
      data: {
        email,
        role: 'STUDENT',
        name: 'Pet journey',
        passwordHash,
        studentProfile: { create: { age: 9, totalPoints: 2 } },
      },
      include: { studentProfile: true },
    });
    const studentId = learner.studentProfile!.id;
    const fox = await db.petDefinition.create({
      data: {
        name: 'رَشِيق',
        description: 'Local fox',
        starterEligible: true,
        imageUrl: '/game-art/pets/fox-0.webp',
        published: true,
        stages: {
          create: {
            stage: 2,
            imageUrl: '/game-art/pets/fox-5.webp',
            minimumXp: 1,
            title: 'صديق النجوم',
            description: 'Local stage',
            published: true,
          },
        },
      },
    });
    await db.petDefinition.create({
      data: {
        name: 'Local rabbit',
        description: 'Local grant',
        imageUrl: '/stitch/pet_rabbit_3d.png',
        published: true,
      },
    });
    await db.rewardStoreItem.create({
      data: {
        kind: 'PET_ACCESSORY',
        name: 'Pin',
        description: 'Local only',
        imageUrl: '/game-art/v1/wardrobe-compass.webp',
        ownerships: { create: { studentId } },
      },
    });
    const staff = await previewLogin(request, 'admin@preview.midad.test');
    await admin.addInitScript((t) => localStorage.setItem('token', t), staff.token);
    const panel = await admin.newPage();
    await panel.goto('/admin');
    await panel.getByRole('button', { name: /^(المزيد|More)$/ }).tap();
    await panel
      .getByRole('dialog')
      .getByRole('link', { name: /الحيوانات|Virtual pets/ })
      .tap();
    await expect(panel).toHaveURL(/screen=pets/);
    const grant = panel
      .locator('details')
      .filter({ hasText: /معاينة ومنح|Preview and grant/ })
      .first();
    await grant.locator('summary').tap();
    await grant.locator('select').selectOption(studentId);
    await grant.locator('input').fill('Local verification');
    if (dir) await panel.screenshot({ path: dir + '/grant.png', fullPage: true });
    await grant.locator('button').tap();
    await expect(grant.getByRole('status')).toContainText(/تم المنح|Granted/);
    const { token } = await previewLogin(request, email);
    await student.addInitScript((t) => localStorage.setItem('token', t), token);
    const page = await student.newPage();
    const snap = async (name: string) => {
      if (dir && ['collection', 'detail', 'equipped', 'city'].includes(name)) {
        console.log(
          'Pet sample',
          name,
          await page.evaluate(async () => {
            const ready = performance.now();
            const images = Array.from(
              document.querySelectorAll<HTMLImageElement>('.pet-sprite img')
            );
            await Promise.all(images.map((i) => i.decode()));
            const resources = performance.getEntriesByType(
              'resource'
            ) as PerformanceResourceTiming[];
            return {
              ready,
              transfer: resources.reduce((n, r) => n + r.transferSize, 0),
              petBytes: resources
                .filter(
                  (r) => r.name.includes('/game-art/pets/') || r.name.includes('wardrobe-compass')
                )
                .reduce((n, r) => n + r.transferSize, 0),
              decodedEstimate: images.reduce((n, i) => n + i.naturalWidth * i.naturalHeight * 4, 0),
            };
          })
        );
      }
      if (dir) await page.screenshot({ path: dir + '/' + name + '.png', fullPage: true });
    };
    const click = async (name: RegExp) => page.getByRole('button', { name }).first().tap();
    await page.goto('/student/pets');
    await expect(page.getByText('Local rabbit', { exact: true })).toBeVisible();
    await snap('collection');
    await click(/اختر مجان|Choose free/);
    await click(/زيارة رفيقي|Visit pet/);
    await expect(page).toHaveURL(/pets\/current/);
    await expect(page.getByRole('button', { name: /Pin/ })).toBeVisible();
    await snap('detail');
    await click(/Pin/);
    const equipped = page.locator('[data-pet-layer]');
    await expect(equipped).toHaveCount(2);
    await snap('equipped');
    await click(/Pin/);
    await expect(equipped).toHaveCount(1);
    await snap('removed');
    await click(/Pin/);
    await expect(equipped).toHaveCount(2);
    const stop = await captureJourney(page, 'pet');
    await click(/العب بالكرة|Play/);
    await expect(page.locator('[data-reaction=PLAY]')).toBeVisible();
    if (stop) await page.waitForTimeout(1050);
    await stop?.();
    await page
      .getByRole('link', { name: /مسار التطور|Evolution/ })
      .first()
      .tap();
    await expect(page.getByRole('button', { name: /طوّر رفيقك|Evolve pet/ })).toBeVisible();
    await snap('progress');
    const growth = await captureJourney(page, 'growth');
    await click(/طوّر رفيقك|Evolve pet/);
    await expect(page.locator('[data-reaction=win]')).toBeVisible();
    if (growth) await page.waitForTimeout(1100);
    await growth?.();
    await snap('evolved');
    await page.goto('/student/games');
    await expect(page.locator('[data-active-pet] img[src$="fox-5.webp"]').first()).toBeVisible();
    await expect(page.locator('[data-active-pet] [data-pet-layer]').first()).toBeVisible();
    await snap('city');
    await page.goto('/student/pets');
    await click(/تجهيز كرفيق|Select pet/);
    await expect
      .poll(async () =>
        db.studentPet.count({ where: { studentId, selected: true, definitionId: fox.id } })
      )
      .toBe(0);
    await page.reload();
    await click(/تجهيز كرفيق|Select pet/);
    await expect
      .poll(async () =>
        db.studentPet.count({ where: { studentId, selected: true, definitionId: fox.id } })
      )
      .toBe(1);
    await page.goto('/student/pets/current');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const lang of ['ar', 'en']) {
      if (lang === 'en') await click(/Switch to English/);
      for (const width of [320, 390, 430, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(page.locator('[data-pet-layer]').first()).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true
        );
        await snap(lang + width);
      }
    }
  } finally {
    await admin.close();
    await student.close();
    await db.$disconnect();
  }
});
