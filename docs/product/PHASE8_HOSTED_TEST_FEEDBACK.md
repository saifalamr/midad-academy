# Phase 8 hosted TEST feedback — local correction

Baseline: `feat/phase8-teacher-experience` at `2769770`. No hosted deployment or database change was performed.

## Findings and corrections

- The shared teacher shell linked **More** to `/teacher/legacy`. It now links to `/teacher/more`, a Phase 8 menu using the Stitch teacher shell and visual tokens. Its entries lead to the redesigned teaching, content, assessment, communication, notification, and security pages. The existing legacy route remains available by direct URL for functionality that still depends on it; the redesigned teacher components no longer link to it or to the legacy reports page.
- The dashboard's English KPI unit could exceed a narrow card. Counts now use correct singular and plural units and shrinkable, wrapping card typography. English mobile text is allowed to wrap; Arabic layouts retain the reference typography.
- The selected teacher language stays in `midad-auth-language` and updates the shared shell, More menu, settings, and authentication screens. Loading and empty states, account security status, notice times, and the MFA flow now follow the selected locale. User names and authored educational content retain their stored language.
- First MFA confirmation was reproduced with mocked successful API responses: after the auth refresh, the login form reappeared and recovery codes disappeared. The auth layout had replaced the form with a splash during every refresh, resetting its local state. The splash now appears only during the initial auth resolution, so the one-time codes remain visible until the teacher continues.
- MFA setup now shows a locally generated QR for the server-provided `otpauthUrl`, a grouped manual key and copy button, ordered instructions, and the one-time recovery codes. The server's TOTP, rate limits, session gate, and replay checks were unchanged.

## Verification

The existing Phase 8 fixture scripts rendered all **22** teacher screens. Their **66 responsive states** (320px Arabic, 768px English with dark theme, and 1440px Arabic) had no document-width overflow or direction mismatch. The focused browser regression also checks a 320px English dashboard with five and one assignments, the More route, language persistence through settings and login, QR and copy behavior, and first-time MFA continuation. The original p9 HTML references were unchanged.

Five focused browser checks passed: the updated Phase 2 entry check, two hosted-feedback regressions, and two Batch A teacher flows. The web TypeScript check passed. A separate visual check of More at 390px Arabic, 320px English, and 1024px Arabic and of the English KPI cards at 320px found no horizontal overflow.

The 390px Stitch comparison values in `PHASE8_FINAL_FOLLOWUPS.md` remain the historical Phase 8 fidelity measurements. This correction addresses the hosted navigation, language, mobile fit, and enrollment flow. It introduces no migration or deployment step.
