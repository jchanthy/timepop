import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Cloud, Sparkles, XCircle } from 'lucide-react';
import { launchFireworks } from '../lib/fireworks';
import {
  ALL_FACTS,
  formatTableScopeLabel,
  generateDropChoices,
  shuffleArray,
} from '../lib/mathData';
import { playComboMilestone, playCorrectSound, playHeartLost } from '../lib/sound';
import { MultiplicationFact, RoundFactResult, TableScope } from '../types';

export interface NumberDropRoundResult {
  score: number;
  correctCount: number;
  totalCount: number;
  bestStreak: number;
  factResults: RoundFactResult[];
}

interface NumberDropGameProps {
  scopedFacts: MultiplicationFact[];
  tableScope: TableScope;
  finishSignal: number;
  onMetricsChange: (metrics: {
    score: number;
    streak: number;
    hearts: number;
    totalCount: number;
  }) => void;
  onFinishRound: (result: NumberDropRoundResult) => void;
}

interface DropBubble {
  id: string;
  value: number;
  isCorrect: boolean;
  laneIndex: number;
  laneCount: number;
  colorIndex: number;
  status: 'falling' | 'popped_correct' | 'popped_wrong' | 'cleared';
}

interface BubblePhysics {
  id: string;
  laneIndex: number;
  laneCount: number;
  y: number;
  speed: number;
  phase: number;
  swayAmp: number;
  active: boolean;
  isCorrect: boolean;
}

interface FloatingPop {
  id: string;
  x: number;
  y: number;
  text: string;
  kind: 'correct' | 'wrong';
}

const BUBBLE_COLORS = [
  'bg-sky-500 border-sky-300 border-b-sky-700 text-white shadow-sky-500/30',
  'bg-emerald-500 border-emerald-300 border-b-emerald-700 text-white shadow-emerald-500/30',
  'bg-amber-400 border-amber-200 border-b-amber-600 text-slate-950 shadow-amber-400/35',
  'bg-rose-500 border-rose-300 border-b-rose-700 text-white shadow-rose-500/30',
  'bg-violet-500 border-violet-300 border-b-violet-700 text-white shadow-violet-500/30',
  'bg-orange-500 border-orange-300 border-b-orange-700 text-white shadow-orange-500/30',
];

