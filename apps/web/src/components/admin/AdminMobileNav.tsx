'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRef } from 'react';
import { useLanguage } from '../shared/LanguageProvider';

const primary = [
  ['dashboard', 'الرئيسية', 'Home', 'dashboard'],
  ['people', 'الحسابات', 'Accounts', 'group'],
  ['curricula', 'التعليم', 'Education', 'school'],
  ['finance', 'المالية', 'Finance', 'payments'],
];
const groups = [
  [
    'الألعاب والمكافآت',
    'Games and rewards',
    [
      ['game-city', 'مدينة الألعاب والعوالم والمراحل', 'Game City, worlds and stages'],
      ['game-builder', 'منشئ الألعاب واستوديو المحتوى', 'Game Builder and Content Studio'],
      ['gamification', 'التحفيز وقواعد المكافآت', 'Gamification and reward rules'],
      ['store', 'المتجر والبطاقات', 'Store and cards'],
      ['pets', 'الحيوانات الافتراضية', 'Virtual pets'],
    ],
  ],
  [
    'الإدارة',
    'Management',
    [
      ['scheduling', 'الجدولة', 'Scheduling'],
      ['classrooms', 'الفصول', 'Classrooms'],
      ['requests', 'طلبات الخدمة والدعم', 'Requests and support'],
      ['communication', 'التواصل', 'Communication'],
      ['notifications', 'الإشعارات', 'Notifications'],
      ['reports', 'التقارير', 'Reports'],
      ['audit', 'سجل التدقيق', 'Audit log'],
      ['academy-settings', 'إعدادات الأكاديمية', 'Academy settings'],
      ['security', 'الحساب والأمان', 'Account and security'],
    ],
  ],
  [
    'الحسابات والتعليم',
    'Accounts and education',
    [
      ['students', 'الطلاب', 'Students'],
      ['parents', 'أولياء الأمور', 'Parents'],
      ['teachers', 'المعلمون', 'Teachers'],
      ['curriculum-builder', 'منشئ المناهج', 'Curriculum builder'],
      ['content', 'المحتوى', 'Content'],
      ['courses', 'الدورات', 'Courses'],
      ['course-builder', 'منشئ الدورات', 'Course builder'],
      ['applications', 'طلبات التسجيل', 'Enrollment applications'],
      ['placement', 'تحديد المستوى', 'Placement'],
      ['placement-builder', 'منشئ اختبار المستوى', 'Placement builder'],
    ],
  ],
  [
    'المالية',
    'Finance',
    [
      ['payments', 'المدفوعات', 'Payments'],
      ['subscriptions', 'الاشتراكات', 'Subscriptions'],
      ['coupons', 'الخصومات والقسائم', 'Discounts and coupons'],
    ],
  ],
] as const;

export default function AdminMobileNav() {
  const { english, dir } = useLanguage();
  const params = useSearchParams();
  const current = params.get('screen') || params.get('section') || 'dashboard';
  const modal = useRef<HTMLDialogElement>(null);
  const active = groups.some(([, , items]) => items.some(([id]) => id === current));
  const more = english ? 'More' : 'المزيد';
  const item =
    'flex flex-col items-center justify-center min-h-12 text-xs gap-1 focus-visible:ring-2 aria-[current=page]:font-bold aria-[current=page]:underline';
  return (
    <>
      <nav
        dir={dir}
        aria-label={english ? 'Admin mobile navigation' : 'تنقل الجوال للإدارة'}
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface dark:bg-dark-surface border-t grid grid-cols-5 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))]"
      >
        {primary.map(([id, ar, en, icon]) => (
          <Link
            key={id}
            href={id === 'dashboard' ? '/admin' : '/admin?screen=' + id}
            aria-current={current === id ? 'page' : undefined}
            className={item}
          >
            <span aria-hidden className="material-symbols-outlined">
              {icon}
            </span>
            {english ? en : ar}
          </Link>
        ))}
        <button
          type="button"
          className={item}
          aria-haspopup="dialog"
          aria-current={active ? 'page' : undefined}
          onClick={() => modal.current?.showModal()}
        >
          <span aria-hidden className="material-symbols-outlined">
            tune
          </span>
          {more}
        </button>
      </nav>
      <dialog
        ref={modal}
        aria-label={more}
        dir={dir}
        className="m-auto w-[94vw] max-w-md rounded-3xl max-h-[85dvh] overscroll-contain overflow-y-auto bg-light-surface dark:bg-dark-surface text-inherit backdrop:bg-black/50 pb-[max(1rem,env(safe-area-inset-bottom))]"
        onClick={(e) => {
          if (e.target === e.currentTarget) modal.current?.close();
        }}
      >
        <div className="px-5">
          <div className="sticky top-0 bg-light-surface dark:bg-dark-surface flex justify-between items-center">
            <strong>{more}</strong>
            <button type="button" className="min-h-12 px-3" onClick={() => modal.current?.close()}>
              {english ? 'Close' : 'إغلاق'}
            </button>
          </div>
          {groups.map(([ar, en, items]) => (
            <section key={en}>
              <h2 className="mt-4 mb-2 font-bold text-primary-navy dark:text-white">
                {english ? en : ar}
              </h2>
              {items.map(([id, a, b]) => (
                <Link
                  key={id}
                  prefetch={false}
                  className="flex items-center min-h-12 border-b px-2 focus-visible:ring-2 aria-[current=page]:bg-soft-blue aria-[current=page]:text-primary-navy"
                  href={'/admin?screen=' + id}
                  aria-current={current === id ? 'page' : undefined}
                  onClick={() => modal.current?.close()}
                >
                  {english ? b : a}
                </Link>
              ))}
            </section>
          ))}
        </div>
      </dialog>
    </>
  );
}
