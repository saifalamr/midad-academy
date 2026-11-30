# MIDAD ACADEMY — Brand Identity & UI Redesign Specification

**Version:** 2.0 · 30 November 2026
**Audience:** Codex Cloud / frontend engineering
**Repository:** `saifalamr/midad-academy`
**Baseline:** current `staging` branch; TEST environment only
**Scope:** visual identity, layout and presentation of existing functionality.

This document supersedes the earlier design specification where they conflict. Read the repository's `AGENTS.md` and applicable scoped instructions first. Implement only the phase explicitly assigned by the owner; this document is not authorization to execute every phase or deploy.

## 1. Brand direction

Midad is a premium, modern Arabic-first educational platform for children, teachers, parents and administrators. Its personality is warm, intelligent, welcoming and organized. The interface must feel like a cohesive education product, not a seasonal campaign, generic SaaS template or video game dashboard on every page.

- Core identity: deep petrol navy, warm amber gold, soft cream, clean whitespace and geometric typography.
- Visual language: restrained glass surfaces, rounded geometry, consistent duotone icons, subtle depth and purposeful microinteractions.
- Student experience: playful, approachable and expressive; use the approved 3D-style mascots selectively.
- Teacher and parent experiences: friendly but task-oriented; administration: professional, compact and efficient.
- Avoid lanterns, crescents, mosque illustrations, decorative arches repeated across every card, Ramadan styling, excessive gold, heavy gradients, excessive shadows, neon effects and visual clutter. The logo's architecture is sufficient to express its identity.
- Future game center, rewards and digital collectibles should fit this identity, but must not be built as part of this visual redesign.

## 2. Non-negotiable engineering constraints

1. Zero feature loss: preserve every existing button, action, tab, route, form, table, filter, modal, notification, permission, and state. Even duplicate buttons must not be removed without explicit owner approval. Reorganize their placement only; preserve visibility and discoverability.
2. Do not modify API contracts, backend, database schema, authentication, authorization, business rules, scheduling, reports, homework, writing exercises, LiveKit classroom behavior or deployment configuration for aesthetic reasons.
3. Do not replace real data with mock data, invent statistics, implement fake links or introduce placeholder controls that appear functional.
4. Reuse existing components and dependencies where practical. Do not perform a full rewrite, framework migration or unrelated cleanup.
5. Work from current `staging` on a dedicated feature branch for each approved phase. Keep `main` and client production untouched. No direct deployment, merge, destructive operation, secret access or hosted database mutation without applicable approval.
6. Existing repository security and governance instructions remain in force. If a design requirement conflicts with them or requires functional changes, report it and obtain approval.

## 3. Logo and assets

Use the owner-supplied revised `midad-logo.png` as the master visual reference and `midad-logo.webp` as the optimized web version, if supplied. The revised mark retains the Arabic word مداد integrated into the navy/gold emblem and the English wordmark MIDAD ACADEMY below; the redundant standalone Arabic word beneath the emblem is removed. Do not redraw, recolor, stretch or regenerate it. The supplied version is a raster refinement, not a certified original SVG.

- Verify assets are actually available before replacing the existing mark. If missing, retain the current mark and report the blocker.
- The supplied logo has a white background and square canvas. Preserve its aspect ratio; use `object-fit: contain`. If needed, create a non-destructive tightly cropped derivative by trimming exterior whitespace only, after visual verification; retain the master.
- Use a clean white/off-white logo container in dark mode. Never apply inversion or color filters to the logo.
- Do not add a duplicate text wordmark next to the logo. Provide meaningful alt text (localized Academy name). Header logo links must preserve existing navigation.
- Use existing approved mascot assets only. Do not use stock artwork, remote hotlinks, generated substitute logos or unapproved characters. Transparent WebP/PNG preferred for illustrations. Reserve dimensions and optimize responsive images.

## 4. Color system

These are the established design palette values, not a claim of exact pixel sampling from the revised logo. Keep them stable; report any proposed palette change for approval.

| Token | Hex | Role |
| --- | --- | --- |
| brand-navy | `#093B54` | Primary brand, headings, navigation, secondary actions |
| brand-deep | `#06293B` | Dark navy, pressed states, hero start |
| brand-petrol | `#0E5070` | Secondary blue, hover, hero end |
| brand-mist | `#E7F1F5` | Soft blue surfaces and icon backgrounds |
| brand-amber | `#E29526` | Primary accent, actions and highlights |
| brand-gold | `#F3AB3C` | Accent highlight, active details |
| brand-cream | `#FDF5E6` | Warm secondary surfaces |
| brand-canvas | `#FAF9F6` | Light page background |

