import { StudentProfile, UnlockNotification } from '../types';
import { getTableMasteryStats } from './mathData';

export const TROPHY_CUP_IMAGE = '/src/assets/images/weekly_trophy_cup_1795792019712.jpg';

export interface AvatarItem {
  id: string;
  name: string;
  image: string;
  ringStyle: string;
  fallbackBg: string;
  fallbackInitial: string;
  unlockRequirement: string;
  isStarter?: boolean;
  checkUnlock: (profile: StudentProfile) => boolean;
}

export interface BadgeItem {
  id: string;
  name: string;
  description: string;
  category: 'Study' | 'Games' | 'Mastery';
  accentClass: string;
  checkEarned: (profile: StudentProfile) => boolean;
}

export interface WeeklyTrophyTier {
  tierId: string;
  name: string;
  description: string;
  minWeeklyPoints?: number;
  maxRank?: number;
  medalColor: string;
}

export const AVATAR_CATALOG: AvatarItem[] = [
  {
    id: 'fox',
    name: 'Clever Fox',
    image: '/src/assets/images/avatar_fox_1795792017267.jpg',
    ringStyle: 'ring-blue-500/30',
    fallbackBg: 'bg-orange-100 text-orange-800',
    fallbackInitial: 'F',
    unlockRequirement: 'Starter mascot',
    isStarter: true,
    checkUnlock: () => true,
  },
  {
    id: 'owl',
    name: 'Wise Owl',
    image: '/src/assets/images/avatar_owl_1795792017271.jpg',
    ringStyle: 'ring-indigo-500/30',
    fallbackBg: 'bg-indigo-100 text-indigo-800',
    fallbackInitial: 'O',
    unlockRequirement: 'Starter mascot',
    isStarter: true,
    checkUnlock: () => true,
  },
  {
    id: 'panda',
    name: 'Peppy Panda',
    image: '/src/assets/images/avatar_panda_1795792017154.jpg',
    ringStyle: 'ring-emerald-500/40',
    fallbackBg: 'bg-emerald-100 text-emerald-800',
    fallbackInitial: 'P',
    unlockRequirement: 'Starter mascot',
    isStarter: true,
    checkUnlock: () => true,
  },
  {
    id: 'cat',
    name: 'Crowned Cat',
    image: '/src/assets/images/avatar_cat_1795792018705.jpg',
    ringStyle: 'ring-amber-500/50',
    fallbackBg: 'bg-amber-100 text-amber-800',
    fallbackInitial: 'C',
    unlockRequirement: 'Starter mascot',
    isStarter: true,
    checkUnlock: () => true,
  },
  {
    id: 'gold_fox',
    name: 'Honor Fox',
    image: '/src/assets/images/avatar_fox_1795792017267.jpg',
    ringStyle: 'ring-amber-500 ring-offset-2',
    fallbackBg: 'bg-amber-100 text-amber-900',
    fallbackInitial: 'HF',
    unlockRequirement: 'Earn 500 points in a single week',
    checkUnlock: (p) => p.weeklyPoints >= 500 || p.totalPoints >= 1000,
  },
  {
    id: 'grand_owl',
    name: 'Grandmaster Owl',
    image: '/src/assets/images/avatar_owl_1795792017271.jpg',
    ringStyle: 'ring-blue-600 ring-offset-2',
    fallbackBg: 'bg-blue-100 text-blue-900',
    fallbackInitial: 'GO',
    unlockRequirement: 'Master 36 of 72 facts (half the wall)',
    checkUnlock: (p) => p.masteredCount >= 36,
  },
];

export const BADGE_CATALOG: BadgeItem[] = [
  {
    id: 'first_steps',
    name: 'First Steps',
    description: 'Practice your first 5 multiplication facts.',
    category: 'Study',
    accentClass: 'text-blue-700 bg-blue-50 border-blue-200',
    checkEarned: (p) => p.totalAnswered >= 5,
  },
  {
    id: 'table_warmup',
    name: 'Warm-Up Ace',
    description: 'Master at least 18 facts across the 2×–5× tables.',
    category: 'Mastery',
    accentClass: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    checkEarned: (p) => {
      const count = [2, 3, 4, 5].reduce(
        (sum, t) => sum + getTableMasteryStats(p.factMastery, t).mastered,
        0
      );
      return count >= 18;
    },
  },
  {
    id: 'sevens_tamer',
    name: 'Seven Tamer',
    description: 'Master every fact in the 7× table (7×1 to 7×9).',
    category: 'Mastery',
    accentClass: 'text-amber-800 bg-amber-50 border-amber-200',
    checkEarned: (p) => getTableMasteryStats(p.factMastery, 7).mastered === 9,
  },
  {
    id: 'eights_explorer',
    name: 'Eight Explorer',
    description: 'Master every fact in the 8× table (8×1 to 8×9).',
    category: 'Mastery',
    accentClass: 'text-indigo-700 bg-indigo-50 border-indigo-200',
    checkEarned: (p) => getTableMasteryStats(p.factMastery, 8).mastered === 9,
  },
  {
    id: 'nines_ninja',
    name: 'Nine Ninja',
    description: 'Master every fact in the 9× table (9×1 to 9×9).',
    category: 'Mastery',
    accentClass: 'text-rose-700 bg-rose-50 border-rose-200',
    checkEarned: (p) => getTableMasteryStats(p.factMastery, 9).mastered === 9,
  },
  {
    id: 'streak_10',
    name: '10-Streak Spark',
    description: 'Answer 10 multiplication problems in a row without missing.',
    category: 'Games',
    accentClass: 'text-amber-700 bg-amber-50 border-amber-200',
    checkEarned: (p) => p.bestStreak >= 10,
  },
  {
    id: 'streak_25',
    name: '25-Streak Rocket',
    description: 'Build an unstoppable 25-answer streak.',
    category: 'Games',
    accentClass: 'text-orange-700 bg-orange-50 border-orange-200',
    checkEarned: (p) => p.bestStreak >= 25,
  },
  {
    id: 'game_regular',
    name: 'Classroom Regular',
    description: 'Complete 5 study rounds or math games.',
    category: 'Games',
    accentClass: 'text-sky-700 bg-sky-50 border-sky-200',
    checkEarned: (p) => p.gamesPlayed >= 5,
  },
  {
    id: 'halfway_hero',
    name: 'Halfway Hero',
    description: 'Master 36 of the 72 core multiplication facts.',
    category: 'Mastery',
    accentClass: 'text-teal-700 bg-teal-50 border-teal-200',
    checkEarned: (p) => p.masteredCount >= 36,
  },
  {
    id: 'grand_master',
    name: '72/72 Grand Master',
    description: 'Master every multiplication fact from 2×1=2 to 9×9=81.',
    category: 'Mastery',
    accentClass: 'text-amber-800 bg-amber-50 border-amber-300',
    checkEarned: (p) => p.masteredCount >= 72,
  },
];

