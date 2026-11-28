import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Clock,
  Cloud,
  Crown,
  Flame,
  Gamepad2,
  Medal,
  QrCode,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getWeekResetCountdown } from '../lib/mathData';
import { TROPHY_CUP_IMAGE } from '../lib/rewardsCatalog';
import { WeeklyLeaderboardEntry } from '../types';
import { AvatarBadge } from './AvatarBadge';
import { FriendsModalTab } from './FriendsQrModal';

interface LeaderboardViewProps {
  onPlayGames: () => void;
  onOpenFriends: (tab?: FriendsModalTab) => void;
}

export function LeaderboardView({ onPlayGames, onOpenFriends }: LeaderboardViewProps) {
  const {
    isGoogleUser,
    isSyncing,
    currentWeekKey,
    activeProfile,
    friends,
    leaderboardEntries,
    signInCloud,
  } = useApp();

  const [scope, setScope] = useState<'week' | 'friends' | 'all_time'>('week');
  const [countdown, setCountdown] = useState(() => getWeekResetCountdown());
  const [trophyImgError, setTrophyImgError] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getWeekResetCountdown()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const friendIdSet = useMemo(() => {
    const set = new Set<string>([activeProfile.profileId]);
    for (const f of friends) set.add(f.profileId);
    return set;
  }, [activeProfile.profileId, friends]);

  const rankedEntries = useMemo<WeeklyLeaderboardEntry[]>(() => {
    if (scope === 'friends') {
      return leaderboardEntries
        .filter((e) => e.weekKey === currentWeekKey && friendIdSet.has(e.profileId))
        .sort((a, b) => {
          if (b.weeklyPoints !== a.weeklyPoints) return b.weeklyPoints - a.weeklyPoints;
          if (b.masteredCount !== a.masteredCount) return b.masteredCount - a.masteredCount;
          return b.bestStreak - a.bestStreak;
        });
    }

    if (scope === 'week') {
      return leaderboardEntries
        .filter((e) => e.weekKey === currentWeekKey)
        .sort((a, b) => {
          if (b.weeklyPoints !== a.weeklyPoints) return b.weeklyPoints - a.weeklyPoints;
          if (b.masteredCount !== a.masteredCount) return b.masteredCount - a.masteredCount;
          return b.bestStreak - a.bestStreak;
        });
    }

    const byProfile = new Map<string, WeeklyLeaderboardEntry>();
    for (const entry of leaderboardEntries) {
      const existing = byProfile.get(entry.profileId);
      if (!existing || entry.totalPoints > existing.totalPoints) {
        byProfile.set(entry.profileId, entry);
      }
    }
    return Array.from(byProfile.values()).sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      return b.masteredCount - a.masteredCount;
    });
  }, [leaderboardEntries, scope, currentWeekKey, friendIdSet]);

  const myRankIndex = rankedEntries.findIndex((e) => e.profileId === activeProfile.profileId);
  const myRank = myRankIndex >= 0 ? myRankIndex + 1 : null;
  const topThree = rankedEntries.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1
            className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            អ្នកលេងកំពូល
          </h1>
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-700 tabular-nums">
            <Clock className="w-4 h-4 text-amber-500" />
            {countdown.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-2xl bg-amber-100/80 border border-amber-200">
            <button
              type="button"
              onClick={() => setScope('week')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'week'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-amber-900/70 hover:text-slate-900'
              }`}
            >
              សប្តាហ៍នេះ
            </button>
            <button
              type="button"
              onClick={() => setScope('friends')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'friends'
                  ? 'bg-white text-violet-700 shadow-xs'
                  : 'text-amber-900/70 hover:text-slate-900'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              មិត្ត ({friends.length})
            </button>
            <button
              type="button"
              onClick={() => setScope('all_time')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'all_time'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-amber-900/70 hover:text-slate-900'
              }`}
            >
              សរុប
            </button>
          </div>

          <button
            type="button"
            onClick={() => onOpenFriends('scan')}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-2xl bg-violet-500 border-b-4 border-violet-700 text-white font-display text-sm font-extrabold hover:bg-violet-600 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            ស្កេន QR មិត្ត
          </button>

          <button
            type="button"
            onClick={onPlayGames}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-sm font-extrabold hover:bg-emerald-600 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4" />
            លេង
          </button>
        </div>
      </div>

      {/* Add Friends via QR Banner (No Google Sign-In Required!) */}
      <div className="bg-white border-2 border-violet-200 rounded-3xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-violet-100 text-violet-600 flex items-center justify-center shrink-0">
            <QrCode className="w-6 h-6" />
          </div>
          <div>
            <div className="font-display text-base font-extrabold text-slate-900">
              បន្ថែមមិត្តភក្តិដោយ QR Code
            </div>
            <p className="text-xs font-semibold text-slate-600">
              ស្កេន QR គ្នាទៅវិញទៅមកដោយមិនបាច់ចូលគណនី Google
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={() => onOpenFriends('my_qr')}
            className="w-full sm:w-auto min-h-[50px] sm:min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-violet-500 border-b-4 border-violet-700 text-white font-display text-sm sm:text-base font-extrabold hover:bg-violet-600 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
          >
            <QrCode className="w-5 h-5 shrink-0" />
            QR ខ្ញុំ
          </button>
          <button
            type="button"
            onClick={() => onOpenFriends('scan')}
            className="w-full sm:w-auto min-h-[50px] sm:min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-sm sm:text-base font-extrabold hover:bg-emerald-600 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
          >
            <Camera className="w-5 h-5 shrink-0" />
            ស្កេន QR
          </button>
          {!isGoogleUser && (
            <button
              type="button"
              onClick={() => signInCloud()}
              className="col-span-2 sm:col-span-1 w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-2xl bg-sky-50 border-2 border-sky-200 text-sky-700 font-display text-xs font-extrabold hover:bg-sky-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5" />
              Google
            </button>
          )}
        </div>
      </div>

      {/* Top 3 Podium + Weekly Trophy Cup */}
      {topThree.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-8 bg-white border-2 border-amber-200 rounded-3xl p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl font-extrabold text-slate-900">
                កំពូលទាំង 3
              </h2>
              {myRank && (
                <span className="font-mono text-sm font-extrabold text-sky-600 tabular-nums">
                  អ្នក៖ #{myRank}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
              {[0, 1, 2].map((orderIdx) => {
                const entry = topThree[orderIdx];
                if (!entry) {
                  return (
                    <div
                      key={`empty_${orderIdx}`}
                      className={`rounded-2xl border-2 border-dashed border-sky-100 p-5 text-center font-mono text-sm font-bold text-slate-400 ${
                        orderIdx === 0
                          ? 'sm:order-2'
                          : orderIdx === 1
                            ? 'sm:order-1'
                            : 'sm:order-3'
                      }`}
                    >
                      #{orderIdx + 1}
                    </div>
                  );
                }

                const rank = orderIdx + 1;
                const isFirst = rank === 1;
                const isMe = entry.profileId === activeProfile.profileId;
                const pts = scope === 'all_time' ? entry.totalPoints : entry.weeklyPoints;

                return (
                  <div
                    key={entry.entryId}
                    className={`rounded-3xl border-2 p-4 sm:p-5 text-center flex flex-col items-center ${
                      isFirst
                        ? 'bg-amber-50 border-amber-300 sm:order-2 sm:py-7'
                        : rank === 2
                          ? 'bg-sky-50/70 border-sky-200 sm:order-1'
                          : 'bg-rose-50/60 border-rose-200 sm:order-3'
                    } ${isMe ? 'ring-2 ring-sky-500 ring-offset-2' : ''}`}
                  >
                    <div className="flex items-center gap-1 text-sm font-extrabold mb-2.5">
                      {isFirst ? (
                        <Crown className="w-5 h-5 text-amber-500 fill-amber-400" />
                      ) : (
                        <Medal className="w-4 h-4 text-sky-500" />
                      )}
                      <span className={isFirst ? 'text-amber-700' : 'text-slate-700'}>
                        #{rank}
                      </span>
                    </div>

                    <AvatarBadge avatarId={entry.avatarId} size={isFirst ? 'lg' : 'md'} />

                    <div className="font-display text-lg font-extrabold text-slate-900 mt-3 truncate max-w-full">
                      {entry.displayName}
                    </div>

                    <div className="inline-flex items-center gap-1 font-mono text-2xl font-extrabold text-sky-600 mt-1 tabular-nums">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                      {pts}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Weekly Trophy Cup Image Card */}
          <aside className="lg:col-span-4 bg-white border-2 border-amber-200 rounded-3xl p-5 flex flex-col justify-between text-center">
            <div>
              <div className="w-32 h-32 mx-auto rounded-3xl overflow-hidden border-2 border-amber-300 bg-amber-50 flex items-center justify-center mb-3">
                {!trophyImgError ? (
                  <img
                    src={TROPHY_CUP_IMAGE}
                    alt="Weekly Champion Trophy Cup"
                    referrerPolicy="no-referrer"
                    onError={() => setTrophyImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Trophy className="w-14 h-14 text-amber-500" />
                )}
              </div>
              <h3 className="font-display text-xl font-extrabold text-slate-900">
                ពានសប្តាហ៍
              </h3>
            </div>

            <div className="mt-4 pt-3 border-t border-amber-100 text-sm font-bold text-slate-700 space-y-2 tabular-nums">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-sky-500 fill-sky-400" />
                  ផ្កាយថ្មី
                </span>
                <span className="font-mono text-sky-700">250</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-emerald-500 fill-emerald-400" />
                  អ្នកពូកែ
                </span>
                <span className="font-mono text-emerald-700">750</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-500 fill-amber-400" />
                  ជើងឯក #1
                </span>
                <span className="font-mono text-amber-700">200+</span>
              </div>
            </div>
          </aside>
        </section>
      )}

      {/* Ranked List */}
      <section className="bg-white border-2 border-sky-100 rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-sky-100 flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            អ្នកលេងទាំងអស់
          </h2>
          <span className="text-xs font-mono font-bold text-slate-500 tabular-nums">
            {isSyncing ? '…' : rankedEntries.length}
          </span>
        </div>

        {rankedEntries.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <Trophy className="w-10 h-10 text-amber-400 mx-auto" />
            <div className="font-display text-lg font-extrabold text-slate-900">
              លេងដើម្បីចូលរួម!
            </div>
            <button
              type="button"
              onClick={onPlayGames}
              className="min-h-[48px] px-6 py-2.5 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-base font-extrabold hover:bg-emerald-600 transition-colors cursor-pointer"
            >
              លេង
            </button>
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-sky-50">
              {rankedEntries.map((entry, idx) => {
                const rank = idx + 1;
                const isMe = entry.profileId === activeProfile.profileId;
                const pts = scope === 'all_time' ? entry.totalPoints : entry.weeklyPoints;
                return (
                  <div
                    key={entry.entryId}
                    className={`p-4 flex items-center justify-between gap-3 ${
                      isMe ? 'bg-sky-50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 text-center font-mono text-sm font-extrabold tabular-nums shrink-0 ${
                          rank === 1 ? 'text-amber-600' : 'text-slate-500'
                        }`}
                      >
                        #{rank}
                      </span>
                      <AvatarBadge avatarId={entry.avatarId} size="sm" />
                      <div className="min-w-0">
                        <div className="font-display font-extrabold text-base text-slate-900 truncate">
                          {entry.displayName}
                        </div>
                        <div className="flex items-center gap-2.5 text-xs font-bold text-slate-500 tabular-nums mt-0.5">
                          <span className="inline-flex items-center gap-0.5 text-emerald-700">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                            {entry.masteredCount}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-orange-600">
                            <Flame className="w-3.5 h-3.5" />
                            {entry.bestStreak}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="font-mono text-lg font-extrabold text-sky-600 tabular-nums shrink-0">
                      {pts}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-sky-50/70 border-b border-sky-100 text-xs font-bold text-slate-500">
                    <th className="py-3 px-5 w-16">#</th>
                    <th className="py-3 px-4">ឈ្មោះ</th>
                    <th className="py-3 px-4 text-right">ពិន្ទុ</th>
                    <th className="py-3 px-4 text-right">ផ្កាយ</th>
                    <th className="py-3 px-5 text-right">ជាប់គ្នា</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-50">
                  {rankedEntries.map((entry, idx) => {
                    const rank = idx + 1;
                    const isMe = entry.profileId === activeProfile.profileId;
                    const pts = scope === 'all_time' ? entry.totalPoints : entry.weeklyPoints;
                    return (
                      <tr
                        key={entry.entryId}
                        className={isMe ? 'bg-sky-50/80' : 'hover:bg-sky-50/40'}
                      >
                        <td className="py-3.5 px-5 font-mono font-extrabold text-slate-600 tabular-nums">
                          #{rank}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <AvatarBadge avatarId={entry.avatarId} size="sm" />
                            <span className="font-display font-extrabold text-base text-slate-900 truncate">
                              {entry.displayName}
                            </span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-extrabold text-sky-600 tabular-nums">
                          {pts}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700 tabular-nums">
                          {entry.masteredCount}/72
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono text-orange-600 font-extrabold tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Flame className="w-4 h-4 fill-amber-400" />
                            {entry.bestStreak}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
