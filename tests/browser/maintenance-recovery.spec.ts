import { expect, test } from '@playwright/test';
import { completeStaffMfa, previewLogin } from './fixtures/preview-auth';

test('an admin can sign back in with MFA during maintenance and restore student access', async ({
  page,
  request,
}) => {
  const base = 'http://127.0.0.1:4000/api';
  const email = 'admin@preview.midad.test';
  const admin = await previewLogin(request, email);
  const student = await previewLogin(request, 'student@preview.midad.test');
  const headers = { Authorization: 'Bearer ' + admin.token };
  const protectedRequest = () =>
    request.get(base + '/students/me', {
      headers: { Authorization: 'Bearer ' + student.token },
    });
  const current = async () => {
    const overview = await request.get(base + '/admin/batch-e/overview', { headers });
    expect(overview.status()).toBe(200);
    return (await overview.json()).data.settings;
  };
  const update = base + '/admin/batch-e/maintenance';
  const settings = await current();
  expect(settings.maintenanceEnabled).toBe(false);
  expect((await protectedRequest()).status()).toBe(200);
  try {
    const enabled = await request.put(update, {
      headers,
      data: { enabled: true, version: settings.version },
    });
    expect(enabled.status()).toBe(200);
    const blocked = await protectedRequest();
    expect(blocked.status()).toBe(503);
    expect((await blocked.json()).code).toBe('MAINTENANCE_MODE');
    expect(blocked.headers()['retry-after']).toBe('60');
    expect(blocked.headers()['cache-control']).toContain('no-store');
    await page.goto('/login');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill('MidadPreview2026!');
    await page.getByRole('button', { name: 'تسجيل الدخول', exact: true }).click();
    await completeStaffMfa(page, email);
    await expect(page).toHaveURL(/\/admin$/);
    await page.goto('/admin?screen=academy-settings');
    await page.getByRole('button', { name: 'مفعّل — إيقاف' }).click();
    const response = page.waitForResponse('**/api/admin/batch-e/maintenance');
    await page.getByRole('alertdialog').getByRole('button', { name: 'تأكيد' }).click();
    expect((await response).status()).toBe(200);
    expect((await current()).maintenanceEnabled).toBe(false);
    expect((await protectedRequest()).status()).toBe(200);
  } finally {
    const latest = await current();
    if (latest.maintenanceEnabled) {
      const restored = await request.put(update, {
        headers,
        data: { enabled: false, version: latest.version },
      });
      expect(restored.status()).toBe(200);
    }
  }
});
