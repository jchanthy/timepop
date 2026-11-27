/**
 * Security Rules Specification Verification Suite (Dirty Dozen Adversarial Payloads)
 * Intended for validation against the Firestore Rules Emulator.
 */
export interface AdversarialCase {
  id: number;
  name: string;
  collection: 'studentProfiles' | 'gameSessions' | 'weeklyLeaderboard';
  operation: 'create' | 'update' | 'get' | 'list';
  docId: string;
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenPayloads: AdversarialCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Profile Create',
    collection: 'studentProfiles',
    operation: 'create',
    docId: 'kid_spoof',
    auth: { uid: 'attacker_uid', emailVerified: true },
    payload: { profileId: 'kid_spoof', ownerUid: 'victim_uid', displayName: 'Spoof' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Shadow Field Injection on Profile Create',
    collection: 'studentProfiles',
    operation: 'create',
    docId: 'kid_shadow',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { profileId: 'kid_shadow', ownerUid: 'user_a', displayName: 'Maya', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'ID Poisoning with Illegal Characters',
    collection: 'studentProfiles',
    operation: 'create',
    docId: 'kid$bad..id',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { profileId: 'kid$bad..id', ownerUid: 'user_a', displayName: 'Maya' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Unverified Email Write Attempt',
    collection: 'studentProfiles',
    operation: 'create',
    docId: 'kid_unverified',
    auth: { uid: 'user_a', emailVerified: false },
    payload: { profileId: 'kid_unverified', ownerUid: 'user_a', displayName: 'Maya' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Immutable OwnerUid Mutation on Update',
    collection: 'studentProfiles',
    operation: 'update',
    docId: 'kid_1',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { ownerUid: 'user_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Value Poisoning with Out-of-Bounds Weekly Points',
    collection: 'weeklyLeaderboard',
    operation: 'update',
    docId: '2026-W48_kid_1',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { weeklyPoints: 999999999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned Game Session Referencing Non-Existent Profile',
    collection: 'gameSessions',
    operation: 'create',
    docId: 'sess_orphan',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { sessionId: 'sess_orphan', ownerUid: 'user_a', profileId: 'non_existent_kid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Terminal Session History Tampering',
    collection: 'gameSessions',
    operation: 'update',
    docId: 'sess_1',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { score: 50000 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Oversized Array Exhaustion Attack',
    collection: 'studentProfiles',
    operation: 'update',
    docId: 'kid_1',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { unlockedAvatars: Array.from({ length: 25 }, (_, i) => `a_${i}`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Client-Forged Timestamp Attack',
    collection: 'gameSessions',
    operation: 'create',
    docId: 'sess_time',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { sessionId: 'sess_time', ownerUid: 'user_a', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Cross-User Student Profile Read',
    collection: 'studentProfiles',
    operation: 'get',
    docId: 'victim_kid',
    auth: { uid: 'attacker_uid', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Non-Public Leaderboard Entry Injection',
    collection: 'weeklyLeaderboard',
    operation: 'create',
    docId: '2026-W48_kid_1',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { entryId: '2026-W48_kid_1', isPublic: false },
    expected: 'PERMISSION_DENIED',
  },
];
