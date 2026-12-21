'use client';
import { useEffect, useState } from 'react';
export function useSharedLanguage() {
  const [english, setEnglish] = useState(false);
  useEffect(() => {
    const sync = () => setEnglish(localStorage.getItem('midad-auth-language') === 'en');
    sync();
    window.addEventListener('midad-student-preferences', sync);
    return () => window.removeEventListener('midad-student-preferences', sync);
  }, []);
  return english;
}
