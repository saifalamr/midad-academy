'use client';
import Image from 'next/image';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { StudentChrome } from './StudentChrome';
import { studentFetch, useStudentOverview } from './data';
import { studentText, studentError, localizeStudent, useStudentLanguage } from './localization';
import './student-stitch.css';

type Notice = { id: string; title: string; body: string; href: string | null; readAt: string | null; createdAt: string };
const safeHref = (value: string | null) => value && /^\/(?!\/)[^\\\r\n]*$/.test(value) ? value : null;
export default function StudentNotificationsStitch() {
  const router = useRouter();
  const { data: overview, error: overviewError } = useStudentOverview();
  const [items, setItems] = useState<Notice[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const english = useStudentLanguage();
  useEffect(() => { studentFetch('/notifications').then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.error || 'تعذر تحميل الإشعارات'); setItems(body.data); }).catch((reason) => setError(reason.message)); }, []);
  async function read(item: Notice, navigate = false) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      if (!item.readAt) {
        const response = await studentFetch(`/notifications/${item.id}/read`, { method: 'PATCH' });
        if (!response.ok) throw new Error((await response.json()).error || 'تعذر تحديث الإشعار');
        setItems((old) => old?.map((entry) => entry.id === item.id ? { ...entry, readAt: new Date().toISOString() } : entry) ?? null);
      }
      const href = safeHref(item.href);
      if (navigate && href) router.push(href);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر تحديث الإشعار'); }
    finally { setBusy(false); }
  }
  async function readAll() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await studentFetch('/notifications/read-all', { method: 'PATCH' });
      if (!response.ok) throw new Error((await response.json()).error || 'تعذر تحديث الإشعارات');
      setItems((old) => old?.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })) ?? null);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'تعذر تحديث الإشعارات'); }
    finally { setBusy(false); }
  }
  if (!overview) return <main className="student-stitch p-gutter-lg" role="status">{studentError(overviewError, english) || studentText('جارٍ تحميل الإشعارات…', english)}</main>;
  if (!items) return <StudentChrome data={overview}><main className="flex-1 max-w-[960px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg" role={error ? 'alert' : 'status'}>{studentError(error, english) || studentText('جارٍ تحميل الإشعارات…', english)}</main></StudentChrome>;
  const unread = items.filter((item) => !item.readAt).length;
  const ui = <StudentChrome data={{ ...overview, unreadCount: unread }}><main className="flex-1 max-w-[960px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"><h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">الإشعارات والتنبيهات</h1><button type="button" onClick={readAll} disabled={!unread || busy} className="self-start min-h-11 px-gutter-lg rounded-full bg-soft-blue text-primary-navy font-label text-label-sm">تحديد الكل كمقروء</button></div>
    {error && <p role="alert" className="text-red-700">{studentError(error, english)}</p>}
    <section className="flex flex-col gap-gutter-md">
      {items.map((item) => {
        const href = safeHref(item.href);
        const active = !item.readAt;
        const kind = href?.includes('schedule') || href?.includes('classroom') ? 'class' : href?.includes('homework') ? (item.title.includes('علّق') ? 'feedback' : 'homework') : href?.includes('achievements') ? 'reward' : 'announcement';
        const icon = kind === 'class' ? 'videocam' : kind === 'homework' ? 'edit_note' : kind === 'reward' ? 'emoji_events' : 'campaign';
        const label = kind === 'class' ? 'حصة قادمة' : kind === 'feedback' ? 'ملاحظة من معلمتك' : kind === 'homework' ? 'واجب جديد' : kind === 'reward' ? 'مكافأة جديدة' : 'إعلان الأكاديمية';
        const age = Math.max(0, Math.round((Date.now() - new Date(item.createdAt).getTime()) / 60000));
        const when = english ? (age < 60 ? `${age} minutes ago` : age < 1440 ? 'today' : age < 2880 ? 'yesterday' : age < 10080 ? 'two days ago' : 'last week') : (age < 60 ? `منذ ${age} دقائق` : age < 1440 ? 'اليوم' : age < 2880 ? 'أمس' : age < 10080 ? 'منذ يومين' : 'الأسبوع الماضي');
        return <article key={item.id} onClick={() => href && void read(item, true)} onKeyDown={(event) => { if (href && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); void read(item, true); } }} tabIndex={href ? 0 : undefined} role={href ? 'link' : undefined} className={`${active && kind === 'class' ? 'bg-warm-cream dark:bg-dark-surface-container border-2 border-primary-gold/50' : kind === 'reward' ? 'bg-pastel-mint text-on-pastel-mint border border-on-pastel-mint/10' : 'bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/50'} rounded-xl p-gutter-lg flex items-center ${kind === 'reward' ? '' : 'justify-between'} gap-gutter-md ${href ? 'cursor-pointer' : ''}`}>
          <div className="flex items-center gap-gutter-md">{kind === 'feedback' ? <Image width={1024} height={1024} sizes="48px" loading="eager" src="/stitch/teacher_sara_avatar.png" alt="" className="w-12 h-12 rounded-full object-cover shrink-0" /> : <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${kind === 'class' ? 'bg-primary-gold text-deep-navy' : kind === 'homework' ? 'bg-pastel-peach text-on-pastel-peach' : kind === 'reward' ? 'bg-light-surface-container-lowest text-on-pastel-mint' : 'bg-soft-blue text-primary-navy'}`}><span className="material-symbols-outlined text-[24px]" aria-hidden="true">{icon}</span></div>}<div><span className={`font-label text-label-sm ${kind === 'reward' ? '' : kind === 'feedback' ? 'text-light-success' : 'text-light-secondary dark:text-dark-secondary'}`}>{label} • {when}</span><h2 className={`font-title text-title-md ${kind === 'reward' ? '' : 'text-primary-navy dark:text-dark-on-surface'}`}><bdi dir="auto">{item.title}</bdi></h2>{item.body && <p className="font-body text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"><bdi dir="auto">{item.body}</bdi></p>}</div></div>
          {(kind === 'class' || kind === 'homework') && href && <button type="button" disabled={busy} onClick={(event) => { event.stopPropagation(); void read(item, true); }} className={`min-h-11 px-gutter-lg rounded-full font-label text-label-sm shrink-0 ${kind === 'class' ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}>{kind === 'class' ? 'انضم الآن' : 'عرض'}</button>}
          {!href && active && <button type="button" disabled={busy} onClick={() => read(item)} className="min-h-11 px-gutter-lg rounded-full bg-soft-blue text-primary-navy font-label text-label-sm shrink-0">مقروء</button>}
        </article>;
      })}
      {!items.length && <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">لا توجد إشعارات حالياً.</p>}
    </section>
  </main></StudentChrome>;
  return localizeStudent(ui, english) as React.ReactElement;
}
