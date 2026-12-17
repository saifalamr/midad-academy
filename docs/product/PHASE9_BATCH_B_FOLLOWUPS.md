# Phase 9 Batch B follow-ups

The original p10-07 through p10-11 HTML files are unchanged. Reference and local implementation captures, with measurements, are in `phase9-batch-b-visuals/`. The classroom keeps the existing LiveKit room, Fabric/Yjs board, approved material assignments, and writing assessments mounted while panels open.

## Migration and release order

- Apply `20261216100000_classroom_game_launch` to the database before deploying the Batch B API. It adds nullable `launchedAt` and `endedAt` columns and an index to `TeacherGameAssignment`; existing assignments and records are preserved. No hosted migration has been applied.
- Deploy the API before the web client. Verify authorized live launch/stop, material sharing, writing review, and ended-session rejection with existing teacher MFA and signed LiveKit webhooks. Then deploy the web client.
- Back up the database before migration. Roll back the application first; the additive columns can remain unused. Do not drop them while a Batch B API instance is active.

## Mandatory release blockers and dependencies

- A previously issued LiveKit token can briefly reconnect at the provider before the room deletion/webhook path completes. The one-minute stale-token reentry window from Batch A remains a release blocker.
- Whiteboard documents, permissions, and presence use process-local Yjs/WebSocket state. Multiple API instances need shared synchronization and tested failover before production scaling. A single local LiveKit server test is not multi-instance validation.
- Parent observation remains denied for group classrooms. It requires provider-level media isolation before enabling it; no UI-only privacy bypass was added.
- The launcher supports teacher-approved individual games in the live classroom. Authoritative synchronized group play, teacher monitoring of individual game results, and classroom-specific play-time/reward handling belong to Batch C. This batch does not invent scoring or reward values.
- Approved educational content, pronunciation audio, media credentials/TURN, and real multi-device network acceptance remain external prerequisites. No recordings were introduced.
