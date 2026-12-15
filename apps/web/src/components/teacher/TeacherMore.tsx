'use client';

import Link from 'next/link';
import { useStudentLanguage } from '@/components/student-stitch/localization';
import { Shell, icon } from './TeacherBatchA';

const groups = [
  {
    title: 'التدريس والمحتوى',
    items: [
      ['/teacher/calendar', 'تقويم التدريس', 'calendar_month'],
      ['/teacher/courses', 'دوراتي التدريسية', 'menu_book'],
      ['/teacher/students', 'دليل الطلاب', 'groups'],
      ['/teacher/library', 'مكتبة المحتوى التعليمي', 'library_books'],
      ['/teacher/games', 'مكتبة الألعاب التعليمية', 'sports_esports'],
    ],
  },
  {
    title: 'التقييم والمتابعة',
    items: [
      ['/teacher/homework', 'إدارة الواجبات', 'assignment'],
      ['/teacher/handwriting', 'تقييم الخط والكتابة', 'draw'],
      ['/teacher/placement', 'تقييمات تحديد المستوى', 'fact_check'],
      ['/teacher/attendance', 'إدارة الحضور والغياب', 'event_available'],
      ['/teacher/progress-reports', 'تقارير تقدم الطلاب', 'monitoring'],
    ],
  },
  {
    title: 'التواصل والحساب',
    items: [
      ['/teacher/communication', 'التواصل مع أولياء الأمور', 'forum'],
      ['/teacher/notifications', 'إشعارات المعلم', 'notifications'],
      ['/teacher/security', 'حساب المعلم والأمان', 'shield'],
    ],
  },
] as const;

export function TeacherMore() {
  const english = useStudentLanguage();
  return <Shell active="more"><main className="teacher-more flex-1 w-full max-w-[960px] mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-lg">
    <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">المزيد</h1>
    {groups.map((group) => <section key={group.title} aria-label={group.title} className="flex flex-col gap-gutter-sm">
      <h2 className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">{group.title}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
        {group.items.map(([href, label, symbol]) => <Link key={href} href={href} className="min-w-0 min-h-16 flex items-center gap-gutter-md rounded-2xl border border-light-outline-variant/40 dark:border-dark-outline-variant/40 bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-sm text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 dark:hover:bg-dark-surface-container-high focus-visible:outline-2 focus-visible:outline-primary-gold">
          <span className="w-10 h-10 shrink-0 rounded-xl bg-soft-blue dark:bg-dark-surface-container-high flex items-center justify-center">{icon(symbol, 22)}</span>
          <span className="min-w-0 flex-1 font-label text-label-lg leading-snug">{label}</span>
          {icon(english ? 'arrow_forward' : 'arrow_back', 20)}
        </Link>)}
      </div>
    </section>)}
  </main></Shell>;
}
