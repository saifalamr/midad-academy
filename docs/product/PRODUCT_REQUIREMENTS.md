# MIDAD Academy — Product Requirements v1.0

## Authority and scope
This document records approved product decisions from the planning discussions. Stitch is the authoritative visual reference, not a substitute for functional requirements. Preserve all existing working capabilities and data. Extend the existing application; do not rebuild it as a static prototype. Unresolved decisions below require approval. Existing implementation status must be verified against the repository before changes.

## Product vision
A child-friendly Arabic learning academy combining live teaching, structured learning, educational games, rewards and parent oversight. Prioritize simplicity, clarity, accessibility, mobile usability and an age-appropriate experience for children. Support Arabic RTL and English LTR. Maintain distinct student, parent, teacher and admin experiences. Match supplied Stitch HTML/CSS/assets visually, including responsive behavior; no independent redesign.

## 1. Placement
- Optional placement; parents may enroll directly in a course.
- Free interactive electronic placement and free teacher assessment when needed.
- Support self-service booking from available teacher slots and admin-assisted booking/assignment.
- Record results and recommendations; teacher assessment governs educational progression. Do not rely solely on automated assessment for teacher-dependent judgments.

## 2. Courses and enrollment
- Group and individual courses. Group sessions have fixed weekly schedules; individual sessions support flexible booking.
- Administration configures payment and enrollment mechanism per course.
- Educational games are included in course subscription, not a separately required subscription.
- Preserve existing family applications, enrollment, payments, scheduling and service request capabilities.

## 3. Curriculum
- Administration alone creates curriculum and educational content definitions.
- Separate tracks for native and non-native Arabic learners.
- Teacher assessment determines progression to the next level.
- Teacher or admin controls content unlocking.
- Proposed implementation hierarchy (not a fixed schema): program, level, unit, lesson, activity/assessment. Reuse existing entities where appropriate.

## 4. Educational game city
- Access follows educational level and course entitlement.
- Administration creates game content; teachers select ready-made games for live classes and homework.
- Live games support individual student play with teacher monitoring and synchronized teacher-led group activities.
- Outside class, individual competition uses leaderboards; direct multiplayer competition is not approved.
- Include letter recognition, listening/sound, matching, sentence ordering and vowel/madd activities as examples of required educational capabilities. Use reusable configurable game templates rather than bespoke code for every lesson.

## 5. Gamification
- Three distinct balances: lifetime XP (not spendable), Midad Coins (spendable), Course Points (course ranking).
- Rewards store supports earned coins and special admin-granted rewards.
- Virtual pets evolve with educational progress.
- Leaderboards at course and academy levels; daily and weekly challenges.
- Cosmetic rewards may include avatars, frames, profile backgrounds, badges, collectible cards and celebration effects. No educational advantage from cosmetic purchases.
- No real-money coin purchase or randomized reward mechanic without explicit approval. Avoid punitive inactivity mechanics and manipulative child engagement.
- Point amounts, reward prices, rank thresholds, challenge rules and evolution thresholds require approval; mockup values are not authoritative.

## 6. Virtual classroom
- Preserve existing LiveKit audio/video, whiteboard, permissions, materials, attendance and classroom lifecycle.
- Parents may observe eligible sessions read-only; no recording.
- Teacher controls participant permissions and game launch.
- Reports combine automatically collected session/activity data and teacher evaluation.
- Makeup sessions require admin approval.
- Support device checks, waiting, live individual/group teaching, handwriting, materials, screen sharing, game launch, monitoring, reconnection, completion and teacher summary as applicable to approved designs.

## 7. Administration and finance
- Single admin role with full administrative permissions, not a configurable admin-role hierarchy. Retain server-side authorization and audit safeguards.
- Online payments and bank transfer; preserve existing manual payment and enrollment workflows.
- Enrollment mechanism configurable per course.
- Teacher compensation is outside platform scope.
- Discounts: coupons, promotions, manual discounts and sibling discounts.
- Automatic renewal only with explicit parent consent; preserve cancellation and existing payment safeguards. Recurring billing must not be assumed implemented.

## 8. Accounts and communication
- Child independent login and parent-mediated child access, with protected switching back to parent.
- Direct teacher-parent communication supervised by administration.
- Notifications: in-app, WhatsApp, email and future mobile push. Verify provider configuration; do not claim delivery without evidence.
- Expired subscription: preserve progress; limited access to profile, achievements, reports and selected free activities. Define exact free activity policy before implementation.
- Arabic and English interfaces; preserve RTL/LTR behavior. Mobile applications are future scope, not required for initial web implementation.

## 9. Security and child privacy
- Limited internal child profiles: avatar and achievements, no unnecessary personal information.
- Leaderboards show first name only with parent consent.
- PIN protects switching from child to parent.
- Parent activity monitoring and play-time controls.
- Mandatory 2FA for teachers and administrators.
- Enforce role, ownership and entitlement checks server-side; never trust UI restrictions alone. Preserve existing authentication, session security, audit and data isolation.
- No private stranger-child messaging or classroom recording. Applicable privacy/legal requirements require separate jurisdiction-specific review.

## Role experience
Student: learning journey, courses, schedule, classroom, homework, progress, games, rewards, pets, challenges, profile and notifications; simple child-friendly navigation.
Parent: children, enrollment/placement, calendar, reports, attendance, homework, subscriptions/payments, communication, observation, parental controls and settings.
Teacher: schedule, assigned courses/students, lesson preparation, content/game selection, classroom controls, homework assessment, placement, progression, reports and communication.
Admin: people, curriculum, content, courses, enrollment, scheduling, classrooms, placement, games, rewards, finance, requests, communications, reports, audit and settings.
Use SCREEN_MAP.md for actual reference IDs. These capabilities do not imply one route per mockup.

## Acceptance
Every approved action works end-to-end with real data and correct permissions. Existing functionality remains accessible even when absent from a mockup. New approved actions require complete implementation, not dead buttons. Ambiguous/out-of-scope actions require clarification. Mockup names, statistics, prices and profile photos are illustrative, not production data. Compare rendered screens with supplied reference HTML at matching dimensions; preserve visual identity and obtain approval for material deviations. Include loading, empty, error, success, disabled and permission states. No release without user approval and relevant functional/visual evidence.

## Open decisions
Target age ranges, pedagogical curriculum and level names; course pricing/duration/capacity/refund policies; placement scoring; exact entitlement/free activities; reward economy and randomized rewards; payment/renewal details; privacy jurisdiction; launch scope, budget and timeline. Do not silently decide these from mockups. Proposed names and example values are not approved business rules.
