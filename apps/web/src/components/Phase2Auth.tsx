'use client';

import MidadLogo from '@/components/MidadLogo';
import Image from 'next/image';
import { useLanguage } from './shared/LanguageProvider';
import { direction, languageLabels, type Language } from './shared/locale';
import Link from 'next/link';
import HomeThemeToggle from './HomeThemeToggle';
import './phase2-auth.css';

export type AuthLanguage = Language;
export const useAuthLanguage = useLanguage;

const validationMessages:Record<string,string>={
 'تكررت المحاولات. انتظر قليلًا ثم أعد المحاولة.':'Too many attempts. Wait a moment and try again.',
 'تكررت محاولات التسجيل. انتظر قليلًا ثم أعد المحاولة.':'Too many registration attempts. Wait a moment and try again.',
 'كلمتا المرور غير متطابقتين.':'Passwords do not match.',
 'هذا البريد مسجل بالفعل. سجّل الدخول أو استعد كلمة المرور.':'This email is already registered. Sign in or reset your password.',
 'بيانات الدخول غير صحيحة. تحقق من البريد الإلكتروني أو اسم المستخدم وكلمة المرور.':'Check your email or username and password.',
 'رابط الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا.':'This reset link is invalid or expired. Request a new link.',
 'تعذر الاتصال بالخادم. حاول مرة أخرى.':'Could not connect to the server. Try again.',
 'تعذر الاتصال. تحقق من اتصالك ثم أعد المحاولة.':'Check your connection and try again.',
};
export function authMessage(value:string,english:boolean,fallback:string){
 return english ? validationMessages[value] ?? fallback : value;
}

export function AuthLogo({ className = '' }: { className?: string }) {
  return <MidadLogo className={`phase2-logo ${className}`} alt="MIDAD Academy — أكاديمية مداد" />;
}

export function AuthSplash() {
  const { language } = useAuthLanguage();
  const en = language === 'en';
  return <main className="phase2-auth phase2-splash" lang={language} dir={direction(language)} role="status" aria-live="polite">
    <div className="phase2-splash-top"><span>{en ? '✦ A safe place for children' : '✦ بيئة آمنة للأطفال'}</span><span dir="ltr">MIDAD</span></div>
    <div className="phase2-splash-center"><AuthLogo /><Image width={951} height={694} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" className="phase2-splash-hero" src="/stitch/hero_mascot_art.png" alt="" /><h1>{en ? 'Welcome to Midad' : 'مرحباً بك في عالم مداد'}</h1><p>{en ? 'Preparing your learning journey…' : 'نجهّز لك عالم الحروف والمغامرات...'}</p></div>
    <div className="phase2-splash-progress"><div className="phase2-splash-track"><span /></div><span>{en ? 'Getting ready' : 'جاري تجهيز تجربتك'}</span></div>
  </main>;
}

export function AuthFrame({
  language, toggleLanguage, kind, children, side,
}: {
  language: AuthLanguage;
  toggleLanguage: () => void;
  kind: 'login' | 'register' | 'recovery';
  children: React.ReactNode;
  side?: React.ReactNode;
}) {
  const en = language === 'en';
  return <div className={`phase2-auth phase2-${kind}`} lang={language} dir={direction(language)}>
    <div className="phase2-form-column">
      <header className="phase2-topbar">
        <Link className="phase2-header-logo" href="/"><AuthLogo /></Link>
        <Link className="phase2-mobile-back" href={kind === 'login' ? '/' : '/login'}>{en ? '← Back' : '→ ' + (kind === 'login' ? 'الرئيسية' : 'تسجيل الدخول')}</Link>
        {kind !== 'login' && <Link className="phase2-desktop-back" href="/login">{en ? '← Back to sign in' : '→ العودة لتسجيل الدخول'}</Link>}
        <div className="phase2-top-actions"><button type="button" className="phase2-language" onClick={toggleLanguage} aria-label={languageLabels[language]}>{en ? 'العربية' : 'EN'}</button><HomeThemeToggle /></div>
      </header>
      {children}
      {kind !== 'register' && <footer className="phase2-copyright">{en ? '© 2026 MIDAD Academy' : '© 2026 أكاديمية مداد • MIDAD Academy'}</footer>}
    </div>
    {side && <aside className={`phase2-side phase2-${kind}-side`}>{side}</aside>}
  </div>;
}

export function AuthField({ label, children, aside }: { label: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return <label className="phase2-field"><span className="phase2-field-label">{label}{aside}</span>{children}</label>;
}

export function AuthNotice({ children }: { children: React.ReactNode }) {
  return <p className="phase2-notice" role="alert">{children}</p>;
}
