import { test, expect } from '@playwright/test';
import { previewLogin } from './preview-auth';

const screens = {
  student: [
    ['courses', 'My Courses', 'دوراتي التعليمية'],
    ['schedule', 'My Schedule and Live Classes', 'جدولي والحصص المباشرة'],
    ['journey', 'Your current stop', 'محطتك الحالية'],
    ['homework', 'Writing homework', 'واجبات الكتابة'],
    ['progress', 'My Progress and Skills', 'تقدمي ومهاراتي'],
    ['profile', 'Choose your companion', 'اختر رفيقك'],
    ['achievements', 'Achievements and Badges', 'الإنجازات والأوسمة'],
    ['overview', 'My achievements in numbers', 'إنجازاتي بالأرقام'],
    ['homework/legacy', 'My homework', 'واجباتي'],
    ['', 'Hello, Preview Student', 'أهلاً يا Preview Student'],
    ['notifications', 'Notifications and Alerts', 'الإشعارات والتنبيهات'],
    ['games/library', 'Game Library', 'مكتبة الألعاب'],
    ['games/worlds', 'Educational World Map', 'خريطة العوالم التعليمية'],
    ['rewards', 'Rewards and Points Hub', 'مركز المكافآت والنقاط'],
  ],
  parent: [
    ['children', 'My Children', 'أطفالي'],
    ['reports', 'Educational reports', 'التقارير التعليمية'],
    ['controls', 'Parental controls and privacy', 'الرقابة الأبوية والخصوصية'],
    ['calendar', 'Family calendar', 'التقويم العائلي الموحد'],
    ['payments', 'Payments and invoices', 'المدفوعات والفواتير'],
    ['notifications', 'Notifications center', 'مركز الإشعارات'],
    ['workspace', 'My children’s progress', 'متابعة أبنائك'],
    ['workspace/homework', 'My children’s homework', 'واجبات أبنائي'],
    ['switch', 'Switch to a child', 'التبديل إلى مساحة'],
    ['', 'A clear view of your children’s progress', 'متابعة هادئة لتقدم أبنائك'],
    ['homework', 'Homework monitoring', 'متابعة الواجبات المنزلية'],
  ],
  games: [
    ['games', 'Welcome to Midad Game City!', 'مرحباً بك في مدينة ألعاب'],
    ['games/challenges', 'Daily and weekly challenges', 'التحديات اليومية والأسبوعية'],
    ['games/leaderboards', 'Leaderboards', 'لوحة المتصدرين'],
    ['inventory', 'My inventory', 'خزانتي ومقتنياتي'],
    ['store', 'Rewards Store', 'متجر المكافآت'],
    ['ranks', 'Educational ranks', 'الرتب التعليمية'],
    ['cards', 'Collectible card album', 'ألبوم البطاقات النادرة'],
    ['pets', 'Virtual pets', 'الرفقاء الافتراضيون'],
    ['pets/evolution', 'Evolution of', 'مسار تطور'],
    ['avatar', 'Customize avatar', 'تخصيص الشخصية الرمزية'],
    ['profile/customize', 'Customize profile', 'تخصيص الملف الشخصي'],
    ['special-rewards', 'Special rewards', 'المكافآت والهدايا الخاصة'],
    ['rewards/history', 'Points and rewards history', 'سجل النقاط والمكافآت'],
    ['pets/current', 'Pet sanctuary', 'واحة الرفيق'],
  ],
} as const;

