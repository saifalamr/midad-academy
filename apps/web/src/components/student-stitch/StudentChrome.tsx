'use client';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { levelLabel } from '../shared/locale';
import { formatNumber } from '../shared/locale';
import MidadLogo from '@/components/MidadLogo';
import Image from 'next/image';
import Link from 'next/link';
import React from 'react';
import { usePathname } from 'next/navigation';
import type { StudentOverview } from './data';
import { studentText, localizeStudent, useStudentLanguage } from './localization';
export function StudentChrome({
  data,
  children,
  tone = 'bg-light-surface',
}: {
  data: StudentOverview;
  children: React.ReactNode;
  tone?: string;
}) {
  const english = useStudentLanguage();
  const pathname = usePathname();
  return localizeStudent(
    <div
      className={`student-stitch ${tone} dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased`}
      dir={english ? 'ltr' : 'rtl'}
      lang={english ? 'en' : 'ar'}
    >
      <div className="min-h-[1024px] flex flex-col">
        <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
          <div className="max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl h-20 flex items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm shrink-0">
              <Link prefetch={false} href="/student" className="flex items-center gap-gutter-sm">
                <MidadLogo alt={studentText('أكاديمية مداد', english)} className="h-11 w-auto" />
              </Link>
              <span className="hidden sm:inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm">
                واحة الطالب
              </span>
            </div>

            <nav className="hidden lg:flex items-center gap-gutter-xs" aria-label="تنقل الطالب">
              <Link prefetch={false}
                href="/student"
                className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-lg whitespace-nowrap"
              >
                <span
                  className="material-symbols-outlined text-[20px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  home
                </span>
                <span>الرئيسية</span>
              </Link>
              <Link prefetch={false}
                href="/student/journey"
                className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  map
                </span>
                <span>رحلة التعلم</span>
              </Link>
              <Link prefetch={false}
                href="/student/games"
                className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  sports_esports
                </span>
                <span>مدينة الألعاب</span>
              </Link>
              <Link prefetch={false}
                href="/student/store"
                className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  storefront
                </span>
                <span>متجر المكافآت</span>
              </Link>
              <Link prefetch={false}
                href="/student/profile"
                className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  face
                </span>
                <span>ملفي</span>
              </Link>
            </nav>

            <div className="flex items-center gap-gutter-sm shrink-0">
              <LanguageSwitcher />
              <div className="hidden sm:inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-peach text-on-pastel-peach font-label tabular-nums">
                <span
                  className="material-symbols-outlined text-[18px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  local_fire_department
                </span>
                <span className="text-label-sm">{levelLabel(data.student.level, english)}</span>
              </div>
              <div className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label tabular-nums">
                <span
                  className="material-symbols-outlined text-[18px] text-light-secondary"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  monetization_on
                </span>
                <span className="text-label-sm">{formatNumber(english ? 'en' : 'ar', data.rewards.coins)}</span>
              </div>
              <Link prefetch={false}
                href="/student/notifications"
                aria-label="الإشعارات"
                className={`relative inline-flex items-center justify-center w-11 h-11 rounded-full ${pathname === '/student/notifications' ? 'bg-primary-navy text-light-on-primary' : 'bg-soft-blue text-primary-navy'}`}
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  notifications
                </span>
                {data.unreadCount > 0 && (
                  <span className="absolute top-2.5 left-2.5 w-2.5 h-2.5 rounded-full bg-primary-gold ring-2 ring-light-surface"></span>
                )}
              </Link>
              <Link prefetch={false}
                href="/student/profile"
                className="inline-flex items-center p-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant/50"
              >
                <Image width={36} height={36} unoptimized loading="eager"
                  src={data.student.user.avatarUrl || '/stitch/student_avatar_zaid.png'}
                  alt={data.student.user.name}
                  className="w-9 h-9 rounded-full object-cover"
                />
              </Link>
            </div>
          </div>
        </header>
        {children}
        <nav
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest dark:bg-dark-surface-container border-t border-light-outline-variant/50 px-gutter-sm py-gutter-xs"
          aria-label="التنقل السفلي للطالب"
        >
          <div className="grid grid-cols-5 gap-gutter-xs items-center">
            <Link prefetch={false}
              href="/student"
              className={`flex flex-col items-center justify-center min-h-12 rounded-md py-1 ${pathname === '/student/profile' ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant' : 'bg-soft-blue text-primary-navy'}`}
            >
              <span
                className="material-symbols-outlined text-[22px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                home
              </span>
              <span className="font-label text-label-sm">الرئيسية</span>
            </Link>
            <Link prefetch={false}
              href="/student/journey"
              className="flex flex-col items-center justify-center min-h-12 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-1"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                map
              </span>
              <span className="font-label text-label-sm">رحلتي</span>
            </Link>
            <Link prefetch={false}
              href="/student/games"
              className="flex flex-col items-center justify-center min-h-12 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-1"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                sports_esports
              </span>
              <span className="font-label text-label-sm">الألعاب</span>
            </Link>
            <Link prefetch={false}
              href="/student/store"
              className="flex flex-col items-center justify-center min-h-12 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-1"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                storefront
              </span>
              <span className="font-label text-label-sm">المتجر</span>
            </Link>
            <Link prefetch={false}
              href="/student/profile"
              className={`flex flex-col items-center justify-center min-h-12 rounded-md py-1 ${pathname === '/student/profile' ? 'bg-soft-blue text-primary-navy' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                face
              </span>
              <span className="font-label text-label-sm">ملفي</span>
            </Link>
          </div>
        </nav>
      </div>
    </div>
  , english) as React.ReactElement;
}
