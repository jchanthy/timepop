import { FactMasteryEntry, FactMasteryMap, MultiplicationFact, TableScope } from '../types';

export const TABLES = [2, 3, 4, 5, 6, 7, 8, 9] as const;
export const MULTIPLIERS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export const ALL_FACTS: MultiplicationFact[] = TABLES.flatMap((a) =>
  MULTIPLIERS.map((b) => ({
    key: `${a}x${b}`,
    a,
    b,
    product: a * b,
  }))
);

export const FACT_BY_KEY: Record<string, MultiplicationFact> = Object.fromEntries(
  ALL_FACTS.map((f) => [f.key, f])
);

export function getFactMastery(map: FactMasteryMap, key: string): FactMasteryEntry {
  return map[key] ?? { a: 0, c: 0, s: 0, l: 0 };
}

export function applyFactAttempt(
  map: FactMasteryMap,
  key: string,
  correct: boolean
): FactMasteryMap {
  if (!FACT_BY_KEY[key]) return map;
  const prev = getFactMastery(map, key);
  const attempts = Math.min(prev.a + 1, 9999);
  const correctCount = Math.min(prev.c + (correct ? 1 : 0), attempts);
  const streak = correct ? Math.min(prev.s + 1, 999) : 0;
  // Mastery rules: 2+ consecutive correct or (3+ correct with >=75% accuracy) => Mastered (2).
  // Any attempt with at least 1 correct or currently practicing => Learning (1).
  let level: 0 | 1 | 2 = prev.l;
  if (correct) {
    if (streak >= 2 || (correctCount >= 3 && correctCount / attempts >= 0.75)) {
      level = 2;
    } else {
      level = 1;
    }
  } else {
    level = prev.l === 2 ? 1 : 1;
  }

  return {
    ...map,
    [key]: { a: attempts, c: correctCount, s: streak, l: level },
  };
}

export function countMasteredFacts(map: FactMasteryMap): number {
  let count = 0;
  for (const fact of ALL_FACTS) {
    if (map[fact.key]?.l === 2) count++;
  }
  return count;
}

export function getTableMasteryStats(map: FactMasteryMap, table: number) {
  let mastered = 0;
  let learning = 0;
  let attempts = 0;
  let correct = 0;
  for (const b of MULTIPLIERS) {
    const entry = map[`${table}x${b}`];
    if (entry) {
      if (entry.l === 2) mastered++;
      else if (entry.l === 1) learning++;
      attempts += entry.a;
      correct += entry.c;
    }
  }
  return {
    table,
    total: 9,
    mastered,
    learning,
    unseen: 9 - mastered - learning,
    accuracyPct: attempts > 0 ? Math.round((correct / attempts) * 100) : 0,
  };
}

export function getWeakFacts(map: FactMasteryMap): MultiplicationFact[] {
  const scored = ALL_FACTS.map((fact) => {
    const m = getFactMastery(map, fact.key);
    const acc = m.a > 0 ? m.c / m.a : 0.45;
    // Prioritize attempted-but-missed, then unseen, then mastered last
    const priority =
      m.l === 1 && m.s === 0
        ? 0
        : m.l === 1
          ? 1 + acc
          : m.l === 0
            ? 2 + fact.a * 0.05
            : 4 + acc;
    return { fact, priority };
  });
  scored.sort((x, y) => x.priority - y.priority);
  return scored.slice(0, 18).map((s) => s.fact);
}