export const WEEKLY_TROPHY_TIERS: WeeklyTrophyTier[] = [
  {
    tierId: 'rising',
    name: 'Weekly Rising Star',
    description: 'Earn 250 points in a single week.',
    minWeeklyPoints: 250,
    medalColor: 'text-sky-700 bg-sky-50 border-sky-200',
  },
  {
    tierId: 'achiever',
    name: 'Weekly High Achiever',
    description: 'Earn 750 points in a single week.',
    minWeeklyPoints: 750,
    medalColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  {
    tierId: 'supernova',
    name: 'Weekly Supernova',
    description: 'Earn 1,500 points in a single week.',
    minWeeklyPoints: 1500,
    medalColor: 'text-amber-800 bg-amber-50 border-amber-300',
  },
  {
    tierId: 'podium_top3',
    name: 'Weekly Podium Finisher',
    description: 'Reach Top 3 on the weekly leaderboard (min 150 pts).',
    maxRank: 3,
    minWeeklyPoints: 150,
    medalColor: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  },
  {
    tierId: 'podium_1',
    name: 'Weekly #1 Champion Cup',
    description: 'Hold #1 on the weekly leaderboard (min 200 pts).',
    maxRank: 1,
    minWeeklyPoints: 200,
    medalColor: 'text-amber-900 bg-amber-100/80 border-amber-300',
  },
];

export function getAvatarById(id: string): AvatarItem {
  return AVATAR_CATALOG.find((a) => a.id === id) ?? AVATAR_CATALOG[0];
}

export function evaluateProfileRewards(
  profile: StudentProfile,
  weeklyRank?: number | null
): {
  unlockedAvatars: string[];
  earnedBadges: string[];
  weeklyTrophies: string[];
  newlyUnlocked: UnlockNotification[];
} {
  const avatarSet = new Set(profile.unlockedAvatars);
  const badgeSet = new Set(profile.earnedBadges);
  const trophySet = new Set(profile.weeklyTrophies);
  const newlyUnlocked: UnlockNotification[] = [];

  for (const avatar of AVATAR_CATALOG) {
    if (!avatarSet.has(avatar.id) && avatar.checkUnlock(profile)) {
      avatarSet.add(avatar.id);
      newlyUnlocked.push({
        id: `avatar_${avatar.id}`,
        kind: 'avatar',
        title: `${avatar.name} Unlocked`,
        subtitle: 'Equip your new mascot in Rewards or Student Switcher.',
      });
    }
  }

  for (const badge of BADGE_CATALOG) {
    if (!badgeSet.has(badge.id) && badge.checkEarned(profile)) {
      badgeSet.add(badge.id);
      newlyUnlocked.push({
        id: `badge_${badge.id}`,
        kind: 'badge',
        title: `Badge Earned: ${badge.name}`,
        subtitle: badge.description,
      });
    }
  }

  for (const tier of WEEKLY_TROPHY_TIERS) {
    const trophyKey = `${profile.currentWeekKey}_${tier.tierId}`;
    if (trophySet.has(trophyKey)) continue;
    const meetsPoints =
      tier.minWeeklyPoints === undefined || profile.weeklyPoints >= tier.minWeeklyPoints;
    const meetsRank =
      tier.maxRank === undefined ||
      (typeof weeklyRank === 'number' && weeklyRank > 0 && weeklyRank <= tier.maxRank);

    if (meetsPoints && meetsRank) {
      trophySet.add(trophyKey);
      newlyUnlocked.push({
        id: `trophy_${trophyKey}`,
        kind: 'trophy',
        title: `Weekly Trophy: ${tier.name}`,
        subtitle: `Awarded for ${profile.currentWeekKey}.`,
      });
    }
  }

  return {
    unlockedAvatars: Array.from(avatarSet).slice(0, 12),
    earnedBadges: Array.from(badgeSet).slice(0, 24),
    weeklyTrophies: Array.from(trophySet).slice(-32),
    newlyUnlocked,
  };
}
