'use client';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { PopupNotice } from '@/components/FeedbackProvider';

import { useLanguage } from '@/components/shared/LanguageProvider';
import { formatNumber } from '@/components/shared/locale';
import Icon from '@/components/Icon';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { API_URL } from '@/lib/config';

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
  const { english: en, dir, language } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session_id');

  const [status, setStatus] = useState<'confirming' | 'done' | 'error' | 'review'>('confirming');
  const [result, setResult] = useState<ConfirmResult | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!sessionId) {
      setStatus('error');
      setError('missing');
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
          setError('failed');
          return;
        }
        if (json.data.requiresReview || json.data.enrollment?.status !== 'ACTIVE') {
          setStatus('review');
          setError('review');
          return;
        }
        setResult(json.data);
        setStatus('done');
      })
      .catch(() => {
        setStatus('error');
        setError('connection');
      });
  }, [sessionId, router]);

  const digits = result
    ? new Intl.NumberFormat(language, {
        style: 'currency',
        currency: result.payment.currency,
      }).resolvedOptions().maximumFractionDigits
    : undefined;
  return (
    <div dir={dir} className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 max-w-md w-full text-center">
        <header className="flex justify-end"><LanguageSwitcher /></header>
        {status === 'confirming' && (
          <>
            <div className="w-10 h-10 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <h1 className="text-lg font-bold text-gray-900 mb-1">
              {en ? 'Confirming your payment…' : 'جارٍ تأكيد الدفع…'}
            </h1>
            <p className="text-sm text-gray-500">
              {en ? 'This will only take a moment.' : 'لن يستغرق ذلك سوى لحظات.'}
            </p>
          </>
        )}

        {status === 'done' && result && (
          <>
            <div className="text-5xl mb-3">
              <Icon name="celebration" />
            </div>
            <h1 className="text-lg font-bold text-gray-900 mb-1">
              {en ? 'Payment successful!' : 'تم الدفع بنجاح!'}
            </h1>
            <p className="text-sm text-gray-500 mb-6">
              {en ? "You're enrolled in" : 'تم تسجيلك في'}{' '}
              <span className="font-medium text-gray-700">
                <bdi>{result.course.title}</bdi>
              </span>
              .
              {result.course.price > 0 && (
                <>
                  {' '}
                  {en ? 'We charged' : 'المبلغ المدفوع'}{' '}
                  <span className="font-medium text-gray-700">
                    <bdi>
                      {formatNumber(language, result.payment.amount, {
                        minimumFractionDigits: digits,
                        maximumFractionDigits: digits,
                      })}{' '}
                      {result.payment.currency}
                    </bdi>
                  </span>
                  .
                </>
              )}
            </p>
            <button
              onClick={() => router.push('/student')}
              className="w-full py-2.5 rounded-lg bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors"
            >
              {en ? 'Go to my dashboard' : 'الانتقال إلى لوحة التحكم'}
            </button>
          </>
        )}

        {(status === 'error' || status === 'review') && (
          <>
            <div className="text-5xl mb-3">
              <Icon name="warning" />
            </div>
            <h1 className="text-lg font-bold text-gray-900 mb-1">
              {status === 'review'
                ? en
                  ? 'Payment received · Enrollment under review'
                  : 'تم تسجيل الدفع · التسجيل يحتاج مراجعة'
                : en
                  ? 'We could not confirm your payment'
                  : 'تعذر تأكيد الدفع'}
            </h1>
            <PopupNotice>
              {error === 'review' ? (
                <>
                  {en
                    ? 'Your payment was recorded. Do not pay again. Contact support with this request number: '
                    : 'تم تسجيل دفعتك، لكن التسجيل يحتاج مراجعة الأكاديمية. لا تدفع مرة أخرى؛ تواصل مع الدعم مع رقم الطلب: '}
                  <bdi className="break-all">{sessionId}</bdi>
                </>
              ) : error === 'missing' ? (
                en ? (
                  'Missing checkout session — we could not confirm this payment.'
                ) : (
                  'بيانات جلسة الدفع مفقودة. تعذر تأكيد الدفع.'
                )
              ) : error === 'connection' ? (
                en ? (
                  'Could not connect to server'
                ) : (
                  'تعذر الاتصال بالخادم'
                )
              ) : en ? (
                'Could not confirm your payment'
              ) : (
                'تعذر تأكيد الدفع'
              )}
            </PopupNotice>
            <button
              onClick={() => router.push('/courses')}
              className="w-full py-2.5 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              {en ? 'Back to courses' : 'العودة إلى الدورات'}
            </button>
          </>
        )}
      </div>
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
