'use client';

import { useState } from 'react';
import { useMobileHomepage } from './useMobileHomepage';
import Link from 'next/link';

const links = [
  ['#benefits', 'المزايا'],
  ['#courses', 'الدورات'],
  ['#games', 'الألعاب التفاعلية'],
  ['#parents', 'لأولياء الأمور'],
  ['#faq', 'الأسئلة الشائعة'],
];

export default function StitchHomeHeader() {
  const mobile = useMobileHomepage();
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  function toggleTheme() {
    const next = document.documentElement.dataset.midadTheme !== 'dark';
    document.documentElement.dataset.midadTheme = next ? 'dark' : 'light';
    localStorage.setItem('midad-home-theme', next ? 'dark' : 'light');
    setDark(next);
  }
  return (
    <header className="stitch-header">
      <div className="stitch-header-inner">
        <Link prefetch={false} className="stitch-brand" href="/" aria-label="أكاديمية مداد">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/stitch/midad-logo.png" alt="" />
          <span><strong>أكاديمية مداد</strong><small>MIDAD Academy</small></span>
        </Link>
        <nav className="stitch-nav" aria-label="التنقل الرئيسي">
          {links.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
        </nav>
        <div className="stitch-header-actions">
          <button className="stitch-theme-button" type="button" aria-label="تبديل المظهر" onClick={toggleTheme}>{dark ? '☀' : '☾'}</button>
          <Link className="stitch-login" href="/login">دخول ولي الأمر</Link>
          <Link className="stitch-join" href="/register">ابدأ رحلة طفلك</Link>
          <button className="stitch-menu-button" type="button" aria-label="فتح القائمة" aria-expanded={open} onClick={() => setOpen(!open)}>☰</button>
        </div>
      </div>
      {open && <nav className="stitch-mobile-nav" aria-label="التنقل الرئيسي للجوال">
        {links.map(([href, label]) => <a key={href} href={mobile ? `${href}-mobile` : href} onClick={() => setOpen(false)}>{label}</a>)}
        <button type="button" onClick={toggleTheme}>تبديل المظهر</button>
      </nav>}
    </header>
  );
}
