---
name: "MIDAD Academy — Design System"
description: "Warm, playful, and trustworthy design system for MIDAD Academy (أكاديمية مداد), an interactive Arabic language learning platform for children."
---

## Overview

MIDAD Academy (**أكاديمية مداد**) is an interactive Arabic language learning platform for children that combines live classes, educational games, personalized learning journeys, virtual pets, and parent progress tracking. The visual language balances **Apple-grade clarity and spaciousness** with **Duolingo-level warmth and delight**—communicating immediate trust to parents and excitement to children.

- **Audience & Role Adaptation:**
  - **Student:** Playful, immersive, visual-first, large touch targets (`min 48px`), minimal reading required, expressive 3D mascots and pastel adventure worlds.
  - **Parent:** Reassuring, organized, transparent progress metrics, calm Soft Canvas and Soft Blue surfaces.
  - **Teacher:** Efficient, focused, clear schedules and classroom controls.
  - **Administrator:** Structured, high-clarity tables and system status.
- **Theme Polarity:** Light-first (`Soft Canvas #FAF9F6` and `Warm Cream #FDF5E6`) with full Dark Mode support (`#121412` deep charcoal-slate, never pure `#000000`).
- **Directionality:** Native Arabic **RTL** (`dir="rtl"` on `<html>`) with seamless **LTR** (`dir="ltr"`) support for English interfaces and bilingual badges.

---

## Colors

The palette anchors on **Primary Navy (`#093B54`)** and **Deep Navy (`#06293B`)** for trust, authority, and legible typography, paired with **Primary Gold (`#E29526`)** and **Bright Gold (`#F3AB3C`)** for warmth, rewards, stars, and primary child-friendly calls to action. **Warm Cream (`#FDF5E6`)**, **Soft Canvas (`#FAF9F6`)**, and **Soft Blue (`#E7F1F5`)** create calm, inviting reading environments.

Complementary **Educational World Pastels** (`pastel-mint`, `pastel-peach`, `pastel-lavender`, `pastel-butter`) distinguish learning worlds, game cards, and collectible rewards without overwhelming the eye. Semantic colors (`success`, `warning`, `error`, `info`) are reserved strictly for state feedback and never used decoratively.

```yaml
colors:
  # Exact Brand Foundation Tokens
  primary-navy: "#093B54"
  deep-navy: "#06293B"
  primary-gold: "#E29526"
  bright-gold: "#F3AB3C"
  warm-cream: "#FDF5E6"
  soft-canvas: "#FAF9F6"
  soft-blue: "#E7F1F5"

  # Complementary Educational World Pastels
  pastel-mint: "#E3F6F1"
  on-pastel-mint: "#003731"
  pastel-peach: "#FFEFE5"
  on-pastel-peach: "#4D2600"
  pastel-lavender: "#F0ECFC"
  on-pastel-lavender: "#2D1B69"
  pastel-butter: "#FFF8E1"
  on-pastel-butter: "#472A00"

  # Light Mode Semantic Roles
  light:
    primary: "#093B54"
    on-primary: "#FFFFFF"
    primary-container: "#E7F1F5"
    on-primary-container: "#06293B"
    secondary: "#865300"
    on-secondary: "#FFFFFF"
    secondary-container: "#F3AB3C"
    on-secondary-container: "#2B1700"
    tertiary: "#006A60"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#E3F6F1"
    on-tertiary-container: "#003731"
    background: "#FAF9F6"
    on-background: "#06293B"
    surface: "#FAF9F6"
    surface-dim: "#EFEEEB"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FDF5E6"
    surface-container: "#F4F3F1"
    surface-container-high: "#E7F1F5"
    surface-container-highest: "#DEE3E9"
    on-surface: "#06293B"
    surface-variant: "#E7F1F5"
    on-surface-variant: "#41474D"
    outline: "#72787D"
    outline-variant: "#C1C7CD"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    success: "#1B6D24"
    on-success: "#FFFFFF"
    success-container: "#A3F69C"
    on-success-container: "#002204"
    warning: "#904D00"
    on-warning: "#FFFFFF"
    warning-container: "#FFDCC3"
    on-warning-container: "#2F1500"
    info: "#006398"
    on-info: "#FFFFFF"
    info-container: "#CCE5FF"
    on-info-container: "#001D31"

  # Dark Mode Semantic Roles
  dark:
    primary: "#A2CCEA"
    on-primary: "#00344C"
    primary-container: "#093B54"
    on-primary-container: "#E7F1F5"
    secondary: "#FFB961"
    on-secondary: "#472A00"
    secondary-container: "#C9810B"
    on-secondary-container: "#2C2A27"
    tertiary: "#6FD8C8"
    on-tertiary: "#003731"
    tertiary-container: "#003F38"
    on-tertiary-container: "#B4FFF2"
    background: "#121412"
    on-background: "#E3E2E0"
    surface: "#121412"
    surface-dim: "#0D0F0D"
    surface-bright: "#292A29"
    surface-container-lowest: "#0D0F0D"
    surface-container-low: "#1A1C1A"
    surface-container: "#1F201E"
    surface-container-high: "#292A29"
    surface-container-highest: "#343533"
    on-surface: "#E3E2E0"
    surface-variant: "#41474D"
    on-surface-variant: "#C1C7CD"
    outline: "#8B9197"
    outline-variant: "#41474D"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    success: "#88D982"
    on-success: "#003909"
    success-container: "#005312"
    on-success-container: "#A3F69C"
    warning: "#FFB77D"
    on-warning: "#4D2600"
    warning-container: "#6E3900"
    on-warning-container: "#FFDCC3"
    info: "#93CCFF"
    on-info: "#003351"
    info-container: "#004B73"
    on-info-container: "#CCE5FF"
```

