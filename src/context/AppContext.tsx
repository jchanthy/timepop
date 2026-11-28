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
const ACTIVE_PROFILE_KEY = 'timespop_active_profile_id_v1';

const PLAYER_SETUP_DONE_KEY = 'timespop_player_setup_done_v1';
const STARTER_AVATARS = ['fox', 'owl', 'panda', 'cat'];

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
  return {
    profileId: profileId || `kid_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ownerUid,
    displayName: sanitizeDisplayName(displayName),
    avatarId: sanitizeAvatarId(avatarId),
    unlockedAvatars: [...STARTER_AVATARS],
    earnedBadges: [],
    weeklyTrophies: [],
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
      return parsed.map((p) => ({ ...p, unlockedAvatars: withStarterAvatars(p.unlockedAvatars) }));
    }
  } catch {
    // Fallback to starter profile
  }
  return [createDefaultProfile('Player 1', 'fox', 'local', 'kid_starter_1')];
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
  authReady: boolean;
  isSyncing: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  currentWeekKey: string;
  profiles: StudentProfile[];
  activeProfile: StudentProfile;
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
  recordFlashcardAttempt: (factKey: string, known: boolean) => Promise<void>;
  recordCompletedRound: (payload: CompletedRoundPayload) => Promise<UnlockNotification[]>;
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

  const [cloudProfiles, setCloudProfiles] = useState<StudentProfile[]>([]);
  const [cloudSessions, setCloudSessions] = useState<GameSession[]>([]);
  const [cloudLeaderboard, setCloudLeaderboard] = useState<WeeklyLeaderboardEntry[]>([]);
  const [cloudLoaded, setCloudLoaded] = useState(false);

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

  // Listen to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setCloudProfiles([]);
        setCloudSessions([]);
        setCloudLeaderboard([]);
        setCloudLoaded(false);
        migratedForUidRef.current = null;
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
      (snapshot) => {
        const list: StudentProfile[] = snapshot.docs.map((d) => {
          const data = d.data();
          const normalized = normalizeWeekRollover(
            {
              profileId: String(data.profileId || d.id),
              ownerUid: String(data.ownerUid || user.uid),
              displayName: String(data.displayName || 'Student'),
              avatarId: String(data.avatarId || 'fox'),
              unlockedAvatars: withStarterAvatars(
                Array.isArray(data.unlockedAvatars) ? data.unlockedAvatars : STARTER_AVATARS
              ),
              earnedBadges: Array.isArray(data.earnedBadges) ? data.earnedBadges : [],
              weeklyTrophies: Array.isArray(data.weeklyTrophies) ? data.weeklyTrophies : [],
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
          return {
            entryId: String(data.entryId || d.id),
            ownerUid: String(data.ownerUid || ''),
            profileId: String(data.profileId || ''),
            displayName: String(data.displayName || 'Student'),
            avatarId: String(data.avatarId || 'fox'),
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

  useEffect(() => {
    if (activeProfile?.profileId && activeProfile.profileId !== activeProfileId) {
      setActiveProfileId(activeProfile.profileId);
      try {
        window.localStorage.setItem(ACTIVE_PROFILE_KEY, activeProfile.profileId);
      } catch {
        // Ignore
      }
    }
  }, [activeProfile, activeProfileId]);

  const sessions = useMemo(() => {
    const source = user && cloudLoaded ? cloudSessions : localSessions;
    return source.filter((s) => s.profileId === activeProfile.profileId);
  }, [user, cloudLoaded, cloudSessions, localSessions, activeProfile.profileId]);

  // Build unified leaderboard entries (cloud entries when signed in; local classroom entries when guest)
  const leaderboardEntries = useMemo<WeeklyLeaderboardEntry[]>(() => {
    if (user && cloudLoaded) {
      return cloudLeaderboard;
    }
    return localProfiles.map((p) => {
      const accuracyPct =
        p.totalAnswered > 0 ? Math.round((p.totalCorrect / p.totalAnswered) * 100) : 0;
      return {
        entryId: `${p.currentWeekKey}_${p.profileId}`,
        ownerUid: p.ownerUid,
        profileId: p.profileId,
        displayName: p.displayName,
        avatarId: p.avatarId,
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
  }, [user, cloudLoaded, cloudLeaderboard, localProfiles]);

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
        try {
          await syncCloudProfileAndSession(user.uid, updated, null);
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Failed to update profile.');
        }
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

  const computeProjectedWeeklyRank = useCallback(
    (profileId: string, newWeeklyPoints: number): number => {
      const currentWeekRows = leaderboardEntries
        .filter((e) => e.weekKey === currentWeekKey && e.profileId !== profileId)
        .map((e) => e.weeklyPoints);
      currentWeekRows.push(newWeeklyPoints);
      currentWeekRows.sort((a, b) => b - a);
      return currentWeekRows.indexOf(newWeeklyPoints) + 1;
    },
    [leaderboardEntries, currentWeekKey]
  );

  const recordFlashcardAttempt = useCallback(
    async (factKey: string, known: boolean) => {
      const base = normalizeWeekRollover(activeProfile, currentWeekKey);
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
        try {
          await syncCloudProfileAndSession(user.uid, finalProfile, null);
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Could not sync study progress.');
        }
      } else {
        setLocalProfiles((prev) =>
          prev.map((p) => (p.profileId === finalProfile.profileId ? finalProfile : p))
        );
      }
    },
    [activeProfile, currentWeekKey, computeProjectedWeeklyRank, queueNotifications, user]
  );

  const recordCompletedRound = useCallback(
    async (payload: CompletedRoundPayload): Promise<UnlockNotification[]> => {
      const base = normalizeWeekRollover(activeProfile, currentWeekKey);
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
        try {
          await syncCloudProfileAndSession(user.uid, finalProfile, newSession);
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Could not sync game result.');
        }
      } else {
        setLocalProfiles((prev) =>
          prev.map((p) => (p.profileId === finalProfile.profileId ? finalProfile : p))
        );
        setLocalSessions((prev) => [newSession, ...prev].slice(0, 60));
      }

      return rewards.newlyUnlocked;
    },
    [activeProfile, currentWeekKey, computeProjectedWeeklyRank, queueNotifications, user]
  );

  const clearSyncError = useCallback(() => setSyncError(null), []);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      authReady,
      isSyncing,
      syncError,
      clearSyncError,
      currentWeekKey,
      profiles,
      activeProfile,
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
      recordFlashcardAttempt,
      recordCompletedRound,
    }),
    [
      user,
      authReady,
      isSyncing,
      syncError,
      clearSyncError,
      currentWeekKey,
      profiles,
      activeProfile,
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
