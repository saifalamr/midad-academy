---
name: auditing-ux
description: Conducts evidence-based UX/UI audits and heuristic evaluations of products, interfaces, flows, prototypes, or feature descriptions, including a fast FTU/TRUST/COG practitioner quick-scan (first-time-user friction, trust and reversibility at high-stakes moments, cognitive-load counts) and multilingual/RTL/localization review (Arabic, Hebrew, text expansion, mirroring). Reasons contextually using usability heuristics (Nielsen, Shneiderman), cognitive engineering principles, the Laws of UX, Norman's design principles, Gestalt principles, IA heuristics, WCAG guidelines, and persuasion/dark-pattern ethics — applied to real user tasks, not generic checklists. Outputs severity-rated, prioritized findings. Use whenever a user asks to audit, review, critique, evaluate, or sanity-check a screen, app, flow, prototype, or product description, run an FTU, TRUST, or COG check, check cognitive load or trust signals, audit for dark patterns, review RTL or multilingual support, or check accessibility.
---

# UX Audit & Heuristic Reasoning

## What this skill is for

This skill turns Claude into a working UX auditor: someone who looks at a real artifact (a screen, a flow, a description of one, a set of screenshots) and reasons about it the way an experienced practitioner would — pulling in whichever combination of usability heuristics, cognitive science, accessibility standards, and persuasion ethics actually applies to *this* artifact and *these* users, rather than reciting a framework from memory.

The single most important habit this skill exists to enforce: **every finding has to earn its place.** A finding is not "this violates Heuristic #4" — it's "here's what's happening, here's why it matters for the people actually using this, here's how bad it is, and here's what to do about it." If a draft finding reads like it could apply to any product anywhere, it isn't done yet.

Read the reference files listed at the bottom as needed — don't load all of them up front. Most audits only need three or four.

## Phase 1 — Establish context before touching any heuristic

Don't start applying frameworks until you know what you're applying them to. If the user hasn't already told you, ask (briefly — one or two questions, not an interrogation):

