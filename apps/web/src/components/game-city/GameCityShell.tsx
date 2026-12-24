'use client';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useStudentLanguage } from '../student-stitch/localization';
import type { Catalog } from './data';
import '../student-stitch/student-stitch.css';
import './game-city.css';

const nav = [
  { href: '/student', icon: 'home', ar: 'الرئيسية', en: 'Home' },
  { href: '/student/journey', icon: 'map', ar: 'رحلة التعلم', en: 'Learning Journey' },
  { href: '/student/games', icon: 'sports_esports', ar: 'مدينة الألعاب', en: 'Game City' },
  { href: '/student/store', icon: 'storefront', ar: 'متجر المكافآت', en: 'Rewards Store' },
  { href: '/student/profile', icon: 'face', ar: 'ملفي', en: 'My Profile' },
];
export function GameCityShell({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  const english = useStudentLanguage();
  return <div className="student-stitch game-city bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased" dir={english ? 'ltr' : 'rtl'} lang={english ? 'en' : 'ar'}><div className="min-h-[1024px] flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">
    <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
      <div className="max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl h-20 flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm shrink-0">
          <Link prefetch={false} href="/student" className="flex items-center gap-gutter-sm"><Image width={1049} height={667} sizes="44px" loading="eager" src="/stitch/midad-logo.png" alt="أكاديمية مداد" className="h-11 w-11 object-contain rounded-sm bg-light-surface-container-lowest p-2" /></Link>
          <span className="hidden sm:inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm">{english ? 'Game City' : 'مدينة الألعاب'}</span>
        </div>
        <nav className="hidden lg:flex items-center gap-gutter-xs" aria-label={english ? 'Student navigation' : 'تنقل الطالب'}>{nav.map((item) => <a key={item.href} href={item.href} aria-current={item.href === '/student/games' ? 'page' : undefined} className={`inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full font-label text-label-lg whitespace-nowrap ${item.href === '/student/games' ? 'bg-soft-blue text-primary-navy' : 'text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60'}`}><span className="material-symbols-outlined text-[20px]" aria-hidden="true">{item.icon}</span><span>{english ? item.en : item.ar}</span></a>)}</nav>
        <div className="flex items-center gap-gutter-sm shrink-0">
          <div className="hidden sm:inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-peach text-on-pastel-peach font-label tabular-nums"><span className="material-symbols-outlined text-[18px]" aria-hidden="true">military_tech</span><span className="text-label-sm">{english ? catalog.student.level : ({ beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' } as Record<string, string>)[catalog.student.level.toLowerCase()] || catalog.student.level}</span></div>
          <div className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label tabular-nums"><span className="material-symbols-outlined text-[18px] text-light-secondary" aria-hidden="true">monetization_on</span><span className="text-label-sm">{catalog.student.coins.toLocaleString(english ? 'en' : 'ar')}</span></div>
          <Link prefetch={false} href="/student/profile" className="inline-flex items-center p-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant/50">{catalog.student.avatarUrl ? <Image width={36} height={36} unoptimized loading="eager" src={catalog.student.avatarUrl} alt={catalog.student.name} className="w-9 h-9 rounded-full object-cover" /> : <span className="w-9 h-9 rounded-full bg-soft-blue text-primary-navy flex items-center justify-center">{catalog.student.name[0]}</span>}</Link>
        </div>
      </div>
    </header>
    {children}
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest dark:bg-dark-surface-container border-t border-light-outline-variant/50 px-gutter-sm py-gutter-xs" aria-label={english ? 'Student bottom navigation' : 'التنقل السفلي للطالب'}><div className="grid grid-cols-5 gap-gutter-xs items-center">{nav.map((item) => <a key={item.href} href={item.href} aria-current={item.href === '/student/games' ? 'page' : undefined} className={`flex flex-col items-center justify-center min-h-12 rounded-md py-1 ${item.href === '/student/games' ? 'bg-soft-blue text-primary-navy' : 'text-light-on-surface-variant'}`}><span className="material-symbols-outlined text-[22px]" aria-hidden="true">{item.icon}</span><span className="font-label text-label-sm">{english ? item.en : item.href === '/student/journey' ? 'رحلتي' : item.href === '/student/games' ? 'الألعاب' : item.href === '/student/store' ? 'المتجر' : item.ar}</span></a>)}</div></nav>
  </div></div>;
}
