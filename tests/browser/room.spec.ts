import { test, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { previewLogin } from './fixtures/preview-auth';
import { captureJourney } from './fixtures/art-metrics';

test('E755 private room connects owned displays, companions, two devices and refunds', async ({
  browser,
  request,
}) => {
  test.setTimeout(210000);
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const db = new PrismaClient();
  const ctx = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
  const other = await browser.newContext({ reducedMotion: 'reduce' });
  const admin = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
  const dir = process.env.ROOM_CAPTURE;
  const snap = async (page: Page, name: string) => {
    if (dir) await page.screenshot({ path: dir + '/' + name + '.png', fullPage: true });
  };
  try {
    const { passwordHash } = await db.user.findUniqueOrThrow({
      where: { email: 'student@preview.midad.test' },
    });
    const email = 'room@preview.midad.test';
    const learner = await db.user.create({
      data: {
        email,
        name: 'Room demo',
        passwordHash,
        role: 'STUDENT',
        studentProfile: { create: { age: 9, totalPoints: 25, adventurer: 'boy' } },
      },
      include: { studentProfile: true },
    });
    const studentId = learner.studentProfile!.id;
    const { token } = await previewLogin(request, email);
    await ctx.addInitScript((t) => localStorage.setItem('token', t), token);
    const page = await ctx.newPage();
    await page.goto('/student/games');
    await expect(page.getByTestId('room-entry')).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          performance.getEntriesByType('resource').filter((x) => x.name.includes('/game-art/room/'))
            .length
      )
    ).toBe(0);
    await snap(page, 'entry');
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 70,
      downloadThroughput: 625000,
      uploadThroughput: 312500,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 3 });
    const timings = async (p: Page, label: string) => {
      await p
        .locator('.room-scene picture img')
        .evaluate((el) => (el as HTMLImageElement).decode());
      console.log(
        label,
        await p.evaluate(async () => {
          const ready = performance.now();
          const assets = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
          const frames: number[] = [];
          let prev = await new Promise<number>((r) => requestAnimationFrame(r));
          for (let i = 0; i < 45; i++) {
            const now = await new Promise<number>((r) => requestAnimationFrame(r));
            frames.push(now - prev);
            prev = now;
          }
          return {
            ready,
            roomBytes: assets
              .filter((x) => x.name.includes('/game-art/room/'))
              .reduce((s, x) => s + x.transferSize, 0),
            resources: assets.reduce((s, x) => s + x.transferSize, 0),
            heap: (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
              ?.usedJSHeapSize,
            p95: frames.sort((a, b) => a - b)[42],
          };
        })
      );
    };
    await page.getByTestId('room-entry').tap();
    const hero = page.locator('.room-hero img[data-action=idle]');
    await expect(hero).toHaveAttribute('src', /boy-/, { timeout: 30000 });
    await timings(page, 'cold');
    await expect(page.getByTestId('choose-card')).toBeDisabled();
    await snap(page, 'default');
    const api = 'http://127.0.0.1:4000/api';
    const headers = {
      'x-appearance-account': learner.id,
      origin: 'http://127.0.0.1:3000',
      authorization: 'Bearer ' + token,
    };
    const avatar = await db.studentCosmeticItem.create({
      data: {
        kind: 'AVATAR',
        approved: true,
        name: 'Compass',
        imageUrl: '/game-art/v1/wardrobe-compass.webp',
        ownerships: { create: { studentId } },
      },
    });
    for (const data of [
      { action: 'choose', hero: 'girl' },
      { action: 'equip', slot: 'pin', itemId: avatar.id },
    ])
      expect(
        (
          await request.patch(api + '/student-experience/profile/adventurer', { headers, data })
        ).ok()
      ).toBeTruthy();
    const fox = await db.petDefinition.create({
      data: {
        name: 'رشيق',
        description: 'Local',
        published: true,
        imageUrl: '/game-art/pets/fox-0.webp',
        stages: {
          create: {
            stage: 2,
            imageUrl: '/game-art/pets/fox-5.webp',
            title: 'صديق النجوم',
            description: 'Local',
            published: true,
          },
        },
      },
      include: { stages: true },
    });
    const pet = await db.studentPet.create({
      data: {
        name: fox.name,
        definitionId: fox.id,
        studentId,
        stage: 2,
        selected: true,
        source: 'GRANT',
      },
    });
    await db.studentPetEvolution.create({
      data: {
        studentId,
        petId: pet.id,
        stageId: fox.stages[0].id,
        fromStage: 1,
        toStage: 2,
        progressSnapshot: {},
      },
    });
    for(const name of ['gold','compass']){
      const layer=await db.rewardStoreItem.create({data:{name,kind:'PET_ACCESSORY',description:'Local verification',imageUrl:'/game-art/v1/wardrobe-'+name+'.webp'}});
      await db.studentStoreOwnership.create({data:{itemId:layer.id,studentId}});
      const response=await request.patch(api+'/pets/'+pet.id+'/accessory',{headers,data:{itemId:layer.id}});
      expect(response.ok(),await response.text()).toBeTruthy();
    }
    const pieces={hair:'curls',hat:'sunhat',shirt:'shirt',jacket:'jacket',shoes:'boots',pack:'pack',trousers:'blue',accent:'bag'};
    for(const [slot,name] of Object.entries(pieces)){
      const layer=await db.studentCosmeticItem.create({data:{name,kind:'AVATAR',approved:true,imageUrl:'/game-art/v1/wardrobe-'+name+'.webp',ownerships:{create:{studentId}}}});
      const response=await request.patch(api+'/student-experience/profile/adventurer',{headers,data:{action:'equip',slot,itemId:layer.id}});
      expect(response.ok(),await response.text()).toBeTruthy();
    }
    const card = await db.collectibleCard.create({
      data: {
        name: 'الشمس',
        description: 'بطاقة الشمس',
        category: 'Local',
        rarity: 'Local',
        imageUrl: '/stitch/lesson_sun_3d.png',
        published: false,
      },
    });
    await db.studentCollectibleCard.create({
      data: { studentId, cardId: card.id, source: 'GRANT' },
    });
    const badge = await db.badge.create({
      data: {
        name: 'نجمة القراءة',
        description: 'عرض محلي',
        iconUrl: '/stitch/badge_trophy_gold.png',
      },
    });
    await db.achievement.create({ data: { studentId, badgeId: badge.id } });
    const shelf = await db.studentCosmeticItem.create({
      data: {
        kind: 'BACKGROUND',
        name: 'الصندوق',
        approved: true,
        imageUrl: '/game-art/v1/travel-chest.webp',
        ownerships: { create: { studentId } },
      },
    });
    const desk = await db.studentCosmeticItem.create({
      data: {
        kind: 'BACKGROUND',
        name: 'الكتاب',
        approved: true,
        imageUrl: '/game-art/v1/objects-book.webp',
      },
    });
    await db.studentRewardEvent.create({
      data: { studentId, coins: 10, event: 'test_approved_activity', sourceKey: 'room-local' },
    });
    const product = await db.rewardStoreItem.create({
      data: {
        name: desk.name,
        kind: 'BACKGROUND',
        description: 'Local',
        priceCoins: 5,
        published: true,
        cosmeticItemId: desk.id,
      },
    });
    const buy = await request.post(api + '/reward-store/purchases', {
      headers,
      data: { itemId: product.id, idempotencyKey: randomUUID() },
    });
    expect(buy.ok(), await buy.text()).toBeTruthy();
    await page.reload();
    await expect(hero).toHaveAttribute('src', /girl-/, { timeout: 25000 });
    await expect(page.locator('.room-hero [data-slot=pin]')).toBeVisible();
    await expect(page.locator('.room-pet .pet-sprite')).toBeVisible();
    await expect(page.locator('.room-pet [data-pet-layer]')).toHaveCount(2);
    await expect(page.locator('.room-hero [data-slot]')).toHaveCount(9);
    await timings(page, 'repeat with pet');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const stop = await captureJourney(page, 'room');
    for (const [slot, item] of Object.entries({ desk, shelf, badge, card })) {
      await page.getByTestId('choose-' + slot).selectOption(item.id);
      await expect(page.locator('[data-piece=' + slot + '] img')).toBeVisible();
    }
    await snap(page, 'preview');
    const save = page.locator('.room-save');
    const start = Date.now();
    await save.press('Enter');
    await expect(page.getByText('تم الحفظ', { exact: true })).toBeVisible();
    console.log('Save ms', Date.now() - start);
    const play = page.getByRole('button', { name: 'العب مع رفيقك' });
    await play.tap();
    await expect(page.locator('.room-pet [data-reaction=PLAY]')).toBeVisible();
    await snap(page, 'play');
    await page.locator('.room-hero').tap();
    await page.waitForTimeout(900);
    await page.reload();
    await expect(page.locator('[data-piece]')).toHaveCount(4, { timeout: 20000 });
    await snap(page, 'refresh');
    await page.getByTestId('choose-desk').selectOption('');
    await snap(page, 'remove');
    await page.getByRole('button', { name: 'استعادة الترتيب الأصلي' }).tap();
    await expect(page.locator('[data-piece]')).toHaveCount(0);
    await snap(page, 'restore');
    await page.getByRole('button',{name:'راحة',exact:true}).click();
    await expect(page.locator('.room-pet [data-frame="10"]')).toBeVisible();
    await snap(page,'rest');
    await stop?.();
    await page.locator('.room-door').click();
    const wardrobe=page.getByRole('region',{name:/خزانة المغامر|Explorer wardrobe/});
    await expect(wardrobe).toBeVisible();
    const finish=await captureJourney(page,'layers');
    for(const pose of ['idle','up','down','walk','run','read']){
      await wardrobe.getByRole('combobox').first().selectOption(pose);
      await expect(wardrobe.locator('img[data-action='+pose+']')).toBeVisible();
      if(dir){await page.waitForTimeout(680);await wardrobe.screenshot({path:dir+'/layers-'+pose+'.png'})}
    }
    await finish?.();
    const second = await previewLogin(request, email);
    await other.addInitScript((t) => localStorage.setItem('token', t), second.token);
    const device = await other.newPage();
    await device.goto('/student/room');
    await expect(device.locator('[data-piece]')).toHaveCount(4);
    for (const lang of ['rtl', 'ltr']) {
      if (lang === 'ltr')
        await device
          .getByRole('button', { name: /Switch to English/ })
          .first()
          .click();
      await expect(device.locator('.residence')).toHaveAttribute('dir', lang);
      for (const width of [320, 390, 430, 768, 1024, 1440]) {
        await device.setViewportSize({ width, height: 900 });
        await expect(device.locator('.room-save')).toBeVisible();
        await expect(device.locator('.room-stat')).toHaveCSS('color', 'rgb(255, 255, 255)');
        expect(
          await device.evaluate(() => document.documentElement.scrollWidth)
        ).toBeLessThanOrEqual(width);
        await snap(device, lang + width);
      }
    }
    const staff = await previewLogin(request, 'admin@preview.midad.test');
    await admin.addInitScript((t) => localStorage.setItem('token', t), staff.token);
    const panel = await admin.newPage();
    await panel.goto('/admin');
    await panel.getByRole('button', { name: /^(المزيد|More)$/ }).tap();
    await panel
      .getByRole('dialog')
      .getByRole('link', { name: /المتجر والبطاقات|Store and cards/ })
      .tap();
    await panel.getByTestId('economy-support').locator(':scope > summary').tap();
    const options = panel.getByTestId('room-preview');
    await expect(options.locator('button')).toHaveCount(6);
    await options.locator('button').first().tap();
    if (dir) await options.screenshot({ path: dir + '/admin.png' });
    const purchase = await db.studentStorePurchase.findFirstOrThrow({
      where: { studentId, itemId: product.id },
    });
    const refund = await request.post(
      api + '/reward-store/admin/purchases/' + purchase.id + '/refund',
      { headers: { authorization: 'Bearer ' + staff.token }, data: { reason: 'Local test' } }
    );
    expect(refund.ok(), await refund.text()).toBeTruthy();
    await device.reload();
    await expect(device.locator('[data-piece]')).toHaveCount(3);
    await expect(device.getByTestId('choose-desk')).toBeDisabled();
    await snap(device, 'refund');
  } finally {
    await Promise.all([ctx.close(), other.close(), admin.close(), db.$disconnect()]);
  }
});

