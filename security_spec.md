# TimesPop Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Ownership & Identity Integrity**: Every `studentProfiles`, `gameSessions`, and `weeklyLeaderboard` document carries `ownerUid` which MUST strictly equal `request.auth.uid` on create and MUST remain immutable on update.
2. **Verified or Anonymous Player Gate**: All authenticated write operations require `request.auth != null` AND either `request.auth.token.email_verified == true` (verified Google accounts) OR `request.auth.token.firebase.sign_in_provider == 'anonymous'` (anonymous kid guest sessions for QR friend sync without Google Sign-In). Unverified email accounts are explicitly blocked.
3. **Referential Integrity & Atomicity**: A `gameSessions` record or `weeklyLeaderboard` entry cannot exist unless its referenced `studentProfiles/{profileId}` document exists (checked via `exists()`/`existsAfter()`) and belongs to `request.auth.uid`.
4. **Zero-PII Public Leaderboard**: `weeklyLeaderboard` documents contain ONLY kid-friendly nickname, avatar ID, optional 6-character `friendCode`, and math scores — never emails, phone numbers, or addresses — and require `isPublic == true` for shared reads.
5. **Immutable Session History**: Once created, `gameSessions` documents cannot be altered (`allow update: if false`).
6. **Strict Schema & Volumetric Bounds**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), `friendCode` strictly matches `^[A-Z2-9]{6}$`, `friendIds` is bounded to `<= 40` entries, all strings have explicit min/max `.size()` bounds matching `firebase-blueprint.json`, all arrays have explicit `.size()` caps and element type checks, `factMastery` map is capped at `<= 72` keys, and `createdAt`/`updatedAt` strictly equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Identity Spoofing on Profile Create**: Creating `studentProfiles/kid_1` with `ownerUid: "victim_uid"` while authenticated as `"attacker_uid"`.
2. **Shadow Field Injection on Profile Create**: Including an extra key `isAdmin: true` in `studentProfiles/kid_1`.
3. **ID Poisoning**: Attempting to create `studentProfiles/` with a 200-char ID or invalid characters (`kid$1/../../admin`).
4. **Unverified Email Write**: Attempting any write where `request.auth.token.email_verified == false`.
5. **Immutable Field Tampering**: Updating `studentProfiles/kid_1` to change `ownerUid` or `createdAt`.
6. **Value Poisoning on Update**: Updating `weeklyLeaderboard/2026-W48_kid_1` with `weeklyPoints: 999999999` (exceeds bound) or `displayName` exceeding 24 chars.
7. **Orphaned Session Creation**: Creating `gameSessions/sess_1` pointing to a `profileId` owned by another user or that does not exist.
8. **Session History Tampering**: Calling `update` on an existing `gameSessions/sess_1` to inflate `score`.
9. **Oversized Array Exhaustion**: Writing `unlockedAvatars` with 25 entries or `factMastery` with 100 keys.
10. **Client-Forged Timestamp**: Setting `createdAt` or `updatedAt` to a past/future client timestamp instead of `request.time`.
11. **PII / Cross-User Profile Scraping**: Listing or reading `studentProfiles` belonging to another `ownerUid`.
12. **Hidden Leaderboard Scraping**: Listing `weeklyLeaderboard` without matching `isPublic == true` or trying to write `isPublic: false`.