### Semantic tokens (implementation defaults)

Define centrally using CSS custom properties and map to the existing styling system. Do not scatter hex literals throughout components. Adapt naming to existing conventions rather than creating duplicate token systems.

| Semantic role | Light | Dark |
| --- | --- | --- |
| canvas | `#FAF9F6` | `#061722` |
| surface | `#FFFFFF` | `#0A2230` |
| surface-secondary | `#E7F1F5` | `#103448` |
| text-primary | `#093B54` | `#EAF3F7` |
| text-muted | `#526773` | `#9DB8C4` |
| border | `#D5E1E6` | `rgba(190,220,235,.16)` |
| accent | `#E29526` | `#F3AB3C` |
| accent-foreground | `#3A2300` | `#3A2300` |
| focus | `#0E5070` | `#F3AB3C` |

Use a subtle hero gradient: `linear-gradient(135deg, #06293B 0%, #093B54 52%, #0E5070 100%)`. Keep gold highlights sparing. Success, warning, error and info retain distinct semantic colors and text/icon labels; gold is not a universal status color. Preserve existing status meaning. Check actual composited color contrast, not just token pairs.

## 5. Typography — approved families

The owner approved IBM Plex Sans Arabic for Arabic and Outfit for English after the Phase 0 actual-font comparison. Use weights 400, 500, 600 and 700 only. Numeric counters and statistics use Outfit with tabular figures where supported. This decision supersedes earlier font recommendations; the raster logo does not establish an exact original font family.

Self-host the licensed WOFF2 files through the existing app font mechanism. Apply locale-aware fallbacks, retain local number formatting, and allow Arabic diacritics enough line height. Do not apply artificial bold or letter spacing to Arabic text.

Proposed type scale (tune to approved font metrics):

| Role | Size | Weight | Line height |
| --- | --- | --- | --- |
| Landing display | 36–52px responsive | 700 | 1.35–1.5 |
| Dashboard H1 | 24–30px | 700 | 1.45 |
| Section H2 | 18–22px | 700 | 1.5 |
| Card heading | 16–18px | 600–700 | 1.5 |
| Body | 14–16px | 400–500 | 1.7 Arabic |
| Button/label | 14–16px | 600 | 1.5 |
| Supporting metadata | 12–14px | 400–500 | 1.6 |

Avoid clipped tashkeel, compressed Arabic line boxes, artificial bold and letter spacing on Arabic. Respect browser zoom. Student reading activities may need larger text than standard dashboards.

## 6. Layout, spacing and surfaces

- Use a 4px spacing basis with 8/12/16/20/24/32/40/48px steps. Consistent alignment and whitespace matter more than decoration.
- Proposed content gutters: 16px mobile, 24px tablet, 32px desktop. Use responsive max-width containers for public pages and efficient workspace widths for admin.
- Cards: generally 20–26px radius; prominent hero/glass shells 26–32px; compact controls 10–14px; pills fully rounded. Prefer responsive CSS grids over arbitrary widths.
- Glass effect is restrained and mainly used for headers, floating docks, modals, selected cards and grouped navigation. Dense tables, text-heavy forms and classroom surfaces should remain solid where readability or performance requires it.
- Proposed glass: translucent surface with 1px subtle border, `backdrop-filter: blur(18px) saturate(1.4)` with `-webkit-` equivalent where applicable, shadow `0 12px 30px -6px rgba(9,59,84,.12)`. Provide opaque fallback; avoid nested blur layers. Use a subtle background gradient and very faint navy/gold glows only where appropriate. No constantly animated backgrounds.
- Use layout and typography to create hierarchy. One prominent primary action per logical section, without removing existing controls.

## 7. Light/dark mode

Use semantic tokens for both themes. Follow `prefers-color-scheme` initially unless a stored user selection exists. Provide an accessible icon-only toggle in the header, persist selection using the existing preference mechanism where available, and apply the theme early to avoid flashing or hydration mismatch. Set appropriate `color-scheme`. Dark mode must cover dialogs, forms, menus, tables, tooltips, empty/loading/error states, and existing classroom UI without changing its behavior. Preserve image and video colors.

## 8. Icons and component language

Use one coherent Lucide-style outline family; reuse the current icon library if compatible. Use a shared icon wrapper with consistent sizing (24px grid, stroke approximately 1.8, rounded ends/joins), currentColor primary stroke and one restrained gold accent for brand illustrations where appropriate. Do not arbitrarily recolor error/status icons or mix emoji, unrelated icon packs and 3D decorative objects as functional navigation icons.

