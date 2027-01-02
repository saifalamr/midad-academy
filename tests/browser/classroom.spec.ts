import { previewLogin } from './fixtures/preview-auth';
import { test, expect, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { RoomServiceClient } from 'livekit-server-sdk';

test.use({ actionTimeout: 20000 });

test.skip(
  !process.env.RUN_CLASSROOM_TEST,
  'Requires the local LiveKit server; run the classroom verification command.'
);

test('teacher and student exchange real media, synchronized ink, permissions and late-join material', async ({
  browser,
  request,
}) => {
  test.setTimeout(300000);
  const accounts = new Map<string, string>();
  const login = async (email: string) => {
    const { token, user } = await previewLogin(request, email);
    accounts.set(email.split('@')[0], user.id);
    return token;
  };
  // A second tab changes only this account’s Phase B language preference.
  async function switchLanguage(page: Page, role: string, language: 'ar' | 'en') {
    const id = accounts.get(role);
    expect(id).toBeTruthy();
    const tab = await page.context().newPage();
    try {
      await tab.goto('/midad-mark.png');
      await tab.evaluate(({ key, value }) => localStorage.setItem(key, value), {
        key: 'midad-language:user:' + id,
        value: language,
      });
      await expect(page.locator('html')).toHaveAttribute('lang', language);
      await expect(page.locator('html')).toHaveAttribute('dir', language === 'en' ? 'ltr' : 'rtl');
    } finally {
      await tab.close();
    }
  }
  const teacherToken = await login('teacher@preview.midad.test');
  const studentToken = await login('student@preview.midad.test');
  const api = async (method: 'post' | 'patch', path: string, token: string, data: unknown) => {
    const res = await request[method](`http://127.0.0.1:4000${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      data,
    });
    expect(res.ok(), await res.text()).toBeTruthy();
    return res.json();
  };
  const adminToken = await login('admin@preview.midad.test');
  const scheduled = await api('post', '/api/admin/courses/preview-arabic/sessions', adminToken, {
    title: 'الحروف بالحركات الثلاث — المستوى الثاني',
    scheduledAt: new Date(Date.now() + 60000).toISOString(),
    durationMinutes: 50,
  });
  const material = await api('post', '/api/courses/preview-arabic/lessons', adminToken, {
    title: 'درس متزامن', description: 'صورة مخصصة لهذه الحصة', type: 'IMAGE',
    contentUrl: 'http://127.0.0.1:3000/midad-mark.png', duration: 5,
  });
  const visualMaterial = await api('post', '/api/courses/preview-arabic/lessons', adminToken, {
    title: 'بطاقات المفردات المصوّرة', description: 'مفردات عربية من الصورة', type: 'IMAGE',
    contentUrl: 'http://127.0.0.1:3000/stitch/game_camel_3d.png', duration: 5,
  });
  const assigned = await request.put(
    `http://127.0.0.1:4000/api/admin/sessions/${scheduled.data.id}/materials`,
    { headers: { Authorization: `Bearer ${adminToken}` }, data: { version: 0, contentIds: [visualMaterial.data.id, material.data.id] } }
  );
  expect(assigned.ok(), await assigned.text()).toBeTruthy();
  const { prisma: visualPrisma } = await import('../../apps/api/src/lib/prisma');
  const visualStudent = await visualPrisma.studentProfile.findFirstOrThrow({ where: { user: { email: 'student@preview.midad.test' } } });
  const visualAdmin = await visualPrisma.user.findFirstOrThrow({ where: { email: 'admin@preview.midad.test' } });
  const visualWorld = await visualPrisma.educationalGameWorld.create({ data: {
    slug: `classroom-visual-${Date.now()}`, title: 'عالم الحروف', description: 'أنشطة الحصة',
    allowedLevels: [visualStudent.level], publishedAt: new Date(), courses: { create: { courseId: 'preview-arabic' } },
  } });
  const visualGame = await visualPrisma.educationalGame.create({ data: {
    worldId: visualWorld.id, createdById: visualAdmin.id, type: 'LETTER_RECOGNITION',
    title: 'صيد الحروف المضيئة', description: 'الهدف: تمييز الحروف بالحركات الثلاث بسرعة ودقة.',
    instructions: 'اختر الحرف الصحيح', imageUrl: '/stitch/game_world_letters.png',
    versions: { create: { version: 1, publishedAt: new Date(), content: { type: 'LETTER_RECOGNITION', items: [{ id: 'letter-1', prompt: 'اختر الحرف الناقص: _ـمَل', imageUrl: '/stitch/game_camel_3d.png', points: 1, options: [{ id: 'h', label: 'حـ' }, { id: 'j', label: 'جَـ' }, { id: 'kh', label: 'خـ' }], answerId: 'j' }, { id: 'letter-2', prompt: 'اختر حرف ب', points: 1, options: [{ id: 'a', label: 'أ' }, { id: 'b', label: 'ب' }], answerId: 'b' }] } } },
  } });
  for (const [title, imageUrl, type] of [
    ['جزيرة الأصوات والمدود', '/stitch/world_listening_island.png', 'LISTENING_SOUND'],
    ['تحدّي مطابقة الكلمات', '/stitch/world_word_forest.png', 'WORD_MATCHING'],
  ] as const) {
    await visualPrisma.educationalGame.create({ data: {
      worldId: visualWorld.id, createdById: visualAdmin.id, type, title,
      description: 'نشاط تعليمي معتمد للحصة', instructions: 'اتبع تعليمات النشاط', imageUrl,
      versions: { create: { version: 1, publishedAt: new Date(), content: { type, items: [] } } },
    } });
  }
  const teacherContext = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    permissions: ['camera', 'microphone'],
  });
  const studentContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    permissions: ['camera', 'microphone'],
  });
  const session = async (context: typeof teacherContext, token: string) => {
    await context.addCookies([{
      name: 'midad_session', value: token, domain: '127.0.0.1', path: '/',
      httpOnly: true, sameSite: 'Lax',
    }]);
  };
  await session(teacherContext, teacherToken);
  await session(studentContext, studentToken);
  // Generate moving video and a speech-like tone in this device-less runtime.
  // Media still travels through LiveKit/WebRTC and is decoded by the peer.
  for (const context of [teacherContext, studentContext])
    await context.addInitScript(() => {
      if (location.origin !== 'http://127.0.0.1:3000' || !navigator.mediaDevices) return;
      navigator.mediaDevices.getUserMedia = async (constraints) => {
        const stream = new MediaStream();
        if (constraints.video) {
          const canvas = document.createElement('canvas');
          canvas.width = 640;
          canvas.height = 360;
          const ctx = canvas.getContext('2d')!;
          let frame = 0;
          const draw = () => {
            ctx.fillStyle = '#18365f';
            ctx.fillRect(0, 0, 640, 360);
            ctx.fillStyle = '#c9922a';
            ctx.fillRect((frame++ * 8) % 600, 80, 40, 100);
          };
          draw();
          const timer = setInterval(draw, 100);
          const track = canvas.captureStream(10).getVideoTracks()[0];
          const stop = track.stop.bind(track);
          track.stop = () => {
            clearInterval(timer);
            stop();
          };
          stream.addTrack(track);
        }
        if (constraints.audio) {
          const context = new AudioContext();
          const source = context.createOscillator();
          const destination = context.createMediaStreamDestination();
          source.connect(destination);
          source.start();
          const track = destination.stream.getAudioTracks()[0];
          const stop = track.stop.bind(track);
          let stopped = false;
          track.stop = () => {
            if (stopped) return;
            stopped = true;
            source.stop();
            if (context.state !== 'closed') void context.close().catch(() => {});
            stop();
          };
          stream.addTrack(track);
        }
        return stream;
      };
      navigator.mediaDevices.getDisplayMedia = async () => {
        const canvas = document.createElement('canvas');
        canvas.width = 600; canvas.height = 900;
        const context = canvas.getContext('2d')!;
        context.fillStyle = '#FDF5E6'; context.fillRect(0, 0, 600, 900);
        const castle = new Image(); castle.src = '/stitch/world_reading_castle.png';
        await castle.decode();
        context.drawImage(castle, 55, 125, 490, 490);
        context.fillStyle = '#093B54'; context.textAlign = 'center'; context.font = 'bold 44px IBM Plex Sans Arabic';
        context.fillText('أحرف المد الثلاثة', 300, 690);
        context.fillText('الألف والواو والياء', 300, 750);
        return canvas.captureStream(5);
      };
    });
  const teacher = await teacherContext.newPage();
  const student = await studentContext.newPage();
  const errors: string[] = [];
  for (const page of [teacher, student])
    page.on('pageerror', (e) => {
      errors.push(e.message);
      console.error('Classroom page error:', e.message);
    });
  for (const page of [teacher, student]) {
    const scrub = (value: string) =>
      value.replace(/(access_token|token)=[^&\s]+/g, '$1=[redacted]');
    page.on('console', (message) => {
      if (['error', 'warning'].includes(message.type()))
        console.error('Browser:', scrub(message.text()));
    });
    page.on('response', async (response) => {
      if (response.request().method() !== 'GET' || !response.url().includes('/api/writing/tasks/'))
        return;
      const json = await response.json().catch(() => null);
      console.log('Writing access:', response.status(), {
        staff: json?.data?.staff,
        canSubmit: json?.data?.canSubmit,
        attempts: json?.data?.attempts?.length,
        error: json?.error,
      });
    });
    page.on('requestfailed', (request) =>
      console.error('Network:', scrub(request.url()), request.failure()?.errorText)
    );
    page.on('websocket', (socket) =>
      socket.on('socketerror', (error) => console.error('Socket:', error))
    );
  }

  const enter = async (page: Page) => {
    await page.goto('/classroom/preview-arabic');
    await page.getByRole('button', { name: 'انضم إلى الفصل الآن', exact: true }).click();
    try {
      await expect(page.getByText('متزامنة', { exact: true })).toBeVisible({ timeout: 20000 });
    } catch (error) {
      console.error('Classroom entry state:', await page.locator('body').innerText());
      throw error;
    }
  };
  await student.goto('/classroom/preview-arabic');
  await expect(student.getByRole('button', { name: 'انضم إلى الفصل الآن' })).toBeVisible();
  await switchLanguage(student, 'student', 'en');
  await expect(student.getByRole('button', { name: 'Join class now' })).toBeEnabled();
  for (const width of [390, 768, 1440]) {
    await student.setViewportSize({ width, height: 844 });
    await expect(student.getByText('Camera preview', { exact: true }).first()).toBeVisible();
    expect(await student.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await student.screenshot({ path: `test-results/d5-lobby-${width}.png` });
  }
  await student.setViewportSize({ width: 390, height: 844 });
  await switchLanguage(student, 'student', 'ar');
  await expect(student.getByRole('button', { name: 'انضم إلى الفصل الآن', exact: true })).toBeVisible();
  await student.screenshot({ path: 'test-results/p10-01-390-implementation.png', fullPage: true });
  await student.setViewportSize({ width: 1024, height: 1024 });
  await student.screenshot({ path: 'test-results/p10-01-1024-implementation.png', fullPage: true });
  await student.setViewportSize({ width: 390, height: 844 });
  await student.getByRole('button', { name: 'انضم إلى الفصل الآن', exact: true }).click();
  await expect(student.getByRole('heading', { name: /أهلاً يا/ })).toBeVisible();
  await switchLanguage(student, 'student', 'en');
  await expect(student.getByText('Waiting room', { exact: true }).first()).toBeVisible();
  await switchLanguage(student, 'student', 'ar');
  await student.screenshot({ path: 'test-results/p10-02-390-implementation.png', fullPage: true });
  await student.setViewportSize({ width: 1024, height: 1024 });
  await student.screenshot({ path: 'test-results/p10-02-1024-implementation.png', fullPage: true });
  await student.setViewportSize({ width: 390, height: 844 });
  await api('patch', `/api/sessions/${scheduled.data.id}/start`, teacherToken, {});
  await expect(student.getByText('متزامنة', { exact: true })).toBeVisible({ timeout: 20000 });
  await enter(teacher);
  const parentToken = await login('parent@preview.midad.test');
  const earlyParent = await request.post('http://127.0.0.1:4000/api/sessions/observe', {
    headers: { Authorization: `Bearer ${parentToken}` },
    data: { roomName: 'preview-arabic' },
  });
  expect(earlyParent.status()).toBe(403);
  await student.screenshot({ path: 'test-results/p10-04-390-implementation.png', fullPage: true });
  await teacher.setViewportSize({ width: 390, height: 844 });
  await teacher.screenshot({ path: 'test-results/p10-03-390-implementation.png', fullPage: true });
  await teacher.setViewportSize({ width: 1024, height: 1024 });
  await teacher.screenshot({ path: 'test-results/p10-03-1024-implementation.png', fullPage: true });
  await teacher.setViewportSize({ width: 390, height: 844 });
  await teacher.getByRole('button', { name: 'عرض جماعي' }).click();
  await teacher.screenshot({ path: 'test-results/p10-05-390-implementation.png', fullPage: true });
  await teacher.getByRole('button', { name: 'عرض النشاط' }).click();
  await teacher.setViewportSize({ width: 1280, height: 900 });
  await teacher.getByRole('button', { name: 'تشغيل الكاميرا' }).click();
  await student.getByRole('button', { name: 'تشغيل الكاميرا' }).click();
  await teacher.getByRole('button', { name: 'تشغيل الصوت', exact: true }).click();
  await expect(student.getByRole('button', { name: 'المايك مقفول من المعلم' })).toBeDisabled();
  await switchLanguage(student, 'student', 'en');
  await expect(student.getByRole('button', { name: 'Microphone locked by teacher' })).toBeDisabled();
  await expect(teacher.locator('html')).toHaveAttribute('lang', 'ar');
  await switchLanguage(student, 'student', 'ar');
  await switchLanguage(teacher, 'teacher', 'en');
  for (const width of [390, 768, 1440]) {
    await teacher.setViewportSize({ width, height: 844 });
    await expect(teacher.locator('.classroom-v2')).toHaveCSS('direction', 'ltr');
    await expect(teacher.getByText('Synced', { exact: true })).toBeVisible();
    await expect.poll(() => teacher.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await expect.poll(() => teacher.locator('.class-clock').evaluate(clock => {
      const toolbar = document.querySelector('.stitch-mode-switcher');
      return toolbar && clock.getBoundingClientRect().bottom <= toolbar.getBoundingClientRect().top;
    })).toBe(true);
    await teacher.screenshot({ path: `test-results/d5-teacher-${width}.png` });
  }
  await teacher.setViewportSize({ width: 1280, height: 900 });
  await switchLanguage(teacher, 'teacher', 'ar');
  await teacher.getByRole('button', { name: 'مايكات الطلاب', exact: true }).click();
  const microphones = teacher.getByRole('dialog', { name: 'إدارة مايكات الطلاب' });
  await microphones
    .getByRole('button', { name: 'السماح بالكلام لـ Preview Student', exact: true })
    .click();
  await expect(student.getByRole('button', { name: 'تشغيل الصوت', exact: true })).toBeEnabled();
  await microphones.getByRole('button', { name: 'إغلاق إدارة المايكات' }).click();
  await student.getByRole('button', { name: 'تشغيل الصوت', exact: true }).click();
  const remoteMedia = (page: Page) =>
    page.evaluate(() => {
      const videos = [...document.querySelectorAll('video')].filter(
        (v) => v.videoWidth > 0 && v.readyState >= 2
      );
      const audio = [...document.querySelectorAll('audio')].filter(
        (a) =>
          a.srcObject instanceof MediaStream &&
          a.srcObject.getAudioTracks().some((t) => t.readyState === 'live')
      );
      return { videos: videos.length, audio: audio.length };
    });
  await expect.poll(async () => (await remoteMedia(student)).videos).toBeGreaterThanOrEqual(2);
  await expect.poll(async () => (await remoteMedia(teacher)).videos).toBeGreaterThanOrEqual(2);
  await expect.poll(async () => (await remoteMedia(student)).audio).toBeGreaterThan(0);
  await expect.poll(async () => (await remoteMedia(teacher)).audio).toBeGreaterThan(0);
  await teacher.getByRole('button', { name: 'مايكات الطلاب', exact: true }).click();
  await microphones.getByRole('button', { name: 'قفل مايكات الجميع', exact: true }).click();
  await expect(student.getByRole('button', { name: 'المايك مقفول من المعلم' })).toBeDisabled();
  await expect.poll(async () => (await remoteMedia(teacher)).audio).toBe(0);
  await microphones
    .getByRole('button', { name: 'السماح بالكلام لـ Preview Student', exact: true })
    .click();
  await expect(student.getByRole('button', { name: 'تشغيل الصوت', exact: true })).toBeEnabled();
  await expect.poll(async () => (await remoteMedia(teacher)).audio).toBe(0);
  await student.getByRole('button', { name: 'تشغيل الصوت', exact: true }).click();
  await expect.poll(async () => (await remoteMedia(teacher)).audio).toBeGreaterThan(0);
  await microphones.getByRole('button', { name: 'إغلاق إدارة المايكات' }).click();
  const attendance = await request.get(
    `http://127.0.0.1:4000/api/admin/sessions/${scheduled.data.id}/details`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  expect(attendance.ok(), await attendance.text()).toBeTruthy();
  const details = (await attendance.json()).data;
  expect(details.teacher.present).toBe(true);
  expect(details.teacher.hasJoined).toBe(true);
  expect(details.students[0].present).toBe(true);
  // Permission state exposes host ICE candidates for this loopback-only test server.
  // Observer grants still prohibit publishing, and the test checks zero capture requests.
  const adminContext = await browser.newContext({
    viewport: { width: 820, height: 1180 },
    permissions: ['camera', 'microphone'],
  });
  await session(adminContext, adminToken);
  const administrator = await adminContext.newPage();
  const detailsPath = `/admin/sessions/${scheduled.data.id}/details`;
  const detailsLoaded = administrator.waitForResponse(r => r.request().method() === 'GET' && new URL(r.url()).pathname === '/api' + detailsPath);
  await administrator.goto(detailsPath);
  const loadedAttendance = await detailsLoaded;
  expect(loadedAttendance.ok()).toBeTruthy();
  await loadedAttendance.finished();
  await expect(administrator.getByRole('region', { name: 'حضور المعلم' })).toContainText(
    'داخل الحصة الآن'
  );
  await administrator.getByRole('link', { name: 'مراقبة الحصة', exact: true }).click();
  await administrator.getByRole('button', { name: 'دخول للمشاهدة', exact: true }).click();
  await expect(
    administrator.getByText('وضع المشاهدة · بدون كاميرا أو ميكروفون أو تفاعل')
  ).toBeVisible();
  await expect(teacher.locator('.rt-count')).toContainText('2');
  await expect(student.locator('.rt-count')).toContainText('2');
  await expect(
    administrator.getByRole('button', { name: 'مايكات الطلاب', exact: true })
  ).toHaveCount(0);
  await expect
    .poll(async () => (await remoteMedia(administrator)).videos, { timeout: 20000 })
    .toBeGreaterThanOrEqual(2);
  await adminContext.close();
  // Group observers cannot receive a room-wide LiveKit subscription grant.
  // Provider-isolated observation is a separate classroom follow-up.
  const groupObserve = await request.post('http://127.0.0.1:4000/api/sessions/observe', {
    headers: { Authorization: `Bearer ${parentToken}` },
    data: { roomName: 'preview-arabic' },
  });
  expect(groupObserve.status()).toBe(403);
  await expect(teacher.locator('.rt-count')).toContainText('2');

  const videoFrames = (page: Page) =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLVideoElement>('.video-strip video')].map(
        (v) => v.getVideoPlaybackQuality().totalVideoFrames
      )
    );
  const expectMovingVideo = async (page: Page) => {
    const before = await videoFrames(page);
    await expect
      .poll(
        async () => {
          const after = await videoFrames(page);
          return after.length >= 2 && before.every((count, i) => after[i] > count + 3);
        },
        { timeout: 15000 }
      )
      .toBeTruthy();
  };
  await expectMovingVideo(teacher);
  await expectMovingVideo(student);
  await expect(teacher.getByRole('button', { name: 'مغادرة', exact: true })).toHaveCount(0);
  const template = await api('post', '/api/writing/library', teacherToken, {
    word: 'مطر',
    mode: 'SIMPLE',
    fontSize: 120,
    guides: [],
  });
  await api('post', `/api/writing/sessions/${scheduled.data.id}`, teacherToken, {
    templateId: template.data.id,
    title: 'كتابة أثناء المكالمة',
    useAs: 'ACTIVITY',
  });
  for (const width of [390, 1024]) {
    await teacher.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
    await teacher.getByRole('button', { name: 'توسيع السبورة' }).click();
    if (width === 390) await expect(teacher.locator('.stitch-focused-palette')).toBeVisible();
    await teacher.screenshot({ path: `test-results/p10-07-${width}-implementation.png`, fullPage: false });
    await teacher.getByRole('button', { name: 'عرض الحصة' }).click();
    await teacher.getByRole('button', { name: 'الخط العربي', exact: true }).click();
    await expect(teacher.getByRole('region', { name: 'فصل الخط العربي' })).toBeVisible();
    if (width === 390) {
      await switchLanguage(teacher, 'teacher', 'en');
      await expect(teacher.getByRole('region', { name: 'Arabic handwriting classroom' })).toBeVisible();
      await switchLanguage(teacher, 'teacher', 'ar');
    }
    await teacher.screenshot({ path: `test-results/p10-08-${width}-implementation.png`, fullPage: false });
    await teacher.getByRole('button', { name: 'العودة للفصل' }).click();
    await teacher.getByRole('button', { name: 'المواد التعليمية', exact: true }).click();
    await expect(teacher.getByRole('region', { name: 'المواد التعليمية داخل الفصل' })).toBeVisible();
    if (width === 390) {
      await switchLanguage(teacher, 'teacher', 'en');
      await expect(teacher.getByRole('region', { name: 'Classroom materials' })).toBeVisible();
      await switchLanguage(teacher, 'teacher', 'ar');
    }
    await teacher.screenshot({ path: `test-results/p10-09-${width}-implementation.png`, fullPage: false });
    await teacher.getByRole('button', { name: 'العودة للسبورة' }).click();
    await teacher.getByRole('button', { name: 'إطلاق لعبة', exact: true }).click();
    await expect(teacher.getByRole('region', { name: 'مشغل الألعاب التعليمية داخل الفصل' })).toBeVisible();
    if (width === 390) {
      await switchLanguage(teacher, 'teacher', 'en');
      await expect(teacher.getByRole('region', { name: 'Classroom game launcher' })).toBeVisible();
      await switchLanguage(teacher, 'teacher', 'ar');
    }
    await expect(teacher.getByText('صيد الحروف المضيئة')).toBeVisible();
    await teacher.screenshot({ path: `test-results/p10-11-${width}-implementation.png`, fullPage: false });
    await teacher.getByRole('button', { name: 'العودة للفصل' }).click();
  }
  await teacher.getByRole('button', { name: 'إطلاق لعبة', exact: true }).click();
  await teacher.getByRole('article').filter({ hasText: visualGame.title }).getByRole('button', { name: 'إطلاق اللعبة للطلاب' }).click();
  await expect(student.getByRole('button', { name: 'ابدأ اللعبة' })).toBeVisible({ timeout: 10000 });
  // A student joins first. Both clients then fetch authoritative run state.
  async function openClassGame(client: typeof student) {
    const [run] = await Promise.all([
      client.waitForResponse(r => r.request().method() === 'GET' &&
        /\/sessions\/games\/run\/[^/]+$/.test(new URL(r.url()).pathname)),
      client.getByRole('button', { name: client === student ? 'ابدأ اللعبة' : 'متابعة اللعبة' }).click(),
    ]);
    expect(run.ok()).toBeTruthy();
    await run.finished();
  }
  await openClassGame(student);
  await expect(student.getByRole('region', { name: 'نشاط اللعبة الفردي للطالب' }).getByRole('heading', { name: 'اختر الحرف الناقص: _ـمَل' })).toBeVisible();
  await switchLanguage(student, 'student', 'en');
  await expect(student.getByRole('region', { name: 'Individual student game' })
    .getByRole('heading', { name: 'اختر الحرف الناقص: _ـمَل' })).toBeVisible();
  await switchLanguage(student, 'student', 'ar');
  for (const width of [390, 1024]) {
    await student.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
    await student.screenshot({ path: `test-results/p10-12-${width}-implementation.png`, fullPage: false });
  }
  await student.setViewportSize({ width: 390, height: 844 });
  await student.getByRole('region', { name: 'نشاط اللعبة الفردي للطالب' }).getByRole('button', { name: 'جَـ' }).click();
  await openClassGame(teacher);
  await expect(teacher.getByRole('region', { name: 'متابعة اللعبة الفردية' })).toBeVisible();
  for (const width of [390, 1024]) {
    await teacher.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
    await teacher.screenshot({ path: `test-results/p10-12b-${width}-implementation.png`, fullPage: false });
    await teacher.getByRole('region', { name: 'متابعة اللعبة الفردية' }).getByRole('button', { name: 'مراقبة نشاط الطلاب المباشر' }).click();
    await expect(teacher.getByRole('region', { name: 'مراقبة نشاط الطلاب المباشر' })).toBeVisible();
    if (width === 390) {
      await switchLanguage(teacher, 'teacher', 'en');
      await expect(teacher.getByRole('region', { name: 'Monitor live student activity' })).toBeVisible();
      await switchLanguage(teacher, 'teacher', 'ar');
    }
    await teacher.screenshot({ path: `test-results/p10-14-${width}-implementation.png`, fullPage: false });
    await teacher.getByRole('button', { name: 'العودة للعبة' }).click();
  }
  await teacher.getByRole('region', { name: 'متابعة اللعبة الفردية' }).getByRole('button', { name: 'العودة للفصل' }).click();
  await student.getByRole('button', { name: 'العودة للفصل' }).click();
  await teacher.getByRole('button', { name: 'إطلاق لعبة', exact: true }).click();
  await teacher.getByRole('button', { name: 'النشاط الجماعي المتزامن' }).click();
  await teacher.getByRole('article').filter({ hasText: visualGame.title }).getByRole('button', { name: 'إطلاق اللعبة للطلاب' }).click();
  await expect(student.getByRole('button', { name: 'ابدأ اللعبة' })).toBeVisible({ timeout: 10000 });
  await openClassGame(student);
  await expect(student.getByRole('region', { name: 'اللعبة الجماعية المتزامنة للطالب' })).toBeVisible();
  await student.getByRole('region', { name: 'اللعبة الجماعية المتزامنة للطالب' }).getByRole('button', { name: 'جَـ' }).click();
  await openClassGame(teacher);
  await expect(teacher.getByRole('region', { name: 'اللعبة الجماعية المتزامنة للمعلم' })).toBeVisible();
  for (const width of [390, 1024]) {
    await teacher.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
    await teacher.screenshot({ path: `test-results/p10-13-${width}-implementation.png`, fullPage: false });
  }
  await teacher.getByRole('button', { name: 'كشف الإجابة الصحيحة' }).click();
  await expect(student.getByText('كشفت المعلمة الإجابة الصحيحة')).toBeVisible({ timeout: 10000 });
  for (const width of [390, 1024]) {
    await student.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
    await student.screenshot({ path: `test-results/p10-13b-${width}-implementation.png`, fullPage: false });
  }
  await student.setViewportSize({ width: 390, height: 844 });
  await teacher.getByRole('region', { name: 'اللعبة الجماعية المتزامنة للمعلم' }).getByRole('button', { name: 'العودة للفصل' }).click();
  await student.getByRole('region', { name: 'اللعبة الجماعية المتزامنة للطالب' }).getByRole('button', { name: 'العودة للفصل' }).click();
  await teacher.getByRole('button', { name: 'مشاركة الشاشة', exact: true }).click();
  await expect(teacher.locator('.stitch-screen-notice').getByRole('button', { name: 'إيقاف المشاركة' })).toBeVisible({ timeout: 10000 });
  for (const width of [390, 1024]) {
    await teacher.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
    await teacher.screenshot({ path: `test-results/p10-10-${width}-implementation.png`, fullPage: false });
  }
  await teacher.locator('.stitch-screen-notice').getByRole('button', { name: 'إيقاف المشاركة' }).click();
  await teacher.setViewportSize({ width: 1280, height: 900 });
  await student.getByRole('button', { name: 'نتدرّب على الكتابة', exact: true }).click();
  const writing = student.frameLocator('iframe[title="تمارين كتابة الحصة"]');
  try {
    await writing.getByRole('link', { name: 'ابدأ الكتابة', exact: true }).click();
  } catch (error) {
    console.error('Writing activity list:', await writing.locator('body').innerText().catch(() => 'Frame unavailable'));
    throw error;
  }
  const board = writing.locator('canvas[aria-label="لوحة تتبع الحرف"]');
  try {
    await expect(
      writing.getByRole('heading', { name: 'كتابة أثناء المكالمة', exact: true })
    ).toBeVisible({ timeout: 15000 });
    await expect(board).toBeVisible({ timeout: 15000 });
    await board.scrollIntoViewIfNeeded();
  } catch (error) {
    console.error('Writing frame:', await writing.locator('body').innerText());
    throw error;
  }
  // The inner frame can scroll independently while the classroom panel settles.
  // Resolve both endpoints on the actual canvas and wait for pointer hit testing.
  const { width, height } = await board.evaluate(el => el.getBoundingClientRect().toJSON());
  await board.dragTo(board, {
    sourcePosition: { x: width * 0.7, y: height * 0.5 },
    targetPosition: { x: width * 0.3, y: height * 0.55 },
    steps: 12,
  });
  const submitWriting = writing.getByRole('button', { name: 'إرسال كتابتي', exact: true });
  await expect(submitWriting).toBeEnabled();
  await submitWriting.click();
  await expect(writing.getByRole('button', { name: 'تم تسليم كتابتي', exact: true })).toBeVisible();
  await expect.poll(async () => (await remoteMedia(teacher)).audio).toBeGreaterThan(0);
  await student.getByRole('button', { name: 'إغلاق والعودة للمكالمة', exact: true }).click();
  await teacher.getByRole('button', { name: 'الخط العربي', exact: true }).click();
  await expect(teacher.getByRole('region', { name: 'فصل الخط العربي' }).getByRole('button', { name: /Preview Student/ })).toBeVisible();
  for (const width of [390, 1024]) {
    await teacher.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
    await teacher.screenshot({ path: `test-results/p10-08-${width}-implementation.png`, fullPage: false });
  }
  await teacher.getByRole('textbox', { name: 'تعليق المعلم' }).fill('عمل جيد في كتابة الحرف.');
  await teacher.getByRole('button', { name: 'نشر التقييم والتعليق' }).click();
  await expect(teacher.getByRole('region', { name: 'فصل الخط العربي' }).getByRole('button', { name: /Preview Student.*متقن/ })).toBeVisible();
  await teacher.getByRole('button', { name: 'العودة للفصل' }).click();
  await teacher.setViewportSize({ width: 1280, height: 900 });
  await expectMovingVideo(teacher);
  await expectMovingVideo(student);
  const ink = (page: Page) =>
    page.locator('canvas.lower-canvas').evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data;
      let count = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (pixels[i] < 100 && pixels[i + 1] < 120 && pixels[i + 2] > 50 && pixels[i + 3] > 100)
          count++;
      return count;
    });
  const placeShape = async (page: Page, title: string, offset: number) => {
    const tool = page.getByTitle(title, { exact: true });
    if (!(await tool.isVisible())) await page.getByLabel('أدوات إضافية', { exact: true }).click();
    await tool.click();
    const canvas = page.locator('canvas.upper-canvas');
    const box = (await canvas.boundingBox())!;
    await page.mouse.click(box.x + box.width * offset, box.y + box.height * 0.5);
  };
  expect(await ink(student)).toBe(0);
  await placeShape(teacher, 'مستطيل', 0.5);
  await expect.poll(() => ink(student)).toBeGreaterThan(20);
  await teacher.getByRole('button', { name: 'تراجع', exact: true }).click();
  await expect.poll(() => ink(student)).toBe(0);
  await teacher.locator('.board-tool-menu summary[aria-label="خيارات السبورة"]').click();
  await teacher.getByRole('button', { name: 'إعادة', exact: true }).click();
  await expect.poll(() => ink(student)).toBeGreaterThan(20);
  await expect(teacher.locator('.board-tool-menu').filter({ has: teacher.locator('summary[aria-label="خيارات السبورة"]') })).not.toHaveAttribute('open');
  const me = await request.get('http://127.0.0.1:4000/api/auth/me', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const studentId = (await me.json()).data.id;
  await api('post', '/api/sessions/drawing-permission', teacherToken, {
    roomName: 'preview-arabic',
    studentId,
    canDraw: true,
  });
  // Re-entry restores the saved drawing grant.
  await student.reload();
  await enter(student);
  await student.getByRole('button', { name: 'تشغيل الكاميرا', exact: true }).click();
  await expect(student.getByRole('button', { name: 'تشغيل الصوت', exact: true })).toBeEnabled();
  await student.getByRole('button', { name: 'تشغيل الصوت', exact: true }).click();
  await expect(student.getByText('مشاهدة فقط')).toHaveCount(0);
  const before = await ink(teacher);
  await Promise.all([placeShape(teacher, 'دائرة', 0.25), placeShape(student, 'مستطيل', 0.75)]);
  await expect.poll(() => ink(teacher)).toBeGreaterThan(before + 100);
  await api('patch', '/api/sessions/state/preview-arabic', teacherToken, {
    sharedDoc: {
      url: 'http://127.0.0.1:3000/midad-mark.png',
      name: 'درس متزامن',
      docType: 'image',
    },
    pdfPage: 1,
  });
  await expect(teacher.getByText('درس متزامن', { exact: true })).toBeVisible();
  await student.reload();
  await student.getByRole('button', { name: 'انضم إلى الفصل الآن', exact: true }).click();
  await expect(student.getByText('درس متزامن', { exact: true })).toBeVisible();
  await student.getByRole('button', { name: 'تشغيل الكاميرا', exact: true }).click();
  await expect(student.getByRole('button', { name: 'تشغيل الصوت', exact: true })).toBeEnabled();
  await student.getByRole('button', { name: 'تشغيل الصوت', exact: true }).click();
  await expect(student.getByText('درس متزامن', { exact: true })).toBeVisible();
  await expect(
    student.locator('img[alt="درس متزامن"]')
  ).toBeVisible();
  for (const size of [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 820, height: 1180 },
    { width: 1024, height: 768 },
    { width: 1180, height: 820 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
  ]) {
    await teacher.setViewportSize(size);
    await teacher.getByRole('button', { name: 'السبورة التفاعلية', exact: true }).click();
    await expect(teacher.locator('.board-paper')).toBeVisible();
    const box = (await teacher.locator('.board-paper').boundingBox())!;
    expect(box.width).toBeGreaterThan(250);
    expect(box.height).toBeGreaterThan(180);
    const horizontalOverflow = await teacher.evaluate(() => ({
      viewport: innerWidth,
      page: document.documentElement.scrollWidth,
      outside: [...document.querySelectorAll<HTMLElement>('body *')]
        .filter((element) => element.getBoundingClientRect().right > innerWidth + 1)
        .slice(0, 8)
        .map((element) => {
          const parent = element.parentElement;
          const grandparent = parent?.parentElement;
          return [element, parent, grandparent]
            .filter((node): node is HTMLElement => node instanceof HTMLElement)
            .map((node) => `${node.tagName.toLowerCase()}.${String(node.className).slice(0, 50)}`)
            .join(' < ');
        }),
    }));
    expect.soft(horizontalOverflow.page, `horizontal overflow at ${size.width}px: ${horizontalOverflow.outside.join(', ')}`).toBeLessThanOrEqual(horizontalOverflow.viewport);
    await expect(teacher.getByRole('button', { name: 'كتم الصوت', exact: true })).toBeVisible();
    await teacher.getByRole('button', { name: 'توسيع السبورة' }).click();
    const expanded = (await teacher.locator('.board-paper').boundingBox())!;
    expect(expanded.height).toBeGreaterThan(180);
    if (size.width > 700) expect(expanded.height).toBeGreaterThan(box.height);
    expect.soft(await teacher.evaluate(() => document.documentElement.scrollWidth), `focused horizontal overflow at ${size.width}px`).toBeLessThanOrEqual(size.width);
    const pip = teacher.locator('.focus-call-pip');
    await expect(pip).toBeVisible();
    await expect(pip.locator('.vtile')).not.toHaveCount(0);
    if (size.width > 700) {
      const start = (await pip.boundingBox())!;
      await pip.locator('.focus-call-drag').focus();
      await teacher.keyboard.press('ArrowRight');
      expect((await pip.boundingBox())!.x).toBeGreaterThan(start.x);
    }
    await teacher.getByRole('button', { name: 'إخفاء مكالمة الطلاب' }).click();
    await expect(pip).toBeHidden();
    await teacher.getByRole('button', { name: 'إظهار مكالمة الطلاب' }).click();
    await expect(pip).toBeVisible();
    await expect(teacher.getByRole('button', { name: 'كتم الصوت', exact: true })).toBeVisible();
    await teacher.getByRole('button', { name: 'عرض الحصة' }).click();
    await teacher.screenshot({ path: `test-results/classroom-${size.width}.png` });
    await teacher.getByRole('button', { name: 'المواد التعليمية', exact: true }).click();
    await expect(
      teacher.locator('img[alt="درس متزامن"]')
    ).toBeVisible();
    await teacher.getByRole('button', { name: 'العودة للسبورة' }).click();
  }
  await expectMovingVideo(teacher);
  await expectMovingVideo(student);
  await teacher.getByRole('button', { name: 'السبورة التفاعلية', exact: true }).click();
  await teacher.locator('.board-tool-menu summary[aria-label="أدوات إضافية"]').click();
  if (!(await teacher.getByRole('button', { name: 'دائرة', exact: true }).isVisible()))
    await teacher.getByLabel('أدوات إضافية', { exact: true }).click();
  await teacher.getByRole('button', { name: 'دائرة', exact: true }).click();
  await expect(teacher.locator('.board-tool-menu summary[aria-label="أدوات إضافية"]')).toHaveClass(/on/);
  await teacher.getByRole('button', { name: 'قلم', exact: true }).click();
  expect(await ink(teacher)).toBeGreaterThan(before + 100);
  await teacher.getByRole('button', { name: 'إيقاف المشاركة', exact: true }).click();
  await teacher.locator('.bb-chip').filter({ hasText: 'مواد الحصة' }).click();
  await expect(teacher.getByRole('button', { name: 'رفع ملف', exact: true })).toHaveCount(0);
  await teacher.locator('.share-list').getByRole('button', { name: 'درس متزامن' }).click();
  await expect(teacher.locator('img[alt="درس متزامن"]')).toBeVisible();
  await expect(student.locator('img[alt="درس متزامن"]')).toBeVisible();
  await teacher.setViewportSize({ width: 1024, height: 1024 });
  await teacher.getByRole('button', { name: 'عرض جماعي' }).click();
  await teacher.screenshot({ path: 'test-results/p10-05-1024-implementation.png', fullPage: true });
  await teacher.getByRole('button', { name: 'عرض النشاط' }).click();
  await student.setViewportSize({ width: 1024, height: 1024 });
  await student.screenshot({ path: 'test-results/p10-04-1024-implementation.png', fullPage: true });
  await student.setViewportSize({ width: 390, height: 844 });
  await expect(teacher.getByRole('button', { name: 'إيقاف المشاركة', exact: true })).toBeVisible();
  await teacher.getByRole('button', { name: 'إيقاف المشاركة', exact: true }).click();
  await expect(student.getByRole('button', { name: 'المواد التعليمية', exact: true })).toBeDisabled();
  await expect(teacher.getByRole('button', { name: 'إيقاف المشاركة', exact: true })).toHaveCount(0);
  await expectMovingVideo(teacher);
  await expectMovingVideo(student);
  await teacher.locator('.call-more summary').click();
  await teacher.getByRole('button', { name: 'المشاركون والصلاحيات' }).click();
  await expect(teacher.getByRole('heading', { name: /المشاركون وصلاحيات الفصل/ })).toBeVisible();
  for (const width of [390, 1024]) { await teacher.setViewportSize({ width, height: width === 390 ? 844 : 1024 }); await teacher.screenshot({ path: `test-results/p10-15-${width}-implementation.png`, fullPage: false }); }
  await teacher.getByRole('button', { name: 'العودة للفصل' }).click();
  await teacher.getByRole('button', { name: 'إنهاء الحصة للجميع', exact: true }).click();
  await expect(teacher.getByRole('dialog', { name: 'إنهاء الحصة للجميع؟' })).toBeVisible();
  for (const width of [390, 1024]) { await teacher.setViewportSize({ width, height: width === 390 ? 844 : 1024 }); await teacher.screenshot({ path: `test-results/p10-18-${width}-implementation.png`, fullPage: false }); }
  await teacher.getByRole('dialog').getByRole('button', { name: 'إنهاء الحصة للجميع' }).click();
  await expect(teacher.getByRole('heading', { name: 'ملخص المعلم بعد الحصة' })).toBeVisible();
  await switchLanguage(teacher, 'teacher', 'en');
  await expect(teacher.getByRole('heading', { name: 'Teacher lesson summary' })).toBeVisible();
  await switchLanguage(teacher, 'teacher', 'ar');
  await expect(student.getByRole('heading', { name: /أتممت حصة/ })).toBeVisible();
  for (const width of [390, 1024]) {
    await teacher.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
    await student.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
    await teacher.screenshot({ path: `test-results/p10-20-${width}-implementation.png`, fullPage: false });
    await student.screenshot({ path: `test-results/p10-19-${width}-implementation.png`, fullPage: false });
  }
  await expect(student.locator('video')).toHaveCount(0);
  const after = await request.get(
    `http://127.0.0.1:4000/api/admin/sessions/${scheduled.data.id}/details`,
    { headers: { Authorization: `Bearer ${adminToken}` } }
  );
  const completed = (await after.json()).data;
  expect(completed.teacher.hasJoined).toBe(true);
  expect(completed.teacher.present).toBe(false);
  expect(completed.students[0].entryCount).toBeGreaterThan(1);
  expect(completed.endedAt).toBeTruthy();

  await student.getByRole('link', { name: 'العودة إلى لوحة الطالب', exact: true }).click();
  await expect(student).toHaveURL(/\/student/);
  // An actual individual session must render its own layout and reject a
  // different student's entry. This fixture is local to the isolated test DB.
  const { prisma } = await import('../../apps/api/src/lib/prisma');
  const course = await prisma.course.findUniqueOrThrow({ where: { id: 'preview-arabic' } });
  const learner = await prisma.studentProfile.findFirstOrThrow({ where: { user: { email: 'student@preview.midad.test' } } });
  const individual = await prisma.classSession.create({ data: {
    courseId: course.id, teacherId: course.teacherId, individualStudentId: learner.id,
    title: 'Individual reading lesson', scheduledAt: new Date(Date.now() + 60_000), durationMinutes: 45,
  } });
  await api('patch', `/api/sessions/${individual.id}/start`, teacherToken, {});
  await teacher.goto('/classroom/preview-arabic');
  await student.goto('/classroom/preview-arabic');
  await teacher.getByRole('button', { name: 'انضم إلى الفصل الآن' }).click();
  await student.getByRole('button', { name: 'انضم إلى الفصل الآن' }).click();
  await expect(teacher.locator('.stitch-individual')).toBeVisible();
  await expect(student.locator('.stitch-individual')).toBeVisible();
  const unusedTokenResponse = await request.post('http://127.0.0.1:4000/api/sessions/join', {
    headers: { Authorization: `Bearer ${studentToken}` }, data: { roomName: course.id },
  });
  expect(unusedTokenResponse.ok(), await unusedTokenResponse.text()).toBeTruthy();
  const unusedToken = (await unusedTokenResponse.json()).data.token as string;
  // The LiveKit participant list can lag the student's connected UI briefly.
  // Keep the parent authorization check intact and wait for provider presence.
  await expect.poll(async () => {
    const response = await request.post('http://127.0.0.1:4000/api/sessions/observe', {
      headers: { Authorization: `Bearer ${parentToken}` }, data: { roomName: course.id },
    });
    return response.status();
  }, { timeout: 10_000 }).toBe(200);
  const parentContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await session(parentContext, parentToken);
  const parent = await parentContext.newPage();
  await parent.goto('/classroom/preview-arabic');
  await parent.getByRole('button', { name: 'دخول للمشاهدة' }).click();
  await expect(parent.locator('.classroom-observer')).toBeVisible();
  await switchLanguage(parent, 'parent', 'en');
  await expect(parent.getByRole('heading', { name: 'Parent observation (read-only)' })).toBeVisible();
  await expect(parent.getByRole('button', { name: 'Leave observation' })).toBeVisible();
  await switchLanguage(parent, 'parent', 'ar');
  expect(await parent.evaluate(() => !!document.querySelector('input[type="file"]'))).toBe(false);
  for (const width of [390, 1024]) { await parent.setViewportSize({ width, height: width === 390 ? 844 : 1024 }); await parent.screenshot({ path: `test-results/p10-16-${width}-implementation.png`, fullPage: false }); }
  // E3 re-entry must depend on the current term, even while this room is live.
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const setEnd = (subscriptionEndsAt: Date | null) =>
    prisma.course.update({ where: { id: course.id }, data: { subscriptionEndsAt } });
  const credential = (path: string, token: string) =>
    request.post('http://127.0.0.1:4000/api/' + path, {
      headers: { Authorization: `Bearer ${token}` },
      data: { roomName: path === 'auth/whiteboard-ticket' ? 'whiteboard-' + course.id : course.id },
    });
  const cutoff = new Date(Date.now() + 25000);
  try {
    await setEnd(cutoff);
    for (const [path, token] of [['sessions/join',studentToken],['sessions/observe',parentToken]]) {
      const result = await credential(path, token);
      expect(result.status()).toBe(200);
      const jwt = (await result.json()).data.token;
      const claims = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString());
      expect(claims.exp * 1000).toBeLessThanOrEqual(cutoff.getTime());
    }
    await setEnd(new Date());
    expect((await credential('sessions/join', studentToken)).status()).toBe(403);
    expect((await credential('sessions/observe', parentToken)).status()).toBe(403);
    expect((await credential('auth/whiteboard-ticket', studentToken)).status()).toBe(403);
  } finally {
    await setEnd(course.subscriptionEndsAt);
  }
  await parentContext.close();
  await teacher.setViewportSize({ width: 390, height: 844 });
  await teacher.screenshot({ path: 'test-results/p10-06-390-implementation.png', fullPage: true });
  await teacher.setViewportSize({ width: 1024, height: 1024 });
  await teacher.screenshot({ path: 'test-results/p10-06-1024-implementation.png', fullPage: true });
  await teacher.getByRole('button', { name: 'إنهاء الحصة للجميع', exact: true }).click();
  const ending=teacher.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/sessions/end'));
  await teacher.getByRole('dialog').getByRole('button', { name: 'إنهاء الحصة للجميع' }).click();
  expect((await ending).ok()).toBeTruthy();
  await expect(student.getByRole('heading', { name: /أتممت حصة/ })).toBeVisible();
  await student.addScriptTag({ path: resolve('node_modules/livekit-client/dist/livekit-client.umd.js') });
  const staleConnection = await student.evaluate(async (token) => {
    const Room = (window as any).LivekitClient.Room;
    const room = new Room({ adaptiveStream: false });
    try {
      await room.connect('ws://127.0.0.1:7880', token, { autoSubscribe: false });
      return { connected: true };
    } catch (error) {
      return { connected: false, error: String(error) };
    } finally {
      await room.disconnect();
    }
  }, unusedToken);
  expect(staleConnection.connected, JSON.stringify(staleConnection)).toBe(false);
  const roomService = new RoomServiceClient('http://127.0.0.1:7880', 'preview-key', 'preview-secret-at-least-32-characters');
  expect(await roomService.listRooms([`class-${individual.id}`])).toHaveLength(0);
  const reentry = await request.post('http://127.0.0.1:4000/api/sessions/join', {
    headers: { Authorization: `Bearer ${studentToken}` }, data: { roomName: course.id },
  });
  expect(reentry.status()).toBe(409);
  await student.goto('/classroom/preview-arabic');
  await student.getByRole('button', { name: 'انضم إلى الفصل الآن' }).click();
  await expect(student.getByText(/ننتظر المعلم|لا توجد حصة|الحصة غير مباشرة/).first()).toBeVisible();
  for (const width of [390, 1024]) { await student.setViewportSize({ width, height: width === 390 ? 844 : 1024 }); await student.screenshot({ path: `test-results/p10-17-${width}-implementation.png`, fullPage: false }); }
  expect(errors).toEqual([]);
  await teacherContext.close();
  await studentContext.close();
});
