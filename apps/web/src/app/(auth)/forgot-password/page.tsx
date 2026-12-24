'use client';
import {authMessage} from '@/components/Phase2Auth';

import { useState } from 'react';
import Link from 'next/link';
import { API_URL } from '@/lib/config';
import { AuthField, AuthFrame, AuthNotice, useAuthLanguage } from '@/components/Phase2Auth';

export default function ForgotPassword() {
  const { language, toggleLanguage } = useAuthLanguage();
  const en = language === 'en';
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  return <AuthFrame kind="recovery" language={language} toggleLanguage={toggleLanguage}>
    <main className="phase2-main"><div className="phase2-recovery-icon" aria-hidden="true">↻</div><div className="phase2-heading"><h1>{en ? 'Recover your password' : 'استعادة كلمة المرور'}</h1><p>{en ? 'Enter your email and we’ll send you a secure link to choose a new password.' : 'أدخل بريدك الإلكتروني وسنرسل لك رابطاً آمناً لتعيين كلمة مرور جديدة.'}</p></div>
      <form className="phase2-form" onSubmit={async (e) => {
        e.preventDefault(); setMessage(''); setBusy(true);
        try {
          const res = await fetch(`${API_URL}/api/auth/forgot-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
          setMessage(res.ok ? 'إذا كان البريد مسجلًا، ستصلك رسالة برابط استعادة كلمة المرور.' : res.status === 429 ? 'تكررت المحاولات. انتظر قليلًا ثم أعد المحاولة.' : 'تعذر إرسال طلب الاستعادة الآن. أعد المحاولة بعد قليل.');
        } catch { setMessage('تعذر الاتصال. تحقق من اتصالك ثم أعد المحاولة.'); }
        finally { setBusy(false); }
      }}><AuthField label={en ? 'Email' : 'البريد الإلكتروني'}><input id="email" type="email" autoComplete="email" required placeholder="parent@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></AuthField><button className="phase2-primary" type="submit" disabled={busy}>{busy ? (en ? 'Sending…' : 'جارٍ الإرسال…') : (en ? 'Send recovery link' : 'إرسال رابط الاستعادة')}</button></form>
      {message && <AuthNotice>{authMessage(message,en,(message.startsWith('إذا') ? 'If this email is registered, you will receive a recovery link.' : 'The request could not be completed. Please try again later.'))}</AuthNotice>}
      <div className="phase2-bottom"><Link href="/login">{en ? '← Back to sign in' : '→ العودة لتسجيل الدخول'}</Link></div>
    </main>
  </AuthFrame>;
}
