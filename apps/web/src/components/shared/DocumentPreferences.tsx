'use client';
import { useEffect } from 'react';
export default function DocumentPreferences() {
  useEffect(() => {
    const sync = () => {
      const english = localStorage.getItem('midad-auth-language') === 'en';
      document.documentElement.lang = english ? 'en' : 'ar';
      document.documentElement.dir = english ? 'ltr' : 'rtl';
    };
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('midad-student-preferences', sync);
    return () => { window.removeEventListener('storage', sync); window.removeEventListener('midad-student-preferences', sync); };
  }, []);
  return null;
}
