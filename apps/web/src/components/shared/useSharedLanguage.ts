'use client';
import { useLanguage } from './LanguageProvider';

export function useSharedLanguage() {
  return useLanguage().english;
}
