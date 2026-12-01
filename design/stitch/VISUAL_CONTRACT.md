# MIDAD Academy — Visual Implementation Contract (`VISUAL_CONTRACT.md`)

**Status:** Authoritative & Mandatory  
**Target Stack:** Next.js, React, TypeScript, Tailwind CSS  

---

## Mandatory Implementation Principles

1. **Authoritative Visual Reference:** All Stitch screens, HTML/CSS references, and `DESIGN.md` tokens are the authoritative visual specification for MIDAD Academy—not loose inspiration.
2. **No Unapproved Redesigns:** Developers must not reinterpret, restyle, or redesign approved layouts, navigation shells, role-specific aesthetics, or visual hierarchies.
3. **Pixel-Fidelic Preservation:** Preserve exact layout proportions, typography scale (`IBM Plex Sans Arabic` / `Outfit`), color tokens, spacing (`4px`/`8px` system), border radii, shadows, 3D illustrations, and component states.
4. **Real Data Without Structural Drift:** Replace placeholder Arabic/English copy and sample records with live API/application data while keeping card density, table columns, truncation rules, and `tabular-nums` alignment intact.
5. **Preserve Existing Application Functionality:** Integrate the approved UI over existing Next.js/React business logic, routing, authentication, and classroom/payment APIs without breaking existing functionality.
6. **Use Supplied Assets & Reference Code:** Use the exported assets in `MIDAD-DESIGN/assets/`, tokens in `tailwind.config.js`, and component patterns in `MIDAD-DESIGN/components/` rather than substituting generic stock icons or unapproved illustrations.
7. **Visual Screenshot Verification:** Before accepting any implemented page or component, capture desktop (`1440px`) and mobile (`390px`) screenshots and compare them side-by-side against the reference screenshots in `MIDAD-DESIGN/screenshots/`.
8. **Zero-Tolerance Defect Resolution:** Correct any visual discrepancies (alignment, RTL mirroring, contrast, spacing, font weight, overflow, or dark-mode token drift) before merging.
9. **Document Necessary Deviations:** If a technical or browser constraint forces a minor layout or asset adjustment, document the exact deviation, reason, and affected screen ID in the PR and handoff log.
10. **Approval Gate for Intentional Changes:** Any intentional visual change requires explicit product/design approval before implementation.
