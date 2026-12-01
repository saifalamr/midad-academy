# Phase 2 authentication and splash record

Branch: `feat/phase2-authentication`, based on the latest remote `feat/phase1-homepage` commit `fd5bc46`.

## References and implementation

The six supplied HTML references are preserved byte for byte in `design/stitch/screens/authentication/`. `design/stitch/SCREEN_MAP.md` points to their actual paths. The transparent official logo is reused from `/stitch/midad-logo.png`; the original extracted hero is also copied to `design/stitch/assets/hero_mascot_art.png` so the HTML references render with their intended illustration.

The login, parent registration, recovery request, password reset, and auth session loading screens now use a shared Stitch styled interface. Authentication requests still use the existing `/api/auth/*` routes, HttpOnly cookie session flow, token marker, rate limit and error responses, and role redirects. The splash appears only while the existing auth provider resolves a session; it adds no timer.

The interface supports Arabic RTL and English LTR, with a persistent auth language choice and the existing theme toggle. Button labels use flex centering. The approved homepage files were not edited.

## Design differences tied to existing behavior

- Stitch shows a four digit child PIN. The verified auth API has no PIN endpoint. The student tab instead accepts the existing student username and password; PIN login requires a separate approved backend design.
- Stitch places child profile inputs in initial parent registration. The existing `/api/auth/register` accepts parent details only; child details are entered during the existing enrollment journey. The registration screen explains this step instead of collecting unused values.
- The existing registration phone, WhatsApp consent, and required terms consent remain. They make the functional mobile form taller than the Stitch mockup.
- The recovery mockup switches directly to a “verified” reset form after submitting an email. The real reset form is available only through the emailed token link. It requires a matching confirmation password.
- The splash shows live progress without a fabricated percentage or mock version number.

## Evidence

`artifacts/phase2/` contains paired Stitch reference and implementation screenshots for login, registration, and recovery at 390px and 1440px; the splash at 390px; and the second recovery state against password reset at both widths. Reference captures use the original HTML with local Tailwind, font, and image resources. All referenced images decoded and loaded.

- `npm run build --workspace @arabic-platform/web`: passed (Next 16.4.6, TypeScript, static generation).
- `npm run type-check --workspace @arabic-platform/web`: passed.
- Targeted ESLint: zero errors, three `img` optimization warnings.
- Browser checks on login, registration, recovery, and reset at 320, 390, 768, 1024, and 1440px: no horizontal overflow or broken images.
- Mocked API flow checks: login 401; admin, teacher, parent, and student redirects; parent registration required consent, 409 and success; recovery request; reset mismatch, token handling, and success; logout confirmation and endpoint; student tab; English LTR; dark theme.
- Fresh 390px and 1440px homepage captures were pixel identical to the approved Phase 1 implementation captures.

The browser tests exercise UI behavior with controlled API responses. A real backend, mail delivery, credentials, and staging data are needed for end to end auth and email verification. No database, infrastructure, deployment, or unrelated page was changed.
