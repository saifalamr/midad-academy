import { captureJourney, measureArt } from './fixtures/art-metrics';
import { expect, test } from '@playwright/test';
import { PrismaClient, EducationalGameType } from '@prisma/client';
import { previewLogin } from './fixtures/preview-auth';

import { content, spatialFixture, sceneFixture } from '../engine-content';
let teacherToken: string | undefined;
for (const assigned of [false, true])
  for (const type of Object.values(EducationalGameType)) {
    const scene = type === 'INTERACTIVE_STORY' || type === 'TREASURE_HUNT';
    const spatial = type === 'LANGUAGE_MAZE' || type === 'WORD_RACING';
    test(
      (assigned ? 'Assigned ' : '') + (scene ? 'E7.3.3 ' : spatial ? 'E7.3.2 ' : 'E7.3.1 ') + type,
      async ({ browser, request }) => {
        test.setTimeout(120000);
        expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
        const db = new PrismaClient();
        const context = await browser.newContext({ hasTouch: true, reducedMotion: 'reduce' });
        try {
          // Each engine has a separate learner and independent activity history.
          const courseId = 'preview-arabic';
          const tag = (assigned ? 'assigned-' : '') + type.toLowerCase();
          const email = tag + '@preview.midad.test';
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
          if (type === 'LETTER_RECOGNITION' && !assigned) {
            const profile = await db.studentProfile.findUniqueOrThrow({
              where: { userId: learner.id },
            });
            await db.studentCosmeticItem.create({
              data: {
                name: 'Fixture only',
                kind: 'AVATAR',
                imageUrl: '/game-art/v1/travel-badge.webp',
                approved: true,
                ownerships: { create: { studentId: profile.id } },
                selections: { create: { studentId: profile.id, kind: 'AVATAR' } },
              },
            });
          }
          if ((spatial || scene) && !assigned) {
            const profile = await db.studentProfile.findUniqueOrThrow({
              where: { userId: learner.id },
            });
            await db.studentCosmeticItem.create({
              data: {
                kind: 'AVATAR',
                approved: true,
                name: 'Owned scarf',
                imageUrl: '/game-art/v1/wardrobe-teal.webp',
                ownerships: { create: { studentId: profile.id, adventureSlot: 'scarf' } },
              },
            });
          }
          if (type === 'LANGUAGE_MAZE' && !assigned) {
            const { id: studentId } = await db.studentProfile.findUniqueOrThrow({
              where: { userId: learner.id },
            });
            await db.studentPet.create({
              data: {
                student: { connect: { id: studentId } },
                selected: true,
                name: 'Local fox',
                source: 'GRANT',
                definition: {
                  create: {
                    name: 'Local fox',
                    description: 'local fixture',
                    imageUrl: '/game-art/pets/fox-0.webp',
                  },
                },
              },
            });
            const layer = await db.rewardStoreItem.create({
              data: {
                kind: 'PET_ACCESSORY',
                name: 'Clasp',
                description: 'local fixture',
                imageUrl: '/game-art/v1/wardrobe-compass.webp',
                ownerships: { create: { studentId } },
              },
            });
            await db.studentStoreSelection.create({
              data: { studentId, kind: 'PET_ACCESSORY', itemId: layer.id },
            });
          }
          const user = await previewLogin(request, email);
          await context.addInitScript((token) => localStorage.setItem('token', token), user.token);
          const page = await context.newPage();
          let windowEnds = 0;
          if (type === 'LETTER_RECOGNITION' && !assigned) {
            page.on('response', response => {
              if (!response.url().includes('/api/')) return;
              const headers = response.headers();
              if (Number(headers['x-ratelimit-remaining']) < 60 && headers['x-ratelimit-reset']) {
                windowEnds = Date.now() + 1000 * Number(headers['x-ratelimit-reset']);
              }
            });
          }
          const admin = await db.user.findUniqueOrThrow({
            where: { email: 'admin@preview.midad.test' },
          });
          const world = await db.educationalGameWorld.create({
            data: {
              title: type,
              slug: 'engine-' + tag,
              description: 'Test',
              allowedLevels: ['beginner'],
              publishedAt: new Date(),
              courses: { create: { courseId } },
            },
          });
          const game = await db.educationalGame.create({
            data: {
              title: type,
              createdById: admin.id,
              type,
              description: 'Test',
              instructions: 'اختر',
              worldId: world.id,
              assignments: { create: { courseId, assignedById: admin.id } },
              versions: {
                create: {
                  ...(type==='LETTER_RECOGNITION'&&!assigned?{rewardXp:0,rewardCoins:5,rewardCoursePoints:0}:{}),
                  version: 1,
                  publishedAt: new Date(),
                  content: scene
                    ? sceneFixture(type, 1)
                    : spatial
                      ? spatialFixture(type)
                      : { type, items: [content(type)] },
                },
              },
            },
            include: { versions: true },
          });
          const versionId = game.versions[0].id;
          const meta = {
            title: 'اختبار',
            titleEn: 'Test',
            description: '',
            descriptionEn: '',
            objective: '',
            image: '',
            difficulty: '',
            order: 0,
            published: true,
          };
          await db.adventurePath.create({
            data: {
              worldId: world.id,
              revision: 1,
              metadata: {
                world: meta,
                regions: [
                  { ...meta, key: 'route', title: 'منطقة تجريبية', titleEn: 'Test region' },
                ],
              },
              stages: {
                create: {
                  key: 'entry',
                  versionId,
                  settings: {
                    ...meta,
                    key: 'entry',
                    versionId,
                    region: 'route',
                    required: true,
                    mode: 'ALL',
                    needs: [],
                    instructions: '',
                    instructionsEn: '',
                  },
                },
              },
            },
          });
          let assignmentId: string | undefined;
          if (assigned) {
            teacherToken ??= (await previewLogin(request, 'teacher@preview.midad.test')).token;
            const course = await db.course.findUniqueOrThrow({ where: { id: courseId } });
            const session = await db.classSession.create({
              data: {
                courseId,
                teacherId: course.teacherId,
                title: 'واجب تجريبي',
                scheduledAt: new Date(Date.now() + 3600000),
              },
            });
            const student = await db.studentProfile.findUniqueOrThrow({
              where: { userId: learner.id },
            });
            const response = await request.post(
              'http://127.0.0.1:4000/api/teacher/batch-b/sessions/' + session.id + '/games',
              {
                headers: { Authorization: 'Bearer ' + teacherToken },
                data: { mode: 'HOMEWORK', gameId: game.id, studentId: student.id },
              }
            );
            expect(response.status(), await response.text()).toBe(201);
            assignmentId = (
              await db.teacherGameAssignment.findFirstOrThrow({
                where: { sessionId: session.id, gameId: game.id, studentId: student.id },
              })
            ).id;
          }
          const shot = async (name: string) => {
            if (process.env.MIDAD_REVIEW_DIR)
              await page.screenshot({
                path:
                  process.env.MIDAD_REVIEW_DIR +
                  '/' +
                  (assigned ? 'assigned-' : '') +
                  type +
                  '-' +
                  name +
                  '.png',
                fullPage: true,
              });
          };
          const btn = (name: string | RegExp) =>
            page.getByRole('button', { name, exact: typeof name === 'string' });
          const intro = '/student/games/' + game.id;
          const metrics = assigned ? undefined : await measureArt(page, type, world.id, intro);
          if (assigned && type === 'LANGUAGE_MAZE') {
            await page.goto('/student/games/worlds?path=' + world.id);
            const map = page.getByTestId('map-' + world.id);
            const pin = map.locator('.region-trail button');
            await pin.scrollIntoViewIfNeeded();
            await shot('regions');
            await pin.press('Enter');
            await expect(map.locator('[id^=region-]').last()).toBeFocused();
            await shot('stage');
          }
          if (assigned && type === 'WORD_MATCHING') {
            await page.route('**/boy-actions-idle.webp', (route) => route.abort());
          }
          await page.goto(intro);
          await expect(page.getByRole('link', { name: /Start playing|ابدأ اللعب/ })).toBeVisible();
          if (await btn('Switch to Arabic').isVisible()) await btn('Switch to Arabic').click();
          await expect(
            btn(/استمع|تشغيل|الصوت/)
              .or(page.getByRole('link', { name: /ابدأ اللعب/ }))
              .first()
          ).toBeVisible();
          await shot('intro');
          const start = page.waitForResponse((r) => r.url().endsWith(game.id + '/attempts'));
          if (assigned) {
            await page.goto('/student/homework');
            await page.locator('a[href*="assignmentId=' + assignmentId + '"]').click();
          } else await page.goto(intro + '/play?stage=entry');
          const started = await start;
          expect(started.status()).toBe(201);
          const { attemptId } = (await started.json()).data;
          const saved = () =>
            db.educationalGameAttempt.findUniqueOrThrow({
              where: { id: attemptId },
              include: { answers: true },
            });
          const play = page.locator('.engine-play');
          await play.waitFor();
          await metrics?.();
          const vista = page.getByTestId('vista');
          if (assigned && type === 'WORD_MATCHING')
            await expect(vista.locator('img').first()).toHaveAttribute('src', /boy-front.webp/);

          await expect(vista).toBeVisible();
          if ((spatial || scene) && !assigned)
            await expect(vista.locator('[data-slot=scarf]')).toHaveAttribute(
              'src',
              /wardrobe-teal.webp/
            );
          await expect
            .poll(() =>
              vista
                .locator('img')
                .evaluateAll(
                  (els) => els.filter((el) => (el as HTMLImageElement).naturalWidth === 280).length
                )
            )
            .toBe(2);
          if (type === 'LETTER_RECOGNITION') {
            await expect(vista.locator('img[src$="travel-badge.webp"]')).toHaveCount(
              assigned ? 0 : 1
            );
          }
          if (type === 'LANGUAGE_MAZE') {
            await expect(vista.locator('[data-active-pet]')).toHaveCount(assigned ? 0 : 1);
            if (!assigned) await expect(vista.locator('[data-pet-layer]')).toBeVisible();
            await vista.locator('summary').click();
            await vista.locator('select').selectOption('girl');
            await vista.locator('input').fill('30');
            await expect(vista.locator('input')).toHaveValue('30');
            await vista.locator('summary').click();
            await expect(vista.locator('img').first()).toHaveAttribute('src', /girl-/);
          }
          await expect(play).toBeVisible();
          await page.reload();
          await expect(play).toBeVisible();
          if (type === 'LANGUAGE_MAZE') {
            await expect(vista.locator('select')).toHaveValue('girl');
            await expect(vista.locator('input')).toHaveValue('30');
          }
          await btn('إيقاف اللعبة').click();
          await expect(btn(/استئناف/)).toBeVisible();
          await shot('pause');
          await btn(/استئناف/).click();
          await expect(play).toBeVisible();
          await context.setOffline(true);
          await expect(btn('استعادة التقدم')).toBeVisible();
          await shot('offline');
          await context.setOffline(false);
          await btn('استعادة التقدم').click();
          await expect(play).toBeVisible();
          for (const lang of ['ar', 'en']) {
            if (lang === 'en') await btn('Switch to English').first().click();
            await expect(play).toHaveAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
            for (const width of [320, 390, 430, 768, 1024, 1440]) {
              await page.setViewportSize({ width, height: 900 });
              await expect(play).toBeVisible();
              expect(
                await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
                type + width
              ).toBe(true);
              await shot(lang + width);
            }
          }
          await page.setViewportSize({ width: 844, height: 390 });
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
          ).toBe(true);
          await shot('landscape');
          await page.setViewportSize({ width: 390, height: 900 });
          if (assigned) await expect(page).toHaveURL(new RegExp('assignmentId=' + assignmentId));
          else await expect(page).toHaveURL(new RegExp(attemptId));
          const stop = assigned ? undefined : await captureJourney(page, type);
          if (stop || spatial) await page.emulateMedia({ reducedMotion: 'no-preference' });
          if (spatial) {
            await expect(vista.locator('.adventure-view img').last()).toHaveAttribute(
              'src',
              /guide-right/,
              {
                timeout: 6500,
              }
            );
          }
          if (type === 'LETTER_RECOGNITION') {
            // Simulate the server committing an answer before the response is lost.
            await page.route(
              '**/attempts/*/answers',
              async (route) => {
                expect((await route.fetch()).status()).toBe(200);
                await route.abort();
              },
              { times: 1 }
            );
          }
          if (type === 'LISTENING_SOUND') {
            await page.route('**/test-only.wav', (r) => r.abort());
            await btn(/Play sound/).click();
            await expect(page.getByText(/Recording unavailable/)).toBeVisible();
            await expect(btn('Confirm choice')).toBeDisabled();
            await shot('missing-audio');
            // Simulate browser playback events only. No pronunciation asset is generated.
            await page.evaluate(() => {
              // Keep the earlier failed URL from starting another request during simulated playback.
              Object.defineProperty(HTMLAudioElement.prototype, 'src', { set: () => undefined });
              HTMLMediaElement.prototype.play = async function () {
                this.dispatchEvent(new Event('playing'));
                this.dispatchEvent(new Event('ended'));
              };
            });
            await btn(/Play sound/).click();
            await expect(page.getByText('Playback finished')).toBeVisible();
          }
          if (scene) {
            const garden = page.getByTestId('travel-garden');
            await expect(garden).toBeDisabled();
            await expect(page.getByTestId('find-shell')).toBeDisabled();
            await shot('locked');
            await page.getByTestId('find-note').press('Enter');
            await expect(page.getByTestId('scene-puzzle')).toBeVisible();
            await btn('بُ').tap();
            await expect(page.getByText('Try again', { exact: true })).toBeVisible();
            await shot('clue');
            await page.reload();
            await btn('بَ').tap();
            await expect(page.getByTestId('find-shell')).toBeEnabled();
            if (type === 'TREASURE_HUNT') {
              const target = page.getByRole('button', { name: 'Shell', exact: true });
              await expect(target).toHaveCSS('opacity', '0');
              await btn('Show markers').tap();
              await expect(target).toHaveCSS('opacity', '1');
              await target.tap();
            } else await page.getByTestId('find-shell').tap();
            await expect(page.getByText('بَحْر', { exact: true })).toBeVisible();
            await expect(garden).toBeEnabled();
            await shot('paths');
            if (type === 'INTERACTIVE_STORY')
              await expect(
                page.getByRole('button', { name: '✦ Beach · Arrival', exact: true })
              ).toBeVisible();
            await (type === 'INTERACTIVE_STORY' ? page.getByTestId('travel-sea') : garden).press(
              'Enter'
            );
            await expect(page.getByText(/Treasure found|Story ending/)).toBeVisible();
            await page.reload();
            await page.getByText('Discovery journal').click();
            await expect(
              page.locator('details p').filter({ hasText: /Shell · بَحْر/ })
            ).toBeVisible();
            await expect(page.getByText(/Treasure found|Story ending/)).toBeVisible();
          } else if (spatial) {
            const tile = (i: number) => page.locator('[data-cell="' + i + '"]');
            await expect(tile(2)).toHaveAttribute('data-gate', 'locked');
            // Observe real media events. Keep the native play implementation and its promise.
            await page.evaluate(() => {
              const play = HTMLMediaElement.prototype.play;
              HTMLMediaElement.prototype.play = function () {
                this.addEventListener(
                  'playing',
                  () => {
                    if (this.src.includes('/game-art/'))
                      document.documentElement.dataset.cue = this.src + '@' + this.volume;
                  },
                  { once: true }
                );
                return play.call(this);
              };
            });
            await tile(2).tap();
            await expect(page.getByText(/Blocked/)).toBeVisible();
            await shot('locked');
            await page.getByRole('group', { name: /Use arrow/ }).press('ArrowRight');
            await expect(page.getByTestId('checkpoint')).toBeVisible();
            await btn('بُ').tap();
            await expect(page.getByText('Try again')).toBeVisible();
            if (type === 'LANGUAGE_MAZE')
              await expect(page.locator('html')).toHaveAttribute('data-cue', /cue1.wav@0.3/);
            else await expect(page.locator('html')).not.toHaveAttribute('data-cue', /cue/);
            await shot('checkpoint');
            await page.reload();
            await btn('بَ').tap();
            await expect(page.getByText('Well done! Path open')).toBeVisible();
            await expect(tile(2)).toHaveAttribute('data-gate', 'open');
            await shot('unlocked');
            if (type === 'LANGUAGE_MAZE') {
              await tile(2).tap();
              await expect(tile(2)).toHaveAttribute('aria-label', /My position/);
              const pad = page.getByRole('group', { name: /Use arrow/ });
              for (const dir of ['Down', 'Up']) {
                await pad.press('Arrow' + dir);
                await expect(page.locator('.rider img.adventure-actor')).toHaveAttribute(
                  'data-action',
                  dir.toLowerCase()
                );
                const scarf = page.locator('.rider img[data-slot="scarf"]');
                await expect(scarf).toHaveCount(assigned ? 0 : 1);
                if (!assigned) await expect(scarf).toBeVisible();
                await shot(dir);
              }
            }
            await tile(3).tap();
            await expect(page.getByText('Object collected')).toBeVisible();
            await tile(4).tap();
          } else if (type === 'SENTENCE_BUILDING') {
            await btn('شَمْسٌ').tap();
            await btn('هَذِهِ').press('Enter');
            await btn('Move earlier 2').press('Enter');
            await expect(page.getByLabel('Sentence order')).toHaveAttribute('dir', 'rtl');
            await btn('Check sentence').click();
          } else if (type === 'WORD_MATCHING') {
            const first = btn(/شَمْس/);
            await first.tap();
            const photo = page
              .locator('button')
              .filter({ has: page.locator('img[src*="lesson_sun"]') });
            await first.dragTo(photo);
            await btn('Confirm match').click();
            await btn('Next').click();
            await btn(/كِتَاب/).press('Enter');
            await page
              .locator('button')
              .filter({ has: page.locator('img[src*="placement_book"]') })
              .press('Enter');
            await btn('Confirm match').click();
          } else if (type === 'MEMORY_MATCHING') {
            const { items } = (await saved()).presentation as unknown as {
              items: {
                first: { cardOrder: string[]; pairs: { wordToken: string; imageToken: string }[] };
              };
            };
            const [a, b] = items.first.pairs;
            const card = (token: string) =>
              page.locator('.memory-grid button').nth(items.first.cardOrder.indexOf(token));
            for (const pair of [{ ...a, imageToken: b.imageToken }, a, b]) {
              await card(pair.wordToken).tap();
              await expect(card(pair.wordToken)).toHaveAttribute('data-revealed', 'true');
              if (pair === a) {
                await page.reload();
                await expect(card(a.wordToken)).toHaveAttribute('data-revealed', 'true');
              }
              await expect(card(pair.imageToken)).toBeEnabled();
              const answer = page.waitForResponse((r) => r.url().endsWith('/answers'));
              await card(pair.imageToken).press('Enter');
              expect((await answer).status()).toBe(200);
              if (pair !== a && pair !== b) await shot('miss');
            }
          } else {
            await btn('بَ').tap();
            if (type === 'LISTENING_SOUND') await btn('Confirm choice').click();
          }
          if (type === 'LETTER_RECOGNITION') {
            await btn('Restore progress').click();
            await expect(play).toBeVisible();
            expect((await saved()).answers.length).toBe(1);
          }
          if (type !== 'MEMORY_MATCHING') {
            await expect(btn('Finish game')).toBeEnabled();
            await shot('feedback');
            await btn('Finish game').click();
          }
          await expect(page).toHaveURL(new RegExp(attemptId + '/result$'));
          await expect(page.getByText('Accuracy', { exact: true })).toBeVisible();
          await expect(page.getByTestId('vista').locator('[data-action=win]')).toBeVisible();
          await shot('result');
          if (stop) {
            await page.waitForTimeout(1300);
            await stop();
          }
          const result = await saved();
          expect(result.status).toBe('COMPLETE');
          expect(result.score).toBe(result.maxScore);
          expect(result.versionId).toBe(versionId);
          if(type==='LETTER_RECOGNITION'&&!assigned){
            expect(result.earnedCoins).toBe(5);
            // This journey includes repeated recovery and optional measurements. Respect the API window.
            if (windowEnds > Date.now()) await page.waitForTimeout(windowEnds - Date.now() + 100);
            const endPurchase = await captureJourney(page,'earned-item');
            const item=await db.studentCosmeticItem.create({data:{kind:'AVATAR',name:'Trail hat',approved:true,imageUrl:'/game-art/v1/wardrobe-sunhat.webp'}});
            const product=await db.rewardStoreItem.create({data:{kind:'AVATAR',name:item.name,description:'Isolated reward journey',published:true,priceCoins:5,cosmeticItemId:item.id}});
            const balance=async()=> (await db.studentRewardEvent.aggregate({where:{studentId:result.studentId},_sum:{coins:true}}))._sum.coins;
            expect(await balance()).toBe(5);
            await page.goto('/student/store');
            await page.locator('a[href*="'+product.id+'"]').first().click();
            page.once('dialog',d=>d.accept());
            await page.getByTestId('buy-item').click();
            await expect(page).toHaveURL(/store\/purchases/);
            expect(await balance()).toBe(0);
            await page.goto('/student/inventory');
            await expect(page.getByText(item.name,{exact:true}).first()).toBeVisible();
            await page.getByTestId('room-entry').click();
            await page.locator('.room-door').click();
            const equipResponse = page.waitForResponse(r=>r.url().endsWith('/profile/adventurer')&&r.request().method()==='PATCH');
            await page.getByRole('button',{name:'Equip Trail hat',exact:true}).click();
            expect((await equipResponse).status()).toBe(200);
            await expect(page.locator('[data-slot=hat]').first()).toBeVisible();
            await page.goto('/student/games');
            await expect(page.locator('[data-slot=hat]').first()).toBeVisible();
            await page.getByTestId('room-entry').click();
            await expect(page.locator('.room-hero [data-slot=hat]')).toBeVisible();
            await page.reload();
            await expect(page.locator('.room-hero [data-slot=hat]')).toBeVisible();
            await shot('earned-hat');
            await endPurchase?.();
            await page.goto(intro);
            await expect(page.locator('[data-slot=hat]').first()).toBeVisible();
          }
          expect(await db.educationalGameAttempt.count({ where: { versionId } })).toBe(1);
          if (assigned) {
            expect(result.classroomAssignmentId).toBe(assignmentId);
            expect(result.stageId).toBeNull();
            expect(await db.studentGameTimeInterval.count({ where: { attemptId } })).toBe(0);
          } else
            expect(
              await db.adventureMilestone.count({ where: { worldId: world.id, scope: 'world' } })
            ).toBe(1);
        } finally {
          await context.close();
          await db.$disconnect();
        }
      }
    );
  }

