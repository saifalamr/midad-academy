'use client';

import {languageLabels} from './shared/locale';
import MidadLogo from '@/components/MidadLogo';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { API_URL } from '@/lib/config';
import { useAuthLanguage } from './Phase2Auth';
import HomeThemeToggle from './HomeThemeToggle';
import { useAuth } from './AuthProvider';
import './course-discovery.css';

export type CatalogCourse = {
  id: string; title: string; description: string; month: string | null; ageGroup: string;
  level: string; billingPeriod: string; coverImageUrl: string | null;
  format: string; onlinePaymentEnabled: boolean; bankTransferEnabled: boolean;
  price: number; currency: string; teacherName: string; availableSeats: number;
  teacherAvatarUrl: string | null;
  timeZone: string; sessions: { scheduledAt: string; durationMinutes: number }[];
};
export function useCatalog() {
  const [courses, setCourses] = useState<CatalogCourse[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/api/courses/catalog`, { cache: 'no-store' })
      .then(async r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(j => { if (active) { setCourses(j.data); setState('ready'); } })
      .catch(() => { if (active) setState('error'); });
    return () => { active = false; };
  }, [retry]);
  return { courses, state, retry: () => { setState('loading'); setRetry(n => n + 1); } };
}
export function courseArtwork(course: CatalogCourse) {
  if (course.coverImageUrl) return course.coverImageUrl;
  const name = course.title.trim();
  if (name === 'عالم الحروف والأصوات') return '/stitch/game_world_letters.png';
  if (name === 'القراءة الطلقة وبناء الجمل') return '/stitch/game_world_stories.png';
  if (name === 'العربية للناطقين بغيرها') return '/stitch/game_world_pet.png';
  return null;
}
export function priceLabel(course: CatalogCourse, en: boolean) {
  const amount = new Intl.NumberFormat(en ? 'en' : 'ar', { style: 'currency', currency: course.currency }).format(course.price);
  return `${amount}${course.billingPeriod === 'MONTHLY' ? (en ? ' / month' : ' / شهر') : ''}`;
}
export function CatalogShell({ children }: { children: (en: boolean) => React.ReactNode }) {
  const { language, toggleLanguage } = useAuthLanguage();
  const { user, status } = useAuth();
  const en = language === 'en';
  return <div className="course-discovery" dir={en ? 'ltr' : 'rtl'} lang={language}>
    <header className="course-discovery-header"><div className="course-discovery-header-inner"><Link href="/" aria-label="MIDAD Academy"><MidadLogo alt="" /></Link><nav><Link href="/catalog">{en ? 'Courses' : 'الدورات'}</Link><Link href="/placement">{en ? 'Placement' : 'تحديد المستوى'}</Link><Link href="/#games">{en ? 'Games' : 'عالم الألعاب'}</Link><Link href="/#parents">{en ? 'Parents' : 'لأولياء الأمور'}</Link></nav><div><button type="button" className="course-language" disabled={status==='loading'} aria-label={languageLabels[language]} onClick={toggleLanguage}>{en ? 'العربية' : 'EN'}</button><HomeThemeToggle /><Link className="course-signin" href={user?.role==='PARENT'?'/parent':'/login'}>{user?.role==='PARENT'?(en?'My account':'حسابي'):(en ? 'Sign in' : 'دخول')}</Link><Link className="course-placement" href="/placement">{en ? 'Check placement' : 'حدد مستوى طفلك'}</Link></div></div></header>
    {children(en)}
  </div>;
}
