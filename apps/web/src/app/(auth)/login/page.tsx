'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { API_URL } from '@/lib/config';
import { safeParentReturn } from '@/lib/parent-return';
import { AuthField, AuthFrame, AuthLogo, AuthNotice, useAuthLanguage } from '@/components/Phase2Auth';

export default function LoginPage() {
  const router = useRouter();
  const { language, toggleLanguage } = useAuthLanguage();
  const en = language === 'en';
  const [student, setStudent] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Midad-Client': 'browser' },
        body: JSON.stringify({ email, password, remember }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(res.status === 401 || res.status === 403
          ? 'بيانات الدخول غير صحيحة. تحقق من البريد الإلكتروني أو اسم المستخدم وكلمة المرور.'
          : res.status === 429 ? 'تكررت المحاولات. انتظر قليلًا ثم أعد المحاولة.'
          : 'تعذر تسجيل الدخول الآن. أعد المحاولة بعد قليل.');
        return;
      }
      localStorage.removeItem('token');
      sessionStorage.removeItem('token');
      (remember ? localStorage : sessionStorage).setItem('token', 'cookie');
      window.dispatchEvent(new Event('midad-auth'));
      const role: string = json.data.user?.role?.toLowerCase() ?? '';
      if (role === 'admin') router.push('/admin');
      else if (role === 'teacher') router.push('/teacher');
      else if (role === 'parent') {
        const pending = sessionStorage.getItem('midad-return-to');
        sessionStorage.removeItem('midad-return-to');
        router.push(safeParentReturn(pending) ?? '/parent');
      } else router.push('/student');
    } catch {
      setError('تعذر الاتصال بالخادم. حاول مرة أخرى.');
    } finally {
      setLoading(false);
    }
  }

  return <AuthFrame kind="login" language={language} toggleLanguage={toggleLanguage} side={<>
    <img className="phase2-side-hero" src="/stitch/hero_mascot_art.png" alt={en ? 'Midad child and fox mascots' : 'شخصية مداد ورفيقه الثعلب البرتقالي'} />
    <div className="phase2-side-copy"><h2>{en ? 'A daily Arabic adventure awaits' : 'مغامرة عربية يومية تنتظر طفلك'}</h2><p>{en ? 'Live classes, thoughtful games, and progress reports for parents.' : 'حصص مباشرة مع معلمين متخصصين، ألعاب ذكية، وتقارير تقدم أسبوعية تطمئن قلبك.'}</p></div>
  </>}>
    <main className="phase2-main">
      <div className="phase2-heading"><span className="phase2-mobile-title"><AuthLogo /></span><h1 className="phase2-desktop-title">{en ? 'Sign in to Midad' : 'تسجيل الدخول إلى مداد'}</h1><h1 className="phase2-mobile-title">{en ? 'Welcome back' : 'مرحباً بعودتك'}</h1><p>{en ? 'One portal for parents, teachers, and students' : 'بوابة واحدة لولي الأمر والمعلم والطالب'}</p></div>
      <div className="phase2-tablist" role="tablist" aria-label={en ? 'Account type' : 'نوع الحساب'}><button type="button" role="tab" aria-selected={!student} onClick={() => setStudent(false)}>{en ? 'Parent / teacher / admin' : 'ولي الأمر / المعلم / الإدارة'}</button><button type="button" role="tab" aria-selected={student} onClick={() => setStudent(true)}>{en ? 'Student sign in' : 'دخول الطالب'}</button></div>
      {student && <div className="phase2-child-note"><strong>{en ? 'Student account' : 'حساب الطالب'}</strong>{en ? 'Sign in with the student username and password provided by the academy. A four-digit adventure PIN is not available yet.' : 'ادخل باسم المستخدم وكلمة المرور الخاصة بالطالب. رمز المغامرة المكوّن من أربعة أرقام غير متاح بعد.'}</div>}
      {error && <AuthNotice>{en ? 'Sign in failed. Check your details or try again later.' : error}</AuthNotice>}
      <form className="phase2-form" onSubmit={handleSubmit}>
        <AuthField label={student ? (en ? 'Student username' : 'اسم مستخدم الطالب') : (en ? 'Email or username' : 'البريد الإلكتروني أو اسم المستخدم')}><input id="email" type="text" autoComplete="username" required placeholder={student ? (en ? 'Student username' : 'اسم مستخدم الطالب') : 'name@example.com'} value={email} onChange={(e) => setEmail(e.target.value)} /></AuthField>
        <AuthField label={en ? 'Password' : 'كلمة المرور'} aside={<Link href="/forgot-password">{en ? 'Forgot password?' : 'نسيت كلمة المرور؟'}</Link>}><div className="phase2-input-wrap"><input id="password" type={showPw ? 'text' : 'password'} autoComplete="current-password" required placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} /><button className="phase2-eye" type="button" aria-label={showPw ? (en ? 'Hide password' : 'إخفاء كلمة المرور') : (en ? 'Show password' : 'إظهار كلمة المرور')} onClick={() => setShowPw(!showPw)}>{showPw ? '◉' : '◎'}</button></div></AuthField>
        <label className="phase2-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />{en ? 'Remember me on this device' : 'تذكرني على هذا الجهاز'}</label>
        <button className="phase2-primary" type="submit" disabled={loading}>{loading ? (en ? 'Signing in…' : 'جارٍ تسجيل الدخول…') : (en ? 'Sign in' : 'تسجيل الدخول')}</button>
      </form>
      <div className="phase2-bottom">{en ? 'New to Midad? ' : 'جديد في أكاديمية مداد؟ '}<Link href="/register">{en ? 'Create a parent account' : 'أنشئ حساب ولي أمر'}</Link></div>
    </main>
  </AuthFrame>;
}
