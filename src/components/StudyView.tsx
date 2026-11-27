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
  RotateCw,
  Shuffle,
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
  const [wallHideAnswers, setWallHideAnswers] = useState(false);
  const [revealedWallKeys, setRevealedWallKeys] = useState<Record<string, boolean>>({});
  const [sessionKnownCount, setSessionKnownCount] = useState(0);

  // Sync external navigation into a specific fact or table
  useEffect(() => {
    if (initialFactKey) {
      const tablePrefix = initialFactKey.split('x')[0] as TableScope;
      const scoped = filterFactsByScope(tablePrefix, activeProfile.factMastery);
      setTableScope(tablePrefix);
      setDeck(scoped);
      const idx = scoped.findIndex((f) => f.key === initialFactKey);
      setCardIndex(idx >= 0 ? idx : 0);
      setIsFlipped(false);
      setViewMode('cards');
    }
  }, [initialFactKey]);

  const handleSelectScope = useCallback(
    (nextScope: TableScope) => {
      const nextDeck = filterFactsByScope(nextScope, activeProfile.factMastery);
      setTableScope(nextScope);
      setDeck(nextDeck);
      setCardIndex(0);
      setIsFlipped(false);
    },
    [activeProfile.factMastery]
  );

  const currentCard = deck[cardIndex] ?? deck[0] ?? ALL_FACTS[0];
  const currentMastery = getFactMastery(activeProfile.factMastery, currentCard.key);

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

  const handleShuffle = useCallback(() => {
    setDeck((prev) => shuffleArray(prev));
    setCardIndex(0);
    setIsFlipped(false);
    playCardFlip();
  }, []);

  const handleMarkCard = useCallback(
    async (known: boolean) => {
      if (known) {
        const nextKnown = sessionKnownCount + 1;
        if (nextKnown % 5 === 0) {
          playComboMilestone();
        } else {
          playCorrectSound(nextKnown);
        }
        setSessionKnownCount(nextKnown);
      } else {
        playWrongSound();
      }
      await recordFlashcardAttempt(currentCard.key, known);

      // If still practicing, re-queue 3 cards later so kid sees it again soon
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

  // Keyboard shortcuts for crisp classroom study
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

  const masteryStatusText =
    currentMastery.l === 2
      ? 'Mastered'
      : currentMastery.l === 1
        ? 'Learning'
        : 'New Fact';

  const skipCountSequence = useMemo(() => {
    return Array.from({ length: currentCard.b }, (_, i) => (i + 1) * currentCard.a).join(' → ');
  }, [currentCard]);

  return (
    <div className="space-y-6">
      {/* Workspace Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1
            className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Multiplication Study Cards
          </h1>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600 mt-1.5 tabular-nums">
            <span>Tables 2×1 = 2 to 9×9 = 81</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-900">
              {activeProfile.masteredCount}/72 mastered
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeProfile.weeklyPoints} pts this week</span>
          </div>
        </div>

        {/* Workspace Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/75 border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Flashcards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('wall')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'wall'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Grid2x2 className="w-3.5 h-3.5" />
              2×1–9×9 Wall
            </button>
          </div>

          <SoundControlsPopover />

          <button
            type="button"
            onClick={() => onLaunchGame(tableScope)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 border-b-4 border-blue-800 text-white text-sm font-semibold hover:bg-blue-700 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
          >
            <Gamepad2 className="w-4 h-4" />
            Play Game
          </button>
        </div>
      </div>

      {viewMode === 'cards' ? (
        <>
          {/* Segmented Table Selector Strip */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: 'All (2×–9×)' },
                ...TABLES.map((t) => ({ id: String(t) as TableScope, label: `${t}×` })),
                { id: 'weak', label: 'Practice' },
              ] as { id: TableScope; label: string }[]
            ).map((item) => {
              const active = tableScope === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectScope(item.id)}
                  className={`min-h-[44px] min-w-[48px] px-4 py-2 rounded-xl text-sm sm:text-base font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Two-Zone Study Stage (65% Flashcard Stage / 35% Table Progress Deck) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Zone: Tactile 3D Flashcard Stage */}
            <div className="lg:col-span-8 space-y-4">
              {/* Stage Utility Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                <div className="flex items-center gap-2 font-mono tabular-nums">
                  <span className="font-semibold text-slate-900">
                    Card {cardIndex + 1} / {deck.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{currentCard.a}× Table</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-sans font-semibold ${
                      currentMastery.l === 2
                        ? 'text-emerald-700'
                        : currentMastery.l === 1
                          ? 'text-amber-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {masteryStatusText}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowArrayHelper((v) => !v)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    {showArrayHelper ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    Dots
                  </button>
                  <button
                    type="button"
                    onClick={handleShuffle}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <Shuffle className="w-4 h-4" />
                    Mix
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
                      ? `${currentCard.a} times ${currentCard.b} equals ${currentCard.product}. Click to flip back.`
                      : `${currentCard.a} times ${currentCard.b}. Click to reveal answer.`
                  }
                  className={`relative w-full min-h-[300px] sm:min-h-[385px] transition-transform duration-300 preserve-3d cursor-pointer select-none ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* FRONT FACE */}
                  <div className="absolute inset-0 backface-hidden classroom-grid-bg rounded-3xl border-2 border-slate-200 border-b-[6px] border-b-slate-300 p-5 sm:p-8 flex flex-col justify-between shadow-xs">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-medium">Question</span>
                      <span className="hidden sm:inline">Click card or press Space to flip</span>
                      <span className="sm:hidden">Tap card to flip</span>
                    </div>

                    <div className="flex flex-col items-center justify-center my-auto py-2 sm:py-4">
                      <div className="font-display text-5xl sm:text-7xl md:text-8xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                        {currentCard.a} <span className="text-blue-600">×</span> {currentCard.b}
                        <span className="text-slate-300 ml-2.5 sm:ml-3">= ?</span>
                      </div>

                      {showArrayHelper && (
                        <div className="mt-4 sm:mt-6 flex flex-col items-center gap-1.5 sm:gap-2">
                          <div
                            className="grid gap-1 sm:gap-1.5"
                            style={{
                              gridTemplateColumns: `repeat(${currentCard.b}, minmax(0, 1fr))`,
                            }}
                            aria-label={`${currentCard.a} rows of ${currentCard.b} blocks`}
                          >
                            {Array.from({ length: currentCard.a * currentCard.b }).map((_, idx) => {
                              const row = Math.floor(idx / currentCard.b);
                              return (
                                <span
                                  key={idx}
                                  className={`w-2.5 h-2.5 sm:w-4 sm:h-4 rounded-[3px] sm:rounded-[4px] ${
                                    row % 2 === 0 ? 'bg-blue-500' : 'bg-amber-400'
                                  }`}
                                />
                              );
                            })}
                          </div>
                          <p className="text-xs text-slate-500 font-medium">
                            {currentCard.a} rows of {currentCard.b}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-center">
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600">
                        <RotateCw className="w-4 h-4" />
                        Tap to see answer
                      </span>
                    </div>
                  </div>

                  {/* BACK FACE */}
                  <div className="absolute inset-0 backface-hidden rotate-y-180 bg-white rounded-3xl border-2 border-blue-200 border-b-[6px] border-b-blue-400 p-5 sm:p-8 flex flex-col justify-between shadow-xs">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-blue-700">Answer</span>
                      <span>Tap a button below</span>
                    </div>

                    <div className="flex flex-col items-center justify-center my-auto py-3 text-center">
                      <div className="font-display text-5xl sm:text-7xl font-extrabold text-slate-900 tracking-tight tabular-nums">
                        {currentCard.a} <span className="text-slate-400">×</span> {currentCard.b}{' '}
                        <span className="text-slate-400">=</span>{' '}
                        <span className="text-blue-600">{currentCard.product}</span>
                      </div>

                      <div className="mt-5 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700 font-mono tabular-nums max-w-full overflow-x-auto">
                        Count by {currentCard.a}s: {skipCountSequence}
                      </div>
                    </div>

                    <div className="hidden sm:block text-center text-xs text-slate-500">
                      Shortcuts: press <span className="font-mono font-semibold text-slate-700">1</span> for Practice Again ·{' '}
                      <span className="font-mono font-semibold text-slate-700">2</span> for Got It!
                    </div>
                  </div>
                </div>
              </div>

              {/* Thumb-Zone Action Controls Bar (primary actions first on mobile!) */}
              <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="grid grid-cols-2 sm:flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="min-h-[48px] inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Prev
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="min-h-[48px] inline-flex items-center justify-center gap-1 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {isFlipped ? (
                  <div className="grid grid-cols-2 sm:flex items-center gap-2.5 sm:justify-end">
                    <button
                      type="button"
                      onClick={() => handleMarkCard(false)}
                      className="min-h-[56px] sm:min-h-[48px] px-3 sm:px-4 py-2.5 rounded-2xl sm:rounded-xl bg-rose-50 border border-rose-200 border-b-4 border-b-rose-300 text-rose-800 text-sm font-bold hover:bg-rose-100 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
                    >
                      Practice (+2)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkCard(true)}
                      className="min-h-[56px] sm:min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-2xl sm:rounded-xl bg-emerald-600 border-b-4 border-emerald-800 text-white text-sm font-bold hover:bg-emerald-700 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Got It! (+10)
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleFlip}
                    className="w-full sm:w-auto min-h-[56px] sm:min-h-[48px] px-7 py-3 rounded-2xl sm:rounded-xl bg-slate-900 border-b-4 border-slate-950 text-white text-base sm:text-sm font-bold hover:bg-slate-800 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
                  >
                    Show Answer
                  </button>
                )}
              </div>
            </div>

            {/* Right Zone: Table Mastery Ladder */}
            <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Tables 2× to 9×
                </h2>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {activeProfile.masteredCount}/72
                </span>
              </div>

              <div className="space-y-2">
                {tableStats.map((stat) => {
                  const pct = Math.round((stat.mastered / stat.total) * 100);
                  const isSelected = tableScope === String(stat.table);
                  return (
                    <button
                      key={stat.table}
                      type="button"
                      onClick={() => handleSelectScope(String(stat.table) as TableScope)}
                      className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/70 border-blue-300'
                          : 'bg-slate-50/60 border-slate-200/80 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-sm mb-1.5">
                        <span className="font-semibold text-slate-900">
                          {stat.table}× Table ({stat.table}×1 to {stat.table}×9)
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                          {stat.mastered}/9
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            stat.mastered === 9 ? 'bg-emerald-500' : 'bg-blue-600'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onLaunchGame(tableScope)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-400 border-b-4 border-amber-600 text-slate-950 text-sm font-bold hover:bg-amber-300 active:translate-y-0.5 transition-all cursor-pointer"
                >
                  <Gamepad2 className="w-4 h-4" />
                  Ready? Test in Games
                </button>
              </div>
            </aside>
          </div>
        </>
      ) : (
        /* Full 2x1=2 to 9x9=81 Interactive Number Wall */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5 text-slate-800">
                <span className="w-3 h-3 rounded-xs bg-slate-100 border border-slate-300" />
                New
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-800">
                <span className="w-3 h-3 rounded-xs bg-amber-100 border border-amber-400" />
                Learning
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-800">
                <span className="w-3 h-3 rounded-xs bg-emerald-100 border border-emerald-400" />
                Mastered
              </span>
              <span className="text-slate-400 hidden sm:inline">·</span>
              <span className="text-slate-500">
                Click any equation to study its flashcard or peek the answer
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setWallHideAnswers((v) => !v);
                setRevealedWallKeys({});
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {wallHideAnswers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {wallHideAnswers ? 'Show All Answers' : 'Hide Answers (Self-Check)'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TABLES.map((table) => {
              const stat = getTableMasteryStats(activeProfile.factMastery, table);
              return (
                <div
                  key={table}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <h3 className="font-display text-lg font-bold text-slate-900">
                      {table}× Table
                    </h3>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      {stat.mastered}/9 mastered
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {ALL_FACTS.filter((f) => f.a === table).map((fact) => {
                      const m = getFactMastery(activeProfile.factMastery, fact.key);
                      const isRevealed = !wallHideAnswers || revealedWallKeys[fact.key];
                      const cellStyle =
                        m.l === 2
                          ? 'bg-emerald-50/75 border-emerald-200 text-emerald-950'
                          : m.l === 1
                            ? 'bg-amber-50/75 border-amber-200 text-amber-950'
                            : 'bg-slate-50/70 border-slate-200/80 text-slate-800';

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
                              setDeck(scoped);
                              const idx = scoped.findIndex((f) => f.key === fact.key);
                              setCardIndex(idx >= 0 ? idx : 0);
                              setIsFlipped(false);
                              setViewMode('cards');
                            }
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-sm font-mono tabular-nums hover:border-blue-400 transition-colors cursor-pointer ${cellStyle}`}
                        >
                          <span className="font-semibold">
                            {fact.a} × {fact.b} ={' '}
                            <span className={isRevealed ? 'text-blue-700 font-bold' : 'text-slate-400'}>
                              {isRevealed ? fact.product : '?'}
                            </span>
                          </span>
                          <span className="font-sans text-[11px] font-medium opacity-75">
                            {m.l === 2 ? '✓' : m.l === 1 ? 'Learning' : ''}
                          </span>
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