if (process.env.MIDAD_ROOM_PERF) {
 for(const paths of [['games','games','games/worlds'],['avatar','pets','store','inventory'],['room','room']]) test('mobile performance sample '+paths[0], async ({page:probe,request})=>{
   const {token}=await previewLogin(request,'student@preview.midad.test');
   await probe.addInitScript(t=>{if(location.protocol==='http:')localStorage.setItem('token',t)},token);
      const session=await probe.context().newCDPSession(probe);
      await session.send('Network.enable');
      await session.send('Network.clearBrowserCache');
      await session.send('Network.emulateNetworkConditions',{offline:false,latency:70,downloadThroughput:625000,uploadThroughput:312500});
      await session.send('Emulation.setCPUThrottlingRate',{rate:3});
      for(const path of paths){
        await probe.goto('/student/'+path);
        await probe.locator(path==='avatar'?'section[aria-label] img[data-action]':path==='room'?'.room-hero img':path==='games'?'[data-testid=room-entry]':'h1').first().waitFor();
        await probe.evaluate(()=>Promise.all([...document.images].filter(i=>i.getBoundingClientRect().top<innerHeight&&i.width).map(i=>i.decode().catch(()=>{}))));
        const sample=await probe.evaluate(()=>{
          const assets=performance.getEntriesByType('resource') as PerformanceResourceTiming[];
          return {ms:Math.round(performance.now()),api:assets.filter(i=>i.name.includes('/api/')).length,transfer:assets.reduce((v,i)=>v+i.transferSize,0),decodedPixels:[...document.images].reduce((v,i)=>v+i.naturalWidth*i.naturalHeight,0)}
        });
        const {usedSize}=await session.send('Runtime.getHeapUsage');
        console.log('ROOMPERF',JSON.stringify({path,...sample,heap:usedSize}));
      }

 })
}
