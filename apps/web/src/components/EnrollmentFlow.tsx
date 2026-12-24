'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from './AuthProvider';
import { academyApi, type Child, type Application } from '@/lib/academy-workflow';
import { CatalogShell } from './CourseDiscovery';
import { useAuthLanguage } from './Phase2Auth';

export function useFlowLanguage() { return useAuthLanguage().language === 'en'; }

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
  const [loaded,setLoaded]=useState(false);
  const reload = useCallback(() => academyApi<Application[]>('/academy/applications').then(items=>{setApplications(items);setError('');}).catch(e => setError(e.message)).finally(()=>setLoaded(true)), []);
  useEffect(() => { if (status === 'ready' && user?.role === 'PARENT') reload(); }, [status, user, reload]);
  return { applications, loaded, error, reload, user, status };
}
export function FlowShell({ title, titleEn, eyebrow, eyebrowEn, children, variant = '' }: { title: string; titleEn?: string; eyebrow: string; eyebrowEn?: string; children: React.ReactNode | ((en: boolean) => React.ReactNode); variant?: string }) {
  return <CatalogShell>{en => <main className={`course-discovery-main flow-main ${variant}`}><Link className="course-back" href="/catalog">{en?'← Courses':'→ الدورات'}</Link><div className="course-heading"><div><span className="course-pill">{en&&eyebrowEn?eyebrowEn:eyebrow}</span><h1>{en&&titleEn?titleEn:title}</h1></div></div>{typeof children === 'function' ? children(en) : children}</main>}</CatalogShell>;
}
export function ParentGate({ children }: { children: React.ReactNode }) {
  const { user, status } = useAuth();
  const en = useFlowLanguage();
  useEffect(() => { if (status === 'ready' && !user) sessionStorage.setItem('midad-return-to', location.pathname + location.search); }, [status, user]);
  if (status === 'loading') return <p role="status">{en ? 'Checking your account…' : 'جارٍ التحقق من الحساب…'}</p>;
  if (user?.role !== 'PARENT') return <div className="course-state"><p>{en ? 'Sign in with a parent account to continue.' : 'سجّل الدخول بحساب ولي الأمر للمتابعة.'}</p><Link className="course-primary" href="/login">{en ? 'Sign in' : 'تسجيل الدخول'}</Link></div>;
  return <>{children}</>;
}
