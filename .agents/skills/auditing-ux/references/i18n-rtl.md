# Multilingual, RTL & Internationalization (i18n/l10n)

Load this lens for any interface that is, or will be, available in more than one language, read right-to-left, or being prepared for localization — and treat it as relevant by default for any general audit of a product with an international or multi-market user base, the same way accessibility is never fully optional. None of the other lenses in this skill cover script direction, text expansion, or grammatical pluralization at all, so this is a genuine gap-fill, not an overlap, for most of its content.

## RTL & bidirectional text

Arabic, Hebrew, Persian/Farsi, Urdu, and a handful of other scripts (collectively representing several hundred million speakers) read right-to-left, and a real RTL audit goes well beyond "does the text align right" — it's a layout mirror, not just a text-direction flag.

**What mirrors:**
- The overall layout: navigation, menus, sidebars move to the opposite side.
- Back/forward navigation — in RTL, "back" points right and "forward" points left, the reverse of LTR. This is the single most important icon pair to check.
- Icons depicting a sequence or passage of time read right-to-left to match content flow.
- Scrollbars move to the left edge.
- Progress bars fill in the same direction content is read in that locale.

**What does NOT mirror, even in a fully RTL layout:**
- Media playback controls (play/pause/stop, skip forward/back on audio or video) — these follow a physical-transport metaphor, not a reading-direction one, and stay LTR-oriented regardless of script.
- Clocks and anything depicting circular/clockwise motion (a circular refresh icon, a circular progress spinner) — clocks turn clockwise in every language.
- Numerals embedded in icons.
- Slashes, in text or iconography.
- Embedded content that is itself in an LTR language or system — a URL, an email address, a code snippet, a person's name written in Latin script — stays LTR even inside an otherwise-RTL passage. This is governed by the Unicode Bidirectional Algorithm; the audit signal is whether mixed-direction text (a phone number or English brand name inside an Arabic sentence) actually renders in the right sub-direction, or whether the whole line garbles.
- Icons that are symmetrical or carry no directional meaning at all (most simple symbols) don't need mirroring in the first place — only flag icons that visibly imply a direction.

**Audit signals specific to RTL:**
- Does the design system use direction-agnostic properties (the technical term in CSS is logical properties — `start`/`end` rather than hardcoded `left`/`right`; iOS frameworks use `leading`/`trailing`)? A design built entirely on hardcoded left/right values is a strong predictor of RTL bugs even before you check the visuals.
- Tab order and keyboard navigation should flow right-to-left to match the visual layout, not silently stay left-to-right underneath a mirrored visual.
- Arabic script is cursive — most letters connect to their neighbors — so letter-spacing/tracking adjustments that work fine for Latin scripts can visibly break Arabic legibility.
- Numeral systems vary by locale even among RTL languages (Eastern Arabic numerals are used in some Arabic-speaking locales; Bengali, Marathi, and Nepali also use their own numeral forms) — check that numerals aren't silently mixed within the same view.
- Some practitioners additionally flag a "right-handedness" convention for icons like a pen or a mug, kept consistently oriented regardless of text direction — this one is more contested/lower-confidence than the rules above and is worth verifying with native users rather than treating as a hard rule.

## Text expansion and layout flexibility

This is the most common way a localized interface visibly breaks, and it has nothing to do with translation quality — it's a layout assumption baked into the design before translation ever happens.

**Typical expansion/contraction ranges** (these vary by string length and content type — short UI strings expand proportionally more than long sentences, so treat these as planning guidance, not exact predictions for any specific string):
- German: commonly 30–40%, with compound technical terms sometimes pushing past 70% on short strings.
- Finnish, Hungarian, and other heavily compounding languages: often the largest expansion, sometimes 50–80% on short strings.
- French, Spanish, Russian: typically 15–35%.
- Chinese, Japanese, Korean: often contract relative to English, but need different line-height and character spacing — a shorter string is not automatically a safer one to lay out.

**The standard planning guideline** converging across localization practice is to design UI containers (buttons, labels, tab bar items, form labels) with roughly a 30–40% expansion buffer rather than fitting them tightly to the English string. **Pseudo-localization** — replacing source strings with padded, character-modified equivalents before any real translation exists — is the standard technique for catching expansion problems early; if a product has no localization QA process at all, that's worth flagging as a process gap, not just a visual one.

**Audit signal:** any fixed-width button, tab, or label sized exactly to its English content is a predictable failure point. Look specifically at the most space-constrained patterns — mobile tab bars, short button labels, and form field labels — since these have the least room to absorb expansion.

## Grammar and pluralization pitfalls

English has only two plural forms (singular and "other"), which makes it easy to under-build the underlying string system. The Unicode CLDR (Common Locale Data Repository) defines up to six plural categories — zero, one, two, few, many, other — and different languages use different subsets: Japanese and Chinese effectively use only one ("other," with no grammatical plural distinction at all); Russian and Polish use four; Arabic uses all six, with distinct forms required for exactly one, exactly two, a few, many, and a general "other" case.

**Audit signal:** any interface that builds plural strings by simple concatenation ("X item(s)" or hardcoding "items" after a count variable) will produce grammatically broken or nonsensical output the moment it's localized into a language with more plural categories than English — this is invisible during English-only testing and only surfaces in production for the affected locale. Also check for hardcoded word order in concatenated strings (assembling a sentence from fragments in English grammar order breaks badly in languages with different adjective/noun or subject/verb ordering).

## Locale formatting

Dates, numbers, currency, names, and addresses all carry locale-specific conventions that a single hardcoded format will get wrong somewhere: date order (DD/MM/YYYY vs. MM/DD/YYYY vs. YYYY-MM-DD), decimal and thousands separators (a comma as the decimal point is standard in much of Europe), name order and the number of name fields assumed (a single "first/last name" pair doesn't fit every naming convention), and address formats (not every country uses the same field set or ordering). Sorting/collation order also varies by locale — alphabetical order itself isn't universal once accented and non-Latin characters are involved. **Audit signal:** any of these hardcoded to one convention rather than driven by the user's actual locale.

## Cross-reference with accessibility

WCAG 3.1.1 (Language of Page, Level A) requires that a page's primary language be programmatically determinable (in practice, the `lang` attribute). WCAG 3.1.2 (Language of Parts, Level AA) requires that any passage differing from the page's main language also be marked, so assistive technology pronounces it correctly — proper names, technical terms, and fully-absorbed loanwords are exempted. If an audit is touching both this lens and `wcag-accessibility.md` on the same artifact, a missing or incorrect `lang` declaration is one finding citing both, not two.

## Cultural and iconography sensitivity

Colors, gestures, icons, and imagery carry different — sometimes opposite — connotations across cultures, and this is the part of the lens most prone to overconfident, oversimplified claims. Don't assert specific color-meaning or gesture-meaning rules as universal facts; flag the *category* of risk (an icon, gesture, or image that might read differently in the target market) and recommend verification with native users or local market experts rather than asserting a confident answer the audit itself can't actually validate.

## Quick checklist
Mirroring of directional UI and icons (with the documented exceptions); fixed-width containers that won't survive 30–40% text expansion; hardcoded plural/concatenated strings; hardcoded `left`/`right` instead of logical `start`/`end` properties; missing or incorrect `lang` attributes; hardcoded date/number/currency/name/address formats; any cultural-risk imagery flagged for local verification rather than guessed at.
