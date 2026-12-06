# Phase 5 final visual review

Each linked WebP places the original Stitch reference on the left and the React implementation on the right. Captures use 390×900 and 1024×900 CSS pixel viewports at device scale 1, Arabic RTL, the same local IBM Plex Sans Arabic and Material Symbols fonts, and controlled catalog/attempt/challenge data. Reference HTML files were not changed. Numbers below are full-page mean absolute RGB pixel differences on a 0–255 scale; parentheses show reference/implementation full-page heights. Temporary mock API responses were used only for screenshots.

| Screen | 390px | 1024px |
| --- | ---: | ---: |
| p6-01 Game City Home | [0.42 (2733/2733)](p6-01-game-city-home-390-comparison.webp) | [11.14 (1243/1243)](p6-01-game-city-home-1024-comparison.webp) |
| p6-02 Educational World Map | [0.66 (2809/2809)](p6-02-educational-world-map-390-comparison.webp) | [1.58 (1103/1103)](p6-02-educational-world-map-1024-comparison.webp) |
| p6-03 Game Library | [0.34 (2889/2889)](p6-03-game-library-390-comparison.webp) | [1.11 (1065/1065)](p6-03-game-library-1024-comparison.webp) |
| p6-04 Game Introduction | [1.72 (1024/1024)](p6-04-game-introduction-390-comparison.webp) | [0.66 (1024/1024)](p6-04-game-introduction-1024-comparison.webp) |
| p6-05 Letter Recognition | [1.17 (1285/1285)](p6-05-letter-recognition-game-390-comparison.webp) | [0.35 (1024/1024)](p6-05-letter-recognition-game-1024-comparison.webp) |
| p6-06 Listening and Sound | [0.15 (1339/1339)](p6-06-listening-sound-game-390-comparison.webp) | [0.08 (1024/1024)](p6-06-listening-sound-game-1024-comparison.webp) |
| p6-07 Word Matching | [0.84 (1024/1024)](p6-07-word-matching-game-390-comparison.webp) | [0.34 (1024/1024)](p6-07-word-matching-game-1024-comparison.webp) |
| p6-08 Sentence Building | [0.00 (1024/1024)](p6-08-sentence-building-game-390-comparison.webp) | [0.00 (1024/1024)](p6-08-sentence-building-game-1024-comparison.webp) |
| p6-09 Vowel and Madd | [0.02 (1024/1024)](p6-09-vowel-madd-game-390-comparison.webp) | [0.01 (1024/1024)](p6-09-vowel-madd-game-1024-comparison.webp) |
| p6-10 Memory Matching | [0.00 (1024/1024)](p6-10-memory-matching-game-390-comparison.webp) | [0.00 (1024/1024)](p6-10-memory-matching-game-1024-comparison.webp) |
| p6-11 Game Completion | [5.09 (1024/1024)](p6-11-game-completion-390-comparison.webp) | [0.47 (1024/1024)](p6-11-game-completion-1024-comparison.webp) |
| p6-12 Daily and Weekly Challenges | [0.65 (1309/1309)](p6-12-daily-weekly-challenges-390-comparison.webp) | [1.23 (1024/1024)](p6-12-daily-weekly-challenges-1024-comparison.webp) |
| p6-13 Leaderboards | [4.62 (1179/1181)](p6-13-leaderboards-390-comparison.webp) | [2.16 (1024/1024)](p6-13-leaderboards-1024-comparison.webp) |
| p6-14 Locked World | [6.57 (1024/1024)](p6-14-locked-world-unlock-390-comparison.webp) | [3.68 (1024/1024)](p6-14-locked-world-unlock-1024-comparison.webp) |
| p6-15 Pause and Exit | [0.04 (1024/1024)](p6-15-game-pause-exit-390-comparison.webp) | [0.02 (1024/1024)](p6-15-game-pause-exit-1024-comparison.webp) |

Remaining differences: p6-01 desktop displays actual world/game counts and locks instead of sample counts and unlocked CTAs. p6-04 keeps pronunciation disabled without verified audio. p6-11 omits the sample-only achievement, and p6-13 uses privacy-safe first names and actual course points rather than sample identities and XP. p6-14 shows approved level and enrollment requirements instead of the unapproved sample XP threshold. The leaderboard is 2px taller on mobile. The Stitch p6-01 reference itself overflows horizontally by 13px at 1024px; the implementation keeps the navigation within the viewport. These are content, authorization, or responsive differences, not layout simplifications.

## Verification and release prerequisites

Four targeted Phase 5 API tests passed, covering access, six playable templates, server validation, opaque answers, one-time rewards, pause/results, challenges, and ranking privacy. Web TypeScript check passed. The challenge page has no horizontal overflow at 320, 390, 768, 1024, or 1440px in Arabic/light and English/dark. No production build or hosted test was run for this visual-only pass.

The Phase 5 migrations, in order, are `20261205120000_game_city_foundation`, `20261205160000_game_play_attempt_presentation`, and `20261206100000_game_attempt_result_pause`. Their presence on hosted TEST has not been checked; first compare hosted `_prisma_migrations` with the repository history, including Phase 3/4 prerequisites. Back up and verify restore, apply only unapplied migrations in order, deploy API with its generated Prisma client, then web. Validate with isolated TEST accounts. On application rollback, revert API/web versions and retain additive tables/columns and saved attempts. No hosted migration, deployment, payment, or data reset was performed here.

To play all six templates on TEST, prepare one linked parent/student with an approved level and an active course enrollment; a published world granting that level and course; six published, versioned admin-authored games (one of each template) assigned to that course by authorized staff; valid question/choice/image content; and verified admin-uploaded Arabic pronunciation audio for listening and vowel/Madd prompts. Configured reward amounts are needed only to award rewards, not to start a game. Challenge targets, academy timezone, and parental ranking consent are additionally required for the corresponding challenge and shared leaderboard features. No educational thresholds or reward amounts are seeded by this pass.
