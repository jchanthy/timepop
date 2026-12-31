import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  CloudRain,
  Flame,
  Grid,
  Heart,
  Play,
  RotateCcw,
  Star,
  Target,
  Trophy,
  XCircle,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useCoins } from '../context/CoinsContext';
import { formatCoins, formatNumber, formatRiel, RoundCoins, wholeCoins } from '../lib/coins';
import {
  ALL_FACTS,
  filterFactsByScope,
  formatGameModeLabel,
  formatTableScopeLabel,
  generateAnswerChoices,
  shuffleArray,
} from '../lib/mathData';
import { launchFireworks } from '../lib/fireworks';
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
import { ignoreSecondTap } from '../lib/taps';
import {
  CompletedRoundPayload,
  MultiplicationFact,
  RoundFactResult,
  TableScope,
  UnlockNotification,
} from '../types';
import { AvatarBadge } from './AvatarBadge';
import { Coin, NextCoin } from './CoinParts';
import { NumberDropGame } from './NumberDropGame';
import { PreGamePlayerSheet } from './PreGamePlayerSheet';
import { SoundControlsPopover } from './SoundControlsPopover';
import { TablePicker } from './TablePicker';

type PlayableMode = 'speed_quiz' | 'memory_match' | 'streak_challenge' | 'number_drop';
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
  /** Null while coins are off, or when the browser could not save them. */
  coins: RoundCoins | null;
}

interface GamesViewProps {
  initialScope?: TableScope;
  onOpenLeaderboard: () => void;
  onOpenRewards: () => void;
}

const SPEED_DURATION_SEC = 60;

const GAME_IMAGES = {
  speed_quiz: '/src/assets/images/game_speed_quiz_1795798096123.jpg',
  memory_match: '/src/assets/images/game_memory_match_1795798097311.jpg',
  streak_challenge: '/src/assets/images/game_streak_challenge_1795798096712.jpg',
  number_drop: '/src/assets/images/game_number_drop_1797662783887.jpg',
} as const;

const CHOICE_BTN_PALETTE = [
  'bg-sky-500 border-sky-600 border-b-sky-700 text-white hover:bg-sky-600',
  'bg-emerald-500 border-emerald-600 border-b-emerald-700 text-white hover:bg-emerald-600',
  'bg-amber-400 border-amber-500 border-b-amber-600 text-slate-950 hover:bg-amber-300',
  'bg-violet-500 border-violet-600 border-b-violet-700 text-white hover:bg-violet-600',
];

/** What this game was worth, or what to do next when it gave no more coins. */
function RoundCoinsLine({ coins, dailyLimit }: { coins: RoundCoins; dailyLimit: number }) {
  let hint = '';
  if (coins.limit === 'half_right') {
    hint = 'ឆ្លើយត្រូវឲ្យបានពាក់កណ្តាល ទើបបានកាក់។ សាកម្តងទៀត!';
  } else if (coins.limit === 'day') {
    hint = `ថ្ងៃនេះគ្រប់ ${formatCoins(dailyLimit)} កាក់ហើយ! ស្អែកមកលេងទៀតណា។`;
  } else if (coins.limit === 'table') {
    const tables = coins.fullTables.map((table) => `${table}×`).join(' ');
    hint = `មេគុណ ${tables} គ្រប់កាក់ហើយថ្ងៃនេះ។ សាកមេគុណផ្សេង!`;
  }
  return (
    <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-200 space-y-1">
      {coins.newCoins > 0 && (
        <p className="flex flex-wrap items-center justify-center gap-x-2 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
          <Coin className="w-8 h-8" />
          +{coins.newCoins} កាក់
          <span className="text-emerald-700">= {formatRiel(coins.riel)}</span>
        </p>
      )}
      {coins.coins > 0 && coins.limit !== 'day' && (
        <NextCoin coins={coins.total} className="justify-center" />
      )}
      {coins.newFacts > 0 && (
        <p className="text-sm font-bold text-amber-800 tabular-nums">
          ចេះថ្មី {coins.newFacts}! បានកាក់ថែម
        </p>
      )}
      {hint && <p className="text-sm font-bold text-slate-700 tabular-nums">{hint}</p>}
    </div>
  );
}

