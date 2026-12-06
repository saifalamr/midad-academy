'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PopupNotice } from './FeedbackProvider';
import AcademyLoading from './AcademyLoading';
import { dashboardPath, useAuth } from './AuthProvider';
export default function HomeExperience({ children }: { children: React.ReactNode }) {
  const { user, status, refresh } = useAuth();
  const router = useRouter();
  useEffect(() => { if (user && status === 'ready') router.replace(dashboardPath(user.role)); }, [router, status, user]);
  if (status === 'loading') return <AcademyLoading />;
  if (!user && status === 'error')
    return (
      <main className="midad connection-state">
        <PopupNotice title="تعذر تحميل الحساب">
          <h1>تعذر تحميل حسابك</h1>
          <p>أعد المحاولة للمتابعة، لا تحتاج إلى تسجيل الدخول مجددًا.</p>
          <button className="btn btn-gold" onClick={() => void refresh()}>
            إعادة المحاولة
          </button>
        </PopupNotice>
      </main>
    );
  if (!user) return <>{children}</>;
  return <AcademyLoading />;
}
