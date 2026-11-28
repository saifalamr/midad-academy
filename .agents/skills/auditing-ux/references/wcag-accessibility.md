# WCAG / Accessibility (POUR)

WCAG 2.2 reached W3C Recommendation status on October 5, 2023, organizing 86 success criteria (78 carried from WCAG 2.1, minus the now-obsolete 4.1.1 Parsing, plus 9 new) under four principles, abbreviated **POUR**:

- **Perceivable** — information and UI components must be presentable to users in ways they can perceive (text alternatives for non-text content, captions, sufficient color contrast, content that doesn't rely on color alone).
- **Operable** — UI components and navigation must be operable (full keyboard access, enough time to read/use content, no content that causes seizures, and — new in 2.2 — adequate target size for touch).
- **Understandable** — information and UI operation must be understandable (readable text, predictable behavior, input assistance/error identification).
- **Robust** — content must be robust enough to be interpreted reliably by a wide variety of user agents, including assistive technologies (valid markup, correct name/role/value exposure).

Three conformance levels: **A** (minimum), **AA** (the common legal/contractual benchmark — this is almost always the target unless told otherwise), **AAA** (highest, rarely mandated in full).

## Notable WCAG 2.2 additions worth checking specifically
Focus Not Obscured (2.4.11 / 2.4.12), Focus Appearance (2.4.13), Dragging Movements (2.5.7 — any drag-only interaction needs a single-pointer alternative), Target Size Minimum of 24×24 CSS pixels (2.5.8), and Accessible Authentication (no cognitive-function test required to log in, e.g. no forced memorization or puzzle-solving without an alternative).

## How to actually audit this (not just cite the principle)
Meeting WCAG's success criteria does not guarantee usability for everyone with a disability — the standard is a conformance floor, not a usability ceiling. A real audit combines:
1. **Automated scanning** for the mechanically checkable items — contrast ratios, missing alt text, markup validity, missing form labels.
2. **Manual keyboard-only testing** — can every interactive element be reached and operated without a mouse, in a sensible order, with visible focus at every step?
3. **Assistive-technology testing** — screen reader testing (does the experience make sense when heard rather than seen?), not just markup validation.
4. **Qualitative judgment** — the W3C itself notes that meeting criteria doesn't guarantee usability for all disabilities; flag places where technical conformance and lived usability for disabled users likely diverge, rather than treating a passed automated scan as a complete answer.

When auditing without direct access to run automated tools or assistive tech, reason from the description/screenshots provided: check for described alt text, color-only distinctions (e.g., "red text means error" with no icon or other non-color signal), apparent contrast issues, and any flow that seems to require fine motor precision or unaided memory.

## Regulatory context — verify before quoting in any client-facing context

These dates are accurate as of this skill's last update, but accessibility regulation moves; if regulatory compliance is genuinely load-bearing for the user's request (a legal deadline, a contract requirement), say so explicitly and recommend they verify the current status rather than treating the dates below as evergreen.

- **U.S. ADA Title II:** The DOJ's 2024 final rule set WCAG 2.1 Level AA as the required technical standard for state and local government entities (covering public colleges/universities, courts, and special districts like water/fire/transit authorities), including content provided through third-party vendors. A DOJ Interim Final Rule published April 20, 2026 (correctly cited as **91 Fed. Reg. 20902**) extended the compliance deadlines by one year without changing the technical standard: entities with a population of 50,000 or more now have until **April 26, 2027**; smaller entities and special districts have until **April 26, 2028**. This is a date extension only — underlying Title II nondiscrimination and effective-communication obligations remain enforceable throughout the extension period, and private plaintiffs can still sue.
- **EU European Accessibility Act (EAA):** Enforceable from **June 28, 2025**, requiring WCAG 2.1 Level AA conformance (via the EN 301 549 standard) for covered digital products and services.
- **WCAG 3.0:** Still an early working draft with a substantially different proposed scoring model — it is **not** a finalized standard and should not be cited as a current requirement.

## A note on framing findings
Accessibility findings are not optional/cosmetic by default, even on a general (non-accessibility-scoped) audit — at minimum, flag obvious conformance gaps (missing alt text, insufficient contrast, keyboard traps) as part of any general heuristic evaluation rather than only when accessibility is explicitly requested. Reserve the full regulatory-context section above for requests where compliance itself, not just good practice, is in scope.
