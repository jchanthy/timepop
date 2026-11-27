import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Grid,
  Heart,
  Play,
  RotateCcw,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ALL_FACTS,
  filterFactsByScope,
  formatGameModeLabel,
  formatTableScopeLabel,
  generateAnswerChoices,
  shuffleArray,
  TABLES,
} from '../lib/mathData';
import {
  playCardFlip,
  playComboMilestone,
  playCorrectSound,
  playCountdownTick,
  playFanfare,
  playGameStart,
  playHeartLost,
  playMemoryMatch,
  playMemoryMismatch,
  playWrongSound,
} from '../lib/sound';
import {
  MultiplicationFact,
  RoundFactResult,
  TableScope,
  UnlockNotification,
} from '../types';
import { AvatarBadge } from './AvatarBadge';
import { PreGamePlayerSheet } from './PreGamePlayerSheet';
import { SoundControlsPopover } from './SoundControlsPopover';

type PlayableMode = 'speed_quiz' | 'memory_match' | 'streak_challenge';
type GameScreenState = 'TITLE_MENU' | 'PLAYING' | 'ROUND_SUMMARY';

interface MemoryCardTile {
  uid: string;
  pairKey: string;
  kind: 'equation' | 'product';
  label: string;
  matched: boolean;
}

interface RoundSummaryData {
  mode: PlayableMode;
  tableScope: TableScope;
  score: number;
  correctCount: number;
  totalCount: number;
  bestStreak: number;
  durationSec: number;
  newlyUnlocked: UnlockNotification[];
}

interface GamesViewProps {
  initialScope?: TableScope;
  onOpenLeaderboard: () => void;
}

const SPEED_DURATION_SEC = 60;