export function NumberDropGame({
  scopedFacts,
  tableScope,
  finishSignal,
  onMetricsChange,
  onFinishRound,
}: NumberDropGameProps) {
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const bubbleDomRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const physicsRef = useRef<BubblePhysics[]>([]);
  const waveIdRef = useRef(0);
  const pausedRef = useRef(false);
  const endedRef = useRef(false);
  const timeoutsRef = useRef<number[]>([]);

  // Authoritative live metrics kept in ref for instant RAF / finish access
  const statsRef = useRef({
    score: 0,
    streak: 0,
    bestStreak: 0,
    correctCount: 0,
    totalCount: 0,
    hearts: 3,
    factResults: [] as RoundFactResult[],
  });

  const [currentFact, setCurrentFact] = useState<MultiplicationFact>(() => {
    const pool = scopedFacts.length > 0 ? scopedFacts : ALL_FACTS;
    return pool[Math.floor(Math.random() * pool.length)] ?? ALL_FACTS[0];
  });
  const currentFactRef = useRef<MultiplicationFact>(currentFact);
  currentFactRef.current = currentFact;

  const [drops, setDrops] = useState<DropBubble[]>([]);
  const [floatingPops, setFloatingPops] = useState<FloatingPop[]>([]);
  const [bottomFeedback, setBottomFeedback] = useState<{
    status: 'correct' | 'wrong';
    equation: string;
  } | null>(null);
  const [level, setLevel] = useState(1);
  const [nearBottomWarning, setNearBottomWarning] = useState(false);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timeoutsRef.current.push(id);
    return id;
  }, []);

  const triggerEnd = useCallback(() => {
    if (endedRef.current) return;
    endedRef.current = true;
    pausedRef.current = true;
    const s = statsRef.current;
    onFinishRound({
      score: s.score,
      correctCount: s.correctCount,
      totalCount: Math.max(1, s.totalCount),
      bestStreak: s.bestStreak,
      factResults: s.factResults,
    });
  }, [onFinishRound]);

  // Respond if the player clicks the top HUD "បញ្ចប់" button
  const prevFinishSignalRef = useRef(finishSignal);
  useEffect(() => {
    if (finishSignal !== prevFinishSignalRef.current) {
      prevFinishSignalRef.current = finishSignal;
      triggerEnd();
    }
  }, [finishSignal, triggerEnd]);

  const spawnWaveForFact = useCallback((fact: MultiplicationFact, nextCorrectCount: number) => {
    if (endedRef.current) return;
    waveIdRef.current += 1;
    const waveId = waveIdRef.current;

    const arenaWidth = arenaRef.current?.clientWidth ?? 360;
    const isNarrow = arenaWidth < 430;
    const bubbleCount = isNarrow ? 5 : 6;
    const values = generateDropChoices(fact.a, fact.b, bubbleCount);
    const laneOrder = shuffleArray(Array.from({ length: bubbleCount }, (_, i) => i));
    const colorOrder = shuffleArray(Array.from({ length: BUBBLE_COLORS.length }, (_, i) => i));

    // Gentle speed that ramps smoothly as kids score more answers
    const baseSpeed = Math.min(96, 44 + nextCorrectCount * 2.4);
    const nextLevel = Math.floor(nextCorrectCount / 4) + 1;
    setLevel(nextLevel);
    setNearBottomWarning(false);

    const newDrops: DropBubble[] = [];
    const newPhysics: BubblePhysics[] = [];

    values.forEach((val, idx) => {
      const id = `w${waveId}_b${idx}`;
      const laneIndex = laneOrder[idx];
      const isCorrect = val === fact.product;
      // Stagger start Y just above top edge so all numbers rain into view quickly
      const startY = -28 - idx * 18 - Math.random() * 10;
      // Keep the correct bubble slightly gentler if it starts earliest so kids have fair reading time
      const speed = baseSpeed + (Math.random() * 14 - 5) - (isCorrect ? 3 : 0);

      newDrops.push({
        id,
        value: val,
        isCorrect,
        laneIndex,
        laneCount: bubbleCount,
        colorIndex: colorOrder[idx % colorOrder.length],
        status: 'falling',
      });

      newPhysics.push({
        id,
        laneIndex,
        laneCount: bubbleCount,
        y: startY,
        speed: Math.max(38, speed),
        phase: Math.random() * Math.PI * 2,
        swayAmp: isNarrow ? 3 : 6,
        active: true,
        isCorrect,
      });
    });

    physicsRef.current = newPhysics;
    bubbleDomRefs.current = {};
    pausedRef.current = false;
    setDrops(newDrops);
  }, []);

  const pickNextFact = useCallback(
    (previousKey?: string) => {
      const pool = scopedFacts.length > 0 ? scopedFacts : ALL_FACTS;
      const filtered = pool.length > 1 ? pool.filter((f) => f.key !== previousKey) : pool;
      return filtered[Math.floor(Math.random() * filtered.length)] ?? ALL_FACTS[0];
    },
    [scopedFacts]
  );

  // Launch initial wave on mount
  useEffect(() => {
    const first = pickNextFact();
    setCurrentFact(first);
    currentFactRef.current = first;
    spawnWaveForFact(first, 0);
    onMetricsChange({ score: 0, streak: 0, hearts: 3, totalCount: 0 });

    return () => {
      timeoutsRef.current.forEach((id) => window.clearTimeout(id));
      timeoutsRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCorrectBubbleMissed = useCallback(() => {
    if (pausedRef.current || endedRef.current) return;
    pausedRef.current = true;

    const fact = currentFactRef.current;
    const s = statsRef.current;
    const nextHearts = Math.max(0, s.hearts - 1);
    const nextTotal = s.totalCount + 1;
    const nextResults = [...s.factResults, { key: fact.key, correct: false }];

    statsRef.current = {
      ...s,
      hearts: nextHearts,
      streak: 0,
      totalCount: nextTotal,
      factResults: nextResults,
    };

    onMetricsChange({
      score: s.score,
      streak: 0,
      hearts: nextHearts,
      totalCount: nextTotal,
    });

    playHeartLost();
    setNearBottomWarning(false);
    setBottomFeedback({
      status: 'wrong',
      equation: `${fact.a} × ${fact.b} = ${fact.product}`,
    });
    setDrops((prev) => prev.map((d) => ({ ...d, status: 'cleared' })));

    scheduleTimeout(() => {
      setBottomFeedback(null);
      if (nextHearts <= 0) {
        triggerEnd();
      } else {
        const nextFact = pickNextFact(fact.key);
        setCurrentFact(nextFact);
        currentFactRef.current = nextFact;
        spawnWaveForFact(nextFact, statsRef.current.correctCount);
      }
    }, 900);
  }, [onMetricsChange, pickNextFact, scheduleTimeout, spawnWaveForFact, triggerEnd]);

  // Silky-smooth 60fps falling animation loop via direct DOM transforms
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const arena = arenaRef.current;
      if (arena && !pausedRef.current && !endedRef.current) {
        const width = arena.clientWidth;
        const height = arena.clientHeight;
        const bubbleSize = width < 430 ? 64 : 78;
        const padX = 10;
        const usableW = Math.max(bubbleSize, width - padX * 2);

        let correctMissed = false;
        let warningActive = false;

        for (const p of physicsRef.current) {
          if (!p.active) continue;

          p.y += p.speed * dt;
          p.phase += dt * 2.4;

          const laneW = usableW / p.laneCount;
          const baseX = padX + laneW * p.laneIndex + (laneW - bubbleSize) / 2;
          const swayX = Math.sin(p.phase) * p.swayAmp;
          const clampedX = Math.max(6, Math.min(width - bubbleSize - 6, baseX + swayX));

          const el = bubbleDomRefs.current[p.id];
          if (el) {
            el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
          }

          if (p.isCorrect && p.y > height * 0.68) {
            warningActive = true;
          }

          // Check if bubble reached the bottom catcher edge
          if (p.y > height - bubbleSize * 0.25) {
            p.active = false;
            if (p.isCorrect) {
              correctMissed = true;
            } else if (el) {
              el.style.opacity = '0';
              el.style.pointerEvents = 'none';
            }
          }
        }

        setNearBottomWarning((prev) => (prev === warningActive ? prev : warningActive));

        if (correctMissed) {
          handleCorrectBubbleMissed();
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [handleCorrectBubbleMissed]);

  const spawnFloatingPop = useCallback(
    (x: number, y: number, text: string, kind: 'correct' | 'wrong') => {
      const popId = `pop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setFloatingPops((prev) => [...prev, { id: popId, x, y, text, kind }]);
      scheduleTimeout(() => {
        setFloatingPops((prev) => prev.filter((p) => p.id !== popId));
      }, 650);
    },
    [scheduleTimeout]
  );

  const handleTapDrop = useCallback(
    (drop: DropBubble, e: React.PointerEvent<HTMLButtonElement>) => {
      if (pausedRef.current || endedRef.current || drop.status !== 'falling') return;

      const phys = physicsRef.current.find((p) => p.id === drop.id);
      if (!phys || !phys.active) return;

      const arenaRect = arenaRef.current?.getBoundingClientRect();
      const localX = arenaRect ? e.clientX - arenaRect.left : 140;
      const localY = arenaRect ? e.clientY - arenaRect.top : 160;
      const fact = currentFactRef.current;
      const s = statsRef.current;

      if (drop.isCorrect) {
        pausedRef.current = true;
        phys.active = false;

        const nextStreak = s.streak + 1;
        const nextBestStreak = Math.max(s.bestStreak, nextStreak);
        const nextCorrect = s.correctCount + 1;
        const nextTotal = s.totalCount + 1;
        const comboMultiplier =
          nextStreak >= 10 ? 4 : nextStreak >= 6 ? 3 : nextStreak >= 3 ? 2 : 1;
        const gained = 15 * comboMultiplier;
        const nextScore = s.score + gained;
        const nextResults = [...s.factResults, { key: fact.key, correct: true }];

        statsRef.current = {
          ...s,
          score: nextScore,
          streak: nextStreak,
          bestStreak: nextBestStreak,
          correctCount: nextCorrect,
          totalCount: nextTotal,
          factResults: nextResults,
        };

        onMetricsChange({
          score: nextScore,
          streak: nextStreak,
          hearts: s.hearts,
          totalCount: nextTotal,
        });

        const isCombo = nextStreak === 3 || nextStreak === 6 || nextStreak === 10;
        if (isCombo) {
          playComboMilestone();
        } else {
          playCorrectSound(nextStreak);
        }

        // Launch colorful fireworks right where the kid popped the bubble!
        const normX = Math.max(0.12, Math.min(0.88, e.clientX / Math.max(1, window.innerWidth)));
        const normY = Math.max(0.12, Math.min(0.82, e.clientY / Math.max(1, window.innerHeight)));
        launchFireworks(isCombo ? 'combo' : 'normal', { x: normX, y: normY });

        spawnFloatingPop(
          localX,
          localY,
          comboMultiplier > 1 ? `+${gained} ×${comboMultiplier}` : `+${gained}`,
          'correct'
        );

        setNearBottomWarning(false);
        setBottomFeedback({
          status: 'correct',
          equation: `${fact.a} × ${fact.b} = ${fact.product}`,
        });

        setDrops((prev) =>
          prev.map((d) =>
            d.id === drop.id ? { ...d, status: 'popped_correct' } : { ...d, status: 'cleared' }
          )
        );

        scheduleTimeout(() => {
          setBottomFeedback(null);
          const nextFact = pickNextFact(fact.key);
          setCurrentFact(nextFact);
          currentFactRef.current = nextFact;
          spawnWaveForFact(nextFact, nextCorrect);
        }, 520);
      } else {
        // Wrong bubble tapped: pop it red, deduct 1 heart, let kid keep hunting if hearts remain
        phys.active = false;
        const nextHearts = Math.max(0, s.hearts - 1);
        const nextTotal = s.totalCount + 1;
        const nextResults = [...s.factResults, { key: fact.key, correct: false }];

        statsRef.current = {
          ...s,
          hearts: nextHearts,
          streak: 0,
          totalCount: nextTotal,
          factResults: nextResults,
        };

        onMetricsChange({
          score: s.score,
          streak: 0,
          hearts: nextHearts,
          totalCount: nextTotal,
        });

        playHeartLost();
        spawnFloatingPop(localX, localY, '✕', 'wrong');

        setDrops((prev) =>
          prev.map((d) => (d.id === drop.id ? { ...d, status: 'popped_wrong' } : d))
        );

        if (nextHearts <= 0) {
          pausedRef.current = true;
          setBottomFeedback({
            status: 'wrong',
            equation: `${fact.a} × ${fact.b} = ${fact.product}`,
          });
          scheduleTimeout(() => {
            triggerEnd();
          }, 800);
        }
      }
    },
    [onMetricsChange, pickNextFact, scheduleTimeout, spawnFloatingPop, spawnWaveForFact, triggerEnd]
  );

  return (
    <div className="bg-white border-2 border-cyan-200 border-b-[6px] border-b-cyan-300 rounded-3xl overflow-hidden shadow-xs select-none">
      {/* Falling Sky Arena */}
      <div
        ref={arenaRef}
        className="relative w-full h-[380px] sm:h-[450px] overflow-hidden bg-gradient-to-b from-sky-300/80 via-sky-100 to-cyan-50 touch-none"
      >
        {/* Soft Decorative Sky Clouds */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-2 flex items-start justify-between px-4 opacity-55"
        >
          <Cloud className="w-16 h-16 text-white fill-white -mt-2" />
          <Cloud className="w-20 h-20 text-white fill-white mt-1 hidden sm:block" />
          <Cloud className="w-14 h-14 text-white fill-white" />
        </div>

        {/* Subtle Level & Table Tag in Top-Left (no z-index: falling numbers must paint above it) */}
        <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/85 backdrop-blur-xs border border-sky-200 text-xs font-mono font-extrabold text-sky-700 tabular-nums shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            Lv.{level}
          </span>
          <span className="px-2.5 py-1 rounded-xl bg-white/80 backdrop-blur-xs border border-sky-200 text-xs font-bold text-slate-700">
            {formatTableScopeLabel(tableScope)}
          </span>
        </div>

        {/* Falling Glossy Number Bubbles */}
        {drops.map((drop) => {
          const palette = BUBBLE_COLORS[drop.colorIndex % BUBBLE_COLORS.length];
          const isPoppedCorrect = drop.status === 'popped_correct';
          const isPoppedWrong = drop.status === 'popped_wrong';
          const isCleared = drop.status === 'cleared';

          return (
            <button
              key={drop.id}
              ref={(el) => {
                bubbleDomRefs.current[drop.id] = el;
              }}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleTapDrop(drop, e);
              }}
              disabled={drop.status !== 'falling'}
              aria-label={`ចម្លើយ ${drop.value}`}
              style={{
                transform: 'translate3d(-120px, -120px, 0)',
                willChange: 'transform',
              }}
              className={`absolute top-0 left-0 w-16 h-16 sm:w-[78px] sm:h-[78px] rounded-full border-[3px] border-b-[6px] font-display text-3xl sm:text-4xl font-extrabold tabular-nums flex items-center justify-center shadow-lg transition-opacity duration-200 cursor-pointer ${
                isPoppedCorrect
                  ? 'bg-emerald-500 border-emerald-200 border-b-emerald-700 text-white opacity-0 scale-125 pointer-events-none'
                  : isPoppedWrong
                    ? 'bg-rose-500 border-rose-200 border-b-rose-700 text-white opacity-0 scale-75 pointer-events-none'
                    : isCleared
                      ? `${palette} opacity-0 pointer-events-none`
                      : `${palette} active:scale-95`
              }`}
            >
              {/* Glossy Bubble Shine */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1.5 left-3 w-4 h-2 rounded-full bg-white/45 -rotate-25"
              />
              <span className="leading-none drop-shadow-xs">{drop.value}</span>
            </button>
          );
        })}

        {/* Floating Score / Pop Feedback */}
        {floatingPops.map((pop) => (
          <div
            key={pop.id}
            style={{ left: pop.x, top: pop.y }}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-20 font-display text-2xl sm:text-3xl font-extrabold whitespace-nowrap drop-shadow-sm animate-bounce ${
              pop.kind === 'correct' ? 'text-emerald-600' : 'text-rose-500'
            }`}
          >
            {pop.text}
          </div>
        ))}

        {/* Bottom Catcher Warning Rail */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-3 transition-colors duration-200 ${
            nearBottomWarning
              ? 'bg-gradient-to-t from-amber-400/75 to-transparent'
              : 'bg-gradient-to-t from-sky-300/35 to-transparent'
          }`}
        />
      </div>

      {/* Bottom Multiplication Question Dock */}
      <div
        className={`relative border-t-4 px-4 py-3.5 sm:py-4 text-center transition-colors ${
          bottomFeedback?.status === 'correct'
            ? 'bg-emerald-50 border-emerald-400'
            : bottomFeedback?.status === 'wrong'
              ? 'bg-rose-50 border-rose-400'
              : nearBottomWarning
                ? 'bg-amber-50/90 border-amber-400'
                : 'bg-white border-cyan-300'
        }`}
      >
        <div className="min-h-[26px] flex items-center justify-center mb-1">
          {bottomFeedback?.status === 'correct' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-xl bg-emerald-100 text-sm font-display font-extrabold text-emerald-700 tabular-nums">
              <CheckCircle2 className="w-4 h-4" />
              {bottomFeedback.equation}
            </span>
          ) : bottomFeedback?.status === 'wrong' ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-xl bg-rose-100 text-sm font-display font-extrabold text-rose-700 tabular-nums">
              <XCircle className="w-4 h-4" />
              {bottomFeedback.equation}
            </span>
          ) : (
            <span className="text-xs font-bold text-cyan-700">
              ចុចចម្លើយដែលកំពុងធ្លាក់ចុះ!
            </span>
          )}
        </div>

        <div className="font-display text-[clamp(2.5rem,11vw,3.75rem)] leading-none font-extrabold text-slate-900 tracking-tight tabular-nums whitespace-nowrap">
          {currentFact.a} <span className="text-cyan-500">×</span> {currentFact.b}{' '}
          <span className="text-amber-400">= ?</span>
        </div>
      </div>
    </div>
  );
}