---

## Typography

Arabic copy uses **IBM Plex Sans Arabic** for crisp, modern legibility across all weights and vowel marks (tashkeel). English copy, bilingual labels, and numeric metrics use **Outfit** for geometric warmth and friendliness.

Every display and headline level above `32px` defines a corresponding `-mobile` token (`<= 32px`) for `390px` viewports. Iconography uses **Material Symbols Outlined** (`FILL 1` for active rewards/stars, `0` for navigation/actions), never emojis as UI icons.

```yaml
typography:
  display-lg:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 52px
    fontWeight: 700
    lineHeight: 64px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 26px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: 0px
  headline-md:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: 0px
  title-lg:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: 0px
  title-md:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  body-lg:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 28px
    letterSpacing: 0px
  body-md:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  label-lg:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  label-sm:
    fontFamily: "IBM Plex Sans Arabic"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  en-display:
    fontFamily: "Outfit"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  en-label:
    fontFamily: "Outfit"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.25px
```

---

## Layout & Spacing

The system uses a **12-column Fixed-Max-Width Grid** (`max-w-[1240px]`) on Desktop (`1440px` viewport) with generous `80px–96px` vertical section rhythm, and a **Fluid Single-Column Grid** on Mobile (`390px` viewport) with `20px` horizontal safe margins and `48px` section spacing.

All spacing follows a strict `4px` / `8px` base unit. Interactive elements for children (buttons, game cards, navigation pills) maintain a minimum `48px` touch target height.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section-sm: 48px
  section-lg: 80px
  page-margin: 20px
```

---

## Elevation & Depth

Hierarchy relies on **tonal surface layering** (`surface` → `surface-container-low` → `surface-container-lowest` pure white cards) paired with soft, warm-tinted ambient shadows (`0 12px 32px -8px rgba(9, 59, 84, 0.08)`). Interactive tactile buttons (especially primary gold CTAs and game tiles) use a subtle `3px` bottom lip shadow (`0 4px 0 #C9810B`) that depresses on `:active` for a joyful, physical click feel without heavy drop shadows or glassmorphism blur.

---

## Shapes

Rounded, friendly geometry softens every touchpoint. Buttons and badges use full pill radii (`9999px`) or generous `16px` corners; content cards use `24px` (`xl`), and hero/feature containers use `32px` (`2xl`). Nested elements step their radius down proportionally (`inner ≈ outer - padding`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  2xl: 32px
  full: 9999px
```

---

## Motion & Micro-interaction

Motion feels buoyant, responsive, and calm. Interactive buttons respond within `120ms` with a crisp tactile press (`translateY(2px)`), while cards and modals enter with a gentle decelerating spring curve. Decorative looping animations are avoided; mascot and reward highlights settle gracefully. All animations respect `prefers-reduced-motion`.

```yaml
motion:
  button-press:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0.8, 0.2, 1)
  surface-exit:
    duration: 180ms
    delay: 0ms
    timingFunction: cubic-bezier(0.4, 0, 1, 1)
