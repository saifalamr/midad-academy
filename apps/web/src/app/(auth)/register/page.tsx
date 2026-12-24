'use client';
import {authMessage} from '@/components/Phase2Auth';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { API_URL } from '@/lib/config';
import { safeParentReturn } from '@/lib/parent-return';
import { AuthField, AuthFrame, AuthNotice, useAuthLanguage } from '@/components/Phase2Auth';

export default function RegisterPage() {
  const router = useRouter();
  const { language, toggleLanguage } = useAuthLanguage();
  const en = language === 'en';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Midad-Client': 'browser' },
        body: JSON.stringify({ name, email, password, role: 'parent', whatsappPhone, whatsappOptIn }),
      });
      if (!res.ok) {
        setError(res.status === 409
          ? 'هذا البريد مسجل بالفعل. سجّل الدخول أو استعد كلمة المرور.'
          : res.status === 429 ? 'تكررت محاولات التسجيل. انتظر قليلًا ثم أعد المحاولة.'
          : 'تعذر إنشاء الحساب الآن. راجع البيانات ثم أعد المحاولة.');
        return;
      }
      await res.json();
      localStorage.removeItem('token');
      sessionStorage.removeItem('token');
      localStorage.setItem('token', 'cookie');
      window.dispatchEvent(new Event('midad-auth'));
      const pending = sessionStorage.getItem('midad-return-to');
      sessionStorage.removeItem('midad-return-to');
      router.replace(safeParentReturn(pending) ?? '/academy?start=1');
    } catch {
      setError('تعذر الاتصال بالخادم. حاول مرة أخرى.');
    } finally {
      setLoading(false);
    }
  }

  return <AuthFrame kind="register" language={language} toggleLanguage={toggleLanguage} side={<div className="phase2-register-side-content"><div className="phase2-side-copy"><span className="phase2-register-badge">{en ? 'Midad learning journey' : 'رحلة التعلم في مداد'}</span><h2>{en ? 'Everything your child needs in one place' : 'كل ما يحتاجه طفلك في مكان واحد'}</h2></div><div className="phase2-feature"><strong>{en ? 'Find a suitable starting point' : 'تحديد بداية مناسبة'}</strong><span>{en ? 'Explore courses and ask the academy about placement.' : 'استعرض الدورات واستفسر من الأكاديمية عن تحديد المستوى.'}</span></div><div className="phase2-feature"><strong>{en ? 'A parent account' : 'حساب لولي الأمر'}</strong><span>{en ? 'Manage enrollment and follow your child’s progress.' : 'تابع طلب التسجيل وتقدّم طفلك من حسابك.'}</span></div><div className="phase2-feature"><strong>{en ? 'Live learning' : 'حصص مباشرة'}</strong><span>{en ? 'Learn Arabic with a teacher and age-appropriate activities.' : 'تعلّم العربية مع المعلم وأنشطة تناسب الأطفال.'}</span></div></div>}>
    <main className="phase2-main">
      <div className="phase2-heading"><span className="phase2-register-badge">{en ? 'Parent account' : 'الخطوة 1 • حساب ولي الأمر'}</span><h1>{en ? 'Create your account and start your child’s journey' : 'أنشئ حسابك وابدأ رحلة طفلك'}</h1><p>{en ? 'Create a parent account, then choose a course and add your child.' : 'أنشئ حساب ولي الأمر، ثم اختر الدورة وأضف طفلك في طلب التسجيل.'}</p></div>
      {error && <AuthNotice>{authMessage(error,en,'We could not create your account. Check the details or try again.')}</AuthNotice>}
      <form className="phase2-form" onSubmit={handleSubmit}>
        <div className="phase2-grid"><AuthField label={en ? 'Parent’s full name' : 'الاسم الكامل لولي الأمر'}><input id="name" type="text" autoComplete="name" required placeholder={en ? 'Full name' : 'مثال: طارق المنصور'} value={name} onChange={(e) => setName(e.target.value)} /></AuthField><AuthField label={en ? 'Email' : 'البريد الإلكتروني'}><input id="email" type="email" autoComplete="email" required placeholder="parent@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></AuthField></div>
        <div className="phase2-grid"><AuthField label={en ? 'WhatsApp number with country code' : 'رقم واتساب مع مفتاح الدولة'}><input id="whatsappPhone" dir="ltr" type="tel" autoComplete="tel" required pattern="\+[1-9][0-9]{7,14}" placeholder="+9665XXXXXXXX" value={whatsappPhone} onChange={(e) => setWhatsappPhone(e.target.value.replace(/[\s()-]/g, ''))} /><small className="phase2-help">{en ? 'Example: +966 followed by the number without its leading zero.' : 'مثال: +966 ثم الرقم دون صفر البداية.'}</small></AuthField><AuthField label={en ? 'Password' : 'كلمة المرور'}><input id="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} placeholder={en ? 'At least 10 characters' : '10 أحرف على الأقل'} value={password} onChange={(e) => setPassword(e.target.value)} /></AuthField></div>
        <div className="phase2-child-note"><strong>{en ? 'Your child’s details' : 'بيانات الطفل الأول'}</strong>{en ? 'Add your child when you choose a course after creating this account.' : 'تُضاف بيانات الطفل عند اختيار الدورة بعد إنشاء الحساب.'}</div>
        <label className="phase2-check"><input type="checkbox" checked={whatsappOptIn} onChange={(e) => setWhatsappOptIn(e.target.checked)} />{en ? 'I agree to receive class reminders and progress updates on WhatsApp. I can turn these off in notification settings.' : 'أوافق على استلام تذكيرات الحصص وتقارير أبنائي ونتائج واجباتهم عبر واتساب. أقدر أوقفها من إعدادات الإشعارات.'}</label>
        <label className="phase2-check"><input type="checkbox" required />{en ? 'I agree to the ' : 'أوافق على '}<Link href="/terms">{en ? 'Terms' : 'الشروط'}</Link>{en ? ' and ' : ' و'}<Link href="/privacy">{en ? 'Privacy Policy' : 'سياسة الخصوصية'}</Link></label>
        <button className="phase2-primary" type="submit" disabled={loading}>{loading ? (en ? 'Creating your account…' : 'جارٍ تجهيز حسابك…') : (en ? 'Create account and continue' : 'إنشاء الحساب ومتابعة تسجيل الطفل')}</button>
      </form>
      <div className="phase2-bottom">{en ? 'Already have an account? ' : 'لديك حساب بالفعل؟ '}<Link href="/login">{en ? 'Sign in' : 'تسجيل الدخول'}</Link></div>
      <footer className="phase2-register-footer">{en ? 'By creating an account, you agree to our terms and privacy policy.' : 'بإنشائك الحساب فأنت توافق على شروط الاستخدام وسياسة الخصوصية.'}</footer>
    </main>
  </AuthFrame>;
}
