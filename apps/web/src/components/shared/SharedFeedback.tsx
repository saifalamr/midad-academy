'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useSharedLanguage } from './useSharedLanguage';
import './system-states.css';

type FeedbackKind = 'empty' | 'error' | 'success';
const symbols = { empty: 'inbox', error: 'error_outline', success: 'check_circle' };
export function SharedFeedback({ kind, title, description, action, onAction, href, translations }: {
  kind: FeedbackKind; title: string; description?: string; action?: string;
  onAction?: () => void; href?: string;
  translations?: { title: string; description?: string; action?: string };
}) {
  const english = useSharedLanguage();
  const shown = english && translations ? translations : { title, description, action };
  return <section className={`shared-feedback shared-feedback-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
    <span className="shared-feedback-icon material-symbols-outlined" aria-hidden="true">{symbols[kind]}</span>
    <h2>{shown.title}</h2>{shown.description && <p>{shown.description}</p>}
    {shown.action && href && <Link href={href} className="shared-feedback-action">{shown.action}</Link>}
    {shown.action && !href && onAction && <button type="button" className="shared-feedback-action" onClick={onAction}>{shown.action}</button>}
  </section>;
}
export function SharedSkeleton({ children, lines = 2 }: { children?: ReactNode; lines?: number }) {
  const english = useSharedLanguage();
  return <div className="shared-skeleton" role="status" aria-busy="true" aria-label={english ? 'Loading' : 'جارٍ التحميل'}>
    {children ?? <><span className="shared-skeleton-art" />{Array.from({ length: lines }, (_, i) => <span className="shared-skeleton-line" key={i} />)}<span className="shared-skeleton-button" /></>}
  </div>;
}
export function OfflineBanner({ onRetry }: { onRetry?: () => void }) {
  const english = useSharedLanguage();
  return <div className="shared-offline" role="alert">
    <span className="material-symbols-outlined" aria-hidden="true">wifi_off</span>
    <div><strong>{english ? 'You are offline' : 'انقطع الاتصال بالإنترنت'}</strong><p>{english ? 'Check your connection and try again.' : 'تحقق من الشبكة، ثم أعد المحاولة.'}</p></div>
    {onRetry && <button type="button" onClick={onRetry}>{english ? 'Retry' : 'إعادة المحاولة'}</button>}
  </div>;
}
