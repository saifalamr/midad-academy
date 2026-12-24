'use client';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { languageLabels } from '@/components/shared/locale';
import Icon from '@/components/Icon';
import Link from 'next/link';

import Navbar from '@/components/Navbar';

export type Info = { title: string; description: string; sections: [string, string][] };
export default function InfoContent({ ar, en }: { ar: Info; en: Info }) {
  const { english, language, dir, toggleLanguage } = useLanguage();
  const page = english ? en : ar;
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;
  return (
    <>
      <Navbar
        homeThemeControl={
          <button
            type="button"
            className="btn btn-outline"
            aria-label={languageLabels[language]}
            onClick={toggleLanguage}
          >
            {english ? 'AR' : 'EN'}
          </button>
        }
      />
      <main dir={dir} className="midad wrap" style={{ maxWidth: 900, padding: '64px 24px' }}>
        <Link href="/" className="link-gold">
          <Icon name="left" /> {english ? 'Home' : 'الرئيسية'}
        </Link>
        <h1 className="sec-h2">{page.title}</h1>
        <p className="sec-sub">{page.description}</p>
        {page.sections.map(([title, body]) => (
          <section key={title} className="card pad" style={{ margin: '20px 0' }}>
            <h2 style={{ fontSize: 22, marginBottom: 12 }}>{title}</h2>
            <p style={{ lineHeight: 1.8 }}>{body}</p>
          </section>
        ))}
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 28 }}>
          <Link className="btn btn-gold" href="/courses">
            {english ? 'Browse courses' : 'تصفّح الدورات'}
          </Link>
          <Link className="btn btn-outline" href="/help">
            {english ? 'Help centre' : 'مركز المساعدة'}
          </Link>
          {email && (
            <a className="btn btn-outline" href={`mailto:${email}`}>
              {english ? 'Email the academy' : 'راسل الأكاديمية بالبريد الإلكتروني'}
            </a>
          )}
        </div>
      </main>
    </>
  );
}
