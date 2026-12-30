import React from 'react';
import { LucideIcon, Mountain, RotateCcw, Shapes, Smile, Target } from 'lucide-react';
import { formatTableScopeLabel } from '../lib/mathData';
import { playCardFlip } from '../lib/sound';
import { TABLE_THEME } from '../lib/tableTheme';
import { MultiplicationFact, TableScope } from '../types';

interface TablePickerProps {
  scope: TableScope;
  /** The facts this choice will use. Their tables light up, so kids see what they will get. */
  scopedFacts: MultiplicationFact[];
  onChange: (scope: TableScope) => void;
  /** No title or box, and two short rows on phones, so what is under it stays on screen. */
  compact?: boolean;
}

const TITLE = 'ជ្រើសរើសមេគុណ';

const LEVELS = [
  { scope: 'easy', label: 'ងាយ', icon: Smile, tables: [2, 3, 4, 5] },
  { scope: 'tricky', label: 'ពិបាក', icon: Mountain, tables: [6, 7, 8, 9] },
] as const;

// Every choice is the same chunky key, on or off, so nothing jumps when the choice changes
const KEY_BASE =
  'border-2 border-b-4 rounded-2xl font-display font-extrabold transition-colors active:translate-y-0.5 cursor-pointer select-none';
const GROUP_ON = 'bg-sky-700 border-sky-900 text-white';
const GROUP_OFF = 'bg-white border-sky-200 text-slate-700 hover:border-sky-400';

const LAYOUTS = {
  roomy: {
    box: 'bg-white border-2 border-sky-100 rounded-3xl p-3.5 sm:p-4 space-y-3 shadow-xs',
    keys: 'grid-cols-2 lg:grid-cols-[auto_auto_1fr_1fr] gap-2 sm:gap-3',
    icon: 'w-5 h-5',
    wideKey: 'min-h-[52px] px-3 lg:px-5 lg:flex-col gap-2 lg:gap-1 text-base',
    tray: 'col-span-2 md:col-span-1 grid-cols-[4rem_repeat(4,minmax(0,1fr))] gap-1.5 p-1.5 rounded-3xl bg-sky-50',
    levelKey: 'min-h-[60px] flex-col gap-0.5 text-base leading-tight',
    tableKey: 'min-h-[60px] text-2xl sm:text-3xl',
  },
  compact: {
    box: '',
    keys: 'grid-flow-col grid-rows-2 grid-cols-[auto_minmax(0,1fr)] lg:grid-flow-row lg:grid-rows-1 lg:grid-cols-[auto_auto_1fr_1fr] gap-1.5 sm:gap-2',
    icon: 'w-4 h-4 sm:w-5 sm:h-5',
    wideKey: 'flex-col px-1.5 sm:px-4 gap-0.5 sm:gap-1 text-sm sm:text-base leading-tight',
    tray: 'grid-cols-[2.875rem_repeat(4,minmax(0,1fr))] sm:grid-cols-[4rem_repeat(4,minmax(0,1fr))] gap-1 sm:gap-1.5 p-1 sm:p-1.5 rounded-[1.25rem] sm:rounded-3xl bg-sky-100/80',
    levelKey: 'min-h-[44px] sm:min-h-[56px] flex-col gap-0.5 text-sm sm:text-base leading-tight',
    tableKey: 'min-h-[44px] sm:min-h-[56px] text-xl min-[22.5rem]:text-2xl sm:text-3xl',
  },
};

export function TablePicker({ scope, scopedFacts, onChange, compact = false }: TablePickerProps) {
  const layout = compact ? LAYOUTS.compact : LAYOUTS.roomy;
  const litTables = new Set(scopedFacts.map((fact) => fact.a));

  const choose = (next: TableScope) => {
    playCardFlip();
    onChange(next);
  };

  const groupKey = (id: TableScope, label: string, Icon: LucideIcon, className: string) => (
    <button
      type="button"
      onClick={() => choose(id)}
      aria-pressed={scope === id}
      aria-label={formatTableScopeLabel(id)}
      className={`${KEY_BASE} ${scope === id ? GROUP_ON : GROUP_OFF} flex items-center justify-center whitespace-nowrap ${className}`}
    >
      <Icon className={`${layout.icon} shrink-0`} />
      {label}
    </button>
  );

  return (
    <section aria-label={TITLE} className={layout.box}>
      {!compact && (
        <h2 className="flex items-center gap-2 px-1 font-display text-lg font-extrabold text-slate-900">
          <Target className="w-5 h-5 text-sky-500 shrink-0" />
          {TITLE}
        </h2>
      )}

      <div className={`grid ${layout.keys}`}>
        {groupKey('all', 'ទាំងអស់', Shapes, layout.wideKey)}
        {groupKey('weak', 'រៀនឡើងវិញ', RotateCcw, layout.wideKey)}

        {/* Each tray holds four tables. Its first key chooses the whole tray. */}
        {LEVELS.map((level) => (
          <div key={level.scope} className={`grid ${layout.tray}`}>
            {groupKey(level.scope, level.label, level.icon, layout.levelKey)}

            {level.tables.map((table) => {
              const id = String(table) as TableScope;
              const theme = TABLE_THEME[table];
              return (
                <button
                  key={table}
                  type="button"
                  onClick={() => choose(id)}
                  aria-pressed={scope === id}
                  aria-label={formatTableScopeLabel(id)}
                  className={`${KEY_BASE} ${layout.tableKey} leading-none tabular-nums ${
                    litTables.has(table) ? theme.chip : `bg-white ${theme.border} ${theme.accent}`
                  }`}
                >
                  {table}×
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
