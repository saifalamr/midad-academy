'use client';

import { useLanguage } from './shared/LanguageProvider';
import MidadLogo from '@/components/MidadLogo';
import Icon from '@/components/Icon';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from './AuthProvider';
import type { ReactNode } from 'react';

type CurrentUser = { name: string; role: 'TEACHER' | 'STUDENT' | 'PARENT' | 'ADMIN' };

const DASHBOARD_PATH: Record<CurrentUser['role'], string> = {
  TEACHER: '/teacher',
  STUDENT: '/student',
  PARENT: '/parent',
  ADMIN: '/admin',
};

const NAV_LINKS = [
  { href: '/', english: 'Home', label: 'الرئيسية' },
  { href: '/#monthly-courses', english: 'Monthly courses', label: 'الدورات الشهرية' },
];

export default function Navbar({ homeThemeControl }: { homeThemeControl?: ReactNode }) {
  const { english: en } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();

  const { user, status, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  async function handleLogout() {
    if (!(await logout())) return;
    setMenuOpen(false);
    setMobileOpen(false);
    router.push('/');
  }

  const dashboardHref = user ? DASHBOARD_PATH[user.role] : '/login';

  return (
    <header className="midad nav">
      <div className="nav-inner">
        <Link className="brand" href="/">
          <MidadLogo className="logo-full" alt="Midad Academy" />
        </Link>

        <nav className="nav-links">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} className={pathname === link.href ? 'on' : ''} href={link.href}>
              {en ? link.english : link.label}
            </Link>
          ))}
          {user && (
            <Link className={pathname === dashboardHref ? 'on' : ''} href={dashboardHref}>
              {en ? 'My account' : 'حسابي'}
            </Link>
          )}
        </nav>

        <div className="nav-cta">
          {homeThemeControl}
          {user ? (
            <div className="nav-user" ref={menuRef}>
              <button
                className="nav-user-btn"
                aria-expanded={menuOpen}
                aria-label={en ? 'Account menu' : 'قائمة الحساب'}
                onClick={() => setMenuOpen((o) => !o)}
              >
                <span className="avatar" style={{ width: 34, height: 34 }}>
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <span className="name">{user.name}</span>
                <Icon name="right" size={14} />
              </button>
              {menuOpen && (
                <div className="nav-user-menu card">
                  <div className="nu-info">
                    <b>{user.name}</b>
                    <span>
                      {en
                        ? user.role.toLowerCase()
                        : {
                            ADMIN: 'الإدارة',
                            PARENT: 'ولي الأمر',
                            STUDENT: 'طالب',
                            TEACHER: 'معلّم',
                          }[user.role]}
                    </span>
                  </div>
                  <Link href={dashboardHref} onClick={() => setMenuOpen(false)}>
                    <Icon name="dashboard" /> {en ? 'My dashboard' : 'لوحة التحكم'}
                  </Link>
                  <button className="logout" onClick={handleLogout}>
                    <Icon name="logout" /> {en ? 'Sign out' : 'تسجيل الخروج'}
                  </button>
                </div>
              )}
            </div>
          ) : status !== 'ready' ? (
            <span role="status">{en ? 'Loading account…' : 'جارٍ تحميل الحساب…'}</span>
          ) : (
            <>
              <Link className="btn btn-sm btn-outline" href="/login">
                {en ? 'Sign in' : 'تسجيل الدخول'}
              </Link>
              <Link className="btn btn-sm btn-gold" href="/register">
                {en ? 'Create account' : 'إنشاء حساب'}
              </Link>
            </>
          )}
        </div>

        <div className="nav-mobile-language">{homeThemeControl}</div>
        <button
          className="nav-burger"
          aria-label={en ? 'Toggle menu' : 'تبديل القائمة'}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((o) => !o)}
        >
          <span style={{ fontSize: 20 }}>
            {mobileOpen ? (
              <>
                <Icon name="close" />
              </>
            ) : (
              <>
                <Icon name="menu" />
              </>
            )}
          </span>
        </button>
      </div>

      <div className={`nav-mobile${mobileOpen ? ' open' : ''}`}>
        {NAV_LINKS.map((link) => (
          <Link key={link.href} href={link.href} onClick={() => setMobileOpen(false)}>
            {en ? link.english : link.label}
          </Link>
        ))}
        <Link href={dashboardHref} onClick={() => setMobileOpen(false)}>
          {en ? 'My account' : 'حسابي'}
        </Link>

        {user ? (
          <button className="logout" onClick={handleLogout}>
            <Icon name="logout" /> {en ? 'Sign out' : 'تسجيل الخروج'} ({user.name})
          </button>
        ) : status !== 'ready' ? (
          <span role="status">{en ? 'Loading account…' : 'جارٍ تحميل الحساب…'}</span>
        ) : (
          <div className="nm-cta">
            <Link
              className="btn btn-sm btn-outline"
              href="/login"
              onClick={() => setMobileOpen(false)}
            >
              {en ? 'Sign in' : 'تسجيل الدخول'}
            </Link>
            <Link
              className="btn btn-sm btn-gold"
              href="/register"
              onClick={() => setMobileOpen(false)}
            >
              {en ? 'Create account' : 'إنشاء حساب'}
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
