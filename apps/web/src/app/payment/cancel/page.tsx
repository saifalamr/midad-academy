'use client';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';

import { useLanguage } from '@/components/shared/LanguageProvider';
import Icon from '@/components/Icon';
import { useRouter } from 'next/navigation';

export default function PaymentCancelPage() {
  const { english: en, dir } = useLanguage();
  const router = useRouter();

  return (
    <div dir={dir} className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8 max-w-md w-full text-center">
        <header className="flex justify-end"><LanguageSwitcher /></header>
        <div className="text-5xl mb-3">
          <Icon name="smile" />
        </div>
        <h1 className="text-lg font-bold text-gray-900 mb-1">
          {en ? 'Payment cancelled' : 'أُلغي الدفع'}
        </h1>
        <p className="text-sm text-gray-500 mb-6">
          {en
            ? "No charge was made and you haven't been enrolled. You can try again whenever you're ready."
            : 'لم يُخصم أي مبلغ ولم يتم التسجيل. يمكنك المحاولة مجددًا متى شئت.'}
        </p>
        <div className="flex gap-3">
          <button
            onClick={() => router.push('/courses')}
            className="flex-1 py-2.5 rounded-lg bg-primary-500 text-white text-sm font-semibold hover:bg-primary-600 transition-colors"
          >
            {en ? 'Back to courses' : 'العودة إلى الدورات'}
          </button>
          <button
            onClick={() => router.push('/student')}
            className="flex-1 py-2.5 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
          >
            {en ? 'My dashboard' : 'لوحة التحكم'}
          </button>
        </div>
      </div>
    </div>
  );
}
