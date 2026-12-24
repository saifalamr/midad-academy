'use client';
import {authMessage} from '@/components/Phase2Auth';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import { API_URL } from '@/lib/config';
import { safeParentReturn } from '@/lib/parent-return';
import { PopupNotice } from '@/components/FeedbackProvider';
import { AuthField, AuthFrame, AuthLogo, useAuthLanguage } from '@/components/Phase2Auth';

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
  const [mfaMode, setMfaMode] = useState<'setup' | 'challenge' | null>(null);
  const [mfaSecret, setMfaSecret] = useState('');
  const [mfaUri, setMfaUri] = useState('');
  const [mfaQr, setMfaQr] = useState('');
  const [keyCopied, setKeyCopied] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [mfaDestination, setMfaDestination] = useState('/teacher');
  useEffect(() => {
    if (!mfaUri) return;
    let active = true;
    QRCode.toDataURL(mfaUri, { width: 216, margin: 2, errorCorrectionLevel: 'M' })
      .then((url) => { if (active) setMfaQr(url); })
      .catch(() => { if (active) setMfaQr(''); });
    return () => { active = false; };
  }, [mfaUri]);
  async function copyKey() {
    try { await navigator.clipboard.writeText(mfaSecret); setKeyCopied(true); }
    catch { setError(en ? 'Copy failed. Select the key below to copy it.' : 'تعذر النسخ. حدد المفتاح أدناه وانسخه.'); }
  }
  async function mfaAction(action: 'enroll' | 'confirm' | 'verify') {
    setError(''); setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/auth/mfa/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Midad-Client': 'browser' }, body: JSON.stringify(action === 'enroll' ? {} : { code: mfaCode }) });
      const json = await res.json();
      if (!res.ok) { setError(json.error || 'تعذر التحقق. أعد المحاولة.'); return; }
      if (action === 'enroll') { setMfaSecret(json.data.secret); setMfaUri(json.data.otpauthUrl); setKeyCopied(false); return; }
      localStorage.removeItem('token'); sessionStorage.removeItem('token'); (remember ? localStorage : sessionStorage).setItem('token', 'cookie');
      window.dispatchEvent(new Event('midad-auth'));
      const destination = json.data.user?.role === 'ADMIN' ? '/admin' : '/teacher';
      setMfaDestination(destination);
      if (action === 'confirm') { setRecoveryCodes(json.recoveryCodes); setMfaCode(''); setMfaSecret(''); setMfaUri(''); setMfaQr(''); }
      else router.push(destination);
    } catch { setError('تعذر الاتصال بالخادم. حاول مرة أخرى.'); }
    finally { setLoading(false); }
  }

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
      if (json.data.mfaRequired) { setMfaMode(json.data.mode); return; }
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
    <Image width={951} height={694} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" className="phase2-side-hero" src="/stitch/hero_mascot_art.png" alt={en ? 'Midad child and fox mascots' : 'شخصية مداد ورفيقه الثعلب البرتقالي'} />
    <div className="phase2-side-copy"><h2>{en ? 'A daily Arabic adventure awaits' : 'مغامرة عربية يومية تنتظر طفلك'}</h2><p>{en ? 'Live classes, thoughtful games, and progress reports for parents.' : 'حصص مباشرة مع معلمين متخصصين، ألعاب ذكية، وتقارير تقدم أسبوعية تطمئن قلبك.'}</p></div>
  </>}>
    <main className="phase2-main">
      <div className="phase2-heading"><span className="phase2-mobile-title"><AuthLogo /></span><h1 className="phase2-desktop-title">{en ? 'Sign in to Midad' : 'تسجيل الدخول إلى مداد'}</h1><h1 className="phase2-mobile-title">{en ? 'Welcome back' : 'مرحباً بعودتك'}</h1><p>{en ? 'One portal for parents, teachers, and students' : 'بوابة واحدة لولي الأمر والمعلم والطالب'}</p></div>
      <div className="phase2-tablist" role="tablist" aria-label={en ? 'Account type' : 'نوع الحساب'}><button type="button" role="tab" aria-selected={!student} onClick={() => setStudent(false)}>{en ? 'Parent / teacher / admin' : 'ولي الأمر / المعلم / الإدارة'}</button><button type="button" role="tab" aria-selected={student} onClick={() => setStudent(true)}>{en ? 'Student sign in' : 'دخول الطالب'}</button></div>
      {student && <div className="phase2-child-note"><strong>{en ? 'Student account' : 'حساب الطالب'}</strong>{en ? 'Sign in with the student username and password provided by the academy. A four-digit adventure PIN is not available yet.' : 'ادخل باسم المستخدم وكلمة المرور الخاصة بالطالب. رمز المغامرة المكوّن من أربعة أرقام غير متاح بعد.'}</div>}
      {error && <PopupNotice role="alert">{authMessage(error,en,(mfaMode ? 'Verification failed. Check the code or try again.' : 'Sign in failed. Check your details or try again later.'))}</PopupNotice>}
      {mfaMode ? <div className="phase2-form" aria-label={en ? 'Two-step verification' : 'التحقق بخطوتين'}>
        <h2>{mfaMode === 'setup' ? (en ? 'Set up an authenticator' : 'إعداد تطبيق المصادقة') : (en ? 'Two-step verification' : 'التحقق بخطوتين')}</h2>
        {recoveryCodes.length ? <><p>{en ? 'Save these single-use recovery codes in a safe place. They are shown only once.' : 'احفظ رموز الاستعادة في مكان آمن. تُعرض مرة واحدة فقط ويُستخدم كل رمز مرة واحدة.'}</p><pre className="phase2-recovery-codes" dir="ltr">{recoveryCodes.join('\n')}</pre><button className="phase2-primary" type="button" onClick={() => router.push(mfaDestination)}>{en ? 'I saved the codes — continue' : 'تم حفظ الرموز — المتابعة'}</button></> : <>
          {mfaMode === 'setup' && !mfaSecret && <><p>{en ? 'Use an authenticator app to protect your teacher account. You will scan a QR code and confirm its six-digit code.' : 'استخدم تطبيق مصادقة لحماية حساب المعلم. امسح رمز QR ثم أكد الرمز المكون من ستة أرقام.'}</p><button className="phase2-primary" type="button" disabled={loading} onClick={() => void mfaAction('enroll')}>{en ? 'Start setup' : 'بدء إعداد المصادقة'}</button></>}
          {mfaSecret && <div className="phase2-mfa-setup"><p>{en ? '1. Scan this QR code with your authenticator app.' : '١. امسح رمز QR باستخدام تطبيق المصادقة.'}</p>{mfaQr ? <Image width={216} height={216} unoptimized loading="eager" className="phase2-mfa-qr" src={mfaQr} alt={en ? 'Authenticator setup QR code' : 'رمز QR لإعداد تطبيق المصادقة'} /> : <p role="status">{en ? 'Preparing QR code…' : 'جارٍ تجهيز رمز QR…'}</p>}<p>{en ? '2. If scanning is unavailable, enter this key manually:' : '٢. إذا تعذر المسح، أدخل هذا المفتاح يدويًا:'}</p><div className="phase2-mfa-key"><code dir="ltr">{mfaSecret.match(/.{1,4}/g)?.join(' ')}</code><button type="button" onClick={() => void copyKey()}>{keyCopied ? (en ? 'Copied' : 'تم النسخ') : (en ? 'Copy key' : 'نسخ المفتاح')}</button></div><p>{en ? '3. Enter the current six-digit code from the app to finish setup.' : '٣. أدخل الرمز الحالي المكون من ستة أرقام من التطبيق لإكمال الإعداد.'}</p></div>}
          {(mfaMode === 'challenge' || mfaSecret) && <><AuthField label={en ? 'Authenticator or recovery code' : 'رمز المصادقة أو رمز الاستعادة'}><input value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" /></AuthField><button className="phase2-primary" type="button" disabled={loading || !mfaCode.trim()} onClick={() => void mfaAction(mfaMode === 'setup' ? 'confirm' : 'verify')}>{en ? 'Verify code' : 'تأكيد الرمز'}</button></>}
        </>}
      </div> : <form className="phase2-form" onSubmit={handleSubmit}>
        <AuthField label={student ? (en ? 'Student username' : 'اسم مستخدم الطالب') : (en ? 'Email or username' : 'البريد الإلكتروني أو اسم المستخدم')}><input id="email" type="text" autoComplete="username" required placeholder={student ? (en ? 'Student username' : 'اسم مستخدم الطالب') : 'name@example.com'} value={email} onChange={(e) => setEmail(e.target.value)} /></AuthField>
        <AuthField label={en ? 'Password' : 'كلمة المرور'} aside={<Link href="/forgot-password">{en ? 'Forgot password?' : 'نسيت كلمة المرور؟'}</Link>}><div className="phase2-input-wrap"><input id="password" type={showPw ? 'text' : 'password'} autoComplete="current-password" required placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} /><button className="phase2-eye" type="button" aria-label={showPw ? (en ? 'Hide password' : 'إخفاء كلمة المرور') : (en ? 'Show password' : 'إظهار كلمة المرور')} onClick={() => setShowPw(!showPw)}>{showPw ? '◉' : '◎'}</button></div></AuthField>
        <label className="phase2-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />{en ? 'Remember me on this device' : 'تذكرني على هذا الجهاز'}</label>
        <button className="phase2-primary" type="submit" disabled={loading}>{loading ? (en ? 'Signing in…' : 'جارٍ تسجيل الدخول…') : (en ? 'Sign in' : 'تسجيل الدخول')}</button>
      </form>}
      <div className="phase2-bottom">{en ? 'New to Midad? ' : 'جديد في أكاديمية مداد؟ '}<Link href="/register">{en ? 'Create a parent account' : 'أنشئ حساب ولي أمر'}</Link></div>
    </main>
  </AuthFrame>;
}
