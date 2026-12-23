import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { createHmac } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const auth = 'http://127.0.0.1:4000/api/auth';
const password = 'MidadPreview2026!';

// The serial preview runner owns this private directory for one ephemeral database.
// Keep the authenticator independent of the server and never read its MFA table.
function authenticator(email: string) {
  if (!/^(teacher|admin)@preview\.midad\.test$/.test(email) || !process.env.PREVIEW_AUTH_DIR)
    throw new Error('Staff sign-in requires the isolated preview runner');
  return join(process.env.PREVIEW_AUTH_DIR, email);
}

async function codeFor(email: string, enrollment?: string) {
  const file = authenticator(email);
  if (enrollment) await writeFile(file, enrollment, { mode: 0o600 });
  const [secret, used] = (await readFile(file, 'utf8')).split('\n');
  if (Number(used) >= Math.floor(Date.now() / 30000)) {
    await new Promise((resolve) =>
      setTimeout(resolve, (Number(used) + 1) * 30000 - Date.now() + 100)
    );
  }
  const step = Math.floor(Date.now() / 30000);
  await writeFile(file, secret + '\n' + step);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0,
    value = 0;
  const bytes: number[] = [];
  for (const char of secret) {
    value = (value << 5) | alphabet.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits -= 8)) & 255);
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

export async function previewLogin(request: APIRequestContext, email: string) {
  const staff = /^(teacher|admin)@preview\.midad\.test$/.test(email);
  const login = await request.post(auth + '/login', { data: { email, password } });
  expect(login.status()).toBe(200);
  const { data } = await login.json();
  if (!staff) {
    expect(data.token).toBeTruthy();
    return data;
  }
  expect(data.mfaRequired).toBe(true);
  expect(data.token).toBeUndefined();
  expect(['setup', 'challenge']).toContain(data.mode);
  const headers = { Authorization: 'Bearer ' + data.ticket };
  let secret: string | undefined;
  if (data.mode === 'setup') {
    const enrollment = await request.post(auth + '/mfa/enroll', { headers });
    expect(enrollment.status()).toBe(200);
    secret = (await enrollment.json()).data.secret;
  }
  const code = await codeFor(email, secret);
  const verified = await request.post(auth + (secret ? '/mfa/confirm' : '/mfa/verify'), {
    headers,
    data: { code },
  });
  expect(verified.status()).toBe(200);
  const result = await verified.json();
  if (secret) expect(result.recoveryCodes).toHaveLength(10);
  expect(result.data.user.email).toBe(email);
  expect(result.data.token).toBeTruthy();
  return result.data;
}

export async function completeStaffMfa(page: Page, email: string) {
  const start = page.getByRole('button', { name: 'بدء إعداد المصادقة' });
  const field = page.locator('input[autocomplete="one-time-code"]');
  await expect(start.or(field)).toBeVisible();
  const setup = await start.isVisible();
  let secret: string | undefined;
  if (setup) {
    await start.click();
    secret = (await page.locator('.phase2-mfa-key code').innerText()).replace(/\s/g, '');
  }
  await field.fill(await codeFor(email, secret));
  const verified = page.waitForResponse('**/api/auth' + (setup ? '/mfa/confirm' : '/mfa/verify'));
  await page.locator('.phase2-form .phase2-primary').click();
  const response = await verified;
  expect(response.status()).toBe(200);
  const { data } = await response.json();
  expect(data.token).toBeUndefined();
  expect(data.user.email).toBe(email);
  if (setup) {
    const codes = await page.locator('.phase2-recovery-codes').innerText();
    expect(new Set(codes.trim().split('\n')).size).toBe(10);
    await page.getByRole('button', { name: 'تم حفظ الرموز — المتابعة' }).click();
  }
}
