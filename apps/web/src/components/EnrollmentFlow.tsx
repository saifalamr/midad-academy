'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from './AuthProvider';
import { academyApi, type Child, type Application } from '@/lib/academy-workflow';
import { CatalogShell } from './CourseDiscovery';

export function useFlowParams() {
  const [params, setParams] = useState<URLSearchParams | null>(null);
  useEffect(() => { setParams(new URLSearchParams(location.search)); }, []);
  return params;
}
export function useParentChildren() {
  const { user, status } = useAuth();
  const [children, setChildren] = useState<Child[]>([]);
  const [error, setError] = useState('');
  useEffect(() => { if (status !== 'ready' || user?.role !== 'PARENT') return; academyApi<Child[]>('/academy/children').then(setChildren).catch(e => setError(e.message)); }, [status, user]);
  return { user, status, children, error };
}
export function useApplications() {
  const { user, status } = useAuth();
  const [applications, setApplications] = useState<Application[]>([]);
  const [error, setError] = useState('');
  const reload = () => academyApi<Application[]>('/academy/applications').then(setApplications).catch(e => setError(e.message));
  useEffect(() => { if (status === 'ready' && user?.role === 'PARENT') reload(); }, [status, user]);
  return { applications, error, reload, user, status };
}
export function FlowShell({ title, titleEn, eyebrow, eyebrowEn, children, variant = '' }: { title: string; titleEn?: string; eyebrow: string; eyebrowEn?: string; children: React.ReactNode; variant?: string }) {
  return <CatalogShell>{en => <main className={`course-discovery-main flow-main ${variant}`}><Link className="course-back" href="/catalog">{en?'← Courses':'→ الدورات'}</Link><div className="course-heading"><div><span className="course-pill">{en&&eyebrowEn?eyebrowEn:eyebrow}</span><h1>{en&&titleEn?titleEn:title}</h1></div></div>{children}</main>}</CatalogShell>;
}
export function ParentGate({ children }: { children: React.ReactNode }) {
  const { user, status } = useAuth();
  useEffect(() => { if (status === 'ready' && !user) sessionStorage.setItem('midad-return-to', location.pathname + location.search); }, [status, user]);
  if (status === 'loading') return <p role="status">جارٍ التحقق من الحساب…</p>;
  if (user?.role !== 'PARENT') return <div className="course-state"><p>سجّل الدخول بحساب ولي الأمر للمتابعة.</p><Link className="course-primary" href="/login">تسجيل الدخول</Link></div>;
  return <>{children}</>;
}
