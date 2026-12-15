'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { AuthSplash } from '@/components/Phase2Auth';

export default function AuthenticationLayout({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const [resolvedOnce, setResolvedOnce] = useState(false);
  useEffect(() => { if (status !== 'loading') setResolvedOnce(true); }, [status]);
  return status === 'loading' && !resolvedOnce ? <AuthSplash /> : children;
}
