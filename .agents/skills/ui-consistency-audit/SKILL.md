---
name: ui-consistency-audit
description: Audit and fix visual or interaction drift after a frontend redesign. Use after rebranding, theme changes, landing-page redesigns, component restyling, or multi-page UI polish when old colors, typography, buttons, badges, alerts, icons, arrows, borders, spacing, focus states, responsive layouts, or translated variants may remain inconsistent. Also use when the user asks to sweep the UI for missed legacy details or make related pages visually consistent.
---

# UI Consistency Audit

Perform a systematic post-redesign pass. Preserve behavior and work with the existing design system.

## Workflow

1. Identify the intended visual system from the latest approved page, shared CSS tokens, and the user's explicit feedback. Do not infer the target from older components.
2. List the affected routes, shared components, dialogs, empty/error/loading states, and both locale variants. Include pages reachable from the changed surface, not only the first screen.
3. For a page-wide, multi-section, or explicitly consistency-focused task, define a compact visual role contract before editing. Record the treatment for each role that repeats in scope: typography, line height, spacing, surface/container, control priority, and responsive behavior. Use the UX hierarchy contract when one exists; this skill owns how those roles look, not what the reading order should be.
4. Run `scripts/scan-ui-drift.sh` from the repository root. Pass specific paths when the request is narrow. Treat its output as candidates requiring inspection, not automatic defects.
5. Inspect each affected surface using the checklist below. Search with `rg` before editing.
6. Fix confirmed inconsistencies with small, reviewable changes. Reuse established tokens and components.
7. Run `git diff --check` and the repository's required build or test command.
8. When browser control is available, inspect desktop and mobile in every supported locale. Exercise default, hover, focus, selected, disabled, loading, empty, error, success, and completed/incomplete states that the changed UI can reach. If browser inspection is unavailable or authentication blocks it, state that limitation.

## Audit Checklist

### Color and surfaces

- Find legacy color utilities, hard-coded colors, gradients, shadows, borders, and focus rings.
- Check nested and linked pages, dialogs, notices, toasts, loading indicators, empty states, and errors.
- Distinguish semantic colors from accidental remnants. Do not replace success/error colors blindly.
- Confirm text contrast, especially secondary copy, dates, metadata, placeholders, disabled controls, and history rows.

### Typography and spacing

- Match display, section, body, metadata, and numeric styles to their intended roles.
- Compare repeated roles, not merely neighboring elements. Two headings may correctly differ because their roles differ; two section headings with the same role should not drift in size, weight, line height, or surrounding spacing without a stated reason.
- Treat arbitrary typography and spacing values as audit candidates, not automatic defects. Consolidate repeated values into an existing token, class, or shared component when doing so makes the role contract clearer and does not broaden scope.
- Check line height, wrapping, orphaned words, CJK/Latin font fallback, and English/Chinese layout separately.
- Compare repeated page structures for consistent hero-to-content spacing, back-link spacing, card padding, and section rhythm.
- Check semantic heading levels against the content hierarchy. Preserve one visible page `h1` and a coherent `h2`/`h3` outline; use CSS for appearance instead of changing heading levels solely for size.

### Section patterns and surfaces

- Inventory the distinct section shells in scope: plain editorial section, split layout, bordered list, callout, card grid, accordion, and similar patterns.
- If content with the same role is rendered through different shells, consolidate the shells or explain the meaningful distinction. Avoid making every adjacent answer or feature block look like a new content system.
- Use separators, background changes, cards, and shadows to communicate hierarchy. Do not stack several of them on the same low-priority block without a reason.

### Controls and states

- Make buttons, links, tags, filters, status labels, and badges visibly distinct by role.
- Check hover, active, focus-visible, selected, disabled, loading, validation, error, success, empty, and incomplete states.
- Ensure status text is noticeable without accidentally looking clickable.
- Avoid a full bordered input nested inside another heavily framed form unless the hierarchy requires it.

### Icons and direction cues

- Check icon color, background, radius, size, stroke weight, and alignment.
- Ensure each action uses one directional cue. If translated copy already contains `→`, `←`, `↑`, or `↓`, do not render a second arrow icon beside it.
- Confirm back navigation is visible and has an adequate click target.
- Remove decorative icons that duplicate nearby text without improving scanning.

### Responsive and locale coverage

- Check all supported locales for wrapping, punctuation, label length, button width, and layout changes.
- Check mobile and desktop header organization, first-viewport height, fixed-format controls, and overlap.
- Verify that dynamic content cannot resize or shift stable controls unexpectedly.
- When browser evaluation is available, verify that document width does not exceed viewport width and that key elements remain inside their containers. Check at least one narrow mobile and one desktop viewport per supported locale; add breakpoint-specific cases when layout structure changes.
- Do not claim a mobile wrapping or no-overflow fix from source inspection alone. If runtime inspection is unavailable, report that limitation explicitly.

## Scope Rules

- For a narrow user report, fix the reported surface and directly connected variants or states.
- For a rebrand or whole-page redesign, audit all routes and shared components touched by the same visual system.
- Do not turn a consistency pass into an unrelated redesign.
- Report remaining candidates separately when they are outside the authorized scope.

## Deliverable

Lead with confirmed fixes or findings. Summarize the visual role contract used, the competing patterns consolidated, the surfaces/states/locales/viewports checked, and any visual checks that could not be performed. Do not claim screenshot or runtime validation unless it was actually completed.

## Script

Run:

```bash
.agents/skills/ui-consistency-audit/scripts/scan-ui-drift.sh
```

Or limit the scan:

```bash
.agents/skills/ui-consistency-audit/scripts/scan-ui-drift.sh apps/web/src
```

The script reports heading tags, section shells, typography scale candidates, legacy color tokens, hard-coded colors, direction cues, pill-like controls, low-contrast text candidates, and frontend files changed in Git. Review every result in context. It cannot determine semantic role or prove runtime overflow; use the contracts and browser verification above for those checks.
