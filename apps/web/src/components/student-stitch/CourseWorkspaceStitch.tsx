'use client';
import AccountMenu from '@/components/shared/AccountMenu';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import Image from 'next/image';
import Link from 'next/link';
import './student-stitch.css';
import React from 'react';
import type { StudentOverview, StudentCourse } from './data';
import { formatNumber, levelLabel } from '../shared/locale';
import { localizeStudent, useStudentLanguage } from './localization';
export default function CourseWorkspaceStitch({ data, course }: { data: StudentOverview; course: StudentCourse }){
  const current = course.contents.find(item => !item.completed && item.unlocked);
  const materials = course.contents.filter(item => item.unlocked && item.contentUrl && (item.type === "PDF" || item.type === "IMAGE"));
  const english = useStudentLanguage();
  const ui = <div className="student-stitch bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body antialiased" dir="rtl" data-batch-a><div className="min-h-[1024px] flex flex-col" data-stitch-vh="min-h-[1024px]===min-h-screen">


    <header className="sticky top-0 z-30 bg-light-surface dark:bg-dark-surface border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
      <div className="max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl h-20 flex items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <Link prefetch={false} href="/student/courses" className="inline-flex items-center gap-gutter-xs min-h-11 px-gutter-md rounded-full bg-soft-blue text-primary-navy font-label text-label-sm hover:bg-light-surface-container-high">
            <span className="material-symbols-outlined reading-arrow text-[18px]" aria-hidden="true">arrow_forward</span>
            <span>دوراتي</span>
          </Link>
          <span className="font-title text-title-md text-primary-navy dark:text-dark-on-surface hidden sm:inline"><bdi dir="auto">{course.title}</bdi></span>
        </div>

        <LanguageSwitcher />
        <div className="flex items-center gap-gutter-sm shrink-0">
          <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm tabular-nums">
            <span className="material-symbols-outlined text-[18px] text-light-secondary" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">star</span>
            {formatNumber(english ? 'en' : 'ar', course.total ? Math.round(course.completed / course.total * 100) : 0)}% مكتمل
          </span>
          <AccountMenu className="inline-flex items-center p-1 rounded-full bg-light-surface-container-lowest border border-light-outline-variant/50">
            {data.student.user.avatarUrl ? <Image width={36} height={36} unoptimized loading="eager" src={data.student.user.avatarUrl} dir="auto" alt={data.student.user.name} className="w-9 h-9 rounded-full object-cover" /> : <span className="w-9 h-9 rounded-full bg-soft-blue text-primary-navy flex items-center justify-center font-label">{data.student.user.name.slice(0, 1)}</span>}
          </AccountMenu>
        </div>
      </div>
    </header>

    <main className="flex-1 max-w-[1240px] w-full mx-auto px-page-margin lg:px-gutter-xl pt-gutter-lg pb-28 lg:pb-section-sm flex flex-col gap-gutter-xl">


      <section className="bg-warm-cream dark:bg-dark-surface-container rounded-2xl p-gutter-lg lg:p-gutter-xl border border-primary-gold/25 flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-sm max-w-2xl">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-mint text-on-pastel-mint font-label text-label-sm">{course.level ? levelLabel(course.level, english) : "دورة تعليمية"}</span>
            <span className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-sm">مع <bdi dir="auto">{course.teacherName}</bdi></span>
          </div>
          <h1 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy dark:text-dark-on-surface">
            <bdi dir="auto">{course.title}</bdi>
          </h1>
          <div className="flex items-center gap-gutter-md pt-gutter-xs">
            <div className="flex-1 max-w-md h-3.5 rounded-full bg-light-surface-container-lowest overflow-hidden">
              <div className="h-full rounded-full bg-primary-gold" style={{ width: `${course.total ? course.completed / course.total * 100 : 0}%` }}></div>
            </div>
            <span className="font-label text-label-sm text-primary-navy dark:text-dark-on-surface tabular-nums">{formatNumber(english ? 'en' : 'ar', course.completed)} من {formatNumber(english ? 'en' : 'ar', course.total)} درساً</span>
          </div>
        </div>
        <a href={current ? `/student/lessons/${current.id}` : `/student/courses/${course.id}`} className="inline-flex items-center justify-center gap-gutter-sm min-h-[52px] px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B] shrink-0">
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">play_arrow</span>
          <span>{current ? "متابعة الدرس الحالي" : "مراجعة الدروس"}</span>
        </a>
      </section>


      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">


        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          {course.completed > 0 && <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl p-gutter-lg border border-light-outline-variant/50 flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div>
                <span className="font-label text-label-sm text-light-success">{formatNumber(english ? 'en' : 'ar', course.completed)} من {formatNumber(english ? 'en' : 'ar', course.total)} دروس مكتملة</span>
                <h2 data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">الدروس المكتملة</h2>
              </div>
              <span className="material-symbols-outlined text-light-success text-[28px]" aria-hidden="true">verified</span>
            </div>
          </div>}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl p-gutter-lg border-2 border-primary-gold/60 flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div>
                <span className="font-label text-label-sm text-light-secondary">{course.completed === course.total && course.total ? "مكتملة" : "قيد التعلم"}</span>
                <h2 data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy dark:text-dark-on-surface">دروس الدورة</h2>
              </div>
              <span className="px-gutter-md py-gutter-xs rounded-full bg-pastel-butter text-on-pastel-butter font-label text-label-sm tabular-nums">{formatNumber(english ? 'en' : 'ar', course.completed)} / {formatNumber(english ? 'en' : 'ar', course.total)} دروس</span>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              {course.contents.length ? course.contents.map((lesson, index) => <div key={lesson.id} className={`p-gutter-md rounded-lg flex items-center justify-between gap-gutter-md ${lesson.completed ? "bg-light-surface-container-low dark:bg-dark-surface-container-high" : lesson.unlocked ? "bg-warm-cream dark:bg-dark-surface-container-high border border-primary-gold" : "bg-light-surface-container dark:bg-dark-surface-container-low"}`}>
                <div className="flex items-center gap-gutter-md">
                  {lesson.unlocked && !lesson.completed ? <span className="w-10 h-10 rounded-full bg-primary-gold text-deep-navy flex items-center justify-center shrink-0"><span className="material-symbols-outlined text-[22px]" aria-hidden="true">play_arrow</span></span> : <span className={`material-symbols-outlined text-[24px] ${lesson.completed ? 'text-light-success' : 'text-light-on-surface-variant'}`} aria-hidden="true">{lesson.completed ? 'check_circle' : 'lock'}</span>}
                  <div>
                    <p className={`font-title text-title-md ${lesson.unlocked ? 'text-primary-navy dark:text-dark-on-surface' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'}`}>{index + 1}. <bdi dir="auto">{lesson.title}</bdi></p>
                    <p className="font-body text-label-sm text-light-on-surface-variant">{lesson.completed ? "مكتمل" : lesson.unlocked ? "الدرس الحالي" : "مقفل"} • {lesson.duration} دقائق</p>
                  </div>
                </div>
                {lesson.unlocked && <a href={`/student/lessons/${lesson.id}`} className={`inline-flex items-center justify-center min-h-11 rounded-full font-label text-label-sm ${lesson.completed ? 'px-gutter-md bg-soft-blue text-primary-navy' : 'px-gutter-lg bg-primary-gold text-deep-navy shadow-[0_3px_0_#C9810B]'}`}>{lesson.completed ? "مراجعة" : "ابدأ الدرس"}</a>}
              </div>) : <p className="font-body text-body-md">لم تُنشر دروس لهذه الدورة بعد.</p>}
            </div>
          </div>
        </div>


        <aside className="lg:col-span-4 flex flex-col gap-gutter-lg">

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container rounded-xl p-gutter-lg border border-light-outline-variant/50 flex flex-col gap-gutter-md">
            <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy dark:text-dark-on-surface">المواد التعليمية</h3>
            <div className="flex flex-col gap-gutter-sm">
              {materials.length ? materials.map(material => <a key={material.id} href={material.contentUrl || '#'} target="_blank" rel="noopener noreferrer" className="p-gutter-sm rounded-md bg-soft-blue/60 hover:bg-soft-blue flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-primary-navy text-[22px]" aria-hidden="true">menu_book</span>
                <span className="font-label text-label-sm text-primary-navy"><bdi dir="auto">{material.title}</bdi></span>
              </a>) : <p className="font-body text-label-sm">لا توجد مواد منشورة حالياً.</p>}
            </div>
          </div>


          <div className="bg-pastel-mint text-on-pastel-mint rounded-xl p-gutter-lg border border-on-pastel-mint/10 flex flex-col gap-gutter-sm">
            <h3 data-design-text-token="title-md" className="font-title text-title-md">أنشطة تفاعلية</h3>
            <p className="font-body text-label-sm">اعرض أنشطة الكتابة المرتبطة بواجباتك الحالية.</p>
            <Link prefetch={false} href="/student/homework" className="inline-flex items-center justify-center min-h-11 px-gutter-md rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-sm self-start mt-1">افتح تدريب الكتابة</Link>
          </div>


          <div className="bg-pastel-peach text-on-pastel-peach rounded-xl p-gutter-lg border border-on-pastel-peach/10 flex flex-col gap-gutter-sm">
            <h3 data-design-text-token="title-md" className="font-title text-title-md">واجب الوحدة</h3>
            <p className="font-body text-label-sm">اعرض الواجبات المنشورة لهذه الدورة.</p>
            <Link prefetch={false} href="/student/homework" className="inline-flex items-center justify-center min-h-11 px-gutter-md rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-sm self-start mt-1">حل الواجب الآن</Link>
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