export function filterFactsByScope(
  scope: TableScope,
  map: FactMasteryMap
): MultiplicationFact[] {
  if (scope === 'all') return [...ALL_FACTS];
  if (scope === 'easy') return ALL_FACTS.filter((f) => f.a >= 2 && f.a <= 5);
  if (scope === 'tricky') return ALL_FACTS.filter((f) => f.a >= 6 && f.a <= 9);
  if (scope === 'weak') {
    const weak = getWeakFacts(map);
    return weak.length >= 6 ? weak : [...ALL_FACTS];
  }
  const tableNum = Number(scope);
  if (tableNum >= 2 && tableNum <= 9) {
    return ALL_FACTS.filter((f) => f.a === tableNum);
  }
  return [...ALL_FACTS];
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateAnswerChoices(a: number, b: number): number[] {
  const correct = a * b;
  const candidates = new Set<number>([correct]);

  const plausibleOffsets = [
    a * (b + 1),
    a * Math.max(1, b - 1),
    (a + 1) * b,
    Math.max(2, a - 1) * b,
    correct + a,
    correct - a,
    correct + b,
    correct - b,
    correct + 2,
    correct - 2,
    correct + 10,
    correct - 10,
  ].filter((n) => n >= 2 && n <= 81 && n !== correct);

  const shuffled = shuffleArray(plausibleOffsets);
  for (const val of shuffled) {
    if (candidates.size >= 4) break;
    candidates.add(val);
  }

  let fallback = 2;
  while (candidates.size < 4) {
    if (fallback !== correct) candidates.add(fallback);
    fallback += 3;
  }

  return shuffleArray(Array.from(candidates));
}

export function generateDropChoices(a: number, b: number, count = 6): number[] {
  const correct = a * b;
  const candidates = new Set<number>([correct]);

  const plausibleOffsets = [
    a * (b + 1),
    a * Math.max(1, b - 1),
    (a + 1) * b,
    Math.max(2, a - 1) * b,
    a * (b + 2),
    a * Math.max(1, b - 2),
    correct + a,
    correct - a,
    correct + b,
    correct - b,
    correct + 2,
    correct - 2,
    correct + 4,
    correct - 4,
    correct + 10,
    correct - 10,
  ].filter((n) => n >= 2 && n <= 81 && n !== correct);

  const shuffled = shuffleArray(plausibleOffsets);
  for (const val of shuffled) {
    if (candidates.size >= count) break;
    candidates.add(val);
  }

  let fallback = 2;
  while (candidates.size < count) {
    if (fallback !== correct && fallback <= 81) candidates.add(fallback);
    fallback += 3;
  }

  return shuffleArray(Array.from(candidates));
}

/**
 * Returns ISO-8601 week key formatted as YYYY-Www (e.g. "2026-W48").
 */
export function getISOWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getWeekResetCountdown(now: Date = new Date()): {
  days: number;
  hours: number;
  minutes: number;
  label: string;
} {
  // Next Monday 00:00 local time
  const nextMonday = new Date(now);
  const day = now.getDay(); // 0=Sun, 1=Mon, ...
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  nextMonday.setDate(now.getDate() + daysUntilMonday);
  nextMonday.setHours(0, 0, 0, 0);

  const diffMs = Math.max(0, nextMonday.getTime() - now.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  return {
    days,
    hours,
    minutes,
    label: `${days}ថ្ងៃ ${hours}ម៉ោង`,
  };
}

export function formatTableScopeLabel(scope: TableScope): string {
  if (scope === 'all') return 'ទាំងអស់ (2×–9×)';
  if (scope === 'easy') return 'ងាយ (2×–5×)';
  if (scope === 'tricky') return 'ពិបាក (6×–9×)';
  if (scope === 'weak') return 'រៀនឡើងវិញ';
  return `មេគុណ ${scope}×`;
}

export function formatGameModeLabel(mode: string): string {
  switch (mode) {
    case 'flashcards':
      return 'ប័ណ្ណរៀន';
    case 'speed_quiz':
      return 'ឆ្លើយរហ័ស';
    case 'memory_match':
      return 'ផ្គូផ្គងប័ណ្ណ';
    case 'streak_challenge':
      return 'ឆ្លើយជាប់គ្នា';
    case 'number_drop':
      return 'ទម្លាក់លេខ';
    default:
      return mode;
  }
}
