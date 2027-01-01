'use client';
import { levelLabel } from '../shared/locale';
import {PetSprite,type Accessory} from '../rewards/PetSprite';
import { useLanguage } from '../shared/LanguageProvider';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { API_URL } from '@/lib/config';
import { StudentChrome } from './StudentChrome';
import { StudentAccountSettings } from './StudentAccountSettings';
import { studentFetch, useStudentOverview } from './data';
import { studentText, studentError, localizeStudent } from './localization';
import './student-stitch.css';

type Kind = 'FRAME' | 'TITLE' | 'AVATAR';
type Cosmetic = { id: string; kind: Kind; name: string; imageUrl: string | null };
type Profile = {
  student: { id: string; name: string; level: string; avatarUrl: string | null };
  preferences: { language: 'ar' | 'en'; theme: 'light' | 'dark'; autoSpeak: boolean };
  rewards: { lifetimeXp: number; coins: number; coursePoints: number };
  achievementCount: number;
  cosmetics: Cosmetic[];
  selections: Partial<Record<Kind, string>>;
};
export default function StudentProfileStitch({ security = false }: { security?: boolean }) {
  const { data: overview, error: overviewError, reload: reloadOverview } = useStudentOverview();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAvatars, setShowAvatars] = useState(false);
  const [showTitles, setShowTitles] = useState(false);
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(security);
  const [currentPet, setCurrentPet] = useState<{ accessories?:Accessory[]; name: string | null; definition: { name: string; imageUrl: string } } | null>(null);
  const [parentDelegation, setParentDelegation] = useState(false);
  const { english, language, setLanguage } = useLanguage();
  const load = async () => {
    const response = await studentFetch('/profile');
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'تعذر تحميل الملف');
    setProfile(body.data);
  };
  useEffect(() => { load().catch((reason) => setError(reason.message)); const token = localStorage.getItem('token') ?? sessionStorage.getItem('token'); fetch(`${API_URL}/api/pets/current`, { credentials: 'include', headers: token && token !== 'cookie' ? { Authorization: `Bearer ${token}` } : {} }).then((response) => response.json()).then((body) => setCurrentPet(body.data ?? null)).catch(() => undefined); }, []);
  useEffect(() => { fetch('/api/parent/delegation-status', { credentials: 'include' }).then((response)=>response.json()).then((body)=>setParentDelegation(!!body.data?.active)).catch(()=>undefined); }, []);
  async function updatePreference(key: 'language' | 'theme' | 'autoSpeak', value: string | boolean) {
    setBusy(true); setError('');
    try {
      const response = await studentFetch('/profile/preferences', { method: 'PATCH', body: JSON.stringify({ [key]: value }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'تعذر حفظ الإعداد');
      if (key === 'language') setLanguage(body.data.language);
      if (key === 'theme') { localStorage.setItem('midad-home-theme', value as string); document.documentElement.dataset.midadTheme = value as string; }
      if (key === 'autoSpeak') localStorage.setItem('midad-student-auto-speak', String(value));
      setProfile((old) => old ? { ...old, preferences: body.data } : old);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر حفظ الإعداد'); }
    finally { setBusy(false); }
  }
  async function select(kind: Kind, itemId: string | null) {
    setBusy(true); setError('');
    try {
      const response = await studentFetch(`/profile/cosmetics/${kind}`, { method: 'PATCH', body: JSON.stringify({ itemId }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'تعذر حفظ العنصر');
      await load(); reloadOverview();
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر حفظ العنصر'); }
    finally { setBusy(false); }
  }
  if (!overview) return <main className="student-stitch p-gutter-lg" role="status">{studentError(overviewError, english) || studentText('جارٍ تحميل الملف…', english)}</main>;
  if (!profile) return <StudentChrome data={overview}><main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg" role={error ? 'alert' : 'status'}>{studentError(error, english) || studentText('جارٍ تحميل الملف…', english)}</main></StudentChrome>;
  const selected = (kind: Kind) => profile.cosmetics.find((item) => item.id === profile.selections[kind]);
  const title = selected('TITLE');
  const frame = selected('FRAME');
  const items = (kind: Kind) => profile.cosmetics.filter((item) => item.kind === kind);
  const ui = <StudentChrome data={overview}><main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-xl">
    {error && <p role="alert" className="text-red-700">{studentError(error, english)}</p>}
    <section className="bg-warm-cream dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-primary-gold/25 grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
      <div className="lg:col-span-8 flex flex-col sm:flex-row items-center sm:items-start gap-gutter-lg text-center sm:text-right">
        <div className="relative shrink-0"><div className="w-28 h-28 rounded-full p-1.5 bg-primary-gold shadow-[0_4px_0_#C9810B] relative"><Image width={160} height={160} unoptimized loading="eager" src={profile.student.avatarUrl || '/stitch/student_avatar_zaid.png'} dir="auto" alt={profile.student.name} className="w-full h-full rounded-full object-cover border-2 border-light-surface-container-lowest" />{frame?.imageUrl && <Image width={160} height={160} unoptimized loading="eager" src={frame.imageUrl} alt="" className="absolute inset-0 w-full h-full rounded-full object-contain pointer-events-none" />}</div>
          <button type="button" onClick={() => setShowAvatars((old) => !old)} aria-label="تخصيص الصورة" className="absolute bottom-0 left-0 w-10 h-10 rounded-full bg-primary-navy text-light-on-primary flex items-center justify-center border-2 border-light-surface-container-lowest"><span className="material-symbols-outlined text-[18px]" aria-hidden="true">edit</span></button>
        </div>
        <div className="flex flex-col gap-gutter-xs"><div className="flex flex-wrap items-center justify-center sm:justify-start gap-gutter-sm"><button type="button" onClick={() => setShowTitles((old) => !old)} className="px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm">{title ? `${english ? 'Title' : 'اللقب'}: ${title.name}` : (english ? 'No title selected' : 'لم تختَر لقباً')}</button><span className="px-gutter-md py-gutter-xs rounded-full bg-soft-blue text-primary-navy font-label text-label-sm tabular-nums">{`${english ? 'Level' : 'المستوى'} ${levelLabel(profile.student.level, english)}`}</span></div>
          <Link prefetch={false} data-testid="room-entry" className="inline-flex min-h-11 items-center px-5 rounded-full bg-primary-gold text-deep-navy font-bold" href="/student/room">{english?'My room':'غرفتي'}</Link><h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface"><bdi dir="auto">{profile.student.name}</bdi></h1>
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-gutter-md pt-1 tabular-nums"><span className="font-label text-label-lg text-primary-navy dark:text-dark-on-surface">{profile.rewards.lifetimeXp.toLocaleString(english ? 'en' : 'ar')} XP</span><span className="font-label text-label-lg text-primary-navy dark:text-dark-on-surface">• {profile.achievementCount} {english ? 'badges' : 'وساماً'}</span><span className="font-label text-label-lg text-primary-navy dark:text-dark-on-surface">• {profile.rewards.coins} {english ? 'Midad coins' : 'عملة مداد'}</span></div>
        </div>
      </div>
      <a href={currentPet ? "/student/pets/current" : "/student/pets"} className="lg:col-span-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-high rounded-xl p-gutter-md border border-light-outline-variant/40 flex items-center gap-gutter-md">{currentPet&&<PetSprite src={currentPet.definition.imageUrl} accessory={currentPet.accessories?.find(i=>i.equipped)?.imageUrl}/>}<div className="flex flex-col gap-1"><span className="font-label text-label-sm text-light-secondary">رفيقي الافتراضي</span><p className="font-title text-title-md text-primary-navy dark:text-dark-on-surface">{currentPet?.name || currentPet?.definition.name || "اختر رفيقك"}</p><p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{currentPet ? "زيارة رفيقي" : "اختيار رفيق"}</p></div></a>
    </section>
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
      <div className="lg:col-span-6 bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/50 flex flex-col gap-gutter-md"><div className="flex items-center justify-between gap-gutter-sm"><h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">تخصيص الإطار واللقب</h2><div className="flex gap-gutter-xs"><Link prefetch={false} href="/student/avatar" className="font-label text-label-sm text-primary-navy">الشخصية</Link><Link prefetch={false} href="/student/profile/customize" className="font-label text-label-sm text-primary-navy">الملف</Link></div></div>
        <div className="grid grid-cols-3 gap-gutter-md"><button type="button" disabled={busy} onClick={() => select('FRAME', null)} aria-pressed={!frame} className={`p-gutter-md rounded-xl border-2 flex flex-col items-center gap-gutter-xs ${!frame ? 'bg-pastel-butter border-primary-gold' : 'bg-light-surface-container-low border-light-outline-variant/50'}`}><span className="w-12 h-12 rounded-full border-4 border-primary-gold bg-light-surface-container-lowest" /><span className="font-label text-label-sm text-on-pastel-butter">الإطار الافتراضي</span></button>
          {items('FRAME').map((item) => <button key={item.id} type="button" disabled={busy} onClick={() => select('FRAME', item.id)} aria-pressed={frame?.id === item.id} className={`p-gutter-md rounded-xl border flex flex-col items-center gap-gutter-xs ${frame?.id === item.id ? 'bg-pastel-butter border-2 border-primary-gold' : 'bg-light-surface-container-low border-light-outline-variant/50'}`}><span className="w-12 h-12 rounded-full border-4 border-primary-navy bg-light-surface-container-lowest overflow-hidden">{item.imageUrl && <Image width={160} height={160} unoptimized loading="eager" src={item.imageUrl} alt="" className="w-full h-full object-contain" />}</span><span className="font-label text-label-sm text-primary-navy">{item.name}</span></button>)}
          <Link href="/student/inventory" prefetch={false} className="p-gutter-md rounded-xl bg-light-surface-container border border-light-outline-variant/40 flex flex-col items-center justify-center gap-gutter-xs">
            <span className="material-symbols-outlined text-[28px]" aria-hidden="true">inventory_2</span>
            <span className="font-label text-label-sm">{english ? 'My inventory' : 'مقتنياتي'}</span>
          </Link>
        </div>
        {showTitles && <div className="flex flex-wrap gap-gutter-sm"><button type="button" disabled={busy} onClick={() => select('TITLE', null)} aria-pressed={!title} className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${!title ? 'bg-pastel-butter text-on-pastel-butter' : 'bg-soft-blue text-primary-navy'}`}>دون لقب</button>{items('TITLE').map((item) => <button key={item.id} type="button" disabled={busy} onClick={() => select('TITLE', item.id)} aria-pressed={title?.id === item.id} className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${title?.id === item.id ? 'bg-pastel-butter text-on-pastel-butter' : 'bg-soft-blue text-primary-navy'}`}>{item.name}</button>)}</div>}
        {showAvatars && <div className="flex flex-wrap gap-gutter-sm"><button type="button" disabled={busy} onClick={() => select('AVATAR', null)} className="min-h-10 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">الصورة الافتراضية</button>{items('AVATAR').map((item) => <button key={item.id} type="button" disabled={busy} onClick={() => select('AVATAR', item.id)} aria-pressed={profile.selections.AVATAR === item.id} className="p-1 rounded-full border-2 border-primary-gold"><Image width={48} height={48} unoptimized loading="eager" src={item.imageUrl || '/stitch/student_avatar_zaid.png'} alt={item.name} className="w-12 h-12 rounded-full object-cover" /></button>)}{!items('AVATAR').length && <p>لا توجد صور معتمدة ومملوكة بعد.</p>}</div>}
        {profile.cosmetics.length === 0 && <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">ستظهر العناصر المعتمدة والمملوكة هنا عند توفرها.</p>}
      </div>
      <div className="lg:col-span-6 bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-2xl p-gutter-lg border border-light-outline-variant/50 flex flex-col gap-gutter-md"><div className="relative"><h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">اللغة وسهولة الاستخدام</h2><button type="button" onClick={() => setShowPassword(true)} aria-label="إعدادات الحساب" title="إعدادات الحساب" className="absolute left-0 top-0 w-8 h-8 flex items-center justify-center rounded-full text-primary-navy dark:text-dark-on-surface"><span className="material-symbols-outlined text-[20px]" aria-hidden="true">settings</span></button></div><div className="flex flex-col gap-gutter-sm">
        <div className="p-gutter-md rounded-xl bg-light-surface-container-low flex items-center justify-between gap-gutter-md"><span className="font-label text-label-lg text-primary-navy">لغة الواجهة</span><div className="inline-flex p-1 rounded-full bg-soft-blue"><button type="button" disabled={busy} onClick={() => updatePreference('language', 'ar')} aria-pressed={language === 'ar'} className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${language === 'ar' ? 'bg-light-surface-container-lowest text-primary-navy' : 'text-light-on-surface-variant'}`}>العربية</button><button type="button" disabled={busy} onClick={() => updatePreference('language', 'en')} aria-pressed={language === 'en'} className={`min-h-10 px-gutter-md rounded-full font-label text-label-sm ${language === 'en' ? 'bg-light-surface-container-lowest text-primary-navy' : 'text-light-on-surface-variant'}`}>English</button></div></div>
        <div className="p-gutter-md rounded-xl bg-light-surface-container-low flex items-center justify-between gap-gutter-md"><span className="font-label text-label-lg text-primary-navy">نطق التعليمات تلقائياً</span><button type="button" disabled={busy} onClick={() => updatePreference('autoSpeak', !profile.preferences.autoSpeak)} aria-pressed={profile.preferences.autoSpeak} className={`px-gutter-md py-1 rounded-full font-label text-label-sm ${profile.preferences.autoSpeak ? 'bg-light-success-container text-light-on-success-container' : 'bg-soft-blue text-primary-navy'}`}>{profile.preferences.autoSpeak ? 'مفعّل' : 'معطّل'}</button></div>
        <div className="p-gutter-md rounded-xl bg-light-surface-container-low flex items-center justify-between gap-gutter-md"><span className="font-label text-label-lg text-primary-navy">المظهر الليلي المريح</span><button type="button" disabled={busy} onClick={() => updatePreference('theme', profile.preferences.theme === 'dark' ? 'light' : 'dark')} aria-pressed={profile.preferences.theme === 'dark'} className="px-gutter-md py-1 rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">{profile.preferences.theme === 'dark' ? 'ليلي' : 'نهاري'}</button></div>
      </div></div>
    </section>
    {parentDelegation && <Link prefetch={false} href="/student/parent-return" className="inline-flex items-center justify-center min-h-11 px-gutter-lg rounded-full bg-primary-navy text-light-on-primary font-label text-label-sm self-start">{english?'Return to parent portal':'العودة إلى حساب ولي الأمر'}</Link>}
    {showPassword && <StudentAccountSettings name={profile.student.name} onClose={() => { setShowPassword(false); if (security) router.replace('/student/profile'); }} onSaved={load} />}
  </main></StudentChrome>;
  return localizeStudent(ui, english) as React.ReactElement;
}
