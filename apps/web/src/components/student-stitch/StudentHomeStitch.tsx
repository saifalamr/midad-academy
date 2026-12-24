'use client';
import Image from 'next/image';
import Link from 'next/link';
import './student-stitch.css';
import React from 'react';
import { useRouter } from 'next/navigation';
import type { StudentOverview } from './data';
import { localizeStudent, useStudentLanguage } from './localization';
export default function StudentHomeStitch({ data }: { data: StudentOverview }){
  const router = useRouter();
  const primary = data.courses.find(course => course.next);
  const upcoming = data.upcoming[0];
  const completed = data.courses.reduce((sum, course) => sum + course.completed, 0);
  const total = data.courses.reduce((sum, course) => sum + course.total, 0);
  const english = useStudentLanguage();
  const ui = <div className="student-stitch bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased" dir="rtl" data-batch-a><div className="min-h-[1024px] flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">


    <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
      <div className="max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl h-20 flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-sm shrink-0">
          <Link prefetch={false} href="/student" className="flex items-center gap-gutter-sm">
            <Image width={1049} height={667} sizes="96px" loading="eager" src="/stitch/midad-logo.png" alt="أكاديمية مداد" className="h-11 w-auto object-contain rounded-sm bg-light-surface-container-lowest p-1" />
          </Link>
          <span data-design-text-token="label-sm" className="hidden sm:inline-flex items-center px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm">واحة الطالب</span>
        </div>

        <nav className="hidden lg:flex items-center gap-gutter-xs" aria-label="تنقل الطالب">
          <Link prefetch={false} href="/student" aria-current="page" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-lg whitespace-nowrap">
            <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">home</span>
            <span data-design-text-token="label-lg">الرئيسية</span>
          </Link>
          <Link prefetch={false} href="/student/journey" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">map</span>
            <span data-design-text-token="label-lg">رحلة التعلم</span>
          </Link>
          <Link prefetch={false} href="/student/games" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">sports_esports</span>
            <span data-design-text-token="label-lg">مدينة الألعاب</span>
          </Link>
          <Link prefetch={false} href="/student/store" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">storefront</span>
            <span data-design-text-token="label-lg">متجر المكافآت</span>
          </Link>
          <Link prefetch={false} href="/student/profile" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full text-primary-navy dark:text-dark-on-surface hover:bg-soft-blue/60 font-label text-label-lg whitespace-nowrap">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">face</span>
            <span data-design-text-token="label-lg">ملفي</span>
          </Link>
        </nav>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <div data-component-id="badge-streak" data-component-type="badge" data-component-variant="numeric" className="hidden sm:inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-peach text-on-pastel-peach font-label tabular-nums">
            <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">military_tech</span>
            <span data-design-text-token="label-sm" className="text-label-sm">{data.student.level}</span>
          </div>
          <div data-component-id="badge-coins" data-component-type="badge" data-component-variant="numeric" className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label tabular-nums">
            <span className="material-symbols-outlined text-[18px] text-light-secondary" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">monetization_on</span>
            <span data-design-text-token="label-sm" className="text-label-sm">{data.rewards.coins.toLocaleString("ar")}</span>
          </div>
          <Link prefetch={false} href="/student/notifications" aria-label="الإشعارات" className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-soft-blue text-primary-navy hover:bg-light-surface-container-high">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">notifications</span>
            {data.unreadCount > 0 && <span className="absolute top-2.5 left-2.5 w-2.5 h-2.5 rounded-full bg-primary-gold ring-2 ring-light-surface"></span>}
          </Link>
          <Link prefetch={false} href="/student/profile" className="inline-flex items-center gap-gutter-xs p-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container border border-light-outline-variant/50">
            {data.student.user.avatarUrl ? <Image width={36} height={36} unoptimized loading="eager" src={data.student.user.avatarUrl} alt={data.student.user.name} className="w-9 h-9 rounded-full object-cover" /> : <span className="w-9 h-9 rounded-full bg-soft-blue text-primary-navy flex items-center justify-center font-label">{data.student.user.name.slice(0, 1)}</span>}
          </Link>
        </div>
      </div>
    </header>

    <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-xl">


      <section className="bg-warm-cream dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-primary-gold/25 grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
        <div className="lg:col-span-7 flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-sm border border-light-outline-variant/40">
              <span className="material-symbols-outlined text-[16px] text-light-secondary" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">military_tech</span>
              {data.student.level}
            </span>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm tabular-nums">
              <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">bolt</span>
              {data.rewards.lifetimeXp.toLocaleString("ar")} XP
            </span>
          </div>

          <h1 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface text-balance">
            أهلاً يا {data.student.user.name}! مغامرة اليوم بانتظارك
          </h1>
          <p data-design-text-token="body-lg" className="font-body text-body-md lg:text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty max-w-xl">
            {primary ? `تابع ${primary.title} من حيث توقفت، واكتشف درسك التالي.` : "استكشف دوراتك وابدأ رحلة التعلم."}
          </p>


          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-high rounded-xl p-gutter-md border border-light-outline-variant/40 flex flex-col gap-gutter-sm max-w-xl">
            <div className="flex items-center justify-between gap-gutter-sm">
              <Link prefetch={false} href="/student/progress" data-design-text-token="label-lg" className="font-label text-label-lg text-primary-navy dark:text-dark-on-surface">تقدم دروسك</Link>
              <span data-design-text-token="label-sm" className="font-label text-label-sm text-light-secondary dark:text-dark-secondary tabular-nums">{completed} / {total} درس</span>
            </div>
            <div className="w-full h-3.5 rounded-full bg-soft-blue dark:bg-dark-surface-container overflow-hidden">
              <div className="h-full rounded-full bg-primary-gold" style={{ width: `${total ? completed / total * 100 : 0}%` }}></div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
            <button data-component-id="button-with-icon" data-component-type="button" data-component-variant="with-icon" type="button" onClick={() => router.push(primary ? `/student/courses/${primary.id}` : "/student/courses")} className="inline-flex items-center justify-center gap-gutter-sm min-h-[52px] px-gutter-xl py-gutter-md rounded-full bg-primary-gold text-deep-navy font-label shadow-[0_4px_0_#C9810B] hover:bg-bright-gold active:translate-y-[2px] transition-transform duration-button-press">
              <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">play_arrow</span>
              <span data-design-text-token="label-lg" className="font-label text-label-lg">{primary?.next ? `واصل التعلم: ${primary.next.title}` : "استعرض دوراتي"}</span>
            </button>
            <Link prefetch={false} href="/student/journey" className="inline-flex items-center justify-center gap-gutter-xs min-h-[52px] px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy border-2 border-primary-navy/15 font-label text-label-lg hover:bg-soft-blue">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">map</span>
              <span>خريطة رحلتي</span>
            </Link>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <Image width={951} height={694} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/hero_mascot_art.png" alt="صديقك مداد والثعلب نور" className="w-full max-w-[340px] h-auto object-contain" />
        </div>
      </section>


      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">

        <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl p-gutter-lg border border-light-outline-variant/50 dark:border-dark-outline-variant shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex flex-wrap items-start justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <Image width={1024} height={1024} sizes="56px" loading="eager" src="/stitch/teacher_sara_avatar.png" alt={upcoming?.teacher.user.name || "المعلم"} className="w-14 h-14 rounded-full object-cover border-2 border-primary-gold/40 shrink-0" />
              <div>
                <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm mb-1">
                  <span className="w-2 h-2 rounded-full bg-light-success"></span>
                  {upcoming?.status === "LIVE" ? "الحصة بدأت" : upcoming ? "حصة قادمة" : "لا توجد حصة قادمة"}
                </span>
                <h2 data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">{upcoming?.title || "استعرض جدول حصصك"}</h2>
                <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{upcoming ? `${upcoming.teacher.user.name} • ${upcoming.course.title}` : "ستظهر حصصك هنا عند جدولتها"}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-sm border-t border-light-outline-variant/30">
            <div className="flex items-center gap-gutter-md text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="material-symbols-outlined text-[18px] text-primary-navy" aria-hidden="true">schedule</span>
                {upcoming ? new Date(upcoming.scheduledAt).toLocaleString("ar", { dateStyle: "medium", timeStyle: "short" }) : "جدول الحصص"}
              </span>
              <span className="inline-flex items-center gap-gutter-xs">
                <span className="material-symbols-outlined text-[18px] text-primary-navy" aria-hidden="true">auto_awesome</span>
                {upcoming?.status === "LIVE" ? "الفصل متاح الآن" : "تابع موعد الحصة"}
              </span>
            </div>
            <button type="button" onClick={() => router.push(upcoming?.status === "LIVE" ? `/classroom/${upcoming.courseId}` : "/student/schedule")} className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-primary-navy text-light-on-primary font-label text-label-lg hover:bg-deep-navy">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">videocam</span>
              <span>{upcoming?.status === "LIVE" ? "انضم للفصل الآن" : "عرض الجدول"}</span>
            </button>
          </div>
        </article>


        <article className="lg:col-span-5 bg-pastel-lavender text-on-pastel-lavender rounded-xl p-gutter-lg border border-on-pastel-lavender/10 flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex items-start justify-between gap-gutter-md">
            <div>
              <span className="inline-block px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-on-pastel-lavender font-label text-label-sm mb-2">تحدي اليوم</span>
              <h2 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-lavender">مدينة الألعاب قريباً</h2>
            </div>
            <div className="w-12 h-12 rounded-md bg-light-surface-container-lowest text-on-pastel-lavender flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[28px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">emoji_events</span>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between text-label-sm tabular-nums">
              <span>تابع رحلتك التعليمية</span>
              <span>قريباً</span>
            </div>
            <div className="w-full h-3 rounded-full bg-light-surface-container-lowest/80 overflow-hidden">
              <div className="h-full w-0 rounded-full bg-on-pastel-lavender"></div>
            </div>
          </div>

          <button type="button" onClick={() => router.push("/student/games")} className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-lg self-start hover:bg-warm-cream">
            <span>استكشف قريباً</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          </button>
        </article>
      </section>


      <section className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">

        <article data-component-id="card-action" data-component-type="card" data-component-variant="action" className="bg-pastel-mint text-on-pastel-mint rounded-xl p-gutter-lg border border-on-pastel-mint/10 flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex flex-col gap-gutter-sm">
            <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_letters.png" alt="مدينة الألعاب التعليمية" className="w-full h-36 object-cover rounded-md" />
            <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-mint">مدينة الألعاب</h3>
            <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-mint/85">مغامرة صيد الحروف وقصر القصص بانتظارك!</p>
          </div>
          <Link prefetch={false} href="/student/games" className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-lg self-start">
            <span>العب الآن</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">sports_esports</span>
          </Link>
        </article>


        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-peach text-on-pastel-peach font-label text-label-sm">واجباتي</span>
              <span className="material-symbols-outlined text-primary-navy text-[24px]" aria-hidden="true">edit_note</span>
            </div>
            <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">واجباتي اليوم</h3>
            <ul className="flex flex-col gap-gutter-sm pt-gutter-xs"><li className="flex items-center justify-between gap-gutter-sm p-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high"><span className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface">استعرض واجباتك الحالية</span></li></ul>
          </div>
          <Link prefetch={false} href="/student/homework" className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-soft-blue text-primary-navy font-label text-label-lg self-start hover:bg-light-surface-container-high">
            <span>ابدأ الواجب</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          </Link>
        </article>


        <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col justify-between gap-gutter-md h-full">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center gap-gutter-md">
              <Image width={1024} height={1024} sizes="64px" loading="eager" src="/stitch/pet_fox_companion.png" alt="الثعلب نور" className="w-16 h-16 rounded-md object-cover shrink-0" />
              <div>
                <span className="px-gutter-sm py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm">أحدث الإنجازات</span>
                <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy dark:text-dark-on-surface mt-1">{data.achievements[0]?.badge.name || "لا توجد أوسمة بعد"}</h3>
              </div>
            </div>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{data.achievements[0]?.badge.description || "أكمل دروسك لتتعرف على إنجازاتك."}</p>
          </div>
          <Link prefetch={false} href="/student/achievements" className="inline-flex items-center justify-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-soft-blue text-primary-navy font-label text-label-lg self-start hover:bg-light-surface-container-high">
            <span>شاهد أوسمتي ({data.achievementCount ?? data.achievements.length})</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">workspace_premium</span>
          </Link>
        </article>
      </section>
    </main>


    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-light-surface-container-lowest dark:bg-dark-surface-container border-t border-light-outline-variant/50 px-gutter-sm py-gutter-xs" aria-label="التنقل السفلي للطالب">
      <div className="grid grid-cols-5 gap-gutter-xs items-center">
        <Link prefetch={false} href="/student" aria-current="page" className="flex flex-col items-center justify-center min-h-12 rounded-md bg-soft-blue text-primary-navy py-1">
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">home</span>
          <span className="font-label text-label-sm">الرئيسية</span>
        </Link>
        <Link prefetch={false} href="/student/journey" className="flex flex-col items-center justify-center min-h-12 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-1">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">map</span>
          <span className="font-label text-label-sm">رحلتي</span>
        </Link>
        <Link prefetch={false} href="/student/games" className="flex flex-col items-center justify-center min-h-12 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-1">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">sports_esports</span>
          <span className="font-label text-label-sm">الألعاب</span>
        </Link>
        <Link prefetch={false} href="/student/store" className="flex flex-col items-center justify-center min-h-12 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-1">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">storefront</span>
          <span className="font-label text-label-sm">المتجر</span>
        </Link>
        <Link prefetch={false} href="/student/profile" className="flex flex-col items-center justify-center min-h-12 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant py-1">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">face</span>
          <span className="font-label text-label-sm">ملفي</span>
        </Link>
      </div>
    </nav>

  </div></div>; return localizeStudent(ui, english) as React.ReactElement; }
