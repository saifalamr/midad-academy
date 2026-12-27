'use client';
import { useSharedLanguage } from '@/components/shared/useSharedLanguage';
import { useAuth } from '../AuthProvider';
import Image from 'next/image';
import Link from 'next/link';
import './system-states.css';

type Kind = 'forbidden' | 'not-found' | 'error' | 'maintenance' | 'expired' | 'locked';
const copy = {
  forbidden: { code: '', icon: 'gpp_bad', ar: ['غير مصرح بالوصول (403)', 'ليس لديك صلاحية لعرض هذه الصفحة.', 'العودة للرئيسية'], en: ['Access denied (403)', 'You do not have permission to view this page.', 'Go home'], href: '/' },
  'not-found': { code: '404', icon: 'pets', ar: ['الصفحة غير موجودة', 'يبدو أن هذه الصفحة انتقلت إلى جزيرة أخرى. لنعد إلى المسار الصحيح!', 'العودة للرئيسية'], en: ['Page not found', 'This page may have moved. Let’s get back on track!', 'Go home'], href: '/' },
  error: { code: '500', icon: 'dns', ar: ['عطل تقني مؤقت', 'يعمل فريقنا الهندسي على إصلاح المشكلة حالياً. يمكنك المحاولة بعد قليل.', 'تحديث الصفحة'], en: ['Temporary technical issue', 'Please try again in a moment.', 'Retry'], href: '' },
  maintenance: { code: '', icon: 'construction', ar: ['نطوّر المنصة لأجلكم', 'نُجري تحسينات على المنصة. يرجى المحاولة بعد قليل.', 'إعادة المحاولة'], en: ['We’re improving the academy', 'The platform is temporarily unavailable. Please try again shortly.', 'Retry'], href: '' },
  expired: { code: '', icon: 'credit_card_off', ar: ['انتهى الاشتراك', 'جدد الاشتراك لاستئناف الحصص المباشرة والوصول إلى المنهج.', 'عرض الاشتراكات'], en: ['Subscription expired', 'Renew your subscription to continue live lessons and course access.', 'View subscriptions'], href: '/parent/subscriptions' },
  locked: { code: '', icon: 'lock', ar: ['محتوى تعليمي مقفل', 'هذا المحتوى غير متاح بعد. راجع تقدمك أو تواصل مع معلمك.', 'رحلة التعلّم'], en: ['Learning content locked', 'This content is not available yet. Check your progress or contact your teacher.', 'Learning journey'], href: '/student/journey' },
} satisfies Record<Kind, { code: string; icon: string; ar: string[]; en: string[]; href: string }>;

export default function SystemState({ kind, onRetry }: { kind: Kind; onRetry?: () => void }) {
  const english = useSharedLanguage();
  const {user}=useAuth();
  const item = kind==='expired' && user?.role==='STUDENT' ? {
    ...copy.expired,href:'/student/progress',
    en:[copy.expired.en[0],'Ask your parent about renewal. Your progress is saved.','View progress'],
    ar:[copy.expired.ar[0],'اطلب من ولي أمرك مراجعة التجديد. تقدمك محفوظ.','عرض التقدم']
  }:copy[kind];
  const [title, description, action] = english ? item.en : item.ar;
  return <main className="shared-system" dir={english ? 'ltr' : 'rtl'}>
    <section className={`shared-system-card shared-system-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {item.code && <strong className="shared-system-code">{item.code}</strong>}
      {kind === 'not-found' ? <Image width={1024} height={1024} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" className="shared-system-fox" src="/stitch/pet_fox_companion.png" alt={english ? 'Midad fox companion' : 'رفيق مداد'} /> :
        <span className="shared-system-icon material-symbols-outlined" aria-hidden="true">{item.icon}</span>}
      <h1>{title}</h1><p>{description}</p>
      {item.href ? <Link className="shared-system-action" href={item.href}>{action}</Link> :
        <button type="button" className="shared-system-action" onClick={onRetry ?? (() => window.location.reload())}>{action}</button>}
    </section>
  </main>;
}
