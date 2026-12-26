'use client';

import { useState } from 'react';
import { useAuth } from '../AuthProvider';
import { studentFetch } from '../student-stitch/data';
import { useLanguage } from './LanguageProvider';
import { languageLabels } from './locale';

export default function LanguageSwitcher() {
  const { user } = useAuth();
  const { language, english, setLanguage } = useLanguage();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const next = english ? 'ar' : 'en';

  async function changeLanguage() {
    setFailed(false);
    if (user?.role === 'STUDENT') {
      setSaving(true);
      try {
        const response = await studentFetch('/profile/preferences', {
          method: 'PATCH',
          body: JSON.stringify({ language: next }),
        });
        if (!response.ok || (await response.json()).data?.language !== next) {
          setFailed(true);
          return;
        }
      } catch {
        setFailed(true);
        return;
      } finally {
        setSaving(false);
      }
    }
    setLanguage(next);
  }

  return (
    <>
      <button
        type="button"
        aria-label={languageLabels[language]}
        disabled={saving}
        onClick={changeLanguage}
        className="shrink-0 inline-flex items-center justify-center min-w-9 min-h-11 rounded-full font-label font-bold text-sm hover:underline"
      >
        {next.toUpperCase()}
      </button>
      {failed && (
        <span role="alert" className="absolute top-full bg-light-surface text-light-error p-2">
          {english ? 'Could not save language. Try again.' : 'تعذر حفظ اللغة. حاول مرة أخرى.'}
        </span>
      )}
    </>
  );
}
