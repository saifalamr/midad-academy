# Phase C | Educational game homework

Teachers choose a published game from the existing scheduled lesson library and assign it to a roster member or the eligible class. The homework center shows game cards with status and a start, continue or result action. Teacher homework management, individual lesson reports and linked parent progress and homework views show the verified score, maximum and completion date.

## Identity and access

- Reuse the existing TeacherGameAssignment relation. The historical column name classroomAssignmentId points to this table for both modes. The unique assignment/student pair and a transaction lock make a repeated launch return the same attempt. Free play has no assignment. Live play requires a classroom mode.
- POST /api/game-city/games/:id/attempts accepts an optional assignmentId. The server checks the specific game, target, session course, active enrollment, level, world and publication. As specified in PHASE7_FINAL_FOLLOWUPS.md, homework does not consume independent play minutes. The parental timer still applies to independent practice. The original version, randomized presentation and answers remain attached to the attempt across pauses.
- GET /api/game-city/homework scopes rows to the current student, linked child or teacher's session roster. Completed results are retained for active roster members even if content is subsequently unpublished. The feed contains no solutions.
- The six existing template validators, answer records and completion transaction determine results. A game score stays separate from a teacher grade and live lesson performance. The existing per-student and game reward key applies across modes. No new leaderboard permission or reward is granted.

## Open decisions

There is no approved conversion from a game score to a homework grade, passing threshold, due date, or policy for replacing an assessed attempt with a retake. The existing unique relation records one result per assignment and student. Additional independent practice cannot overwrite it. Course assignments follow the current active session roster. No standalone course scheduling, roster snapshot, or automatic grading policy was introduced.

## Verification

Use the isolated preview and tests/browser/game-homework.spec.ts for a course assignment, mobile pause and resume, completion and role reports. The Phase C case in tests/api.test.ts covers individual targeting, authorization, answer and completion forgery, replay, family unlinking and publication changes. The fixture is test-only. No schema migration is required.

Local results on the feature branch

- All 96 API cases passed, including the independent timer boundary. Prisma validation and generation, both production builds, TypeScript and ESLint passed.
- 90 distinct browser cases passed across the suite and reruns. The first run included the game homework case twice due to filename matching. The academy loading timeout passed unchanged in isolation. A separate correction restored Arabic numerals in the public course inquiry month. Parent and home localization checks passed after rebuilding.
- The browser game journey exercised letter recognition. API coverage includes all six templates. The LiveKit classroom test used a local server.
