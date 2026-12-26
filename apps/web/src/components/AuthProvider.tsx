'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLanguage } from './shared/LanguageProvider';
import { useFeedback } from './FeedbackProvider';
import { API_URL } from '@/lib/config';
// Session-only cookies can change without a token storage event (e.g. child delegation).
const identityEvent = 'midad-session-changed';
export function notifySessionChange() {
  try { localStorage.setItem(identityEvent, crypto.randomUUID()); } catch { /* Same-tab refresh still works. */ }
}
export type Account = {
  id: string;
  name: string;
  avatarUrl?: string | null;
  role: 'TEACHER' | 'STUDENT' | 'PARENT' | 'ADMIN';
};
export const dashboardPath = (role: Account['role']) => `/${role.toLowerCase()}`;
type Auth = {
  user: Account | null;
  status: 'loading' | 'ready' | 'error' | 'maintenance';
  refresh: () => Promise<void>;
  logout: (scope?: 'all') => Promise<boolean>;
};
const Context = createContext<Auth | null>(null);
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { bindAccount, english } = useLanguage();
  const { confirm, notice } = useFeedback();
  const [user, setUser] = useState<Account | null>(null);
  const [status, setStatus] = useState<Auth['status']>('loading');
  const sequence = useRef(0);
  const refresh = useCallback(async () => {
    const revision = ++sequence.current;
    setStatus('loading');
    try {
      const stored = localStorage.getItem('token') ?? sessionStorage.getItem('token');
      if (stored && stored !== 'cookie') {
        const remembered = localStorage.getItem('token') === stored;
        localStorage.removeItem('token');
        sessionStorage.removeItem('token');
        const upgrade = await fetch(`${API_URL}/api/auth/session`, {
          method: 'POST', headers: { Authorization: `Bearer ${stored}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ remember: remembered }),
        });
        if (upgrade.ok) (remembered ? localStorage : sessionStorage).setItem('token', 'cookie');
      }
      const res = await fetch(`${API_URL}/api/auth/me`, {
        cache: 'no-store',
      });
      if (revision !== sequence.current) return;
      let maintenance = false;
      let academyDefault: unknown;
      try {
        const status = await fetch(`${API_URL}/api/system/status`, { cache: 'no-store' });
        if (status.ok) {
          const { data } = await status.json();
          maintenance = Boolean(data?.maintenance);
          academyDefault = data?.defaultLanguage;
        }
      } catch { /* Status is informational. The API enforces maintenance. */ }
      if (revision !== sequence.current) return;
      if (res.status === 401) {
        bindAccount(null, academyDefault);
        localStorage.removeItem('token');
        sessionStorage.removeItem('token');
        setUser(null);
        setStatus('ready');
        return;
      }
      if (res.status === 503) {
        const body = await res.json().catch(() => null);
        if (revision !== sequence.current) return;
        if (body?.code !== 'MAINTENANCE_MODE') throw new Error('Connection failed');
        bindAccount(null, academyDefault);
        setUser(null);
        setStatus('maintenance');
        return;
      }
      if (!res.ok) throw new Error('Connection failed');
      const { data } = await res.json();
      if (revision !== sequence.current) return;
      bindAccount(data, academyDefault);
      if (maintenance && data.role !== 'ADMIN') {
        setUser(data);
        setStatus('maintenance');
        return;
      }
      if (!localStorage.getItem('token') && !sessionStorage.getItem('token'))
        sessionStorage.setItem('token', 'cookie');
      setUser(data);
      setStatus('ready');
    } catch {
      if (revision === sequence.current) setStatus('error');
    }
  }, [bindAccount]);
  const logout = useCallback(async (scope?: 'all') => {
    const all = scope === 'all';
    if (all && user?.role !== 'ADMIN' && user?.role !== 'PARENT') return false;
    const prompt = all
      ? english ? 'Sign out of all devices, including this one?' : 'هل تريد تسجيل الخروج من جميع الأجهزة، بما فيها هذا الجهاز؟'
      : english ? 'Sign out of your account?' : 'هل تريد تسجيل الخروج من حسابك؟';
    if (!(await confirm(prompt, {
      title: english ? 'Confirm sign out' : 'تأكيد تسجيل الخروج',
      confirmLabel: english ? 'Sign out' : 'تسجيل الخروج',
    }))) return false;
    const path = all
      ? user?.role === 'ADMIN' ? '/admin/batch-a/security/logout-all' : '/parent/settings/logout-all'
      : '/auth/logout';
    try {
      const res = await fetch(`${API_URL}/api${path}`, { method: 'POST', credentials: 'include' });
      if (!res.ok) throw new Error('Could not end the session');
    } catch {
      notice('logout-error', english ? 'Could not sign out. Check your connection and retry.' : 'تعذر تسجيل الخروج الآن. تحقق من الاتصال وأعد المحاولة.');
      return false;
    }
    ++sequence.current;
    localStorage.removeItem('token');
    sessionStorage.removeItem('token');
    bindAccount(null);
    setUser(null);
    setStatus('ready');
    window.dispatchEvent(new Event('midad-auth'));
    return true;
  }, [confirm, notice, bindAccount, english, user?.role]);
  useEffect(() => {
    const requests = sequence;
    void refresh();
    const update = () => {
      notifySessionChange();
      void refresh();
    };
    // Drafts saved by an embedded activity also emit storage events in this tab.
    // Only credential changes should revalidate authentication and replace protected views.
    const storageUpdate = (event: StorageEvent) => {
      if (event.key === 'token' || event.key === identityEvent || event.key === null) void refresh();
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) void refresh();
    };
    window.addEventListener('pageshow', restore);
    window.addEventListener('midad-auth', update);
    window.addEventListener('storage', storageUpdate);
    return () => {
      ++requests.current;
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('midad-auth', update);
      window.removeEventListener('storage', storageUpdate);
    };
  }, [refresh]);
  return <Context.Provider value={{ user, status, refresh, logout }}>{children}</Context.Provider>;
}
export function useAuth() {
  const auth = useContext(Context);
  if (!auth) throw new Error('AuthProvider missing');
  return auth;
}
