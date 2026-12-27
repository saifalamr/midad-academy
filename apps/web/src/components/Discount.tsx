'use client';
import { useState, useEffect, useRef } from 'react';
import { academyApi, type Application } from '@/lib/academy-workflow';
export type Pricing = {
  selected: string;
  currency: string;
  scale: number;
  originalUnits: number;
  discountUnits: number;
  finalUnits: number;
  code: string | null;
  couponUnits: number;
};
export function Breakdown({ q, en }: { q?: Pricing | null; en: boolean }) {
  if (!q) return null;
  const amount = (n: number) =>
    new Intl.NumberFormat(en ? 'en' : 'ar', { style: 'currency', currency: q.currency }).format(
      n / q.scale
    );
  return (
    <div aria-live="polite" className="grid gap-2 py-2 text-sm">
      <div>
        {en ? 'Original price' : 'السعر الأصلي'} · <bdi>{amount(q.originalUnits)}</bdi>
      </div>
      <div>
        {q.selected === 'SIBLING'
          ? en
            ? 'Sibling discount'
            : 'خصم الإخوة'
          : q.selected === 'COUPON'
            ? en
              ? 'Coupon discount'
              : 'خصم الكوبون'
            : en
              ? 'Discount'
              : 'الخصم'}{' '}
        · <bdi>{amount(q.discountUnits)}</bdi>
      </div>
      {q.selected === 'COUPON' && (
        <small>
          {en ? 'Applied code' : 'الرمز المطبق'} · <bdi>{q.code}</bdi>
        </small>
      )}
      <strong>
        {en ? 'Final amount' : 'المبلغ النهائي'} · <bdi>{amount(q.finalUnits)}</bdi>
      </strong>
      {q.selected === 'SIBLING' && q.code && (
        <p>
          {q.couponUnits === q.discountUnits
            ? en
              ? 'Equal savings. Your coupon remains available.'
              : 'الخصمان متساويان. لم يُستخدم الكوبون.'
            : en
              ? 'The sibling discount saves more. Your coupon was not used.'
              : 'خصم الإخوة أكبر. لم يُستخدم الكوبون.'}
        </p>
      )}
    </div>
  );
}
export function Discount({
  en,
  order,
  reload,
  target,
  onCode,
}: {
  en: boolean;
  order?: Application;
  reload?: () => Promise<void>;
  target?: { studentId: string; courseId: string; kind: string; renewalEnrollmentId?: string };
  onCode?: (code: string) => void;
}) {
  const [code, setCode] = useState(order?.pricing?.code ?? '');
  const [q, setQ] = useState<Pricing>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const requested = useRef(false);
  const payload = JSON.stringify(target);
  useEffect(() => {
    if (!payload) return;
    let live = true;
    academyApi<Pricing>('/academy/pricing', 'POST', JSON.parse(payload))
      .then((v) => {
        if (live && !requested.current) setQ(v);
      })
      .catch(() => {
        if (live && !requested.current) setError(true);
      });
    return () => {
      live = false;
    };
  }, [payload]);
  const shown = order?.pricing ?? q;
  async function apply(value: string) {
    requested.current = true;
    setBusy(true);
    setError(false);
    try {
      if (order) {
        await academyApi('/academy/applications/' + order.id + '/pricing', 'POST', {
          version: order.version,
          couponCode: value,
        });
        await reload?.();
      } else {
        const result = await academyApi<Pricing>('/academy/pricing', 'POST', {
          ...target,
          couponCode: value,
        });
        setQ(result);
        onCode?.(result.code ?? '');
      }
      setCode(value);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  const released = order?.paymentStatus === 'UNPAID' && order?.couponState === 'RELEASED';
  const editable =
    !order ||
    (['PAYMENT_READY', 'PENDING', 'WAITLIST'].includes(order.status) &&
      order.paymentStatus === 'UNPAID' &&
      !order.bankTransferSubmittedAt);
  return (
    <div className="grid gap-2 min-w-0 py-3">
      {editable && (
        <>
          <label>
            {en ? 'Coupon code' : 'رمز الكوبون'}
            <input
              className="input w-full rounded-lg border p-2 bg-transparent"
              maxLength={40}
              dir="ltr"
              value={code}
              disabled={busy}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="underline min-h-10"
              disabled={busy || !code.trim()}
              onClick={() => void apply(code.trim())}
            >
              {en ? 'Apply coupon' : 'تطبيق الكوبون'}
            </button>
            {(shown?.code || released || (order && shown?.selected === 'SIBLING')) && (
              <button
                type="button"
                className="underline min-h-10"
                disabled={busy}
                onClick={() => void apply('')}
              >
                {shown?.code || released
                  ? en
                    ? 'Remove coupon'
                    : 'إزالة الكوبون'
                  : en
                    ? 'Refresh sibling eligibility'
                    : 'تحديث أهلية خصم الإخوة'}
              </button>
            )}
          </div>
          {busy && <span role="status">{en ? 'Checking price…' : 'جارٍ التحقق من السعر…'}</span>}
          {error && (
            <span role="alert">
              {en
                ? 'Cannot apply this price. Check the code, order and eligibility.'
                : 'تعذر تطبيق السعر. تحقق من الرمز والطلب والأهلية.'}
            </span>
          )}
        </>
      )}
      {order?.paymentStatus === 'REVIEW' ? (
        <p role="status">
          {en
            ? 'A payment is under review. Do not pay again.'
            : 'الدفعة قيد المراجعة. لا تدفع مرة أخرى.'}
        </p>
      ) : released && editable ? (
        <p role="alert">
          {en
            ? 'Checkout expired. Apply or remove the coupon to refresh the price.'
            : 'انتهت جلسة الدفع. طبّق الكوبون أو أزله لتحديث السعر.'}
        </p>
      ) : (
        <Breakdown en={en} q={shown} />
      )}
    </div>
  );
}
