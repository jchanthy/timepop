import React from 'react';
import { ANSWERS_PER_COIN, Effort } from '../lib/coins';
import { TABLE_THEME } from '../lib/tableTheme';

/** The TimesPop coin: a times sign pressed into gold. */
export function Coin({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`shrink-0 ${className}`}>
      <circle cx="12" cy="12.5" r="11" className="fill-amber-600" />
      <circle cx="12" cy="11" r="10.5" className="fill-amber-400" />
      <circle cx="12" cy="11" r="7.5" className="fill-amber-300" />
      <path
        d="M9.25 8.25l5.5 5.5m0-5.5l-5.5 5.5"
        className="stroke-amber-700"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Every right answer fills one more dot, and ten of them are the next coin. */
export function NextCoin({ coins, className = '' }: { coins: number; className?: string }) {
  const filled = coins % ANSWERS_PER_COIN;
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}>
      <div aria-hidden="true" className="flex items-center gap-1">
        {Array.from({ length: ANSWERS_PER_COIN }, (_, i) => (
          <span
            key={i}
            className={`w-3 h-3 rounded-full border-2 ${
              i < filled ? 'bg-amber-400 border-amber-500' : 'bg-white border-slate-300'
            }`}
          />
        ))}
        <Coin className="w-5 h-5" />
      </div>
      <p className="text-sm font-bold text-slate-700 tabular-nums">
        ឆ្លើយត្រូវ {ANSWERS_PER_COIN - filled} ដងទៀត = 1 កាក់
      </p>
    </div>
  );
}

/** What the kid did for the money: right answers, minutes, days, new facts, and which tables. */
export function EffortReceipt({ effort }: { effort: Effort }) {
  const minutes = effort.seconds > 0 ? Math.max(1, Math.round(effort.seconds / 60)) : 0;
  const parts = [
    {
      label: 'ឆ្លើយត្រូវ',
      value: effort.correct,
      color: 'bg-emerald-50 border-emerald-200 text-emerald-700',
    },
    { label: 'នាទី', value: minutes, color: 'bg-sky-50 border-sky-200 text-sky-700' },
    {
      label: 'ថ្ងៃ',
      value: effort.days.length,
      color: 'bg-violet-50 border-violet-200 text-violet-700',
    },
    {
      label: 'ចេះថ្មី',
      value: effort.newFacts.length,
      color: 'bg-amber-50 border-amber-200 text-amber-700',
    },
  ];

  return (
    <div className="space-y-2.5">
      <dl className="grid grid-cols-4 gap-2">
        {parts.map((part) => (
          <div
            key={part.label}
            className={`flex flex-col-reverse items-center py-2 px-1 rounded-2xl border-2 ${part.color}`}
          >
            <dt className="text-[11px] font-bold whitespace-nowrap">{part.label}</dt>
            <dd className="font-display text-lg sm:text-2xl font-extrabold leading-tight tabular-nums">
              {part.value}
            </dd>
          </div>
        ))}
      </dl>

      {effort.tables.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {effort.tables.map((table) => (
            <span
              key={table}
              className={`px-2.5 py-0.5 rounded-xl border-b-2 font-display text-sm font-extrabold tabular-nums ${TABLE_THEME[table].chip}`}
            >
              {table}×
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