```

---

## Voice & Content Strategy

- **Tone of Voice:** Warm, encouraging, clear, and joyful. Speak to parents with reassurance and clarity, and to children with curiosity and celebration.
- **Arabic Copy Rules:** Use natural Modern Standard Arabic (فصحى ميسّرة) free of stiff corporate jargon. Keep headlines punchy (3–6 words) and body copy concise (1–2 short lines per card).
- **Action Labels:** Always use clear verb phrases naming the outcome (`ابدأ رحلة طفلك`, `حدد مستوى طفلك مجاناً`, `جرّب اللعبة الآن`), never generic labels like `إرسال` or `موافق`.
- **State Copy:**
  - **Loading:** Friendly progress cue (`نجهّز عالم الحروف...`).
  - **Empty:** Encouraging prompt with a clear next action.
  - **Success:** Celebratory reward feedback (`أحسنت! أضفت 15 نجمة لرصيدك`).
  - **Error:** Calm, helpful guidance with a recovery button (`حدث خطأ بسيط، حاول مرة أخرى`).

---

## Character Illustration & Art Direction

- **3D Mascots:** Soft-lit, rounded Pixar/Nintendo-inspired 3D cartoon style on clean Warm Cream (`#FDF5E6`) or Soft Blue (`#E7F1F5`) backdrops.
  - **Primary Child Mascot:** Friendly Arab child character wearing modern, comfortable clothes with subtle navy & gold accents, holding an interactive tablet or glowing Arabic letter.
  - **Fox Companion:** Cute, expressive orange fox companion (`#E29526` / `#F3AB3C` fur tones) with big curious eyes, appearing alongside the child mascot and in reward/game moments.
- **Do's and Don'ts:**
  - **Do:** Use generous whitespace, clear RTL alignment, large touch targets (`>= 48px`), and pastel world accents.
  - **Don't:** Do not use traditional Islamic geometric ornamentation, heavy dark borders, generic SaaS gradient blobs, `backdrop-blur` glassmorphism, or unrequested dashboard chrome on the public homepage.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`

---

## Student Workspace Patterns (Phase 05)

- **Student Shell Navigation (5 Core Destinations):**
  - **Destinations:** `الرئيسية` (Home), `رحلة التعلم` (Learning Journey), `مدينة الألعاب` (Game City), `متجر المكافآت` (Rewards Store), and `ملفي` (Profile).
  - **Desktop (`>= 1024px`):** Sticky `80px` top bar with brand logo, `واحة الطالب` pill, 5-item pill navigation (`bg-soft-blue text-primary-navy` active state), plus persistent streak (`bg-pastel-peach`), MIDAD Coins (`bg-pastel-butter`), notifications bell, and student avatar.
  - **Mobile (`< 1024px`):** Fixed 5-column bottom navigation bar (`min-h-12` per tab) with clear icons and short `label-sm` titles; `<main>` reserves `pb-28` bottom clearance.
- **Focused Learning Activities:** Interactive Lesson (`p5-06`), Homework Activity (`p5-08`), Handwriting Practice (`p5-09`), and Learning Celebration (`p5-14`) omit the 5-item bottom/top navigation and use a single distraction-free header with Exit/Back, progress bar, and XP/coin reward indicator.
- **Child-Friendly Progress & Handwriting:**
  - Skills and milestones use pastel world cards (`pastel-mint`, `pastel-peach`, `pastel-lavender`, `pastel-butter`) and simple horizontal progress bars rather than adult analytical charts.
  - Handwriting practice uses a touch/mouse/stylus pointer-event `<canvas>` layered over a dotted reference letter (`text-primary-navy/15`) on `bg-warm-cream`, paired with `تراجع` (Undo), `مسح اللوحة` (Erase), and audio pronunciation controls.

---

## Educational Game City Patterns (Phase 06)

- **Six Educational Worlds:** Each world pairs a dedicated 3D environment illustration with MIDAD brand tokens:
  - `مملكة الحروف` (Letter Kingdom — `pastel-mint`)
  - `غابة الكلمات` (Word Forest — `warm-cream` + `primary-gold`)
  - `قلعة القراءة` (Reading Castle — `soft-blue`)
  - `جزيرة الاستماع` (Listening Island — `pastel-butter`)
  - `أكاديمية الكتابة` (Writing Academy — `pastel-peach`)
  - `ساحة التحديات` (Challenge Arena — `pastel-lavender`)
