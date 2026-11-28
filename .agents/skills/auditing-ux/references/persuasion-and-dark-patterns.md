# Persuasion & Dark Patterns: A Reconciled Test

This is the lens for conversion flows, pricing pages, subscriptions, cancellations, reviews/social proof, and any urgency/scarcity messaging. It deliberately combines two bodies of work that, used alone, each miss a different category of manipulation — read the "why two axes" section before applying this, since using only one half is the single most common way this lens gets misapplied.

## Cialdini's six principles of persuasion
(Robert Cialdini, *Influence*; this summary covers the original six — a seventh, *Unity*, was added in the 2021 expanded edition and is not detailed here.)

1. **Reciprocation** — people feel obligated to return favors. (Free trials, free content, free samples.)
2. **Commitment & Consistency** — once someone takes a small stand, they tend to act consistently with it. (Multi-step onboarding that gets small commitments before a bigger ask; progress bars.)
3. **Social Proof** — people look to others' behavior to decide their own, especially under uncertainty. (Reviews, "X people viewed this today," "most popular" badges.)
4. **Liking** — people are more easily persuaded by those they like or who seem to like them.
5. **Authority** — people defer to credible authority figures, titles, and credentials. (Certifications, expert endorsements, "as seen in" badges.)
6. **Scarcity** — people value what's rare or running out. (Low-stock indicators, countdown timers, limited-time offers.)

Each of these is a legitimate, ethical persuasion technique *when the underlying signal is real*. Each becomes a dark pattern when the signal is fabricated: a countdown timer that resets, a "147 people are viewing this" counter that's hardcoded, a fake credential.

## Why one test isn't enough

A test that only asks "is the claim true?" catches fabricated scarcity, fake reviews, and invented authority — but it misses an entire category of dark pattern that involves no false statement at all: pure friction and structural asymmetry. A cancellation flow can state only true facts at every step and still be a dark pattern purely by making leaving six times harder than joining. Truthfulness and friction/asymmetry are separate axes, and a pattern can fail badly on one while scoring perfectly clean on the other.

## The reconciled test: Mathur et al.'s six characteristics

Use these as a checklist that scores **independently** — a single pattern can register on more than one, and a serious problem can register on the friction-side characteristics alone with zero truthfulness violations.

**Truthfulness axis:**
- **Deceptive** — does the design induce false beliefs through misstatement, misleading statement, or omission?
- **Hides Information** — does the design obscure or delay necessary information until after the user has effectively committed?

**Mechanics/friction axis:**
- **Asymmetric** — does the design impose unequal weight or burden on the available choices (one-click to subscribe, multi-step to cancel; a large, bright "Accept" button next to a small, gray "Decline" link)?
- **Restrictive** — does the design narrow the set of choices actually available to the user, beyond what's necessary?

**Bridges both axes:**
- **Covert** — is the effect of a design choice hidden from the user, regardless of whether any individual statement is false?
- **Disparate Treatment** (added in Mathur et al.'s 2021 follow-up) — are different users shown different choice architectures based on inferred characteristics about them?

## How to apply this to a finding

When auditing a persuasive or conversion-focused element:
1. Check the truthfulness axis — is the underlying signal (the scarcity, the social proof, the authority claim) real?
2. Check the mechanics axis *independently* — even if every claim is true, is the path to the less-profitable-for-the-business choice meaningfully harder than the path to the more-profitable one?
3. Flag a finding if **either** axis fails. Don't require both — that's the mistake a single-test approach makes.
4. State which characteristic(s) from the list above are in play; this is more diagnostically useful than just labeling something "a dark pattern" generically.

## The outcome-level test (for the genuinely ambiguous case)

When a pattern doesn't cleanly hit one of the named characteristics but still feels off, fall back to the FTC's own outcome-based framing: would this design cause a reasonable user to make a choice they would not otherwise have made, in a way that may cause them harm? This is intentionally broader than a pure-truthfulness test, and is the standard underlying real enforcement action — for example, the FTC's 2023 complaint against Amazon (settled for $2.5 billion in 2025) centered on a cancellation flow internally called the "Iliad Flow" — described as a four-page, six-click, fifteen-option process — which was Asymmetric and Restrictive (and arguably Covert about the true cost of cancelling) without requiring any single false statement to be harmful.

## A note on terminology
"Dark patterns" is the established term (coined by Harry Brignull, 2010) but the field is shifting toward "deceptive" or "manipulative design" partly to move away from "dark" as a value-laden term. Either is fine to use; the six-characteristic test above is the durable analytical tool regardless of which label is used around it.
