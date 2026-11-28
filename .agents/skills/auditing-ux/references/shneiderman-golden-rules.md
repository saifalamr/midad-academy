# Shneiderman's Eight Golden Rules of Interface Design

From Ben Shneiderman, Catherine Plaisant, et al., *Designing the User Interface* (6th ed., 2016; rules originate from 1985 — predating Nielsen's published heuristics). Strongest as a lens when the artifact is a multi-step process, dialog, or task flow with a clear beginning, middle, and end — Shneiderman's framing was built around exactly that kind of structured interaction.

## 1. Strive for consistency
Consistent sequences of actions, terminology in menus/prompts/help, and consistent color, layout, and typography. Overlaps heavily with Nielsen's heuristic #4 — when both point to the same issue, treat it as one finding citing both.

## 2. Seek universal usability
Recognize the needs of diverse users and design for plasticity: add explanatory features for novices and shortcuts for experts; account for age, disability, skill-level, and international/language differences. This is the closest thing to an accessibility mandate in the classic heuristic literature, but it predates and is far less rigorous than WCAG — don't treat satisfying this rule as equivalent to accessibility conformance. Use `wcag-accessibility.md` for an actual accessibility audit.

## 3. Offer informative feedback
For every user action, the system should provide feedback, with the weight of the feedback proportional to the significance of the action. A frequent minor action (typing in a search box) needs lightweight feedback; an infrequent major action (submitting a final order) needs more substantial confirmation. Overlaps with Nielsen's heuristic #1 (visibility of system status) — same consolidation guidance applies.

## 4. Design dialogs to yield closure
Sequences of actions should be organized into groups with a beginning, middle, and end. Informative feedback at the completion of a group gives users a sense of accomplishment, a sense of relief, an indication that the way is clear to prepare for the next group, and an option to remove task-related plans from working memory.
**Audit signal:** Does completing a multi-step task end with a clear, satisfying confirmation — not just a silent redirect? This is the structural counterpart to the Peak-End Rule (`laws-of-ux.md`): closure design is *how* you engineer a good "end," and Peak-End is *why* it matters so much for how the whole experience gets remembered. When auditing a checkout, signup, or any flow with a final step, cite both together rather than as separate findings.

## 5. Prevent errors
As much as possible, design the system so users cannot make serious errors; if an error is made, the interface should detect it and offer simple, comprehensible mechanisms for handling it. Overlaps with Nielsen's heuristic #5 — same slip/mistake distinction applies.

## 6. Permit easy reversal of actions
This feature relieves anxiety, since the user knows that errors can be undone, and encourages exploration of unfamiliar options. Overlaps with Nielsen's heuristic #3 (user control and freedom) — consolidate if both surface on the same finding.

## 7. Keep users in control
Experienced users want the strong sense that they are in charge of the interface, and that it responds to their actions — design the system so users are the initiators of actions rather than the responders to them.
**Audit signal:** Look for unsolicited interruptions, auto-advancing carousels or flows, modal dialogs that fire without user-initiated cause, or any pattern where the system acts on its own timeline rather than the user's. This is also the rule most relevant to identifying *forced action* and *nagging* style dark patterns — cross-reference `persuasion-and-dark-patterns.md` if the interruption is conversion-related.

## 8. Reduce short-term memory load
The limitation of human information processing in short-term memory ("the rule that humans can remember 'seven plus or minus two chunks' of information") requires that displays be kept simple, multiple-page displays be consolidated, window-motion frequency be reduced, and adequate training time be allotted for codes, mnemonics, and sequences of actions.
**Audit signal:** Does the user need to remember information from a previous screen, or re-enter data they already provided? This is the same underlying mechanism as Miller's Law and Gerhardt-Powals' grouping principle — see the dedup rule in `SKILL.md` before logging this as more than one finding alongside those lenses.

---

## How this complements Nielsen's heuristics
Shneiderman's distinctive contributions, not directly present in Nielsen's list, are **universal usability** (rule 2) and **closure** (rule 4) — use these two specifically to extend a Nielsen-based audit rather than re-deriving the other six, which substantially overlap. The two lists are best used together for cross-checking redundancy: if only one of two evaluators' frameworks flags an issue, that's worth a second look; if both independently flag the same thing, confidence in the finding is higher.
