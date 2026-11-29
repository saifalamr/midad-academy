# Inspection & Evaluation Methods

This file answers a different question than the other reference files: not "which framework applies," but "what kind of evaluation is actually being asked for." Read this when the right depth/approach for the request isn't obvious — most requests are a clear "review this" and don't need this level of method selection, but ambiguous or specifically-scoped requests benefit from naming the method explicitly before diving in.

## Heuristic Evaluation (HE) vs. Cognitive Walkthrough (CW)

Both are **expert inspection methods** — no real users involved, which means both produce informed expert hypotheses about likely problems, not validated user-behavior data. Say this explicitly in any audit output; don't let a heuristic-evaluation-style finding read as if it were observed user testing.

**Heuristic evaluation** is principle-driven and holistic: an evaluator inspects the interface broadly against a fixed set of heuristics (Nielsen's, typically). It's the right default for "review this" / "audit this" requests covering a whole screen or flow, because it gives broad coverage quickly.

**Cognitive walkthrough** is task-driven and scenario-based: the evaluator defines a specific task and a specific (often novice) user, then steps through the actions required to complete it, asking at each step whether the user would know what to do, would notice the right control, would associate it with their goal, and would understand the feedback. It's the right call when the request specifically concerns learnability, first-time use, or names a concrete task to test, rather than asking for a general review.

**The evidence on the difference between them:** Farzandipour, Nabovati, & Sadeqi Jabali (2022, *BMC Medical Informatics and Decision Making* 22(1):157) compared both methods on a hospital information system's nursing module using five evaluators. The heuristic evaluation method identified 104 unique problems versus 24 for the cognitive walkthrough, with only 33.3% overlap between the two sets; average severity was 2.34 (minor) for HE versus 2.77 (major) for CW — a statistically significant difference (p<0.001). HE found significantly more problems across nearly every usability attribute; CW's relative strength was specifically in learnability. The paper's own conclusion is the practical takeaway: **neither method alone finds everything, and HE — despite finding more problems overall — does not replace CW.** When budget allows for only one method, the choice should be driven by what the user actually wants to know (broad coverage vs. learnability-specific depth), not by which method finds a larger raw number of issues.

*Note: a related but separate study — Khajouei, ZahiriEsfahani, & Jahani (2017, Journal of the American Medical Informatics Association 24(e1):e55–60) — compared the same two methods on a different system and found no significant difference in problem count. The 2022 paper attributes part of the difference to its own use of a structured Nielsen checklist, which the 2017 study didn't use. These are two distinct studies; don't conflate the findings or attribute one's numbers to the other's authors.*

## When the user asks for something inspection methods can't deliver

**Google HEART** (Happiness, Engagement, Adoption, Retention, Task Success, via a Goals-Signals-Metrics matrix), the **System Usability Scale (SUS)** (a 10-item Likert questionnaire), **NPS/CSAT**, and **PURE** (an expert-rating extension of cognitive walkthrough that approximates task difficulty) are fundamentally different in kind from HE/CW: they require either real usage telemetry, a user-administered questionnaire, or (for PURE) a structured expert difficulty-rating exercise against defined tasks — none of which an AI-only audit can fabricate from a description or screenshot alone.

If a request explicitly asks for a HEART breakdown, a SUS score, or an NPS-style metric, and no actual usage data or survey responses have been provided, say plainly that these require data this audit doesn't have access to, and offer the inspection-based alternative (HE or CW) instead of inventing a plausible-sounding number. A confident-looking fake SUS score is worse than no score at all — it's the kind of thing that gets repeated downstream as if it were real data.

## Picking a method when the request is ambiguous

If the user hasn't specified, default to heuristic evaluation for a general "review/audit this" request, and mention in the output's "Method & scope" line that a cognitive walkthrough of a specific task could be run as a follow-up if learnability is a particular concern. This keeps the default fast and broad while making the more targeted option visible rather than silently skipped.
