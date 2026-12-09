# Security Specification & TDD Audit — IBA Public School Sukkur | Evening Chess Club

## 1. Data Invariants
1. **No Self-Approval or Role Escalation**: A student submitting a membership application (`/applications/{uid}`) can only create it with `status == 'pending'` and `uid == request.auth.uid`. Only an authenticated admin (`isAdmin()`) can create or elevate `/members/{uid}` or set `role` (`student`, `coach`, `admin`).
2. **PII Isolation**: Emails, roll numbers, and notification preferences are isolated in `/members/{uid}/private/info` and are strictly readable only by the owner (`uid == request.auth.uid`) or an admin (`isAdmin()`). Public `/members/{uid}` records contain zero PII.
3. **Coach & Admin Authority**: Only verified admins (`isAdmin()`) or verified coaches (`isCoach()`) can create homework (`/homework/{homeworkId}`), review homework submissions, or log physical club attendance/match records (`/physical_records/{recordId}`).
4. **Tournament Entry Integrity (Master Gate)**: A student can only create a tournament entry in `/tournaments/{tournamentId}/entries/{uid}` if the parent tournament exists, is `upcoming`, `uid == request.auth.uid`, `approved == false` (unless admin), and `isApprovedMember()` is true.
5. **Participant-Only Friendships & Notifications**: Friendships (`/friendships/{id}`) are listable and readable only when `request.auth.uid in resource.data.participants`. Notifications (`/notifications/{id}`) are readable and updatable only by `resource.data.recipientUid == request.auth.uid`.
6. **Immutable Ownership & Temporal Integrity**: `createdAt`, `uid`, `requesterUid`, `recipientUid`, `actorUid`, and `coachUid` cannot be mutated after creation; server `request.time` is enforced on all timestamps.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Approve Application**: `create /applications/{uid}` with `{ status: 'approved', uid: attackerUid }` -> DENIED.
2. **Self-Promote to Admin in Members**: `create /members/{uid}` by non-admin with `{ role: 'admin', status: 'approved' }` -> DENIED.
3. **Ghost Field Shadow Update on Member**: `update /members/{uid}` adding `{ isAdmin: true, elo: 2800 }` -> DENIED (`affectedKeys().hasOnly(...)`).
4. **Unverified Email Admin Spoof**: Token with `email: 'aaliyanawan.56@gmail.com'` and `email_verified: false` -> DENIED.
5. **Cross-User PII Read**: `get /members/{victimUid}/private/info` as another signed-in student -> DENIED.
6. **Blanket List of Applications**: `list /applications` as a non-admin student -> DENIED.
7. **ID Poisoning**: `create /applications/{1500_char_junk_id}` -> DENIED (`isValidId`).
8. **Orphan Tournament Entry**: `create /tournaments/nonexistent/entries/{uid}` -> DENIED (`exists(...)`).
9. **Unapproved Student Playing/Joining Tournament**: Unapproved user creates `/tournaments/{id}/entries/{uid}` -> DENIED.
10. **Student Modifying Homework Score**: Student updates `/homework/{id}/submissions/{uid}` with `{ status: 'reviewed', score: 100 }` -> DENIED.
11. **Non-Participant Friendship Read/Write**: Third party reads or updates `/friendships/{id}` -> DENIED.
12. **Audit Log Tampering**: Non-admin reads or deletes `/audit_logs/{id}` -> DENIED.
