'use client';
import { PopupNotice } from '@/components/FeedbackProvider';
import Icon from '@/components/Icon';
import { useState } from 'react';
import Link from 'next/link';
import { API_URL } from '@/lib/config';
import Navbar from '@/components/Navbar';
import HomeThemeToggle from '@/components/HomeThemeToggle';
import '../../public-interior.css';
export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="midad public-interior" dir="rtl" lang="ar">
      <Navbar homeThemeControl={<HomeThemeToggle />} />
      <main className="public-content public-content--narrow">
        <Link className="public-back" href="/login">
          <Icon name="left" /> العودة إلى تسجيل الدخول
        </Link>
        <header className="public-intro">
          <span className="public-kicker">الوصول إلى حسابك</span>
          <h1>استعادة كلمة المرور</h1>
          <p>أدخل بريد حسابك وسنرسل رابط الاستعادة إذا كان مسجّلًا لدينا.</p>
        </header>
      <form
        className="public-form-card"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const res = await fetch(`${API_URL}/api/auth/forgot-password`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email }),
            });
            setMessage(res.ok
              ? 'إذا كان البريد مسجلًا، ستصلك رسالة برابط استعادة كلمة المرور.'
              : res.status === 429
                ? 'تكررت المحاولات. انتظر قليلًا ثم أعد المحاولة.'
                : 'تعذر إرسال طلب الاستعادة الآن. أعد المحاولة بعد قليل.');
          } catch {
            setMessage('تعذر الاتصال. تحقق من اتصالك ثم أعد المحاولة.');
          } finally {
            setBusy(false);
          }
        }}
      >
        <label className="field">
          البريد الإلكتروني لحسابك
          <input
            className="input"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <button className="btn btn-gold" disabled={busy}>
          {busy ? 'جارٍ الإرسال…' : 'إرسال رابط الاستعادة'}
        </button>
        {message && <PopupNotice title="رسالة الحساب">{message}</PopupNotice>}
      </form>
      </main>
    </div>
  );
}
