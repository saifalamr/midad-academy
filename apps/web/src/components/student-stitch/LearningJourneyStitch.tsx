'use client';
import AccountMenu from '@/components/shared/AccountMenu';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { levelLabel } from '../shared/locale';
import { formatNumber } from '../shared/locale';
import MidadLogo from '@/components/MidadLogo';
import Image from 'next/image';
import Link from 'next/link';
import './student-stitch.css';
import React from 'react';
import type { StudentOverview } from './data';
import { localizeStudent, useStudentLanguage } from './localization';
export default function LearningJourneyStitch({ data }: { data: StudentOverview }){
  const course = data.courses.find(item => item.next) || data.courses[0];
  const current = course?.next;
  const english = useStudentLanguage();
  const number = (value: number) => formatNumber(english ? 'en' : 'ar', value);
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


      <section className="bg-soft-blue dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center border border-primary-navy/10">
        <div className="lg:col-span-7 flex flex-col gap-gutter-sm">
          <span className="self-start px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-sm">{course?.title ? <bdi dir="auto">{course.title}</bdi> : "رحلة التعلم"}</span>
          <h1 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">
            خريطة رحلة التعلم
          </h1>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xl">
            {course ? (english ? `You completed ${number(course.completed)} of ${number(course.total)} lessons in ${course.title}.` : `أتممت ${number(course.completed)} من ${number(course.total)} دروس في ${course.title}.`) : "ستظهر رحلتك بعد التسجيل في دورة."}
          </p>
          <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
            <button type="button" onClick={() => window.location.href = current ? `/student/lessons/${current.id}` : "/student/courses"} className="inline-flex items-center justify-center gap-gutter-sm min-h-12 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B] hover:bg-bright-gold">
              <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">play_arrow</span>
              <span>{current ? "ابدأ المحطة الحالية" : "استعرض دوراتي"}</span>
            </button>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-sm tabular-nums">
              <span className="material-symbols-outlined text-[18px] text-light-secondary" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">star</span>
              {course?.completed || 0} / {course?.total || 0} درس
            </span>
          </div>
        </div>
        <div className="lg:col-span-5">
          <Image width={1376} height={768} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/journey_island_letters.png" alt="جزيرة الحروف المضيئة" className="w-full h-48 lg:h-56 object-cover rounded-xl border-4 border-light-surface-container-lowest shadow-sm" />
        </div>
      </section>


      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">

        <div className="lg:col-span-8 bg-warm-cream dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-primary-gold/25 flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between gap-gutter-md batch-a-journey-section-heading">
            <h2 data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">محطات {course?.title ? <bdi dir="auto">{course.title}</bdi> : "رحلتك"}</h2>
            <div className="flex items-center gap-gutter-sm text-label-sm">
              <span className="px-gutter-md py-gutter-xs rounded-full bg-light-success-container text-light-on-success-container">مكتمل</span>
              <span className="px-gutter-md py-gutter-xs rounded-full bg-primary-gold text-deep-navy font-label">الحالي</span>
              <span className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-highest text-light-on-surface-variant">مقفل</span>
            </div>
          </div>


          <div className="flex flex-col gap-gutter-lg relative">
            {course?.contents.length ? course.contents.map((lesson, index) => (
              <div key={lesson.id} className={`flex ${lesson.unlocked && !lesson.completed ? 'flex-col sm:flex-row sm:items-center p-gutter-lg lg:mr-16' : 'items-center p-gutter-md'} gap-gutter-md rounded-xl ${lesson.completed ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high border-2 border-light-success/40' : lesson.unlocked ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high border-4 border-primary-gold shadow-[0_12px_32px_-8px_rgba(226,149,38,0.25)]' : 'bg-light-surface-container dark:bg-dark-surface-container-low border border-light-outline-variant/50'} ${index === 1 && lesson.completed ? 'lg:mr-8' : ''}`}>
                <div className={`w-16 h-16 rounded-full flex items-center justify-center shrink-0 ${lesson.completed ? "bg-light-success-container text-light-on-success-container" : lesson.unlocked ? "bg-primary-gold text-deep-navy shadow-[0_4px_0_#C9810B]" : "bg-light-surface-container-highest text-light-on-surface-variant"}`}>
                  <span className="material-symbols-outlined text-[32px]" aria-hidden="true">{lesson.completed ? "check_circle" : lesson.unlocked ? "play_arrow" : "lock"}</span>
                </div>
                <div className="flex-1 min-w-0">
                  {lesson.unlocked && !lesson.completed ? <span className="inline-block px-gutter-sm py-0.5 rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm mb-1">محطتك الحالية</span> : <span className={`font-label text-label-sm ${lesson.completed ? 'text-light-success' : 'text-light-on-surface-variant'}`}>الدرس {index + 1} • {lesson.completed ? 'مكتمل' : 'مقفل'}</span>}
                  <h3 data-design-text-token="title-md" className={`font-title ${lesson.unlocked && !lesson.completed ? 'text-title-lg' : 'text-title-md'} ${lesson.unlocked ? 'text-primary-navy dark:text-dark-on-surface' : 'text-light-on-surface-variant'}`}><bdi dir="auto">{lesson.title}</bdi></h3>
                  <p className={`font-body ${lesson.unlocked && !lesson.completed ? 'text-body-md' : 'text-label-sm'} text-light-on-surface-variant`}>{lesson.description ? <bdi dir="auto">{lesson.description}</bdi> : `${number(lesson.duration)} ${english ? 'min' : 'دقائق'}`}{lesson.unlocked && !lesson.completed ? ` • ${number(lesson.duration)} ${english ? 'min' : 'دقائق'}` : ''}</p>
                </div>
                {lesson.unlocked && <a href={`/student/lessons/${lesson.id}`} className={`inline-flex items-center justify-center rounded-full font-label shrink-0 ${lesson.completed ? 'min-h-11 px-gutter-md text-label-sm bg-soft-blue text-primary-navy' : 'min-h-12 px-gutter-lg text-label-lg bg-primary-gold text-deep-navy shadow-[0_4px_0_#C9810B]'}`}>{lesson.completed ? "مراجعة" : "ابدأ الآن"}</a>}
              </div>
            )) : <p className="font-body text-body-md">لا توجد دروس متاحة بعد.</p>}
          </div>
        </div>


        <aside className="lg:col-span-4 flex flex-col gap-gutter-lg">
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl p-gutter-lg border border-light-outline-variant/50 flex flex-col items-center text-center gap-gutter-md">
            <Image width={1024} height={1024} sizes="112px" loading="eager" src="/stitch/pet_fox_companion.png" alt="الثعلب نور" className="w-28 h-28 rounded-full object-cover border-4 border-warm-cream" />
            <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">رسالة من صديقك نور</h3>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
              «واصل رحلتك يا <bdi dir="auto">{data.student.user.name}</bdi>! الدروس الجديدة بانتظارك.»
            </p>
          </div>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl p-gutter-lg border border-light-outline-variant/50 flex flex-col gap-gutter-sm">
            <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy dark:text-dark-on-surface">دوراتي التعليمية</h3>
            <div className="flex flex-col gap-gutter-xs">
              {data.courses.map((item, index) => <a key={item.id} href={`/student/courses/${item.id}`} className={`p-gutter-sm rounded-md flex items-center justify-between ${index === 0 ? "bg-soft-blue text-primary-navy border border-primary-navy/20" : "bg-pastel-mint text-on-pastel-mint"}`}>
                <span className="font-label text-label-sm">{index + 1}. <bdi dir="auto">{item.title}</bdi></span>
                <span className="font-label text-label-sm tabular-nums">{item.total ? Math.round(item.completed / item.total * 100) : 0}%</span>
              </a>)}
            </div>
          </div>
        </aside>
      </section>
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
