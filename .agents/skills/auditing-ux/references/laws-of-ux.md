# Laws of UX

Five cognitive/behavioral principles, each with a specific psychological basis and a specific failure mode when misapplied. Use these for decision load, target acquisition, information chunking, convention-following, and emotionally significant moments — they're more surgical than the broad heuristic lists above, so reach for the specific law that matches the specific symptom rather than citing all five reflexively.

## Hick's Law
**Principle:** The time it takes to make a decision increases with the number and complexity of available choices (T = b·log₂(n+1)).
**Audit signal:** Long menus, pricing pages with many similarly-weighted tiers, forms presenting many equally-prominent options at once, navigation with too many top-level items.
**What to recommend:** Don't just say "reduce options" — progressive disclosure (show fewer choices up front, reveal more on demand), grouping related options under a category, or visually highlighting a recommended default so the decision isn't actually n-way even though n options technically exist.
**Failure mode to watch for in your own reasoning:** Hick's Law applies to the *number of choices*, not to information density generally — a content-rich page with one clear next action is not a Hick's Law violation just because it has a lot of text on it.

## Fitts's Law
**Principle:** The time to acquire a target is a function of the distance to the target and the target's size (T = a + b·log₂(D/W + 1) — Paul Fitts, 1954). Bigger and closer targets are faster and more reliable to hit.
**Audit signal:** Small tap targets (especially on mobile/touch), important actions placed far from where the user's attention/cursor naturally is, destructive and constructive actions placed close together at small size (compounding Fitts's Law issues with error-prevention issues simultaneously).
**What to recommend:** Concrete sizing and placement, not just "make it bigger" — note where the target currently sits relative to the natural flow of attention and where it should move to.
**Especially relevant for:** mobile/touch interfaces, primary CTAs, and any interface used one-handed or under time pressure (e.g., a delivery driver app).

## Miller's Law
**Principle:** Working memory holds roughly 7±2 chunks of information at once (George Miller, 1956, "The Magical Number Seven, Plus or Minus Two").
**Audit signal:** A user being asked to hold information from one screen/step in memory to use later, or a single screen presenting many ungrouped pieces of information.
**Critical caveat — do not misapply this:** Miller's Law justifies *chunking* (grouping related items so the user processes fewer, larger units), not a literal hard cap of "no more than 7 menu items" or "no more than 7 fields on a form." This specific misreading is extremely common in industry UX writing. A 12-field form grouped into three clearly labeled sections of four fields each may fully satisfy the underlying principle; a 5-field form with no labels or grouping might violate it. Audit for grouping quality, not raw item count.
**Dedup note:** Overlaps directly with Gerhardt-Powals' grouping principle and Nielsen's recognition-vs-recall heuristic — see the dedup rule in `SKILL.md`.

## Jakob's Law
**Principle:** Users spend most of their time on other products, so they expect any new product to work the same way as the ones they already know (coined by Jakob Nielsen).
**Audit signal:** Navigation, iconography, or interaction patterns that deviate from strong platform/industry convention without a clear benefit that justifies relearning. A shopping cart icon that doesn't go to checkout; a hamburger menu that opens something other than navigation; swipe gestures that do the opposite of what every other app on the platform does.
**What to recommend:** Match convention unless there's a deliberate, user-benefiting reason to deviate — and if deviating, make sure the deviation is taught (onboarding, microcopy, visual distinctiveness) rather than silently expected to be discovered.
**Dedup note:** This is the practical/behavioral framing of Nielsen's heuristic #4 (external consistency) — cite as one finding when both apply.

## Peak–End Rule
**Principle:** People judge an experience largely by its most intense moment (the peak, positive or negative) and by how it ends — not by the average quality across the whole experience or its duration (Daniel Kahneman & Barbara Fredrickson; demonstrated empirically in the 1993 cold-water-immersion study showing subjects preferred a longer experience with a better ending over a shorter one with a worse ending).
**Audit signal:** What is the single most frustrating or most delightful moment in this flow, and how does the flow end? A technically smooth process that ends on an ambiguous or anticlimactic note (a silent redirect, no confirmation) will be remembered worse than the actual friction level deserves; conversely, a flow with some friction in the middle but a strong, satisfying ending can be remembered better than its average quality.
**What to recommend:** Don't spread improvement effort evenly across a flow — identify the actual peak (positive or negative) and the actual ending, and prioritize those over uniformly polishing every step. This is the psychological "why" behind Shneiderman's golden rule #4 (designing for closure) — when both apply to the same flow, cite together rather than separately.
**Especially relevant for:** onboarding completion, checkout confirmation, error and empty states, cancellation flows (the end of a relationship with the product still counts as an "end" the user will remember), and any flow with an identifiable single worst step.
