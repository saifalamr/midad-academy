'use client';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { homeMessages } from '@/components/homeMessages';
import HomeExperience from '@/components/HomeExperience';
import StitchHomeHeader from '@/components/StitchHomeHeader';
import StitchHomepageSections from '@/components/StitchHomepageSections';
import Link from 'next/link';
import './stitch-home.css';

export default function HomePage() {
  const { language, dir, toggleLanguage } = useLanguage();
  const copy = homeMessages[language];
  return (
    <HomeExperience>
      <div className="stitch-home" dir={dir} lang={language}>
        <StitchHomeHeader />
        <StitchHomepageSections />
        <footer className="stitch-footer">
          <div className="stitch-footer-inner">
            <div className="stitch-footer-grid">
              <div className="stitch-footer-brand">
                <strong>{copy.brand}</strong>
                {language === 'ar' && <span dir="ltr">MIDAD Academy</span>}
                <p>{copy.about}</p>
                <button
                  type="button"
                  onClick={toggleLanguage}
                  className="stitch-footer-language"
                  lang={language === 'ar' ? 'en' : 'ar'}
                >
                  {language === 'ar' ? 'English' : 'العربية'}
                </button>
              </div>
              <nav aria-label={copy.platform}>
                <strong>{copy.platform}</strong>
                <a className="footer-desktop-anchor" href="#benefits">
                  {copy.benefits}
                </a>
                <a className="footer-mobile-anchor" href="#benefits-mobile">
                  {copy.benefits}
                </a>
                <a className="footer-desktop-anchor" href="#courses">
                  {copy.courses}
                </a>
                <a className="footer-mobile-anchor" href="#courses-mobile">
                  {copy.courses}
                </a>
                <a className="footer-desktop-anchor" href="#games">
                  {copy.games}
                </a>
                <a className="footer-mobile-anchor" href="#games-mobile">
                  {copy.games}
                </a>
              </nav>
              <nav aria-label={copy.parents}>
                <strong>{copy.parents}</strong>
                <a className="footer-desktop-anchor" href="#parents">
                  {copy.reports}
                </a>
                <a className="footer-mobile-anchor" href="#parents-mobile">
                  {copy.reports}
                </a>
                <a className="footer-desktop-anchor" href="#faq">
                  {copy.faq}
                </a>
                <a className="footer-mobile-anchor" href="#faq-mobile">
                  {copy.faq}
                </a>
                <Link href="/contact">{copy.placement}</Link>
              </nav>
              <nav aria-label={copy.support}>
                <strong>{copy.support}</strong>
                <Link href="/contact">{copy.contact}</Link>
                <Link href="/help">{copy.help}</Link>
              </nav>
            </div>
            <div className="stitch-footer-bottom">
              <span>{copy.copyright}</span>
              <nav aria-label={copy.legal}>
                <Link href="/privacy">{copy.privacy}</Link>
                <Link href="/terms">{copy.terms}</Link>
              </nav>
            </div>
          </div>
        </footer>
      </div>
    </HomeExperience>
  );
}