export function GamesView({
  initialScope = 'all',
  onOpenLeaderboard,
  onOpenRewards,
}: GamesViewProps) {
  const { activeProfile, playerSetupDone, recordCompletedRound } = useApp();
  const { coinState, wallet, earnCoinsForRound } = useCoins();
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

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

  // Number Drop state
  const [numberDropKey, setNumberDropKey] = useState(0);
  const [numberDropFinishSignal, setNumberDropFinishSignal] = useState(0);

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
    (override?: {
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
      if (finalCorrect > 0) {
        launchFireworks('grand');
      }
      const round: CompletedRoundPayload = {
        mode: selectedMode,
        tableScope,
        score: finalScore,
        correctCount: finalCorrect,
        totalCount: finalTotal,
        bestStreak: finalBestStreak,
        durationSec,
        factResults: finalResults,
      };
      const coins = earnCoinsForRound(round);
      const newlyUnlocked = recordCompletedRound(round);

      setSummary({
        mode: selectedMode,
        tableScope,
        score: finalScore,
        correctCount: finalCorrect,
        totalCount: finalTotal,
        bestStreak: finalBestStreak,
        durationSec,
        newlyUnlocked,
        coins,
      });
      setScreen('ROUND_SUMMARY');
    },
    [
      bestStreak,
      correctCount,
      earnCoinsForRound,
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
      ignoreSecondTap();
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
      } else if (mode === 'number_drop') {
        setHearts(3);
        setNumberDropKey((k) => k + 1);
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
        const isCombo = nextStreak === 3 || nextStreak === 6 || nextStreak === 10;
        if (isCombo) {
          playComboMilestone();
          launchFireworks('combo');
        } else {
          playCorrectSound(nextStreak);
          launchFireworks('normal');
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
    if (screen !== 'PLAYING' || selectedMode === 'memory_match' || selectedMode === 'number_drop') {
      return;
    }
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
        const isCombo = nextStreak === 3 || nextStreak === 6;
        if (isCombo) {
          playComboMilestone();
          launchFireworks('combo');
        } else {
          playMemoryMatch(nextStreak);
          launchFireworks('normal');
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

  const handleRequestPlay = (mode: PlayableMode) => {
    const hasNamedProfile =
      playerSetupDone ||
      (activeProfile.displayName.trim().length > 0 &&
        activeProfile.profileId !== 'kid_starter_maya');
    if (hasNamedProfile) {
      startGame(mode);
    } else {
      ignoreSecondTap();
      setPendingMode(mode);
    }
  };

  if (screen === 'TITLE_MENU') {
    return (
      <div className="space-y-6">
        {/* Compact Kid Header. With coins on, phones get a second line for the numbers. */}
        <div
          className={
            coinState.on
              ? 'flex items-start sm:items-center justify-between gap-3'
              : 'flex flex-wrap items-center justify-between gap-3'
          }
        >
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              ហ្គេមមេគុណ
            </h1>
            <div className="flex items-center gap-2 text-sm font-mono font-extrabold tabular-nums">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 border border-amber-300 text-amber-800">
                <Flame className="w-4 h-4 text-orange-500 fill-orange-400" />
                {activeProfile.bestStreak}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-100 border border-sky-300 text-sky-800">
                <Trophy className="w-4 h-4 text-sky-600" />
                {activeProfile.weeklyPoints}
              </span>
              {coinState.on && (
                <button
                  type="button"
                  onClick={onOpenRewards}
                  aria-label={`កូនជ្រូកសន្សំ៖ ${wholeCoins(wallet.coins)} កាក់`}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 rounded-2xl bg-white border-2 border-b-4 border-rose-300 text-slate-900 hover:border-rose-400 active:translate-y-0.5 transition-all cursor-pointer"
                >
                  <Coin className="w-5 h-5" />
                  {formatNumber(wholeCoins(wallet.coins))}
                </button>
              )}
            </div>
          </div>

          <SoundControlsPopover />
        </div>

        <TablePicker scope={tableScope} scopedFacts={scopedFacts} onChange={setTableScope} />

        {/* Four Illustrated Kid Game Cards. The whole card starts its game; the Play button has no
            onClick of its own because its click (tap, mouse or keyboard) bubbles up to the card. */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 items-stretch">
          {/* Mode 0: Number Drop (Falling Answers) */}
          <div
            onClick={() => handleRequestPlay('number_drop')}
            className="bg-white border-2 border-cyan-200 hover:border-cyan-400 rounded-3xl overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-all cursor-pointer select-none"
          >
            <div>
              <div className="aspect-[4/3] w-full bg-sky-100 overflow-hidden relative">
                {!imgFailed.number_drop ? (
                  <img
                    src={GAME_IMAGES.number_drop}
                    alt="ទម្លាក់លេខ"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed((prev) => ({ ...prev, number_drop: true }))}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-cyan-100 text-cyan-600">
                    <CloudRain className="w-16 h-16" />
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-extrabold text-slate-900">
                    ទម្លាក់លេខ
                  </h2>
                  <CloudRain className="w-6 h-6 text-cyan-500 shrink-0" />
                </div>

                <div className="flex items-center gap-3 text-xs font-mono font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1 text-rose-500">
                    <Heart className="w-4 h-4 fill-rose-500" />
                    <Heart className="w-4 h-4 fill-rose-500" />
                    <Heart className="w-4 h-4 fill-rose-500" />
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-600">
                    <Flame className="w-4 h-4" />
                    ×4
                  </span>
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-5 pb-4 sm:pb-5">
              <button
                type="button"
                className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-cyan-500 border-b-4 border-cyan-700 text-white font-display text-lg font-extrabold hover:bg-cyan-600 active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                លេង
              </button>
            </div>
          </div>

          {/* Mode 1: Speed Quiz */}
          <div
            onClick={() => handleRequestPlay('speed_quiz')}
            className="bg-white border-2 border-sky-200 hover:border-sky-400 rounded-3xl overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-all cursor-pointer select-none"
          >
            <div>
              <div className="aspect-[4/3] w-full bg-sky-100 overflow-hidden relative">
                {!imgFailed.speed_quiz ? (
                  <img
                    src={GAME_IMAGES.speed_quiz}
                    alt="Speed Quiz"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed((prev) => ({ ...prev, speed_quiz: true }))}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-sky-100 text-sky-600">
                    <Zap className="w-16 h-16" />
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-extrabold text-slate-900">
                    ឆ្លើយរហ័ស
                  </h2>
                  <Zap className="w-6 h-6 text-sky-500 fill-sky-400 shrink-0" />
                </div>

                <div className="flex items-center gap-3 text-xs font-mono font-bold text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1 text-sky-700">
                    <Clock className="w-4 h-4" />
                    60s
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-600">
                    <Flame className="w-4 h-4" />
                    ×4
                  </span>
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-5 pb-4 sm:pb-5">
              <button
                type="button"
                className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-sky-500 border-b-4 border-sky-700 text-white font-display text-lg font-extrabold hover:bg-sky-600 active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                លេង
              </button>
            </div>
          </div>

          {/* Mode 2: Memory Match */}
          <div
            onClick={() => handleRequestPlay('memory_match')}
            className="bg-white border-2 border-emerald-200 hover:border-emerald-400 rounded-3xl overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-all cursor-pointer select-none"
          >
            <div>
              <div className="aspect-[4/3] w-full bg-emerald-100 overflow-hidden relative">
                {!imgFailed.memory_match ? (
                  <img
                    src={GAME_IMAGES.memory_match}
                    alt="ផ្គូផ្គងប័ណ្ណ"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed((prev) => ({ ...prev, memory_match: true }))}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-emerald-100 text-emerald-600">
                    <Grid className="w-16 h-16" />
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-extrabold text-slate-900">
                    ផ្គូផ្គងប័ណ្ណ
                  </h2>
                  <Grid className="w-6 h-6 text-emerald-500 shrink-0" />
                </div>

                {/* Choosing the card count must not start the game */}
                <div className="grid grid-cols-2 gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setMemoryPairCount(6)}
                    className={`min-h-[42px] px-3 py-1.5 rounded-2xl text-xs font-display font-extrabold border-2 transition-colors cursor-pointer ${
                      memoryPairCount === 6
                        ? 'bg-emerald-500 text-white border-emerald-600'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    12 ប័ណ្ណ
                  </button>
                  <button
                    type="button"
                    onClick={() => setMemoryPairCount(8)}
                    className={`min-h-[42px] px-3 py-1.5 rounded-2xl text-xs font-display font-extrabold border-2 transition-colors cursor-pointer ${
                      memoryPairCount === 8
                        ? 'bg-emerald-500 text-white border-emerald-600'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    16 ប័ណ្ណ
                  </button>
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-5 pb-4 sm:pb-5">
              <button
                type="button"
                className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-lg font-extrabold hover:bg-emerald-600 active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                លេង
              </button>
            </div>
          </div>

          {/* Mode 3: Streak Climb */}
          <div
            onClick={() => handleRequestPlay('streak_challenge')}
            className="bg-white border-2 border-amber-200 hover:border-amber-400 rounded-3xl overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-all cursor-pointer select-none"
          >
            <div>
              <div className="aspect-[4/3] w-full bg-amber-100 overflow-hidden relative">
                {!imgFailed.streak_challenge ? (
                  <img
                    src={GAME_IMAGES.streak_challenge}
                    alt="ឆ្លើយជាប់គ្នា"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed((prev) => ({ ...prev, streak_challenge: true }))}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-amber-100 text-amber-600">
                    <Flame className="w-16 h-16" />
                  </div>
                )}
              </div>

              <div className="p-4 sm:p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-2xl font-extrabold text-slate-900">
                    ឆ្លើយជាប់គ្នា
                  </h2>
                  <Flame className="w-6 h-6 text-orange-500 fill-amber-400 shrink-0" />
                </div>

                <div className="flex items-center gap-3 text-xs font-mono font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1 text-rose-500">
                    <Heart className="w-4 h-4 fill-rose-500" />
                    <Heart className="w-4 h-4 fill-rose-500" />
                    <Heart className="w-4 h-4 fill-rose-500" />
                  </span>
                  <span className="inline-flex items-center gap-1 text-amber-700">
                    <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                    ∞
                  </span>
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-5 pb-4 sm:pb-5">
              <button
                type="button"
                className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-amber-400 border-b-4 border-amber-600 text-slate-950 font-display text-lg font-extrabold hover:bg-amber-300 active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                លេង
              </button>
            </div>
          </div>
        </section>

        <PreGamePlayerSheet
          open={pendingMode !== null}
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
      <div className="max-w-xl mx-auto space-y-5">
        <div className="bg-white border-2 border-amber-200 border-b-[6px] border-b-amber-300 rounded-3xl p-6 sm:p-8 text-center space-y-6">
          <div className="flex items-center justify-center gap-3">
            <AvatarBadge avatarId={activeProfile.avatarId} size="md" />
            <div className="w-16 h-16 rounded-2xl bg-amber-100 border-2 border-amber-300 text-amber-600 flex items-center justify-center">
              <Trophy className="w-9 h-9" />
            </div>
          </div>

          <div>
            <p className="text-xs font-extrabold text-sky-600">
              {formatGameModeLabel(summary.mode)} · {formatTableScopeLabel(summary.tableScope)}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-slate-900 mt-1 flex items-center justify-center gap-2 tabular-nums">
              <Star className="w-9 h-9 text-amber-400 fill-amber-400" />
              +{summary.score}
            </h1>
            <p className="font-display text-lg font-bold text-emerald-600 mt-1">
              {activeProfile.displayName}!
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 pt-2 border-t border-sky-100">
            <div className="py-3 px-2 rounded-2xl bg-emerald-50 border-2 border-emerald-200 flex flex-col items-center gap-1">
              <Target className="w-5 h-5 text-emerald-600" />
              <div className="font-mono text-2xl font-extrabold text-emerald-700 tabular-nums">
                {accuracy}%
              </div>
              <div className="text-[11px] font-mono font-bold text-emerald-600 tabular-nums">
                {summary.correctCount}/{summary.totalCount}
              </div>
            </div>
            <div className="py-3 px-2 rounded-2xl bg-amber-50 border-2 border-amber-200 flex flex-col items-center gap-1">
              <Flame className="w-5 h-5 text-orange-500 fill-amber-400" />
              <div className="font-mono text-2xl font-extrabold text-amber-700 tabular-nums">
                {summary.bestStreak}
              </div>
              <div className="text-[11px] font-bold text-amber-700">ជាប់គ្នា</div>
            </div>
            <div className="py-3 px-2 rounded-2xl bg-sky-50 border-2 border-sky-200 flex flex-col items-center gap-1">
              <Clock className="w-5 h-5 text-sky-600" />
              <div className="font-mono text-2xl font-extrabold text-sky-700 tabular-nums">
                {summary.durationSec}s
              </div>
              <div className="text-[11px] font-bold text-sky-700">ពេលវេលា</div>
            </div>
          </div>

          {summary.coins && <RoundCoinsLine coins={summary.coins} dailyLimit={coinState.dailyLimit} />}

          {summary.newlyUnlocked.length > 0 && (
            <div className="text-left p-4 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-2">
              <div className="flex items-center gap-1.5 text-sm font-display font-extrabold text-amber-900">
                <Award className="w-5 h-5 text-amber-600" />
                បានរង្វាន់ថ្មី!
              </div>
              <ul className="space-y-1 text-sm text-amber-950 font-bold">
                {summary.newlyUnlocked.map((u) => (
                  <li key={u.id} className="flex items-center gap-1.5">
                    <Star className="w-4 h-4 text-amber-500 fill-amber-400 shrink-0" />
                    <span>{u.title}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => startGame(summary.mode)}
              className="min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-base font-extrabold hover:bg-emerald-600 active:translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-5 h-5" />
              លេងម្តងទៀត
            </button>
            <button
              type="button"
              onClick={() => setScreen('TITLE_MENU')}
              className="min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-sky-100 border-b-4 border-sky-300 text-sky-900 font-display text-base font-extrabold hover:bg-sky-200 active:translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <Grid className="w-5 h-5" />
              ហ្គេម
            </button>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-amber-400 border-b-4 border-amber-600 text-slate-950 font-display text-base font-extrabold hover:bg-amber-300 active:translate-y-0.5 transition-all cursor-pointer whitespace-nowrap"
            >
              <Trophy className="w-5 h-5" />
              កំពូល
            </button>
          </div>
        </div>
      </div>
    );
  }

  // PLAYING SCREEN
  return (
    <div className="max-w-3xl mx-auto space-y-4 sm:space-y-5">
      {/* Compact Colorful Kid Game HUD */}
      <div className="bg-white border-2 border-sky-100 rounded-3xl p-3 sm:px-5 sm:py-3.5 space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:justify-between gap-3 shadow-xs">
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <AvatarBadge avatarId={activeProfile.avatarId} size="xs" />
            <span className="font-display font-extrabold text-sm text-slate-900 truncate max-w-[100px]">
              {activeProfile.displayName}
            </span>
          </div>

          <div className="flex items-center gap-2 text-sm tabular-nums">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-100 text-sky-800 font-mono font-extrabold">
              <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
              {score}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-800 font-mono font-extrabold">
              <Flame className="w-4 h-4 text-orange-500 fill-orange-400" />
              {streak}
              {comboLevel > 1 ? ` ×${comboLevel}` : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5 pt-2 border-t border-sky-100 sm:pt-0 sm:border-t-0">
          <div className="flex items-center gap-2">
            {selectedMode === 'speed_quiz' && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-mono text-base font-extrabold tabular-nums ${
                  timeLeft <= 10
                    ? 'bg-rose-100 text-rose-600'
                    : 'bg-sky-50 text-sky-900'
                }`}
              >
                <Clock className="w-4 h-4" />
                {timeLeft}s
              </span>
            )}

            {selectedMode === 'memory_match' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 font-mono text-xs sm:text-sm font-extrabold text-emerald-800 tabular-nums">
                <Clock className="w-4 h-4" />
                {memoryElapsed}s · {memoryMatchedPairs}/{memoryPairCount}
              </span>
            )}

            {(selectedMode === 'streak_challenge' || selectedMode === 'number_drop') && (
              <div className="flex items-center gap-1" aria-label={`${hearts} of 3 hearts`}>
                {[1, 2, 3].map((h) => (
                  <Heart
                    key={h}
                    className={`w-6 h-6 transition-transform ${
                      h <= hearts ? 'text-rose-500 fill-rose-500 scale-100' : 'text-slate-200 scale-90'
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
                  if (selectedMode === 'number_drop') {
                    setNumberDropFinishSignal((s) => s + 1);
                  } else {
                    finishRound();
                  }
                } else {
                  setScreen('TITLE_MENU');
                }
              }}
              className="min-h-[42px] px-3.5 py-1.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-xs font-display font-extrabold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              {totalCount > 0 ? 'បញ្ចប់' : 'ចេញ'}
            </button>
          </div>
        </div>
      </div>

      {/* Speed Quiz Colorful Timer Bar */}
      {selectedMode === 'speed_quiz' && (
        <div className="w-full h-3.5 rounded-full bg-sky-100 border border-sky-200 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              timeLeft <= 10 ? 'bg-rose-500' : timeLeft <= 25 ? 'bg-amber-400' : 'bg-sky-500'
            }`}
            style={{ width: `${(timeLeft / SPEED_DURATION_SEC) * 100}%` }}
          />
        </div>
      )}

      {/* Active Arena */}
      {selectedMode === 'number_drop' ? (
        <NumberDropGame
          key={numberDropKey}
          scopedFacts={scopedFacts}
          tableScope={tableScope}
          finishSignal={numberDropFinishSignal}
          onMetricsChange={({ score: s, streak: st, hearts: h, totalCount: tc }) => {
            setScore(s);
            setStreak(st);
            setHearts(h);
            setTotalCount(tc);
          }}
          onFinishRound={(result) => finishRound(result)}
        />
      ) : selectedMode !== 'memory_match' ? (
        <div className="classroom-grid-bg border-2 border-sky-200 border-b-[6px] border-b-sky-300 rounded-3xl p-5 sm:p-10 space-y-6 sm:space-y-8">
          <div className="text-center space-y-2">
            <div className="font-mono text-xs font-bold text-sky-700 tabular-nums">
              #{totalCount + 1} · {formatTableScopeLabel(tableScope)}
            </div>
            <div className="font-display text-6xl sm:text-8xl font-extrabold text-slate-900 tracking-tight tabular-nums py-2">
              {currentFact.a} <span className="text-sky-500">×</span> {currentFact.b}{' '}
              <span className="text-amber-400">= ?</span>
            </div>

            <div className="min-h-[32px] flex items-center justify-center">
              {feedback?.status === 'correct' && (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-2xl bg-emerald-100 text-base font-display font-extrabold text-emerald-700 tabular-nums">
                  <CheckCircle2 className="w-5 h-5" />
                  {currentFact.a} × {currentFact.b} = {feedback.expected}
                </span>
              )}
              {feedback?.status === 'wrong' && (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-2xl bg-rose-100 text-base font-display font-extrabold text-rose-700 tabular-nums">
                  <XCircle className="w-5 h-5" />
                  {currentFact.a} × {currentFact.b} = {feedback.expected}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 max-w-xl mx-auto">
            {choices.map((choice, idx) => {
              let btnStyle = `${CHOICE_BTN_PALETTE[idx % CHOICE_BTN_PALETTE.length]} border-2 border-b-[6px]`;
              let statusIcon: React.ReactNode = null;

              if (feedback) {
                if (choice === feedback.expected) {
                  btnStyle =
                    'bg-emerald-500 border-2 border-emerald-600 border-b-[6px] border-b-emerald-700 text-white scale-[1.02]';
                  statusIcon = <CheckCircle2 className="w-7 h-7 shrink-0" />;
                } else if (choice === feedback.picked && feedback.status === 'wrong') {
                  btnStyle =
                    'bg-rose-500 border-2 border-rose-600 border-b-[6px] border-b-rose-700 text-white';
                  statusIcon = <XCircle className="w-7 h-7 shrink-0" />;
                } else {
                  btnStyle =
                    'bg-slate-100 border-2 border-slate-200 border-b-[4px] border-b-slate-300 text-slate-400 opacity-60';
                }
              }

              return (
                <button
                  key={`${choice}_${idx}`}
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={() => handleQuizAnswer(choice)}
                  className={`relative min-h-[82px] sm:min-h-[98px] py-4 px-3 rounded-2xl font-display text-4xl sm:text-5xl font-extrabold tabular-nums inline-flex items-center justify-center gap-2 transition-all active:translate-y-0.5 cursor-pointer ${btnStyle}`}
                >
                  <span className="hidden sm:block absolute top-2.5 left-3.5 text-xs font-mono opacity-60">
                    {idx + 1}
                  </span>
                  {statusIcon}
                  <span>{choice}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Active Arena: Colorful Memory Match Board */
        <div className="bg-white border-2 border-emerald-200 rounded-3xl p-2.5 sm:p-6 shadow-xs">
          <div
            className={`grid gap-2 sm:gap-3 ${
              memoryPairCount === 8 ? 'grid-cols-4' : 'grid-cols-3 sm:grid-cols-4'
            }`}
          >
            {memoryTiles.map((tile) => {
              const isOpen = tile.matched || openTileIds.includes(tile.uid);
              const eqParts = tile.kind === 'equation' ? tile.pairKey.split('x') : null;
              return (
                <button
                  key={tile.uid}
                  type="button"
                  disabled={tile.matched || memoryLocked}
                  onClick={() => handleMemoryFlip(tile.uid)}
                  className={`min-h-[82px] sm:min-h-[108px] rounded-2xl border-2 border-b-[5px] flex flex-col items-center justify-center px-1 py-1.5 sm:p-2 transition-all active:translate-y-0.5 cursor-pointer select-none ${
                    tile.matched
                      ? 'bg-emerald-100 border-emerald-400 border-b-emerald-500 text-emerald-900'
                      : isOpen
                        ? tile.kind === 'equation'
                          ? 'bg-sky-100 border-sky-400 border-b-sky-500 text-sky-950'
                          : 'bg-amber-100 border-amber-400 border-b-amber-500 text-amber-950'
                        : 'bg-sky-500 border-sky-600 border-b-sky-700 text-white hover:bg-sky-600'
                  }`}
                >
                  {isOpen ? (
                    <>
                      {tile.matched && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mb-0.5 shrink-0" />
                      )}
                      {eqParts && eqParts.length === 2 ? (
                        <span className="inline-flex items-center justify-center gap-0.5 sm:gap-1 font-display text-lg sm:text-2xl font-extrabold tabular-nums whitespace-nowrap leading-none">
                          <span>{eqParts[0]}</span>
                          <span className="opacity-75">×</span>
                          <span>{eqParts[1]}</span>
                        </span>
                      ) : (
                        <span className="font-display text-xl sm:text-2xl font-extrabold tabular-nums whitespace-nowrap leading-none">
                          {tile.label}
                        </span>
                      )}
                    </>
                  ) : (
                    <Star className="w-8 h-8 text-amber-300 fill-amber-300" />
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
