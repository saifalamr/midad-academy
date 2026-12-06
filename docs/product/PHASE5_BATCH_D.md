# Phase 5 Batch D handoff

## Delivered

- Completed game result page reads the owned, completed attempt and persisted earned XP, coins, course points, score, and accuracy. Refresh and replay do not reissue the unique `game_complete` reward.
- Daily and weekly challenges use an admin configured IANA academy timezone, target, metric, world, active period, and reward rule. The home card and challenge page count progress inside the same reset window. A transactional unique source key prevents repeated claims in that window.
- Academy rankings use weekly earned XP. Course rankings use verified course points. Only students with recorded parental consent appear in shared rankings; the student sees their own private score. Course boards require active enrollment. Shared entries expose first names only.
- Locked worlds show actual approved level and active course requirements. Pause, resume, and exit keep the attempt on the server. Game City administration can configure timezone and publish challenges with explicit targets and reward values.
- The six playable templates and earlier phases remain in place. Original Stitch HTML remains unchanged.

## Migration and deployment requirements — not applied here

1. Back up the hosted database and verify the restore procedure. Do not delete or reset hosted test accounts, courses, game attempts, or rewards.
2. Apply `20261206100000_game_attempt_result_pause` after existing Phase 5 migrations. It adds nullable `pausedAt` and three non-null integer earned-reward columns with zero defaults to `EducationalGameAttempt`. Its SQL backfills previously earned `game_complete` events onto the first completed attempt per student/game. No table or column is removed. The existing API can continue to use the new schema during a staggered rollout.
3. Deploy the API built from this commit, then the web application. Keep the migration in place if application rollback is needed; revert application versions without dropping columns or reward records.
4. In administration, configure a valid academy timezone, approved reward rules, authored challenge targets/periods, and published world level/course entitlements. Parents must explicitly grant ranking consent. Verify with test accounts before opening access.

No hosted migration, deployment, payment, merge, or data reset occurred. The remaining content dependencies are admin authored challenges, approved reward amounts/targets, course assignments, and verified Arabic pronunciation recordings for audio games. Reference sample achievements and XP unlock thresholds are not approved product rules.