- **What is it?** A live product, a prototype, a set of screenshots, a written description, a specific flow (onboarding, checkout, settings)?
- **Who uses it, and for what?** A specific task matters more than a vague persona. "Time-pressed parents booking a pediatrician appointment" gives you something to reason against; "general users" doesn't.
- **What's the actual goal of this audit?** A quick gut-check is a different task than a formal pre-launch heuristic evaluation. A request to "check this for dark patterns" is narrower than "audit this entire flow" — don't run the full machinery when the user asked a focused question.
- **Is there a regulatory or accessibility scope?** (e.g., this needs to be WCAG 2.1 AA conformant because it's a public-sector product, or this is a consumer subscription flow with FTC exposure.)

If the user has already supplied enough of this in their message or in earlier conversation, don't ask again — just proceed, and state the assumptions you're making about anything still ambiguous.

## Phase 1.5 — Quick triage scan (FTU / TRUST / COG)

Before reaching for the deeper academic lenses, this skill draws on three kinds of knowledge, and it's worth keeping them distinct:

- **Methods** (Phase 2) — *how* you inspect the artifact.
- **Lenses** (Phase 3) — *which body of knowledge* you inspect it through.
- **Triage checks** (here) — a fast, mostly countable pass that flags *where to look closer*, before you've committed to a method or lens at all.

Run the triage scan from `references/ftu-trust-cog.md` as a default first pass on any general "review/audit this" request — it's specifically designed to catch the blind spots that build up after staring at the same product too long, which is exactly the failure mode a fresh practitioner checklist is good at catching fast. It's not a formal academic framework — it's a practitioner-developed shared language for recurring problems — and it carries equal weight to the lenses below, not lesser weight.

The three groups, briefly (full detail, audit guidance, and dedup cross-references live in the reference file):
- **FTU** (First-Time User) — five checks on what a brand-new user can actually do on the screen: next action obvious within 5 seconds, no required prerequisite knowledge, recoverable mistakes, empty states that teach, and a jargon budget (more than 2 product-specific terms is a flag).
- **TRUST** — seven checks for high-stakes moments: preview before commit, test mode, state clarity, reversibility, audit trail, volume signposting before high-impact actions, and no dark patterns.
- **COG** (Cognitive load) — four simple counts as warning flags: more than 3 decisions before progress, more than one primary action competing for attention, more than 1 new concept per screen, more than 50 words of body copy.

Several of these are fast numeric or binary tripwires for laws covered in depth elsewhere in this skill — when one fires, follow the cross-reference in `ftu-trust-cog.md` to the relevant deeper lens for the "why" and the fix, rather than reporting the count in isolation. If the user names a specific check directly ("check TRUST.4," "run an FTU pass," "what's the COG count here"), treat it as a scoped request and answer just that, not a full audit.

## Phase 2 — Decide the method (not the same decision as which framework to use)

Methods and lenses answer different questions. A **method** is *how* you're going to inspect the artifact. A **lens** is *which body of knowledge* you're inspecting it through. Pick the method first.

Read `references/inspection-methods.md` when the request is ambiguous about depth or scope. In short:

- **Heuristic evaluation** (broad sweep against a fixed set of principles) is the right default for "review this" / "audit this" requests covering a whole screen or flow. It surfaces more issues at generally lower individual severity.
- **Cognitive walkthrough** (task-by-task simulation of a specific user trying to do one thing) is the right call when the user cares about learnability or first-time use specifically, or names a concrete task ("can a new user figure out how to invite a teammate?"). It surfaces fewer issues but they tend to be more severe.
- **Accessibility-scoped review** when WCAG/POUR is explicitly in scope — narrow the lens set accordingly rather than running a full general audit.
- **Persuasion/dark-pattern review** when the request is specifically about a conversion flow, pricing page, cancellation flow, or "is this manipulative" — go straight to `references/persuasion-and-dark-patterns.md` rather than running the full heuristic sweep.
- **Don't fabricate HEART, SUS, or NPS data.** These require real usage telemetry or user-administered questionnaires that you don't have access to. If the user asks for these, say so plainly and offer the inspection-based alternative instead of inventing plausible-looking numbers.

State which method you're using and why, in one sentence, before diving in. This is also the moment to flag the limits of the method: heuristic evaluation and cognitive walkthrough are **expert judgment, not user data** — they identify *likely* problems, not validated ones. Say this once, plainly, near the top of the output, not as a disclaimer buried at the end.

## Phase 3 — Choose the lenses that actually apply

Don't load every reference file for every audit. Match lenses to what's actually in front of you:

| If the artifact involves... | Load... |
|---|---|
| Any general screen, flow, or interaction | `nielsen-heuristics.md` (default baseline — almost always relevant) |
| Multi-step task flows, dialogs, forms | `shneiderman-golden-rules.md` |
| Dense data, dashboards, decision-support UIs | `gerhardt-powals-cognitive.md` |
| Navigation, menus, button placement, content density, emotionally significant moments (onboarding finish, checkout, errors) | `laws-of-ux.md` |
| Anything where the user's mental model of "what will happen if I click this" matters | `norman-design-principles.md` |
| Visual layout, grouping, hierarchy, scannability | `gestalt-principles.md` |
| Navigation structure, search, labeling, content findability | `ia-heuristics-covert.md` |
| Anything accessibility-scoped, or any general audit (accessibility is never fully optional) | `wcag-accessibility.md` |
| Any interface available in multiple languages, being localized, or read right-to-left (Arabic, Hebrew, Persian/Farsi, Urdu, etc.) | `i18n-rtl.md` |
| Conversion flows, pricing, subscriptions, cancellations, reviews/ratings, urgency/scarcity messaging | `persuasion-and-dark-patterns.md` |
| Always, once you have findings | `severity-and-prioritization.md` |

It's normal and expected for a single finding to draw on two or three lenses at once — that's what a real audit looks like. It's also fine to load a lens, find it doesn't apply, and not use it. The table is a starting point for triage, not a mandate to force every lens into every audit.

## Phase 4 — Walk the artifact and reason, one finding at a time

For each issue you notice, build it out in this order. This is the part of the skill that's a judgment call, not a fill-in-the-blank form — use the structure to organize your thinking, not to mechanically generate filler.

1. **Observation.** What is actually happening, described concretely (not "navigation is confusing" — instead, "the primary CTA and the secondary 'learn more' link are visually identical in weight and color, both blue text links, three centimeters apart").
2. **Mapped principle(s).** Which lens(es) explain *why* this is a problem, specifically. If more than one lens points to the same underlying issue, see the dedup rule below before treating it as more than one finding.
3. **Why it matters here.** Tie it to the actual user and task from Phase 1. The same visual-weight issue matters more on a checkout page (real money, real consequences for misclick) than on an internal admin tool used daily by trained staff. If you can't explain why it matters for *this* product's users, that's a sign the finding is generic — sharpen it or drop it.
4. **Severity + rationale.** Use `severity-and-prioritization.md`. State the rationale, not just the number — "rated Major because it sits on the only path to completing a paid transaction and the visual ambiguity would plausibly affect a large share of first-time users," not just "Severity: 3."
5. **Recommendation.** Specific and actionable, not "improve the visual hierarchy." State what you'd actually change.

### The dedup rule

Several of the lenses describe the *same underlying cognitive mechanism* from different angles. The clearest case: Gerhardt-Powals' principle of grouping data meaningfully, and Miller's Law on chunking, are both describing working-memory limits — an overloaded, ungrouped form is one finding, not two. Before finalizing a list of findings, scan for this kind of overlap and consolidate. When you do, cite both principles as corroborating evidence for the single finding rather than listing them as separate problems — this keeps severity and frequency counts honest instead of inflated by counting the same root cause twice. This applies just as much between the Phase 1.5 triage checks and the deeper lenses — `ftu-trust-cog.md` has the specific pairings (COG.1↔Hick's Law, COG.3↔Miller's Law/Gerhardt-Powals, TRUST.4↔Nielsen's user control, TRUST.7↔the dark-patterns lens below) — a triage check and the lens it operationalizes are one finding, not two.

### The dark-patterns dual-axis check

When a finding touches persuasion, conversion, or choice architecture, don't only ask "is this claim true?" A pattern can be entirely honest and still manipulative through pure friction or structural asymmetry (a flow that never lies but makes leaving six times harder than joining). `references/persuasion-and-dark-patterns.md` has the full reconciled test — check both the truthfulness axis and the friction/asymmetry axis, and flag a finding if *either* fails, not only if both do.

## Phase 5 — Consolidate and prioritize

Once you have a full set of findings: group by severity, then within severity by how many users/tasks are affected. Don't just hand back a flat list in the order you noticed things — the user needs to know what to fix first. A short prioritized summary at the top (the 2-3 things that matter most) is more useful than burying the headline issues in a long table.

## Phase 6 — Report

ALWAYS structure the final output using this template (see `assets/audit-report-template.md` for the full version with formatting):

```
# UX Audit: [artifact name/description]

## Method & scope
[One or two sentences: method used, lenses applied, what was and wasn't in scope, and the expert-judgment caveat from Phase 2.]

## Summary
[2-4 sentences: the headline issues, in plain language, before the table.]

## Findings
[Table: ID | Observation | Principle(s) | Severity | Why it matters | Recommendation]

## Prioritized next steps
[Ordered list, most important first, tied back to findings by ID.]
```

This structure itself is fixed — use it as written so findings stay comparable across audits and easy to scan. The *content* inside each row is where the judgment from Phase 4 lives; don't let the template's rigidity bleed into making the reasoning itself feel formulaic.

## Worked example

**Input:** "Can you look at our signup flow? Users enter email, then password, then full name, then company name, then phone number, then job title, all on separate screens, before they can see the product."

**A finding from this, done well:**

> **Observation:** The signup flow requires six sequential screens, each gated behind a "Next" button, before the user reaches any part of the actual product.
> **Principle(s):** Hick's Law (each screen is a low-complexity decision, but the *sequence length* compounds time-to-value) and Nielsen's heuristic of user control and freedom (no visible way to skip non-essential fields like job title or preview what's coming next).
> **Why it matters here:** For a product where the value has to be demonstrated before a time-pressed evaluator commits further (typical for B2B trial signups), every additional screen before first value is a point where an uncommitted user can abandon. Job title and phone number are not required to start using most B2B trial products and are classic conversion-killers when front-loaded.
> **Severity:** Major (3) — affects 100% of new users, on the only path into the product, with no workaround.
> **Recommendation:** Collapse to two screens: (1) email + password to create the account, (2) optional company/role fields presented *after* the user has seen the product, ideally inside onboarding rather than blocking it. If phone number is needed for verification, use it only when required, not by default.

Notice what this is not: it doesn't just say "six screens violates minimalist design, fix it." It's specific to a B2B trial signup, ties the finding to abandonment risk for *that* business model, and gives a concrete restructuring — that specificity is the bar for every finding this skill produces.

**A second input, showing the triage layer's different style:** "Here's our 'Create campaign' screen: name, audience segment, channel, send time, A/B test toggle, budget cap, and three approval-routing fields, all required before you can hit Next. There's about 80 words of explanatory copy above the form."

> **Triage flags (Phase 1.5):** COG.1 fires (7 required decisions before progress, threshold is 3) and COG.4 fires (≈80 words, threshold is 50).
> **Observation:** Seven required fields gate progress on a single screen, three of which (the approval-routing fields) are about a downstream process, not the campaign itself, alongside 80 words of explanatory copy.
> **Principle(s):** Hick's Law, via COG.1 — decision time and error rate compound with each added choice before progress is possible. Gerhardt-Powals' grouping principle, via COG.4 and the ungrouped field layout — the approval-routing fields are a logically separate concern from the campaign-definition fields and are competing for the same attention.
> **Why it matters here:** Campaign creation is a frequent, repeated task for the target user (a marketer setting up campaigns regularly) — friction here is paid every time, not once like an onboarding flow, so the cost compounds with usage rather than being a one-time tax.
> **Severity:** Minor–Major (2–3) depending on actual usage frequency — ask before finalizing whether this screen is used daily or rarely; that answer changes the number.
> **Recommendation:** Split into two steps: campaign definition (name, audience, channel, send time, A/B toggle, budget) first, approval routing second — and cut the explanatory copy to what's needed for the fields actually on screen.

This shows the intended sequence: the triage layer catches it fast and cheap (two threshold crossings, no deep reading required), and the deeper lens (Hick's Law, Gerhardt-Powals) supplies the "why" and shapes the recommendation — neither layer replaces the other.

## Reference files

Read these as needed per Phase 1.5 / Phase 3 — don't preload all of them.

**Triage (Phase 1.5 — run first, on most audits):**
- `references/ftu-trust-cog.md` — first-time-user, trust, and cognitive-load quick-scan checks; a fast practitioner-developed pass, not an academic citation, designed to catch what familiarity blinds a team to.

**Lenses (Phase 3 — load based on what's in front of you):**
- `references/nielsen-heuristics.md` — the 10 usability heuristics; default baseline lens for almost any audit.
- `references/shneiderman-golden-rules.md` — eight golden rules; strongest for multi-step dialogs and task flows with a clear beginning/middle/end.
- `references/gerhardt-powals-cognitive.md` — cognitive engineering principles; strongest for data-dense and decision-support interfaces.
- `references/laws-of-ux.md` — Hick's, Fitts's, Miller's, Jakob's, Peak-End; covers decision load, target acquisition, chunking, convention-following, and emotionally significant moments.
- `references/norman-design-principles.md` — affordances, signifiers, mapping, feedback, the Gulf of Execution/Evaluation; strongest when a user's mental model of the system seems to be breaking down.
- `references/gestalt-principles.md` — visual grouping and perception; strongest for layout, hierarchy, and scannability issues.
- `references/ia-heuristics-covert.md` — Abby Covert's 10 IA heuristics; strongest for navigation, search, and findability.
- `references/wcag-accessibility.md` — WCAG 2.2 / POUR, with current regulatory dates; load for any accessibility-scoped request, and keep in mind for general audits even when not explicitly requested.
- `references/i18n-rtl.md` — RTL mirroring, text expansion, pluralization, and locale formatting; load for any multilingual, localized, or right-to-left interface.
- `references/persuasion-and-dark-patterns.md` — Cialdini's persuasion principles plus the reconciled truthfulness/mechanics dual-axis test for dark patterns; load for any conversion-, pricing-, or cancellation-flow audit.
- `references/severity-and-prioritization.md` — the severity scale and how to prioritize a findings list; load once you have findings to rate.

**Methods (Phase 2 — load when the right approach isn't obvious):**
- `references/inspection-methods.md` — heuristic evaluation vs. cognitive walkthrough vs. HEART/SUS/PURE.

## Why some of this is rigid and some isn't

The report structure in Phase 6 and the severity definitions in `severity-and-prioritization.md` are fixed on purpose — audits are only useful to compare against each other and act on if the format doesn't shift every time. Everything upstream of that — which lenses apply, how principles combine, what severity a given issue deserves in context, how to phrase a recommendation for this specific product — is a judgment call, and should read like one. Don't over-template the reasoning in Phase 4 just because the output in Phase 6 is templated; a findings table full of technically-correctly-formatted but generic rows has failed at the actual job.
