import { completeStaffMfa } from './fixtures/preview-auth';
import { test, expect } from '@playwright/test';

test('security policy restricts remote scripts and external framing while keeping own writing iframe available', async ({ page }) => {
  const response = await page.goto('/login');
  const policy = response?.headers()['content-security-policy'] ?? '';
  expect(policy).toContain("script-src 'self' 'unsafe-eval' 'unsafe-inline' https://cdn.jsdelivr.net;");
  expect(policy).toContain("frame-ancestors 'self';");
  expect(policy).toContain("frame-src 'self' https://www.youtube.com;");
  expect(policy).toContain("object-src 'none';");
  expect(policy).toContain("base-uri 'self';");
  expect(policy).toContain("form-action 'self';");
});

test('password recovery removes its one-time token from the address and referrer', async ({ page }) => {
  const response = await page.goto(`/reset-password?token=${'a'.repeat(64)}`);
  expect(response?.headers()['referrer-policy']).toBe('no-referrer');
  expect(response?.headers()['cache-control']).toContain('no-store');
  await expect(page).toHaveURL(/\/reset-password$/);
  await expect(page.getByRole('button', { name: 'حفظ كلمة المرور الجديدة' })).toBeEnabled();
});

test('password recovery shows Arabic guidance without exposing server errors', async ({ page }) => {
  await page.route('**/api/auth/forgot-password', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ message: 'Internal response' }) })
  );
  await page.goto('/forgot-password');
  await page.getByLabel('البريد الإلكتروني').fill('family@example.test');
  await page.getByRole('button', { name: 'إرسال رابط الاستعادة' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('إذا كان البريد مسجلًا');
  await expect(page.locator('body')).not.toContainText('Internal response');

  await page.route('**/api/auth/reset-password', (route) =>
    route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ error: 'Internal token error' }) })
  );
  await page.goto(`/reset-password?token=${'a'.repeat(64)}`);
  await page.getByLabel('كلمة المرور الجديدة').fill('NewPassword2026!');
  await page.getByLabel('تأكيد كلمة المرور').fill('NewPassword2026!');
  await page.getByRole('button', { name: 'حفظ كلمة المرور الجديدة' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('رابط الاستعادة غير صالح');
  await expect(page.locator('body')).not.toContainText('Internal token error');
});

test('login keeps the session secret in an HttpOnly cookie and blocks cross-site writes', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#email').fill('parent@preview.midad.test');
  await page.locator('#password').fill('MidadPreview2026!');
  const loginResponse = page.waitForResponse((res) => res.url().endsWith('/api/auth/login'));
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  const response = await loginResponse;
  expect((await response.json()).data.token).toBeUndefined();
  await expect(page).toHaveURL(/\/parent$/);
  expect(await page.evaluate(() => localStorage.getItem('token'))).toBe('cookie');
  expect(await page.evaluate(() => document.cookie)).not.toContain('midad_session');
  const cookies = await page.context().cookies();
  const session = cookies.find((cookie) => cookie.name === 'midad_session');
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe('Lax');
  const denied = await page.request.post('http://127.0.0.1:3000/api/auth/whiteboard-ticket', {
    headers: { Origin: 'https://attacker.example' }, data: { roomName: 'whiteboard-preview-arabic' },
  });
  expect(denied.status()).toBe(403);
});

