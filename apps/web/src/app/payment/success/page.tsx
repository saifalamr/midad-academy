'use client';
import { PopupNotice } from '@/components/FeedbackProvider';

import Icon from '@/components/Icon';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { API_URL } from '@/lib/config';
import Navbar from '@/components/Navbar';
import HomeThemeToggle from '@/components/HomeThemeToggle';
import '../../public-interior.css';

type ConfirmResult = {
  enrollment: { id: string } | null;
  requiresReview: boolean;
  payment: { amount: number; currency: string };
  course: { id: string; title: string; price: number; currency: string };
};

function authFetch(path: string, options: RequestInit = {}) {
  const token =
    typeof window !== 'undefined'
      ? (localStorage.getItem('token') ?? sessionStorage.getItem('token'))
      : null;
  return fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
}

function PaymentSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session_id');

  const [status, setStatus] = useState<'confirming' | 'done' | 'error' | 'review'>('confirming');
  const [result, setResult] = useState<ConfirmResult | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!sessionId) {
      setStatus('error');
      setError('تعذر التحقق من عملية الدفع. افتح الرابط الذي وصلك بعد إتمام الدفع.');
      return;
    }

    const token = localStorage.getItem('token') ?? sessionStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    authFetch('/api/payments/confirm', {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) {
          setStatus('error');
          setError('تعذر تأكيد الدفع الآن. تحقق من حالة الطلب قبل المحاولة مجددًا.');
          return;
        }
        if (json.data.requiresReview || json.data.enrollment?.status !== 'ACTIVE') {
          setStatus('review');
          setError(
            'تم تسجيل دفعتك، لكن التسجيل يحتاج مراجعة الأكاديمية. لا تدفع مرة أخرى؛ تواصل مع الدعم مع رقم الطلب: ' +
              sessionId
          );
          return;
        }
        setResult(json.data);
        setStatus('done');
      })
      .catch(() => {
        setStatus('error');
        setError('تعذر الاتصال الآن. تحقق من اتصالك ثم أعد المحاولة.');
      });
  }, [sessionId, router]);

  return (
    <div className="midad public-interior" dir="rtl" lang="ar">
      <Navbar homeThemeControl={<HomeThemeToggle />} />
      <main className="public-content public-content--narrow">
        <div className="public-status-card">
        {status === 'confirming' && (
          <>
            <div className="public-spinner" aria-hidden="true" />
            <h1>جارٍ تأكيد الدفع…</h1>
            <p>قد يستغرق ذلك لحظات.</p>
          </>
        )}

        {status === 'done' && result && (
          <>
            <Icon name="celebration" size={42} />
            <h1>تم الدفع بنجاح</h1>
            <p>
              تم التسجيل في دورة <strong>{result.course.title}</strong>.
              {result.course.price > 0 && (
                <>
                  {' '}المبلغ المدفوع: <strong dir="ltr">{result.payment.amount.toFixed(2)} {result.payment.currency}</strong>.
                </>
              )}
            </p>
            <button
              onClick={() => router.push('/student')}
              className="btn btn-gold"
            >
              الذهاب إلى لوحتي
            </button>
          </>
        )}

        {(status === 'error' || status === 'review') && (
          <>
            <Icon name="warning" size={42} />
            <h1>
              {status === 'review'
                ? 'تم تسجيل الدفع · التسجيل يحتاج مراجعة'
                : 'تعذر تأكيد الدفع'}
            </h1>
            <PopupNotice>{error}</PopupNotice>
            <button
              onClick={() => router.push('/courses')}
              className="btn btn-outline"
            >
              العودة إلى الدورات
            </button>
          </>
        )}
        </div>
      </main>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense>
      <PaymentSuccessContent />
    </Suspense>
  );
}
