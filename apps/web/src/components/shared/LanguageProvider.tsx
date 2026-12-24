'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { direction, languageOf, type Language } from './locale';

const guestKey = 'midad-language:guest';
const accountKey = (id: string) => 'midad-language:user:' + id;
type Owner = { id: string; studentProfile?: { uiLanguage?: string } | null };
type Preferences = {
  language: Language;
  setLanguage: (language: Language) => void;
  bindAccount: (user: Owner | null, academyDefault?: unknown) => void;
};
const Context = createContext<Preferences>({ language: 'ar', setLanguage() {}, bindAccount() {} });

function read(key: string) {
  try {
    return languageOf(localStorage.getItem(key));
  } catch {
    return undefined;
  }
}
function save(key: string, value?: Language) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    /* The current page can still change language without persistence. */
  }
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, update] = useState<Language>('ar');
  const [key, setKey] = useState(guestKey);
  const fallback = useRef<Language>('ar');
  const active = useRef(guestKey);

  const bindAccount = useCallback((user: Owner | null, academyDefault?: unknown) => {
    fallback.current = languageOf(academyDefault) ?? fallback.current;
    const next = user ? accountKey(user.id) : guestKey;
    const guest = read(guestKey);
    const saved = languageOf(user?.studentProfile?.uiLanguage) ?? read(next);
    // Consume an anonymous choice once. It must not become the next family's default.
    if (user) {
      if (saved || guest) save(next, saved ?? guest);
      if (guest) save(guestKey);
    }
    active.current = next;
    setKey(next);
    update(saved ?? guest ?? fallback.current);
  }, []);

  const setLanguage = useCallback(
    (value: Language) => {
      // A late profile save may finish after a child or account switch.
      if (active.current !== key || !languageOf(value)) return;
      save(key, value);
      update(value);
    },
    [key]
  );

  useEffect(() => {
    // Standalone error boundaries and offline pages may never receive /auth/me.
    if (active.current === guestKey) update(read(guestKey) ?? fallback.current);
    function sync(event: StorageEvent) {
      if (event.key === active.current || event.key === null)
        update(read(active.current) ?? fallback.current);
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction(language);
  }, [language]);
  return (
    <Context.Provider value={{ language, setLanguage, bindAccount }}>{children}</Context.Provider>
  );
}

export function useLanguage() {
  const { language, setLanguage, bindAccount } = useContext(Context);
  return {
    language,
    setLanguage,
    bindAccount,
    english: language === 'en',
    dir: direction(language),
    toggleLanguage: () => setLanguage(language === 'ar' ? 'en' : 'ar'),
  };
}