test('public home explains the lesson and exposes working entry links across widths', async ({ page }) => {
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'فتح القائمة' });
  const register = page.locator('main section').first().getByRole('link', { name: 'ابدأ رحلة طفلك' });
  await expect(page.getByRole('heading', { name: 'تعلّم العربية بمتعة اللعب' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'حصص مباشرة فردية وجماعية' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'اطمئن على تقدّم طفلك بوضوح' })).toBeVisible();
  for (const width of [280, 320, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(register).toBeVisible();
    if (width < 1024) await menu.click();
    const nav = page.locator('header nav:visible');
    await expect(nav.getByRole('link', { name: 'الدورات' })).toBeVisible();
    await expect(nav.getByRole('link')).toHaveCount(5);
    for (const href of await nav.getByRole('link').evaluateAll(links => links.map(link => (link as HTMLAnchorElement).hash))) {
      await expect(page.locator(href), href + ' at ' + width).toBeVisible();
    }
    if (width < 1024) await page.getByRole('button', { name: 'إغلاق القائمة' }).click();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
    ).toBe(true);
    const links = await page
      .locator('.stitch-home a')
      .evaluateAll((nodes) => nodes.map((n) => (n as HTMLAnchorElement).getAttribute('href')));
    expect(links.every((href) => href && href !== '#')).toBe(true);
    await page.screenshot({ path: `test-results/compact-home-${width}.png`, fullPage: true });
  }
  await page.getByRole('button', { name: 'تبديل المظهر' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-midad-theme', 'dark');
  await expect(page.locator('#games a[href="/catalog"]')).toHaveCount(3);
  await page.screenshot({ path: 'test-results/glass-home-dark-1440.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/glass-home-dark-390.png', fullPage: true });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-midad-theme', 'dark');
  await menu.click();
  await page.getByRole('button', { name: 'تبديل المظهر' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-midad-theme', 'light');
  await page.locator('.stitch-mobile-nav').getByRole('link', { name: 'الدورات' }).click();
  await expect(page).toHaveURL(/#courses-mobile$/);
  await expect(page.locator('#monthly-courses')).toBeInViewport();
  await register.click();
  await expect(page).toHaveURL(/\/register$/);
  await page.goto('/contact');
  await expect(page.locator('h1')).toBeVisible();
  await page.goto('/help');
  await expect(page.locator('h1')).toBeVisible();
});

test('public home keeps a long full course compact and readable in both themes', async ({
  page,
}) => {
  await page.route('**/api/courses/catalog', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          {
            id: 'preview-full',
            title: 'دورة اختبار الكتابة 4ac44a9a-89c',
            description: 'دورة وهمية للتحقق من تقدم الكتابة لطفلين وعزل الأسر.',
            month: '2026-11',
            ageGroup: '6–9',
            price: 0,
            currency: 'USD',
            teacherName: 'معلم اختبار الكتابة',
            availableSeats: 0,
            timeZone: 'Europe/Istanbul',
            sessions: [],
          },
        ],
      }),
    })
  );
  await page.goto('/');
  await expect(page.getByText('مثال توضيحي لتقرير أسبوعي')).toBeVisible();
  await expect(page.getByText('حصة مباشرة', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'جزيرة صيد الحروف' })).toBeVisible();
  const card = page.locator('.catalog-card');
  await expect(card.getByText('الدورة مكتملة')).toBeVisible();
  await expect(card).not.toContainText('$0.00');
  await expect(card).not.toContainText('Europe/Istanbul');
  await expect(card.getByRole('link', { name: 'انضم لقائمة الانتظار' })).toHaveAttribute(
    'href',
    '/academy?course=preview-full'
  );
  for (const width of [280, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const visibleCard = page.locator(width < 768 ? '.stitch-mobile-shell .catalog-card' : '.stitch-desktop-shell .catalog-card');
    await expect(visibleCard).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
    ).toBe(true);
    expect((await visibleCard.boundingBox())?.height).toBeLessThan(width < 390 ? 560 : 400);
  }
  await page.getByRole('button', { name: 'تبديل المظهر' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-midad-theme', 'dark');
  await expect(page.locator('.stitch-brand')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(card.getByText('الدورة مكتملة')).toBeVisible();
});

test('public course shows paid sessions and inquiry in natural Arabic', async ({ page }) => {
  await page.route('**/api/courses/catalog', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [{
          id: 'paid-course', title: 'القراءة المتقدمة', description: 'قراءة نصوص عربية قصيرة مع المعلّم.',
          month: '2026-11', ageGroup: '8–10', price: 59.5, currency: 'USD',
          teacherName: 'سارة', availableSeats: 2, timeZone: 'Africa/Cairo',
          sessions: [{ scheduledAt: '2026-11-30T16:00:00Z', durationMinutes: 45 }],
        }],
      }),
    })
  );
  await page.goto('/');
  const card = page.locator('.catalog-card');
  await expect(card).toContainText('٥٩٫٥ دولار أمريكي');
  await expect(card).toContainText('بتوقيت القاهرة');
  await expect(card).not.toContainText('Africa/Cairo');
  await expect(card.getByRole('link', { name: 'سجّل طفلك' })).toHaveAttribute(
    'href', '/academy?course=paid-course'
  );
  const inquiry = await card.getByRole('link', { name: 'استفسار عن الدورة' }).getAttribute('href');
  expect(inquiry).toContain('https://wa.me/');
  expect(decodeURIComponent(inquiry ?? '')).not.toContain('Africa/Cairo');
});

test('validation and login failures use dismissible popups; retry remains available', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'راجع البيانات' })).toBeVisible();
  await expect(page.getByRole('alertdialog')).toContainText(/أدخل (البريد الإلكتروني أو اسم المستخدم|كلمة المرور)/);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).not.toBeVisible();
  await page.locator('#email').fill('missing@preview.midad.test');
  await page.locator('#password').fill('IncorrectPassword2026');
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toContainText('بيانات الدخول غير صحيحة');
  await page.getByRole('button', { name: 'حسنًا' }).click();
  await expect(page.locator('#email')).toHaveValue('missing@preview.midad.test');
  await page.getByRole('button', { name: 'عرض التنبيه' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('بيانات الدخول غير صحيحة');
  await page.keyboard.press('Escape');
  let failed = true;
  await page.route('**/api/courses/catalog', (route) =>
    route.fulfill({
      status: failed ? 503 : 200,
      contentType: 'application/json',
      body: JSON.stringify(failed ? { error: 'Unavailable' } : { data: [] }),
    })
  );
  await page.goto('/');
  await expect(page.getByRole('alertdialog')).toContainText('تعذر تحميل الدورات');
  failed = false;
  await page.getByRole('alertdialog').getByRole('button', { name: 'إعادة المحاولة' }).click();
  await expect(page.getByRole('alertdialog')).not.toBeVisible();
  await expect(page.getByText('لا توجد دورات شهرية معروضة حاليًا.')).toBeVisible();
});

test('logout cancel and Escape preserve the account; confirmation clears both token stores', async ({
  page,
}) => {
  await page.goto('/login');
  await page.locator('#email').fill('teacher@preview.midad.test');
  await page.locator('#password').fill('MidadPreview2026!');
  await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
  await completeStaffMfa(page, 'teacher@preview.midad.test');
  await expect(page).toHaveURL(/\/teacher$/);
  await page.goto('/teacher/security');
  const logout = page.getByRole('button', { name: 'تسجيل الخروج', exact: true });
  await logout.click();
  await expect(page.getByRole('alertdialog')).toContainText('هل تريد تسجيل الخروج');
  await page.getByRole('button', { name: 'إلغاء', exact: true }).click();
  await expect(page).toHaveURL(/\/teacher\/security$/);
  expect(await page.evaluate(() => !!localStorage.getItem('token'))).toBe(true);
  await logout.click();
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => !!localStorage.getItem('token'))).toBe(true);
  await logout.click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'تسجيل الخروج', exact: true })
    .click();
  await expect(page).toHaveURL(/\/login$/);
  expect(
    await page.evaluate(() => !localStorage.getItem('token') && !sessionStorage.getItem('token'))
  ).toBe(true);
});
