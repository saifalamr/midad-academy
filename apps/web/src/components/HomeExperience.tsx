'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { SharedFeedback } from './shared/SharedFeedback';
import AcademyLoading from './AcademyLoading';
import SystemState from './shared/SystemState';
import { dashboardPath, useAuth } from './AuthProvider';
export default function HomeExperience({ children }: { children: React.ReactNode }) {
  const { user, status, refresh } = useAuth();
  const router = useRouter();
  useEffect(() => { if (user && status === 'ready') router.replace(dashboardPath(user.role)); }, [router, status, user]);
  if (status === 'loading') return <AcademyLoading />;
  if (status === 'maintenance') return <SystemState kind="maintenance" />;
  if (!user && status === 'error')
    return (
      <main className="midad connection-state">
        <SharedFeedback kind="error" title="تعذر تحميل حسابك" description="أعد المحاولة للمتابعة، لا تحتاج إلى تسجيل الدخول مجددًا." action="إعادة المحاولة" translations={{ title: 'Could not load your account', description: 'Please retry. You do not need to sign in again.', action: 'Retry' }} onAction={() => void refresh()} />
      </main>
    );
  if (!user) return <>{children}</>;
  return <AcademyLoading />;
}
