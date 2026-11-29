# Nielsen's 10 Usability Heuristics

Developed by Jakob Nielsen and Rolf Molich (1990), refined by Nielsen in 1994 through factor analysis of 249 usability problems. These are broad rules of thumb, not specific guidelines — they tell you *where to look*, not exactly *what to find*. Treat each one below as a question to ask of the artifact, not a box to tick.

For each heuristic: the principle, what to actually look for in a real artifact (the audit signal), and the most common way auditors misapply it.

## 1. Visibility of system status
**Principle:** The system should always keep users informed about what's going on, through appropriate feedback within a reasonable time.
**Audit signal:** Does every action (submit, save, delete, upload, search) produce visible confirmation? Are loading states, progress, and current location all apparent? Look especially at long-running operations and background processes.
**Common misapplication:** Treating any spinner as sufficient. A spinner with no indication of expected duration or what's happening is barely better than silence for anything taking more than a couple of seconds.

## 2. Match between system and the real world
**Principle:** Use words, phrases, and concepts familiar to the user; follow real-world conventions; present information in a natural and logical order.
**Audit signal:** Is the language the user's language, or the engineering team's internal jargon? Does the visual/spatial layout map to how the user already thinks about the task (e.g., a calendar that reads left-to-right by day matching the user's own week)?
**Common misapplication:** Assuming "real world" means literal skeuomorphism (wood textures, fake leather). It means matching the user's mental model and vocabulary, not a visual style era.

## 3. User control and freedom
**Principle:** Users need a clearly marked emergency exit to leave an unwanted state without going through an extended process; support undo and redo.
**Audit signal:** Can the user back out of a multi-step flow without losing everything entered? Is there a clear cancel path on destructive actions? Does the back button behave the way the user expects?
**Common misapplication:** Adding a generic "Cancel" button without it actually being reversible — confirming control means the action genuinely undoes, not just that a button exists.

## 4. Consistency and standards
**Principle:** Users shouldn't have to wonder whether different words, situations, or actions mean the same thing. Follow platform and industry conventions.
**Audit signal:** Internal consistency (does this product use the same icon for the same action everywhere?) and external consistency (does it match the conventions of comparable products the user already knows — see Jakob's Law in `laws-of-ux.md`).
**Common misapplication:** Treating internal brand consistency as sufficient while ignoring external convention — a beautifully self-consistent product that breaks every platform norm still creates friction.

## 5. Error prevention
**Principle:** Good error messages are important, but the best designs prevent problems before they happen. Eliminate error-prone conditions, or check for them and offer a confirmation before committing.
**Audit signal:** Distinguish *slips* (the user knew what they wanted but the interface let them do the wrong thing accidentally — e.g., a delete button right next to a save button) from *mistakes* (the user's mental model of the task itself was wrong). Slips are fixed by interface design (spacing, confirmation, constraints); mistakes are fixed by clearer communication of what the system expects.
**Common misapplication:** Adding a confirmation dialog to everything regardless of destructiveness or frequency — over-confirming low-stakes, frequent actions trains users to click through confirmations blindly, which defeats the purpose for the one action that actually needed it.

## 6. Recognition rather than recall
**Principle:** Minimize the user's memory load by making elements, actions, and options visible or easily retrievable.
**Audit signal:** Does the user have to remember information from one screen to use it on the next (a code, a previous selection, a calculated total)? Can options be browsed/recognized rather than requiring the user to recall exact terminology?
**Common misapplication:** Confusing this with "show everything at once" — recognition support means relevant options are visible *when needed*, not that the interface should be maximally dense. See aesthetic and minimalist design (#8) for the counterbalance.

## 7. Flexibility and efficiency of use
**Principle:** Accelerators — unseen by novice users — can speed up interaction for experts, such that the design caters to both inexperienced and experienced users.
**Audit signal:** Are there shortcuts, bulk actions, saved preferences, or customization for repeat/power users, without those features cluttering the experience for first-time users?
**Common misapplication:** Building flexibility that only experts will ever discover because it's not surfaced anywhere — an undiscoverable shortcut doesn't actually deliver efficiency.

## 8. Aesthetic and minimalist design
**Principle:** Interfaces should not contain irrelevant or rarely needed information. Every extra unit of information competes with the relevant units and diminishes their relative visibility.
**Audit signal:** For each visible element, ask whether it's earning its place for *this* task. This is not a mandate for flat or sparse visual style — a dense, information-rich dashboard can satisfy this heuristic if everything on it is relevant to the user's actual decision-making.
**Common misapplication:** Equating "minimalist" with "low information density." A trading terminal with twenty data points can be minimalist in the Nielsen sense if every one of those twenty points is something the user actually needs; a sparse marketing page with one irrelevant decorative element violates it.

## 9. Help users recognize, diagnose, and recover from errors
**Principle:** Error messages should be expressed in plain language (no error codes), precisely indicate the problem, and constructively suggest a solution.
**Audit signal:** When something goes wrong, does the message say what happened, why, and what to do next — in the user's language? Or does it surface a system-level error code, a generic "Something went wrong," or blame the user?
**Common misapplication:** Writing a technically accurate but unhelpful message ("Error 422: Unprocessable Entity") and considering the heuristic satisfied because *a* message appeared.

## 10. Help and documentation
**Principle:** Ideally the system needs no explanation, but when help is necessary it should be easy to search, focused on the user's task, and concrete.
**Audit signal:** If the product needs documentation to be usable, is that documentation reachable from the point of confusion (contextual help) rather than requiring the user to leave the task and search a separate help center?
**Common misapplication:** Treating a comprehensive help center as a substitute for fixing an underlying usability problem — good documentation is a complement to good design, not a workaround for bad design.

---

## Cross-references for dedup
- Heuristic #6 (recognition vs. recall) overlaps with Miller's Law and Gerhardt-Powals' grouping principle — see the dedup rule in `SKILL.md`.
- Heuristic #4 (consistency, external half) is the practical application of Jakob's Law — cite both as the same finding when both apply, not two findings.
