# Audit Report Template

Use this structure exactly for the final output of any audit. The structure is fixed so findings stay comparable across audits and easy for a team to scan and act on — the judgment lives inside each row and section, not in whether the section exists.

---

```markdown
# UX Audit: [artifact name or short description]

## Method & scope
[State: which method was used (heuristic evaluation / cognitive walkthrough / accessibility-scoped / persuasion-ethics-scoped) and why; which lenses were applied; what was explicitly in scope and out of scope; the expert-judgment caveat — these are informed hypotheses about likely problems, not validated user-testing data, unless real usage data was actually provided.]

## Summary
[2-4 sentences in plain language: the handful of issues that matter most, before the reader hits the table. Someone who only reads this paragraph should still understand the headline picture.]

## Findings

| ID | Observation | Principle(s) applied | Severity | Why it matters here | Recommendation |
|----|--------------|----------------------|----------|----------------------|----------------|
| F1 | [Concrete, specific description of what's happening] | [Lens(es) — consolidated per the dedup rule if more than one points to the same root cause] | [0-4 + one-clause rationale] | [Tied to the actual users/tasks established in Phase 1 — not generic] | [Specific, actionable change] |
| F2 | ... | ... | ... | ... | ... |

## Prioritized next steps
1. [Most important — tied back to finding ID(s), with a one-line reason it's first]
2. [Next]
3. [Next]
```

---

## Notes on filling this in

- **Findings table ordering:** list by descending severity, not by the order you happened to notice things while reviewing.
- **"Principle(s) applied" column:** name the specific heuristic/law/principle (e.g., "Fitts's Law; Nielsen #3 (user control)"), not just the reference file name — specificity here is what makes the finding checkable against the source reasoning.
- **Don't pad the table to look thorough.** A audit with 6 well-reasoned, specific findings is more useful than one with 25 generic ones. If a "finding" can't clear the bar set in `SKILL.md`'s Phase 4 (concrete observation, mapped principle, contextual stakes, rated severity with rationale, specific recommendation), it isn't ready to go in the table — sharpen it or leave it out.
- **If the user only asked about one narrow thing** (e.g., "just check this for dark patterns"), keep the Method & scope section honest about that narrower scope rather than padding the report with unrelated findings from lenses they didn't ask about.
