import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  initializeAuth,
  inMemoryPersistence,
  signInAnonymously,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  disableNetwork,
  doc,
  DocumentReference,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { FactMasteryMap, GameSession, StudentProfile } from '../types';
import { sanitizeFriendCode } from './friendQr';
import { FACT_BY_KEY } from './mathData';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

/**
 * True only under `bun run dev:local` (vite --mode localtest). Keeps local previews away from
 * the live Firebase project: no sign-in and no Firestore traffic, browser storage only.
 */
export const isLocalTest = import.meta.env.MODE === 'localtest';

export const auth = isLocalTest
  ? initializeAuth(app, { persistence: inMemoryPersistence })
  : getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Mandatory startup connectivity check
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
if (isLocalTest) {
  disableNetwork(db);
} else {
  testConnection();
}

export async function signInWithGoogle() {
  if (isLocalTest) throw new Error('Google sign-in is off in local test mode.');
  return signInWithPopup(auth, googleProvider);
}

/**
 * Attempts silent Firebase Anonymous Sign-In so kids without Google accounts
 * can still sync live friend scores if Anonymous Auth is enabled in Firebase Console.
 * Fails quietly if Anonymous Auth is disabled so local QR friend mode stays seamless.
 */
export async function signInAnonymouslyQuietly() {
  if (isLocalTest) return null;
  try {
    return await signInAnonymously(auth);
  } catch {
    return null;
  }
}

export async function signOutAccount() {
  return signOut(auth);
}

// Defensive sanitizers matching firebase-blueprint.json & firestore.rules verbatim
export function sanitizeId(raw: string, maxLen = 64): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : `kid_${Date.now()}`;
}

export function sanitizeDisplayName(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  return trimmed.length > 0 ? trimmed : 'Math Explorer';
}

export function sanitizeAvatarId(raw: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 32);
  return cleaned.length > 0 ? cleaned : 'fox';
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeStringList(items: string[], maxLen: number, minLen = 0): string[] {
  const unique = Array.from(
    new Set(
      items
        .map((s) => String(s).trim().slice(0, 64))
        .filter((s) => s.length >= 1)
    )
  ).slice(0, maxLen);
  if (unique.length < minLen) {
    return ['fox'];
  }
  return unique;
}

function sanitizeFactMastery(map: FactMasteryMap): FactMasteryMap {
  const out: FactMasteryMap = {};
  let count = 0;
  for (const [key, val] of Object.entries(map)) {
    if (!FACT_BY_KEY[key] || count >= 72) continue;
    const attempts = clamp(val.a, 0, 9999);
    const correct = clamp(val.c, 0, attempts);
    const streak = clamp(val.s, 0, 999);
    const level = val.l === 2 ? 2 : val.l === 1 ? 1 : 0;
    out[key] = { a: attempts, c: correct, s: streak, l: level };
    count++;
  }
  return out;
}

function sanitizeFriendIdList(items: string[] | undefined): string[] {
  if (!Array.isArray(items)) return [];
  return Array.from(
    new Set(
      items
        .map((s) => String(s).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64))
        .filter((s) => s.length >= 1)
    )
  ).slice(0, 40);
}

function buildSanitizedLeaderboardFields(profile: StudentProfile, ownerUid: string) {
  const totalAnswered = clamp(profile.totalAnswered, 0, 1000000);
  const totalCorrect = clamp(profile.totalCorrect, 0, totalAnswered);
  const accuracyPct =
    totalAnswered > 0 ? clamp((totalCorrect / totalAnswered) * 100, 0, 100) : 0;
  const profileId = sanitizeId(profile.profileId, 64);
  const weekKey = profile.currentWeekKey;
  const entryId = sanitizeId(`${weekKey}_${profileId}`, 80);
  return {
    entryId,
    ownerUid,
    profileId,
    displayName: sanitizeDisplayName(profile.displayName),
    avatarId: sanitizeAvatarId(profile.avatarId),
    friendCode: sanitizeFriendCode(profile.friendCode, profileId),
    weekKey,
    weeklyPoints: clamp(profile.weeklyPoints, 0, 1000000),
    totalPoints: clamp(profile.totalPoints, 0, 10000000),
    bestStreak: clamp(profile.bestStreak, 0, 10000),
    masteredCount: clamp(profile.masteredCount, 0, 72),
    accuracyPct,
    gamesPlayed: clamp(profile.gamesPlayed, 0, 100000),
    badgeCount: clamp(profile.earnedBadges.length, 0, 24),
    isPublic: true,
  };
}

