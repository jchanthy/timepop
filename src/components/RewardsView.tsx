import React, { useState } from 'react';
import { Award, Check, Lock, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AVATAR_CATALOG,
  BADGE_CATALOG,
  TROPHY_CUP_IMAGE,
  WEEKLY_TROPHY_TIERS,
} from '../lib/rewardsCatalog';
import { AvatarBadge } from './AvatarBadge';

export function RewardsView() {
  const { activeProfile, currentWeekKey, updateStudentIdentity } = useApp();
  const [equippingId, setEquippingId] = useState<string | null>(null);
  const [trophyImgError, setTrophyImgError] = useState(false);

  const handleEquipAvatar = async (avatarId: string) => {
    if (!activeProfile.unlockedAvatars.includes(avatarId)) return;
    setEquippingId(avatarId);
    try {
      await updateStudentIdentity(activeProfile.displayName, avatarId);
    } finally {
      setEquippingId(null);
    }
  };

  return (
    <div className="space-y-9">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Rewards & Trophy Case
          </h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600 mt-1.5 tabular-nums">
            <span>{activeProfile.weeklyTrophies.length} weekly trophies</span>
            <span aria-hidden="true">·</span>
            <span>
              {activeProfile.earnedBadges.length}/{BADGE_CATALOG.length} badges earned
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {activeProfile.unlockedAvatars.length}/{AVATAR_CATALOG.length} mascots unlocked
            </span>
          </div>
        </div>
      </div>

      {/* Shelf 1: Weekly Trophies */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              Weekly High-Achiever Trophies ({currentWeekKey})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Earned automatically when you hit weekly point milestones or hold a Top-3 podium rank.
            </p>
          </div>
          <span className="font-mono text-sm font-bold text-blue-700 tabular-nums">
            {activeProfile.weeklyPoints} pts this week
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {WEEKLY_TROPHY_TIERS.map((tier) => {
            const currentKey = `${currentWeekKey}_${tier.tierId}`;
            const earnedThisWeek = activeProfile.weeklyTrophies.includes(currentKey);
            const pastCount = activeProfile.weeklyTrophies.filter((t) =>
              t.endsWith(`_${tier.tierId}`)
            ).length;
            const progressPct = tier.minWeeklyPoints
              ? Math.min(100, Math.round((activeProfile.weeklyPoints / tier.minWeeklyPoints) * 100))
              : earnedThisWeek
                ? 100
                : 0;

            return (
              <div
                key={tier.tierId}
                className={`bg-white border rounded-2xl p-5 flex flex-col justify-between space-y-4 ${
                  earnedThisWeek ? 'border-amber-300 bg-amber-50/35' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 overflow-hidden ${
                      earnedThisWeek ? tier.medalColor : 'bg-slate-100 border-slate-200 text-slate-400'
                    }`}
                  >
                    {earnedThisWeek && tier.tierId === 'podium_1' && !trophyImgError ? (
                      <img
                        src={TROPHY_CUP_IMAGE}
                        alt={tier.name}
                        referrerPolicy="no-referrer"
                        onError={() => setTrophyImgError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Trophy className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base text-slate-900">
                      {tier.name}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {tier.description}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className={earnedThisWeek ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                      {earnedThisWeek ? 'Claimed this week ✓' : `${progressPct}% toward goal`}
                    </span>
                    {pastCount > 0 && (
                      <span className="font-mono text-amber-800 tabular-nums">
                        Won {pastCount}×
                      </span>
                    )}
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        earnedThisWeek ? 'bg-amber-500' : 'bg-blue-600'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Shelf 2: Unlockable Classroom Mascot Avatars */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Unlockable Classroom Mascots
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Equip any unlocked mascot to show it off on your flashcards and the live leaderboard.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {AVATAR_CATALOG.map((avatar) => {
            const isUnlocked = activeProfile.unlockedAvatars.includes(avatar.id);
            const isEquipped = activeProfile.avatarId === avatar.id;
            return (
              <div
                key={avatar.id}
                className={`bg-white border rounded-2xl p-5 flex items-center justify-between gap-4 ${
                  isEquipped
                    ? 'border-blue-400 bg-blue-50/40'
                    : isUnlocked
                      ? 'border-slate-200'
                      : 'border-slate-200 opacity-80'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={isUnlocked ? '' : 'grayscale opacity-60'}>
                    <AvatarBadge avatarId={avatar.id} size="md" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-bold text-base text-slate-900 truncate">
                      {avatar.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {avatar.unlockRequirement}
                    </div>
                  </div>
                </div>

                {isEquipped ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 whitespace-nowrap shrink-0">
                    <Check className="w-4 h-4" />
                    Equipped
                  </span>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    disabled={equippingId === avatar.id}
                    onClick={() => handleEquipAvatar(avatar.id)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {equippingId === avatar.id ? 'Saving…' : 'Equip'}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 whitespace-nowrap shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                    Locked
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Shelf 3: Collectible Mastery Badges */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">
            Collectible Mastery Badges
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Master tables 2× through 9× and build winning streaks to fill your badge collection.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BADGE_CATALOG.map((badge) => {
            const earned = activeProfile.earnedBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`bg-white border rounded-2xl p-5 flex items-start gap-3.5 ${
                  earned ? 'border-slate-300' : 'border-slate-200 opacity-75'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                    earned ? badge.accentClass : 'bg-slate-100 border-slate-200 text-slate-400'
                  }`}
                >
                  {earned ? <Award className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-sm text-slate-900">
                      {badge.name}
                    </span>
                    {earned && (
                      <span className="text-xs font-semibold text-emerald-700">Earned ✓</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {badge.description}
                  </p>
                  <div className="text-[11px] text-slate-400 mt-1.5">{badge.category}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
