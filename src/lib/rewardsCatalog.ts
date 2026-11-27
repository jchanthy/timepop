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
    name: 'កញ្ជ្រោងឆ្លាត',
    image: '/src/assets/images/avatar_fox_1795792017267.jpg',
    ringStyle: 'ring-blue-500/30',
    fallbackBg: 'bg-orange-100 text-orange-800',
    fallbackInitial: 'ក',
    unlockRequirement: 'រូបចាប់ផ្តើម',
    isStarter: true,
    checkUnlock: () => true,
  },
  {
    id: 'owl',
    name: 'ទីទុយវៃឆ្លាត',
    image: '/src/assets/images/avatar_owl_1795792017271.jpg',
    ringStyle: 'ring-indigo-500/30',
    fallbackBg: 'bg-indigo-100 text-indigo-800',
    fallbackInitial: 'ទ',
    unlockRequirement: 'រូបចាប់ផ្តើម',
    isStarter: true,
    checkUnlock: () => true,
  },
  {
    id: 'panda',
    name: 'ខ្លាឃ្មុំផេនដា',
    image: '/src/assets/images/avatar_panda_1795792017154.jpg',
    ringStyle: 'ring-emerald-500/40',
    fallbackBg: 'bg-emerald-100 text-emerald-800',
    fallbackInitial: 'ផ',
    unlockRequirement: 'រូបចាប់ផ្តើម',
    isStarter: true,
    checkUnlock: () => true,
  },
  {
    id: 'cat',
    name: 'ឆ្មាមកុដ',
    image: '/src/assets/images/avatar_cat_1795792018705.jpg',
    ringStyle: 'ring-amber-500/50',
    fallbackBg: 'bg-amber-100 text-amber-800',
    fallbackInitial: 'ឆ',
    unlockRequirement: 'រូបចាប់ផ្តើម',
    isStarter: true,
    checkUnlock: () => true,
  },
  {
    id: 'gold_fox',
    name: 'កញ្ជ្រោងមាស',
    image: '/src/assets/images/avatar_fox_1795792017267.jpg',
    ringStyle: 'ring-amber-500 ring-offset-2',
    fallbackBg: 'bg-amber-100 text-amber-900',
    fallbackInitial: 'ម',
    unlockRequirement: '500 ពិន្ទុ / សប្តាហ៍',
    checkUnlock: (p) => p.weeklyPoints >= 500 || p.totalPoints >= 1000,
  },
  {
    id: 'grand_owl',
    name: 'ទីទុយកំពូល',
    image: '/src/assets/images/avatar_owl_1795792017271.jpg',
    ringStyle: 'ring-blue-600 ring-offset-2',
    fallbackBg: 'bg-blue-100 text-blue-900',
    fallbackInitial: 'ព',
    unlockRequirement: 'ចេះ 36/72',
    checkUnlock: (p) => p.masteredCount >= 36,
  },
];

