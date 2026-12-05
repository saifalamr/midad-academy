# Phase 5 Batch B — Playable Game City templates

Implemented p6-05 letter recognition, p6-06 listening and sound, and p6-07 word matching from their original Stitch HTML/CSS. The original references are unchanged. Student play routes use the Batch A world, level, active enrollment, and course assignment checks. An admin page creates multiple games and versions from each template, uploads question and choice images, uploads pronunciation recordings, reviews them in an audio player, verifies them, and attaches them to listening questions, choices, or matching words before publishing content. Listening questions require verified prompt audio; no synthetic or substitute recording is provided. Teachers may continue assigning published games to their own courses through the Batch A API.

## Gameplay and security

Each attempt stores its content version and an opaque shuffled presentation. Student responses use one-time choice or matching tokens; answer IDs and pair IDs stay server-side. The API stores each answer once, computes scores from the versioned definition, and requires every answer before completion. Student ownership, world level, active course enrollment, and assignment are rechecked on attempt access. A unique reward source key permits one configurable completion award per student and game; practice retries remain playable without repeat rewards. No reward amounts or educational thresholds are seeded. Native controls support pointer, touch, and keyboard. Pause, resume, audio replay, immediate feedback, progress, and completion are connected to persisted state.

## Visual comparison

[Reference and implementation captures](phase5-batch-b-visuals) cover all three screens at 390px and 1024px. Captures use the same local fonts, assets, viewport, Arabic RTL, scores, and selection states. The page dimensions match for all six pairs. Reference screenshots contain historical/sample feedback and, for letter recognition, a previously incorrect cat answer; the fixture normalizes that card to neutral and displays the real submitted answer state. Matching cards and selected borders were captured after their transition completed. No layout difference remains at these viewports. English LTR and dark theme use the existing student settings; the original references are Arabic/light only.

## Migration and deployment requirements

The additive `20261205160000_game_play_attempt_presentation` migration adds `EducationalGameAttempt.presentation JSONB NOT NULL DEFAULT '{}'::jsonb`. Existing attempts remain readable by older API code, while the new play API expects presentations for new attempts. No hosted migration or deployment was performed. For a future release, back up the hosted database, apply the Phase 5 Batch A migration if absent, then this migration, deploy the API with the regenerated Prisma client, and deploy the web app. Roll back application versions if required; retain the additive column and stored attempts. Configure Cloudinary for admin image/audio upload, obtain real reviewed Arabic pronunciation files, and publish worlds, content versions, and assignments before students can play. No hosted TEST records were altered.

## Verification

Targeted API integration covers enrollment and level denial, non-disclosure of answer keys, tampered response rejection, server scoring, verified audio, matching, persisted answers, completion, and one-time rewards. API and web TypeScript checks, Prisma validation, and the web production build pass. Browser smoke checks completed all three templates from selection through server-backed answer and completion requests. A complete live audio quality review requires approved admin recordings and storage credentials.
