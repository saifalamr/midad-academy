'use client';
import {enrollmentError} from '@/lib/enrollment-errors';
import {formatNumber} from '@/components/shared/locale';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { academyApi, type Child } from '@/lib/academy-workflow';
import { CatalogShell, useCatalog } from '@/components/CourseDiscovery';

export default function SelectChildPage() {
  const { user, status } = useAuth();
  const { courses } = useCatalog();
  const [courseId, setCourseId] = useState('');
  const [children, setChildren] = useState<Child[]>([]);
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => { setCourseId(new URLSearchParams(location.search).get('course') || ''); }, []);
  useEffect(() => {
    if (status === 'ready' && !user && /^[a-zA-Z0-9_-]+$/.test(courseId))
      sessionStorage.setItem('midad-return-to', `/select-child?course=${encodeURIComponent(courseId)}`);
  }, [status, user, courseId]);
  useEffect(() => {
    if (status !== 'ready' || user?.role !== 'PARENT') return;
    let active = true;
    academyApi<Child[]>('/academy/children').then(data => { if (active) { setChildren(data); setLoading(false); } }).catch(e => { if (active) { setError(e.message); setLoading(false); } });
    return () => { active = false; };
  }, [user, status]);
  const course = courses.find(c => c.id === courseId);
  return <CatalogShell>{en => <main className="course-discovery-main child-selection"><Link className="course-back" href={courseId ? `/catalog/${encodeURIComponent(courseId)}` : '/catalog'}>{en ? '← Back to course' : '→ العودة للدورة'}</Link><div className="course-heading"><div><span className="course-pill">{en ? 'Enrollment step' : 'خطوة التسجيل'}</span><h1>{en ? 'Choose your child' : 'اختر الطفل'}</h1><p>{course ? `${course.title} · ` : ''}{en ? 'Only children linked to your parent account appear here.' : 'يظهر هنا أبناؤك المرتبطون بحساب ولي الأمر فقط.'}</p></div></div>
    {status === 'loading' && <p role="status">{en ? 'Checking your account…' : 'جارٍ التحقق من حسابك…'}</p>}
    {status === 'ready' && user?.role !== 'PARENT' && <div className="course-state"><p>{en ? 'Sign in with a parent account to continue.' : 'سجّل الدخول بحساب ولي الأمر للمتابعة.'}</p><Link className="course-primary" href="/login">{en ? 'Sign in' : 'تسجيل الدخول'}</Link></div>}
    {user?.role === 'PARENT' && <div className="child-selection-grid"><section className="course-details-section"><h2>{en ? 'Your children' : 'أبناؤك'}</h2>{loading && <p role="status">{en ? 'Loading…' : 'جارٍ التحميل…'}</p>}{error && <p role="alert">{enrollmentError(error,en)}</p>}{children.map(child => <label className={`child-choice${selected===child.id?' selected':''}`} key={child.id}><input type="radio" name="child" value={child.id} checked={selected===child.id} onChange={() => setSelected(child.id)} /><span className="course-avatar">{child.user.name.slice(0,1)}</span><span><strong>{child.user.name}</strong><small>{formatNumber(en?'en':'ar',child.age)} {en ? 'years' : 'سنوات'}</small></span></label>)}{!loading && !children.length && <p>{en ? 'Add your first child to continue.' : 'أضف طفلك الأول للمتابعة.'}</p>}{selected && courseId && <Link className="course-primary" href={`/enrollment?course=${encodeURIComponent(courseId)}&child=${encodeURIComponent(selected)}`}>{en ? 'Continue enrollment' : 'متابعة التسجيل'}</Link>}{!courseId && <Link className="course-secondary" href="/catalog">{en ? 'Choose a course' : 'اختر دورة'}</Link>}</section><section className="course-details-section"><h2>{en ? 'Add a child' : 'إضافة طفل'}</h2><form className="child-create" onSubmit={async e => { e.preventDefault(); setBusy(true); setError(''); try { const created = await academyApi<{id:string}>('/academy/children','POST',{name,age:Number(age)});setChildren(current => [...current,{id:created.id,age:Number(age),level:'',user:{name,username:null}}]);setSelected(created.id);setName('');setAge(''); } catch(e) { setError(e instanceof Error?e.message:(en?'Could not add the child.':'تعذر إضافة الطفل')); } finally {setBusy(false);} }}><label>{en ? 'Child’s name' : 'اسم الطفل'}<input required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)} /></label><label>{en ? 'Age' : 'العمر'}<input type="number" required min={5} max={15} value={age} onChange={e=>setAge(e.target.value)} /></label><button className="course-primary" type="submit" disabled={busy}>{busy ? (en ? 'Adding…' : 'جارٍ الإضافة…') : (en ? 'Add child' : 'إضافة الطفل')}</button></form></section></div>}
  </main>}</CatalogShell>;
}
