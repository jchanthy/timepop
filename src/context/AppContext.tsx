import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  CompletedRoundPayload,
  FactMasteryMap,
  FriendProfile,
  GameSession,
  StudentProfile,
  UnlockNotification,
  WeeklyLeaderboardEntry,
} from '../types';
import {
  applyFactAttempt,
  countMasteredFacts,
  getISOWeekKey,
} from '../lib/mathData';
import {
  extractPlainFriendCode,
  parseFriendQrPayload,
  sanitizeFriendCode,
} from '../lib/friendQr';
import { evaluateProfileRewards } from '../lib/rewardsCatalog';
import {
  auth,
  createCloudStudentProfile,
  db,
  deleteCloudStudentProfile,
  handleFirestoreError,
  OperationType,
  sanitizeAvatarId,
  sanitizeDisplayName,
  sanitizeId,
  signInAnonymouslyQuietly,
  signInWithGoogle,
  signOutAccount,
  syncCloudProfileAndSession,
} from '../lib/firebase';
import {
  getSoundTheme,
  getSoundVolume,
  isSoundMuted,
  playFanfare,
  setSoundMuted,
  setSoundTheme,
  setSoundVolume,
  SoundTheme,
} from '../lib/sound';

const LOCAL_PROFILES_KEY = 'timespop_local_profiles_v1';
const LOCAL_SESSIONS_KEY = 'timespop_local_sessions_v1';
const LOCAL_FRIENDS_KEY = 'timespop_local_friends_v1';
const ACTIVE_PROFILE_KEY = 'timespop_active_profile_id_v1';

const PLAYER_SETUP_DONE_KEY = 'timespop_player_setup_done_v1';
const STARTER_AVATARS = ['fox', 'owl', 'panda', 'cat'];

export interface AddFriendResult {
  ok: boolean;
  friend?: FriendProfile;
  alreadyExisted?: boolean;
  error?: string;
}

function withStarterAvatars(list: string[] | undefined): string[] {
  return Array.from(new Set([...STARTER_AVATARS, ...(Array.isArray(list) ? list : [])])).slice(0, 12);
}