test('E7.3 author previews and saves spatial and scene drafts without student progress', async ({
  request,
  page,
}) => {
  test.setTimeout(120000);
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const db = new PrismaClient();
  try {
    const email = 'admin@preview.midad.test';
    const admin = await db.user.findUniqueOrThrow({ where: { email } });
    const user = await previewLogin(request, email);
    await page.addInitScript((token) => localStorage.setItem('token', token), user.token);
    const world = await db.educationalGameWorld.create({
      data: {
        title: 'Draft',
        slug: 'engine-author',
        description: 'Test',
        allowedLevels: ['beginner'],
      },
    });
    for (const type of [
      'LANGUAGE_MAZE',
      'WORD_RACING',
      'INTERACTIVE_STORY',
      'TREASURE_HUNT',
    ] as const) {
      const scene = type === 'INTERACTIVE_STORY' || type === 'TREASURE_HUNT';
      const game = await db.educationalGame.create({
        data: {
          title: type,
          createdById: admin.id,
          type,
          description: 'Test',
          instructions: 'اختبار',
          worldId: world.id,
          versions: {
            create: {
              version: 1,
              publishedAt: new Date(),
              content: scene ? sceneFixture(type, 1) : spatialFixture(type),
            },
          },
        },
      });
      await page.goto('/admin?screen=game-builder');
      const edit = page.getByTestId('edit-version-' + game.id);
      await expect(edit).toBeVisible();
      if (type === 'WORD_RACING')
        await page.getByRole('button', { name: 'Switch to English' }).first().click();
      if (
        type === 'INTERACTIVE_STORY' &&
        (await page.getByRole('button', { name: 'Switch to Arabic' }).first().isVisible())
      )
        await page.getByRole('button', { name: 'Switch to Arabic' }).first().click();
      if (
        type === 'TREASURE_HUNT' &&
        (await page.getByRole('button', { name: 'Switch to English' }).first().isVisible())
      )
        await page.getByRole('button', { name: 'Switch to English' }).first().click();
      await edit.click();
      const editor = page.getByTestId(scene ? 'scene-editor' : 'layout-editor');
      if (scene) await editor.locator('textarea').fill('قِصَّةٌ');
      else await editor.locator('[data-tile="10"]').click();
      await editor.getByRole('button', { name: /تحقق وجرّب|Validate and play/ }).click();
      if (scene) {
        await editor.getByTestId('find-note').click();
        await expect(editor.getByTestId('scene-puzzle')).toBeVisible();
      } else {
        await expect(editor.getByTestId('spatial')).toBeVisible();
        await editor.locator('[data-cell="1"]').click();
        await expect(editor.getByTestId('checkpoint')).toBeVisible();
      }
      if (process.env.MIDAD_REVIEW_DIR) {
        // The editor scrolls inside a 90vh dialog. Fit its contents in the review capture.
        const viewport = page.viewportSize()!;
        await page.setViewportSize({ width: 1440, height: scene ? 5100 : 2800 });
        await editor.scrollIntoViewIfNeeded();
        await editor.screenshot({
          path: process.env.MIDAD_REVIEW_DIR + '/' + type + '-editor.png',
        });
        await page.setViewportSize(viewport);
      }
      const draft = page.waitForResponse(
        (r) => r.url().endsWith(game.id + '/versions') && r.request().method() === 'POST'
      );
      await page.getByTestId('save-version').click();
      expect((await draft).ok()).toBe(true);
      const updated = await db.educationalGame.findUniqueOrThrow({
        where: { id: game.id },
        include: { versions: { orderBy: { version: 'desc' } } },
      });
      expect(updated.versions).toHaveLength(2);
      expect(updated.versions[0].publishedAt).toBeNull();
      if (scene)
        expect(
          (updated.versions[0].content as ReturnType<typeof sceneFixture>).board.scenes[0].passage
        ).toBe('قِصَّةٌ');
      else
        expect(
          (updated.versions[0].content as ReturnType<typeof spatialFixture>).board.rows[2][0]
        ).toBe('#');
      expect(
        await db.educationalGameAttempt.count({
          where: { versionId: { in: updated.versions.map((v) => v.id) } },
        })
      ).toBe(0);
    }
  } finally {
    await db.$disconnect();
  }
});
