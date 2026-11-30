'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import Icon, { type IconName } from './Icon';
import { dashboardPath, useAuth } from './AuthProvider';
import HomeThemeToggle from './HomeThemeToggle';
import NotificationPopover from './NotificationPopover';
import './workspace-organization.css';
import './role-workspaces.css';
import './student-workspace.css';
import './admin-workspace-reference.css';
export default function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const path = usePathname();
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
        ]
      : user.role === 'PARENT'
        ? [
            {
              title: 'رحلة أبنائك',
              links: [
                { href: '/parent', label: 'ملخص أبنائي', icon: 'dashboard' },
                { href: '/academy', label: 'التسجيل وطلبات الأسرة', icon: 'family' },
                { href: '/parent/homework', label: 'واجبات أبنائي', icon: 'edit' },
                { href: '/courses', label: 'الدورات', icon: 'book' },
              ],
            },
            {
              title: 'التواصل والحساب',
              links: [
                { href: '/parent/notifications', label: 'رسائل واتساب', icon: 'calendar' },
                { href: '/account', label: 'حسابي', icon: 'family' },
              ],
            },
          ]
        : user.role === 'TEACHER'
          ? [
              {
                title: 'حصصك وطلابك',
                links: [
                  { href: '/teacher', label: 'حصصي', icon: 'dashboard' },
                  { href: '/courses', label: 'الدورات والمنهج', icon: 'book' },
                  { href: '/teacher/students', label: 'طلابي', icon: 'graduate' },
                ],
              },
              {
                title: 'التصحيح والتقارير',
                links: [
                  { href: '/teacher/homework', label: 'تصحيح الواجبات', icon: 'edit' },
                  { href: '/teacher/review-answers', label: 'مراجعة الإجابات', icon: 'edit' },
                  { href: '/teacher/reports', label: 'تقارير الحصص', icon: 'calendar' },
                  { href: '/account', label: 'حسابي', icon: 'family' },
                ],
              },
            ]
          : [
              {
                title: 'تعلّمي',
                links: [
                  { href: '/student', label: 'خطوتي التالية', icon: 'dashboard' },
                  { href: '/courses', label: 'دوراتي', icon: 'book' },
                  { href: '/student/homework', label: 'واجباتي', icon: 'edit' },
                ],
              },
              { title: 'الحساب', links: [{ href: '/account', label: 'حسابي', icon: 'family' }] },
            ];
  const linkCurrent = (href: string) => {
    const current = adminLocation || path;
    const [targetPath, query] = href.split('?');
    if (admin && current.startsWith('/admin/sessions/')) return href === '/admin?section=courses';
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
  const navToggle = (
    <button
      type="button"
      className="admin-nav-toggle"
      aria-label={admin ? 'فتح قائمة الإدارة' : 'فتح قائمة الصفحات'}
      aria-controls="workspace-navigation"
      aria-expanded={navOpen}
      onClick={() => setNavOpen((open) => !open)}
    >
      <Icon name={navOpen ? 'close' : 'menu'} />
    </button>
  );
  return (
    <div
      className={`midad workspace-shell workspace-shell--organized${admin ? ' workspace-shell--admin' : ' workspace-shell--role'}${user.role === 'STUDENT' ? ' workspace-shell--student' : ''}`}
      dir="rtl"
    >
      <a className="workspace-skip" href="#workspace-content">
        انتقل إلى المحتوى
      </a>
      <header className="workspace-topbar">
        {!admin && navToggle}
        <Link href="/" className="workspace-brand">
          <Image src="/midad-logo-revised.webp" width={52} height={42} alt="شعار مداد" />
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
      {navOpen && (
        <button
          type="button"
          className="admin-nav-scrim"
          aria-label="إغلاق قائمة الصفحات"
          onClick={() => setNavOpen(false)}
        />
      )}
      <nav
        id="workspace-navigation"
        className={`workspace-nav${navOpen ? ' is-open' : ''}`}
        aria-label={admin ? 'أقسام الإدارة' : 'تنقل مساحة العمل'}
      >
        <>
          <button
            type="button"
            className="admin-nav-close"
            aria-label="إغلاق قائمة الصفحات"
            onClick={() => setNavOpen(false)}
          >
            <Icon name="close" />
          </button>
          {admin && (
            // Full navigation keeps the admin query-state synchronization intact.
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a href="/admin" aria-current={linkCurrent('/admin') ? 'page' : undefined} onClick={() => setNavOpen(false)}>
              <Icon name="dashboard" />
              <span>لوحة الإدارة</span>
            </a>
          )}
          {groups.map((group, index) =>
            admin ? (
              <details className="admin-nav-group" key={group.title}>
                <summary className="admin-nav-label">{group.title}<Icon name="right" size={14} /></summary>
                <div className="admin-nav-items">
                  {group.links.slice(index === 0 ? 1 : 0).map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    aria-current={linkCurrent(link.href) ? 'page' : undefined}
                    onClick={() => setNavOpen(false)}
                  >
                    <Icon name={link.icon} />
                    <span>{link.label}</span>
                  </a>
                  ))}
                </div>
              </details>
            ) : (
              <div className="admin-nav-group" key={group.title}>
                <span className="admin-nav-label">{group.title}</span>
                {group.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-label={user.role === 'STUDENT' ? link.label : undefined}
                    aria-current={linkCurrent(link.href) ? 'page' : undefined}
                    onClick={() => setNavOpen(false)}
                  >
                    <Icon name={link.icon} />
                    <span>{link.label}</span>
                  </Link>
                ))}
              </div>
            )
          )}
          <Link
            href="/"
            className="admin-site-link"
            aria-label={user.role === 'STUDENT' ? 'زيارة الموقع' : undefined}
            onClick={() => setNavOpen(false)}
          >
            <Icon name="academy" />
            <span>زيارة الموقع</span>
          </Link>
        </>
      </nav>
      {admin && (
        <nav className="admin-mobile-dock" aria-label="الوصول السريع للإدارة">
          {[
            { href: '/admin', label: 'لوحة الإدارة', icon: 'dashboard' as const },
            { href: '/academy?view=applications', label: 'طلبات التسجيل', icon: 'family' as const },
            { href: '/admin?section=students', label: 'الطلاب', icon: 'graduate' as const },
            { href: '/admin?section=courses', label: 'الدورات والمواعيد', icon: 'book' as const },
          ].map((link) => (
            <a key={link.href} href={link.href} aria-label={link.label} aria-current={linkCurrent(link.href) ? 'page' : undefined}>
              <Icon name={link.icon} />
            </a>
          ))}
          {navToggle}
        </nav>
      )}
      <div className="workspace-content" id="workspace-content">
        {children}
      </div>
    </div>
  );
}