- **Game HUD Shell (`p6-05` to `p6-10`):** Distraction-free top bar with Pause button (`w-12 h-12 rounded-full bg-soft-blue`), pill progress bar (`h-4 rounded-full`), and tabular score pill (`bg-pastel-butter`).
- **Standardized Game Interaction States:**
  - **Correct:** `bg-light-success-container/40 border-4 border-light-success` with `check_circle` icon and encouraging mascot banner.
  - **Incorrect (Gentle):** `bg-light-error-container/40 border-2 border-light-error` with `refresh` icon — never punitive.
  - **Paused (`p6-15`):** Centered card on `bg-primary-navy` backdrop with Resume (`bg-primary-gold`), Restart (`bg-soft-blue`), Sound toggles, and Exit (`bg-light-error-container`).
  - **Completed (`p6-11`):** Celebratory 3D mascot, 4-metric grid (`XP`, `MIDAD Coins`, `Score`, `Accuracy`), unlocked achievement card, and Replay / Next Game actions.
  - **Locked (`p6-14`):** `bg-light-surface-container` card with `lock` badge, clear requirement checklist, and progress bar toward unlocking.

---

## Gamification, Rewards Store & Virtual Pets (Phase 07)

- **Three Distinct Point Currencies:**
  - **Lifetime XP (`نقاط الخبرة`):** Permanent progression metric shown in `pastel-mint` (`+XP`); cannot be spent.
  - **MIDAD Coins (`عملات مداد`):** Earned through lessons/challenges and spent exclusively on cosmetic rewards in `pastel-butter` (`monetization_on`).
  - **Course Points (`نقاط الدورة`):** Course-specific ranking metric shown in `soft-blue`.
- **Cosmetic-Only Store & Inventory (`p7-02`, `p7-03`, `p7-13`):** Supports 8 categories (Avatars, Frames, Backgrounds, Name Effects, Celebration Effects, Virtual Pets, Pet Accessories, Collectible Cards) with clear Owned, Available, Locked, and Insufficient Balance states. Zero real-money purchases or gambling mechanics.
- **Virtual Pet Care & Evolution (`p7-07` to `p7-10`):** Five 3D companions (Rabbit, Cat, Bird, Falcon, Friendly Dragon) plus Fox companion evolve purely through educational milestones. Pets never get sick, disappear, or suffer from missed sessions.
- **Educational Ranks (`p7-14`):** Six progressive titles from `مستكشف الحروف` (Letter Explorer) to `أسطورة العربية` (Arabic Legend).



---

## Parent Workspace Patterns (Phase 08)

- **Parent Shell Navigation (5 Core Destinations):**
  - **Destinations:** `الرئيسية` (Home), `أطفالي` (My Children), `التقويم` (Calendar), `التقارير` (Reports), and `المزيد` (More).
  - **Desktop (`>= 1024px`):** Sticky `80px` top bar with brand logo, `بوابة ولي الأمر` pill (`bg-soft-blue text-primary-navy`), 5-item pill navigation, active child switcher dropdown, notifications bell, and parent monogram avatar (`ط`).
  - **Mobile (`< 1024px`):** Fixed 5-column bottom navigation bar (`h-20`, `min-h-12` per tab) with `<main>` reserving `pb-28` bottom clearance.
- **Calm, Trustworthy SaaS Hierarchy:** Uses `light-surface-container-lowest` white cards over `soft-canvas` / `soft-blue` surfaces with `tabular-nums` for dates, attendance, grades, and billing figures, avoiding playful student-only clutter.
- **Read-Only Classroom Observation (`p8-16`):** Parents observe live lessons in strict silent read-only mode (`mic_off`, `videocam_off`, `lock`), unable to interrupt or control the classroom.
- **PIN-Protected Child Switching (`p8-17`, `p8-18`):** Switching into a child's student workspace is one tap, while returning to the Parent Workspace or changing parental controls requires a 4-digit Parent PIN with email recovery.

---

## Teacher Workspace Patterns (Phase 09)

- **Teacher Shell Navigation (5 Core Destinations):**
  - **Destinations:** `الرئيسية` (Home), `الجدول` (Schedule), `الطلاب` (Students), `المحتوى التعليمي` (Educational Content), and `المزيد` (More).
  - **Desktop (`>= 1024px`):** Sticky `80px` top bar with brand logo, `بوابة المعلم` pill (`bg-pastel-mint text-on-pastel-mint`), 5-item pill navigation, notifications bell, and teacher avatar (`أ. سارة المنصور`).
  - **Mobile (`< 1024px`):** Fixed 5-column bottom navigation bar (`h-20`, `min-h-12` per tab) with `<main>` reserving `pb-28` bottom clearance.
