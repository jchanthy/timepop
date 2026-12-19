import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Gamepad2,
  Grid2x2,
  Layers,
  ListOrdered,
  RotateCw,
  Shuffle,
  Star,
  Trophy,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ALL_FACTS,
  filterFactsByScope,
  getFactMastery,
  getTableMasteryStats,
  shuffleArray,
  TABLES,
} from '../lib/mathData';
import { launchFireworks } from '../lib/fireworks';
import {
  playCardFlip,
  playComboMilestone,
  playCorrectSound,
  playWrongSound,
} from '../lib/sound';
import { MultiplicationFact, TableScope } from '../types';
import { SoundControlsPopover } from './SoundControlsPopover';

interface StudyViewProps {
  initialScope?: TableScope;
  initialFactKey?: string | null;
  onLaunchGame: (scope: TableScope) => void;
}

const TABLE_THEME: Record<
  number,
  { chip: string; bar: string; accent: string; dotA: string; dotB: string; border: string }
> = {
  2: {
    chip: 'bg-sky-500 border-sky-700 text-white',
    bar: 'bg-sky-500',
    accent: 'text-sky-600',
    dotA: 'bg-sky-500',
    dotB: 'bg-amber-400',
    border: 'border-sky-200 border-b-sky-300',
  },
  3: {
    chip: 'bg-emerald-500 border-emerald-700 text-white',
    bar: 'bg-emerald-500',
    accent: 'text-emerald-600',
    dotA: 'bg-emerald-500',
    dotB: 'bg-amber-400',
    border: 'border-emerald-200 border-b-emerald-300',
  },
  4: {
    chip: 'bg-amber-400 border-amber-600 text-slate-950',
    bar: 'bg-amber-400',
    accent: 'text-amber-600',
    dotA: 'bg-amber-400',
    dotB: 'bg-sky-500',
    border: 'border-amber-200 border-b-amber-300',
  },
  5: {
    chip: 'bg-orange-500 border-orange-700 text-white',
    bar: 'bg-orange-500',
    accent: 'text-orange-600',
    dotA: 'bg-orange-500',
    dotB: 'bg-sky-400',
    border: 'border-orange-200 border-b-orange-300',
  },
  6: {
    chip: 'bg-rose-500 border-rose-700 text-white',
    bar: 'bg-rose-500',
    accent: 'text-rose-600',
    dotA: 'bg-rose-500',
    dotB: 'bg-amber-400',
    border: 'border-rose-200 border-b-rose-300',
  },
  7: {
    chip: 'bg-violet-500 border-violet-700 text-white',
    bar: 'bg-violet-500',
    accent: 'text-violet-600',
    dotA: 'bg-violet-500',
    dotB: 'bg-amber-400',
    border: 'border-violet-200 border-b-violet-300',
  },
  8: {
    chip: 'bg-teal-500 border-teal-700 text-white',
    bar: 'bg-teal-500',
    accent: 'text-teal-600',
    dotA: 'bg-teal-500',
    dotB: 'bg-rose-400',
    border: 'border-teal-200 border-b-teal-300',
  },
  9: {
    chip: 'bg-indigo-500 border-indigo-700 text-white',
    bar: 'bg-indigo-500',
    accent: 'text-indigo-600',
    dotA: 'bg-indigo-500',
    dotB: 'bg-amber-400',
    border: 'border-indigo-200 border-b-indigo-300',
  },
};

