import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Cloud, Crown, Flame, Gamepad2, Medal, Trophy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getWeekResetCountdown } from '../lib/mathData';
import { TROPHY_CUP_IMAGE } from '../lib/rewardsCatalog';
import { WeeklyLeaderboardEntry } from '../types';
import { AvatarBadge } from './AvatarBadge';

interface LeaderboardViewProps {
  onPlayGames: () => void;
}

export function LeaderboardView({ onPlayGames }: LeaderboardViewProps) {
  const {
    user,
    isSyncing,
    currentWeekKey,
    activeProfile,
    leaderboardEntries,
    signInCloud,
  } = useApp();

  const [scope, setScope] = useState<'week' | 'all_time'>('week');
  const [countdown, setCountdown] = useState(() => getWeekResetCountdown());
  const [trophyImgError, setTrophyImgError] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getWeekResetCountdown()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const rankedEntries = useMemo<WeeklyLeaderboardEntry[]>(() => {
    if (scope === 'week') {
      return leaderboardEntries
        .filter((e) => e.weekKey === currentWeekKey)
        .sort((a, b) => {
          if (b.weeklyPoints !== a.weeklyPoints) return b.weeklyPoints - a.weeklyPoints;
          if (b.masteredCount !== a.masteredCount) return b.masteredCount - a.masteredCount;
          return b.bestStreak - a.bestStreak;
        });
    }

    // All-Time: deduplicate by profileId keeping highest totalPoints snapshot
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
  }, [leaderboardEntries, scope, currentWeekKey]);

  const myRankIndex = rankedEntries.findIndex((e) => e.profileId === activeProfile.profileId);
  const myRank = myRankIndex >= 0 ? myRankIndex + 1 : null;
  const pointsToNextRank = useMemo(() => {
    if (myRankIndex <= 0) return 0;
    const above = rankedEntries[myRankIndex - 1];
    const mine = rankedEntries[myRankIndex];
    if (!above || !mine) return 0;
    const diff =
      scope === 'week'
        ? above.weeklyPoints - mine.weeklyPoints
        : above.totalPoints - mine.totalPoints;
    return Math.max(1, diff + 1);
  }, [myRankIndex, rankedEntries, scope]);

  const topThree = rankedEntries.slice(0, 3);

  return (
    <div className="space-y-7">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1
            className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Classroom Leaderboard
          </h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600 mt-1.5 tabular-nums">
            <span>Week {currentWeekKey}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-medium text-slate-800">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              Weekly reset in {countdown.label}
            </span>
            <span aria-hidden="true">·</span>
            <span>{user ? 'Live shared cloud board' : 'Local device preview'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/75 border border-slate-200">
            <button
              type="button"
              onClick={() => setScope('week')}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'week'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              This Week
            </button>
            <button
              type="button"
              onClick={() => setScope('all_time')}
              className={`min-h-[40px] px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                scope === 'all_time'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All-Time Hall
            </button>
          </div>

          <button
            type="button"
            onClick={onPlayGames}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 border-b-4 border-blue-800 text-white text-sm font-bold hover:bg-blue-700 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4" />
            Earn Points
          </button>
        </div>
      </div>

      {/* Cloud Join Banner for Guest Players */}
      {!user && (
        <div className="bg-white border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-slate-900">
              Compete on the Shared Cloud Leaderboard
            </h2>
            <p className="text-sm text-slate-600">
              Sign in once with Google to publish {activeProfile.displayName}’s weekly points, compete with other students across devices, and claim Top-3 weekly trophies.
            </p>
          </div>
          <button
            type="button"
            onClick={() => signInCloud()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Cloud className="w-4 h-4" />
            Sign in with Google
          </button>
        </div>
      )}

      {/* Top 3 Weekly Podium */}
      {topThree.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Podium Showcase */}
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {scope === 'week' ? 'Weekly Top Achievers Podium' : 'All-Time Top Champions'}
              </h2>
              {myRank && (
                <span className="text-xs font-mono font-semibold text-blue-700 tabular-nums">
                  Your Rank: #{myRank}
                  {pointsToNextRank > 0 ? ` · ${pointsToNextRank} pts to #${myRank - 1}` : ' · Leading!'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 items-end">
              {[0, 1, 2].map((orderIdx) => {
                const entry = topThree[orderIdx];
                if (!entry) {
                  return (
                    <div
                      key={`empty_${orderIdx}`}
                      className={`rounded-2xl border border-dashed border-slate-200 p-4 sm:p-5 text-center text-xs text-slate-400 ${
                        orderIdx === 0
                          ? 'sm:order-2'
                          : orderIdx === 1
                            ? 'sm:order-1'
                            : 'sm:order-3'
                      }`}
                    >
                      #{orderIdx + 1} spot open — play a game to claim it!
                    </div>
                  );
                }

                const rank = orderIdx + 1;
                const isFirst = rank === 1;
                const isMe = entry.profileId === activeProfile.profileId;
                const pts = scope === 'week' ? entry.weeklyPoints : entry.totalPoints;

                return (
                  <div
                    key={entry.entryId}
                    className={`rounded-2xl border p-4 sm:p-5 text-center flex flex-col items-center transition-colors ${
                      isFirst
                        ? 'bg-amber-50/70 border-amber-300 sm:order-2 sm:py-7'
                        : rank === 2
                          ? 'bg-slate-50/80 border-slate-200 sm:order-1'
                          : 'bg-slate-50/60 border-slate-200 sm:order-3'
                    } ${isMe ? 'ring-2 ring-blue-600 ring-offset-2' : ''}`}
                  >
                    <div className="flex items-center gap-1 text-xs font-bold mb-3">
                      {isFirst ? (
                        <Crown className="w-4 h-4 text-amber-600" />
                      ) : (
                        <Medal className="w-4 h-4 text-slate-500" />
                      )}
                      <span className={isFirst ? 'text-amber-800' : 'text-slate-600'}>
                        Rank #{rank}
                      </span>
                    </div>

                    <AvatarBadge avatarId={entry.avatarId} size={isFirst ? 'lg' : 'md'} />

                    <div className="font-display text-lg font-bold text-slate-900 mt-3 truncate max-w-full">
                      {entry.displayName}
                      {isMe && <span className="text-blue-600 text-xs ml-1">(You)</span>}
                    </div>

                    <div className="font-mono text-2xl font-extrabold text-blue-700 mt-1 tabular-nums">
                      {pts}
                      <span className="text-xs font-medium text-slate-500 ml-1">pts</span>
                    </div>

                    <div className="text-xs text-slate-500 mt-1 tabular-nums">
                      {entry.masteredCount}/72 mastered · {entry.bestStreak} streak
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Weekly Champion Cup Card */}
          <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between text-center">
            <div>
              <div className="w-28 h-28 mx-auto rounded-2xl overflow-hidden border border-amber-200 bg-amber-50 flex items-center justify-center mb-4">
                {!trophyImgError ? (
                  <img
                    src={TROPHY_CUP_IMAGE}
                    alt="Weekly Champion Golden Trophy Cup"
                    referrerPolicy="no-referrer"
                    onError={() => setTrophyImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Trophy className="w-12 h-12 text-amber-600" />
                )}
              </div>
              <h3 className="font-display text-xl font-bold text-slate-900">
                Weekly Champion Rewards
              </h3>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Finish in the Top 3 or pass 250, 750, or 1,500 weekly points to unlock permanent weekly trophies and Honor mascot avatars.
              </p>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-600 space-y-1.5 text-left tabular-nums">
              <div className="flex justify-between">
                <span>Weekly Rising Star</span>
                <span className="font-mono font-semibold text-slate-900">250 pts</span>
              </div>
              <div className="flex justify-between">
                <span>Weekly High Achiever</span>
                <span className="font-mono font-semibold text-slate-900">750 pts</span>
              </div>
              <div className="flex justify-between">
                <span>Weekly #1 Champion Cup</span>
                <span className="font-mono font-semibold text-amber-700">#1 (200+ pts)</span>
              </div>
            </div>
          </aside>
        </section>
      )}

      {/* Full Ranked Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {scope === 'week' ? `Week ${currentWeekKey} Standings` : 'All-Time Standings'}
          </h2>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {isSyncing ? 'Syncing…' : `${rankedEntries.length} student${rankedEntries.length === 1 ? '' : 's'}`}
          </span>
        </div>

        {rankedEntries.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Trophy className="w-8 h-8 text-amber-500 mx-auto" />
            <div className="font-display text-lg font-bold text-slate-900">
              Be the first on this week’s leaderboard!
            </div>
            <p className="text-sm text-slate-600">
              Flip flashcards or complete a quick game to post your score for {currentWeekKey}.
            </p>
            <button
              type="button"
              onClick={onPlayGames}
              className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
            >
              Start Playing
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Stacked Kid-Friendly Standings */}
            <div className="md:hidden divide-y divide-slate-100">
              {rankedEntries.map((entry, idx) => {
                const rank = idx + 1;
                const isMe = entry.profileId === activeProfile.profileId;
                const pts = scope === 'week' ? entry.weeklyPoints : entry.totalPoints;
                return (
                  <div
                    key={entry.entryId}
                    className={`p-4 flex items-center justify-between gap-3 ${
                      isMe ? 'bg-blue-50/70' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-8 text-center font-mono text-sm font-extrabold tabular-nums shrink-0 ${
                          rank === 1
                            ? 'text-amber-600'
                            : rank <= 3
                              ? 'text-slate-800'
                              : 'text-slate-500'
                        }`}
                      >
                        #{rank}
                      </span>
                      <AvatarBadge avatarId={entry.avatarId} size="sm" />
                      <div className="min-w-0">
                        <div className="font-display font-bold text-base text-slate-900 truncate">
                          {entry.displayName}
                          {isMe && (
                            <span className="ml-1 text-xs font-semibold text-blue-700">(You)</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 tabular-nums mt-0.5">
                          <span>{entry.masteredCount}/72 mastered</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold">
                            <Flame className="w-3 h-3" />
                            {entry.bestStreak}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{entry.accuracyPct}% acc</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-lg font-extrabold text-blue-700 tabular-nums">
                        {pts}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500">pts</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Full Ranked Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-5 w-16">Rank</th>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4 text-right">
                      {scope === 'week' ? 'Weekly Pts' : 'Total Pts'}
                    </th>
                    <th className="py-3 px-4 text-right">Mastered</th>
                    <th className="py-3 px-4 text-right">Accuracy</th>
                    <th className="py-3 px-4 text-right">Best Streak</th>
                    <th className="py-3 px-5 text-right">Badges</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rankedEntries.map((entry, idx) => {
                    const rank = idx + 1;
                    const isMe = entry.profileId === activeProfile.profileId;
                    const pts = scope === 'week' ? entry.weeklyPoints : entry.totalPoints;
                    return (
                      <tr
                        key={entry.entryId}
                        className={isMe ? 'bg-blue-50/70' : 'hover:bg-slate-50/70'}
                      >
                        <td className="py-3.5 px-5 font-mono font-bold text-slate-700 tabular-nums">
                          #{rank}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <AvatarBadge avatarId={entry.avatarId} size="sm" />
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">
                                {entry.displayName}
                                {isMe && (
                                  <span className="ml-1.5 text-xs font-semibold text-blue-700">
                                    (You)
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 tabular-nums">
                                {entry.gamesPlayed} games played
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-blue-700 tabular-nums">
                          {pts}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-800 tabular-nums">
                          {entry.masteredCount}/72
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-slate-700 tabular-nums">
                          {entry.accuracyPct}%
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-amber-700 font-semibold tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Flame className="w-3.5 h-3.5" />
                            {entry.bestStreak}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono text-slate-700 tabular-nums">
                          {entry.badgeCount}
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
