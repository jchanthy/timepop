export type NavTab = 'study' | 'games' | 'progress' | 'leaderboard' | 'rewards';

export type GameMode =
  | 'flashcards'
  | 'speed_quiz'
  | 'memory_match'
  | 'streak_challenge'
  | 'number_drop';

export type TableScope =
  | 'all'
  | 'easy'
  | 'tricky'
  | 'weak'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9';

export interface MultiplicationFact {
  key: string; // e.g., "7x8"
  a: number; // 2..9
  b: number; // 1..9
  product: number; // 2..81
}

/**
 * Compact mastery record per multiplication fact stored in StudentProfile.factMastery.
 * a = total attempts, c = total correct, s = consecutive correct streak, l = mastery level (0=New, 1=Learning, 2=Mastered)
 */
export interface FactMasteryEntry {
  a: number;
  c: number;
  s: number;
  l: 0 | 1 | 2;
}

export type FactMasteryMap = Record<string, FactMasteryEntry>;

export interface StudentProfile {
  profileId: string;
  ownerUid: string;
  displayName: string;
  avatarId: string;
  unlockedAvatars: string[];
  earnedBadges: string[];
  weeklyTrophies: string[];
  friendCode?: string;
  friendIds?: string[];
  totalPoints: number;
  weeklyPoints: number;
  currentWeekKey: string;
  bestStreak: number;
  gamesPlayed: number;
  totalCorrect: number;
  totalAnswered: number;
  masteredCount: number;
  factMastery: FactMasteryMap;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface FriendProfile {
  profileId: string;
  friendCode: string;
  displayName: string;
  avatarId: string;
  weeklyPoints: number;
  totalPoints: number;
  masteredCount: number;
  bestStreak: number;
  weekKey: string;
  addedAtMs: number;
}

export interface GameSession {
  sessionId: string;
  ownerUid: string;
  profileId: string;
  mode: GameMode;
  tableScope: TableScope;
  score: number;
  correctCount: number;
  totalCount: number;
  bestStreak: number;
  durationSec: number;
  weekKey: string;
  createdAtMs: number;
}

export interface WeeklyLeaderboardEntry {
  entryId: string;
  ownerUid: string;
  profileId: string;
  displayName: string;
  avatarId: string;
  friendCode?: string;
  weekKey: string;
  weeklyPoints: number;
  totalPoints: number;
  bestStreak: number;
  masteredCount: number;
  accuracyPct: number;
  gamesPlayed: number;
  badgeCount: number;
  isPublic: boolean;
  updatedAtMs?: number;
}

export interface RoundFactResult {
  key: string;
  correct: boolean;
}

export interface CompletedRoundPayload {
  mode: GameMode;
  tableScope: TableScope;
  score: number;
  correctCount: number;
  totalCount: number;
  bestStreak: number;
  durationSec: number;
  factResults: RoundFactResult[];
}

export interface UnlockNotification {
  id: string;
  kind: 'badge' | 'avatar' | 'trophy' | 'friend';
  title: string;
  subtitle: string;
}
