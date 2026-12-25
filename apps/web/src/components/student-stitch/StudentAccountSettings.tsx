'use client';
import { useState, type FormEvent } from 'react';
import { API_URL } from '@/lib/config';
import { studentError, useStudentLanguage } from './localization';

function headers() {
  const token = localStorage.getItem('token') || sessionStorage.getItem('token');
  return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

export function StudentAccountSettings({ name, onClose, onSaved }: { name: string; onClose: () => void; onSaved: () => Promise<void> }) {
  const english = useStudentLanguage();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const value = String(new FormData(event.currentTarget).get('name')).trim();
      const response = await fetch(`${API_URL}/api/account/profile`, { method: 'PATCH', headers: headers(), body: JSON.stringify({ name: value }) });
      if (!response.ok) throw new Error((await response.json()).error || 'تعذر حفظ الاسم');
      await onSaved();
      window.dispatchEvent(new Event('midad-auth'));
      setNotice(english ? 'Name saved' : 'حُفظ الاسم');
    } catch (cause) { setError((cause as Error).message); }
    finally { setBusy(false); }
  }
  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const values = new FormData(event.currentTarget);
    const password = String(values.get('password'));
    if (password !== String(values.get('confirm'))) { setError(english ? 'Passwords do not match' : 'كلمتا المرور غير متطابقتين'); setBusy(false); return; }
    try {
      const response = await fetch(`${API_URL}/api/auth/change-password`, { method: 'POST', headers: headers(), body: JSON.stringify({ currentPassword: String(values.get('current')), password }) });
      if (!response.ok) throw new Error((await response.json()).error || 'تعذر تغيير كلمة المرور');
      window.location.replace('/login');
    } catch (cause) { setError((cause as Error).message); setBusy(false); }
  }
  const field = 'w-full min-h-11 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-primary-navy p-2';
  return <div role="dialog" aria-modal="true" aria-label={english ? 'Account settings' : 'إعدادات الحساب'} className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
    <div className="w-full max-w-md max-h-[90vh] overflow-auto bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg flex flex-col gap-gutter-md">
      <div className="flex items-center justify-between gap-2"><h2 className="font-title text-title-lg text-primary-navy">{english ? 'Account settings' : 'إعدادات الحساب'}</h2><button type="button" onClick={onClose} aria-label={english ? 'Close' : 'إغلاق'}>✕</button></div>
      {error && <p role="alert" className="text-red-700">{studentError(error, english)}</p>}{notice && <p role="status">{notice}</p>}
      <form onSubmit={saveName} className="flex flex-col gap-gutter-sm"><label>{english ? 'Name' : 'الاسم'}<input name="name" type="text" required minLength={2} maxLength={100} defaultValue={name} className={field} /></label><button type="submit" disabled={busy} className="min-h-11 px-gutter-lg rounded-full bg-soft-blue text-primary-navy">{english ? 'Save name' : 'حفظ الاسم'}</button></form>
      <form onSubmit={savePassword} className="flex flex-col gap-gutter-sm border-t border-light-outline-variant pt-gutter-md"><h3 className="font-title text-title-md text-primary-navy">{english ? 'Change password' : 'تغيير كلمة المرور'}</h3><label>{english ? 'Current password' : 'كلمة المرور الحالية'}<input name="current" type="password" required autoComplete="current-password" className={field} /></label><label>{english ? 'New password' : 'كلمة المرور الجديدة'}<input name="password" type="password" required minLength={10} autoComplete="new-password" className={field} /></label><label>{english ? 'Confirm password' : 'تأكيد كلمة المرور'}<input name="confirm" type="password" required minLength={10} autoComplete="new-password" className={field} /></label><button type="submit" disabled={busy} className="min-h-11 px-gutter-lg rounded-full bg-primary-gold text-deep-navy">{english ? 'Change password' : 'تغيير كلمة المرور'}</button></form>
    </div>
  </div>;
}
