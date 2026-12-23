'use client';
import { PopupNotice } from '@/components/FeedbackProvider';
import { useState } from 'react';
import { sessionCalendar, type CalendarSession } from '@/lib/calendar';

export default function AddToCalendar({ session, english = false }: { session: CalendarSession; english?: boolean }) {
  const [error, setError] = useState('');
  function download() {
    try {
      const value = sessionCalendar(session, window.location.origin);
      const url = URL.createObjectURL(new Blob([value], { type: 'text/calendar;charset=utf-8' }));
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'midad-class.ics';
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000); setError('');
    } catch { setError(english ? 'Could not add this class. Check the date.' : 'تعذر إضافة الموعد. تحقق من تاريخ الحصة.'); }
  }
  return <div><button className="btn btn-sm btn-outline" type="button" onClick={download} aria-label={english ? `Add ${session.title} to calendar` : `إضافة ${session.title} للتقويم`}>{english ? 'Add to calendar' : 'إضافة للتقويم'}</button>{error && <PopupNotice role="alert">{error}</PopupNotice>}</div>;
}
