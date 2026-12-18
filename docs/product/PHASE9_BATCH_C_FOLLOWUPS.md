# Phase 9 Batch C handoff

The p10-12, p10-12b, p10-13, p10-13b and p10-14 references remain unchanged. The classroom now stores published game version, shared question position, pause/reveal state and one persisted attempt per student per run. Teacher actions and student submissions serialize on the course row. Game answers are validated on the server; group correctness and points stay concealed until reveal. Completion uses the existing game reward rule and unique award source key.

## Migration and deployment order

1. Back up the database, then apply `20261217100000_classroom_game_state` after the pending Phase 9 Batch B migration `20261216100000_classroom_game_launch`. Earlier pending phase migrations must also be applied in their existing order.
2. Deploy the API, then the web client. Verify teacher MFA, a published admin-approved game, live student joins, group reveal/advance, individual completion, one-time rewards, and classroom end on hosted TEST before promotion.
3. For rollback, end active Batch C game runs and prevent new launches before reverting the API and web. The previous game-play API does not recognize classroom-linked attempts. The new nullable columns and unique index can remain unused; do not drop them while Batch C API instances are active. No hosted migration or deployment was performed here.

The migration preserves existing assignments and attempts. It expands the existing assignment mode check and adds no tables or direct database grants. Existing `CLASSROOM` assignments remain readable; a new launch is required to create a version-pinned run after deployment.

## Release blockers and dependencies

- Stale LiveKit tokens may reconnect briefly at the provider before room deletion completes. This remains a mandatory release blocker.
- Whiteboard/Yjs permissions and synchronization remain process-local. Multi-instance persistence, failover and load testing are mandatory release blockers. Game question state is database-backed and polled, but that does not resolve whiteboard scaling.
- Group parent observation stays denied until provider-level isolation can protect other children's media and identities. No recording path was added.
- Hosted TEST acceptance needs approved game definitions, verified Arabic audio where applicable, an assigned teacher with MFA, active enrolled students, and local or approved media credentials. Browser automation uses synthetic devices; genuine multiple devices and network reconnection still require human testing.
- Static Stitch examples show sample children, scores, and XP. The implementation displays actual records and configured rewards; no sample awards were inserted to match those examples.
