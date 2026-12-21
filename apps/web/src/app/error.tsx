'use client';
import SystemState from '@/components/shared/SystemState';
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <SystemState kind="error" onRetry={reset} />;
}
