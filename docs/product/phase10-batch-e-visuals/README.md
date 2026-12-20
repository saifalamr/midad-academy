# Phase 10 Batch E visual comparison

The six original p11-27–p11-32 HTML files are unchanged. Each has a reference and implementation screenshot at 390×1024 and 1024×1024. `measurements.json` records geometry and mean absolute pixel differences (0–255). The browser used a controlled API fixture, the same viewport, fonts, and light theme. Stitch contains static sample names, metrics, and message records, so these differences include content and are not a pixel parity claim.

| Screen | 390px MAE | 1024px MAE |
| --- | ---: | ---: |
| Service requests | 5.14 | 2.72 |
| Communication | 9.67 | 5.32 |
| Notification templates | 5.83 | 3.03 |
| Reports | 5.87 | 2.13 |
| Audit log | 5.36 | 2.57 |
| Academy settings | 5.45 | 2.83 |

Heading Y and main width match for all twelve screenshot pairs. No page errors or page-level horizontal overflow appeared at 320, 390, 1024, or 1440px. Long tables scroll inside their cards. The largest remaining difference is p11-28's static campaign example versus an actual draft/published campaign. p11-29 does not show the Stitch delivery-rate examples because provider delivery statistics are not stored. p11-30 shows verified counts rather than inferred retention or teacher utilization. p11-31 shows actor name instead of an invented IP address. p11-32 keeps maintenance mode read-only until a safe application-wide enforcement and recovery procedure is approved.

These are local, simulated browser captures. They do not prove hosted message delivery or live acceptance. The API suite exercises authorization and idempotent local in-app publication; no external bulk notification was sent.
