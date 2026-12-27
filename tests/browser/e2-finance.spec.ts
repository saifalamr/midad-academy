import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { previewLogin } from './fixtures/preview-auth';

test('E2 bilingual payment documents and currency-separated exports', async ({
  page,
  request,
}, info) => {
  test.setTimeout(120000);
  expect(new URL(process.env.DATABASE_URL!).host).toBe('127.0.0.1:5433');
  const db = new PrismaClient();
  const parent = await db.user.findUniqueOrThrow({ where: { email: 'parent@preview.midad.test' } });
  const paid = await Promise.all(
    [
      ['USD', 12.34],
      ['JPY', 500],
    ].map(([currency, amount]) =>
      db.payment.create({
        data: {
          currency: String(currency),
          amount: Number(amount),
          status: 'COMPLETED',
          courseId: 'preview-arabic',
          userId: parent.id,
          provider: 'bank_transfer_verified',
          providerPaymentId: randomUUID(),
        },
      })
    )
  );
  await db.$disconnect();
  const { token } = await previewLogin(request, 'admin@preview.midad.test');
  await page.addInitScript((token) => {
    if (window !== window.top) return;
    if (!sessionStorage.chosen) {
      localStorage.setItem('token', token);
      localStorage.setItem('midad-language:guest', 'en');
      sessionStorage.chosen = '1';
    }
  }, token);
  await page.goto('/admin?screen=payments');
  const select = page.locator('select[name=paymentId]');
  await select.selectOption(paid[0].id);
  await page.locator('input[name=invoiceNumber]').fill('TEST-' + randomUUID());
  const printReceipt = async (en: boolean) => {
    await page
      .getByRole('button', { name: en ? 'Print receipt or save PDF' : 'طباعة الإيصال أو حفظ PDF' })
      .click();
    const frame = page.frames().at(-1)!;
    await expect(select).toHaveValue(en ? paid[0].id : paid[1].id);
    await expect(frame.locator('html')).toHaveAttribute('dir', en ? 'ltr' : 'rtl');
    await expect(frame.locator('body')).toContainText(en ? 'Payment receipt' : 'إيصال دفع');
    await expect(frame.locator('body')).toContainText(en ? 'not a tax invoice' : 'غير ضريبي');
    const printPage = await page.context().newPage();
    await printPage.setContent(await frame.content());
    const pdf = await printPage.pdf({ format: 'A4' });
    await printPage.close();
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(1000);
    return pdf;
  };
  const englishPdf = await printReceipt(true);
  await page.bringToFront();
  await expect(select).toHaveValue(paid[0].id);
  await expect(page.locator('input[name=invoiceNumber]')).not.toHaveValue('');
  await page.locator('input[name=pdf]').setInputFiles({
    name: 'test.pdf',
    mimeType: 'application/pdf',
    buffer: englishPdf,
  });
  expect(await select.evaluate((s) => s.closest('form')!.checkValidity())).toBeTruthy();
  const result = page.waitForResponse((r) => r.url().endsWith('/api/parent/invoices'), {
    timeout: 15000,
  });
  await page.locator('form:has(select[name=paymentId]) button:not([type=button])').click();
  expect((await result).status()).toBe(201);
  await expect(select.locator('option[value="' + paid[0].id + '"]')).toHaveCount(0);
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width
    );
    await page.screenshot({ path: info.outputPath('payments-' + width + '.png'), fullPage: true });
  }
  const row = page.locator('tr').filter({ hasText: paid[1].id.slice(-8) });
  await row.locator('summary').click();
  await row.locator('[name=amount]').fill('200');
  await row.locator('[name=reason]').fill('Duplicate payment');
  await row.getByRole('button', { name: 'Request refund' }).click();
  const decision = row.locator('form:has(select[name=action])');
  await decision.locator('[name=reason]').fill('Bank records checked');
  await decision.locator('[name=action]').selectOption('APPROVE');
  await decision.locator('[name=access]').selectOption('RETAIN');
  await decision.getByRole('button').click();
  await row.locator('[name=reference]').fill(randomUUID());
  await row.getByRole('button', { name: 'Confirm funds were returned' }).click();
  await expect(row.getByText('Partially refunded')).toBeVisible();
  await page.goto('/admin?screen=finance');
  await expect(page.getByText(/Net receipts/).first()).toBeVisible();
  const file = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export financial report' }).click();
  const csv = await readFile(await (await file).path(), 'utf8');
  expect(csv).toContain('"-200","JPY","CONFIRMED"');
  for (const p of paid)
    expect(csv.split('\n').find((line) => line.includes(p.id))).toContain(
      '"' + p.amount + '","' + p.currency + '"'
    );
  await page.getByRole('button', { name: 'Switch to Arabic' }).first().click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByText(/صافي المقبوضات/).first()).toBeVisible();
  await page.goto('/admin?screen=payments');
  await select.selectOption(paid[1].id);
  await page.locator('input[name=invoiceNumber]').fill('AR-' + randomUUID());
  await printReceipt(false);
  await page.goto('/admin?screen=course-builder');
  await expect(
    page
      .locator('select[name=currency] option[value=KWD], select[name=currency] option')
      .filter({ hasText: 'KWD' })
  ).toHaveCount(1);
  await page.locator('select[name=currency]').selectOption({ label: 'KWD' });
  await page.locator('input[name=price]').fill('12.345');
  expect(
    await page
      .locator('input[name=price]')
      .evaluate((input: HTMLInputElement) => input.validity.valid)
  ).toBeTruthy();
});
