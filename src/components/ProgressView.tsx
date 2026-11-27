import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Gamepad2, Target } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  FACT_BY_KEY,
  formatGameModeLabel,
  formatTableScopeLabel,
  getFactMastery,
  MULTIPLIERS,
  TABLES,
} from '../lib/mathData';
import { TableScope } from '../types';

interface ProgressViewProps {
  onStudyFact: (factKey: string) => void;
  onPracticeWeak: (scope: TableScope) => void;
}

export function ProgressView({ onStudyFact, onPracticeWeak }: ProgressViewProps) {
  const { activeProfile, sessions } = useApp();
  const [selectedKey, setSelectedKey] = useState<string>('7x8');

  const overallAccuracy =
    activeProfile.totalAnswered > 0
      ? Math.round((activeProfile.totalCorrect / activeProfile.totalAnswered) * 100)
      : 0;

  const selectedFact = FACT_BY_KEY[selectedKey] ?? FACT_BY_KEY['2x1'];
  const selectedMastery = getFactMastery(activeProfile.factMastery, selectedFact.key);
  const selectedAcc =
    selectedMastery.a > 0 ? Math.round((selectedMastery.c / selectedMastery.a) * 100) : 0;

  const learningCount = useMemo(() => {
    return Object.values(activeProfile.factMastery).filter((m) => m.l === 1).length;
  }, [activeProfile.factMastery]);

  const unseenCount = Math.max(0, 72 - activeProfile.masteredCount - learningCount);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            {activeProfile.displayName}’s Progress Tracker
          </h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600 mt-1.5 tabular-nums">
            <span>{activeProfile.masteredCount} of 72 facts mastered</span>
            <span aria-hidden="true">·</span>
            <span>{learningCount} in progress</span>
            <span aria-hidden="true">·</span>
            <span>{unseenCount} unseen</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onPracticeWeak('weak')}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 border-b-4 border-blue-800 text-white text-sm font-bold hover:bg-blue-700 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
        >
          <Target className="w-4 h-4" />
          Practice Weakest Facts
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">Facts Mastered</div>
          <div className="font-mono text-3xl font-bold text-slate-900 mt-1 tabular-nums">
            {activeProfile.masteredCount}
            <span className="text-base font-medium text-slate-400">/72</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 mt-3 overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full"
              style={{ width: `${Math.round((activeProfile.masteredCount / 72) * 100)}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">Overall Accuracy</div>
          <div className="font-mono text-3xl font-bold text-slate-900 mt-1 tabular-nums">
            {overallAccuracy}%
          </div>
          <div className="text-xs text-slate-500 mt-2 tabular-nums">
            {activeProfile.totalCorrect} / {activeProfile.totalAnswered} correct
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">Best Answer Streak</div>
          <div className="font-mono text-3xl font-bold text-amber-600 mt-1 tabular-nums">
            {activeProfile.bestStreak}
          </div>
          <div className="text-xs text-slate-500 mt-2">Consecutive right answers</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="text-xs font-medium text-slate-500">Weekly / Total Points</div>
          <div className="font-mono text-3xl font-bold text-blue-700 mt-1 tabular-nums">
            {activeProfile.weeklyPoints}
          </div>
          <div className="text-xs text-slate-500 mt-2 tabular-nums">
            {activeProfile.totalPoints} all-time · {activeProfile.gamesPlayed} games
          </div>
        </div>
      </div>

      {/* Interactive 8x9 Mastery Heatmap + Fact Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-3.5 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                2×1 to 9×9 Mastery Matrix
              </h2>
              <p className="text-xs text-slate-500">
                Tap any square to inspect accuracy or jump straight to its flashcard.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-slate-100 border border-slate-300" />
                New
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-amber-100 border border-amber-400" />
                Learning
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-emerald-100 border border-emerald-500" />
                Mastered ✓
              </span>
            </div>
          </div>

          <div className="overflow-x-auto -mx-1 px-1">
            <div className="min-w-[320px] space-y-1 sm:space-y-1.5">
              {/* Column Header Row */}
              <div className="grid grid-cols-10 gap-1 sm:gap-1.5 text-center text-[11px] sm:text-xs font-mono font-semibold text-slate-500">
                <div className="py-1">×</div>
                {MULTIPLIERS.map((b) => (
                  <div key={b} className="py-1">
                    ×{b}
                  </div>
                ))}
              </div>

              {/* 8 Table Rows (2..9) */}
              {TABLES.map((a) => (
                <div key={a} className="grid grid-cols-10 gap-1 sm:gap-1.5">
                  <div className="flex items-center justify-center font-mono text-[11px] sm:text-xs font-bold text-slate-700 bg-slate-100 rounded-md sm:rounded-lg">
                    {a}×
                  </div>
                  {MULTIPLIERS.map((b) => {
                    const key = `${a}x${b}`;
                    const m = getFactMastery(activeProfile.factMastery, key);
                    const isSelected = selectedKey === key;
                    const style =
                      m.l === 2
                        ? 'bg-emerald-100/90 border-emerald-400 text-emerald-950'
                        : m.l === 1
                          ? 'bg-amber-100/90 border-amber-400 text-amber-950'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100';

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedKey(key)}
                        title={`${a} × ${b} = ${a * b} (${m.l === 2 ? 'Mastered' : m.l === 1 ? 'Learning' : 'New'})`}
                        className={`relative h-9 sm:h-11 rounded-md sm:rounded-lg border font-mono text-[11px] sm:text-sm font-bold tabular-nums transition-all cursor-pointer ${style} ${
                          isSelected ? 'ring-2 ring-blue-600 ring-offset-1 z-10' : ''
                        }`}
                      >
                        {a * b}
                        {m.l === 2 && (
                          <span
                            className="hidden sm:inline absolute top-0.5 right-1 text-[9px] text-emerald-700"
                            aria-hidden="true"
                          >
                            ✓
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Fact Inspector */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900">Fact Inspector</h2>
            <span
              className={`text-xs font-semibold ${
                selectedMastery.l === 2
                  ? 'text-emerald-700'
                  : selectedMastery.l === 1
                    ? 'text-amber-700'
                    : 'text-slate-500'
              }`}
            >
              {selectedMastery.l === 2
                ? 'Mastered ✓'
                : selectedMastery.l === 1
                  ? 'Learning'
                  : 'Not Practiced Yet'}
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-center">
            <div className="font-display text-4xl font-extrabold text-slate-900 tabular-nums">
              {selectedFact.a} × {selectedFact.b} ={' '}
              <span className="text-blue-600">{selectedFact.product}</span>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Answer 2 times in a row correctly to mark this fact as Mastered.
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <dt className="text-[11px] text-slate-500">Attempts</dt>
              <dd className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                {selectedMastery.a}
              </dd>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <dt className="text-[11px] text-slate-500">Accuracy</dt>
              <dd className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                {selectedAcc}%
              </dd>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <dt className="text-[11px] text-slate-500">Streak</dt>
              <dd className="font-mono text-lg font-bold text-amber-600 tabular-nums mt-0.5">
                {selectedMastery.s}
              </dd>
            </div>
          </dl>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onStudyFact(selectedFact.key)}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              Study {selectedFact.a} × {selectedFact.b} Flashcard
            </button>
            <button
              type="button"
              onClick={() => onPracticeWeak(String(selectedFact.a) as TableScope)}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border-2 border-slate-300 text-slate-800 text-sm font-bold hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4" />
              Play {selectedFact.a}× Table Game
            </button>
          </div>
        </aside>
      </div>

      {/* Recent Session History */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Recent Game Results
            </h2>
            <p className="text-xs text-slate-500">
              Saved history for {activeProfile.displayName}
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {sessions.length} recorded
          </span>
        </div>

        {sessions.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <Clock className="w-5 h-5" />
            </div>
            <div className="font-display text-lg font-bold text-slate-900">
              No games finished yet
            </div>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Finish a round of Speed Quiz, Memory Match, or Streak Challenge to see your score history and accuracy trend here.
            </p>
            <button
              type="button"
              onClick={() => onPracticeWeak('all')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4" />
              Play First Game
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Stacked Session Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {sessions.slice(0, 15).map((s) => {
                const acc = Math.round((s.correctCount / Math.max(1, s.totalCount)) * 100);
                const dateLabel = new Date(s.createdAtMs).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <div key={s.sessionId} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-display font-bold text-base text-slate-900 truncate">
                        {formatGameModeLabel(s.mode)}
                      </div>
                      <div className="text-xs text-slate-500">
                        {formatTableScopeLabel(s.tableScope)} · {dateLabel}
                      </div>
                      <div className="flex items-center gap-2.5 text-xs font-mono tabular-nums pt-0.5">
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          {acc >= 85 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                          {acc}% ({s.correctCount}/{s.totalCount})
                        </span>
                        <span className="text-amber-700 font-semibold">
                          Streak {s.bestStreak}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-lg font-extrabold text-blue-700 tabular-nums">
                        +{s.score}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500">pts</div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Session Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-5">Game</th>
                    <th className="py-3 px-4">Tables</th>
                    <th className="py-3 px-4 text-right">Score</th>
                    <th className="py-3 px-4 text-right">Accuracy</th>
                    <th className="py-3 px-4 text-right">Best Streak</th>
                    <th className="py-3 px-5 text-right">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessions.slice(0, 15).map((s) => {
                    const acc = Math.round((s.correctCount / Math.max(1, s.totalCount)) * 100);
                    const dateLabel = new Date(s.createdAtMs).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    return (
                      <tr key={s.sessionId} className="hover:bg-slate-50/70">
                        <td className="py-3 px-5 font-semibold text-slate-900">
                          {formatGameModeLabel(s.mode)}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {formatTableScopeLabel(s.tableScope)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-blue-700 tabular-nums">
                          +{s.score}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          <span className="inline-flex items-center gap-1">
                            {acc >= 85 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                            {acc}% ({s.correctCount}/{s.totalCount})
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 font-semibold">
                          {s.bestStreak}
                        </td>
                        <td className="py-3 px-5 text-right text-xs text-slate-500 whitespace-nowrap">
                          {dateLabel}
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