- **Productivity-Oriented Instructional Hierarchy:** Balances structured teaching queues (next live class countdown, pending homework grading, handwriting annotations, placement assessments, attendance tracking) with `tabular-nums` metrics and calm `soft-canvas` / `light-surface-container-lowest` cards.
- **Interactive Grading & Handwriting Review (`p9-12`, `p9-13`):** Side-by-side submission/canvas viewer paired with rubric scoring, audio/written feedback, and revision-request actions.
- **Placement & Level Progression (`p9-14` to `p9-16`):** Dedicated live assessment evaluation workspace with 4-skill sliders/scores, level recommendation, and formal progression approval with parent-notification confirmation.
- **Supervised Parent Communication (`p9-20`):** Student-grouped messaging threads with lesson-context attachments, quick educator replies, and a visible academy-supervised compliance banner.

---

## Interactive Virtual Classroom Patterns (Phase 10)

- **Unified Activity-First Classroom Shell (`p10-03` to `p10-16`):**
  - Prioritizes the active educational canvas (Whiteboard, Arabic Handwriting, Materials, Screen Share, or Live Educational Game) in a 9-column primary stage on desktop (`1440px`) and full-width stage on tablet (`768px`) and mobile (`390px`), keeping video tiles compact in a responsive strip/sidebar.
  - Supports seamless in-classroom switching between Whiteboard, Materials, Games, and Screen Sharing without leaving the live session.
  - **No Recording UI:** Strictly omits any classroom recording controls or indicators across all teacher, student, and parent views.
- **Role-Specific Classroom Experiences:**
  - **Student (`p10-04`, `p10-12`, `p10-13b`):** Child-friendly, large touch-friendly controls (`min-h-12` / `min-h-20`), clear teacher instructions paired with 3D mascot encouragement, and prominent Raise Hand (`front_hand`) action.
  - **Teacher (`p10-03`, `p10-12b`, `p10-13`, `p10-14`, `p10-15`):** Real-time student progress cards, answer distribution, live assistance triggers, and clear permission toggles (Mic, Camera, Drawing, Speaking, Raised Hands).
  - **Parent Observation (`p10-16`):** Strictly read-only (`mic_off`, `videocam_off`, `lock`) with zero interactive classroom controls and full privacy protection hiding other students' cameras and names.
- **Friendly Connection & Device Recovery (`p10-01`, `p10-17`):** Pre-class hardware readiness check plus 9 child-friendly connection/device states (Connecting, Weak Network, Reconnecting, Camera/Mic Unavailable, Permission Denied, Temporary Disconnect, Session Unavailable, Reconnected).

---

## Administrator Workspace Patterns (Phase 11)

- **Admin SaaS Shell Navigation (9 Logical Sections):**
  - **Desktop (`>= 1024px`):** Sticky `64px` top bar (`h-16`) with brand logo, `الإدارة` badge (`bg-primary-navy text-light-on-primary`), and primary contextual action, paired with a persistent `w-64` right sidebar (`نظرة عامة`, `المستخدمون`, `التعليم`, `الجدولة والفصول`, `الألعاب والمكافآت`, `المالية`, `التواصل والدعم`, `التقارير`, `الإعدادات والأمان`).
  - **Mobile (`< 1024px`):** Fixed 5-item bottom navigation (`الرئيسية`, `الحسابات`, `التعليم`, `المالية`, `المزيد`) at `h-20` with `pb-28` clearance on `<main>`.
- **Operational SaaS Precision:** Uses crisp `light-surface-container-lowest` tables and metric cards over `light-surface` / `soft-canvas`, `tabular-nums` for all financial, attendance, capacity, and timestamp columns, and semantic status pills (`light-success-container`, `pastel-butter`, `pastel-coral`, `soft-blue`).
- **Domain Constraints & Boundaries:**
  - **No Classroom Recording (`p11-15`):** Live classroom supervision supports attendance, connection health, and silent observer entry without any recording controls.
  - **Template-Based Game Builder (`p11-19`):** Configures reusable educational game templates (Letter/Sound, Word Matching, Sentence Ordering, Vowels/Madd, Memory Matching) without code editing.
  - **External Teacher Compensation (`p11-23`):** Financial dashboards track subscriptions, payments, and refunds while noting that teacher compensation is managed outside the platform.
  - **Single Administrator Role (`p11-33`):** Security settings protect a single full-permission administrator account with mandatory 2FA and active session monitoring, without complex RBAC.

