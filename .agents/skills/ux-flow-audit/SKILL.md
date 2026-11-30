---
name: ux-flow-audit
description: Audit and improve a page or multi-step product flow for information hierarchy, user intent, copy clarity, control affordance, interaction priority, state feedback, and task continuity. Use when a page feels dense, confusing, hard to scan, unclear about what to do next, visually inconsistent with control roles, or when the user asks to simplify information, clarify buttons versus labels, review UX copy, streamline a funnel, or inspect the end-to-end user experience after a redesign.
---

# UX Flow Audit

Clarify what the user should understand and do at each stage. Preserve product behavior unless the request authorizes functional changes.

## Workflow

1. Identify the audience, entry context, primary goal, and intended next action.
2. Map the visible journey in reading order: entry, orientation, input or choice, primary action, feedback, recovery, and continuation or exit.
3. Inventory every visible element and assign one role. Include content roles such as page title, section heading, supporting heading, repeated-item title, explanation, and body; and interaction roles such as input, primary action, secondary action, tertiary help, option, status, validation, trust, and navigation.
4. For page-wide or multi-section work, write a compact hierarchy contract before editing: reading order, content role, semantic heading level where applicable, visual priority, and intended next action. Elements with the same role should share a treatment unless there is a clear reason not to.
5. Find competing roles, repeated explanations, premature detail, unclear controls, missing feedback, dead ends, and content shown before the user needs it.
6. Review visual treatment and wording together. A correct hierarchy still fails when a button looks like text, a tag looks clickable, secondary copy is unreadable, or a heading sounds like an instruction.
7. Check all reachable states and supported locales: default, hover, focus, selected, disabled, loading, empty, error, success, incomplete, expanded, mobile, and desktop.
8. If the user asked for a review, report prioritized findings with evidence and recommended changes. Do not edit.
9. If the user asked to improve, optimize, fix, or redesign, implement focused changes, preserve behavior, and verify the result.

## Decision Rules

- Make one primary task visually dominant per viewport or step.
- Prefer removing, merging, delaying, or progressively disclosing information before adding markers or decoration.
- Place information near the decision it supports. Do not explain later steps before the current action is understood.
- Make interactive elements recognizable by shape, contrast, state change, cursor, focus treatment, and wording. Do not rely on color alone.
- Do not equate affordance with a bordered container. A familiar help icon, clear label, adequate target, hover state, and focus ring can identify a tertiary action without making it look like a primary button.
- Keep primary, secondary, and tertiary actions visibly distinct. Avoid several controls with equal visual weight.
- Do not place a secondary control beside a heading when it reduces the heading's intended width or adds an avoidable line. Give the heading its own row, or reserve a stable column that has been verified with the longest locale.
- Treat chips, filters, tabs, badges, status labels, and buttons as different roles; style and label them accordingly.
- Review copy for purpose, specificity, tone, repetition, line length, wrapping, translation fit, and whether it describes the current step.
- Keep semantic heading structure independent from visual styling. Use one page-level `h1`; use `h2` for primary sections and `h3` for subdivisions when that matches the document outline. Do not choose a heading level merely to obtain a font size, and do not demote crawlable visible content into non-semantic text without a reason.
- When the same semantic role appears with multiple heading sizes, container styles, or spacing rhythms, consolidate it or state why the distinction carries meaning. Prefer a small set of repeatable section patterns over giving every content block a unique template.
- Separate nearby roles through more than wording. Avoid giving tertiary help, field labels, and primary actions the same accent color, weight, and spacing rhythm.
- Measure the rendered result, not only the DOM structure. Check actual line count, text width, overflow, neighboring boundaries, and whether nowrap content escapes its grid track.
- On narrow viewports, allow explanatory copy and translated labels to wrap naturally. Reserve `nowrap` for content that is intentionally short and has been measured; use shrinkable grid/flex tracks and `min-width: 0` where children contain text.
- Decide sticky navigation by task value and viewport cost. Keep persistent navigation when users need frequent cross-page access during long content, but avoid fixing a multi-row mobile header that consumes too much working space.
- Keep trust, legal, and safety copy available but quiet unless it blocks or materially changes the action.
- Do not hide validation, incomplete, error, or destructive consequences in low-contrast metadata.
- Preserve analytics, authentication, authorization, data, loading, error, and recovery behavior while restructuring UI.

## Design Boundary

This skill owns information architecture, UX writing, control affordance, flow continuity, and state clarity. It does not invent a new brand style by itself.

- For typography, color palette, composition, and aesthetic direction, also use an available frontend design or redesign skill.
- For post-redesign drift across related pages, also use a UI consistency audit skill.
- When the existing design system is approved, reuse its tokens and components instead of creating a competing visual language.

## Verification

- Read the affected code and translations before editing.
- Inspect the rendered page in every supported locale and at least one representative desktop and narrow mobile viewport when browser tooling is available. Expand the viewport matrix when the product supports additional breakpoints that materially change the layout.
- For responsive content work, verify numeric overflow invariants when possible: document width must not exceed viewport width, and key headings, copy, and controls must stay within their intended container. A screenshot alone is not proof of no overflow.
- Exercise relevant interaction states, including progressive disclosure and validation.
- Run the repository's consistency scan, tests, type check, or production build as applicable.
- State any visual or authenticated states that could not be verified.

## Deliverable

Lead with the improved user journey or the highest-impact findings. For multi-section work, summarize the hierarchy contract: what became a primary section, what became supporting content, what was merged or demoted, and how controls communicate their roles. State verified locales/viewports and anything that remains outside scope. Keep implementation summaries concise.