export const BADGE_CATALOG: BadgeItem[] = [
  {
    id: 'first_steps',
    name: 'ជំហានដំបូង',
    description: 'ឆ្លើយ 5 លំហាត់ដំបូង',
    category: 'Study',
    accentClass: 'text-blue-700 bg-blue-50 border-blue-200',
    checkEarned: (p) => p.totalAnswered >= 5,
  },
  {
    id: 'table_warmup',
    name: 'ពូកែ 2×–5×',
    description: 'ចេះ 18 លំហាត់ (2×–5×)',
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
    name: 'ម្ចាស់មេគុណ 7×',
    description: 'ចេះមេគុណ 7× ទាំងអស់',
    category: 'Mastery',
    accentClass: 'text-amber-800 bg-amber-50 border-amber-200',
    checkEarned: (p) => getTableMasteryStats(p.factMastery, 7).mastered === 9,
  },
  {
    id: 'eights_explorer',
    name: 'ម្ចាស់មេគុណ 8×',
    description: 'ចេះមេគុណ 8× ទាំងអស់',
    category: 'Mastery',
    accentClass: 'text-indigo-700 bg-indigo-50 border-indigo-200',
    checkEarned: (p) => getTableMasteryStats(p.factMastery, 8).mastered === 9,
  },
  {
    id: 'nines_ninja',
    name: 'ម្ចាស់មេគុណ 9×',
    description: 'ចេះមេគុណ 9× ទាំងអស់',
    category: 'Mastery',
    accentClass: 'text-rose-700 bg-rose-50 border-rose-200',
    checkEarned: (p) => getTableMasteryStats(p.factMastery, 9).mastered === 9,
  },
  {
    id: 'streak_10',
    name: 'ជាប់គ្នា 10 ដង',
    description: 'ឆ្លើយត្រូវ 10 ដងជាប់គ្នា',
    category: 'Games',
    accentClass: 'text-amber-700 bg-amber-50 border-amber-200',
    checkEarned: (p) => p.bestStreak >= 10,
  },
  {
    id: 'streak_25',
    name: 'ជាប់គ្នា 25 ដង',
    description: 'ឆ្លើយត្រូវ 25 ដងជាប់គ្នា',
    category: 'Games',
    accentClass: 'text-orange-700 bg-orange-50 border-orange-200',
    checkEarned: (p) => p.bestStreak >= 25,
  },
  {
    id: 'game_regular',
    name: 'អ្នកលេងឧស្សាហ៍',
    description: 'លេងបាន 5 ជុំ',
    category: 'Games',
    accentClass: 'text-sky-700 bg-sky-50 border-sky-200',
    checkEarned: (p) => p.gamesPlayed >= 5,
  },
  {
    id: 'halfway_hero',
    name: 'ពាក់កណ្តាលផ្លូវ',
    description: 'ចេះ 36/72 លំហាត់',
    category: 'Mastery',
    accentClass: 'text-teal-700 bg-teal-50 border-teal-200',
    checkEarned: (p) => p.masteredCount >= 36,
  },
  {
    id: 'grand_master',
    name: 'កំពូល 72/72',
    description: 'ចេះទាំងអស់ 2×1 – 9×9',
    category: 'Mastery',
    accentClass: 'text-amber-800 bg-amber-50 border-amber-300',
    checkEarned: (p) => p.masteredCount >= 72,
  },
];

export const WEEKLY_TROPHY_TIERS: WeeklyTrophyTier[] = [
  {
    tierId: 'rising',
    name: 'ផ្កាយថ្មី',
    description: '250 ពិន្ទុ / សប្តាហ៍',
    minWeeklyPoints: 250,
    medalColor: 'text-sky-700 bg-sky-50 border-sky-200',
  },
  {
    tierId: 'achiever',
    name: 'អ្នកពូកែ',
    description: '750 ពិន្ទុ / សប្តាហ៍',
    minWeeklyPoints: 750,
    medalColor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
  {
    tierId: 'supernova',
    name: 'ផ្កាយមាស',
    description: '1,500 ពិន្ទុ / សប្តាហ៍',
    minWeeklyPoints: 1500,
    medalColor: 'text-amber-800 bg-amber-50 border-amber-300',
  },
  {
    tierId: 'podium_top3',
    name: 'កំពូលទាំង 3',
    description: 'ជាប់លេខ 1–3',
    maxRank: 3,
    minWeeklyPoints: 150,
    medalColor: 'text-indigo-700 bg-indigo-50 border-indigo-200',
  },
  {
    tierId: 'podium_1',
    name: 'ជើងឯកលេខ #1',
    description: 'ជាប់លេខ #1 សប្តាហ៍នេះ',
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
        title: `បើកបាន៖ ${avatar.name}`,
        subtitle: 'រូបតំណាងថ្មី!',
      });
    }
  }

  for (const badge of BADGE_CATALOG) {
    if (!badgeSet.has(badge.id) && badge.checkEarned(profile)) {
      badgeSet.add(badge.id);
      newlyUnlocked.push({
        id: `badge_${badge.id}`,
        kind: 'badge',
        title: `មេដាយ៖ ${badge.name}`,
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
        title: `ពានសប្តាហ៍៖ ${tier.name}`,
        subtitle: tier.description,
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
