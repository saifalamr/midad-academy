# Gestalt Principles of Visual Perception

Rooted in early-20th-century Gestalt psychology, widely applied to UI/visual design. This is the lens for layout, grouping, and visual hierarchy — use it when the *content* and *information architecture* of an interface might be fine, but the *visual presentation* is creating confusion about what belongs together or what matters most.

## Proximity
Elements placed close together are perceived as related; elements spaced apart are perceived as unrelated — one of the strongest and most immediately actionable grouping cues available.
**Audit signal:** Is a field's label closer to the wrong field? Are unrelated controls crowded together while related ones are spread apart?

## Similarity
Elements that share visual properties (size, shape, color) are perceived as belonging to the same category or having the same function.
**Audit signal:** Are two elements that do *different* things styled identically (inviting the user to assume they behave the same way)? Conversely, are two elements that do the *same* thing styled inconsistently?

## Closure
The eye/mind completes incomplete shapes, perceiving a whole even when part of the outline is missing.
**Audit signal:** Mostly relevant to icon and illustration design — check whether simplified or partial iconography is still being correctly interpreted by users, especially unfamiliar custom icons rather than well-established platform ones.

## Continuity
The eye follows lines, curves, and alignment; elements arranged along a continuous path are perceived as a connected sequence.
**Audit signal:** Does the layout create an unintended reading order through accidental alignment, or fail to create an intended one (e.g., a multi-step process that doesn't visually read as a sequence)?

## Figure-Ground
The perceptual separation of a foreground element from its background.
**Audit signal:** Is there sufficient contrast and visual separation for the user to immediately distinguish actionable foreground elements from decorative or background ones? This overlaps with accessibility contrast requirements — see `wcag-accessibility.md` for the specific conformance thresholds when contrast is the concern, rather than treating this purely as an aesthetic Gestalt issue.

## Common Region
Elements sharing an enclosed area (a card, a bordered box, a background color block) are perceived as a group, even overriding proximity.
**Audit signal:** Are related controls/content lacking a shared visual container, relying only on whitespace (which is weaker than an explicit boundary) to signal grouping?

## Common Fate
Elements that move together, or change together, are perceived as belonging together.
**Audit signal:** Relevant mainly to animated or interactive transitions — do elements that are logically connected animate as a unit, or does inconsistent motion timing make connected elements seem unrelated?

## Symmetry / Prägnanz
People interpret ambiguous or complex visuals in the simplest form possible.
**Audit signal:** Is a layout unnecessarily visually complex in a way that invites an oversimplified (and incorrect) interpretation of what's actually there?

## Uniform Connectedness
Elements that are visually connected (by a line, a shared border, a connecting shape) are perceived as more related than elements merely placed near each other — often the strongest grouping cue of all, capable of overriding similarity and proximity.
**Audit signal:** When proximity and similarity alone aren't producing clear enough grouping, is there an opportunity to add an explicit visual connector (a line, a shared border) rather than relying purely on spacing?

---

## Practical use
These principles compound rather than operate in isolation — a layout problem is often several of these failing at once (e.g., poor proximity *and* poor common-region grouping on the same form). When auditing layout/hierarchy, name the specific principle(s) violated rather than describing the problem only as "this feels cluttered" or "the hierarchy is unclear" — specificity here is what turns a vague aesthetic complaint into an actionable finding.
