'use client';

import { useAuth } from '@/components/AuthProvider';
import { AuthSplash } from '@/components/Phase2Auth';

export default function AuthenticationLayout({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  return status === 'loading' ? <AuthSplash /> : children;
}