- Standard interactive icons: 20–24px; compact metadata icons 16px. Card/stat icon container around 44px, rounded 16px, mist or cream in light theme.
- Icon-only actions require an accessible localized name and visible focus; desktop tooltips where helpful. Decorative icons are hidden from assistive technology.
- Use logical leading icons and 8px gap. Mirror directional arrows in RTL where appropriate, not universal symbols.
- Preserve the semantics of every existing icon action; do not make replacement icons misleading.

### Buttons

| Variant | Treatment |
| --- | --- |
| Primary | Gold gradient `#F3AB3C` → `#E29526`, dark `#3A2300` text, subtle shadow |
| Secondary | Navy surface with contrasting gold or light text; petrol hover |
| Tertiary | Transparent/outlined surface, subtle hover |
| Destructive | Existing semantic danger treatment, not gold |

All variants need default, hover, pressed, focus-visible, disabled and loading states. Avoid white text on gold. Do not change click handlers, loading behavior or form submission semantics. Prefer minimum 44×44px touch targets, particularly for children. Keep labels concise and legible.

### Shared component coverage

Buttons, inputs, selects, textareas, checkboxes, radios, tabs, pills, badges, cards, tables, dialogs, sheets, toasts, tooltips, breadcrumbs, menus, skeletons, empty states and error states should share the same tokens. Preserve validation, accessibility and existing state behavior. Never turn a control into a noninteractive visual decoration.

## 9. Responsive navigation

### Desktop — teacher, student, parent

Use a sticky, lightweight glass top header with logo, horizontal icon-plus-label navigation pills, existing language switcher, theme toggle and account/notification controls where present. Avoid heavy permanent sidebars unless retaining a required existing workflow necessitates one. Preserve all destinations; use grouped overflow if necessary.

### Mobile and iPad/tablet

Use a floating bottom dock with **icons only**, no permanent text labels. Use accessible names for every icon. Preserve current student sections (Home, My Classes, Assignments, Heroes) if present under these or equivalent names. Derive teacher and parent sections from current working routes rather than inventing destinations.

- Maximum five primary dock slots, including More when overflow exists. More opens an accessible sheet with all remaining destinations. Do not remove routes.
- Active item: gold icon, subtle translucent gold highlight and restrained glow; inactive icons: readable muted blue/light tones against navy glass.
- Notification badge: approximately 20px gold circle, dark text, contrasting ring; place at logical top corner without obscuring icon.
- Respect `env(safe-area-inset-bottom)` and dynamic viewport changes. Reserve content padding so no dock or floating button obscures controls, including when a keyboard opens.
- The existing floating center button's purpose is unresolved in the previous spec. Inspect its actual behavior, preserve it, and obtain approval before changing its placement or meaning.
- Classroom full-screen/immersive states may need existing navigation behavior retained. Never cover media controls or whiteboard controls.

Proposed breakpoint behavior: mobile below 768px; tablet 768–1023px, desktop from 1024px; verify iPad portrait and landscape and adapt to content fit instead of relying solely on device detection.

## 10. Page-specific design

### Public / landing / login / registration

A calm brand-first navbar, compelling hero with approved logo and optional approved mascot, clear existing CTA hierarchy, balanced two/three-column content sections and polished responsive forms. Keep all current links, fields, validation, legal content and registration flows. No invented testimonials, counts or claims.

### Student

Friendly welcome hero with the most relevant existing daily action, compact progress/status cards using real available data, then accessible lesson/homework/report sections. Use the approved 3D-style boy or fox selectively for welcome, helpful empty states or learning feedback. Avoid childish clutter; keep educational content and Arabic legibility primary. Do not create fake XP, badges, store or game links before those systems exist.

### Teacher

Professional daily-work hub: main existing class/teaching action, compact schedule and KPI cards, then organized classes, student tasks, homework and reports according to existing capabilities. Keep every classroom control, assignment editor, report action and session state. No changes to permissions or teaching workflows.

### Parent

Clear child context and existing child selection, daily schedule and learning status, assignments and reports. Favor calm information hierarchy over gaming visuals. Preserve child-specific filtering and privacy; never show one child's data under another child's context.

### Admin

Use categorized horizontal top pills and grouped dropdowns (approximately 5–6 groups where suitable), with a compact section-level action toolbar. Preserve every tab, filter, form and action. Dense tables should use readable solid surfaces, sensible column handling and local horizontal scroll when unavoidable. On mobile, use accessible overflow menus rather than removing administrative capabilities. Avoid decorative mascots in operational screens.

### Classroom and functional subpages

