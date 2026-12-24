import type { Metadata } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import './globals.css';
import './theme.css';
import { FeedbackProvider } from '@/components/FeedbackProvider';
import { AuthProvider } from '@/components/AuthProvider';
import { LanguageProvider } from '@/components/shared/LanguageProvider';

export const metadata: Metadata = {
  title: 'Midad Academy — مداد',
  description: 'Live Arabic classes for children aged 5–15',
  applicationName: 'مداد أكاديمي',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'مداد', statusBarStyle: 'default' },
  other: { 'apple-mobile-web-app-capable': 'yes' },
  icons: {
    apple: [{ url: '/apple-touch-icon.png?v=20261009', sizes: '180x180', type: 'image/png' }],
    icon: [
      { url: '/favicon-32.png?v=20261009', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16.png?v=20261009', sizes: '16x16', type: 'image/png' },
    ],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('midad-home-theme');document.documentElement.dataset.midadTheme=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';var l=localStorage.getItem('midad-language:guest')==='en'?'en':'ar';document.documentElement.lang=l;document.documentElement.dir=l==='en'?'ltr':'rtl'}catch(e){document.documentElement.dataset.midadTheme='light';document.documentElement.lang='ar';document.documentElement.dir='rtl'}`,
          }}
        />
      </head>
      <body className="antialiased">
        <LanguageProvider>
          <FeedbackProvider>
            <AuthProvider>{children}</AuthProvider>
          </FeedbackProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
