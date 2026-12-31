import { previewLogin } from './fixtures/preview-auth';
import { test, expect } from '@playwright/test';

test('academy keeps usable sections when one dashboard request fails and recovers on refresh', async ({
  page,
}) => {
  await page.goto('/login');
  await page.locator('#email').fill('parent@preview.midad.test');
  await page.locator('#password').fill('MidadPreview2026!');
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await expect(page).toHaveURL(/\/parent$/);
  let failed = false;
  await page.route('**/api/academy/policy', (route) => {
    if (!failed) {
      failed = true;
      return route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: '{"error":"Unavailable"}',
      });
    }
    return route.continue();
  });
  await page.goto('/academy');
  await expect(page.getByRole('heading', { name: 'سجّل طفلك في رحلته القادمة' })).toBeVisible();
  await expect(page.getByText(/تعذر تحديث بعض البيانات/)).toBeVisible();
  await page.getByRole('button', { name: 'حسنًا', exact: true }).click();
  await page.getByRole('button', { name: 'تحديث البيانات' }).click();
  await expect(page.getByText(/تعذر تحديث بعض البيانات/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'سجّل طفلك في رحلته القادمة' })).toBeVisible();
});

test('family chooses a course before login, adds a child and requests in one form, receives approval, and opens the unified class', async ({
  page,
  request,
  browser,
}) => {
  let releaseCatalog!: () => void;
  const catalogReady = new Promise<void>((resolve) => {
    releaseCatalog = resolve;
  });
  await page.route('**/api/courses/catalog', async (route) => {
    await catalogReady;
    await route.continue();
  });
  const password = 'MidadPreview2026!';
  const parentEmail = `family-${Date.now()}@midad.test`;
  const registration = await request.post('http://127.0.0.1:4000/api/auth/register', {
    data: {
      name: 'أسرة رحلة التسجيل',
      email: parentEmail,
      password,
      role: 'PARENT',
      whatsappPhone: '+905001234567',
    },
  });
  expect(registration.ok()).toBeTruthy();
  const adminToken = (await previewLogin(request, 'admin@preview.midad.test')).token;
  const headers = { Authorization: `Bearer ${adminToken}` };
  const teacherRes = await request.post('http://127.0.0.1:4000/api/admin/teachers', {
    headers,
    data: {
      name: 'معلم رحلة التسجيل',
      email: `flow-${Date.now()}@midad.test`,
      password: 'TeacherTesting2026!',
    },
  });
  expect(teacherRes.ok()).toBeTruthy();
  const overview = (
    await (await request.get('http://127.0.0.1:4000/api/admin/overview', { headers })).json()
  ).data;
  const teacherUser = (await teacherRes.json()).data;
  const teacher = overview.teachers.find(
    (t: { user: { id: string } }) => t.user.id === teacherUser.id
  );
  const courseTitle = `رحلة الأسرة ${Date.now()}`;
  const courseRes = await request.post('http://127.0.0.1:4000/api/admin/courses', {
    headers,
    data: {
      title: courseTitle,
      description: 'دورة شهرية لتجربة رحلة التسجيل الجديدة',
      teacherId: teacher.id,
      ageGroup: '8–10',
      month: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit' }).format(new Date()),
      timeZone: 'Europe/Istanbul',
      price: 25,
      maxStudents: 2,
    },
  });
  expect(courseRes.ok()).toBeTruthy();
  const course = (await courseRes.json()).data;
  await page.goto(`/academy?course=${course.id}`);
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('البريد الإلكتروني أو اسم المستخدم', { exact: true }).fill(parentEmail);
  await page.locator('#password').fill(password);
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/academy\\?course=${course.id}`));
  // A slow initial catalog must not switch the parent out of the enrollment form.
  releaseCatalog();
  await page.getByRole('combobox', { name: 'الطفل', exact: true }).selectOption('new');
  await page.getByLabel('اسم الطفل', { exact: true }).fill('نور رحلة التسجيل');
  await page.getByLabel('عمر الطفل', { exact: true }).fill('9');
  await page.getByRole('combobox', { name: 'الدورة', exact: true }).selectOption(course.id);
  await page
    .getByLabel('ما الذي يعرفه طفلك بالعربية؟')
    .fill('يعرف الحروف ويحتاج مساعدة في القراءة');
  await page.getByRole('checkbox', { name: 'نحتاج مساعدة في تحديد المستوى قبل البداية' }).check();
  await page.getByRole('button', { name: 'إرسال طلب التسجيل', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toContainText('وصل طلب التسجيل');
  await page.getByRole('button', { name: 'حسنًا', exact: true }).click();
  await expect(page.getByText('قيد مراجعة الإدارة', { exact: true })).toBeVisible();
  await page.goto('/parent');
  await expect(page.getByRole('heading', { name: 'نور رحلة التسجيل' })).toBeVisible();
  await page.goto('/parent/workspace');
  await expect(
    page.getByText('وصل طلب التسجيل للإدارة. انتظر تأكيد المقعد قبل الدفع.')
  ).toBeVisible();
  await page.getByRole('link', { name: 'تفاصيل الطلب', exact: true }).click();
  await expect(page.getByRole('button', { name: 'تسجيلاتي والدفع', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
  const adminContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await adminContext.addInitScript((token) => localStorage.setItem('token', token), adminToken);
  const admin = await adminContext.newPage();
  await admin.goto('/academy');
  await admin.getByRole('button', { name: 'طلبات التسجيل والدفع', exact: true }).click();
  const card = admin.locator('article').filter({
    has: admin.getByRole('heading', { name: `نور رحلة التسجيل · ${courseTitle}`, exact: true }),
  });
  await expect(card.getByLabel('قرار الإدارة')).toHaveValue('');
  await card.getByLabel('قرار الإدارة').selectOption('APPROVE');
  await expect(card.getByLabel('حالة الدفع')).toHaveValue('');
  await card.getByLabel('حالة الدفع').selectOption('PAID');
  await card.getByLabel('مرجع الدفع أو سبب الإعفاء').fill('وصل نقدي تجريبي 991');
  await card.getByLabel('رد يظهر للأسرة').fill('تم التسجيل؛ راجع الحصة القادمة');
  await card.getByRole('button', { name: 'حفظ القرار' }).click();
  await expect(admin.getByRole('alertdialog')).toContainText('تأكد مقعد الطفل');
  await admin.getByRole('button', { name: 'حسنًا', exact: true }).click();
  await page.getByRole('button', { name: 'تحديث البيانات' }).click();
  await expect(page.getByText('التسجيل مؤكد', { exact: true })).toBeVisible();
  await expect(page.getByText(/وصل نقدي تجريبي 991/)).toBeVisible();
  const scheduledAt = new Date(Date.now() + 7200000).toISOString();
  const sessionRes = await request.post(
    `http://127.0.0.1:4000/api/admin/courses/${course.id}/sessions`,
    { headers, data: { title: 'أول حصة للأسرة', scheduledAt, durationMinutes: 45 } }
  );
  expect(sessionRes.ok()).toBeTruthy();
  const session = (await sessionRes.json()).data;
  await page.goto(`/sessions/${session.id}`);
  await expect(page.getByRole('heading', { name: 'أول حصة للأسرة' })).toBeVisible();
  await expect(page.getByText(/زر الدخول يتاح عندما يبدأ المعلم/)).toBeVisible();
  await expect(page.getByText(/توقيت الأكاديمية:/)).toBeVisible();
  await page.goto('/academy');
  await expect(
    page.getByRole('heading', { name: 'دوراتك ومتابعة الشهر', exact: true })
  ).toBeVisible();
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
    ).toBeTruthy();
  }
  await page.screenshot({ path: '/tmp/midad-workflow-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '/tmp/midad-workflow-mobile.png', fullPage: true });
  await adminContext.close();
});
