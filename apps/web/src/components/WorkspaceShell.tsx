'use client';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useLanguage } from '@/components/shared/LanguageProvider';
import MidadLogo from '@/components/MidadLogo';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import Icon, { type IconName } from './Icon';
import { dashboardPath, useAuth } from './AuthProvider';
import HomeThemeToggle from './HomeThemeToggle';
import NotificationPopover from './NotificationPopover';
import './workspace-organization.css';
import './role-workspaces.css';
export default function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const path = usePathname();
  const { english } = useLanguage();
  const en =
    english &&
    (path === '/academy' ||
      path === '/courses' ||
      (path.startsWith('/courses/') && path.endsWith('/content')) ||
      path.startsWith('/teacher/') ||
      path.startsWith('/admin') ||
      (path === '/account' && (user?.role === 'TEACHER' || user?.role === 'ADMIN')) ||
      path.startsWith('/student') ||
      path.startsWith('/parent'));
  const router = useRouter();
  const [navOpen, setNavOpen] = useState(false);
  const [adminLocation, setAdminLocation] = useState('');
  useEffect(() => {
    setNavOpen(false);
  }, [path]);
  useEffect(() => {
    if (!navOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [navOpen]);
  useEffect(() => {
    const updateLocation = () =>
      setAdminLocation(window.location.pathname + window.location.search);
    updateLocation();
    window.addEventListener('popstate', updateLocation);
    window.addEventListener('midad-admin-location', updateLocation);
    return () => {
      window.removeEventListener('popstate', updateLocation);
      window.removeEventListener('midad-admin-location', updateLocation);
    };
  }, [path]);
  if (!user) return <>{children}</>;
  const admin = user.role === 'ADMIN';
  const groups: { title: string; links: { href: string; label: string; icon: IconName }[] }[] =
    admin
      ? [
          {
            title: en ? 'Operations' : 'متابعة العمل',
            links: [
              { href: '/admin', label: en ? 'Admin dashboard' : 'لوحة الإدارة', icon: 'dashboard' },
              {
                href: '/academy?view=applications',
                label: en ? 'Enrollment requests' : 'طلبات التسجيل',
                icon: 'family',
              },
              {
                href: '/academy?view=requests',
                label: en ? 'Family requests' : 'طلبات الأسر',
                icon: 'edit',
              },
              {
                href: '/academy?view=schedule',
                label: en ? 'Classes and follow-up' : 'الحصص والمتابعة',
                icon: 'calendar',
              },
            ],
          },
          {
            title: en ? 'People and courses' : 'الأشخاص والدورات',
            links: [
              {
                href: '/admin?screen=students',
                label: en ? 'Students' : 'الطلاب',
                icon: 'graduate',
              },
              {
                href: '/admin?screen=parents',
                label: en ? 'Parents' : 'أولياء الأمور',
                icon: 'family',
              },
              { href: '/admin?screen=teachers', label: en ? 'Teachers' : 'المعلمون', icon: 'edit' },
              {
                href: '/admin/legacy?section=courses',
                label: en ? 'Courses and schedules' : 'الدورات والمواعيد',
                icon: 'book',
              },
              {
                href: '/courses',
                label: en ? 'Curriculum and materials' : 'المنهج والمحتوى',
                icon: 'book',
              },
              {
                href: '/admin/game-city',
                label: en ? 'Game authoring' : 'تأليف الألعاب',
                icon: 'book',
              },
            ],
          },
          {
            title: en ? 'Reports and settings' : 'التقارير والإعدادات',
            links: [
              {
                href: '/academy?view=skills',
                label: en ? 'Skills assessment' : 'تقييم المهارات',
                icon: 'graduate',
              },
              {
                href: '/academy?view=policy',
                label: en ? 'Academy policies' : 'سياسات الأكاديمية',
                icon: 'edit',
              },
              {
                href: '/academy?view=audit',
                label: en ? 'Change log' : 'سجل التعديلات',
                icon: 'calendar',
              },
              {
                href: '/admin/notifications',
                label: en ? 'Notification settings' : 'إعدادات التنبيهات',
                icon: 'calendar',
              },
              { href: '/account', label: en ? 'My account' : 'حسابي', icon: 'family' },
            ],
          },
        ]
      : user.role === 'PARENT'
        ? [
            {
              title: en ? 'Your children’s journey' : 'رحلة أبنائك',
              links: [
                { href: '/parent', label: en ? 'My children' : 'ملخص أبنائي', icon: 'dashboard' },
                {
                  href: '/academy',
                  label: en ? 'Enrollment and family requests' : 'التسجيل وطلبات الأسرة',
                  icon: 'family',
                },
                {
                  href: '/parent/homework',
                  label: en ? 'My children’s homework' : 'واجبات أبنائي',
                  icon: 'edit',
                },
                { href: '/courses', label: en ? 'Courses' : 'الدورات', icon: 'book' },
              ],
            },
            {
              title: en ? 'Contact and account' : 'التواصل والحساب',
              links: [
                {
                  href: '/parent/notifications',
                  label: en ? 'WhatsApp messages' : 'رسائل واتساب',
                  icon: 'calendar',
                },
                { href: '/account', label: en ? 'My account' : 'حسابي', icon: 'family' },
              ],
            },
          ]
        : user.role === 'TEACHER'
          ? [
              {
                title: en ? 'Classes and students' : 'حصصك وطلابك',
                links: [
                  { href: '/teacher', label: en ? 'My classes' : 'حصصي', icon: 'dashboard' },
                  {
                    href: '/courses',
                    label: en ? 'Courses and curriculum' : 'الدورات والمنهج',
                    icon: 'book',
                  },
                  {
                    href: '/teacher/students',
                    label: en ? 'My students' : 'طلابي',
                    icon: 'graduate',
                  },
                ],
              },
              {
                title: en ? 'Grading and reports' : 'التصحيح والتقارير',
                links: [
                  {
                    href: '/teacher/homework',
                    label: en ? 'Grade homework' : 'تصحيح الواجبات',
                    icon: 'edit',
                  },
                  {
                    href: '/teacher/review-answers',
                    label: en ? 'Review answers' : 'مراجعة الإجابات',
                    icon: 'edit',
                  },
                  {
                    href: '/teacher/reports',
                    label: en ? 'Lesson reports' : 'تقارير الحصص',
                    icon: 'calendar',
                  },
                  { href: '/account', label: en ? 'My account' : 'حسابي', icon: 'family' },
                ],
              },
            ]
          : [
              {
                title: en ? 'My learning' : 'تعلّمي',
                links: [
                  {
                    href: '/student',
                    label: en ? 'My next step' : 'خطوتي التالية',
                    icon: 'dashboard',
                  },
                  { href: '/courses', label: en ? 'My courses' : 'دوراتي', icon: 'book' },
                  {
                    href: '/student/homework',
                    label: en ? 'My homework' : 'واجباتي',
                    icon: 'edit',
                  },
                ],
              },
              {
                title: en ? 'Account' : 'الحساب',
                links: [{ href: '/account', label: en ? 'My account' : 'حسابي', icon: 'family' }],
              },
            ];
  const linkCurrent = (href: string) => {
    const current = adminLocation || path;
    const [targetPath, query] = href.split('?');
    if (admin && current.startsWith('/admin/sessions/'))
      return href === '/admin/legacy?section=courses';
    if (current.startsWith('/courses/')) return href === '/courses';
    if (current.startsWith('/classroom/')) return href === dashboardPath(user.role);
    if (
      (current.startsWith('/sessions/') || current.startsWith('/teacher/sessions/')) &&
      user.role === 'TEACHER'
    )
      return href === '/teacher';
    if (current.startsWith('/writing/') && user.role === 'STUDENT')
      return href === '/student/homework';
    if (targetPath.endsWith('/homework') && current.startsWith(`${targetPath}/`)) return true;
    if (current.split('?')[0] !== targetPath) return false;
    if (!query) return !admin || !current.includes('?');
    const expected = new URLSearchParams(query);
    const actual = new URLSearchParams(current.split('?')[1] || '');
    return [...expected.entries()].every(([key, value]) => actual.get(key) === value);
  };
  return (
    <div
      className={`midad workspace-shell workspace-shell--organized${admin ? ' workspace-shell--admin' : ' workspace-shell--role'}`}
      dir={en ? 'ltr' : 'rtl'}
    >
      <a className="workspace-skip" href="#workspace-content">
        {en ? 'Skip to content' : 'انتقل إلى المحتوى'}
      </a>
      <header className="workspace-topbar">
        <button
          type="button"
          className="admin-nav-toggle"
          aria-label={
            admin
              ? en
                ? 'Open admin menu'
                : 'فتح قائمة الإدارة'
              : en
                ? 'Open page menu'
                : 'فتح قائمة الصفحات'
          }
          aria-controls="workspace-navigation"
          aria-expanded={navOpen}
          onClick={() => setNavOpen((open) => !open)}
        >
          <Icon name={navOpen ? 'close' : 'menu'} />
        </button>
        <Link href="/" className="workspace-brand">
          <MidadLogo alt={en ? 'Midad logo' : 'شعار مداد'} />
          <b>
            Midad <span>مداد</span>
          </b>
        </Link>
        <div className="workspace-account">
          <LanguageSwitcher />
          <HomeThemeToggle />
          {(user.role === 'ADMIN' || user.role === 'PARENT') && (
            <NotificationPopover english={en} userId={user.id} />
          )}
          <span className="workspace-role">
            {user.role === 'ADMIN'
              ? en
                ? 'Administration'
                : 'الإدارة'
              : user.role === 'TEACHER'
                ? en
                  ? 'Teacher'
                  : 'المعلّم'
                : user.role === 'PARENT'
                  ? en
                    ? 'Parent'
                    : 'ولي الأمر'
                  : en
                    ? 'Student'
                    : 'الطالب'}
          </span>
          <Link
            href="/account"
            className="workspace-profile"
            aria-label={en ? 'My account' : 'حسابي'}
          >
            <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
            <span>{user.name}</span>
          </Link>
          <button
            className="workspace-logout"
            aria-label={en ? 'Log out' : 'Log out · خروج'}
            onClick={async () => {
              if (!(await logout())) return;
              router.replace('/login');
            }}
          >
            <Icon name="logout" />
          </button>
        </div>
      </header>
      {navOpen && (
        <button
          type="button"
          className="admin-nav-scrim"
          aria-label={en ? 'Close page menu' : 'إغلاق قائمة الصفحات'}
          onClick={() => setNavOpen(false)}
        />
      )}
      <nav
        id="workspace-navigation"
        className={`workspace-nav${navOpen ? ' is-open' : ''}`}
        aria-label={
          admin
            ? en
              ? 'Admin sections'
              : 'أقسام الإدارة'
            : en
              ? 'Workspace navigation'
              : 'تنقل مساحة العمل'
        }
      >
        <>
          <button
            type="button"
            className="admin-nav-close"
            aria-label={en ? 'Close page menu' : 'إغلاق قائمة الصفحات'}
            onClick={() => setNavOpen(false)}
          >
            <Icon name="close" />
          </button>
          {groups.map((group) => (
            <div className="admin-nav-group" key={group.title}>
              <span className="admin-nav-label">{group.title}</span>
              {group.links.map((link) =>
                admin ? (
                  <a
                    key={link.href}
                    href={link.href}
                    aria-current={linkCurrent(link.href) ? 'page' : undefined}
                    onClick={() => setNavOpen(false)}
                  >
                    <Icon name={link.icon} />
                    <span>{link.label}</span>
                  </a>
                ) : (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={linkCurrent(link.href) ? 'page' : undefined}
                    onClick={() => setNavOpen(false)}
                  >
                    <Icon name={link.icon} />
                    <span>{link.label}</span>
                  </Link>
                )
              )}
            </div>
          ))}
          <Link href="/" className="admin-site-link" onClick={() => setNavOpen(false)}>
            <Icon name="academy" />
            <span>{en ? 'Visit website' : 'زيارة الموقع'}</span>
          </Link>
        </>
      </nav>
      <div className="workspace-content" id="workspace-content">
        {children}
      </div>
    </div>
  );
}
