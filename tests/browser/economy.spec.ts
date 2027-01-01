import { test, expect, type Page } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { previewLogin } from './fixtures/preview-auth';
import { captureJourney } from './fixtures/art-metrics';
test('E754 linked store, receipt, private inventory and mobile refund', async ({
  browser,
  request,
}) => {
  test.setTimeout(180000);
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const db = new PrismaClient();
  const dir = process.env.ECONOMY_CAPTURE;
  const snap = async (p: Page, label: string) => {
    if (!dir) return;
    await p.evaluate(() =>
      Promise.all(Array.from(document.images).filter(i=>i.complete).map((i) => i.decode().catch(() => null)))
    );
    await p.screenshot({ path: dir + '/' + label + '.png', fullPage: true });
  };
  const student = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  });
  const admin = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
  try {
    const { passwordHash } = await db.user.findUniqueOrThrow({
      where: { email: 'student@preview.midad.test' },
    });
    const email = 'economy@preview.midad.test';
    const learner = await db.user.create({
      data: {
        email,
        name: 'Economy demo',
        role: 'STUDENT',
        passwordHash,
        studentProfile: { create: { age: 9, totalPoints: 25 } },
      },
      include: { studentProfile: true },
    });
    const studentId = learner.studentProfile!.id;
    await db.studentRewardEvent.create({
      data: { studentId, coins: 40, event: 'test_approved_activity', sourceKey: 'local-credit' },
    });
    const product = (
      name: string,
      kind: 'PET' | 'CARD' | 'CELEBRATION',
      imageUrl: string,
      priceCoins = 10
    ) =>
      db.rewardStoreItem.create({
        data: {
          name,
          kind,
          description: 'Local verification',
          priceCoins,
          published: true,
          imageUrl,
        },
      });
    const pet = await product('رفيق الحديقة', 'PET', '/stitch/pet_rabbit_3d.png');
    const card = await product('بطاقة الشمس', 'CARD', '/stitch/lesson_sun_3d.png');
    const costly = await product('احتفال', 'CELEBRATION', '/stitch/badge_trophy_gold.png', 99);
    const changed = await product('عنصر متغير', 'CELEBRATION', '/stitch/badge_trophy_gold.png');
    await db.petDefinition.create({
      data: {
        name: pet.name,
        imageUrl: pet.imageUrl!,
        description: 'Local',
        published: true,
        storeItemId: pet.id,
      },
    });
    const template = {
      category: 'Local',
      description: 'Local',
      rarity: 'Local',
      published: true,
      imageUrl: card.imageUrl!,
    };
    await db.collectibleCard.create({
      data: { ...template, name: card.name, storeItemId: card.id },
    });
    const extra = await db.collectibleCard.create({ data: { ...template, name: 'Grant card' } });
    const cosmetic = await db.studentCosmeticItem.create({
      data: { name: 'Grant title', kind: 'TITLE', approved: true },
    });
    for (const minimumXp of [13, 37])
      await db.educationalRank.create({
        data: { name: 'Local ' + minimumXp, minimumXp, description: 'Local', published: true },
      });
    const badge = await db.badge.create({
      data: { name: 'Local badge', description: 'Local', iconUrl: '/badges/first-lesson.svg' },
    });
    await db.achievement.create({ data: { studentId, badgeId: badge.id } });
    for (const asset of [
      'first-lesson',
      'week-streak',
      'month-streak',
      'star',
      'alphabet',
      'helpful',
    ]) {
      const resp = await request.get('/badges/' + asset + '.svg');
      expect(resp.headers()['content-type']).toContain('image/webp');
    }
    const { token } = await previewLogin(request, email);
    await student.addInitScript((t) => localStorage.setItem('token', t), token);
    const page = await student.newPage();
    page.on('dialog', (dialog) => dialog.accept());
    const go = async (path: string, label: string) => {
      const start = Date.now();
      await page.goto('/student/' + path);
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 12000 });
      console.log('Local heading ms', label, Date.now() - start);
    };
    await go('store', 'Store');
    await expect(page.getByText(pet.name).first()).toBeVisible();
    await snap(page, 'store');
    const stop = await captureJourney(page, 'purchase');
    for (const item of [pet, card]) {
      await page
        .locator('a[href="/student/store/items/' + item.id + '"]')
        .first()
        .tap();
      const buy = page.getByTestId('buy-item');
      await expect(buy).toBeEnabled();
      await snap(page, item.kind + '-detail');
      const purchase = page.waitForResponse(
        (r) => r.url().endsWith('/reward-store/purchases') && r.request().method() === 'POST'
      );
      const start = Date.now();
      await buy.tap();
      expect((await purchase).status()).toBe(201);
      console.log('Local tap to purchase ms', item.kind, Date.now() - start);
      await expect(page).toHaveURL(/store\/purchases/);
      await expect(page.getByRole('heading', { name: item.name })).toBeVisible();
      await snap(page, item.kind + '-delivery');
      await page.goto('/student/store');
    }
    await stop?.();
    expect(await db.studentPet.count({ where: { studentId, revokedAt: null } })).toBe(1);
    expect(await db.studentCollectibleCard.count({ where: { studentId, revokedAt: null } })).toBe(
      1
    );
    await go('store/items/' + costly.id, 'insufficient');
    await expect(page.getByTestId('buy-item')).toBeDisabled();
    await snap(page, 'insufficient');
    await go('store/items/' + changed.id, 'change');
    await expect(page.getByTestId('buy-item')).toBeEnabled();
    await db.rewardStoreItem.update({ where: { id: changed.id }, data: { published: false } });
    await page.getByTestId('buy-item').tap();
    await expect(page.getByRole('alert').first()).toBeVisible();
    await snap(page, 'rejected');
    for (const section of ['cards', 'inventory', 'ranks', 'achievements', 'pets', 'games']) {
      await go(section, section);
      await snap(page, section);
    }
    await go('store', 'mobile');
    for (const lang of ['ar', 'en']) {
      if (lang === 'en')
        await page
          .getByRole('button', { name: /Switch to English/ })
          .first()
          .tap();
      for (const width of [320, 390, 430, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(page.getByText(card.name).first()).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true
        );
        await snap(page, lang + width);
      }
    }
    const staff = await previewLogin(request, 'admin@preview.midad.test');
    await admin.addInitScript((t) => localStorage.setItem('token', t), staff.token);
    const panel = await admin.newPage();
    panel.setDefaultTimeout(12000);
    panel.on('response',r=>{if(r.url().includes('/api/'))console.log('admin',new URL(r.url()).pathname,r.status())});
    panel.on('pageerror',e=>console.log(e.message.slice(0,120)));
    panel.on('dialog', (dialog) => dialog.accept());
    await panel.goto('/admin');
    await panel.getByRole('button', { name: /^(المزيد|More)$/ }).tap();
    await snap(panel, 'more');
    await panel
      .getByRole('dialog')
      .getByRole('link', { name: /المتجر والبطاقات|Store and cards/ })
      .tap();
    await expect(panel).toHaveURL(/screen=store/);
    const support = panel.getByTestId('economy-support');
    await expect(support).toBeVisible();
    await snap(panel,'management');
    await support.locator(':scope > summary').tap();
    await expect(support.getByTestId('recipient').locator('option[value="'+studentId+'"]')).toHaveCount(1);
    await support.getByTestId('recipient').selectOption(studentId);
    await expect(support.getByTestId('reason')).toBeEnabled();
    await snap(panel,'support');
    const action = async (label: string, action: RegExp) => {
      const btn = support
        .locator('fieldset > div')
        .filter({hasText:label})
        .getByRole('button', { name: action });
      await expect(btn).toBeEnabled();
      await btn.tap();
      console.log('Confirmed',label);
    };
    for (const label of [extra.name, cosmetic.name]) {
      await support.getByTestId('reason').fill('Local grant');
      await action(label, /منح|Grant/);
      await expect(support.getByTestId('reason')).toHaveValue('');
    }
    expect(
      await db.studentCosmeticOwnership.count({ where: { studentId, itemId: cosmetic.id } })
    ).toBe(1);
    expect(await db.studentCollectibleCard.count({ where: { studentId, cardId: extra.id } })).toBe(
      1
    );
    await support.getByTestId('reason').fill('Local refund');
    await snap(panel, 'administration');
    await action(pet.name, /استرداد|Refund/);
    await expect(support.getByTestId('reason')).toHaveValue('');
    await expect(support.getByText(/مسترد|Refunded/).first()).toBeVisible();
    await snap(panel, 'refunded');
    expect(await db.studentPet.count({ where: { studentId, revokedAt: null } })).toBe(0);
    expect(
      (await db.studentRewardEvent.aggregate({ where: { studentId }, _sum: { coins: true } }))._sum
        .coins
    ).toBe(30);
  } finally {
    await student.close();
    await admin.close();
    await db.$disconnect();
  }
});
