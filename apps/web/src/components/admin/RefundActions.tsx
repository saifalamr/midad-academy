'use client';
import { useRef, useState } from 'react';
import { useAdminLabels } from './admin-labels';

type Refund = {
  id: string;
  reason: string;
  state: string;
  amount: string;
  enrollmentId: string | null;
  access: string | null;
  reference: string | null;
  confirmedAt: string | null;
};
type Props = {
  id: string;
  application?: boolean;
  currency: string;
  review?: boolean;
  course: string;
  enrollmentName?: (id: string) => string | undefined;
  closed?: boolean;
  online?: boolean;
  refunds?: Refund[];
  submit: (path: string, body: object) => Promise<void>;
};
const field = 'block w-full p-2 rounded-xl border bg-light-surface dark:bg-dark-surface';
const button = 'min-h-10 px-3 rounded-full bg-primary-gold text-deep-navy';
export function RefundActions({
  id,
  application,
  currency,
  review,
  course,
  closed,
  enrollmentName,
  online,
  refunds = [],
  submit,
}: Props) {
  const { language, number } = useAdminLabels();
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const key = useRef('');
  const requestForm = useRef<HTMLFormElement>(null);
  const states: Record<string, string> = {
    REQUESTED: t('مطلوب', 'Requested'),
    PENDING: t('معتمد بانتظار التحقق', 'Approved, awaiting verification'),
    CONFIRMED: t('تم رد المبلغ', 'Refund confirmed'),
    FAILED: t('فشل', 'Failed'),
    REJECTED: t('مرفوض', 'Rejected'),
  };
  const reason = (
    <label>
      {t('السبب', 'Reason')}
      <input className={field} required name="reason" maxLength={500} />
    </label>
  );
  async function run(path: string, body: object) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await submit('/api/admin/finance/' + path, body);
      if (path === 'refunds') {
        key.current = '';
        requestForm.current?.reset();
      }
    } catch {
      setError(
        t(
          'تعذر الحفظ. راجع المبلغ والمرجع وحالة العملية قبل المحاولة مجددًا.',
          'Could not save. Check the amount, reference and current status before retrying.'
        )
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="min-w-52 max-w-xs whitespace-normal break-words">
      <summary className="cursor-pointer underline">
        {review ? t('تسوية الدفعة', 'Reconcile payment') : t('الاستردادات', 'Refunds')} (
        {number(refunds.length)})
      </summary>
      <fieldset disabled={busy} className="space-y-3 py-2">
        <p dir="auto">{course}</p>
        {refunds.map((r) => (
          <section key={r.id} className="border-b pb-2">
            <p>
              {number(Number(r.amount))} {currency} · {states[r.state]}
            </p>
            {r.enrollmentId && <p dir="auto">{enrollmentName?.(r.enrollmentId)}</p>}
            <p dir="auto">{r.reason}</p>
            {r.reference && <p dir="ltr">{r.reference}</p>}
            {r.confirmedAt && (
              <time dateTime={r.confirmedAt}>
                {new Date(r.confirmedAt).toLocaleString(language)}
              </time>
            )}
            {r.access && (
              <p>
                {r.access === 'REVOKE'
                  ? t('إلغاء الوصول عند التأكيد', 'Revoke access on confirmation')
                  : t('دون تغيير الوصول', 'Leave access unchanged')}
              </p>
            )}
            {r.state === 'REQUESTED' && (
              <form
                className="space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = new FormData(e.currentTarget);
                  const approve = form.get('action') === 'APPROVE';
                  if (approve && !form.get('access')) {
                    setError(t('حدد قرار الوصول', 'Choose the enrollment access decision'));
                    return;
                  }
                  void run('refunds/' + r.id, {
                    action: form.get('action'),
                    reason: form.get('reason'),
                    ...(approve ? { access: form.get('access') } : {}),
                  });
                }}
              >
                {reason}
                <label>
                  {t('القرار', 'Decision')}
                  <select className={field} name="action" required>
                    <option value="">—</option>
                    <option value="APPROVE">
                      {t('اعتماد دون تحويل مالي', 'Approve without transferring funds')}
                    </option>
                    <option value="REJECT">{t('رفض', 'Reject')}</option>
                  </select>
                </label>
                <label>
                  {t(
                    'الوصول عند تأكيد استرداد معتمد',
                    'Access upon confirmation of an approved refund'
                  )}
                  <select className={field} name="access">
                    <option value="">—</option>
                    <option value="RETAIN">
                      {t('إبقاء الوصول الحالي', 'Keep current access')}
                    </option>
                    {r.enrollmentId && (
                      <option value="REVOKE">
                        {t(
                          'إلغاء التسجيل مع حفظ التقدم',
                          'Cancel enrollment and preserve progress'
                        )}
                      </option>
                    )}
                  </select>
                </label>
                <button className={button}>{t('تسجيل القرار', 'Record decision')}</button>
              </form>
            )}
            {r.state === 'PENDING' && (
              <>
                <form
                  className="space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run('refunds/' + r.id, {
                      action: online ? 'VERIFY_STRIPE' : 'CONFIRM_BANK',
                      reference: new FormData(e.currentTarget).get('reference'),
                    });
                  }}
                >
                  <label>
                    {online
                      ? t('معرف استرداد Stripe', 'Stripe refund ID')
                      : t('مرجع التحويل المنفذ فعليًا', 'Completed bank transfer reference')}
                    <input
                      required
                      minLength={3}
                      className={field}
                      name="reference"
                      readOnly={!!r.reference}
                      defaultValue={r.reference?.replace(/^stripe:/, '')}
                    />
                  </label>
                  <button className={button}>
                    {online
                      ? t('تحقق من Stripe', 'Verify with Stripe')
                      : t('أؤكد رد المبلغ فعليًا', 'Confirm funds were returned')}
                  </button>
                </form>
                {!online && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void run('refunds/' + r.id, {
                        action: 'FAIL',
                        reason: new FormData(e.currentTarget).get('reason'),
                      });
                    }}
                  >
                    {reason}
                    <button className="underline">
                      {t('تسجيل فشل التحويل', 'Record transfer failure')}
                    </button>
                  </form>
                )}
              </>
            )}
          </section>
        ))}
        {!closed && (
          <form
            ref={requestForm}
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const why = form.get('reason');
              key.current ||= crypto.randomUUID();
              void run(
                review ? 'payments/' + id + '/reconcile' : 'refunds',
                review
                  ? { reason: why }
                  : {
                      [application ? 'applicationId' : 'paymentId']: id,
                      requestKey: key.current,
                      amount: form.get('amount'),
                      reason: why,
                    }
              );
            }}
          >
            {review ? (
              <p>
                {t(
                  'تأكيد استلام الدفعة وإدراجها في الإيرادات دون تغيير التسجيل',
                  'Confirm receipt and include in revenue without changing enrollment'
                )}
              </p>
            ) : (
              <label>
                {t('مبلغ الاسترداد', 'Refund amount')} ({currency})
                <input className={field} required name="amount" inputMode="decimal" dir="ltr" />
              </label>
            )}
            {reason}
            <button className={button}>
              {review
                ? t('تأكيد التسوية', 'Confirm reconciliation')
                : t('طلب استرداد', 'Request refund')}
            </button>
          </form>
        )}
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