export function StudyView({ initialScope = '2', initialFactKey, onLaunchGame }: StudyViewProps) {
  const { activeProfile, recordFlashcardAttempt } = useApp();

  const [viewMode, setViewMode] = useState<'cards' | 'wall'>('cards');
  const [tableScope, setTableScope] = useState<TableScope>(initialScope);
  const [deck, setDeck] = useState<MultiplicationFact[]>(() =>
    filterFactsByScope(initialScope, activeProfile.factMastery)
  );
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showArrayHelper, setShowArrayHelper] = useState(true);
  const [isShuffled, setIsShuffled] = useState(false);
  const [wallTable, setWallTable] = useState<'all' | number>('all');
  const [wallHideAnswers, setWallHideAnswers] = useState(false);
  const [revealedWallKeys, setRevealedWallKeys] = useState<Record<string, boolean>>({});
  const [sessionKnownCount, setSessionKnownCount] = useState(0);

  // Sync external navigation into a specific fact or table
  useEffect(() => {
    if (initialFactKey) {
      const tablePrefix = initialFactKey.split('x')[0] as TableScope;
      const scoped = filterFactsByScope(tablePrefix, activeProfile.factMastery);
      setTableScope(tablePrefix);
      setIsShuffled(false);
      setDeck(scoped);
      const idx = scoped.findIndex((f) => f.key === initialFactKey);
      setCardIndex(idx >= 0 ? idx : 0);
      setIsFlipped(false);
      setViewMode('cards');
    }
  }, [initialFactKey]);

  const handleSelectScope = useCallback(
    (nextScope: TableScope) => {
      const ordered = filterFactsByScope(nextScope, activeProfile.factMastery);
      setTableScope(nextScope);
      setDeck(isShuffled ? shuffleArray(ordered) : ordered);
      setCardIndex(0);
      setIsFlipped(false);
      playCardFlip();
    },
    [activeProfile.factMastery, isShuffled]
  );

  const handleOpenTableFromCard = useCallback(
    (table: number) => {
      const nextScope = String(table) as TableScope;
      const ordered = filterFactsByScope(nextScope, activeProfile.factMastery);
      setTableScope(nextScope);
      setDeck(isShuffled ? shuffleArray(ordered) : ordered);
      setCardIndex(0);
      setIsFlipped(false);
      setWallTable(table);
      setViewMode('wall');
      playCardFlip();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeProfile.factMastery, isShuffled]
  );

  const currentCard = deck[cardIndex] ?? deck[0] ?? ALL_FACTS[0];
  const currentMastery = getFactMastery(activeProfile.factMastery, currentCard.key);
  const cardTheme = TABLE_THEME[currentCard.a] ?? TABLE_THEME[2];

  const handleFlip = useCallback(() => {
    playCardFlip();
    setIsFlipped((prev) => !prev);
  }, []);

  const handlePrev = useCallback(() => {
    setIsFlipped(false);
    setCardIndex((prev) => (prev > 0 ? prev - 1 : deck.length - 1));
  }, [deck.length]);

  const handleNext = useCallback(() => {
    setIsFlipped(false);
    setCardIndex((prev) => (prev + 1) % deck.length);
  }, [deck.length]);

  const handleToggleShuffle = useCallback(() => {
    const nextShuffled = !isShuffled;
    const ordered = filterFactsByScope(tableScope, activeProfile.factMastery);
    setIsShuffled(nextShuffled);
    setDeck(nextShuffled ? shuffleArray(ordered) : ordered);
    setCardIndex(0);
    setIsFlipped(false);
    playCardFlip();
  }, [activeProfile.factMastery, isShuffled, tableScope]);

  const handleMarkCard = useCallback(
    async (known: boolean) => {
      if (known) {
        const nextKnown = sessionKnownCount + 1;
        if (nextKnown % 5 === 0) {
          playComboMilestone();
          launchFireworks('combo');
        } else {
          playCorrectSound(nextKnown);
          launchFireworks('normal');
        }
        setSessionKnownCount(nextKnown);
      } else {
        playWrongSound();
      }
      await recordFlashcardAttempt(currentCard.key, known);

      if (!known && deck.length > 2) {
        setDeck((prev) => {
          const copy = [...prev];
          const insertAt = Math.min(cardIndex + 3, copy.length);
          copy.splice(insertAt, 0, currentCard);
          return copy.slice(0, 80);
        });
      }

      setIsFlipped(false);
      setCardIndex((prev) => (prev + 1) % deck.length);
    },
    [cardIndex, currentCard, deck.length, recordFlashcardAttempt, sessionKnownCount]
  );

  // Keyboard shortcuts
  useEffect(() => {
    if (viewMode !== 'cards') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleFlip();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        handlePrev();
      } else if (e.key === '1' && isFlipped) {
        handleMarkCard(false);
      } else if (e.key === '2' && isFlipped) {
        handleMarkCard(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, isFlipped, handleFlip, handleNext, handlePrev, handleMarkCard]);

  const tableStats = useMemo(
    () => TABLES.map((t) => getTableMasteryStats(activeProfile.factMastery, t)),
    [activeProfile.factMastery]
  );

  const repeatedAddition = useMemo(() => {
    return Array.from({ length: currentCard.b }, () => currentCard.a).join(' + ');
  }, [currentCard]);

  return (
    <div className="space-y-5">
      {/* Compact Icon-First Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1
              className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              រៀនមេគុណ
            </h1>
            <div className="flex items-center gap-3 text-sm font-bold text-slate-600 tabular-nums">
              <span className="inline-flex items-center gap-1 text-amber-600">
                <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                {activeProfile.masteredCount}/72
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 text-sky-600">
                <Trophy className="w-4 h-4" />
                {activeProfile.weeklyPoints}
              </span>
            </div>
          </div>

          {/* Playful Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-2xl bg-sky-100/80 border border-sky-200">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-4 h-4" />
                ប័ណ្ណ
              </button>
              <button
                type="button"
                onClick={() => setViewMode('wall')}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === 'wall'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Grid2x2 className="w-4 h-4" />
                តារាង
              </button>
            </div>

            <SoundControlsPopover />

            <button
              type="button"
              onClick={() =>
                onLaunchGame(
                  viewMode === 'wall'
                    ? wallTable === 'all'
                      ? 'all'
                      : (String(wallTable) as TableScope)
                    : tableScope
                )
              }
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white text-sm font-display font-extrabold hover:bg-emerald-600 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
            >
              <Gamepad2 className="w-4 h-4" />
              លេង
            </button>
          </div>
        </div>

        {viewMode === 'cards' ? (
          <>
            {/* Rainbow Crayon Table Selector Strip */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {(
                [
                  { id: 'all', label: 'ទាំងអស់' },
                  ...TABLES.map((t) => ({ id: String(t) as TableScope, label: `${t}×` })),
                  { id: 'weak', label: 'រៀនឡើងវិញ' },
                ] as { id: TableScope; label: string }[]
              ).map((item) => {
              const active = tableScope === item.id;
              const num = Number(item.id);
              const activeChip =
                Number.isInteger(num) && TABLE_THEME[num]
                  ? `${TABLE_THEME[num].chip} border-b-4`
                  : 'bg-sky-600 border-sky-800 border-b-4 text-white';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectScope(item.id)}
                  className={`min-h-[44px] min-w-[48px] px-4 py-2 rounded-2xl text-sm sm:text-base font-display font-extrabold transition-all whitespace-nowrap shrink-0 cursor-pointer border-2 ${
                    active
                      ? activeChip
                      : 'bg-white text-slate-700 border-sky-100 hover:border-sky-300 hover:bg-sky-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Two-Zone Study Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Zone: Tactile 3D Flashcard Stage */}
            <div className="lg:col-span-8 space-y-4">
              {/* Minimal Utility Row */}
              <div className="flex items-center justify-between gap-3 text-xs font-bold text-slate-600">
                <div className="flex items-center gap-2 font-mono tabular-nums">
                  <span className="text-slate-900">
                    {cardIndex + 1} / {deck.length}
                  </span>
                  {currentMastery.l === 2 && (
                    <Star className="w-4 h-4 fill-amber-400 text-amber-500" aria-label="Mastered" />
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowArrayHelper((v) => !v)}
                    aria-pressed={showArrayHelper}
                    aria-label={showArrayHelper ? 'លាក់គ្រាប់' : 'បង្ហាញគ្រាប់'}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl border-2 font-bold transition-all cursor-pointer ${
                      showArrayHelper
                        ? 'bg-sky-500 border-sky-600 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600'
                    }`}
                  >
                    {showArrayHelper ? (
                      <Eye className="w-4 h-4" />
                    ) : (
                      <EyeOff className="w-4 h-4" />
                    )}
                    គ្រាប់
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleShuffle}
                    aria-pressed={isShuffled}
                    aria-label={isShuffled ? 'បិទលាយប័ណ្ណ' : 'បើកលាយប័ណ្ណ'}
                    className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl border-2 font-bold transition-all cursor-pointer ${
                      isShuffled
                        ? 'bg-violet-500 border-violet-600 text-white shadow-xs'
                        : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-slate-600'
                    }`}
                  >
                    {isShuffled ? (
                      <Shuffle className="w-4 h-4" />
                    ) : (
                      <ListOrdered className="w-4 h-4" />
                    )}
                    លាយ
                  </button>
                </div>
              </div>

              {/* Tactile 3D Flashcard */}
              <div className="perspective-1000">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={handleFlip}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleFlip();
                  }}
                  aria-label={
                    isFlipped
                      ? `${currentCard.a} times ${currentCard.b} equals ${currentCard.product}`
                      : `${currentCard.a} times ${currentCard.b}`
                  }
                  className={`relative w-full min-h-[300px] sm:min-h-[370px] transition-transform duration-300 preserve-3d cursor-pointer select-none ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* FRONT FACE */}
                  <div
                    className={`absolute inset-0 backface-hidden classroom-grid-bg rounded-3xl border-2 border-b-[6px] ${cardTheme.border} p-5 sm:p-8 flex flex-col justify-between shadow-sm`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-display text-sm font-extrabold ${cardTheme.accent}`}>
                        {currentCard.a}×
                      </span>
                      <RotateCw className="w-4 h-4 text-slate-400" />
                    </div>

                    <div className="flex flex-col items-center justify-center my-auto py-2">
                      <div className="font-display text-[clamp(3rem,14vw,5.5rem)] leading-none font-extrabold text-slate-900 tracking-tight tabular-nums whitespace-nowrap">
                        {currentCard.a} <span className={cardTheme.accent}>×</span> {currentCard.b}
                        <span className="text-slate-300 ml-2 sm:ml-3">= ?</span>
                      </div>

                      {showArrayHelper && (
                        <div className="mt-5 sm:mt-6 flex flex-col items-center">
                          <div
                            className="grid gap-1 sm:gap-1.5"
                            style={{
                              gridTemplateColumns: `repeat(${currentCard.b}, minmax(0, 1fr))`,
                            }}
                            aria-label={`${currentCard.a} rows of ${currentCard.b} dots`}
                          >
                            {Array.from({ length: currentCard.a * currentCard.b }).map((_, idx) => {
                              const row = Math.floor(idx / currentCard.b);
                              return (
                                <span
                                  key={idx}
                                  className={`w-2.5 h-2.5 sm:w-4 sm:h-4 rounded-full ${
                                    row % 2 === 0 ? cardTheme.dotA : cardTheme.dotB
                                  }`}
                                />
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-center">
                      <span className="inline-flex items-center gap-1.5 text-sm font-bold text-sky-600">
                        <RotateCw className="w-4 h-4" />
                        ចុចមើល
                      </span>
                    </div>
                  </div>

                  {/* BACK FACE */}
                  <div className="absolute inset-0 backface-hidden rotate-y-180 bg-white rounded-3xl border-2 border-emerald-300 border-b-[6px] border-b-emerald-400 p-5 sm:p-8 flex flex-col justify-between shadow-sm">
                    <div className="flex items-center justify-between">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                      <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
                    </div>

                    <div className="flex flex-col items-center justify-center my-auto py-3 text-center">
                      <div className="font-display text-[clamp(2.5rem,11.5vw,5.25rem)] leading-none font-extrabold text-slate-900 tracking-tight tabular-nums whitespace-nowrap">
                        {currentCard.a} <span className="text-slate-300">×</span> {currentCard.b}{' '}
                        <span className="text-slate-300">=</span>{' '}
                        <span className="text-emerald-600">{currentCard.product}</span>
                      </div>

                      <div className="mt-5 px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 max-w-full space-y-0.5">
                        <div className="text-[11px] font-bold text-amber-700">
                          បូកម្តង {currentCard.a} ({currentCard.b} ដង)
                        </div>
                        <div className="text-xs sm:text-sm text-amber-950 font-mono font-bold tabular-nums leading-relaxed">
                          {repeatedAddition} = <span className="text-emerald-700">{currentCard.product}</span>
                        </div>
                      </div>
                    </div>

                    <div className="h-4" aria-hidden="true" />
                  </div>
                </div>
              </div>

              {/* Thumb-Zone Action Controls Bar */}
              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="grid grid-cols-2 sm:flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="ថយក្រោយ"
                    className="min-h-[48px] inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-2xl bg-white border-2 border-sky-100 text-sm font-bold text-slate-700 hover:bg-sky-50 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                    ថយ
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="បន្ទាប់"
                    className="min-h-[48px] inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-2xl bg-white border-2 border-sky-100 text-sm font-bold text-slate-700 hover:bg-sky-50 transition-colors cursor-pointer"
                  >
                    បន្ទាប់
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {isFlipped ? (
                  <div className="grid grid-cols-2 sm:flex items-center gap-2.5 sm:justify-end">
                    <button
                      type="button"
                      onClick={() => handleMarkCard(false)}
                      className="min-h-[56px] sm:min-h-[50px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-rose-500 border-b-4 border-rose-700 text-white font-display text-base font-extrabold hover:bg-rose-600 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
                    >
                      <RotateCw className="w-4 h-4" />
                      ម្តងទៀត
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkCard(true)}
                      className="min-h-[56px] sm:min-h-[50px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-base font-extrabold hover:bg-emerald-600 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      ចេះហើយ!
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleFlip}
                    className="w-full sm:w-auto min-h-[56px] sm:min-h-[50px] inline-flex items-center justify-center gap-2 px-8 py-3 rounded-2xl bg-sky-500 border-b-4 border-sky-700 text-white font-display text-lg font-extrabold hover:bg-sky-600 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-5 h-5" />
                    មើលចម្លើយ
                  </button>
                )}
              </div>
            </div>

            {/* Right Zone: Giant Colorful Table Number Grid */}
            <aside className="lg:col-span-4 bg-white border-2 border-sky-100 rounded-3xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-3xl font-extrabold text-slate-900 tracking-tight">
                  2× – 9×
                </h2>
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl bg-amber-50 border-2 border-amber-200 text-lg font-mono font-extrabold text-amber-700 tabular-nums">
                  <Star className="w-5 h-5 fill-amber-400 text-amber-500" />
                  {activeProfile.masteredCount}/72
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {tableStats.map((stat) => {
                  const pct = Math.round((stat.mastered / stat.total) * 100);
                  const isSelected = tableScope === String(stat.table);
                  const tColor = TABLE_THEME[stat.table] ?? TABLE_THEME[2];
                  const isLightSelected = isSelected && stat.table === 4;

                  return (
                    <button
                      key={stat.table}
                      type="button"
                      onClick={() => handleOpenTableFromCard(stat.table)}
                      className={`w-full min-h-[118px] p-3.5 rounded-3xl border-2 transition-all active:translate-y-0.5 cursor-pointer flex flex-col items-center justify-between gap-2 ${
                        isSelected
                          ? `${tColor.chip} border-b-[6px] shadow-md`
                          : `bg-slate-50/60 ${tColor.border} border-b-[5px] hover:bg-white`
                      }`}
                    >
                      <span
                        className={`font-display font-extrabold text-[clamp(3.25rem,14vw,4rem)] leading-none tracking-tight tabular-nums pt-0.5 ${
                          isSelected ? '' : tColor.accent
                        }`}
                      >
                        {stat.table}×
                      </span>

                      <div className="w-full space-y-1.5">
                        <div
                          className={`flex items-center justify-center gap-1 font-mono text-base sm:text-lg font-extrabold leading-none tabular-nums ${
                            isSelected
                              ? isLightSelected
                                ? 'text-slate-900'
                                : 'text-white/95'
                              : 'text-slate-700'
                          }`}
                        >
                          {stat.mastered === 9 && (
                            <Star
                              className={`w-4 h-4 shrink-0 ${
                                isSelected && !isLightSelected
                                  ? 'fill-amber-300 text-amber-200'
                                  : 'fill-amber-400 text-amber-500'
                              }`}
                            />
                          )}
                          <span>{stat.mastered}/9</span>
                        </div>

                        <div
                          className={`w-full h-3 rounded-full overflow-hidden ${
                            isSelected
                              ? isLightSelected
                                ? 'bg-amber-950/20'
                                : 'bg-white/30'
                              : 'bg-slate-200/90'
                          }`}
                        >
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isSelected
                                ? isLightSelected
                                  ? 'bg-slate-900'
                                  : 'bg-white'
                                : tColor.bar
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onLaunchGame(tableScope)}
                className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-amber-400 border-b-4 border-amber-600 text-slate-950 font-display text-lg font-extrabold hover:bg-amber-300 active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Gamepad2 className="w-5 h-5" />
                លេងហ្គេម
              </button>
            </aside>
          </div>
        </>
      ) : (
        /* Full 2x1=2 to 9x9=81 Colorful Number Wall */
        <div className="space-y-2.5 sm:space-y-4">
          {/* Rainbow Number Selector Row for Table View */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => {
                setWallTable('all');
                playCardFlip();
              }}
              aria-pressed={wallTable === 'all'}
              className={`min-h-[42px] sm:min-h-[48px] min-w-[52px] px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-2xl text-sm sm:text-lg font-display font-extrabold transition-all whitespace-nowrap shrink-0 cursor-pointer border-2 ${
                wallTable === 'all'
                  ? 'bg-sky-600 border-sky-800 border-b-4 text-white'
                  : 'bg-white text-slate-700 border-sky-100 hover:border-sky-300 hover:bg-sky-50'
              }`}
            >
              ទាំងអស់
            </button>
            {TABLES.map((table) => {
              const active = wallTable === table;
              const activeChip = TABLE_THEME[table]
                ? `${TABLE_THEME[table].chip} border-b-4`
                : 'bg-sky-600 border-sky-800 border-b-4 text-white';

              return (
                <button
                  key={table}
                  type="button"
                  onClick={() => {
                    setWallTable(table);
                    playCardFlip();
                  }}
                  aria-pressed={active}
                  className={`min-h-[42px] sm:min-h-[48px] min-w-[50px] sm:min-w-[56px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-2xl text-base sm:text-xl font-display font-extrabold transition-all whitespace-nowrap shrink-0 cursor-pointer border-2 tabular-nums ${
                    active
                      ? activeChip
                      : 'bg-white text-slate-700 border-sky-100 hover:border-sky-300 hover:bg-sky-50'
                  }`}
                >
                  {table}×
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 bg-white border border-sky-100 rounded-xl px-3 py-1.5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-slate-200" />
                ថ្មី
              </span>
              <span className="inline-flex items-center gap-1 text-amber-700">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                កំពុងរៀន
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                ចេះច្បាស់
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setWallHideAnswers((v) => !v);
                setRevealedWallKeys({});
              }}
              className="min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 hover:bg-sky-100 text-[11px] font-bold text-sky-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {wallHideAnswers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {wallHideAnswers ? 'បង្ហាញ' : 'លាក់'}
            </button>
          </div>

          <div
            className={
              wallTable === 'all'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5'
                : 'max-w-xl mx-auto'
            }
          >
            {(wallTable === 'all' ? TABLES : [wallTable]).map((table) => {
              const stat = getTableMasteryStats(activeProfile.factMastery, table);
              const tColor = TABLE_THEME[table] ?? TABLE_THEME[2];
              const isSingle = wallTable !== 'all';
              return (
                <div
                  key={table}
                  className={`bg-white border-2 ${tColor.border} border-b-[5px] rounded-3xl shadow-xs ${
                    isSingle ? 'p-3 sm:p-6 space-y-2 sm:space-y-3' : 'p-3.5 sm:p-5 space-y-2.5 sm:space-y-3'
                  }`}
                >
                  <div className="flex items-center justify-between pb-1.5 sm:pb-2.5 border-b-2 border-slate-100">
                    <h3
                      className={`font-display font-extrabold leading-none tabular-nums ${tColor.accent} ${
                        isSingle ? 'text-3xl sm:text-5xl' : 'text-3xl sm:text-4xl'
                      }`}
                    >
                      {table}×
                    </h3>
                    <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-xl bg-amber-50 border border-amber-200 text-sm sm:text-base font-mono font-extrabold text-amber-700 tabular-nums">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                      {stat.mastered}/9
                    </span>
                  </div>

                  <div className={isSingle ? 'space-y-1.5 sm:space-y-2.5' : 'space-y-1.5 sm:space-y-2'}>
                    {ALL_FACTS.filter((f) => f.a === table).map((fact) => {
                      const m = getFactMastery(activeProfile.factMastery, fact.key);
                      const isRevealed = !wallHideAnswers || revealedWallKeys[fact.key];
                      const cellStyle =
                        m.l === 2
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                          : m.l === 1
                            ? 'bg-amber-50 border-amber-300 text-amber-950'
                            : 'bg-slate-50 border-slate-200 text-slate-900';

                      return (
                        <button
                          key={fact.key}
                          type="button"
                          onClick={() => {
                            if (wallHideAnswers && !revealedWallKeys[fact.key]) {
                              playCardFlip();
                              setRevealedWallKeys((prev) => ({ ...prev, [fact.key]: true }));
                            } else {
                              playCardFlip();
                              const scoped = filterFactsByScope(
                                String(table) as TableScope,
                                activeProfile.factMastery
                              );
                              setTableScope(String(table) as TableScope);
                              setIsShuffled(false);
                              setDeck(scoped);
                              const idx = scoped.findIndex((f) => f.key === fact.key);
                              setCardIndex(idx >= 0 ? idx : 0);
                              setIsFlipped(false);
                              setViewMode('cards');
                            }
                          }}
                          className={`relative w-full flex items-center justify-center rounded-2xl border-2 font-display font-extrabold tabular-nums hover:border-sky-400 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap leading-none ${
                            isSingle
                              ? 'min-h-[46px] sm:min-h-[64px] px-3 sm:px-6 py-1.5 sm:py-3 text-[clamp(2.2rem,10vw,3.25rem)]'
                              : 'min-h-[46px] sm:min-h-[56px] px-3 sm:px-4 py-1.5 sm:py-2.5 text-[clamp(2rem,9vw,2.35rem)]'
                          } ${cellStyle}`}
                        >
                          <span className="inline-flex items-baseline gap-2 sm:gap-2.5">
                            <span>{fact.a}</span>
                            <span className="opacity-45 text-[0.8em]">×</span>
                            <span>{fact.b}</span>
                            <span className="opacity-45 text-[0.8em]">=</span>
                            <span className={isRevealed ? tColor.accent : 'text-slate-400'}>
                              {isRevealed ? fact.product : '?'}
                            </span>
                          </span>
                          {m.l === 2 && (
                            <Star
                              className={`absolute right-3 sm:right-4 fill-amber-400 text-amber-500 shrink-0 ${
                                isSingle ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-5 h-5 sm:w-6 sm:h-6'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
