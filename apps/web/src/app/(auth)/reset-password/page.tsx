'use client';
import {authMessage} from '@/components/Phase2Auth';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { API_URL } from '@/lib/config';
import { AuthField, AuthFrame, AuthNotice, useAuthLanguage } from '@/components/Phase2Auth';

export default function ResetPassword() {
  const { language, toggleLanguage } = useAuthLanguage();
  const en = language === 'en';
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  useEffect(() => {
    const resetToken = new URLSearchParams(window.location.search).get('token') ?? '';
    setToken(resetToken);
    if (resetToken) window.history.replaceState(window.history.state, '', window.location.pathname);
  }, []);
  return <AuthFrame kind="recovery" language={language} toggleLanguage={toggleLanguage}>
    <main className="phase2-main"><div className="phase2-recovery-icon" aria-hidden="true">↻</div><div className="phase2-heading"><h1>{en ? 'Choose a new password' : 'اختيار كلمة مرور جديدة'}</h1><p>{en ? 'Use the secure recovery link sent to your email.' : 'استخدم رابط الاستعادة الآمن الذي وصلك عبر البريد الإلكتروني.'}</p></div>
      {!token && <AuthNotice>{en ? 'This recovery link is missing or has expired. Request a new one.' : 'رابط الاستعادة غير موجود أو انتهت صلاحيته. اطلب رابطاً جديداً.'}</AuthNotice>}
      <form className="phase2-form" onSubmit={async (e) => {
        e.preventDefault(); setMessage('');
        if (password !== confirmation) { setMessage('كلمتا المرور غير متطابقتين.'); return; }
        setBusy(true);
        try {
          const res = await fetch(`${API_URL}/api/auth/reset-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, password }) });
          setMessage(res.ok ? 'تم تحديث كلمة المرور. يمكنك تسجيل الدخول الآن.' : res.status === 400 ? 'رابط الاستعادة غير صالح أو انتهت صلاحيته. اطلب رابطًا جديدًا.' : res.status === 429 ? 'تكررت المحاولات. انتظر قليلًا ثم أعد المحاولة.' : 'تعذر تحديث كلمة المرور الآن. أعد المحاولة بعد قليل.');
          if (res.ok) { setDone(true); localStorage.removeItem('token'); sessionStorage.removeItem('token'); }
        } catch { setMessage('تعذر الاتصال. تحقق من اتصالك ثم أعد المحاولة.'); }
        finally { setBusy(false); }
      }}><AuthField label={en ? 'New password' : 'كلمة المرور الجديدة'}><input id="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} placeholder={en ? 'At least 10 characters' : '10 أحرف على الأقل'} value={password} onChange={(e) => setPassword(e.target.value)} /></AuthField><AuthField label={en ? 'Confirm password' : 'تأكيد كلمة المرور'}><input id="confirmation" type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} /></AuthField><button className="phase2-primary" type="submit" disabled={busy || done || !token}>{busy ? (en ? 'Updating…' : 'جارٍ التحديث…') : (en ? 'Save new password' : 'حفظ كلمة المرور الجديدة')}</button></form>
      {message && <AuthNotice>{authMessage(message,en,(done ? 'Your password has been updated. You can now sign in.' : 'The password could not be updated. Check the link and try again.'))}</AuthNotice>}
      <div className="phase2-bottom"><Link href={done ? '/login' : '/forgot-password'}>{done ? (en ? 'Sign in with the new password' : 'تسجيل الدخول بكلمة المرور الجديدة') : (en ? 'Request a new link' : 'طلب رابط استعادة جديد')}</Link></div>
    </main>
  </AuthFrame>;
}