Apply shared tokens to presentation only, including homework, writing, reports and classroom controls if explicitly assigned. Preserve LiveKit behavior, camera/mic permissions, whiteboard interactions, session state, fullscreen and responsive media layout. Treat these as higher-risk areas for targeted regression tests.

## 11. Localization and accessibility

Arabic-first RTL and English LTR are the target. Set correct `lang` and `dir` for the active locale; use logical CSS properties and localize accessible names. Preserve existing translation infrastructure and language selection. If translation coverage is incomplete, report it; a full i18n implementation is a separate approved phase, not permission to rewrite business logic here.

- WCAG AA: at least 4.5:1 for normal text, 3:1 for large text and relevant UI boundaries/focus. Test both themes and composited glass surfaces.
- Keyboard navigation, focus-visible, modal focus management, semantic headings and accessible form labels must remain functional.
- Do not rely on color alone for statuses. Respect `prefers-reduced-motion` and avoid essential information conveyed only by animation.
- Use small 120–220ms transitions for hover/focus/entry where appropriate, no layout-shifting animations. Preserve loading, empty and error states. Avoid aggressive reward animation and flashing effects.
- Verify Arabic diacritics, mixed-direction text, long labels and browser zoom. No page-level horizontal overflow at narrow widths; local table scroll is allowed.

## 12. Performance and asset discipline

Use optimized image formats, responsive image sizing, lazy-load noncritical art and reserve image layout dimensions. Avoid large new client bundles, unnecessary animation libraries, repeated glass filters and loading every font weight. Reuse shared components without creating a parallel design system. Preserve SSR/hydration and existing loading patterns. Do not add an external service or analytics tracker as part of redesign.

## 13. Implementation sequence — one approval at a time

| Phase | Deliverable |
| --- | --- |
| 0 | Compact actual-font specimen and logo verification; owner approves families |
| 1 | Shared tokens, typography integration after approval, theme, component primitives, icon system and dock/header foundations |
| 2 | Public landing, login and registration |
| 3 | Student workspace |
| 4 | Teacher workspace |
| 5 | Parent workspace |
| 6 | Admin workspace |
| 7 | Responsive/accessibility polish and targeted integration checks |
| 8 | Owner-approved TEST deployment and hosted verification |

For each phase, inspect only relevant routes/components plus shared dependencies and repository instructions. Record a small inventory of affected actions/routes before editing, compare after editing, and preserve duplicates unless approved. Do not repeat a whole-repository audit for each change. Keep scope tight and update the existing project memory/decision log with a concise summary if repository policy requests it.

Codex should handle code, focused tests and technical analysis. Delegate simple manual dashboard changes to the owner with precise instructions instead of spending agent tokens navigating provider dashboards. Never request secrets in chat or logs. If a blocker prevents progress, state it plainly and stop rather than repeatedly retrying or expanding scope.

## 14. Definition of done per phase

- [ ] All pre-existing affected controls, actions and routes still exist and work; no unapproved deletion, hiding or functional change.
- [ ] Approved assets and typography are used; unresolved fonts are not silently substituted.
- [ ] Shared tokens and component conventions are followed; no inconsistent icon packs or hardcoded theme colors.
- [ ] Light and dark themes render correctly with readable contrast and focus states.
- [ ] RTL/LTR layout, keyboard access, mobile dock and safe areas work where relevant.
- [ ] Check affected layouts at representative widths 320, 390, 768, 1024 and 1440px, prioritizing those relevant to the phase.
- [ ] Run targeted existing lint/type/build/tests according to repository instructions and risk; use browser interaction checks on affected flows. Do not skip required CI or weaken tests to make them pass.
- [ ] Provide representative screenshots when browser tooling is available; disclose any blocked verification. Do not claim tests were run if they were not.
- [ ] No changes to backend, migrations, production infrastructure or unrelated features.

## 15. Codex completion report (short)

Return: phase completed; branch and commit; changed files; visual changes; affected actions/routes preserved; tests actually run and outcomes; screenshots/preview when available; blockers and unresolved decisions; next recommended phase. Do not merge or deploy without the required approval. Stop after the assigned phase.

## 16. Explicitly deferred / pending owner decisions

- The revised raster logo is verified and integrated; no certified original vector file has been supplied.
- Floating center navigation button placement and teacher/parent dock ordering after inspecting existing actions.
- Full English translation coverage if not already implemented.
- Games, points/XP, leaderboards, rewards, store, pets, collectible cards, daily tasks and new mascot animation systems: separate future engineering scope. The redesign should leave room for them without implementing or displaying nonfunctional controls.
- TEST deployment, production release and infrastructure changes require separate authorization.
