import { chromium } from '@playwright/test';
import { chromiumPath } from '../chromium.mjs';
const browser = await chromium.launch({
  headless: true,
  executablePath: await chromiumPath(),
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [],
  writes = [];
page.on('pageerror', (e) => errors.push(e.message));
const data = {
  requests: [],
  support: [],
  messages: [],
  announcements: [],
  templates: [],
  policy: null,
  settings: {
    id: 'academy',
    nameArabic: 'أكاديمية مداد لتعليم العربية',
    timeZone: 'Asia/Riyadh',
    defaultLanguage: 'ar',
    version: 0,
  },
  auditRows: [],
  metrics: {
    activeEnrollments: 0,
    completedSessions: 0,
    scheduledSessions: 0,
    completedLearningStates: 0,
    completedGameAttempts: 0,
    publishedProgressReports: 0,
  },
};
await page.addInitScript(() => localStorage.setItem('token', 'browser-test'));
await page.route('**/api/**', (route) => {
  const path = new URL(route.request().url()).pathname;
  if (route.request().method() !== 'GET' && path.startsWith('/api/admin/batch-e/'))
    writes.push({ path, method: route.request().method() });
  const value =
    path === '/api/auth/me'
      ? { id: 'admin', role: 'ADMIN' }
      : path === '/api/admin/batch-e/overview'
        ? data
        : { id: 'saved', ...data.settings };
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ data: value }),
  });
});
await page.goto('http://127.0.0.1:3006/admin?screen=notifications');
await page.getByRole('button', { name: '+ قالب إشعار جديد' }).click();
await page.locator('#template-form').waitFor();
await page.locator('#template-form input[name="key"]').fill('LOCAL_NOTICE');
await page.locator('#template-form input[name="title"]').fill('تذكير معتمد');
await page.locator('#template-form textarea[name="body"]').fill('رسالة داخل التطبيق فقط');
await page.locator('#template-form button').click();
await page.getByRole('status').waitFor();
await page.goto('http://127.0.0.1:3006/admin?screen=academy-settings');
await page.getByRole('button', { name: 'حفظ الإعدادات' }).first().click();
await page.getByRole('status').waitFor();
await page.getByRole('button', { name: 'سياسة الأكاديمية المنشورة للأسر' }).click();
await page.locator('textarea[name="content"]').waitFor();
await page.goto('http://127.0.0.1:3006/admin?screen=communication');
await page.locator('#announcement-form input[name="title"]').fill('إعلان إداري');
await page.locator('#announcement-form textarea[name="body"]').fill('هذه رسالة محلية للاختبار');
await page.locator('#announcement-form button').click();
await page.getByRole('status').waitFor();
console.log(JSON.stringify({ writes, errors }));
await browser.close();
if (errors.length || writes.length !== 3) process.exitCode = 1;