---

## Developer Handoff & System Specifications (Phase 12)

### Responsive Breakpoints & Adaptation Rules

| Breakpoint | Viewport | Grid & Margins | Navigation | Cards, Tables & Classroom |
| :--- | :--- | :--- | :--- | :--- |
| **Small Mobile** | `320px` | Single-column, `px-page-margin` (`20px`) | 5-item bottom bar (`h-20`, `min-h-12` tabs), compact labels | Cards stack 1-col; tables scroll horizontally (`overflow-x-auto`); classroom video tiles strip above canvas |
| **Standard Mobile** | `390px` | Single-column, `px-page-margin` (`20px`) | Fixed bottom bar (`pb-28` on `<main>`) | Full-width interactive cards; modals become bottom sheets or full-width dialogs |
| **Tablet** | `768px` | 2-column grid (`md:grid-cols-2`) | Top bar or compact bottom bar | Side-by-side filter + results; classroom splits stage + compact video strip |
| **Laptop** | `1024px` | 3–4 column grid (`lg:grid-cols-3`/`4`), `lg:px-gutter-xl` | Persistent `w-64` sidebar (Admin) or 5-pill top bar (Student/Parent/Teacher) | Full data tables without horizontal scroll; 9-col classroom stage + 3-col sidebar |
| **Desktop** | `1440px` | `max-w-[1440px]` / `max-w-[1240px]` centered | Full persistent top bar + sidebar | Multi-panel builders, split grading/handwriting views, full-density SaaS dashboards |

### RTL / LTR & Light / Dark Theme Rules

- **Directionality:** Arabic sets `<html lang="ar" dir="rtl">`; English sets `<html lang="en" dir="ltr">`. Use logical Tailwind utilities (`ps-`, `pe-`, `ms-`, `me-`, `text-start`, `border-s`) in React/Next.js components.
- **Icon Mirroring:** Directional Material Symbols (`arrow_forward`, `arrow_back`, `chevron_left`, `chevron_right`) must mirror in RTL (`rtl:rotate-180` or swapped icon). Non-directional icons (`search`, `check_circle`, `lock`, `settings`) never mirror.
- **Font Pairing:** Arabic uses `IBM Plex Sans Arabic` (`font-headline`, `font-title`, `font-body`, `font-label`); English headings/labels use `Outfit` (`font-en-display`, `font-en-label`). Numbers always use `tabular-nums`.
- **Dark Mode Tokens:** Enable via `<html class="dark">`. Backgrounds step from `dark-surface` (`#0B131B`) to `dark-surface-container` (`#14212E`), text uses `dark-on-surface` (`#F0F4F8`) and `dark-on-surface-variant` (`#B8C4D0`), and borders use `dark-outline-variant` (`#2B3E50`). Primary Gold (`#E29526`) remains paired with `text-deep-navy` (`#06293B`) for `>= 4.5:1` contrast.

### Accessibility (WCAG 2.1 AA)

- **Contrast:** Minimum `4.5:1` for body/label text and `3:1` for large headlines. Never place `text-primary-gold` on white/light surfaces; use `text-light-warning` or `bg-pastel-butter text-on-pastel-butter`.
- **Touch Targets:** Minimum `48px` (`min-h-12`) for all child-facing interactive controls and `40px–44px` (`min-h-10`/`min-h-11`) for adult SaaS controls.
- **Semantics & Motion:** Single `<h1>` per screen, `aria-current="page"` on active nav links, `aria-hidden="true"` on decorative icons, and `prefers-reduced-motion` support.

### Shared Interface States (Phase 12)

- **Loading & Feedback (`p12-01`):** Branded mascot loading screen, `animate-pulse` skeleton cards, actionable empty states, recoverable error cards, success confirmations, 4-tone toast stack, and offline banner.
- **Overlays & Controls (`p12-02`):** Confirmation & form modals, mobile slide-over drawer, dropdown menus, inline form validation (success/error), disabled states (`opacity-60 cursor-not-allowed`), and `tabular-nums` pagination.
- **Discovery & Access (`p12-03`):** Live search bar + filter chips, 403 permission-denied card, expired subscription renewal card, and prerequisite-locked content card.
- **System Pages (`p12-04`):** Branded `404`, `500`, and scheduled `Maintenance` pages.
- **LTR & Dark Reference (`p12-05`):** Canonical English LTR + Dark Mode (`class="dark"`) implementation reference.
