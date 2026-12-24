'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useMobileHomepage } from './useMobileHomepage';
import MonthlyCatalog from './MonthlyCatalog';
import StitchIcon from './StitchIcon';

function DesktopHomepage() {
  return (
    <div className="stitch-desktop">
      <main id="top">
      <section className="bg-warm-cream py-section-sm lg:py-section-lg border-b border-primary-gold/15">
        <div className="max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
            <div>
              <span data-component-id="badge-status" data-component-type="badge" data-component-variant="status" role="status" className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-primary-navy border border-primary-gold/30">
                <StitchIcon name="star" className="text-[18px] text-primary-gold" />
                <span data-design-text-token="label-lg" className="font-label text-label-lg">
                  تعليم العربية للأطفال • حصص مباشرة وتعلّم تفاعلي
                </span>
              </span>
            </div>
            <h1 data-design-text-token="display-lg" className="font-display text-display-lg-mobile lg:text-display-lg text-primary-navy text-balance">
              تعلّم العربية بمتعة اللعب
            </h1>
            <p data-design-text-token="body-lg" className="font-body text-body-md lg:text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
              منصة تعليمية متكاملة تجمع بين الحصص المباشرة، والألعاب التفاعلية، والحيوانات الأليفة الافتراضية، مع تقارير واضحة تمنح الأهل راحة البال.
            </p>
            <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
              <Link prefetch={false} data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" className="inline-flex items-center justify-center gap-gutter-sm min-h-14 px-gutter-xl py-gutter-md rounded-full bg-primary-gold text-deep-navy font-label shadow-[0_4px_0_#C9810B] hover:bg-bright-gold active:translate-y-[2px] active:shadow-[0_2px_0_#C9810B] transition-transform duration-button-press ease-button-press whitespace-nowrap" href="/register">
                <StitchIcon name="rocket_launch" className="text-[22px]" />
                <span data-design-text-token="label-lg" className="font-label text-label-lg">
                  ابدأ رحلة طفلك
                </span>
              </Link>
              <Link prefetch={false} data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" className="inline-flex items-center justify-center gap-gutter-sm min-h-14 px-gutter-xl py-gutter-md rounded-full bg-light-surface-container-lowest text-primary-navy border-2 border-primary-navy/15 font-label hover:border-primary-navy/35 transition-colors duration-button-press whitespace-nowrap" href="/contact">
                <StitchIcon name="quiz" className="text-[20px] text-primary-navy" />
                <span data-design-text-token="label-lg" className="font-label text-label-lg">
                  استفسر عن تحديد المستوى
                </span>
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-gutter-md lg:gap-gutter-lg pt-gutter-md border-t border-primary-navy/10">
              <div>
                <p dir="ltr" data-design-text-token="en-display" className="font-display text-title-md lg:text-en-display text-primary-navy tabular-nums">
                  حصص مباشرة
                </p>
                <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                  منصة مداد
                </p>
              </div>
              <div>
                <p dir="ltr" data-design-text-token="en-display" className="font-display text-title-md lg:text-en-display text-primary-navy tabular-nums">
                  تعلم تفاعلي
                </p>
                <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                  منصة مداد
                </p>
              </div>
              <div>
                <p dir="ltr" data-design-text-token="en-display" className="font-display text-title-md lg:text-en-display text-primary-navy tabular-nums">
                  متابعة للأهل
                </p>
                <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                  منصة مداد
                </p>
              </div>
            </div>
          </div>
          <div className="lg:col-span-6 flex items-center justify-center">
            <Image width={951} height={694} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/hero_mascot_art.png" alt="الطفل العربي ورفيقه الثعلب البرتقالي في أكاديمية مداد" className="w-full max-w-[560px] h-auto object-contain" />
          </div>
        </div>
      </section>
      <section id="benefits" className="py-section-sm lg:py-section-lg max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl w-full flex flex-col gap-gutter-xl">
        <div className="max-w-2xl flex flex-col gap-gutter-sm">
          <h2 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
            تجربة تعليمية مصممة لعقل الطفل وقلب ولي الأمر
          </h2>
          <p data-design-text-token="body-lg" className="font-body text-body-md lg:text-body-lg text-light-on-surface-variant">
            واجهة بسيطة يبدأ فيها الطفل اللعب والتعلم فوراً دون قراءة تعليمات معقدة.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
          <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col gap-gutter-md h-full">
            <div className="w-12 h-12 rounded-md bg-soft-blue text-primary-navy flex items-center justify-center">
              <StitchIcon name="video_chat" className="text-[26px]" />
            </div>
            <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
              حصص مباشرة تفاعلية
            </h3>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
              دروس فردية أو في مجموعات صغيرة مع معلمين مؤهلين للأطفال.
            </p>
          </article>
          <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col gap-gutter-md h-full">
            <div className="w-12 h-12 rounded-md bg-pastel-butter text-on-pastel-butter flex items-center justify-center">
              <StitchIcon name="sports_esports" className="text-[26px]" />
            </div>
            <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
              ألعاب وتحديات ذكية
            </h3>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
              مهام يومية قصيرة تحوّل القراءة والنطق إلى متعة مستمرة.
            </p>
          </article>
          <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col gap-gutter-md h-full">
            <div className="w-12 h-12 rounded-md bg-pastel-mint text-on-pastel-mint flex items-center justify-center">
              <StitchIcon name="route" className="text-[26px]" />
            </div>
            <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
              رحلة تعلم مخصصة
            </h3>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
              تبدأ باختبار مستوى مجاني يبني خطة تناسب قدرات طفلك.
            </p>
          </article>
          <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col gap-gutter-md h-full">
            <div className="w-12 h-12 rounded-md bg-pastel-lavender text-on-pastel-lavender flex items-center justify-center">
              <StitchIcon name="pets" className="text-[26px]" />
            </div>
            <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
              رفيق افتراضي ومكافآت
            </h3>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
              يجمع الطفل النجوم والمقتنيات ليعتني برفيقه الثعلب اللطيف.
            </p>
          </article>
        </div>
      </section>
      <div id="courses"><MonthlyCatalog /></div>
      <section id="games" className="py-section-sm lg:py-section-lg max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl w-full flex flex-col gap-gutter-xl">
        <div className="max-w-2xl flex flex-col gap-gutter-sm">
          <h2 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
            عوالم الألعاب التفاعلية
          </h2>
          <p data-design-text-token="body-lg" className="font-body text-body-md lg:text-body-lg text-light-on-surface-variant">
            كل مهارة لغوية تتحول إلى مغامرة ممتعة يجمع فيها الطفل النجوم والمقتنيات.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
          <article data-component-id="card-game-mint" data-component-type="card" data-component-variant="action" className="bg-pastel-mint text-on-pastel-mint rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
            <div className="flex flex-col gap-gutter-md">
              <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_letters.png" alt="جزيرة صيد الحروف" className="w-full h-52 object-cover rounded-md" />
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-pastel-mint/80">
                  عالم الحروف
                </span>
                <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-mint">
                  جزيرة صيد الحروف
                </h3>
                <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-mint/85">
                  تحدٍّ صوتي سريع يميز فيه الطفل الحرف الصحيح ويكسب نجوماً فورية.
                </p>
              </div>
            </div>
            <button type="button" className="self-start inline-flex items-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-lg hover:bg-warm-cream transition-colors whitespace-nowrap" disabled={true}>
              معاينة قريباً
            </button>
          </article>
          <article data-component-id="card-game-peach" data-component-type="card" data-component-variant="action" className="bg-pastel-peach text-on-pastel-peach rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
            <div className="flex flex-col gap-gutter-md">
              <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_stories.png" alt="غابة القصص التفاعلية" className="w-full h-52 object-cover rounded-md" />
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-pastel-peach/80">
                  عالم القراءة
                </span>
                <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-peach">
                  غابة القصص التفاعلية
                </h3>
                <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-peach/85">
                  يرتّب الطفل الكلمات ليكمل القصة ويفتح مشاهد ومكافآت جديدة.
                </p>
              </div>
            </div>
            <button type="button" className="self-start inline-flex items-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-lg hover:bg-warm-cream transition-colors whitespace-nowrap" disabled={true}>
              معاينة قريباً
            </button>
          </article>
          <article data-component-id="card-game-lavender" data-component-type="card" data-component-variant="action" className="bg-pastel-lavender text-on-pastel-lavender rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
            <div className="flex flex-col gap-gutter-md">
              <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_pet.png" alt="بيت الثعلب والمكافآت" className="w-full h-52 object-cover rounded-md" />
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-pastel-lavender/80">
                  الرفيق الافتراضي
                </span>
                <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-lavender">
                  بيت الثعلب والمكافآت
                </h3>
                <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-lavender/85">
                  يستخدم الطفل نجومه لتجهيز رفيقه الثعلب وجمع الأوسمة القابلة للاقتناء.
                </p>
              </div>
            </div>
            <button type="button" className="self-start inline-flex items-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-lg hover:bg-warm-cream transition-colors whitespace-nowrap" disabled={true}>
              معاينة قريباً
            </button>
          </article>
        </div>
      </section>
      <section id="parents" className="bg-soft-blue py-section-sm lg:py-section-lg">
        <div className="max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <h2 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
                رحلة واضحة من اليوم الأول
              </h2>
              <p data-design-text-token="body-lg" className="font-body text-body-md lg:text-body-lg text-light-on-surface-variant">
                أربع خطوات تضمن للطفل التقدم بثقة، وللأهل متابعة دقيقة.
              </p>
            </div>
            <div className="flex flex-col gap-gutter-md">
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
                <div className="w-11 h-11 rounded-full bg-primary-gold text-deep-navy font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
                  1
                </div>
                <div>
                  <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                    تحديد المستوى مجاناً
                  </h3>
                  <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                    تقييم تفاعلي سريع يحدد المهارات الحالية بدقة.
                  </p>
                </div>
              </div>
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
                <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
                  2
                </div>
                <div>
                  <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                    خطة تعلم شخصية
                  </h3>
                  <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                    مسار مخصص يجمع الدروس المباشرة والألعاب.
                  </p>
                </div>
              </div>
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
                <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
                  3
                </div>
                <div>
                  <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                    حصص مباشرة وتحديات يومية
                  </h3>
                  <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                    ممارسة مستمرة تحافظ على شغف الطفل.
                  </p>
                </div>
              </div>
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
                <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
                  4
                </div>
                <div>
                  <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                    تقارير أسبوعية للأهل
                  </h3>
                  <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                    ملخص واضح للإنجازات وملاحظات المعلم.
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="bg-light-surface-container-lowest rounded-2xl p-gutter-lg lg:p-gutter-xl border border-light-outline-variant/40 shadow-[0_24px_48px_-12px_rgba(9,59,84,0.12)] flex flex-col gap-gutter-lg">
              <div className="flex items-center justify-between border-b border-light-outline-variant/30 pb-gutter-md gap-gutter-sm">
                <div className="flex items-center gap-gutter-md">
                  <div className="w-12 h-12 rounded-full bg-warm-cream text-primary-navy flex items-center justify-center font-title text-title-lg shrink-0">
                    ز
                  </div>
                  <div>
                    <p data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy">
                      مثال توضيحي للوحة ولي الأمر
                    </p>
                    <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                      بيانات توضيحية لواجهة ولي الأمر
                    </p>
                  </div>
                </div>
                <span className="px-gutter-md py-gutter-xs rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm whitespace-nowrap">
                  تقدّم ممتاز
                </span>
              </div>
              <div className="grid grid-cols-3 gap-gutter-sm lg:gap-gutter-md">
                <div className="bg-light-surface-container rounded-md p-gutter-md">
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    الحروف المتقنة
                  </p>
                  <p className="font-title text-title-lg text-primary-navy tabular-nums mt-1">
                    18 / 28
                  </p>
                </div>
                <div className="bg-light-surface-container rounded-md p-gutter-md">
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    وقت التعلّم
                  </p>
                  <p className="font-title text-title-lg text-primary-navy tabular-nums mt-1">
                    145 د
                  </p>
                </div>
                <div className="bg-pastel-butter rounded-md p-gutter-md">
                  <p className="font-label text-label-sm text-on-pastel-butter">
                    النجوم المكتسبة
                  </p>
                  <p className="font-title text-title-lg text-on-pastel-butter tabular-nums mt-1">
                    120
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between font-label text-label-sm text-primary-navy">
                  <span>
                    إتقان القراءة السمعية
                  </span>
                  <span className="tabular-nums">
                    78%
                  </span>
                </div>
                <div className="w-full h-3 rounded-full bg-soft-blue overflow-hidden">
                  <div className="h-3 rounded-full bg-primary-gold w-4/5">
                  </div>
                </div>
              </div>
              <div className="bg-warm-cream rounded-md p-gutter-md flex items-center gap-gutter-sm">
                <StitchIcon name="chat" className="text-primary-navy text-[20px] shrink-0" />
                <div>
                  <p className="font-label text-label-sm text-primary-navy">
                    ملاحظة المعلمة سارة:
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    أظهر زيد تحسناً رائعاً في نطق الحروف اللثوية وشارك بحماس في قصة اليوم.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section id="faq" className="py-section-sm lg:py-section-lg max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl w-full grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
        <div className="lg:col-span-4 flex flex-col gap-gutter-sm">
          <h2 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
            الأسئلة الشائعة
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
            إجابات واضحة لأكثر ما يهم أولياء الأمور قبل التسجيل.
          </p>
        </div>
        <div className="lg:col-span-8 flex flex-col gap-gutter-md">
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50" open={true}>
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-md">
              <span>
                ما الفئة العمرية المناسبة لأكاديمية مداد؟
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[22px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              تساعد الأكاديمية الأسرة في اختيار دورة تناسب مستوى الطفل واحتياجاته.
            </p>
          </details>
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50">
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-md">
              <span>
                هل اختبار تحديد المستوى مجاني؟
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[22px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              تحديد المستوى اختياري ومجاني، وتساعد الأكاديمية الأسرة في اختيار المسار المناسب.
            </p>
          </details>
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50">
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-md">
              <span>
                هل الحصص المباشرة فردية أم جماعية؟
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[22px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              نوفر كلا الخيارين؛ يمكنكم اختيار حصص فردية مركزة أو مجموعات صغيرة متفاعلة حسب تفضيل طفلكم.
            </p>
          </details>
        </div>
      </section>
      <section id="register" className="pb-section-sm lg:pb-section-lg max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl w-full">
        <div className="bg-primary-navy text-light-on-primary rounded-2xl p-gutter-xl lg:p-section-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-gutter-xl">
          <div className="flex flex-col gap-gutter-sm max-w-xl">
            <h2 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-primary text-balance">
              اجعل العربية مغامرة طفلك المفضلة اليوم
            </h2>
            <p data-design-text-token="body-lg" className="font-body text-body-md lg:text-body-lg text-soft-blue text-pretty">
              ابدأ باختبار تحديد المستوى المجاني واكتشف كيف يتحول التعلم إلى متعة يومية.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-md shrink-0">
            <Link prefetch={false} type="button" className="min-h-14 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B] hover:bg-bright-gold transition-colors whitespace-nowrap" href="/register">
              ابدأ رحلة طفلك
            </Link>
            <Link prefetch={false} type="button" className="min-h-14 px-gutter-xl rounded-full bg-deep-navy text-light-on-primary border border-soft-blue/30 font-label text-label-lg hover:bg-primary-navy transition-colors whitespace-nowrap" href="/contact">
              استفسر عن تحديد المستوى
            </Link>
          </div>
        </div>
      </section>
      </main>
    </div>
  );
}

function MobileHomepage() {
  return (
    <div className="stitch-mobile">
      <main id="top-mobile">
      <section className="bg-warm-cream px-page-margin pt-gutter-xl pb-section-sm rounded-b-2xl">
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-sm">
            <span data-component-id="badge-status" data-component-type="badge" data-component-variant="status" role="status" className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-primary-navy border border-primary-gold/30">
              <StitchIcon name="star" className="text-[16px] text-primary-gold" />
              <span data-design-text-token="label-sm" className="font-label text-label-sm">
                تعليم العربية للأطفال
              </span>
            </span>
          </div>
          <div className="flex flex-col gap-gutter-md">
            <h1 data-design-text-token="display-lg-mobile" className="font-display text-display-lg-mobile text-primary-navy text-balance">
              تعلّم العربية بمتعة اللعب
            </h1>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant text-pretty">
              منصة تعليمية تفاعلية تجمع الحصص المباشرة والألعاب الذكية والرفيق الافتراضي، ليحب طفلك لغته العربية ويثق الأهل بتقدمه.
            </p>
          </div>
          <div className="flex items-center justify-center">
            <Image width={951} height={694} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/hero_mascot_art.png" alt="شخصية الطفل العربي مع رفيقه الثعلب البرتقالي في عالم مداد" className="w-full max-w-[320px] h-auto object-contain" />
          </div>
          <div className="flex flex-col gap-gutter-md">
            <Link prefetch={false} data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-14 px-gutter-xl py-gutter-md rounded-full bg-primary-gold text-deep-navy font-label shadow-[0_4px_0_#C9810B] active:translate-y-[2px] active:shadow-[0_2px_0_#C9810B] transition-transform duration-button-press ease-button-press" href="/register">
              <StitchIcon name="rocket_launch" className="text-[22px]" />
              <span data-design-text-token="label-lg" className="font-label text-label-lg">
                ابدأ رحلة طفلك
              </span>
            </Link>
            <Link prefetch={false} data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-14 px-gutter-xl py-gutter-md rounded-full bg-light-surface-container-lowest text-primary-navy border-2 border-primary-navy/15 font-label" href="/contact">
              <StitchIcon name="quiz" className="text-[20px] text-primary-navy" />
              <span data-design-text-token="label-lg" className="font-label text-label-lg">
                استفسر عن تحديد المستوى
              </span>
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm">
            <div className="bg-light-surface-container-lowest rounded-md p-gutter-sm text-center">
              <p dir="ltr" data-design-text-token="title-md" className="font-display text-title-md text-primary-navy tabular-nums">
                حصص مباشرة
              </p>
              <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                طالب نشط
              </p>
            </div>
            <div className="bg-light-surface-container-lowest rounded-md p-gutter-sm text-center">
              <p dir="ltr" data-design-text-token="title-md" className="font-display text-title-md text-primary-navy tabular-nums">
                تعلم تفاعلي
              </p>
              <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                تقييم الأهل
              </p>
            </div>
            <div className="bg-light-surface-container-lowest rounded-md p-gutter-sm text-center">
              <p dir="ltr" data-design-text-token="title-md" className="font-display text-title-md text-primary-navy tabular-nums">
                متابعة للأهل
              </p>
              <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                بيئة آمنة
              </p>
            </div>
          </div>
        </div>
      </section>
      <section id="benefits-mobile" className="px-page-margin flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h2 data-design-text-token="headline-lg-mobile" className="font-headline text-headline-lg-mobile text-primary-navy">
            لماذا يحب الأطفال وأولياء الأمور مداد؟
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
            تجربة تعليمية مصممة ليفهمها الطفل فوراً دون تعقيد.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-gutter-md">
          <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_8px_24px_-8px_rgba(9,59,84,0.06)] flex items-start gap-gutter-md">
            <div className="w-12 h-12 rounded-md bg-soft-blue text-primary-navy flex items-center justify-center shrink-0">
              <StitchIcon name="video_chat" className="text-[26px]" />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                حصص مباشرة فردية وجماعية
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                فصول افتراضية تفاعلية مع معلمين متخصصين في تعليم العربية للأطفال.
              </p>
            </div>
          </article>
          <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_8px_24px_-8px_rgba(9,59,84,0.06)] flex items-start gap-gutter-md">
            <div className="w-12 h-12 rounded-md bg-pastel-butter text-on-pastel-butter flex items-center justify-center shrink-0">
              <StitchIcon name="sports_esports" className="text-[26px]" />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                ألعاب تعليمية ومكافآت يومية
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                تحديات قصيرة تمنح الطفل نجوماً ومقتنيات لرعاية رفيقه الافتراضي.
              </p>
            </div>
          </article>
          <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_8px_24px_-8px_rgba(9,59,84,0.06)] flex items-start gap-gutter-md">
            <div className="w-12 h-12 rounded-md bg-pastel-mint text-on-pastel-mint flex items-center justify-center shrink-0">
              <StitchIcon name="route" className="text-[26px]" />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                مسار مخصص لمستوى طفلك
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                يبدأ باختبار تحديد مستوى ذكي يضبط الدروس وفق سرعة الطفل.
              </p>
            </div>
          </article>
        </div>
      </section>
      <div id="courses-mobile"><MonthlyCatalog /></div>
      <section id="games-mobile" className="px-page-margin flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h2 data-design-text-token="headline-lg-mobile" className="font-headline text-headline-lg-mobile text-primary-navy">
            عالم الألعاب والمغامرات
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
            كل درس يتحول إلى مغامرة مشوّقة مع الثعلب رفيق التعلم.
          </p>
        </div>
        <div className="flex flex-col gap-gutter-md">
          <article data-component-id="card-game-mint" data-component-type="card" data-component-variant="action" className="bg-pastel-mint text-on-pastel-mint rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_letters.png" alt="جزيرة مغامرة صيد الحروف" className="w-full h-44 object-cover rounded-md" />
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-pastel-mint/80">
                تحدي التمييز الصوتي
              </span>
              <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-mint">
                جزيرة صيد الحروف
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-mint/85">
                يستمع الطفل لصوت الحرف ويلتقطه قبل انتهاء الوقت ليربح نجوماً ذهبية.
              </p>
            </div>
          </article>
          <article data-component-id="card-game-peach" data-component-type="card" data-component-variant="action" className="bg-pastel-peach text-on-pastel-peach rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_stories.png" alt="غابة القصص التفاعلية" className="w-full h-44 object-cover rounded-md" />
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-pastel-peach/80">
                تحدي تكوين الجمل
              </span>
              <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-peach">
                غابة القصص التفاعلية
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-peach/85">
                يرتّب الطفل الكلمات ليكمل أحداث القصة ويفتح فصلاً جديداً.
              </p>
            </div>
          </article>
          <article data-component-id="card-game-lavender" data-component-type="card" data-component-variant="action" className="bg-pastel-lavender text-on-pastel-lavender rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_pet.png" alt="رفيق التعلم والمكافآت" className="w-full h-44 object-cover rounded-md" />
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-pastel-lavender/80">
                الحيوان الأليف والمكافآت
              </span>
              <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-lavender">
                بيت الثعلب والمكافآت
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-lavender/85">
                يستخدم الطفل نقاطه لتطوير رفيقه الافتراضي وجمع الأوسمة النادرة.
              </p>
            </div>
          </article>
        </div>
      </section>
      <section className="bg-soft-blue px-page-margin py-section-sm flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h2 data-design-text-token="headline-lg-mobile" className="font-headline text-headline-lg-mobile text-primary-navy">
            كيف تبدأ رحلة طفلك؟
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
            أربع خطوات بسيطة من التقييم المجاني إلى الإتقان.
          </p>
        </div>
        <div className="flex flex-col gap-gutter-md">
          <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
            <div className="w-11 h-11 rounded-full bg-primary-gold text-deep-navy font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
              1
            </div>
            <div>
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                تحديد المستوى مجاناً
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                تحديد المستوى اختياري ومجاني؛ تواصل مع الأكاديمية لمعرفة خطواته.
              </p>
            </div>
          </div>
          <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
            <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
              2
            </div>
            <div>
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                بناء المسار الشخصي
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                خطة أسبوعية تجمع الحصص والألعاب المناسبة لعمره.
              </p>
            </div>
          </div>
          <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
            <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
              3
            </div>
            <div>
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                حصص مباشرة ومهام يومية
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                تفاعل مباشر مع المعلم وممارسة يومية محفّزة.
              </p>
            </div>
          </div>
          <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
            <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
              4
            </div>
            <div>
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                إنجازات وتقارير واضحة
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                شهادات للطفل وملخص أسبوعي شامل لولي الأمر.
              </p>
            </div>
          </div>
        </div>
      </section>
      <section id="parents-mobile" className="px-page-margin flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h2 data-design-text-token="headline-lg-mobile" className="font-headline text-headline-lg-mobile text-primary-navy">
            اطمئن على تقدّم طفلك بوضوح
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
            لوحة ولي الأمر تعرض لك المهارات المكتسبة وساعات التعلم دون تعقيد.
          </p>
        </div>
        <div className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-10 h-10 rounded-full bg-warm-cream text-primary-navy flex items-center justify-center font-title text-title-md">
                ز
              </div>
              <div>
                <p data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                  مثال توضيحي لتقرير أسبوعي
                </p>
                <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                  المستوى التمهيدي • الأسبوع 4
                </p>
              </div>
            </div>
            <span className="px-gutter-md py-gutter-xs rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm">
              تقدّم ممتاز
            </span>
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="bg-light-surface-container rounded-md p-gutter-md">
              <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                الحروف المتقنة
              </p>
              <p data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy tabular-nums mt-1">
                18 / 28
              </p>
            </div>
            <div className="bg-light-surface-container rounded-md p-gutter-md">
              <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                وقت التعلّم
              </p>
              <p data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy tabular-nums mt-1">
                145 دقيقة
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between text-label-sm font-label">
              <span className="text-primary-navy">
                إتقان القراءة السمعية
              </span>
              <span className="text-primary-navy tabular-nums">
                78%
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-soft-blue overflow-hidden">
              <div className="h-3 rounded-full bg-primary-gold w-4/5">
              </div>
            </div>
          </div>
        </div>
      </section>
      <section id="faq-mobile" className="px-page-margin flex flex-col gap-gutter-lg">
        <h2 data-design-text-token="headline-lg-mobile" className="font-headline text-headline-lg-mobile text-primary-navy">
          الأسئلة الشائعة
        </h2>
        <div className="flex flex-col gap-gutter-sm">
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-md border border-light-outline-variant/50" open={true}>
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-sm">
              <span>
                ما العمر المناسب للانضمام إلى أكاديمية مداد؟
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[20px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              تتوفر دورات تناسب مستويات مختلفة؛ استعرض الدورات المتاحة لمعرفة التفاصيل.
            </p>
          </details>
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-md border border-light-outline-variant/50">
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-sm">
              <span>
                هل اختبار تحديد المستوى مجاني؟
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[20px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              تحديد المستوى اختياري ومجاني. تواصلوا مع الأكاديمية لمعرفة خطوات التقييم المتاحة.
            </p>
          </details>
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-md border border-light-outline-variant/50">
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-sm">
              <span>
                هل تتوفر حصص فردية أم جماعية فقط؟
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[20px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              نوفر الخيارين معاً؛ يمكنكم اختيار الحصص الفردية للتركيز المكثف أو المجموعات الصغيرة للتفاعل الاجتماعي.
            </p>
          </details>
        </div>
      </section>
      <section id="register-mobile" className="px-page-margin">
        <div className="bg-primary-navy text-light-on-primary rounded-2xl p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
          <h2 data-design-text-token="headline-lg-mobile" className="font-headline text-headline-lg-mobile text-light-on-primary text-balance">
            اجعل العربية مغامرة طفلك المفضلة اليوم
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-soft-blue text-pretty">
            ابدأ باختبار تحديد المستوى المجاني واكتشف المسار الأنسب لطفلك في دقائق.
          </p>
          <div className="w-full flex flex-col gap-gutter-sm pt-gutter-xs">
            <Link prefetch={false} type="button" className="w-full min-h-14 rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B]" href="/register">
              ابدأ رحلة طفلك
            </Link>
            <Link prefetch={false} type="button" className="w-full min-h-12 rounded-full bg-deep-navy text-light-on-primary border border-soft-blue/25 font-label text-label-lg" href="/contact">
              استفسر عن تحديد المستوى
            </Link>
          </div>
        </div>
      </section>
      </main>
    </div>
  );
}

export default function StitchHomepageSections() {
  const mobile = useMobileHomepage();
  return mobile ? <div className="stitch-mobile-shell"><MobileHomepage /></div> : <div className="stitch-desktop-shell"><DesktopHomepage /></div>;
}
