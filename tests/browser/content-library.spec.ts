import { expect, test } from '@playwright/test';
import { PrismaClient, type EducationalGameType } from '@prisma/client';
import { previewLogin } from './fixtures/preview-auth';
import { build } from '../../scripts/game-content/package.cjs';

test('E7.4.3 exchange drafts and play the eight media-complete families locally', async ({
  browser,
  request,
}) => {
  test.setTimeout(420000);
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const db = new PrismaClient();
  try {
    const admin = 'admin@preview.midad.test';
    const auth = await previewLogin(request, admin);
    const staff = await db.user.findUniqueOrThrow({ where: { email: admin } });
    let teacherToken: string | undefined;
    const email = 'student@preview.midad.test';
    const { passwordHash } = await db.user.findUniqueOrThrow({
      where: { email },
      select: { passwordHash: true },
    });
    const { index, files } = await build();
    const exchange = (document: unknown, save: boolean, token = auth.token) =>
      request.post('http://127.0.0.1:4000/api/game-city/studio/exchange', {
        headers: { Authorization: 'Bearer ' + token },
        data: { document, save },
      });
    const courseId = 'preview-arabic';
    for (const row of index) {
      const doc = files[row.file];
      const response = await exchange(doc, false);
      expect(response.status(), await response.text()).toBe(row.missing.length ? 400 : 200);
      if (row.missing.length) continue;
      const saved = await exchange(doc, true);
      expect(saved.status(), await saved.text()).toBe(200);
      expect((await saved.json()).data.status).toBe('DRAFT');
      const assigned = row.orderSuggestion === 2;
      // Keep each learner's progress, time allowance and request budget independent.
      const login = row.id + '@preview.midad.test';
      const user = await db.user.create({
        data: {
          email: login,
          passwordHash,
          name: 'Review learner',
          role: 'STUDENT',
          studentProfile: { create: { age: 9, enrollments: { create: { courseId } } } },
        },
      });
      const learner = await previewLogin(request, login);
      if (row.id === 'ar-dots1')
        expect((await exchange(doc, true, learner.token)).status()).toBe(403);
      const type = row.type as EducationalGameType;
      const world = await db.educationalGameWorld.create({
        data: {
          title: row.title,
          slug: row.id,
          description: 'Isolated test only',
          allowedLevels: ['beginner'],
          publishedAt: new Date(),
          courses: { create: { courseId } },
        },
      });
      const game = await db.educationalGame.create({
        data: {
          title: row.title,
          createdById: staff.id,
          type,
          description: 'Isolated test only',
          instructions: row.objective,
          worldId: world.id,
          assignments: { create: { courseId, assignedById: staff.id } },
          versions: { create: { version: 1, publishedAt: new Date(), content: doc.payload } },
        },
        include: { versions: true },
      });
      const meta = {
        title: row.title,
        titleEn: row.en,
        description: '',
        descriptionEn: '',
        objective: row.objective,
        image: '',
        difficulty: row.difficulty,
        order: 0,
        published: true,
      };
      const versionId = game.versions[0].id;
      await db.adventurePath.create({
        data: {
          worldId: world.id,
          revision: 1,
          metadata: { world: meta, regions: [{ ...meta, key: row.area, mapSlot: 2 }] },
          stages: {
            create: {
              key: row.id,
              versionId,
              settings: {
                ...meta,
                key: row.id,
                versionId,
                region: row.area,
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
      const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 900 } });
      page.setDefaultTimeout(10000);

      try {
        await page.addInitScript((token) => localStorage.setItem('token', token), learner.token);
        const btn = (name: string | RegExp) =>
          page.getByRole('button', { name, exact: typeof name === 'string' });
        if (!assigned) {
          const catalog=page.waitForResponse(r=>r.url().endsWith('/api/game-city/catalog')&&r.request().method()==='GET');
          await page.goto('/student/games/worlds?path=' + world.id);
          const ready=await catalog;
          expect(ready.ok()).toBeTruthy();
          await ready.finished();
          const marker = page.getByTestId('map-' + world.id).locator('.region-trail button');
          await expect(marker).toHaveCSS('grid-column-start', '2');
          await marker.press('Enter');
        }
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
            where: { userId: user.id },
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
        const start = page.waitForResponse((r) => r.url().endsWith(game.id + '/attempts'));
        if (assigned) {
          await page.goto('/student/homework');
          await page.locator('a[href*="assignmentId=' + assignmentId + '"]').click();
        } else
          await page
            .locator('a[href="/student/games/' + game.id + '/play?stage=' + row.id + '"]')
            .first()
            .click();
        const { attemptId } = (await (await start).json()).data;
        const attempt = () =>
          db.educationalGameAttempt.findUniqueOrThrow({ where: { id: attemptId } });
        const play = page.locator('.engine-play');
        await expect(play).toBeVisible();
        if (await btn('Switch to Arabic').first().isVisible())
          await btn('Switch to Arabic').first().click();
        await expect(play).toHaveAttribute('dir', 'rtl');
        if (process.env.MIDAD_REVIEW_DIR)
          await page.screenshot({
            path: process.env.MIDAD_REVIEW_DIR + '/' + row.id + '-ar.png',
            fullPage: true,
          });
        await btn('إيقاف اللعبة').click();
        await btn(/استئناف/).click();
        await expect(play).toBeVisible();
        if (await btn('Switch to English').first().isVisible())
          await btn('Switch to English').first().click();
        await expect(play).toHaveAttribute('dir', 'ltr');
        const before = Date.now();
        await page.reload();
        await expect(play).toBeVisible();
        if (process.env.MIDAD_REVIEW_DIR) {
          const elapsed = Date.now() - before;
          const transfer = await page.evaluate(() =>
            performance
              .getEntriesByType('resource')
              .reduce((sum, r) => sum + (r as PerformanceResourceTiming).transferSize, 0)
          );
          console.log('E743-load', row.id, elapsed, transfer);
        }
        const shot = async (label: string) => {
          if (process.env.MIDAD_REVIEW_DIR)
            await page.screenshot({
              path: process.env.MIDAD_REVIEW_DIR + '/' + row.id + '-' + label + '.png',
              fullPage: true,
            });
        };
        await shot('start');
        const { items, board } = doc.payload;
        const choose = async (id: string) => {
          const it = items.find((i: { id: string }) => i.id === id);
          const text = it.options.find((v: { id: string }) => v.id === it.answerId).label;
          await btn(text).click();
        };
        if (board?.rows) {
          const width = board.rows[0].length;
          const solved = new Set<string>();
          let at = board.rows.join('').indexOf('S');
          for (const step of row.route as string) {
            at += { r: 1, l: -1, d: width, u: -width }[step]!;
            const cell = page.locator('[data-cell="' + at + '"]');
            await cell.tap();
            await expect(cell).toHaveAttribute('aria-label', /My position/);
            const check = board.checks.find((c: { at: number }) => c.at === at);
            if (check && solved.has(check.id)) {
              await expect(page.getByTestId('checkpoint')).toHaveCount(0);
            } else if (check) {
              solved.add(check.id);
              await shot('checkpoint');
              await choose(check.id);
              await expect(page.getByTestId('checkpoint')).toHaveCount(0);
              if (type === 'WORD_RACING') at++;
            }
          }
          expect(solved.size).toBe(board.checks.length);
        } else if (board?.scenes) {
          for (const scene of board.scenes.slice(0, 2)) {
            if (scene.id !== board.entry) await page.getByTestId('travel-' + scene.id).click();
            for (const o of scene.objects) {
              await page.getByTestId('find-' + o.id).click();
              await expect(page.getByTestId('scene-puzzle')).toBeVisible();
              await shot(o.id);
              await choose(o.item);
              await expect(page.getByTestId('scene-puzzle')).toHaveCount(0);
            }
          }
        } else if (type === 'WORD_MATCHING') {
          for (const [i, p] of items[0].pairs.entries()) {
            if (i) await btn('Next').click();
            await btn(new RegExp(p.word)).click();
            await page
              .locator('button')
              .filter({ has: page.locator('img[src="' + p.imageUrl + '"]') })
              .click();
            await btn('Confirm match').click();
          }
        } else if (type === 'MEMORY_MATCHING') {
          const state = (await attempt()).presentation as unknown as {
            items: Record<
              string,
              { pairs: { wordToken: string; imageToken: string }[]; cardOrder: string[] }
            >;
          };
          const memory = state.items[items[0].id];
          for (const p of memory.pairs) {
            for (const token of [p.wordToken, p.imageToken]) {
              const card = page.locator('.memory-grid button').nth(memory.cardOrder.indexOf(token));
              if (token === p.wordToken) {
                await card.tap();
                await expect(card).toHaveAttribute('data-revealed', 'true');
              } else {
                const response = page.waitForResponse((r) => r.url().endsWith('/answers'));
                await card.tap();
                expect((await response).status()).toBe(200);
              }
            }
          }
        } else {
          for (const [i, it] of items.entries()) {
            if (i) await btn('Next').click();
            if (it.tokens) {
              for (const token of it.tokens) await btn(token.text).click();
              await btn('Check sentence').click();
            } else await choose(it.id);
          }
        }
        if (type !== 'MEMORY_MATCHING') await btn('Finish game').click();
        await expect(page).toHaveURL(new RegExp(attemptId + '/result$'));
        const result = await attempt();
        expect(result.status).toBe('COMPLETE');
        expect(result.versionId).toBe(versionId);
        if (assigned) expect(result.classroomAssignmentId).toBe(assignmentId);
        else expect(result.stageId).toBeTruthy();
        expect(result.score).toBe(result.maxScore);
        await expect(page.getByTestId('vista')).toBeVisible();
        await shot('result');
      } catch (error) {
        console.error(row.id, page.url(), (await page.locator('body').innerText()).slice(-380));
        throw error;
      } finally {
        await page.close();
      }
    }
  } finally {
    await db.$disconnect();
  }
});
