'use client';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import './shared/system-states.css';
export default function AcademyLoading({ message }: { message?: string }) {
  const [english, setEnglish] = useState(false);
  useEffect(() => { setEnglish(localStorage.getItem('midad-auth-language') === 'en'); }, []);
  const label = message ?? (english ? 'Preparing your world of letters...' : 'نجهّز عالم الحروف...');
  return <main className="shared-loading" role="status" aria-label={label} aria-live="polite" dir={english ? 'ltr' : 'rtl'}>
    <section className="shared-loading-card">
      <span className="shared-loading-chip">{english ? 'Loading' : 'شاشة التحميل'}</span>
      <Image loading="eager" src="/stitch/hero_mascot_art.png" width="96" height="96" alt="" />
      <p>{label}</p>
      <div className="shared-loading-track" aria-hidden="true"><span /></div>
    </section>
  </main>;
}
