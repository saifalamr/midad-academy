# Information Architecture Heuristics (Abby Covert)

Abby Covert's 10 IA heuristics (developed with The Understanding Group, synthesizing Nielsen/Molich, Rosenfeld's IA heuristics, Morville's UX Honeycomb, ISO 9241, and Resmini/Rosati's Pervasive IA heuristics). This is the lens for navigation, search, labeling, and findability — the dimension the other heuristic lists in this skill don't cover in depth. Use it whenever the audit involves a nav redesign, site/app structure, search functionality, or content organization, rather than a single screen's interaction design.

Each heuristic below is a question to ask of the structure as a whole, not a single element.

## Findable
Able to be located. **Ask:** Can the user find this content/feature through every channel and device they're likely to use? Is search returning results in a format that helps the user judge relevance before clicking in?

## Accessible
Easily approached and/or entered. **Ask:** Is the path to this content/feature actually reachable for the user's permission level, device, and ability — distinct from visual/screen-reader accessibility (see `wcag-accessibility.md` for that), this is about structural reachability.

## Clear
Easily perceptible. **Ask:** Is it obvious what a given section/category contains before the user commits to navigating into it?

## Communicative
Talkative, informing, timely. **Ask:** Does the structure tell the user where they are, what their status/permissions are, and what's changed — a sense of place and orientation (wayfinding) as they move through it?

## Useful
Capable of producing the desired or intended result. **Ask:** Does the organization actually help the user accomplish their goal, or does it just reflect how the organization/team internally categorizes things (an extremely common failure mode — internal org-chart-driven navigation rather than user-task-driven navigation)?

## Credible
Worthy of confidence, reliable. **Ask:** Does the structure itself (not just individual content) inspire trust — consistent labeling, no dead ends, no contradictory categorization?

## Controllable
Able to adjust to a requirement. **Ask:** Can the user filter, sort, or otherwise adjust how content is presented to match their specific need? Are errors anticipated with a clear, marked path back (this is the IA-level expression of Nielsen's user-control-and-freedom heuristic — consolidate if both apply to the same navigation problem)?

## Valuable
Of great use, service, and importance. **Ask:** Is the most valuable content/functionality structurally prominent, or is it buried at the same navigational depth as rarely-used content?

## Learnable
To fix in the mind, in the memory. **Ask:** Once a user learns the structure once, does it stay consistent enough that they can rely on that learning on a return visit, or does the structure shift unpredictably?

## Delightful
Greatly pleasing. **Ask:** Beyond pure function, does navigating the structure itself feel pleasant rather than merely tolerable? This is the heuristic to invoke last, after the other nine are satisfied — delight built on top of a confusing structure doesn't compensate for the confusion.

---

## When to reach for this lens vs. the others
If the audit subject is a single screen's controls and feedback, Nielsen/Shneiderman/Gestalt will cover it. If the complaint is closer to "I can't find X" or "I didn't know this existed" or "the menu structure doesn't match how I think about this," that's an IA problem, and this lens — not a heuristic about button placement — is the one that will produce an actionable finding.