export async function createCloudStudentProfile(
  ownerUid: string,
  profile: StudentProfile
): Promise<void> {
  const profileId = sanitizeId(profile.profileId, 64);
  const profileRef = doc(db, 'studentProfiles', profileId);
  const totalAnswered = clamp(profile.totalAnswered, 0, 1000000);
  const totalCorrect = clamp(profile.totalCorrect, 0, totalAnswered);

  const profilePayload = {
    profileId,
    ownerUid,
    displayName: sanitizeDisplayName(profile.displayName),
    avatarId: sanitizeAvatarId(profile.avatarId),
    unlockedAvatars: sanitizeStringList(profile.unlockedAvatars, 12, 1),
    earnedBadges: sanitizeStringList(profile.earnedBadges, 24, 0),
    weeklyTrophies: sanitizeStringList(profile.weeklyTrophies, 32, 0),
    friendCode: sanitizeFriendCode(profile.friendCode, profileId),
    friendIds: sanitizeFriendIdList(profile.friendIds),
    totalPoints: clamp(profile.totalPoints, 0, 10000000),
    weeklyPoints: clamp(profile.weeklyPoints, 0, 1000000),
    currentWeekKey: profile.currentWeekKey,
    bestStreak: clamp(profile.bestStreak, 0, 10000),
    gamesPlayed: clamp(profile.gamesPlayed, 0, 100000),
    totalCorrect,
    totalAnswered,
    masteredCount: clamp(profile.masteredCount, 0, 72),
    factMastery: sanitizeFactMastery(profile.factMastery),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const lbFields = buildSanitizedLeaderboardFields(
    { ...profile, profileId, totalAnswered, totalCorrect },
    ownerUid
  );
  const lbRef = doc(db, 'weeklyLeaderboard', lbFields.entryId);

  const batch = writeBatch(db);
  batch.set(profileRef, profilePayload);
  batch.set(lbRef, {
    ...lbFields,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `studentProfiles/${profileId}`);
  }
}

/**
 * Knows it at once when the ranking list with this row is loaded. If not, it asks the server, and
 * without a connection it waits until the server can answer.
 */
function rankingRowExists(rowRef: DocumentReference): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const stop = onSnapshot(
      rowRef,
      { includeMetadataChanges: true },
      (row) => {
        const isUnknown = !row.exists() && row.metadata.fromCache;
        if (isUnknown) return;
        stop();
        resolve(row.exists());
      },
      (error) => {
        // firestore.rules refuse to read a row that does not exist yet, like at the start of a week
        if (error.code === 'permission-denied') resolve(false);
        else reject(error);
      }
    );
  });
}

type RankingRow = ReturnType<typeof buildSanitizedLeaderboardFields>;

/** The newest points of each ranking row that are not sent yet. */
const rankingRowsToSend = new Map<string, RankingRow>();

