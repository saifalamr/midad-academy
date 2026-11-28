# Gerhardt-Powals' Cognitive Engineering Principles

Jill Gerhardt-Powals (1996), *Cognitive Engineering Principles for Enhancing Human-Computer Performance*, International Journal of Human-Computer Interaction 8(2):189–211. Unlike Nielsen's and Shneiderman's heuristics, which focus on the interaction surface (buttons, dialogs, feedback, consistency), these 10 principles take a human-information-processing view: they ask how much *thinking* an interface forces, not just whether its conventions are followed.

**When this lens is the right call:** data-dense interfaces, dashboards, decision-support tools, monitoring/control systems, financial or clinical applications — anywhere the user's bottleneck is cognitive load rather than navigation or convention. For a marketing page or a simple settings screen, this lens usually adds little beyond what Nielsen's heuristics already cover; don't force it in.

## 1. Automate unwanted workload
Eliminate mental calculations, estimations, comparisons, and unnecessary thinking to free cognitive resources for high-level tasks. **Audit signal:** Is the user doing arithmetic, unit conversion, or cross-referencing in their head that the system could do for them? (E.g., showing raw timestamps in UTC when the user needs to mentally convert to their timezone.)

## 2. Reduce uncertainty
Display data in a manner that is clear and obvious to reduce decision time and error. **Audit signal:** Are values that need comparison shown in directly comparable form (same units, same scale, side by side) rather than requiring the user to hold one number in memory while finding another?

## 3. Fuse data
Lower-level data should be integrated/fused to lessen cognitive load by enabling decision-making in a single step rather than several. **Audit signal:** Could several separate data points the user currently has to mentally combine (e.g., revenue and cost shown separately, profit margin never shown directly) instead be presented as the single derived value the user actually needs?

## 4. Present new information with meaningful aids to interpretation
Use a familiar framework, making it easier to absorb (e.g., a familiar visual analogy, schema, or metaphor). **Audit signal:** Does an unfamiliar metric or visualization come with context (a benchmark, a trend line, a comparison) that helps the user interpret whether a number is good or bad, rather than presenting it as a bare figure?

## 5. Use names that are conceptually related to function
Context-dependent names improve recall and recognition. **Audit signal:** Do labels describe what something *does* in this context, or just what it's generically called in the codebase/database? ("Pending Review" vs. "Status: 2.")

## 6. Group data in consistently meaningful ways
This decreases the user's search time. **Audit signal:** Are related fields/controls visually and logically grouped, or scattered in a way that forces the user to scan the whole interface to assemble a complete picture?

> **Dedup note:** This principle and Miller's Law (`laws-of-ux.md`) describe the same underlying mechanism — working-memory chunking. An ungrouped, overlong form or data display is one finding, citing both principles as corroborating evidence, not two separate findings. See the dedup rule in `SKILL.md`.

## 7. Limit data-driven tasks
Use color and graphics to reduce the time the user spends assimilating raw data. **Audit signal:** Is a table of raw numbers doing the work that a simple chart or color-coded status would do faster?

## 8. Include only information the user needs at a given point in time
**Audit signal:** Is the interface showing fields, options, or data that are irrelevant to the user's current step in the task? This is the cognitive-engineering counterpart to Nielsen's aesthetic and minimalist design heuristic — if both point to the same overloaded screen, consolidate.

## 9. Provide multiple coding of data when appropriate
The system should provide data in varying formats and/or levels of detail, since users differ in how they best absorb information. **Audit signal:** Is there only one way to access or view critical information (e.g., only a dense table, no summary view), with no accommodation for users who'd be better served by a different format?

## 10. Practice judicious redundancy
Resolves the tension between principles 6 and 8: sometimes showing the same information in two places (e.g., a running total visible while filling out individual line items) aids cognition even though it's technically "more than the minimum." **Audit signal:** Is genuinely useful redundancy (a persistent total, a confirmation of a prior selection) missing — and is the absence forcing the user to scroll back or recall something they already saw?
