import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { previewLogin } from './fixtures/preview-auth';
import { content } from '../engine-content';
test('E7.4.1 author validates, previews, reviews and publishes without learner effects', async ({
  page,
  request,
}) => {
  test.setTimeout(120000);
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const db = new PrismaClient();
  try {
    const email = 'admin@preview.midad.test';
    const admin = await db.user.findUniqueOrThrow({ where: { email } });
    const auth = await previewLogin(request, email);
    await page.addInitScript((token) => localStorage.setItem('token', token), auth.token);
    const world = await db.educationalGameWorld.create({
      data: {
        slug: 'studio-author',
        title: 'Studio test',
        description: 'Studio',
        allowedLevels: ['beginner'],
      },
    });
    const game = await db.educationalGame.create({
      data: {
        title: 'Studio test',
        description: 'Studio',
        instructions: 'اقرأ',
        createdById: admin.id,
        type: 'LETTER_RECOGNITION',
        worldId: world.id,
        versions: {
          create: {
            version: 1,
            publishedAt: new Date(),
            content: { type: 'LETTER_RECOGNITION', items: [content('LETTER_RECOGNITION')] },
          },
        },
      },
    });
    await page.goto('/admin?screen=game-builder');
    const studio = page.getByTestId('studio');
    await studio.locator('summary').first().click();
    const shot = async (name: string) => {
      if (process.env.MIDAD_REVIEW_DIR)
        await page.screenshot({ path: process.env.MIDAD_REVIEW_DIR + '/studio-' + name + '.png' });
    };
    for (const lang of ['ar', 'en']) {
      if (lang === 'en')
        await page.getByRole('button', { name: 'Switch to English' }).first().click();
      await expect(
        studio.getByText(lang === 'en' ? 'Upload private asset' : 'رفع ملف خاص', { exact: true })
      ).toBeVisible();
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 960 });
        await studio.evaluate((el) => el.scrollIntoView({ block: 'start' }));
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
        ).toBe(true);
        await shot(lang + width);
      }
    }
    await studio.getByText('Upload private asset', { exact: true }).click();
    await studio.locator('input[name=source]').scrollIntoViewIfNeeded();
    await shot('assets');
    const manifest = {
      schema: 1,
      title: 'Local passage',
      category: 'Reading',
      kind: 'TEXT',
      metadata: { level: 'Preview' },
      payload: { text: 'بَ' },
    };
    await studio.getByLabel('Manifest', { exact: true }).fill(JSON.stringify(manifest));
    await studio.getByRole('button', { name: 'Validate manifest' }).click();
    await studio.getByRole('button', { name: 'Save draft' }).click();
    await expect(studio.getByText('Local passage', { exact: true })).toBeVisible();
    await page.getByTestId('edit-version-' + game.id).click();
    const sim = page.getByTestId('classic-preview');
    await sim.getByRole('button', { name: 'Validate and play' }).click();
    await sim.getByRole('button', { name: 'بُ', exact: true }).click();
    await expect(sim.getByText('Try again')).toBeVisible();
    await sim.getByRole('button', { name: 'بَ', exact: true }).click();
    await expect(sim.getByText('Preview complete')).toBeVisible();
    const draft = page.waitForResponse(
      (r) => r.url().endsWith(game.id + '/versions') && r.request().method() === 'POST'
    );
    await page.getByTestId('save-version').click();
    const { data } = await (await draft).json();
    const card = page.getByTestId('revision-' + data.studio.id);
    await card.locator('summary').first().click();
    for (const name of ['Submit for review', 'Approve', 'Publish']) {
      const button = card.getByRole('button', { name, exact: true });
      await expect(button).toBeVisible();
      if (name !== 'Publish') await studio.getByLabel(/Decision feedback/).fill('Isolated review');
      await button.scrollIntoViewIfNeeded();
      if (name === 'Approve') await shot('approval');
      await button.click();
    }
    await expect(card.locator('summary').first()).toContainText('Published');
    expect(
      await db.educationalGameVersion.count({
        where: { gameId: game.id, publishedAt: { not: null } },
      })
    ).toBe(2);
    expect(await db.educationalGameAttempt.count({ where: { version: { gameId: game.id } } })).toBe(
      0
    );
  } finally {
    await db.$disconnect();
  }
});