export function localizedRoutes(language: 'ar' | 'en', area: keyof typeof screens) {
  test(language + ' ' + area + ' localized routes', async ({ page, request }) => {
    test.setTimeout(90000);
    if (area === 'games') {
      const admin = await previewLogin(request, 'admin@preview.midad.test');
      const settings = await request.put('http://127.0.0.1:4000/api/game-city/settings', {
        headers: { Authorization: 'Bearer ' + admin.token },
        data: { timeZone: 'Asia/Riyadh' },
      });
      expect(settings.ok()).toBeTruthy();
    }
    const role = area === 'parent' ? 'parent' : 'student';
    const { token } = await previewLogin(request, role + '@preview.midad.test');
    // Present a saved preference on the real preview identity without changing shared account data.
    if (role === 'student')
      await page.route('**/api/auth/me', async (route) => {
        const response = await route.fetch();
        expect(response.ok()).toBeTruthy();
        const json = await response.json();
        json.data.studentProfile.uiLanguage = language;
        await route.fulfill({ response, json });
      });
    await page.addInitScript(
      ({ token, language }) => {
        localStorage.setItem('token', token);
        if (!sessionStorage.getItem('choice')) {
          localStorage.setItem('midad-language:guest', language);
          sessionStorage.setItem('choice', 'set');
        }
      },
      { token, language }
    );
    for (const [i, [part, en, ar]] of screens[area].entries()) {
      const path = '/' + role + (part ? '/' + part : '');
      await test.step(path, async () => {
        await page.setViewportSize({ width: [390, 768, 1440][i % 3], height: 850 });
        await page.goto(path);
        const dir = language === 'en' ? 'ltr' : 'rtl';
        await expect(page.locator('html')).toHaveAttribute('dir', dir);
        const label = page
          .getByText(language === 'en' ? en : ar, {
            exact: !['', 'games', 'switch'].includes(part),
          })
          .filter({ visible: true })
          .first();
        await expect(label).toBeVisible();
        await expect(label).toHaveCSS('direction', dir);
        if (part === 'inventory') {
          await expect(page.locator('.reading-arrow').first()).toHaveCSS(
            'transform',
            language === 'en' ? 'matrix(-1, 0, 0, 1, 0, 0)' : 'none'
          );
        }
        if (part === 'games/leaderboards') {
          // The seed course ID (preview-arabic) is rejected by the course board's CUID validator.
          // Verify its error state and the independent consent-protected academy view.
          await expect(page.getByRole('main').getByRole('alert')).toHaveText(
            language === 'en'
              ? 'Validation failed'
              : 'تعذر إكمال الطلب. راجع البيانات وحاول مرة أخرى.'
          );
          await page
            .getByRole('button', {
              name: language === 'en' ? 'Academy' : 'الأكاديمية',
              exact: true,
            })
            .click();
          await expect(
            page.getByText(language === 'en' ? 'Your progress is private' : 'تقدمك خاص بك')
          ).toBeVisible();
        }
        if (part === 'courses') {
          const zero = await page.evaluate((lang) => (0).toLocaleString(lang), language);
          await expect(
            page.getByText(zero + (language === 'en' ? '% complete' : '% مكتمل'), { exact: true })
          ).toBeVisible();
        }
        if (part === 'journey')
          await expect(page.getByText(/أساسيات العربية/).first()).toBeVisible();
        if (part === 'achievements')
          await expect(
            page.getByLabel(language === 'en' ? 'Filter badges' : 'تصفية الأوسمة').first()
          ).toBeAttached();
        await expect
          .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
          .toBeLessThanOrEqual(1);
      });
    }

    if (area === 'student') {
      // Authored content can be identical to a translated navigation label.
      await page.route(
        '**/api/student-experience/overview',
        async (route) => {
          const response = await route.fetch();
          const json = await response.json();
          json.data.courses[0].title = 'الرئيسية';
          await route.fulfill({ response, json });
        },
        { times: 1 }
      );
      await page.goto('/student/courses');
      await expect(page.getByRole('heading', { name: 'الرئيسية', exact: true })).toBeVisible();
      await page.route('**/api/student-experience/overview', (route) =>
        route.fulfill({ status: 403, json: { error: 'Active course required' } })
      );
      await page.goto('/student/courses');
      const alert = page.getByRole('alert').filter({
        hasText: language === 'en' ? 'Active course required' : 'يلزم التسجيل في دورة نشطة',
      });
      await expect(
        alert.getByRole('button', { name: language === 'en' ? 'Try again' : 'إعادة المحاولة' })
      ).toBeVisible();
    }
  });
}
