import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Flame, Gamepad2, Star, Target, Trophy } from 'lucide-react';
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

  return (
    <div className="space-y-6">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1
          className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight"
          style={{ textWrap: 'balance' }}
        >
          {activeProfile.displayName}
        </h1>

        <button
          type="button"
          onClick={() => onPracticeWeak('weak')}
          className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-violet-500 border-b-4 border-violet-700 text-white font-display text-sm font-extrabold hover:bg-violet-600 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
        >
          <Target className="w-5 h-5" />
          ហ្វឹកហាត់
        </button>
      </div>

      {/* 4 Colorful Icon-Led KPI Blocks */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border-2 border-emerald-200 rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <Star className="w-6 h-6 fill-amber-400 text-amber-500" />
            <span className="text-xs font-bold text-emerald-700">ផ្កាយ</span>
          </div>
          <div className="font-mono text-3xl font-extrabold text-slate-900 mt-2 tabular-nums">
            {activeProfile.masteredCount}
            <span className="text-base font-bold text-slate-400">/72</span>
          </div>
          <div className="w-full h-2 rounded-full bg-emerald-100 mt-3 overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full"
              style={{ width: `${Math.round((activeProfile.masteredCount / 72) * 100)}%` }}
            />
          </div>
        </div>

        <div className="bg-white border-2 border-sky-200 rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <Target className="w-6 h-6 text-sky-600" />
            <span className="text-xs font-bold text-sky-700">ត្រូវ</span>
          </div>
          <div className="font-mono text-3xl font-extrabold text-sky-700 mt-2 tabular-nums">
            {overallAccuracy}%
          </div>
          <div className="text-xs font-bold text-slate-500 mt-2 tabular-nums">
            {activeProfile.totalCorrect}/{activeProfile.totalAnswered}
          </div>
        </div>

        <div className="bg-white border-2 border-amber-200 rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <Flame className="w-6 h-6 fill-amber-400 text-orange-500" />
            <span className="text-xs font-bold text-amber-700">ជាប់គ្នា</span>
          </div>
          <div className="font-mono text-3xl font-extrabold text-amber-600 mt-2 tabular-nums">
            {activeProfile.bestStreak}
          </div>
          <div className="text-xs font-bold text-slate-500 mt-2">ខ្ពស់បំផុត</div>
        </div>

        <div className="bg-white border-2 border-violet-200 rounded-3xl p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <Trophy className="w-6 h-6 text-violet-600" />
            <span className="text-xs font-bold text-violet-700">ពិន្ទុ</span>
          </div>
          <div className="font-mono text-3xl font-extrabold text-violet-700 mt-2 tabular-nums">
            {activeProfile.weeklyPoints}
          </div>
          <div className="text-xs font-bold text-slate-500 mt-2 tabular-nums">
            សរុប {activeProfile.totalPoints}
          </div>
        </div>
      </div>

      {/* Colorful 8x9 Star Grid + Selected Fact */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 bg-white border-2 border-sky-100 rounded-3xl p-3.5 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-extrabold text-slate-900">
              2×1 – 9×9
            </h2>
            <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-slate-200" />
                ថ្មី
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-700">
                <span className="w-3 h-3 rounded-full bg-amber-400" />
                កំពុងរៀន
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <span className="w-3 h-3 rounded-full bg-emerald-500" />
                ចេះច្បាស់
              </span>
            </div>
          </div>

          <div className="overflow-x-auto -mx-1 px-1">
            <div className="min-w-[320px] space-y-1 sm:space-y-1.5">
              <div className="grid grid-cols-10 gap-1 sm:gap-1.5 text-center text-[11px] sm:text-xs font-mono font-bold text-slate-400">
                <div className="py-1">×</div>
                {MULTIPLIERS.map((b) => (
                  <div key={b} className="py-1">
                    {b}
                  </div>
                ))}
              </div>

              {TABLES.map((a) => (
                <div key={a} className="grid grid-cols-10 gap-1 sm:gap-1.5">
                  <div className="flex items-center justify-center font-display text-xs sm:text-sm font-extrabold text-sky-700 bg-sky-50 rounded-lg">
                    {a}×
                  </div>
                  {MULTIPLIERS.map((b) => {
                    const key = `${a}x${b}`;
                    const m = getFactMastery(activeProfile.factMastery, key);
                    const isSelected = selectedKey === key;
                    const style =
                      m.l === 2
                        ? 'bg-emerald-400 border-emerald-500 text-white'
                        : m.l === 1
                          ? 'bg-amber-300 border-amber-400 text-slate-950'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-sky-50';

                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedKey(key)}
                        title={`${a} × ${b} = ${a * b}`}
                        className={`relative h-9 sm:h-11 rounded-lg border-2 font-mono text-[11px] sm:text-sm font-extrabold tabular-nums transition-all cursor-pointer ${style} ${
                          isSelected ? 'ring-2 ring-sky-600 ring-offset-1 z-10 scale-105' : ''
                        }`}
                      >
                        {a * b}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Selected Fact Card */}
        <aside className="lg:col-span-4 bg-white border-2 border-sky-100 rounded-3xl p-5 space-y-4">
          <div className="p-5 rounded-2xl bg-sky-50 border-2 border-sky-200 text-center">
            <div className="font-display text-4xl font-extrabold text-slate-900 tabular-nums">
              {selectedFact.a} × {selectedFact.b} ={' '}
              <span className="text-sky-600">{selectedFact.product}</span>
            </div>
            <div className="mt-2 inline-flex items-center gap-1 text-xs font-bold">
              {selectedMastery.l === 2 ? (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                  ចេះច្បាស់
                </span>
              ) : selectedMastery.l === 1 ? (
                <span className="text-amber-700">កំពុងរៀន</span>
              ) : (
                <span className="text-slate-500">ថ្មី</span>
              )}
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-2 text-center">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
              <dt className="text-[11px] font-bold text-slate-500">ដង</dt>
              <dd className="font-mono text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                {selectedMastery.a}
              </dd>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200/80">
              <dt className="text-[11px] font-bold text-emerald-700">ត្រូវ</dt>
              <dd className="font-mono text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
                {selectedAcc}%
              </dd>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200/80">
              <dt className="text-[11px] font-bold text-amber-700">ជាប់គ្នា</dt>
              <dd className="font-mono text-lg font-extrabold text-amber-600 tabular-nums mt-0.5">
                {selectedMastery.s}
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onStudyFact(selectedFact.key)}
              className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-sky-500 border-b-4 border-sky-700 text-white font-display text-sm font-extrabold hover:bg-sky-600 active:translate-y-0.5 transition-all cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              រៀន
            </button>
            <button
              type="button"
              onClick={() => onPracticeWeak(String(selectedFact.a) as TableScope)}
              className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-sm font-extrabold hover:bg-emerald-600 active:translate-y-0.5 transition-all cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4" />
              លេង {selectedFact.a}×
            </button>
          </div>
        </aside>
      </div>

      {/* Recent Games */}
      <section className="bg-white border-2 border-sky-100 rounded-3xl overflow-hidden">
        <div className="px-5 py-4 border-b border-sky-100 flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold text-slate-900">
            ហ្គេមថ្មីៗ
          </h2>
          <span className="text-xs font-mono font-bold text-slate-500 tabular-nums">
            {sessions.length}
          </span>
        </div>

        {sessions.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <Clock className="w-8 h-8 text-sky-400 mx-auto" />
            <div className="font-display text-lg font-extrabold text-slate-900">
              មិនទាន់មានហ្គេមទេ
            </div>
            <button
              type="button"
              onClick={() => onPracticeWeak('all')}
              className="min-h-[48px] inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-sm font-extrabold hover:bg-emerald-600 transition-colors cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4" />
              លេង
            </button>
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-sky-50">
              {sessions.slice(0, 15).map((s) => {
                const acc = Math.round((s.correctCount / Math.max(1, s.totalCount)) * 100);
                return (
                  <div key={s.sessionId} className="p-4 flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="font-display font-extrabold text-base text-slate-900 truncate">
                        {formatGameModeLabel(s.mode)}
                      </div>
                      <div className="flex items-center gap-2.5 text-xs font-mono font-bold tabular-nums">
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          {acc >= 85 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                          {acc}%
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-amber-600">
                          <Flame className="w-3.5 h-3.5" />
                          {s.bestStreak}
                        </span>
                      </div>
                    </div>

                    <div className="font-mono text-lg font-extrabold text-sky-600 tabular-nums shrink-0">
                      +{s.score}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-sky-50/70 border-b border-sky-100 text-xs font-bold text-slate-500">
                    <th className="py-3 px-5">ហ្គេម</th>
                    <th className="py-3 px-4">មេគុណ</th>
                    <th className="py-3 px-4 text-right">ពិន្ទុ</th>
                    <th className="py-3 px-4 text-right">ត្រូវ</th>
                    <th className="py-3 px-5 text-right">ជាប់គ្នា</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-50">
                  {sessions.slice(0, 15).map((s) => {
                    const acc = Math.round((s.correctCount / Math.max(1, s.totalCount)) * 100);
                    return (
                      <tr key={s.sessionId} className="hover:bg-sky-50/40">
                        <td className="py-3 px-5 font-display font-bold text-slate-900">
                          {formatGameModeLabel(s.mode)}
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-medium">
                          {formatTableScopeLabel(s.tableScope)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-extrabold text-sky-600 tabular-nums">
                          +{s.score}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-emerald-700">
                          {acc}%
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums text-amber-600 font-extrabold">
                          {s.bestStreak}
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
