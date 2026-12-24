'use client';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { homeMessages } from '@/components/homeMessages';

import { languageLabels } from './shared/locale';
import MidadLogo from '@/components/MidadLogo';
import { useState } from 'react';
import { useMobileHomepage } from './useMobileHomepage';
import Link from 'next/link';

const links = [
  ['#benefits', 'benefits'],
  ['#courses', 'courses'],
  ['#games', 'gamesNav'],
  ['#parents', 'parents'],
  ['#faq', 'faq'],
] as const;

export default function StitchHomeHeader() {
  const { language, toggleLanguage } = useLanguage();
  const copy = homeMessages[language];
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
        <Link prefetch={false} className="stitch-brand" href="/" aria-label={copy.brand}>
          <MidadLogo alt="" />
          <span>
            <strong>{copy.brand}</strong>
            {language === 'ar' && <small>MIDAD Academy</small>}
          </span>
        </Link>
        <nav className="stitch-nav" aria-label={copy.primaryNav}>
          {links.map(([href, label]) => (
            <a key={href} href={href}>
              {copy[label]}
            </a>
          ))}
        </nav>
        <div className="stitch-header-actions">
          <button
            className="stitch-language"
            type="button"
            onClick={toggleLanguage}
            aria-label={languageLabels[language]}
          >
            {language === 'ar' ? 'EN' : 'AR'}
          </button>
          <button
            className="stitch-theme-button"
            type="button"
            aria-label={copy.theme}
            onClick={toggleTheme}
          >
            {dark ? '☀' : '☾'}
          </button>
          <Link className="stitch-login" href="/login">
            {copy.login}
          </Link>
          <Link className="stitch-join" href="/register">
            {copy.start}
          </Link>
          <button
            className="stitch-menu-button"
            type="button"
            aria-label={open ? copy.closeMenu : copy.menu}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            ☰
          </button>
        </div>
      </div>
      {open && (
        <nav className="stitch-mobile-nav" aria-label={copy.mobileNav}>
          {links.map(([href, label]) => (
            <a key={href} href={mobile ? `${href}-mobile` : href} onClick={() => setOpen(false)}>
              {copy[label]}
            </a>
          ))}
          <button type="button" onClick={toggleTheme}>
            {copy.theme}
          </button>
        </nav>
      )}
    </header>
  );
}
