'use client';
import { useLanguage } from '@/components/shared/LanguageProvider';
import { homeMessages } from '@/components/homeMessages';

import Image from 'next/image';
import Link from 'next/link';
import { useMobileHomepage } from './useMobileHomepage';
import MonthlyCatalog from './MonthlyCatalog';
import StitchIcon from './StitchIcon';

function DesktopHomepage() {
  const { language } = useLanguage();
  const copy = homeMessages[language];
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
                  {copy.heroBadge}
                </span>
              </span>
            </div>
            <h1 data-design-text-token="display-lg" className="font-display text-display-lg-mobile lg:text-display-lg text-primary-navy text-balance">
              {copy.headline}
            </h1>
            <p data-design-text-token="body-lg" className="font-body text-body-md lg:text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
              {copy.heroSummary}
            </p>
            <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
              <Link prefetch={false} data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" className="inline-flex items-center justify-center gap-gutter-sm min-h-14 px-gutter-xl py-gutter-md rounded-full bg-primary-gold text-deep-navy font-label shadow-[0_4px_0_#C9810B] hover:bg-bright-gold active:translate-y-[2px] active:shadow-[0_2px_0_#C9810B] transition-transform duration-button-press ease-button-press whitespace-nowrap" href="/register">
                <StitchIcon name="rocket_launch" className="text-[22px]" />
                <span data-design-text-token="label-lg" className="font-label text-label-lg">
                  {copy.start}
                </span>
              </Link>
              <Link prefetch={false} data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" className="inline-flex items-center justify-center gap-gutter-sm min-h-14 px-gutter-xl py-gutter-md rounded-full bg-light-surface-container-lowest text-primary-navy border-2 border-primary-navy/15 font-label hover:border-primary-navy/35 transition-colors duration-button-press whitespace-nowrap" href="/contact">
                <StitchIcon name="quiz" className="text-[20px] text-primary-navy" />
                <span data-design-text-token="label-lg" className="font-label text-label-lg">
                  {copy.askPlacement}
                </span>
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-gutter-md lg:gap-gutter-lg pt-gutter-md border-t border-primary-navy/10">
              <div>
                <p dir="ltr" data-design-text-token="en-display" className="font-display text-title-md lg:text-en-display text-primary-navy tabular-nums">
                  {copy.live}
                </p>
                <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                  {copy.platformName}
                </p>
              </div>
              <div>
                <p dir="ltr" data-design-text-token="en-display" className="font-display text-title-md lg:text-en-display text-primary-navy tabular-nums">
                  {copy.interactive}
                </p>
                <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                  {copy.platformName}
                </p>
              </div>
              <div>
                <p dir="ltr" data-design-text-token="en-display" className="font-display text-title-md lg:text-en-display text-primary-navy tabular-nums">
                  {copy.parentUpdates}
                </p>
                <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                  {copy.platformName}
                </p>
              </div>
            </div>
          </div>
          <div className="lg:col-span-6 flex items-center justify-center">
            <Image width={951} height={694} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/hero_mascot_art.png" alt={copy.heroAlt} className="w-full max-w-[560px] h-auto object-contain" />
          </div>
        </div>
      </section>
      <section id="benefits" className="py-section-sm lg:py-section-lg max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl w-full flex flex-col gap-gutter-xl">
        <div className="max-w-2xl flex flex-col gap-gutter-sm">
          <h2 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
            {copy.benefitsTitle}
          </h2>
          <p data-design-text-token="body-lg" className="font-body text-body-md lg:text-body-lg text-light-on-surface-variant">
            {copy.benefitsIntro}
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch">
          <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col gap-gutter-md h-full">
            <div className="w-12 h-12 rounded-md bg-soft-blue text-primary-navy flex items-center justify-center">
              <StitchIcon name="video_chat" className="text-[26px]" />
            </div>
            <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
              {copy.liveTitle}
            </h3>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
              {copy.liveBody}
            </p>
          </article>
          <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col gap-gutter-md h-full">
            <div className="w-12 h-12 rounded-md bg-pastel-butter text-on-pastel-butter flex items-center justify-center">
              <StitchIcon name="sports_esports" className="text-[26px]" />
            </div>
            <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
              {copy.gamesTitle}
            </h3>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
              {copy.gamesBody}
            </p>
          </article>
          <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col gap-gutter-md h-full">
            <div className="w-12 h-12 rounded-md bg-pastel-mint text-on-pastel-mint flex items-center justify-center">
              <StitchIcon name="route" className="text-[26px]" />
            </div>
            <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
              {copy.pathTitle}
            </h3>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
              {copy.pathBody}
            </p>
          </article>
          <article className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.06)] flex flex-col gap-gutter-md h-full">
            <div className="w-12 h-12 rounded-md bg-pastel-lavender text-on-pastel-lavender flex items-center justify-center">
              <StitchIcon name="pets" className="text-[26px]" />
            </div>
            <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
              {copy.petTitle}
            </h3>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
              {copy.petBody}
            </p>
          </article>
        </div>
      </section>
      <div id="courses"><MonthlyCatalog /></div>
      <section id="games" className="py-section-sm lg:py-section-lg max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl w-full flex flex-col gap-gutter-xl">
        <div className="max-w-2xl flex flex-col gap-gutter-sm">
          <h2 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
            {copy.worldsTitle}
          </h2>
          <p data-design-text-token="body-lg" className="font-body text-body-md lg:text-body-lg text-light-on-surface-variant">
            {copy.worldsIntro}
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-stretch">
          <article data-component-id="card-game-mint" data-component-type="card" data-component-variant="action" className="bg-pastel-mint text-on-pastel-mint rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
            <div className="flex flex-col gap-gutter-md">
              <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_letters.png" alt={copy.letters} className="w-full h-52 object-cover rounded-md" />
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-pastel-mint/80">
                  {copy.lettersTag}
                </span>
                <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-mint">
                  {copy.letters}
                </h3>
                <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-mint/85">
                  {copy.lettersBody}
                </p>
              </div>
            </div>
            <Link prefetch={false} href="/catalog" className="self-start inline-flex items-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-lg hover:bg-warm-cream transition-colors whitespace-nowrap">
              {copy.browse}
            </Link>
          </article>
          <article data-component-id="card-game-peach" data-component-type="card" data-component-variant="action" className="bg-pastel-peach text-on-pastel-peach rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
            <div className="flex flex-col gap-gutter-md">
              <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_stories.png" alt={copy.stories} className="w-full h-52 object-cover rounded-md" />
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-pastel-peach/80">
                  {copy.storiesTag}
                </span>
                <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-peach">
                  {copy.stories}
                </h3>
                <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-peach/85">
                  {copy.storiesBody}
                </p>
              </div>
            </div>
            <Link prefetch={false} href="/catalog" className="self-start inline-flex items-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-lg hover:bg-warm-cream transition-colors whitespace-nowrap">
              {copy.browse}
            </Link>
          </article>
          <article data-component-id="card-game-lavender" data-component-type="card" data-component-variant="action" className="bg-pastel-lavender text-on-pastel-lavender rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md h-full">
            <div className="flex flex-col gap-gutter-md">
              <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_pet.png" alt={copy.fox} className="w-full h-52 object-cover rounded-md" />
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-on-pastel-lavender/80">
                  {copy.foxTag}
                </span>
                <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-lavender">
                  {copy.fox}
                </h3>
                <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-lavender/85">
                  {copy.foxBody}
                </p>
              </div>
            </div>
            <Link prefetch={false} href="/catalog" className="self-start inline-flex items-center gap-gutter-xs min-h-12 px-gutter-lg rounded-full bg-light-surface-container-lowest text-primary-navy font-label text-label-lg hover:bg-warm-cream transition-colors whitespace-nowrap">
              {copy.browse}
            </Link>
          </article>
        </div>
      </section>
      <section id="parents" className="bg-soft-blue py-section-sm lg:py-section-lg">
        <div className="max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
          <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <h2 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-primary-navy">
                {copy.journey}
              </h2>
              <p data-design-text-token="body-lg" className="font-body text-body-md lg:text-body-lg text-light-on-surface-variant">
                {copy.journeyBody}
              </p>
            </div>
            <div className="flex flex-col gap-gutter-md">
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
                <div className="w-11 h-11 rounded-full bg-primary-gold text-deep-navy font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
                  1
                </div>
                <div>
                  <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                    {copy.placementFree}
                  </h3>
                  <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                    {copy.placementBody}
                  </p>
                </div>
              </div>
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
                <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
                  2
                </div>
                <div>
                  <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                    {copy.personalPlan}
                  </h3>
                  <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                    {copy.planBody}
                  </p>
                </div>
              </div>
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
                <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
                  3
                </div>
                <div>
                  <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                    {copy.liveChallenges}
                  </h3>
                  <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                    {copy.practiceBody}
                  </p>
                </div>
              </div>
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
                <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
                  4
                </div>
                <div>
                  <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                    {copy.weekly}
                  </h3>
                  <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                    {copy.weeklyBody}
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
                    {copy.initial}
                  </div>
                  <div>
                    <p data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy">
                      {copy.dashboardExample}
                    </p>
                    <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                      {copy.dashboardData}
                    </p>
                  </div>
                </div>
                <span className="px-gutter-md py-gutter-xs rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm whitespace-nowrap">
                  {copy.progress}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-gutter-sm lg:gap-gutter-md">
                <div className="bg-light-surface-container rounded-md p-gutter-md">
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    {copy.lettersMastered}
                  </p>
                  <p className="font-title text-title-lg text-primary-navy tabular-nums mt-1">
                    18 / 28
                  </p>
                </div>
                <div className="bg-light-surface-container rounded-md p-gutter-md">
                  <p className="font-label text-label-sm text-light-on-surface-variant">
                    {copy.time}
                  </p>
                  <p className="font-title text-title-lg text-primary-navy tabular-nums mt-1">
                    {copy.minutesShort}
                  </p>
                </div>
                <div className="bg-pastel-butter rounded-md p-gutter-md">
                  <p className="font-label text-label-sm text-on-pastel-butter">
                    {copy.stars}
                  </p>
                  <p className="font-title text-title-lg text-on-pastel-butter tabular-nums mt-1">
                    120
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between font-label text-label-sm text-primary-navy">
                  <span>
                    {copy.listening}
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
                    {copy.note}
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {copy.noteBody}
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
            {copy.faq}
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
            {copy.faqBody}
          </p>
        </div>
        <div className="lg:col-span-8 flex flex-col gap-gutter-md">
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50" open={true}>
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-md">
              <span>
                {copy.ageQuestion}
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[22px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              {copy.ageAnswer}
            </p>
          </details>
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50">
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-md">
              <span>
                {copy.placementQuestion}
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[22px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              {copy.placementAnswer}
            </p>
          </details>
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50">
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-md">
              <span>
                {copy.formatQuestion}
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[22px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              {copy.formatAnswer}
            </p>
          </details>
        </div>
      </section>
      <section id="register" className="pb-section-sm lg:pb-section-lg max-w-[1240px] mx-auto px-gutter-lg lg:px-gutter-xl w-full">
        <div className="bg-primary-navy text-light-on-primary rounded-2xl p-gutter-xl lg:p-section-sm flex flex-col lg:flex-row items-start lg:items-center justify-between gap-gutter-xl">
          <div className="flex flex-col gap-gutter-sm max-w-xl">
            <h2 data-design-text-token="headline-lg" className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-primary text-balance">
              {copy.cta}
            </h2>
            <p data-design-text-token="body-lg" className="font-body text-body-md lg:text-body-lg text-soft-blue text-pretty">
              {copy.ctaBody}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-md shrink-0">
            <Link prefetch={false} type="button" className="min-h-14 px-gutter-xl rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B] hover:bg-bright-gold transition-colors whitespace-nowrap" href="/register">
              {copy.start}
            </Link>
            <Link prefetch={false} type="button" className="min-h-14 px-gutter-xl rounded-full bg-deep-navy text-light-on-primary border border-soft-blue/30 font-label text-label-lg hover:bg-primary-navy transition-colors whitespace-nowrap" href="/contact">
              {copy.askPlacement}
            </Link>
          </div>
        </div>
      </section>
      </main>
    </div>
  );
}

function MobileHomepage() {
  const { language } = useLanguage();
  const copy = homeMessages[language];
  return (
    <div className="stitch-mobile">
      <main id="top-mobile">
      <section className="bg-warm-cream px-page-margin pt-gutter-xl pb-section-sm rounded-b-2xl">
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex items-center gap-gutter-sm">
            <span data-component-id="badge-status" data-component-type="badge" data-component-variant="status" role="status" className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-primary-navy border border-primary-gold/30">
              <StitchIcon name="star" className="text-[16px] text-primary-gold" />
              <span data-design-text-token="label-sm" className="font-label text-label-sm">
                {copy.shortBadge}
              </span>
            </span>
          </div>
          <div className="flex flex-col gap-gutter-md">
            <h1 data-design-text-token="display-lg-mobile" className="font-display text-display-lg-mobile text-primary-navy text-balance">
              {copy.headline}
            </h1>
            <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {copy.shortSummary}
            </p>
          </div>
          <div className="flex items-center justify-center">
            <Image width={951} height={694} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/hero_mascot_art.png" alt={copy.shortAlt} className="w-full max-w-[320px] h-auto object-contain" />
          </div>
          <div className="flex flex-col gap-gutter-md">
            <Link prefetch={false} data-component-id="button-primary" data-component-type="button" data-component-variant="primary" type="button" className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-14 px-gutter-xl py-gutter-md rounded-full bg-primary-gold text-deep-navy font-label shadow-[0_4px_0_#C9810B] active:translate-y-[2px] active:shadow-[0_2px_0_#C9810B] transition-transform duration-button-press ease-button-press" href="/register">
              <StitchIcon name="rocket_launch" className="text-[22px]" />
              <span data-design-text-token="label-lg" className="font-label text-label-lg">
                {copy.start}
              </span>
            </Link>
            <Link prefetch={false} data-component-id="button-secondary" data-component-type="button" data-component-variant="secondary" type="button" className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-14 px-gutter-xl py-gutter-md rounded-full bg-light-surface-container-lowest text-primary-navy border-2 border-primary-navy/15 font-label" href="/contact">
              <StitchIcon name="quiz" className="text-[20px] text-primary-navy" />
              <span data-design-text-token="label-lg" className="font-label text-label-lg">
                {copy.askPlacement}
              </span>
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm">
            <div className="bg-light-surface-container-lowest rounded-md p-gutter-sm text-center">
              <p dir="ltr" data-design-text-token="title-md" className="font-display text-title-md text-primary-navy tabular-nums">
                {copy.live}
              </p>
              <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                {copy.activeStudents}
              </p>
            </div>
            <div className="bg-light-surface-container-lowest rounded-md p-gutter-sm text-center">
              <p dir="ltr" data-design-text-token="title-md" className="font-display text-title-md text-primary-navy tabular-nums">
                {copy.interactive}
              </p>
              <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                {copy.rating}
              </p>
            </div>
            <div className="bg-light-surface-container-lowest rounded-md p-gutter-sm text-center">
              <p dir="ltr" data-design-text-token="title-md" className="font-display text-title-md text-primary-navy tabular-nums">
                {copy.parentUpdates}
              </p>
              <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                {copy.safety}
              </p>
            </div>
          </div>
        </div>
      </section>
      <section id="benefits-mobile" className="px-page-margin flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h2 data-design-text-token="headline-lg-mobile" className="font-headline text-headline-lg-mobile text-primary-navy">
            {copy.why}
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
            {copy.whyBody}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-gutter-md">
          <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_8px_24px_-8px_rgba(9,59,84,0.06)] flex items-start gap-gutter-md">
            <div className="w-12 h-12 rounded-md bg-soft-blue text-primary-navy flex items-center justify-center shrink-0">
              <StitchIcon name="video_chat" className="text-[26px]" />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                {copy.classTypes}
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                {copy.classTypesBody}
              </p>
            </div>
          </article>
          <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_8px_24px_-8px_rgba(9,59,84,0.06)] flex items-start gap-gutter-md">
            <div className="w-12 h-12 rounded-md bg-pastel-butter text-on-pastel-butter flex items-center justify-center shrink-0">
              <StitchIcon name="sports_esports" className="text-[26px]" />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                {copy.gameRewards}
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                {copy.gameRewardsBody}
              </p>
            </div>
          </article>
          <article data-component-id="card-elevated" data-component-type="card" data-component-variant="elevated" className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/40 shadow-[0_8px_24px_-8px_rgba(9,59,84,0.06)] flex items-start gap-gutter-md">
            <div className="w-12 h-12 rounded-md bg-pastel-mint text-on-pastel-mint flex items-center justify-center shrink-0">
              <StitchIcon name="route" className="text-[26px]" />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                {copy.levelPath}
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                {copy.levelPathBody}
              </p>
            </div>
          </article>
        </div>
      </section>
      <div id="courses-mobile"><MonthlyCatalog /></div>
      <section id="games-mobile" className="px-page-margin flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h2 data-design-text-token="headline-lg-mobile" className="font-headline text-headline-lg-mobile text-primary-navy">
            {copy.adventures}
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
            {copy.adventuresBody}
          </p>
        </div>
        <div className="flex flex-col gap-gutter-md">
          <article data-component-id="card-game-mint" data-component-type="card" data-component-variant="action" className="bg-pastel-mint text-on-pastel-mint rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_letters.png" alt={copy.lettersAlt} className="w-full h-44 object-cover rounded-md" />
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-pastel-mint/80">
                {copy.sounds}
              </span>
              <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-mint">
                {copy.letters}
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-mint/85">
                {copy.soundsBody}
              </p>
            </div>
          </article>
          <article data-component-id="card-game-peach" data-component-type="card" data-component-variant="action" className="bg-pastel-peach text-on-pastel-peach rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_stories.png" alt={copy.stories} className="w-full h-44 object-cover rounded-md" />
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-pastel-peach/80">
                {copy.sentences}
              </span>
              <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-peach">
                {copy.stories}
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-peach/85">
                {copy.sentencesBody}
              </p>
            </div>
          </article>
          <article data-component-id="card-game-lavender" data-component-type="card" data-component-variant="action" className="bg-pastel-lavender text-on-pastel-lavender rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
            <Image width={1200} height={896} sizes="(max-width: 768px) 100vw, 50vw" loading="eager" src="/stitch/game_world_pet.png" alt={copy.petAlt} className="w-full h-44 object-cover rounded-md" />
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-on-pastel-lavender/80">
                {copy.petRewards}
              </span>
              <h3 data-design-text-token="title-lg" className="font-title text-title-lg text-on-pastel-lavender">
                {copy.fox}
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-on-pastel-lavender/85">
                {copy.foxBody}
              </p>
            </div>
          </article>
        </div>
      </section>
      <section className="bg-soft-blue px-page-margin py-section-sm flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h2 data-design-text-token="headline-lg-mobile" className="font-headline text-headline-lg-mobile text-primary-navy">
            {copy.steps}
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
            {copy.stepsBody}
          </p>
        </div>
        <div className="flex flex-col gap-gutter-md">
          <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
            <div className="w-11 h-11 rounded-full bg-primary-gold text-deep-navy font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
              1
            </div>
            <div>
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                {copy.placementFree}
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                {copy.optionalPlacement}
              </p>
            </div>
          </div>
          <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
            <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
              2
            </div>
            <div>
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                {copy.pathStep}
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                {copy.pathStepBody}
              </p>
            </div>
          </div>
          <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
            <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
              3
            </div>
            <div>
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                {copy.tasks}
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                {copy.tasksBody}
              </p>
            </div>
          </div>
          <div className="bg-light-surface-container-lowest rounded-xl p-gutter-md flex items-center gap-gutter-md">
            <div className="w-11 h-11 rounded-full bg-primary-navy text-light-on-primary font-title text-title-md flex items-center justify-center shrink-0 tabular-nums">
              4
            </div>
            <div>
              <h3 data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                {copy.reportsTitle}
              </h3>
              <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
                {copy.reportsBody}
              </p>
            </div>
          </div>
        </div>
      </section>
      <section id="parents-mobile" className="px-page-margin flex flex-col gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h2 data-design-text-token="headline-lg-mobile" className="font-headline text-headline-lg-mobile text-primary-navy">
            {copy.follow}
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-light-on-surface-variant">
            {copy.followBody}
          </p>
        </div>
        <div className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/50 shadow-[0_12px_32px_-8px_rgba(9,59,84,0.08)] flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-gutter-sm">
              <div className="w-10 h-10 rounded-full bg-warm-cream text-primary-navy flex items-center justify-center font-title text-title-md">
                {copy.initial}
              </div>
              <div>
                <p data-design-text-token="title-md" className="font-title text-title-md text-primary-navy">
                  {copy.exampleReport}
                </p>
                <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                  {copy.introWeek}
                </p>
              </div>
            </div>
            <span className="px-gutter-md py-gutter-xs rounded-full bg-light-success-container text-light-on-success-container font-label text-label-sm">
              {copy.progress}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="bg-light-surface-container rounded-md p-gutter-md">
              <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                {copy.lettersMastered}
              </p>
              <p data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy tabular-nums mt-1">
                18 / 28
              </p>
            </div>
            <div className="bg-light-surface-container rounded-md p-gutter-md">
              <p data-design-text-token="label-sm" className="font-label text-label-sm text-light-on-surface-variant">
                {copy.time}
              </p>
              <p data-design-text-token="title-lg" className="font-title text-title-lg text-primary-navy tabular-nums mt-1">
                {copy.minutesLong}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between text-label-sm font-label">
              <span className="text-primary-navy">
                {copy.listening}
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
          {copy.faq}
        </h2>
        <div className="flex flex-col gap-gutter-sm">
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-md border border-light-outline-variant/50" open={true}>
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-sm">
              <span>
                {copy.joinQuestion}
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[20px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              {copy.joinAnswer}
            </p>
          </details>
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-md border border-light-outline-variant/50">
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-sm">
              <span>
                {copy.placementQuestion}
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[20px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              {copy.placementContact}
            </p>
          </details>
          <details className="bg-light-surface-container-lowest rounded-xl p-gutter-md border border-light-outline-variant/50">
            <summary className="font-title text-title-md text-primary-navy cursor-pointer list-none flex items-center justify-between gap-gutter-sm">
              <span>
                {copy.groupsQuestion}
              </span>
              <StitchIcon name="expand_more" className="text-primary-navy text-[20px]" />
            </summary>
            <p className="font-body text-body-md text-light-on-surface-variant mt-gutter-sm">
              {copy.groupsAnswer}
            </p>
          </details>
        </div>
      </section>
      <section id="register-mobile" className="px-page-margin">
        <div className="bg-primary-navy text-light-on-primary rounded-2xl p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
          <h2 data-design-text-token="headline-lg-mobile" className="font-headline text-headline-lg-mobile text-light-on-primary text-balance">
            {copy.cta}
          </h2>
          <p data-design-text-token="body-md" className="font-body text-body-md text-soft-blue text-pretty">
            {copy.shortCta}
          </p>
          <div className="w-full flex flex-col gap-gutter-sm pt-gutter-xs">
            <Link prefetch={false} type="button" className="w-full min-h-14 rounded-full bg-primary-gold text-deep-navy font-label text-label-lg shadow-[0_4px_0_#C9810B]" href="/register">
              {copy.start}
            </Link>
            <Link prefetch={false} type="button" className="w-full min-h-12 rounded-full bg-deep-navy text-light-on-primary border border-soft-blue/25 font-label text-label-lg" href="/contact">
              {copy.askPlacement}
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
