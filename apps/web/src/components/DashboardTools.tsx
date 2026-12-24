'use client';
import {useLanguage} from './shared/LanguageProvider';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { dashboardPath, useAuth } from './AuthProvider';
import WorkspaceShell from './WorkspaceShell';
import AcademyLoading from './AcademyLoading';
import SystemState from './shared/SystemState';
import { SharedFeedback } from './shared/SharedFeedback';
export default function DashboardTools({ children }: { children: React.ReactNode }) {
  const {english}=useLanguage();
  const router = useRouter();
  const path = usePathname();
  const { user, status, refresh } = useAuth();
  const area = path.split('/')[1];
  const wrongRole =
    user &&
    ['teacher', 'student', 'parent', 'admin'].includes(area) &&
    user.role.toLowerCase() !== area;
  useEffect(() => {
    if (status === 'ready' && !user) {
      if (path === '/academy')
        sessionStorage.setItem('midad-return-to', location.pathname + location.search);
      router.replace('/login');
    } else if (wrongRole && user) router.replace(dashboardPath(user.role));
  }, [user, status, wrongRole, router, path]);
  if (status === 'maintenance') return <SystemState kind="maintenance" />;
  if (status === 'error' && !user)
    return (
      <main className="midad wrap connection-state">
        <SharedFeedback kind="error" title="تعذر الاتصال بالأكاديمية" description="حسابك محفوظ. أعد المحاولة للمتابعة." action="إعادة المحاولة" translations={{ title: 'Could not connect to the academy', description: 'Your account is safe. Please retry.', action: 'Retry' }} onAction={() => void refresh()} />
      </main>
    );
  if (status === 'loading' || !user || wrongRole)
    return <AcademyLoading message={english?'Opening your workspace…':'جارٍ فتح مساحة عملك…'} />;
  const stitchAdminRoute = path === '/admin';
  const stitchStudentRoute = path === '/student' || path === '/student/parent-return' || path === '/student/journey' || path === '/student/courses' || /^\/student\/courses\/[^/]+$/.test(path) || path === '/student/games' || path.startsWith('/student/games/') || path === '/student/rewards' || path.startsWith('/student/rewards/') || path === '/student/inventory' || path === '/student/ranks' || path === '/student/special-rewards' || path === '/student/store' || path.startsWith('/student/store/') || path === '/student/avatar' || path === '/student/profile/customize' || path.startsWith('/student/pets') || path === '/student/cards' || path.startsWith('/student/cards/') || path === '/student/notifications' || path === '/student/profile' || path === '/student/schedule' || path === '/student/homework' || path === '/student/progress' || path === '/student/achievements' || /^\/student\/celebration\/[^/]+$/.test(path) || /^\/student\/handwriting\/[^/]+$/.test(path) || /^\/student\/homework\/[^/]+$/.test(path) || /^\/student\/lessons\/[^/]+$/.test(path);
  const stitchParentRoute = path === '/parent' || path === '/parent/children' || path.startsWith('/parent/children/') || path.startsWith('/parent/subscriptions') || ['/parent/progress', '/parent/reports', '/parent/attendance', '/parent/homework', '/parent/calendar', '/parent/booking', '/parent/rescheduling', '/parent/payments', '/parent/communication', '/parent/observation', '/parent/controls', '/parent/switch', '/parent/notifications', '/parent/support', '/parent/settings'].includes(path);
  const stitchTeacherRoute = /^\/teacher\/(more|library|games|homework|handwriting|placement|attendance|lesson-report|progress-reports|communication|notifications|security|sessions|writing)(\/|$)/.test(path) || /^\/teacher\/lessons\/[^/]+\/prepare$/.test(path) || path === '/teacher' || path === '/teacher/calendar' || path === '/teacher/courses' || /^\/teacher\/courses\/[^/]+$/.test(path) || path === '/teacher/students' || /^\/teacher\/students\/[^/]+$/.test(path) || /^\/teacher\/students\/[^/]+\/progression$/.test(path);
  return path.includes('/legacy') ? <WorkspaceShell>{children}</WorkspaceShell> : stitchAdminRoute || stitchStudentRoute || stitchParentRoute || stitchTeacherRoute ? <>{children}</> : <WorkspaceShell>{children}</WorkspaceShell>;
}
