'use client';

import Icon from '@/components/Icon';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import HomeThemeToggle from '@/components/HomeThemeToggle';
import '../../public-interior.css';

export default function PaymentCancelPage() {
  const router = useRouter();

  return (
    <div className="midad public-interior" dir="rtl" lang="ar">
      <Navbar homeThemeControl={<HomeThemeToggle />} />
      <main className="public-content public-content--narrow">
        <div className="public-status-card">
        <Icon name="smile" size={42} />
        <h1>أُلغيت عملية الدفع</h1>
        <p>لم يُخصم أي مبلغ ولم يُسجّل الطفل في الدورة. يمكنك المحاولة مجددًا عندما تكون مستعدًا.</p>
        <div className="public-status-actions">
          <button
            onClick={() => router.push('/courses')}
            className="btn btn-gold"
          >
            العودة إلى الدورات
          </button>
          <button
            onClick={() => router.push('/student')}
            className="btn btn-outline"
          >
            لوحتي
          </button>
        </div>
        </div>
      </main>
    </div>
  );
}
