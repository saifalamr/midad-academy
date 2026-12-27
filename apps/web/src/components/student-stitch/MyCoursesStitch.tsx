'use client';
import AccountMenu from '@/components/shared/AccountMenu';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { levelLabel, formatNumber } from '../shared/locale';
import MidadLogo from '@/components/MidadLogo';
import Image from 'next/image';
import Link from 'next/link';
import './student-stitch.css';
import React, { useState } from 'react';
import type { StudentOverview } from './data';
import { localizeStudent, useStudentLanguage } from './localization';
export default function MyCoursesStitch({ data }: { data: StudentOverview }){
  const [filter, setFilter] = useState<"ALL" | "GROUP" | "INDIVIDUAL">("ALL");
  const shown = data.courses.filter(course => filter === "ALL" || course.format === filter);
  const english = useStudentLanguage();
  const ui = <div className="student-stitch bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased" dir="rtl" data-batch-a><div className="min-h-[1024px] flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">


    <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
      <div className="max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl h-20 flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm shrink-0">
          <Link prefetch={false} href="/student" className="flex items-center gap-gutter-sm">
            <MidadLogo className="h-11 w-auto" />
          </Link>
          <span className="hidden sm:inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm">واحة الطالب</span>
        </div>

        <nav className="hidden lg:flex items-center gap-gutter-xs" aria-label="تنقل الطالب">
          <Link prefetch={false} href="/student" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">home</span>
            <span>الرئيسية</span>
          </Link>
          <Link prefetch={false} href="/student/journey" aria-current="page" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-lg whitespace-nowrap">
            <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">map</span>
            <span>رحلة التعلم</span>
          </Link>
          <Link prefetch={false} href="/student/games" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">sports_esports</span>
            <span>مدينة الألعاب</span>
          </Link>
          <Link prefetch={false} href="/student/store" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">storefront</span>
            <span>متجر المكافآت</span>
          </Link>
          <Link prefetch={false} href="/student/profile" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">face</span>
            <span>ملفي</span>
          </Link>
        </nav>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <LanguageSwitcher />
          <div className="hidden sm:inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-peach text-on-pastel-peach font-label tabular-nums">
            <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">military_tech</span>
            <span className="text-label-sm">{levelLabel(data.student.level, english)}</span>
          </div>
          <div className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label tabular-nums">
            <span className="material-symbols-outlined text-[18px] text-light-secondary" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">monetization_on</span>
            <span className="text-label-sm">{formatNumber(english ? 'en' : 'ar', data.rewards.coins)}</span>
          </div>
          <Link prefetch={false} href="/student/notifications" aria-label="الإشعارات" className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-soft-blue text-primary-navy">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">notifications</span>
            {data.unreadCount > 0 && <span className="absolute top-2.5 left-2.5 w-2.5 h-2.5 rounded-full bg-primary-gold ring-2 ring-light-surface"></span>}
          </Link>
          <AccountMenu className="inline-flex items-center p-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant/50">
            {data.student.user.avatarUrl ? <Image width={36} height={36} unoptimized loading="eager" src={data.student.user.avatarUrl} dir="auto" alt={data.student.user.name} className="w-9 h-9 rounded-full object-cover" /> : <span className="w-9 h-9 rounded-full bg-soft-blue text-primary-navy flex items-center justify-center font-label">{data.student.user.name.slice(0, 1)}</span>}
          </AccountMenu>
        </div>
      </div>
    </header>

    <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-xl">


      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">
            دوراتي التعليمية
          </h1>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            جميع مساراتك المسجلة مع معلميك ومواعيد حصصك القادمة.
          </p>
        </div>

        <div className="inline-flex p-gutter-xs rounded-full bg-soft-blue dark:bg-dark-surface-container self-start">
          <button type="button" onClick={() => setFilter("ALL")} aria-pressed={filter === "ALL"} className={`min-h-10 px-gutter-lg rounded-full text-primary-navy font-label text-label-sm ${filter === "ALL" ? "bg-light-surface-container-lowest shadow-sm" : ""}`}>الكل ({data.courses.length})</button>
          <button type="button" onClick={() => setFilter("GROUP")} aria-pressed={filter === "GROUP"} className={`min-h-10 px-gutter-lg rounded-full font-label text-label-sm ${filter === "GROUP" ? "bg-light-surface-container-lowest text-primary-navy shadow-sm" : "text-light-on-surface-variant"}`}>جماعية</button>
          <button type="button" onClick={() => setFilter("INDIVIDUAL")} aria-pressed={filter === "INDIVIDUAL"} className={`min-h-10 px-gutter-lg rounded-full font-label text-label-sm ${filter === "INDIVIDUAL" ? "bg-light-surface-container-lowest text-primary-navy shadow-sm" : "text-light-on-surface-variant"}`}>فردية</button>
        </div>
      </section>


      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
        {shown.length ? shown.map((course, index) => (        <article key={course.id} className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl overflow-hidden border border-light-outline-variant/50 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col justify-between h-full">
          <div>
            <div className={`${["bg-pastel-mint", "bg-pastel-peach", "bg-pastel-lavender"][index % 3]} p-gutter-md flex flex-col gap-gutter-sm`}>
              <Image width={640} height={176} unoptimized loading="eager" src={course.coverImageUrl || ["/stitch/game_world_letters.png", "/stitch/game_world_stories.png", "/stitch/game_world_pet.png"][index % 3]} dir="auto" alt={course.title} className="w-full h-44 object-cover rounded-md" />
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-on-pastel-mint font-label text-label-sm">{course.format === "GROUP" ? "دورة جماعية" : course.format === "INDIVIDUAL" ? "حصة فردية" : "دورة تعليمية"}</span>
                <span className="font-label text-label-sm text-on-pastel-mint tabular-nums">{formatNumber(english ? 'en' : 'ar', course.total ? Math.round(course.completed / course.total * 100) : 0)}% مكتمل</span>
              </div>
            </div>
            <div className="p-gutter-lg flex flex-col gap-gutter-md">
              <h2 data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface"><bdi dir="auto">{course.title}</bdi></h2>
              <div className="w-full h-2.5 rounded-full bg-soft-blue overflow-hidden">
                <div className="h-full rounded-full bg-primary-gold" style={{ width: `${course.total ? course.completed / course.total * 100 : 0}%` }}></div>
              </div>
              <div className="flex items-center gap-gutter-sm">
                <Image width={40} height={40} unoptimized loading="eager" src={course.teacherAvatarUrl || "/stitch/teacher_sara_avatar.png"} alt={course.teacherName} className="w-10 h-10 rounded-full object-cover shrink-0" />
                <div>
                  <p className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface"><bdi dir="auto">{course.teacherName}</bdi></p>
                  <p className="font-body text-label-sm text-light-on-surface-variant">{formatNumber(english ? 'en' : 'ar', course.completed)} من {formatNumber(english ? 'en' : 'ar', course.total)} دروس مكتملة</p>
                </div>
              </div>
            </div>
          </div>
          <div className="px-gutter-lg pb-gutter-lg">
            <a href={`/student/courses/${course.id}`} className="inline-flex items-center justify-center w-full min-h-12 px-gutter-lg rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_3px_0_#C9810B] hover:bg-bright-gold">
              {course.next ? "واصل التعلم" : "دخول مساحة الدورة"}
            </a>
          </div>
        </article>)) : <p className="font-body text-body-md">لا توجد دورات في هذا التصنيف.</p>}
      </section>
      {data.subscriptions?.filter(s=>s.status!=='ACTIVE').map(s=><section key={s.courseId} className="p-gutter-md rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container">
        <h2 className="font-title text-title-md"><bdi>{s.title}</bdi></h2>
        {s.status==='EXPIRED'?<Link className="underline" href="/access-expired">{english?'Subscription expired. Ask your parent to renew.':'انتهى الاشتراك. اطلب من ولي أمرك التجديد.'}</Link>:
        <p>{({PAUSED:english?'Paused':'متوقف مؤقتًا',CANCELLED:english?'Access cancelled':'أُلغي الوصول',COMPLETED:english?'Completed':'مكتمل',PENDING:english?'Pending':'معلق'} as Record<string,string>)[s.status]}</p>}
      </section>)}
    </main>


    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest dark:bg-dark-surface-container border-t border-light-outline-variant/50 px-gutter-sm py-gutter-xs" aria-label="التنقل السفلي للطالب">
      <div className="grid grid-cols-5 gap-gutter-xs items-center">
        <Link prefetch={false} href="/student" className="flex flex-col items-center justify-center min-h-12 rounded-md text-light-on-surface-variant py-1">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">home</span>
          <span className="font-label text-label-sm">الرئيسية</span>
        </Link>
        <Link prefetch={false} href="/student/journey" aria-current="page" className="flex flex-col items-center justify-center min-h-12 rounded-md bg-soft-blue text-primary-navy py-1">
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">map</span>
          <span className="font-label text-label-sm">رحلتي</span>
        </Link>
        <Link prefetch={false} href="/student/games" className="flex flex-col items-center justify-center min-h-12 rounded-md text-light-on-surface-variant py-1">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">sports_esports</span>
          <span className="font-label text-label-sm">الألعاب</span>
        </Link>
        <Link prefetch={false} href="/student/store" className="flex flex-col items-center justify-center min-h-12 rounded-md text-light-on-surface-variant py-1">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">storefront</span>
          <span className="font-label text-label-sm">المتجر</span>
        </Link>
        <Link prefetch={false} href="/student/profile" className="flex flex-col items-center justify-center min-h-12 rounded-md text-light-on-surface-variant py-1">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">face</span>
          <span className="font-label text-label-sm">ملفي</span>
        </Link>
      </div>
    </nav>

  </div></div>; return localizeStudent(ui, english) as React.ReactElement; }
