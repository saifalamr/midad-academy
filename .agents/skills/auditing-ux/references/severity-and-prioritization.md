# Severity Rating & Prioritization

Apply this once you have a set of findings — it's the lens that turns a list of observations into something a team can actually act on in order.

## Nielsen's 0–4 severity scale

Rate each finding using this scale, and always state the rationale alongside the number — the number alone tells the reader nothing about *why*.

- **0 — Not a usability problem.** Something noticed but judged to have no real effect; usually omitted from the final report rather than listed as a zero.
- **1 — Cosmetic.** Worth fixing if time allows, but doesn't affect the user's ability to complete their task.
- **2 — Minor.** A low-priority problem; mildly slows or annoys the user but workarounds exist and most users get through it fine.
- **3 — Major.** A high-priority problem that significantly impairs the user's ability to complete an important task; should be fixed before launch/before the next release.
- **4 — Catastrophic.** Makes the product unusable for a meaningful set of users or for a critical task; blocks shipping.

## What actually determines severity

Severity isn't a gut-feel label — base it on three factors, and weigh all three explicitly in the rationale:

1. **Frequency** — how many users will encounter this, and how often (every session vs. a rare edge case)?
2. **Impact** — how hard is it for an affected user to recover, and how much does it cost them (a few extra seconds vs. an abandoned purchase vs. data loss)?
3. **Persistence** — is this a one-time confusion that resolves once the user learns the system, or a problem that recurs every time?

A high-frequency, low-impact, low-persistence issue and a low-frequency, high-impact, high-persistence issue can land at similar severity for very different reasons — say which factors are driving the rating, not just the final number.

## Prioritizing the list

Severity alone doesn't fully determine what gets fixed first — combine it with:
- **Frequency/reach** — severity × how many users/sessions are affected.
- **Business value or urgency** — does this sit on a path that drives revenue, retention, or compliance risk? A Major finding on the core conversion path usually outranks a Major finding on a rarely-used admin screen.
- **Fix cost** — when known, a quick win that resolves a Minor issue may be worth sequencing before a Major issue that requires a larger redesign, as long as the Major issue isn't being permanently deprioritized as a result.

State recommendations in a form specific enough to act on (what would actually change), not just "fix this." If a fix genuinely requires more design/engineering investigation before a specific recommendation is possible, say that explicitly rather than inventing a confident-sounding but vague fix.

## Reporting the rating, not just the number

In the findings table (see `assets/audit-report-template.md`), the severity column should carry both the number/label and a short rationale clause — e.g., "Major — affects 100% of new users on the only signup path, no workaround." A bare "3" with no rationale is not enough for a reader to trust or challenge the rating.