async function saveRankingRow(ownerUid: string, profile: StudentProfile): Promise<void> {
  const newest = buildSanitizedLeaderboardFields(profile, ownerUid);
  const { entryId } = newest;
  const rowRef = doc(db, 'weeklyLeaderboard', entryId);
  rankingRowsToSend.set(entryId, newest);
  try {
    const exists = await rankingRowExists(rowRef);
    // Several quick saves can wait for that answer. The first one to get it sends the newest
    // points for all of them, so old points never replace new ones and the row is added once.
    const row = rankingRowsToSend.get(entryId);
    if (!row) return;
    rankingRowsToSend.delete(entryId);
    if (exists) {
      await updateDoc(rowRef, { ...row, updatedAt: serverTimestamp() });
    } else {
      // A kid gets a new row in every new week
      await setDoc(rowRef, { ...row, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `weeklyLeaderboard/${entryId}`);
  }
}

/**
 * Saves a kid's points, and the round they came from. Never let a screen wait for the returned
 * promise: it is done when the server has everything, and that takes long on a slow connection.
 *
 * The points are written without reading anything first. Firestore then shows them in the app at
 * once, keeps saves in order, and sends them later when there is no connection.
 */
export async function syncCloudProfileAndSession(
  ownerUid: string,
  profile: StudentProfile,
  session: GameSession | null
): Promise<void> {
  const profileId = sanitizeId(profile.profileId, 64);
  const totalAnswered = clamp(profile.totalAnswered, 0, 1000000);
  const totalCorrect = clamp(profile.totalCorrect, 0, totalAnswered);

  const batch = writeBatch(db);

  batch.update(doc(db, 'studentProfiles', profileId), {
    displayName: sanitizeDisplayName(profile.displayName),
    avatarId: sanitizeAvatarId(profile.avatarId),
    unlockedAvatars: sanitizeStringList(profile.unlockedAvatars, 12, 1),
    earnedBadges: sanitizeStringList(profile.earnedBadges, 24, 0),
    weeklyTrophies: sanitizeStringList(profile.weeklyTrophies, 32, 0),
    friendCode: sanitizeFriendCode(profile.friendCode, profileId),
    friendIds: sanitizeFriendIdList(profile.friendIds),
    totalPoints: clamp(profile.totalPoints, 0, 10000000),
    weeklyPoints: clamp(profile.weeklyPoints, 0, 1000000),
    currentWeekKey: profile.currentWeekKey,
    bestStreak: clamp(profile.bestStreak, 0, 10000),
    gamesPlayed: clamp(profile.gamesPlayed, 0, 100000),
    totalCorrect,
    totalAnswered,
    masteredCount: clamp(profile.masteredCount, 0, 72),
    factMastery: sanitizeFactMastery(profile.factMastery),
    updatedAt: serverTimestamp(),
  });

  if (session) {
    const sessionId = sanitizeId(session.sessionId, 64);
    const totalCount = clamp(session.totalCount, 1, 500);
    const correctCount = clamp(session.correctCount, 0, totalCount);
    const sessionRef = doc(db, 'gameSessions', sessionId);
    batch.set(sessionRef, {
      sessionId,
      ownerUid,
      profileId,
      mode: session.mode,
      tableScope: session.tableScope,
      score: clamp(session.score, 0, 100000),
      correctCount,
      totalCount,
      bestStreak: clamp(session.bestStreak, 0, 500),
      durationSec: clamp(session.durationSec, 0, 7200),
      weekKey: session.weekKey,
      createdAt: serverTimestamp(),
    });
  }

  await Promise.all([
    batch
      .commit()
      .catch((error) =>
        handleFirestoreError(error, OperationType.WRITE, `studentProfiles/${profileId}`)
      ),
    saveRankingRow(ownerUid, { ...profile, profileId }),
  ]);
}

export async function deleteCloudStudentProfile(
  profileId: string,
  weekKey: string
): Promise<void> {
  const safeProfileId = sanitizeId(profileId, 64);
  const entryId = sanitizeId(`${weekKey}_${safeProfileId}`, 80);
  const profileRef = doc(db, 'studentProfiles', safeProfileId);
  const lbRef = doc(db, 'weeklyLeaderboard', entryId);

  const batch = writeBatch(db);
  batch.delete(profileRef);

  try {
    if (await rankingRowExists(lbRef)) {
      batch.delete(lbRef);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `studentProfiles/${safeProfileId}`);
  }
}