function createDefaultProfile(
  displayName = 'Player 1',
  avatarId = 'fox',
  ownerUid = 'local',
  profileId?: string
): StudentProfile {
  const weekKey = getISOWeekKey();
  const id =
    profileId || `kid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    profileId: id,
    ownerUid,
    displayName: sanitizeDisplayName(displayName),
    avatarId: sanitizeAvatarId(avatarId),
    unlockedAvatars: [...STARTER_AVATARS],
    earnedBadges: [],
    weeklyTrophies: [],
    friendCode: sanitizeFriendCode(undefined, id),
    friendIds: [],
    totalPoints: 0,
    weeklyPoints: 0,
    currentWeekKey: weekKey,
    bestStreak: 0,
    gamesPlayed: 0,
    totalCorrect: 0,
    totalAnswered: 0,
    masteredCount: 0,
    factMastery: {},
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}

function loadLocalProfiles(): StudentProfile[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PROFILES_KEY);
    if (!raw) {
      const starter = createDefaultProfile('Maya', 'fox', 'local', 'kid_starter_maya');
      window.localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify([starter]));
      return [starter];
    }
    const parsed = JSON.parse(raw) as StudentProfile[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((p) => ({
        ...p,
        unlockedAvatars: withStarterAvatars(p.unlockedAvatars),
        friendCode: sanitizeFriendCode(p.friendCode, p.profileId),
        friendIds: Array.isArray(p.friendIds) ? p.friendIds.slice(0, 40) : [],
      }));
    }
  } catch {
    // Fallback to starter profile
  }
  return [createDefaultProfile('Player 1', 'fox', 'local', 'kid_starter_1')];
}

function loadLocalFriendsMap(): Record<string, FriendProfile[]> {
  try {
    const raw = window.localStorage.getItem(LOCAL_FRIENDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, FriendProfile[]>;
    if (parsed && typeof parsed === 'object') {
      return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

function loadLocalSessions(): GameSession[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as GameSession[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeWeekRollover(profile: StudentProfile, currentWeek: string): StudentProfile {
  if (profile.currentWeekKey === currentWeek) return profile;
  return {
    ...profile,
    currentWeekKey: currentWeek,
    weeklyPoints: 0,
  };
}

function timestampToMs(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number') return ts;
  return Date.now();
}

interface AppContextValue {
  user: User | null;
  isGoogleUser: boolean;
  authReady: boolean;
  /** False until the kids of the signed-in account are loaded, or we know nobody is signed in. */
  kidsReady: boolean;
  isSyncing: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  currentWeekKey: string;
  profiles: StudentProfile[];
  activeProfile: StudentProfile;
  friends: FriendProfile[];
  playerSetupDone: boolean;
  markPlayerSetupDone: () => void;
  sessions: GameSession[];
  leaderboardEntries: WeeklyLeaderboardEntry[];
  muted: boolean;
  volume: number;
  soundTheme: SoundTheme;
  toggleMuted: () => void;
  updateVolume: (vol: number) => void;
  updateSoundTheme: (theme: SoundTheme) => void;
  notifications: UnlockNotification[];
  dismissNotification: (id: string) => void;
  signInCloud: () => Promise<void>;
  signOutCloud: () => Promise<void>;
  selectProfile: (profileId: string) => void;
  createStudentProfile: (displayName: string, avatarId: string) => Promise<void>;
  updateStudentIdentity: (displayName: string, avatarId: string) => Promise<void>;
  deleteStudentProfile: (profileId: string) => Promise<void>;
  addFriendFromQr: (rawPayload: string) => Promise<AddFriendResult>;
  addFriendByCode: (codeInput: string) => Promise<AddFriendResult>;
  removeFriend: (friendProfileId: string) => Promise<void>;
  recordFlashcardAttempt: (factKey: string, known: boolean) => void;
  recordCompletedRound: (payload: CompletedRoundPayload) => UnlockNotification[];
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const currentWeekKey = useMemo(() => getISOWeekKey(), []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [localProfiles, setLocalProfiles] = useState<StudentProfile[]>(() =>
    loadLocalProfiles().map((p) => normalizeWeekRollover(p, currentWeekKey))
  );
  const [localSessions, setLocalSessions] = useState<GameSession[]>(() => loadLocalSessions());
  const [localFriendsMap, setLocalFriendsMap] = useState<Record<string, FriendProfile[]>>(() =>
    loadLocalFriendsMap()
  );

  const [cloudProfiles, setCloudProfiles] = useState<StudentProfile[]>([]);
  const [cloudSessions, setCloudSessions] = useState<GameSession[]>([]);
  const [cloudLeaderboard, setCloudLeaderboard] = useState<WeeklyLeaderboardEntry[]>([]);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [rankingLoaded, setRankingLoaded] = useState(false);

  const [activeProfileId, setActiveProfileId] = useState<string>(() => {
    try {
      return window.localStorage.getItem(ACTIVE_PROFILE_KEY) || '';
    } catch {
      return '';
    }
  });

  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [volume, setVolume] = useState<number>(() => getSoundVolume());
  const [soundTheme, setSoundThemeState] = useState<SoundTheme>(() => getSoundTheme());
  const [playerSetupDone, setPlayerSetupDone] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(PLAYER_SETUP_DONE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [notifications, setNotifications] = useState<UnlockNotification[]>([]);
  const migratedForUidRef = useRef<string | null>(null);
  const anonAttemptedRef = useRef(false);
  const urlInviteHandledRef = useRef(false);
  // Flashcards and rounds from before `kidsReady`. They are counted as soon as it is true.
  const earlyResultsRef = useRef<({ factKey: string; known: boolean } | CompletedRoundPayload)[]>([]);

  // Persist local guest state
  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_PROFILES_KEY, JSON.stringify(localProfiles));
    } catch {
      // Ignore storage quota errors
    }
  }, [localProfiles]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(localSessions.slice(0, 60)));
    } catch {
      // Ignore storage quota errors
    }
  }, [localSessions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_FRIENDS_KEY, JSON.stringify(localFriendsMap));
    } catch {
      // Ignore storage quota errors
    }
  }, [localFriendsMap]);

  // Listen to Firebase Auth (and silently try anonymous guest sync when not signed in)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setCloudProfiles([]);
        setCloudSessions([]);
        setCloudLeaderboard([]);
        setCloudLoaded(false);
        setRankingLoaded(false);
        migratedForUidRef.current = null;
        if (!anonAttemptedRef.current) {
          anonAttemptedRef.current = true;
          signInAnonymouslyQuietly();
        }
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to Firestore collections when authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    setIsSyncing(true);
    let profilesReady = false;

    const profilesQuery = query(
      collection(db, 'studentProfiles'),
      where('ownerUid', '==', user.uid),
      limit(20)
    );

    const unsubProfiles = onSnapshot(
      profilesQuery,
      // Also tells us when the server confirms that the list really is empty
      { includeMetadataChanges: true },
      (snapshot) => {
        // On a slow connection the list is empty at first. The account can still have kids, so
        // adding a new one now would put the next points and coins with the wrong kid.
        if (snapshot.empty && snapshot.metadata.fromCache) return;

        const list: StudentProfile[] = snapshot.docs.map((d) => {
          const data = d.data();
          const rawProfileId = String(data.profileId || d.id);
          const normalized = normalizeWeekRollover(
            {
              profileId: rawProfileId,
              ownerUid: String(data.ownerUid || user.uid),
              displayName: String(data.displayName || 'Student'),
              avatarId: String(data.avatarId || 'fox'),
              unlockedAvatars: withStarterAvatars(
                Array.isArray(data.unlockedAvatars) ? data.unlockedAvatars : STARTER_AVATARS
              ),
              earnedBadges: Array.isArray(data.earnedBadges) ? data.earnedBadges : [],
              weeklyTrophies: Array.isArray(data.weeklyTrophies) ? data.weeklyTrophies : [],
              friendCode: sanitizeFriendCode(
                typeof data.friendCode === 'string' ? data.friendCode : undefined,
                rawProfileId
              ),
              friendIds: Array.isArray(data.friendIds) ? data.friendIds.slice(0, 40) : [],
              totalPoints: Number(data.totalPoints || 0),
              weeklyPoints: Number(data.weeklyPoints || 0),
              currentWeekKey: String(data.currentWeekKey || currentWeekKey),
              bestStreak: Number(data.bestStreak || 0),
              gamesPlayed: Number(data.gamesPlayed || 0),
              totalCorrect: Number(data.totalCorrect || 0),
              totalAnswered: Number(data.totalAnswered || 0),
              masteredCount: Number(data.masteredCount || 0),
              factMastery: (data.factMastery || {}) as FactMasteryMap,
              createdAtMs: timestampToMs(data.createdAt),
              updatedAtMs: timestampToMs(data.updatedAt),
            },
            currentWeekKey
          );
          return normalized;
        });

        list.sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0));
        setCloudProfiles(list);
        profilesReady = true;
        setCloudLoaded(true);
        setIsSyncing(false);

        // If brand new cloud account has no student profiles yet, auto-seed from active local profile
        if (list.length === 0 && migratedForUidRef.current !== user.uid) {
          migratedForUidRef.current = user.uid;
          const seedSource = localProfiles[0] || createDefaultProfile(
            user.displayName?.split(' ')[0] || 'Maya',
            'fox',
            user.uid
          );
          const newProfileId = sanitizeId(`kid_${user.uid.slice(0, 8)}_${Date.now().toString(36)}`, 64);
          const cloudReadyProfile: StudentProfile = {
            ...seedSource,
            profileId: newProfileId,
            ownerUid: user.uid,
            displayName: sanitizeDisplayName(
              seedSource.displayName === 'Maya' && user.displayName
                ? user.displayName.split(' ')[0]
                : seedSource.displayName
            ),
            currentWeekKey,
          };
          createCloudStudentProfile(user.uid, cloudReadyProfile).catch((err) => {
            setSyncError(err instanceof Error ? err.message : 'Failed to sync starter profile.');
          });
        }
      },
      (error) => {
        setIsSyncing(false);
        try {
          handleFirestoreError(error, OperationType.LIST, 'studentProfiles');
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Failed to read profiles.');
        }
      }
    );

    const sessionsQuery = query(
      collection(db, 'gameSessions'),
      where('ownerUid', '==', user.uid),
      limit(60)
    );

    const unsubSessions = onSnapshot(
      sessionsQuery,
      (snapshot) => {
        const list: GameSession[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            sessionId: String(data.sessionId || d.id),
            ownerUid: String(data.ownerUid || user.uid),
            profileId: String(data.profileId || ''),
            mode: data.mode,
            tableScope: data.tableScope,
            score: Number(data.score || 0),
            correctCount: Number(data.correctCount || 0),
            totalCount: Number(data.totalCount || 1),
            bestStreak: Number(data.bestStreak || 0),
            durationSec: Number(data.durationSec || 0),
            weekKey: String(data.weekKey || currentWeekKey),
            createdAtMs: timestampToMs(data.createdAt),
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setCloudSessions(list);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'gameSessions');
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Failed to load session history.');
        }
      }
    );

    const leaderboardQuery = query(
      collection(db, 'weeklyLeaderboard'),
      where('isPublic', '==', true),
      limit(150)
    );

    const unsubLeaderboard = onSnapshot(
      leaderboardQuery,
      (snapshot) => {
        const list: WeeklyLeaderboardEntry[] = snapshot.docs.map((d) => {
          const data = d.data();
          const lbProfileId = String(data.profileId || '');
          return {
            entryId: String(data.entryId || d.id),
            ownerUid: String(data.ownerUid || ''),
            profileId: lbProfileId,
            displayName: String(data.displayName || 'Student'),
            avatarId: String(data.avatarId || 'fox'),
            friendCode: sanitizeFriendCode(
              typeof data.friendCode === 'string' ? data.friendCode : undefined,
              lbProfileId
            ),
            weekKey: String(data.weekKey || currentWeekKey),
            weeklyPoints: Number(data.weeklyPoints || 0),
            totalPoints: Number(data.totalPoints || 0),
            bestStreak: Number(data.bestStreak || 0),
            masteredCount: Number(data.masteredCount || 0),
            accuracyPct: Number(data.accuracyPct || 0),
            gamesPlayed: Number(data.gamesPlayed || 0),
            badgeCount: Number(data.badgeCount || 0),
            isPublic: Boolean(data.isPublic),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        });
        setCloudLeaderboard(list);
        if (!snapshot.metadata.fromCache) setRankingLoaded(true);
        if (profilesReady) setIsSyncing(false);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'weeklyLeaderboard');
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Failed to load leaderboard.');
        }
      }
    );

    return () => {
      unsubProfiles();
      unsubSessions();
      unsubLeaderboard();
    };
  }, [authReady, user, currentWeekKey]);

  const profiles = useMemo(() => {
    if (user && cloudLoaded && cloudProfiles.length > 0) {
      return cloudProfiles;
    }
    return localProfiles;
  }, [user, cloudLoaded, cloudProfiles, localProfiles]);

  const activeProfile = useMemo(() => {
    const found = profiles.find((p) => p.profileId === activeProfileId);
    return found ?? profiles[0] ?? createDefaultProfile('Maya', 'fox', user?.uid || 'local');
  }, [profiles, activeProfileId, user]);

  // Until the signed-in account's kids are loaded, the list still holds the kids of this device, or
  // of the guest who was playing before
  const kidsReady = authReady && (!user || profiles[0]?.ownerUid === user.uid);

  // Remember who is playing, so points and coins still go to the same kid when the page opens again
  useEffect(() => {
    if (!kidsReady) return;
    setActiveProfileId(activeProfile.profileId);
    try {
      window.localStorage.setItem(ACTIVE_PROFILE_KEY, activeProfile.profileId);
    } catch {
      // Ignore
    }
  }, [activeProfile.profileId, kidsReady]);

  const sessions = useMemo(() => {
    const source = user && cloudLoaded ? cloudSessions : localSessions;
    return source.filter((s) => s.profileId === activeProfile.profileId);
  }, [user, cloudLoaded, cloudSessions, localSessions, activeProfile.profileId]);

  const isGoogleUser = Boolean(user && !user.isAnonymous);

  // Merge locally scanned QR friends with live cloud leaderboard / sibling profile updates
  const friends = useMemo<FriendProfile[]>(() => {
    const saved = localFriendsMap[activeProfile.profileId] || [];
    const byId = new Map<string, FriendProfile>();

    for (const f of saved) {
      if (f.profileId && f.profileId !== activeProfile.profileId) {
        byId.set(f.profileId, f);
      }
    }

    // Ensure any cloud-synced friendIds are represented if present in cloudLeaderboard or profiles
    const friendIdSet = new Set<string>([
      ...(activeProfile.friendIds || []),
      ...saved.map((f) => f.profileId),
    ]);

    for (const fid of friendIdSet) {
      if (!fid || fid === activeProfile.profileId) continue;

      const cloudMatch =
        cloudLeaderboard.find((e) => e.profileId === fid && e.weekKey === currentWeekKey) ||
        cloudLeaderboard.find((e) => e.profileId === fid);
      if (cloudMatch) {
        const existingFriend = byId.get(fid);
        byId.set(fid, {
          profileId: fid,
          friendCode: sanitizeFriendCode(cloudMatch.friendCode || existingFriend?.friendCode, fid),
          displayName: cloudMatch.displayName,
          avatarId: cloudMatch.avatarId,
          weeklyPoints: cloudMatch.weekKey === currentWeekKey ? cloudMatch.weeklyPoints : 0,
          totalPoints: cloudMatch.totalPoints,
          masteredCount: cloudMatch.masteredCount,
          bestStreak: cloudMatch.bestStreak,
          weekKey: cloudMatch.weekKey,
          addedAtMs: existingFriend?.addedAtMs || Date.now(),
        });
        continue;
      }

      const siblingMatch = profiles.find((p) => p.profileId === fid);
      if (siblingMatch) {
        const existingFriend = byId.get(fid);
        byId.set(fid, {
          profileId: fid,
          friendCode: sanitizeFriendCode(siblingMatch.friendCode, fid),
          displayName: siblingMatch.displayName,
          avatarId: siblingMatch.avatarId,
          weeklyPoints: siblingMatch.weeklyPoints,
          totalPoints: siblingMatch.totalPoints,
          masteredCount: siblingMatch.masteredCount,
          bestStreak: siblingMatch.bestStreak,
          weekKey: siblingMatch.currentWeekKey,
          addedAtMs: existingFriend?.addedAtMs || Date.now(),
        });
      }
    }

    return Array.from(byId.values()).sort((a, b) => b.weeklyPoints - a.weeklyPoints);
  }, [localFriendsMap, activeProfile.profileId, activeProfile.friendIds, cloudLeaderboard, profiles, currentWeekKey]);

  // Build unified leaderboard entries (cloud entries when signed in + scanned QR friends so friends always show up!)
  const leaderboardEntries = useMemo<WeeklyLeaderboardEntry[]>(() => {
    const baseEntries: WeeklyLeaderboardEntry[] =
      user && cloudLoaded
        ? [...cloudLeaderboard]
        : localProfiles.map((p) => {
            const accuracyPct =
              p.totalAnswered > 0 ? Math.round((p.totalCorrect / p.totalAnswered) * 100) : 0;
            return {
              entryId: `${p.currentWeekKey}_${p.profileId}`,
              ownerUid: p.ownerUid,
              profileId: p.profileId,
              displayName: p.displayName,
              avatarId: p.avatarId,
              friendCode: sanitizeFriendCode(p.friendCode, p.profileId),
              weekKey: p.currentWeekKey,
              weeklyPoints: p.weeklyPoints,
              totalPoints: p.totalPoints,
              bestStreak: p.bestStreak,
              masteredCount: p.masteredCount,
              accuracyPct,
              gamesPlayed: p.gamesPlayed,
              badgeCount: p.earnedBadges.length,
              isPublic: true,
              updatedAtMs: p.updatedAtMs,
            };
          });

    const existingWeekProfileIds = new Set(
      baseEntries.filter((e) => e.weekKey === currentWeekKey).map((e) => e.profileId)
    );

    for (const friend of friends) {
      if (!existingWeekProfileIds.has(friend.profileId)) {
        baseEntries.push({
          entryId: `${currentWeekKey}_${friend.profileId}`,
          ownerUid: 'qr_friend',
          profileId: friend.profileId,
          displayName: friend.displayName,
          avatarId: friend.avatarId,
          friendCode: friend.friendCode,
          weekKey: currentWeekKey,
          weeklyPoints: friend.weekKey === currentWeekKey ? friend.weeklyPoints : 0,
          totalPoints: friend.totalPoints,
          bestStreak: friend.bestStreak,
          masteredCount: friend.masteredCount,
          accuracyPct: 0,
          gamesPlayed: 0,
          badgeCount: 0,
          isPublic: true,
          updatedAtMs: friend.addedAtMs,
        });
      }
    }

    return baseEntries;
  }, [user, cloudLoaded, cloudLeaderboard, localProfiles, friends, currentWeekKey]);

  const queueNotifications = useCallback((items: UnlockNotification[]) => {
    if (items.length === 0) return;
    playFanfare();
    setNotifications((prev) => [...prev, ...items].slice(-4));
    items.forEach((item) => {
      window.setTimeout(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== item.id));
      }, 6500);
    });
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const toggleMuted = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      setSoundMuted(next);
      return next;
    });
  }, []);

  const updateVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolume(clamped);
    setSoundVolume(clamped);
  }, []);

  const updateSoundTheme = useCallback((theme: SoundTheme) => {
    setSoundThemeState(theme);
    setSoundTheme(theme);
  }, []);

  const signInCloud = useCallback(async () => {
    setSyncError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const msg = err instanceof Error ? err.message : '';

      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        msg.includes('popup-closed-by-user')
      ) {
        return;
      }

      if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
        setSyncError('កម្មវិធីរុករកបានបិទ Pop-up។ សូមអនុញ្ញាត Pop-up ឬបើកក្នុង Chrome / Safari។');
      } else if (
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/unauthorized-domain'
      ) {
        setSyncError('សូមបើកតំណនេះក្នុងកម្មវិធី Chrome ឬ Safari ដើម្បីចូលគណនី Google។');
      } else {
        setSyncError('មិនអាចចូលគណនី Google បានទេ។ សូមសាកល្បងម្តងទៀតក្នុង Chrome ឬ Safari។');
      }
    }
  }, []);

  const signOutCloud = useCallback(async () => {
    setSyncError(null);
    await signOutAccount();
  }, []);

  const markPlayerSetupDone = useCallback(() => {
    setPlayerSetupDone(true);
    try {
      window.localStorage.setItem(PLAYER_SETUP_DONE_KEY, 'true');
    } catch {
      // Ignore
    }
  }, []);

  const selectProfile = useCallback((profileId: string) => {
    setActiveProfileId(profileId);
    markPlayerSetupDone();
    try {
      window.localStorage.setItem(ACTIVE_PROFILE_KEY, profileId);
    } catch {
      // Ignore
    }
  }, [markPlayerSetupDone]);

  const createStudentProfile = useCallback(
    async (displayName: string, avatarId: string) => {
      const safeName = sanitizeDisplayName(displayName);
      const safeAvatar = sanitizeAvatarId(avatarId);
      const ownerUid = user?.uid || 'local';
      const newProfile = createDefaultProfile(
        safeName,
        safeAvatar,
        ownerUid,
        sanitizeId(`kid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, 64)
      );

      if (user) {
        setIsSyncing(true);
        try {
          await createCloudStudentProfile(user.uid, newProfile);
          setActiveProfileId(newProfile.profileId);
          markPlayerSetupDone();
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Failed to create cloud profile.');
        } finally {
          setIsSyncing(false);
        }
      } else {
        setLocalProfiles((prev) => [...prev, newProfile]);
        setActiveProfileId(newProfile.profileId);
        markPlayerSetupDone();
      }
    },
    [user, markPlayerSetupDone]
  );

  const updateStudentIdentity = useCallback(
    async (displayName: string, avatarId: string) => {
      const safeName = sanitizeDisplayName(displayName);
      const safeAvatar = sanitizeAvatarId(avatarId);
      const updated: StudentProfile = {
        ...activeProfile,
        displayName: safeName,
        avatarId: safeAvatar,
        updatedAtMs: Date.now(),
      };

      markPlayerSetupDone();

      if (user) {
        setCloudProfiles((prev) =>
          prev.map((p) => (p.profileId === updated.profileId ? updated : p))
        );
        // Not awaited, so a slow connection never makes a kid wait
        syncCloudProfileAndSession(user.uid, updated, null).catch((err) =>
          setSyncError(err instanceof Error ? err.message : 'Failed to update profile.')
        );
      } else {
        setLocalProfiles((prev) =>
          prev.map((p) => (p.profileId === updated.profileId ? updated : p))
        );
      }
    },
    [activeProfile, user, markPlayerSetupDone]
  );

  const deleteStudentProfile = useCallback(
    async (profileId: string) => {
      if (profiles.length <= 1) return;
      if (user) {
        try {
          await deleteCloudStudentProfile(profileId, currentWeekKey);
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Failed to delete profile.');
        }
      } else {
        setLocalProfiles((prev) => prev.filter((p) => p.profileId !== profileId));
      }
    },
    [profiles.length, user, currentWeekKey]
  );

  const persistFriendProfile = useCallback(
    async (friend: FriendProfile): Promise<AddFriendResult> => {
      if (friend.profileId === activeProfile.profileId) {
        return { ok: false, error: 'នេះជាកូដ QR របស់អ្នកហើយ!' };
      }

      const existingList = localFriendsMap[activeProfile.profileId] || [];
      const alreadyExisted = existingList.some((f) => f.profileId === friend.profileId);

      const updatedFriendList = [
        friend,
        ...existingList.filter((f) => f.profileId !== friend.profileId),
      ].slice(0, 40);

      setLocalFriendsMap((prev) => ({
        ...prev,
        [activeProfile.profileId]: updatedFriendList,
      }));

      const nextFriendIds = Array.from(
        new Set([...(activeProfile.friendIds || []), friend.profileId])
      ).slice(0, 40);

      const updatedProfile: StudentProfile = {
        ...activeProfile,
        friendCode: sanitizeFriendCode(activeProfile.friendCode, activeProfile.profileId),
        friendIds: nextFriendIds,
        updatedAtMs: Date.now(),
      };

      if (user) {
        setCloudProfiles((prev) =>
          prev.map((p) => (p.profileId === updatedProfile.profileId ? updatedProfile : p))
        );
        syncCloudProfileAndSession(user.uid, updatedProfile, null).catch(() => {
          // Local friend save already succeeded even if cloud sync is offline
        });
      } else {
        setLocalProfiles((prev) =>
          prev.map((p) => (p.profileId === updatedProfile.profileId ? updatedProfile : p))
        );
      }

      queueNotifications([
        {
          id: `friend_${friend.profileId}_${Date.now()}`,
          kind: 'friend',
          title: alreadyExisted ? 'បានធ្វើបច្ចុប្បន្នភាពមិត្ត!' : 'បានបន្ថែមមិត្តភក្តិថ្មី!',
          subtitle: friend.displayName,
        },
      ]);

      return { ok: true, friend, alreadyExisted };
    },
    [activeProfile, localFriendsMap, user, queueNotifications]
  );

  const addFriendByCode = useCallback(
    async (codeInput: string): Promise<AddFriendResult> => {
      const code = extractPlainFriendCode(codeInput);
      if (!code) {
        return { ok: false, error: 'សូមវាយកូដមិត្តភក្តិ 6 តួអក្សរ ឬស្កេន QR។' };
      }

      const myCode = sanitizeFriendCode(activeProfile.friendCode, activeProfile.profileId);
      if (code === myCode) {
        return { ok: false, error: 'នេះជាកូដរបស់អ្នកហើយ!' };
      }

      // 1. Check cloud leaderboard by friendCode
      const cloudMatch =
        cloudLeaderboard.find(
          (e) =>
            sanitizeFriendCode(e.friendCode, e.profileId) === code &&
            e.weekKey === currentWeekKey
        ) ||
        cloudLeaderboard.find((e) => sanitizeFriendCode(e.friendCode, e.profileId) === code);

      if (cloudMatch) {
        return persistFriendProfile({
          profileId: cloudMatch.profileId,
          friendCode: code,
          displayName: cloudMatch.displayName,
          avatarId: cloudMatch.avatarId,
          weeklyPoints: cloudMatch.weekKey === currentWeekKey ? cloudMatch.weeklyPoints : 0,
          totalPoints: cloudMatch.totalPoints,
          masteredCount: cloudMatch.masteredCount,
          bestStreak: cloudMatch.bestStreak,
          weekKey: cloudMatch.weekKey,
          addedAtMs: Date.now(),
        });
      }

      // 2. Check other local profiles on this device
      const localMatch = profiles.find(
        (p) =>
          p.profileId !== activeProfile.profileId &&
          sanitizeFriendCode(p.friendCode, p.profileId) === code
      );
      if (localMatch) {
        return persistFriendProfile({
          profileId: localMatch.profileId,
          friendCode: code,
          displayName: localMatch.displayName,
          avatarId: localMatch.avatarId,
          weeklyPoints: localMatch.weeklyPoints,
          totalPoints: localMatch.totalPoints,
          masteredCount: localMatch.masteredCount,
          bestStreak: localMatch.bestStreak,
          weekKey: localMatch.currentWeekKey,
          addedAtMs: Date.now(),
        });
      }

      return {
        ok: false,
        error: 'រកមិនឃើញកូដនេះទេ។ សូមប្រើកាមេរ៉ាស្កេន QR របស់មិត្តភក្តិផ្ទាល់!',
      };
    },
    [activeProfile, cloudLeaderboard, currentWeekKey, profiles, persistFriendProfile]
  );

  const addFriendFromQr = useCallback(
    async (rawPayload: string): Promise<AddFriendResult> => {
      const parsed = parseFriendQrPayload(rawPayload);
      if (parsed) {
        return persistFriendProfile(parsed);
      }

      const plainCode = extractPlainFriendCode(rawPayload);
      if (plainCode) {
        return addFriendByCode(plainCode);
      }

      return { ok: false, error: 'QR នេះមិនមែនជាកូដមិត្តភក្តិ TimesPop ទេ។' };
    },
    [persistFriendProfile, addFriendByCode]
  );

  const removeFriend = useCallback(
    async (friendProfileId: string) => {
      setLocalFriendsMap((prev) => ({
        ...prev,
        [activeProfile.profileId]: (prev[activeProfile.profileId] || []).filter(
          (f) => f.profileId !== friendProfileId
        ),
      }));

      const nextFriendIds = (activeProfile.friendIds || []).filter((id) => id !== friendProfileId);
      const updatedProfile: StudentProfile = {
        ...activeProfile,
        friendCode: sanitizeFriendCode(activeProfile.friendCode, activeProfile.profileId),
        friendIds: nextFriendIds,
        updatedAtMs: Date.now(),
      };

      if (user) {
        setCloudProfiles((prev) =>
          prev.map((p) => (p.profileId === updatedProfile.profileId ? updatedProfile : p))
        );
        try {
          await syncCloudProfileAndSession(user.uid, updatedProfile, null);
        } catch {
          // Local removal already applied
        }
      } else {
        setLocalProfiles((prev) =>
          prev.map((p) => (p.profileId === updatedProfile.profileId ? updatedProfile : p))
        );
      }
    },
    [activeProfile, user]
  );

  // Auto-accept friend QR invite links opened via phone camera or shared link (?tp_friend=...)
  useEffect(() => {
    // Adding a friend saves the whole kid, so wait for the right kid with the early results counted
    if (!kidsReady || earlyResultsRef.current.length > 0 || urlInviteHandledRef.current) return;
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.has('tp_friend')) return;
      urlInviteHandledRef.current = true;
      const fullHref = window.location.href;
      url.searchParams.delete('tp_friend');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      void addFriendFromQr(fullHref);
    } catch {
      // Ignore invalid URL environments
    }
  }, [kidsReady, addFriendFromQr]);

  const computeProjectedWeeklyRank = useCallback(
    (profileId: string, newWeeklyPoints: number): number | null => {
      // Before the ranking is loaded everybody would be number 1, and win a trophy for it
      if (user && !rankingLoaded) return null;
      const currentWeekRows = leaderboardEntries
        .filter((e) => e.weekKey === currentWeekKey && e.profileId !== profileId)
        .map((e) => e.weeklyPoints);
      currentWeekRows.push(newWeeklyPoints);
      currentWeekRows.sort((a, b) => b - a);
      return currentWeekRows.indexOf(newWeeklyPoints) + 1;
    },
    [leaderboardEntries, currentWeekKey, user, rankingLoaded]
  );

  const countFlashcard = useCallback(
    (kid: StudentProfile, factKey: string, known: boolean): StudentProfile => {
      const base = normalizeWeekRollover(kid, currentWeekKey);
      const nextMastery = applyFactAttempt(base.factMastery, factKey, known);
      const masteredCount = countMasteredFacts(nextMastery);
      const earnedPts = known ? 10 : 2;
      const nextWeeklyPoints = base.weeklyPoints + earnedPts;

      const candidate: StudentProfile = {
        ...base,
        factMastery: nextMastery,
        masteredCount,
        totalPoints: base.totalPoints + earnedPts,
        weeklyPoints: nextWeeklyPoints,
        totalAnswered: base.totalAnswered + 1,
        totalCorrect: base.totalCorrect + (known ? 1 : 0),
        updatedAtMs: Date.now(),
      };

      const projectedRank = computeProjectedWeeklyRank(candidate.profileId, nextWeeklyPoints);
      const rewards = evaluateProfileRewards(candidate, projectedRank);
      const finalProfile: StudentProfile = {
        ...candidate,
        unlockedAvatars: rewards.unlockedAvatars,
        earnedBadges: rewards.earnedBadges,
        weeklyTrophies: rewards.weeklyTrophies,
      };

      queueNotifications(rewards.newlyUnlocked);

      if (user) {
        setCloudProfiles((prev) =>
          prev.map((p) => (p.profileId === finalProfile.profileId ? finalProfile : p))
        );
        // Not awaited, so a slow connection never makes a kid wait
        syncCloudProfileAndSession(user.uid, finalProfile, null).catch((err) =>
          setSyncError(err instanceof Error ? err.message : 'Could not sync study progress.')
        );
      } else {
        setLocalProfiles((prev) =>
          prev.map((p) => (p.profileId === finalProfile.profileId ? finalProfile : p))
        );
      }

      return finalProfile;
    },
    [currentWeekKey, computeProjectedWeeklyRank, queueNotifications, user]
  );

  const countRound = useCallback(
    (kid: StudentProfile, payload: CompletedRoundPayload) => {
      const base = normalizeWeekRollover(kid, currentWeekKey);
      let nextMastery = base.factMastery;
      for (const item of payload.factResults) {
        nextMastery = applyFactAttempt(nextMastery, item.key, item.correct);
      }

      const masteredCount = countMasteredFacts(nextMastery);
      const nextWeeklyPoints = base.weeklyPoints + payload.score;
      const candidate: StudentProfile = {
        ...base,
        factMastery: nextMastery,
        masteredCount,
        totalPoints: base.totalPoints + payload.score,
        weeklyPoints: nextWeeklyPoints,
        bestStreak: Math.max(base.bestStreak, payload.bestStreak),
        gamesPlayed: base.gamesPlayed + 1,
        totalAnswered: base.totalAnswered + payload.totalCount,
        totalCorrect: base.totalCorrect + payload.correctCount,
        updatedAtMs: Date.now(),
      };

      const projectedRank = computeProjectedWeeklyRank(candidate.profileId, nextWeeklyPoints);
      const rewards = evaluateProfileRewards(candidate, projectedRank);
      const finalProfile: StudentProfile = {
        ...candidate,
        unlockedAvatars: rewards.unlockedAvatars,
        earnedBadges: rewards.earnedBadges,
        weeklyTrophies: rewards.weeklyTrophies,
      };

      const newSession: GameSession = {
        sessionId: sanitizeId(
          `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          64
        ),
        ownerUid: user?.uid || 'local',
        profileId: finalProfile.profileId,
        mode: payload.mode,
        tableScope: payload.tableScope,
        score: payload.score,
        correctCount: payload.correctCount,
        totalCount: Math.max(1, payload.totalCount),
        bestStreak: payload.bestStreak,
        durationSec: payload.durationSec,
        weekKey: currentWeekKey,
        createdAtMs: Date.now(),
      };

      queueNotifications(rewards.newlyUnlocked);

      if (user) {
        setCloudProfiles((prev) =>
          prev.map((p) => (p.profileId === finalProfile.profileId ? finalProfile : p))
        );
        setCloudSessions((prev) => [newSession, ...prev].slice(0, 60));
        // Not awaited, so a slow connection never makes a kid wait
        syncCloudProfileAndSession(user.uid, finalProfile, newSession).catch((err) =>
          setSyncError(err instanceof Error ? err.message : 'Could not sync game result.')
        );
      } else {
        setLocalProfiles((prev) =>
          prev.map((p) => (p.profileId === finalProfile.profileId ? finalProfile : p))
        );
        setLocalSessions((prev) => [newSession, ...prev].slice(0, 60));
      }

      return { kid: finalProfile, newlyUnlocked: rewards.newlyUnlocked };
    },
    [currentWeekKey, computeProjectedWeeklyRank, queueNotifications, user]
  );

  const recordFlashcardAttempt = useCallback(
    (factKey: string, known: boolean) => {
      if (kidsReady) countFlashcard(activeProfile, factKey, known);
      else earlyResultsRef.current.push({ factKey, known });
    },
    [activeProfile, kidsReady, countFlashcard]
  );

  const recordCompletedRound = useCallback(
    (payload: CompletedRoundPayload): UnlockNotification[] => {
      if (kidsReady) return countRound(activeProfile, payload).newlyUnlocked;
      earlyResultsRef.current.push(payload);
      return [];
    },
    [activeProfile, kidsReady, countRound]
  );

  useEffect(() => {
    if (!kidsReady) return;
    // Each result starts from the points of the one before
    let kid = activeProfile;
    for (const result of earlyResultsRef.current.splice(0)) {
      kid =
        'known' in result
          ? countFlashcard(kid, result.factKey, result.known)
          : countRound(kid, result).kid;
    }
  }, [kidsReady, activeProfile, countFlashcard, countRound]);

  const clearSyncError = useCallback(() => setSyncError(null), []);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      isGoogleUser,
      authReady,
      kidsReady,
      isSyncing,
      syncError,
      clearSyncError,
      currentWeekKey,
      profiles,
      activeProfile,
      friends,
      playerSetupDone,
      markPlayerSetupDone,
      sessions,
      leaderboardEntries,
      muted,
      volume,
      soundTheme,
      toggleMuted,
      updateVolume,
      updateSoundTheme,
      notifications,
      dismissNotification,
      signInCloud,
      signOutCloud,
      selectProfile,
      createStudentProfile,
      updateStudentIdentity,
      deleteStudentProfile,
      addFriendFromQr,
      addFriendByCode,
      removeFriend,
      recordFlashcardAttempt,
      recordCompletedRound,
    }),
    [
      user,
      isGoogleUser,
      authReady,
      kidsReady,
      isSyncing,
      syncError,
      clearSyncError,
      currentWeekKey,
      profiles,
      activeProfile,
      friends,
      playerSetupDone,
      markPlayerSetupDone,
      sessions,
      leaderboardEntries,
      muted,
      volume,
      soundTheme,
      toggleMuted,
      updateVolume,
      updateSoundTheme,
      notifications,
      dismissNotification,
      signInCloud,
      signOutCloud,
      selectProfile,
      createStudentProfile,
      updateStudentIdentity,
      deleteStudentProfile,
      addFriendFromQr,
      addFriendByCode,
      removeFriend,
      recordFlashcardAttempt,
      recordCompletedRound,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