export function GamesView({ initialScope = 'all', onOpenLeaderboard }: GamesViewProps) {
  const { activeProfile, playerSetupDone, recordCompletedRound } = useApp();

  const [screen, setScreen] = useState<GameScreenState>('TITLE_MENU');
  const [selectedMode, setSelectedMode] = useState<PlayableMode>('speed_quiz');
  const [pendingMode, setPendingMode] = useState<PlayableMode | null>(null);
  const [tableScope, setTableScope] = useState<TableScope>(initialScope);
  const [memoryPairCount, setMemoryPairCount] = useState<6 | 8>(6);

  // Shared active play metrics
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [factResults, setFactResults] = useState<RoundFactResult[]>([]);
  const startedAtRef = useRef<number>(Date.now());
  const finishedRef = useRef<boolean>(false);

  // Speed Quiz & Streak Challenge question state
  const [currentFact, setCurrentFact] = useState<MultiplicationFact>(ALL_FACTS[0]);
  const [choices, setChoices] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState(SPEED_DURATION_SEC);
  const [hearts, setHearts] = useState(3);
  const [feedback, setFeedback] = useState<{
    status: 'correct' | 'wrong';
    picked: number;
    expected: number;
  } | null>(null);

  // Memory Match state
  const [memoryTiles, setMemoryTiles] = useState<MemoryCardTile[]>([]);
  const [openTileIds, setOpenTileIds] = useState<string[]>([]);
  const [memoryLocked, setMemoryLocked] = useState(false);
  const [memoryElapsed, setMemoryElapsed] = useState(0);
  const [memoryMatchedPairs, setMemoryMatchedPairs] = useState(0);

  // Summary state
  const [summary, setSummary] = useState<RoundSummaryData | null>(null);

  useEffect(() => {
    setTableScope(initialScope);
  }, [initialScope]);

  const scopedFacts = useMemo(
    () => filterFactsByScope(tableScope, activeProfile.factMastery),
    [tableScope, activeProfile.factMastery]
  );

  const pickNextQuestion = useCallback(
    (pool: MultiplicationFact[], previousKey?: string, currentCorrectCount = 0) => {
      let workingPool = pool;
      // In Streak Challenge on "all" scope, ramp from easier 2x-5x into tricky 6x-9x
      if (selectedMode === 'streak_challenge' && tableScope === 'all') {
        if (currentCorrectCount < 4) {
          workingPool = ALL_FACTS.filter((f) => f.a <= 5);
        } else if (currentCorrectCount < 9) {
          workingPool = ALL_FACTS.filter((f) => f.a <= 7);
        } else {
          workingPool = ALL_FACTS.filter((f) => f.a >= 5);
        }
      }
      const filtered =
        workingPool.length > 1
          ? workingPool.filter((f) => f.key !== previousKey)
          : workingPool;
      const next = filtered[Math.floor(Math.random() * filtered.length)] ?? ALL_FACTS[0];
      setCurrentFact(next);
      setChoices(generateAnswerChoices(next.a, next.b));
    },
    [selectedMode, tableScope]
  );

  const finishRound = useCallback(
    async (override?: {
      score: number;
      correctCount: number;
      totalCount: number;
      bestStreak: number;
      factResults: RoundFactResult[];
    }) => {
      if (finishedRef.current) return;
      finishedRef.current = true;

      const finalScore = override ? override.score : score;
      const finalCorrect = override ? override.correctCount : correctCount;
      const finalTotal = Math.max(1, override ? override.totalCount : totalCount);
      const finalBestStreak = override ? override.bestStreak : bestStreak;
      const finalResults = override ? override.factResults : factResults;
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));

      playFanfare();
      const newlyUnlocked = await recordCompletedRound({
        mode: selectedMode,
        tableScope,
        score: finalScore,
        correctCount: finalCorrect,
        totalCount: finalTotal,
        bestStreak: finalBestStreak,
        durationSec,
        factResults: finalResults,
      });

      setSummary({
        mode: selectedMode,
        tableScope,
        score: finalScore,
        correctCount: finalCorrect,
        totalCount: finalTotal,
        bestStreak: finalBestStreak,
        durationSec,
        newlyUnlocked,
      });
      setScreen('ROUND_SUMMARY');
    },
    [
      bestStreak,
      correctCount,
      factResults,
      recordCompletedRound,
      score,
      selectedMode,
      tableScope,
      totalCount,
    ]
  );

  const startGame = useCallback(
    (modeOverride?: PlayableMode) => {
      const mode = modeOverride ?? selectedMode;
      setSelectedMode(mode);
      finishedRef.current = false;
      startedAtRef.current = Date.now();
      setScore(0);
      setStreak(0);
      setBestStreak(0);
      setCorrectCount(0);
      setTotalCount(0);
      setFactResults([]);
      setFeedback(null);
      setSummary(null);

      if (mode === 'speed_quiz') {
        setTimeLeft(SPEED_DURATION_SEC);
        const first = scopedFacts[Math.floor(Math.random() * scopedFacts.length)] ?? ALL_FACTS[0];
        setCurrentFact(first);
        setChoices(generateAnswerChoices(first.a, first.b));
      } else if (mode === 'streak_challenge') {
        setHearts(3);
        const initialPool =
          tableScope === 'all' ? ALL_FACTS.filter((f) => f.a <= 5) : scopedFacts;
        const first = initialPool[Math.floor(Math.random() * initialPool.length)] ?? ALL_FACTS[0];
        setCurrentFact(first);
        setChoices(generateAnswerChoices(first.a, first.b));
      } else {
        // Memory Match: pick unique products so every pair is unambiguous!
        const shuffledPool = shuffleArray(scopedFacts.length >= memoryPairCount ? scopedFacts : ALL_FACTS);
        const chosen: MultiplicationFact[] = [];
        const usedProducts = new Set<number>();
        for (const f of shuffledPool) {
          if (chosen.length >= memoryPairCount) break;
          if (!usedProducts.has(f.product)) {
            usedProducts.add(f.product);
            chosen.push(f);
          }
        }
        // Fallback fill from ALL_FACTS if a single table didn't reach pairCount
        if (chosen.length < memoryPairCount) {
          for (const f of shuffleArray(ALL_FACTS)) {
            if (chosen.length >= memoryPairCount) break;
            if (!usedProducts.has(f.product)) {
              usedProducts.add(f.product);
              chosen.push(f);
            }
          }
        }

        const tiles: MemoryCardTile[] = shuffleArray(
          chosen.flatMap((fact) => [
            {
              uid: `${fact.key}_eq`,
              pairKey: fact.key,
              kind: 'equation' as const,
              label: `${fact.a} × ${fact.b}`,
              matched: false,
            },
            {
              uid: `${fact.key}_prod`,
              pairKey: fact.key,
              kind: 'product' as const,
              label: String(fact.product),
              matched: false,
            },
          ])
        );
        setMemoryTiles(tiles);
        setOpenTileIds([]);
        setMemoryLocked(false);
        setMemoryElapsed(0);
        setMemoryMatchedPairs(0);
      }

      playGameStart();
      setScreen('PLAYING');
    },
    [memoryPairCount, scopedFacts, selectedMode, tableScope]
  );

  // Speed Quiz 60s countdown timer
  useEffect(() => {
    if (screen !== 'PLAYING' || selectedMode !== 'speed_quiz') return;
    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [screen, selectedMode]);

  useEffect(() => {
    if (screen !== 'PLAYING' || selectedMode !== 'speed_quiz') return;
    if (timeLeft === 0) {
      finishRound();
    } else if (timeLeft <= 5) {
      playCountdownTick(timeLeft);
    }
  }, [screen, selectedMode, timeLeft, finishRound]);

  // Memory Match elapsed timer
  useEffect(() => {
    if (screen !== 'PLAYING' || selectedMode !== 'memory_match') return;
    const interval = window.setInterval(() => {
      setMemoryElapsed((t) => t + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [screen, selectedMode]);

  const handleQuizAnswer = useCallback(
    (picked: number) => {
      if (feedback || screen !== 'PLAYING') return;
      const isCorrect = picked === currentFact.product;
      const nextTotal = totalCount + 1;
      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const nextStreak = isCorrect ? streak + 1 : 0;
      const nextBestStreak = Math.max(bestStreak, nextStreak);
      const comboMultiplier =
        nextStreak >= 10 ? 4 : nextStreak >= 6 ? 3 : nextStreak >= 3 ? 2 : 1;
      const gained = isCorrect ? 15 * comboMultiplier : 0;
      const nextScore = score + gained;
      const nextResults = [...factResults, { key: currentFact.key, correct: isCorrect }];

      setTotalCount(nextTotal);
      setCorrectCount(nextCorrect);
      setStreak(nextStreak);
      setBestStreak(nextBestStreak);
      setScore(nextScore);
      setFactResults(nextResults);
      setFeedback({
        status: isCorrect ? 'correct' : 'wrong',
        picked,
        expected: currentFact.product,
      });

      if (isCorrect) {
        if (nextStreak === 3 || nextStreak === 6 || nextStreak === 10) {
          playComboMilestone();
        } else {
          playCorrectSound(nextStreak);
        }
      } else if (selectedMode === 'streak_challenge') {
        playHeartLost();
      } else {
        playWrongSound();
      }

      if (selectedMode === 'streak_challenge' && !isCorrect) {
        const remainingHearts = hearts - 1;
        setHearts(remainingHearts);
        window.setTimeout(() => {
          setFeedback(null);
          if (remainingHearts <= 0) {
            finishRound({
              score: nextScore,
              correctCount: nextCorrect,
              totalCount: nextTotal,
              bestStreak: nextBestStreak,
              factResults: nextResults,
            });
          } else {
            pickNextQuestion(scopedFacts, currentFact.key, nextCorrect);
          }
        }, 900);
        return;
      }

      window.setTimeout(() => {
        setFeedback(null);
        pickNextQuestion(scopedFacts, currentFact.key, nextCorrect);
      }, isCorrect ? 320 : 750);
    },
    [
      bestStreak,
      correctCount,
      currentFact,
      factResults,
      feedback,
      finishRound,
      hearts,
      pickNextQuestion,
      scopedFacts,
      score,
      screen,
      selectedMode,
      streak,
      totalCount,
    ]
  );

  // Keyboard shortcuts 1-4 for Speed Quiz and Streak Challenge
  useEffect(() => {
    if (screen !== 'PLAYING' || selectedMode === 'memory_match') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx >= 0 && choices[idx] !== undefined) {
        handleQuizAnswer(choices[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, selectedMode, choices, handleQuizAnswer]);

  // Memory Match tile flip handler
  const handleMemoryFlip = useCallback(
    (tileUid: string) => {
      if (memoryLocked || screen !== 'PLAYING') return;
      const target = memoryTiles.find((t) => t.uid === tileUid);
      if (!target || target.matched || openTileIds.includes(tileUid)) return;

      playCardFlip();
      const nextOpen = [...openTileIds, tileUid];
      setOpenTileIds(nextOpen);

      if (nextOpen.length < 2) return;

      setMemoryLocked(true);
      const [firstUid, secondUid] = nextOpen;
      const firstTile = memoryTiles.find((t) => t.uid === firstUid);
      const secondTile = memoryTiles.find((t) => t.uid === secondUid);
      if (!firstTile || !secondTile) {
        setMemoryLocked(false);
        return;
      }

      const isMatch =
        firstTile.pairKey === secondTile.pairKey && firstTile.kind !== secondTile.kind;
      const nextTotal = totalCount + 1;
      const nextCorrect = correctCount + (isMatch ? 1 : 0);
      const nextStreak = isMatch ? streak + 1 : 0;
      const nextBestStreak = Math.max(bestStreak, nextStreak);
      const gained = isMatch ? 30 + nextStreak * 10 : 0;
      const nextScore = score + gained;
      const nextResults = [...factResults, { key: firstTile.pairKey, correct: isMatch }];

      setTotalCount(nextTotal);
      setCorrectCount(nextCorrect);
      setStreak(nextStreak);
      setBestStreak(nextBestStreak);
      setScore(nextScore);
      setFactResults(nextResults);

      if (isMatch) {
        if (nextStreak === 3 || nextStreak === 6) {
          playComboMilestone();
        } else {
          playMemoryMatch(nextStreak);
        }
        const nextMatched = memoryMatchedPairs + 1;
        setMemoryMatchedPairs(nextMatched);
        setMemoryTiles((prev) =>
          prev.map((t) => (t.pairKey === firstTile.pairKey ? { ...t, matched: true } : t))
        );
        window.setTimeout(() => {
          setOpenTileIds([]);
          setMemoryLocked(false);
          if (nextMatched >= memoryPairCount) {
            const speedBonus = Math.max(20, 140 - memoryElapsed * 2);
            finishRound({
              score: nextScore + speedBonus,
              correctCount: nextCorrect,
              totalCount: nextTotal,
              bestStreak: nextBestStreak,
              factResults: nextResults,
            });
          }
        }, 320);
      } else {
        playMemoryMismatch();
        window.setTimeout(() => {
          setOpenTileIds([]);
          setMemoryLocked(false);
        }, 680);
      }
    },
    [
      bestStreak,
      correctCount,
      factResults,
      finishRound,
      memoryElapsed,
      memoryLocked,
      memoryMatchedPairs,
      memoryPairCount,
      memoryTiles,
      openTileIds,
      score,
      screen,
      streak,
      totalCount,
    ]
  );

  const comboLevel = streak >= 10 ? 4 : streak >= 6 ? 3 : streak >= 3 ? 2 : 1;

  if (screen === 'TITLE_MENU') {
    return (
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1
              className="font-display text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Multiplication Games Arena
            </h1>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600 mt-1.5 tabular-nums">
              <span>Pick a table focus and test your 2×1–9×9 memory</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-slate-900">
                Best streak: {activeProfile.bestStreak}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeProfile.weeklyPoints} pts this week</span>
            </div>
          </div>

          <SoundControlsPopover />
        </div>

        {/* Table Focus Selector */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900">
              1. Pick Tables
            </h2>
            <span className="text-xs text-slate-500">
              Playing: <strong className="text-slate-800">{formatTableScopeLabel(tableScope)}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
            {(
              [
                { id: 'all', label: 'All (2×–9×)' },
                { id: 'easy', label: '2×–5×' },
                { id: 'tricky', label: '6×–9×' },
                { id: 'weak', label: 'Weak Facts' },
                ...TABLES.map((t) => ({ id: String(t) as TableScope, label: `${t}×` })),
              ] as { id: TableScope; label: string }[]
            ).map((opt) => {
              const active = tableScope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTableScope(opt.id)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Three Tactile Game Mode Cards */}
        <section className="space-y-3">
          <h2 className="font-display text-base font-bold text-slate-900">
            2. Choose a Game
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 items-stretch">
            {/* Mode 1: Speed Quiz */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center">
                  <Zap className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    Speed Quiz
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    60 seconds · Combo multipliers up to 4×
                  </p>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Answer as many multiplication questions as fast as you can before the clock hits zero. Keep a streak going to multiply your weekly points.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const hasNamedProfile =
                    playerSetupDone ||
                    (activeProfile.displayName.trim().length > 0 &&
                      activeProfile.profileId !== 'kid_starter_maya');
                  if (hasNamedProfile) {
                    startGame('speed_quiz');
                  } else {
                    setPendingMode('speed_quiz');
                  }
                }}
                className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-blue-600 border-b-4 border-blue-800 text-white text-base font-bold hover:bg-blue-700 active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Speed Quiz
              </button>
            </div>

            {/* Mode 2: Memory Match */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                  <Grid className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    Memory Match
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Flip & pair equations with answers · Speed bonus
                  </p>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Flip two cards to pair an equation like 7 × 8 with its matching answer 56. Clear the whole board in fewer flips for top points.
                </p>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setMemoryPairCount(6)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      memoryPairCount === 6
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    12 Cards (6 Pairs)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMemoryPairCount(8)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      memoryPairCount === 8
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    16 Cards (8 Pairs)
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const hasNamedProfile =
                    playerSetupDone ||
                    (activeProfile.displayName.trim().length > 0 &&
                      activeProfile.profileId !== 'kid_starter_maya');
                  if (hasNamedProfile) {
                    startGame('memory_match');
                  } else {
                    setPendingMode('memory_match');
                  }
                }}
                className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 border-b-4 border-emerald-800 text-white text-base font-bold hover:bg-emerald-700 active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Memory Match
              </button>
            </div>

            {/* Mode 3: Streak Challenge */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                  <Flame className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    Streak Challenge
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    3 hearts · Escalating difficulty · Endless climb
                  </p>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Climb as far as you can with 3 hearts. Questions grow tougher as your streak rises—unlock the 10-Streak and 25-Streak badges!
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const hasNamedProfile =
                    playerSetupDone ||
                    (activeProfile.displayName.trim().length > 0 &&
                      activeProfile.profileId !== 'kid_starter_maya');
                  if (hasNamedProfile) {
                    startGame('streak_challenge');
                  } else {
                    setPendingMode('streak_challenge');
                  }
                }}
                className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-400 border-b-4 border-amber-600 text-slate-950 text-base font-bold hover:bg-amber-300 active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Streak Challenge
              </button>
            </div>
          </div>
        </section>

        <PreGamePlayerSheet
          open={pendingMode !== null}
          gameMode={pendingMode ?? selectedMode}
          onClose={() => setPendingMode(null)}
          onConfirmStart={() => {
            const modeToStart = pendingMode ?? selectedMode;
            setPendingMode(null);
            startGame(modeToStart);
          }}
        />
      </div>
    );
  }

  if (screen === 'ROUND_SUMMARY' && summary) {
    const accuracy = Math.round((summary.correctCount / Math.max(1, summary.totalCount)) * 100);
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="bg-white border-2 border-slate-200 border-b-[6px] border-b-slate-300 rounded-3xl p-6 sm:p-8 text-center space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Trophy className="w-7 h-7" />
          </div>

          <div>
            <p className="text-xs font-semibold text-blue-700">
              {formatGameModeLabel(summary.mode)} · {formatTableScopeLabel(summary.tableScope)}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 mt-1">
              +{summary.score} Points Earned!
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Great job, {activeProfile.displayName}. Your mastery map and leaderboard score are updated.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div className="py-3 px-2 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {accuracy}%
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Accuracy ({summary.correctCount}/{summary.totalCount})
              </div>
            </div>
            <div className="py-3 px-2 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="font-mono text-2xl font-bold text-amber-600 tabular-nums">
                {summary.bestStreak}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Best Streak</div>
            </div>
            <div className="py-3 px-2 rounded-xl bg-slate-50 border border-slate-200/80">
              <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {summary.durationSec}s
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Time Played</div>
            </div>
          </div>

          {summary.newlyUnlocked.length > 0 && (
            <div className="text-left p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                <Award className="w-4 h-4" />
                New Rewards Unlocked This Round
              </div>
              <ul className="space-y-1 text-sm text-amber-950">
                {summary.newlyUnlocked.map((u) => (
                  <li key={u.id} className="font-medium">
                    {u.title} — <span className="font-normal text-amber-800">{u.subtitle}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-2.5 sm:gap-3 pt-2">
            <button
              type="button"
              onClick={() => startGame(summary.mode)}
              className="min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 border-b-4 border-blue-800 text-white text-sm font-bold hover:bg-blue-700 active:translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
            <button
              type="button"
              onClick={() => setScreen('TITLE_MENU')}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-slate-100 text-slate-800 text-sm font-bold hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              Switch Game
            </button>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="min-h-[50px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-400 border-b-4 border-amber-600 text-slate-950 text-sm font-bold hover:bg-amber-300 active:translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-4 h-4" />
              View Leaderboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // PLAYING SCREEN
  return (
    <div className="max-w-3xl mx-auto space-y-4 sm:space-y-5">
      {/* Compact Kid-Friendly Mobile + Desktop Game HUD */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3.5 sm:px-5 sm:py-3.5 space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between gap-3">
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <AvatarBadge avatarId={activeProfile.avatarId} size="xs" />
            <span className="font-display font-bold text-sm text-slate-900 truncate max-w-[110px]">
              {activeProfile.displayName}
            </span>
          </div>

          <div className="flex items-center gap-3 text-sm tabular-nums">
            <span className="font-mono font-bold text-blue-700">
              {score} pts
            </span>
            <span className="inline-flex items-center gap-1 font-mono font-semibold text-amber-700">
              <Flame className="w-4 h-4 text-amber-600" />
              {streak} {comboLevel > 1 ? `(${comboLevel}×)` : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5 pt-2 border-t border-slate-100 sm:pt-0 sm:border-t-0">
          <div className="flex items-center gap-2.5">
            {selectedMode === 'speed_quiz' && (
              <span
                className={`inline-flex items-center gap-1 font-mono text-base font-extrabold tabular-nums ${
                  timeLeft <= 10 ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                <Clock className="w-4 h-4" />
                {timeLeft}s
              </span>
            )}

            {selectedMode === 'memory_match' && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm font-semibold text-slate-700 tabular-nums">
                <Clock className="w-4 h-4" />
                {memoryElapsed}s · {memoryMatchedPairs}/{memoryPairCount}
              </span>
            )}

            {selectedMode === 'streak_challenge' && (
              <div className="flex items-center gap-1" aria-label={`${hearts} of 3 hearts remaining`}>
                {[1, 2, 3].map((h) => (
                  <Heart
                    key={h}
                    className={`w-5 h-5 ${
                      h <= hearts ? 'text-rose-500 fill-rose-500' : 'text-slate-200'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <SoundControlsPopover />
            <button
              type="button"
              onClick={() => {
                if (totalCount > 0) {
                  finishRound();
                } else {
                  setScreen('TITLE_MENU');
                }
              }}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              {totalCount > 0 ? 'Finish' : 'Exit'}
            </button>
          </div>
        </div>
      </div>

      {/* Speed Quiz Timer Bar */}
      {selectedMode === 'speed_quiz' && (
        <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ${
              timeLeft <= 10 ? 'bg-rose-500' : 'bg-blue-600'
            }`}
            style={{ width: `${(timeLeft / SPEED_DURATION_SEC) * 100}%` }}
          />
        </div>
      )}

      {/* Active Arena: Speed Quiz OR Streak Challenge */}
      {selectedMode !== 'memory_match' ? (
        <div className="classroom-grid-bg border-2 border-slate-200 border-b-[6px] border-b-slate-300 rounded-3xl p-5 sm:p-10 space-y-6 sm:space-y-8">
          <div className="text-center space-y-2">
            <div className="text-xs font-medium text-slate-500">
              {formatTableScopeLabel(tableScope)} · Question {totalCount + 1}
            </div>
            <div className="font-display text-5xl sm:text-7xl font-extrabold text-slate-900 tracking-tight tabular-nums py-2">
              {currentFact.a} <span className="text-blue-600">×</span> {currentFact.b}{' '}
              <span className="text-slate-300">= ?</span>
            </div>

            <div className="min-h-[24px] flex items-center justify-center">
              {feedback?.status === 'correct' && (
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  Correct! {currentFact.a} × {currentFact.b} = {feedback.expected}
                </span>
              )}
              {feedback?.status === 'wrong' && (
                <span className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-700">
                  <XCircle className="w-4 h-4" />
                  {currentFact.a} × {currentFact.b} = {feedback.expected}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 max-w-xl mx-auto">
            {choices.map((choice, idx) => {
              let btnStyle =
                'bg-white border-2 border-slate-200 border-b-[5px] border-b-slate-300 text-slate-900 hover:border-blue-400 hover:bg-blue-50/40';
              if (feedback) {
                if (choice === feedback.expected) {
                  btnStyle =
                    'bg-emerald-600 border-2 border-emerald-700 border-b-[5px] border-b-emerald-800 text-white';
                } else if (choice === feedback.picked && feedback.status === 'wrong') {
                  btnStyle =
                    'bg-rose-600 border-2 border-rose-700 border-b-[5px] border-b-rose-800 text-white';
                } else {
                  btnStyle = 'bg-slate-50 border-2 border-slate-200 text-slate-400';
                }
              }

              return (
                <button
                  key={`${choice}_${idx}`}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => handleQuizAnswer(choice)}
                  className={`relative min-h-[78px] sm:min-h-[92px] py-4 px-3 rounded-2xl font-display text-3xl sm:text-4xl font-extrabold tabular-nums transition-all active:translate-y-0.5 cursor-pointer ${btnStyle}`}
                >
                  <span className="hidden sm:block absolute top-2.5 left-3.5 text-xs font-mono opacity-45">
                    {idx + 1}
                  </span>
                  {choice}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Active Arena: Memory Match Board */
        <div className="bg-white border-2 border-slate-200 rounded-3xl p-3.5 sm:p-6">
          <div
            className={`grid gap-2.5 sm:gap-3 ${
              memoryPairCount === 8 ? 'grid-cols-4' : 'grid-cols-3 sm:grid-cols-4'
            }`}
          >
            {memoryTiles.map((tile) => {
              const isOpen = tile.matched || openTileIds.includes(tile.uid);
              return (
                <button
                  key={tile.uid}
                  type="button"
                  disabled={tile.matched || memoryLocked}
                  onClick={() => handleMemoryFlip(tile.uid)}
                  className={`min-h-[82px] sm:min-h-[104px] rounded-2xl border-2 border-b-[5px] flex flex-col items-center justify-center p-1.5 sm:p-2 transition-all active:translate-y-0.5 cursor-pointer select-none ${
                    tile.matched
                      ? 'bg-emerald-50 border-emerald-300 border-b-emerald-400 text-emerald-900'
                      : isOpen
                        ? tile.kind === 'equation'
                          ? 'bg-blue-50 border-blue-400 border-b-blue-500 text-blue-950'
                          : 'bg-amber-50 border-amber-400 border-b-amber-500 text-amber-950'
                        : 'bg-slate-900 border-slate-800 border-b-slate-950 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {isOpen ? (
                    <>
                      <span className="text-[10px] font-semibold opacity-65 mb-0.5">
                        {tile.matched ? 'Match ✓' : tile.kind === 'equation' ? 'Fact' : 'Answer'}
                      </span>
                      <span className="font-display text-lg sm:text-2xl font-extrabold tabular-nums">
                        {tile.label}
                      </span>
                    </>
                  ) : (
                    <span className="font-display text-2xl font-bold text-amber-400">×</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
