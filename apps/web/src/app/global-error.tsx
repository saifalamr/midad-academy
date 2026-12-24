'use client';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource/outfit/700.css';
import { LanguageProvider } from '@/components/shared/LanguageProvider';
import SystemState from '@/components/shared/SystemState';
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="ar" dir="rtl"><body><LanguageProvider><SystemState kind="error" onRetry={reset} /></LanguageProvider></body></html>;
}
