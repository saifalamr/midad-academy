# Phase 9 Batch A follow-ups

The six classroom references are mapped in `design/stitch/SCREEN_MAP.md`. The original HTML remains unchanged. Local reference captures are under `phase9-batch-a-visuals/`. Classroom implementation uses the existing LiveKit, whiteboard, attendance visit, material, permission, and session services; no database migration was needed for this batch.

## Security and product dependencies

- Parent observation is allowed only for an individual lesson with the linked child present and no other student participant. Group observation is denied by the API and classroom state/whiteboard authorization because LiveKit's room subscription grant exposes every track. A provider-isolated media bridge or separate room is required before group observation can be enabled safely. This is an intentional functional limit.
- The API rejects entry to ended sessions and deletes their LiveKit room. Previously issued provider tokens live for one minute; a delayed webhook or direct provider reconnect during that window remains a residual reentry race. Provider-side revocation or a dedicated room lifecycle gate is needed for a strict zero-window guarantee.
- The teacher-controlled admission mode and final attendance thresholds need admin configuration. The current waiting room automatically enters authorized students when a teacher starts a real session. Classroom visits record actual join/leave intervals; no threshold is invented.
- The Stitch sample lesson letter cards, fictional participants, network speeds, and reward buttons are not populated with fake data. Teacher-launched live games and synchronized scoring belong to subsequent classroom batches and require approved content and reward rules.
- The whiteboard and classroom state still depend on the existing API WebSocket/Yjs process. Multi-instance synchronization, persistence under node failure, and latency under large classes require infrastructure design and genuine hosted load testing. LiveKit ICE/TURN configuration and media behavior need multi-device, multi-network acceptance testing. No recordings were added.

## Deployment notes

No migration is added. Deploy the API authorization and readiness changes before the web UI. Keep LiveKit server URL, API credentials, webhook signature, and the existing staff MFA encryption key configured. Verify the teacher MFA gate, LiveKit webhook delivery, student entry/exit, and individual-only parent observation on TEST before enabling access. This batch was not deployed.
