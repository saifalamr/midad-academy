'use client';
import AccountMenu from '@/components/shared/AccountMenu';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import MidadLogo from '@/components/MidadLogo';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { studentText, useStudentLanguage } from '../student-stitch/localization';
import '../student-stitch/student-stitch.css';
import '../game-city/game-city.css';
const nav = [
  { href: '/student', icon: 'home', ar: 'الرئيسية', en: 'Home', short: 'الرئيسية' },
  { href: '/student/journey', icon: 'map', ar: 'رحلة التعلم', en: 'Journey', short: 'رحلتي' },
  { href: '/student/games', icon: 'sports_esports', ar: 'مدينة الألعاب', en: 'Game City', short: 'الألعاب' },
  { href: '/student/rewards', icon: 'storefront', ar: 'متجر المكافآت', en: 'Rewards', short: 'المتجر' },
  { href: '/student/profile', icon: 'face', ar: 'ملفي', en: 'Profile', short: 'ملفي' },
];
export function RewardsShell({ children, coins, avatarUrl, name, badge }: { children: ReactNode; coins: number; avatarUrl?: string | null; name?: string; badge?: string }) {
  const english = useStudentLanguage();
  return <div className="student-stitch game-city bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased" dir={english ? 'ltr' : 'rtl'} lang={english ? 'en' : 'ar'}><div className="min-h-[1024px] flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">
    <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40"><div className="max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl h-20 flex items-center justify-between gap-gutter-md">
      <div className="flex items-center gap-gutter-sm shrink-0"><Link prefetch={false} href="/student"><MidadLogo alt={studentText('أكاديمية مداد', english)} className="h-11 w-11" /></Link><span className="hidden sm:inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm">{badge || (english ? 'Rewards' : 'المكافآت')}</span></div>
      <nav className="hidden lg:flex items-center gap-gutter-xs" aria-label={english ? 'Student navigation' : 'تنقل الطالب'}>{nav.map((item) => <a key={item.href} href={item.href} aria-current={item.href === '/student/rewards' ? 'page' : undefined} className={'inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full font-label text-label-lg whitespace-nowrap ' + (item.href === '/student/rewards' ? 'bg-soft-blue text-primary-navy' : 'text-primary-navy dark:text-dark-on-surface')}><span className="material-symbols-outlined text-[20px]" aria-hidden="true">{item.icon}</span><span>{english ? item.en : item.ar}</span></a>)}</nav>
      <div className="flex items-center gap-gutter-sm shrink-0"><LanguageSwitcher /><div className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label tabular-nums"><span className="material-symbols-outlined text-[18px] text-light-secondary" aria-hidden="true">monetization_on</span><span className="text-label-sm">{coins.toLocaleString(english ? 'en' : 'ar')} {english ? 'coins' : 'عملة'}</span></div><AccountMenu className="inline-flex items-center p-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant/50">{avatarUrl ? <Image width={36} height={36} unoptimized loading="eager" src={avatarUrl} alt={name || ''} className="w-9 h-9 rounded-full object-cover" /> : <span className="w-9 h-9 rounded-full bg-soft-blue text-primary-navy flex items-center justify-center">{name?.[0] || 'م'}</span>}</AccountMenu></div>
    </div></header>{children}
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest dark:bg-dark-surface-container border-t border-light-outline-variant/50 px-gutter-sm py-gutter-xs" aria-label={english ? 'Student bottom navigation' : 'التنقل السفلي للطالب'}><div className="grid grid-cols-5 gap-gutter-xs items-center">{nav.map((item) => <a key={item.href} href={item.href} aria-current={item.href === '/student/rewards' ? 'page' : undefined} className={'flex flex-col items-center justify-center min-h-12 rounded-md py-1 ' + (item.href === '/student/rewards' ? 'bg-soft-blue text-primary-navy' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant')}><span className="material-symbols-outlined text-[22px]" aria-hidden="true">{item.icon}</span><span className="font-label text-label-sm">{english ? item.en : item.short}</span></a>)}</div></nav>
  </div></div>;
}
