'use client';
import { useState } from 'react';
import { studentFetch, useStudentOverview } from '@/components/student-stitch/data';
export default function StudentNotificationsPage() {
  const { data, loading, error, reload } = useStudentOverview();
  const [saving, setSaving] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  async function markRead(id: string) {
    setSaving(id);
    try {
      const response = await studentFetch(`/notifications/${id}/read`, { method: 'PATCH' });
      if (!response.ok) throw new Error('تعذر تحديث الإشعار');
      setActionError('');
      reload();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'تعذر تحديث الإشعار');
    } finally { setSaving(null); }
  }
  return <main className="student-stitch min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body" dir="rtl">
    <div className="max-w-[1240px] mx-auto px-page-margin lg:px-gutter-xl py-gutter-xl">
      <a href="/student" className="font-label text-label-lg text-primary-navy dark:text-dark-on-surface">العودة إلى الرئيسية</a>
      <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg my-gutter-lg">الإشعارات</h1>
      {loading && !data && <p role="status">جارٍ التحميل…</p>}
      {error && <p role="alert">{error}</p>}
      {actionError && <p role="alert">{actionError}</p>}
      <div className="flex flex-col gap-gutter-md">
        {data?.notifications.length ? data.notifications.map(item => <article key={item.id} className={`rounded-xl p-gutter-lg border border-light-outline-variant/50 ${item.readAt ? 'bg-light-surface-container-lowest' : 'bg-soft-blue'} dark:bg-dark-surface-container`}>
          <h2 className="font-title text-title-md">{item.title}</h2><p className="font-body text-body-md">{item.body}</p>
          <div className="flex gap-gutter-md mt-gutter-md">
            {item.href && <a href={item.href} className="text-primary-navy dark:text-dark-on-surface underline">فتح</a>}
            {!item.readAt && <button type="button" disabled={saving === item.id} onClick={() => void markRead(item.id)} className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface underline">تحديد كمقروء</button>}
          </div>
        </article>) : !loading && <p>لا توجد إشعارات حالياً.</p>}
      </div>
    </div>
  </main>;
}
