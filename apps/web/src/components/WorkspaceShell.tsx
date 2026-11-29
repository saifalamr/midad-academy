'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import Icon, { type IconName } from './Icon';
import { dashboardPath, useAuth } from './AuthProvider';
import HomeThemeToggle from './HomeThemeToggle';
import NotificationPopover from './NotificationPopover';
import './admin-workspace.css';
export default function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const [adminNavOpen, setAdminNavOpen] = useState(false);
  const [adminLocation, setAdminLocation] = useState('');
  useEffect(() => {
    setAdminNavOpen(false);
  }, [path]);
  useEffect(() => {
    if (!adminNavOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAdminNavOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [adminNavOpen]);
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
  const dashboard = dashboardPath(user.role);
  const links: { href: string; label: string; icon: IconName }[] = [
    { href: '/', label: 'الرئيسية', icon: 'academy' },
    {
      href: dashboard,
      label:
        user.role === 'ADMIN'
          ? 'الإدارة'
          : user.role === 'PARENT'
            ? 'أبنائي'
            : user.role === 'TEACHER'
              ? 'حصصي'
              : 'تعلمي',
      icon: 'calendar',
    },
    {
      href: '/academy',
      label: user.role === 'ADMIN' ? 'الطلبات والمتابعة' : 'التسجيل والمتابعة',
      icon: 'family',
    },
    { href: '/courses', label: 'الدورات', icon: 'book' },
    ...(user.role !== 'ADMIN'
      ? [
          {
            href: `/${user.role.toLowerCase()}/homework`,
            label:
              user.role === 'TEACHER'
                ? 'تصحيح الواجبات'
                : user.role === 'PARENT'
                  ? 'واجبات أبنائي'
                  : 'واجباتي',
            icon: 'edit' as IconName,
          },
        ]
      : []),
    ...(user.role === 'TEACHER'
      ? [
          { href: '/teacher/reports', label: 'تقارير الحصص', icon: 'edit' as IconName },
          { href: '/teacher/students', label: 'الطلاب', icon: 'graduate' as IconName },
          { href: '/teacher/review-answers', label: 'مراجعة الإجابات', icon: 'edit' as IconName },
        ]
      : []),
    ...(user.role === 'ADMIN' || user.role === 'PARENT'
      ? [
          {
            href: `/${user.role.toLowerCase()}/notifications`,
            label: user.role === 'ADMIN' ? 'سجل الرسائل' : 'رسائل واتساب',
            icon: 'calendar' as IconName,
          },
        ]
      : []),
    { href: '/account', label: 'حسابي', icon: 'family' },
  ];
  const mainPaths = [
    '/',
    dashboard,
    user.role === 'TEACHER'
      ? '/teacher/homework'
      : user.role === 'STUDENT'
        ? '/courses'
        : '/academy',
  ];
  const mainLinks = links.filter((link) => mainPaths.includes(link.href));
  const otherLinks = links.filter((link) => !mainPaths.includes(link.href));
  const adminGroups: { title: string; links: { href: string; label: string; icon: IconName }[] }[] =
    [
      {
        title: 'متابعة العمل',
        links: [
          { href: '/admin', label: 'لوحة الإدارة', icon: 'dashboard' },
          { href: '/academy?view=applications', label: 'طلبات التسجيل', icon: 'family' },
          { href: '/academy?view=requests', label: 'طلبات الأسر', icon: 'edit' },
          { href: '/academy?view=schedule', label: 'الحصص والمتابعة', icon: 'calendar' },
        ],
      },
      {
        title: 'الأشخاص والدورات',
        links: [
          { href: '/admin?section=students', label: 'الطلاب', icon: 'graduate' },
          { href: '/admin?section=parents', label: 'أولياء الأمور', icon: 'family' },
          { href: '/admin?section=teachers', label: 'المعلمون', icon: 'edit' },
          { href: '/admin?section=courses', label: 'الدورات والمواعيد', icon: 'book' },
          { href: '/courses', label: 'المنهج والمحتوى', icon: 'book' },
        ],
      },
      {
        title: 'التقارير والإعدادات',
        links: [
          { href: '/academy?view=skills', label: 'تقييم المهارات', icon: 'graduate' },
          { href: '/academy?view=policy', label: 'سياسات الأكاديمية', icon: 'edit' },
          { href: '/academy?view=audit', label: 'سجل التعديلات', icon: 'calendar' },
          { href: '/admin/notifications', label: 'إعدادات التنبيهات', icon: 'calendar' },
          { href: '/account', label: 'حسابي', icon: 'family' },
        ],
      },
    ];
  const adminLinkCurrent = (href: string) => {
    const current = adminLocation || path;
    const [targetPath, query] = href.split('?');
    if (current.startsWith('/admin/sessions/')) return href === '/admin?section=courses';
    if (current.startsWith('/courses/')) return href === '/courses';
    if (current.split('?')[0] !== targetPath) return false;
    if (!query) return !current.includes('?');
    const expected = new URLSearchParams(query);
    const actual = new URLSearchParams(current.split('?')[1] || '');
    return [...expected.entries()].every(([key, value]) => actual.get(key) === value);
  };
  return (
    <div
      className={`midad workspace-shell${admin ? ' workspace-shell--admin' : ''}`}
      dir={admin ? 'rtl' : undefined}
    >
      <a className="workspace-skip" href="#workspace-content">
        انتقل إلى المحتوى
      </a>
      <header className="workspace-topbar">
        {admin && (
          <button
            type="button"
            className="admin-nav-toggle"
            aria-label="فتح قائمة الإدارة"
            aria-controls="admin-workspace-navigation"
            aria-expanded={adminNavOpen}
            onClick={() => setAdminNavOpen((open) => !open)}
          >
            <Icon name={adminNavOpen ? 'close' : 'menu'} />
          </button>
        )}
        <Link href="/" className="workspace-brand">
          <Image src="/midad-logo-transparent.png" width={52} height={42} alt="شعار مداد" />
          <b>
            Midad <span>مداد</span>
          </b>
        </Link>
        <div className="workspace-account">
          <HomeThemeToggle />
          {(user.role === 'ADMIN' || user.role === 'PARENT') && (
            <NotificationPopover userId={user.id} />
          )}
          <span className="workspace-role">
            {user.role === 'ADMIN'
              ? 'الإدارة'
              : user.role === 'TEACHER'
                ? 'المعلّم'
                : user.role === 'PARENT'
                  ? 'ولي الأمر'
                  : 'الطالب'}
          </span>
          <Link href="/account" className="workspace-profile" aria-label="حسابي">
            <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
            <span>{user.name}</span>
          </Link>
          <button
            className="workspace-logout"
            aria-label="Log out · خروج"
            onClick={async () => {
              if (!(await logout())) return;
              router.replace('/login');
            }}
          >
            <Icon name="logout" />
          </button>
        </div>
      </header>
      {admin && adminNavOpen && (
        <button
          type="button"
          className="admin-nav-scrim"
          aria-label="إغلاق قائمة الإدارة"
          onClick={() => setAdminNavOpen(false)}
        />
      )}
      <nav
        id={admin ? 'admin-workspace-navigation' : undefined}
        className={`workspace-nav${admin && adminNavOpen ? ' is-open' : ''}`}
        aria-label={admin ? 'أقسام الإدارة' : 'تنقل مساحة العمل'}
      >
        {admin ? (
          <>
            <button
              type="button"
              className="admin-nav-close"
              aria-label="إغلاق قائمة الإدارة"
              onClick={() => setAdminNavOpen(false)}
            >
              <Icon name="close" />
            </button>
            {adminGroups.map((group) => (
              <div className="admin-nav-group" key={group.title}>
                <span className="admin-nav-label">{group.title}</span>
                {group.links.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    aria-current={adminLinkCurrent(link.href) ? 'page' : undefined}
                    onClick={() => setAdminNavOpen(false)}
                  >
                    <Icon name={link.icon} />
                    <span>{link.label}</span>
                  </a>
                ))}
              </div>
            ))}
            <Link href="/" className="admin-site-link" onClick={() => setAdminNavOpen(false)}>
              <Icon name="academy" />
              <span>زيارة الموقع</span>
            </Link>
          </>
        ) : (
          <>
            {mainLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={path === link.href ? 'page' : undefined}
              >
                <Icon name={link.icon} />
                <span>{link.label}</span>
              </Link>
            ))}
            <details className="workspace-more" key={`${user.role}:${path}`}>
              <summary
                aria-label="المزيد من الصفحات"
                aria-current={otherLinks.some((link) => path === link.href) ? 'page' : undefined}
              >
                <Icon name="family" />
                <span>المزيد</span>
              </summary>
              <div className="workspace-more-links">
                {otherLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={path === link.href ? 'page' : undefined}
                  >
                    <Icon name={link.icon} />
                    <span>{link.label}</span>
                  </Link>
                ))}
              </div>
            </details>
          </>
        )}
      </nav>
      <div className="workspace-content" id="workspace-content">
        {children}
      </div>
    </div>
  );
}
