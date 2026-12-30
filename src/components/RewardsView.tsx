import React, { useState } from 'react';
import { Award, Check, Lock, Star, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AVATAR_CATALOG,
  BADGE_CATALOG,
  TROPHY_CUP_IMAGE,
  WEEKLY_TROPHY_TIERS,
} from '../lib/rewardsCatalog';
import { AvatarBadge } from './AvatarBadge';
import { PiggyBank } from './PiggyBank';

export function RewardsView({ onOpenParents }: { onOpenParents: () => void }) {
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
    <div className="space-y-7">
      {/* Compact Icon-First Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1
          className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          រង្វាន់
        </h1>
        <div className="flex items-center gap-4 text-sm font-bold text-slate-700 tabular-nums">
          <span className="inline-flex items-center gap-1 text-amber-600">
            <Trophy className="w-4 h-4" />
            {activeProfile.weeklyTrophies.length}
          </span>
          <span className="inline-flex items-center gap-1 text-rose-600">
            <Award className="w-4 h-4" />
            {activeProfile.earnedBadges.length}/{BADGE_CATALOG.length}
          </span>
          <span className="inline-flex items-center gap-1 text-sky-600">
            <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
            {activeProfile.unlockedAvatars.length}/{AVATAR_CATALOG.length}
          </span>
        </div>
      </div>

      <PiggyBank onOpenParents={onOpenParents} />

      {/* Shelf 1: Mascot Avatars First (kids love picking animals!) */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-extrabold text-slate-900">
          រូបតំណាង
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {AVATAR_CATALOG.map((avatar) => {
            const isUnlocked = activeProfile.unlockedAvatars.includes(avatar.id);
            const isEquipped = activeProfile.avatarId === avatar.id;
            return (
              <div
                key={avatar.id}
                className={`bg-white border-2 rounded-3xl p-4 flex flex-col items-center text-center justify-between gap-3 ${
                  isEquipped
                    ? 'border-sky-400 bg-sky-50/50'
                    : isUnlocked
                      ? 'border-sky-100'
                      : 'border-slate-200 opacity-75'
                }`}
              >
                <div className={isUnlocked ? '' : 'grayscale opacity-55'}>
                  <AvatarBadge avatarId={avatar.id} size="lg" />
                </div>

                <div>
                  <div className="font-display font-extrabold text-base text-slate-900">
                    {avatar.name}
                  </div>
                  {!isUnlocked && (
                    <div className="text-[11px] font-bold text-slate-500 mt-0.5">
                      {avatar.unlockRequirement}
                    </div>
                  )}
                </div>

                {isEquipped ? (
                  <span className="min-h-[40px] inline-flex items-center gap-1 text-sm font-extrabold text-sky-600">
                    <Check className="w-5 h-5 stroke-[3]" />
                    កំពុងប្រើ
                  </span>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    disabled={equippingId === avatar.id}
                    onClick={() => handleEquipAvatar(avatar.id)}
                    className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-sky-500 border-b-4 border-sky-700 text-white font-display text-sm font-extrabold hover:bg-sky-600 active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    {equippingId === avatar.id ? '…' : 'ប្រើ'}
                  </button>
                ) : (
                  <span className="min-h-[40px] inline-flex items-center gap-1 text-xs font-bold text-slate-400">
                    <Lock className="w-4 h-4" />
                    ជាប់សោ
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Shelf 2: Weekly Trophies */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            ពានសប្តាហ៍
          </h2>
          <span className="inline-flex items-center gap-1 font-mono text-sm font-extrabold text-sky-600 tabular-nums">
            <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
            {activeProfile.weeklyPoints}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {WEEKLY_TROPHY_TIERS.map((tier) => {
            const currentKey = `${currentWeekKey}_${tier.tierId}`;
            const earnedThisWeek = activeProfile.weeklyTrophies.includes(currentKey);
            const progressPct = tier.minWeeklyPoints
              ? Math.min(100, Math.round((activeProfile.weeklyPoints / tier.minWeeklyPoints) * 100))
              : earnedThisWeek
                ? 100
                : 0;

            return (
              <div
                key={tier.tierId}
                className={`bg-white border-2 rounded-3xl p-4 flex flex-col justify-between space-y-3 ${
                  earnedThisWeek ? 'border-amber-300 bg-amber-50/40' : 'border-sky-100'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className={`w-14 h-14 rounded-2xl border-2 flex items-center justify-center shrink-0 overflow-hidden ${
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
                      <Trophy className="w-7 h-7" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-extrabold text-base text-slate-900 truncate">
                      {tier.name}
                    </div>
                    <div className="text-xs font-bold text-slate-500">
                      {tier.minWeeklyPoints ? `${tier.minWeeklyPoints} ពិន្ទុ` : 'កំពូល 3'}
                    </div>
                  </div>
                </div>

                <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      earnedThisWeek ? 'bg-amber-400' : 'bg-sky-500'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Shelf 3: Collectible Badges */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-extrabold text-slate-900">
          មេដាយ
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {BADGE_CATALOG.map((badge) => {
            const earned = activeProfile.earnedBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`bg-white border-2 rounded-3xl p-4 flex flex-col items-center text-center gap-2 ${
                  earned ? 'border-emerald-300 bg-emerald-50/30' : 'border-slate-200 opacity-70'
                }`}
              >
                <div
                  className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center ${
                    earned ? badge.accentClass : 'bg-slate-100 border-slate-200 text-slate-400'
                  }`}
                >
                  {earned ? <Award className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
                </div>
                <div className="font-display font-extrabold text-sm text-slate-900">
                  {badge.name}
                </div>
                <div className="text-[11px] font-bold text-slate-500 leading-tight">
                  {badge.description}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
