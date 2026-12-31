import { CompletedRoundPayload } from '../types';
import { FACT_BY_KEY } from './mathData';

/**
 * Coins (កាក់): what a kid earns for checked game answers, and what a parent changes into real
 * money by hand. The app only keeps the record. It never moves money.
 *
 * Coins are separate from points, so asking for money never changes the ranking. They are saved in
 * this browser only and are never sent to Firebase.
 *
 * One right answer is a tenth of a coin. So all `coins` and limits here and in the saved data count
 * tenths: 340 is 34 coins. `wholeCoins` and `formatCoins` make the numbers that people see.
 */

export const COINS_STORAGE_KEY = 'timespop_coins_v1';

export const ANSWERS_PER_COIN = 10;
/** Kids change coins into money in steps of 10 coins. */
export const ASK_STEP = 100;
/** Half a coin. The rules in the piggy bank say so in words. */
export const NEW_FACT_COINS = 5;
/** A fact counts as newly learned once it was right on this many different days. */
export const NEW_FACT_DAYS = 3;

/** What a parent can choose. Whole hundreds, so one coin is always a whole number of riel. */
export const MONEY_STEPS = [100, 200, 500, 1000, 1500, 2000, 3000, 5000, 10000];
export const DAILY_LIMIT_STEPS = [50, 100, 150, 200, 300];

export const MAX_GOAL_RIEL = 10_000_000;

/** A tablet that was put down in the middle of a game is not practicing. */
const MAX_SECONDS_PER_ANSWER = 20;
const MAX_WRONG_PINS = 5;
const PIN_WAIT_MS = 60_000;
const DAYS_KEPT = 30;
const HISTORY_KEPT = 500;

export interface Kid {
  profileId: string;
  name: string;
  avatarId: string;
}

/** What the kid did since they last asked for money. */
export interface Effort {
  correct: number;
  seconds: number;
  days: string[];
  newFacts: string[];
  tables: number[];
}

export interface MoneyRequest {
  coins: number;
  /** Fixed when the kid asks, so a new price never changes what was promised. */
  riel: number;
  effort: Effort;
  askedAtMs: number;
}

interface SavingsGoal {
  name: string;
  riel: number;
}

interface PracticeDay {
  day: string;
  coins: number;
  /** Coins from each table that day. */
  tables: Record<string, number>;
}

export interface Wallet {
  /** Kept here too, so a parent still knows whose coins these are after a profile is deleted. */
  name: string;
  avatarId: string;
  coins: number;
  /** The last days that gave coins, newest at the end. */
  days: PracticeDay[];
  /** On how many different days each fact was right, and the last of them. */
  facts: Record<string, { days: number; last: string }>;
  effort: Effort;
  request: MoneyRequest | null;
  goal: SavingsGoal | null;
}

export interface CoinEvent {
  kind: 'paid' | 'not_yet' | 'added' | 'removed' | 'moved' | 'forgot_pin';
  atMs: number;
  profileId: string;
  name: string;
  coins: number;
  riel: number;
  /** The parent's reason, or the old name when coins were moved. */
  note: string;
}

export interface CoinState {
  on: boolean;
  /** For 100 right answers, which are 10 coins. */
  rielPer100: number;
  dailyLimit: number;
  pin: { salt: string; hash: string } | null;
  wrongPins: number;
  pinWaitUntilMs: number;
  wallets: Record<string, Wallet>;
  /** Newest first. */
  history: CoinEvent[];
}

/** What one game gave, for the end screen. */
export interface RoundCoins {
  coins: number;
  /** The whole coins it completed, also with right answers from earlier games, and their money. */
  newCoins: number;
  riel: number;
  /** All coins of this kid after the game. */
  total: number;
  newFacts: number;
  /** What kept this round from giving more, so the kid knows what to do next. */
  limit: 'half_right' | 'day' | 'table' | null;
  fullTables: number[];
}

const NO_EFFORT: Effort = { correct: 0, seconds: 0, days: [], newFacts: [], tables: [] };

const EMPTY_WALLET: Wallet = {
  name: '',
  avatarId: 'fox',
  coins: 0,
  days: [],
  facts: {},
  effort: NO_EFFORT,
  request: null,
  goal: null,
};

/** Off until a parent chooses a PIN, because other families use the app too. */
export const NEW_COIN_STATE: CoinState = {
  on: false,
  rielPer100: 1000,
  dailyLimit: 100,
  pin: null,
  wrongPins: 0,
  pinWaitUntilMs: 0,
  wallets: {},
  history: [],
};

export function dayKey(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, '0')}`;
}

export function toRiel(coins: number, rielPer100: number): number {
  return Math.floor((coins * rielPer100) / 100);
}

/** The coins a kid has. The rest already counts toward the next coin. */
export function wholeCoins(coins: number): number {
  return Math.floor(coins / ANSWERS_PER_COIN);
}

/** What one whole coin is worth. */
export function coinPrice(rielPer100: number): number {
  return toRiel(ANSWERS_PER_COIN, rielPer100);
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-US');
}

export function formatCoins(coins: number): string {
  return formatNumber(coins / ANSWERS_PER_COIN);
}

export function formatRiel(riel: number): string {
  return `${formatNumber(riel)}៛`;
}

/** One table alone cannot fill the day, so kids also practice the harder ones. */
export function tableLimit(dailyLimit: number): number {
  return Math.round(dailyLimit * 0.4);
}

export function walletOf(state: CoinState, profileId: string): Wallet {
  return state.wallets[profileId] ?? EMPTY_WALLET;
}

export function coinsOnDay(wallet: Wallet, day: string): number {
  return wallet.days.find((d) => d.day === day)?.coins ?? 0;
}

/** How many whole coins came in with the last coins, like those of one game or of today. */
export function completedCoins(wallet: Wallet, lastCoins: number): number {
  return wholeCoins(wallet.coins) - wholeCoins(wallet.coins - lastCoins);
}

function putWallet(state: CoinState, kid: Kid, wallet: Wallet): CoinState {
  return {
    ...state,
    wallets: {
      ...state.wallets,
      [kid.profileId]: { ...wallet, name: kid.name, avatarId: kid.avatarId },
    },
  };
}

function remember(state: CoinState, event: CoinEvent): CoinState {
  return { ...state, history: [event, ...state.history].slice(0, HISTORY_KEPT) };
}

function union<T>(a: T[], b: T[]): T[] {
  return Array.from(new Set([...a, ...b]));
}

function addEffort(a: Effort, b: Effort): Effort {
  return {
    correct: a.correct + b.correct,
    seconds: a.seconds + b.seconds,
    days: union(a.days, b.days),
    newFacts: union(a.newFacts, b.newFacts),
    tables: union(a.tables, b.tables).sort((x, y) => x - y),
  };
}

export function earnCoins(
  state: CoinState,
  kid: Kid,
  round: Pick<CompletedRoundPayload, 'mode' | 'durationSec' | 'factResults'>,
  now: Date
): { state: CoinState; earned: RoundCoins | null } {
  if (!state.on) return { state, earned: null };

  const right = round.factResults.filter((r) => r.correct && FACT_BY_KEY[r.key]);
  // In Memory Match a miss is part of the game. Everywhere else, mostly wrong means guessing.
  const isMemory = round.mode === 'memory_match';
  const wallet = walletOf(state, kid.profileId);
  if (right.length === 0 || (!isMemory && right.length * 2 < round.factResults.length)) {
    return {
      state,
      earned: {
        coins: 0,
        newCoins: 0,
        riel: 0,
        total: wallet.coins,
        newFacts: 0,
        limit: 'half_right',
        fullTables: [],
      },
    };
  }

  const today = dayKey(now);
  const perTable = tableLimit(state.dailyLimit);
  const facts = { ...wallet.facts };
  const tables = { ...wallet.days.find((d) => d.day === today)?.tables };
  const before = coinsOnDay(wallet, today);
  const newFacts: string[] = [];
  let dayCoins = before;

  const roomFor = (table: number) =>
    Math.min(state.dailyLimit - dayCoins, perTable - (tables[table] ?? 0));
  const give = (table: number, coins: number) => {
    dayCoins += coins;
    tables[table] = (tables[table] ?? 0) + coins;
  };

  for (const { key } of right) {
    const table = FACT_BY_KEY[key].a;
    if (roomFor(table) >= 1) give(table, 1);

    // Matching cards does not prove the kid knows the answer, so it never counts as a new fact
    const seen = facts[key] ?? { days: 0, last: '' };
    if (isMemory || seen.days >= NEW_FACT_DAYS || seen.last === today) continue;
    if (seen.days + 1 < NEW_FACT_DAYS) {
      facts[key] = { days: seen.days + 1, last: today };
    } else if (roomFor(table) >= NEW_FACT_COINS) {
      facts[key] = { days: NEW_FACT_DAYS, last: today };
      give(table, NEW_FACT_COINS);
      newFacts.push(key);
    }
    // No room left today: the extra coins wait for the next day this fact is right
  }

  const practiced = union(right.map((r) => FACT_BY_KEY[r.key].a), []);
  const fullTables = practiced.filter((t) => (tables[t] ?? 0) >= perTable).sort((x, y) => x - y);
  const coins = dayCoins - before;
  const next: Wallet = {
    ...wallet,
    coins: wallet.coins + coins,
    days: [
      ...wallet.days.filter((d) => d.day !== today),
      { day: today, coins: dayCoins, tables },
    ].slice(-DAYS_KEPT),
    facts,
    effort: addEffort(wallet.effort, {
      correct: right.length,
      seconds: Math.min(round.durationSec, round.factResults.length * MAX_SECONDS_PER_ANSWER),
      days: [today],
      newFacts,
      tables: practiced,
    }),
  };

  const newCoins = completedCoins(next, coins);
  return {
    state: putWallet(state, kid, next),
    earned: {
      coins,
      newCoins,
      riel: newCoins * coinPrice(state.rielPer100),
      total: next.coins,
      newFacts: newFacts.length,
      limit: dayCoins >= state.dailyLimit ? 'day' : fullTables.length > 0 ? 'table' : null,
      fullTables,
    },
  };
}

/** Sets the coins aside until the parent answers, so they cannot be asked for twice. */
export function askForMoney(state: CoinState, kid: Kid, coins: number, atMs: number): CoinState {
  const wallet = walletOf(state, kid.profileId);
  const isWholeStep = coins > 0 && coins % ASK_STEP === 0;
  if (!state.on || wallet.request || !isWholeStep || coins > wallet.coins) return state;
  return putWallet(state, kid, {
    ...wallet,
    coins: wallet.coins - coins,
    effort: NO_EFFORT,
    request: {
      coins,
      riel: toRiel(coins, state.rielPer100),
      effort: wallet.effort,
      askedAtMs: atMs,
    },
  });
}

function withoutRequest(wallet: Wallet): Wallet {
  if (!wallet.request) return wallet;
  return {
    ...wallet,
    coins: wallet.coins + wallet.request.coins,
    effort: addEffort(wallet.request.effort, wallet.effort),
    request: null,
  };
}

/** The kid changed their mind. The coins and the effort go back into the piggy bank. */
export function cancelRequest(state: CoinState, kid: Kid): CoinState {
  const wallet = walletOf(state, kid.profileId);
  return wallet.request ? putWallet(state, kid, withoutRequest(wallet)) : state;
}

/**
 * The parent answers the request they are looking at. A second tap, or an old window that still
 * shows a request that was already answered, changes nothing.
 */
export function answerRequest(
  state: CoinState,
  kid: Kid,
  answer: 'paid' | 'not_yet',
  askedAtMs: number,
  atMs: number
): CoinState {
  const wallet = walletOf(state, kid.profileId);
  const { request, goal } = wallet;
  if (!request || request.askedAtMs !== askedAtMs) return state;
  const isGoalReached = goal !== null && request.riel >= goal.riel;
  const next =
    answer === 'paid'
      ? { ...wallet, request: null, goal: isGoalReached ? null : goal }
      : withoutRequest(wallet);
  return remember(putWallet(state, kid, next), {
    kind: answer,
    atMs,
    profileId: kid.profileId,
    name: kid.name,
    coins: request.coins,
    riel: request.riel,
    note: '',
  });
}

/**
 * Adds coins, or removes them when the amount is below zero. Never goes under zero coins, and never
 * takes the right answers that are not a whole coin yet.
 */
export function adjustCoins(
  state: CoinState,
  kid: Kid,
  amount: number,
  note: string,
  atMs: number
): CoinState {
  const wallet = walletOf(state, kid.profileId);
  const coins = Math.max(wallet.coins % ANSWERS_PER_COIN, wallet.coins + amount);
  const changed = coins - wallet.coins;
  if (changed === 0) return state;
  return remember(putWallet(state, kid, { ...wallet, coins }), {
    kind: changed > 0 ? 'added' : 'removed',
    atMs,
    profileId: kid.profileId,
    name: kid.name,
    coins: Math.abs(changed),
    riel: toRiel(Math.abs(changed), state.rielPer100),
    note: note.trim().slice(0, 60),
  });
}

/** Coins whose kid is no longer in the list: the profile was deleted, or the account changed. */
export function leftoverWallets(state: CoinState, profileIds: string[]): [string, Wallet][] {
  return Object.entries(state.wallets).filter(
    ([id, wallet]) =>
      !profileIds.includes(id) && (wholeCoins(wallet.coins) > 0 || wallet.request)
  );
}

export function moveCoins(state: CoinState, fromId: string, to: Kid, atMs: number): CoinState {
  if (!state.wallets[fromId] || fromId === to.profileId) return state;
  const from = withoutRequest(state.wallets[fromId]);
  const target = walletOf(state, to.profileId);

  const facts = { ...target.facts };
  for (const [key, seen] of Object.entries(from.facts)) {
    if (seen.days > (facts[key]?.days ?? 0)) facts[key] = seen;
  }
  const days = new Map(target.days.map((d) => [d.day, d]));
  for (const old of from.days) {
    const same = days.get(old.day);
    const tables = { ...same?.tables };
    for (const [table, coins] of Object.entries(old.tables)) {
      tables[table] = (tables[table] ?? 0) + coins;
    }
    days.set(old.day, { day: old.day, coins: old.coins + (same?.coins ?? 0), tables });
  }

  const { [fromId]: _moved, ...others } = state.wallets;
  const merged = putWallet({ ...state, wallets: others }, to, {
    ...target,
    coins: target.coins + from.coins,
    days: Array.from(days.values())
      .sort((a, b) => a.day.localeCompare(b.day))
      .slice(-DAYS_KEPT),
    facts,
    effort: addEffort(target.effort, from.effort),
    goal: target.goal ?? from.goal,
  });
  const moved = wholeCoins(from.coins) * ANSWERS_PER_COIN;
  return remember(merged, {
    kind: 'moved',
    atMs,
    profileId: to.profileId,
    name: to.name,
    coins: moved,
    riel: toRiel(moved, state.rielPer100),
    note: from.name,
  });
}

export function setGoal(state: CoinState, kid: Kid, goal: SavingsGoal | null): CoinState {
  return putWallet(state, kid, { ...walletOf(state, kid.profileId), goal });
}

/** How close some coins are to the goal, and about how many more practice days it needs. */
export function goalProgress(
  wallet: Wallet,
  rielPer100: number,
  today: string,
  coins = wallet.coins
): { percent: number; daysLeft: number | null } | null {
  if (!wallet.goal) return null;
  // Like in the piggy bank, only whole coins are worth money
  const needed = Math.ceil(wallet.goal.riel / coinPrice(rielPer100)) * ANSWERS_PER_COIN;
  const percent = Math.min(100, Math.floor((coins / needed) * 100));

  // Today is not over yet, so it only counts when there are not enough other days
  const practiced = wallet.days.filter((d) => d.coins > 0);
  const finished = practiced.filter((d) => d.day !== today);
  const recent = (finished.length >= 3 ? finished : practiced).slice(-7);
  if (recent.length < 3) return { percent, daysLeft: null };
  const average = recent.reduce((sum, d) => sum + d.coins, 0) / recent.length;
  return { percent, daysLeft: Math.ceil(Math.max(0, needed - coins) / average) };
}

/**
 * Keeps the PIN out of plain sight in the saved data. That is all it can do: a program can always
 * try every 4-digit number.
 */
function hashPin(pin: string, salt: string): string {
  let hash = 0x811c9dc5;
  for (const char of `${salt}:${pin}`) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/** The first PIN also turns coins on. A forgotten PIN goes into the history, where a kid cannot hide it. */
export function setPin(
  state: CoinState,
  pin: string,
  salt: string,
  atMs: number,
  forgotten = false
): CoinState {
  const next: CoinState = {
    ...state,
    on: state.pin ? state.on : true,
    pin: { salt, hash: hashPin(pin, salt) },
    wrongPins: 0,
    pinWaitUntilMs: 0,
  };
  if (!forgotten) return next;
  return remember(next, {
    kind: 'forgot_pin',
    atMs,
    profileId: '',
    name: '',
    coins: 0,
    riel: 0,
    note: '',
  });
}

export function isPin(state: CoinState, pin: string): boolean {
  return state.pin !== null && state.pin.hash === hashPin(pin, state.pin.salt);
}

export function countPinTry(state: CoinState, isRight: boolean, nowMs: number): CoinState {
  const wrongPins = isRight ? 0 : state.wrongPins + 1;
  if (wrongPins < MAX_WRONG_PINS) return { ...state, wrongPins, pinWaitUntilMs: 0 };
  return { ...state, wrongPins: 0, pinWaitUntilMs: nowMs + PIN_WAIT_MS };
}

export function pinWaitMs(state: CoinState, nowMs: number): number {
  const left = state.pinWaitUntilMs - nowMs;
  // Longer than a full wait means the clock was changed. Never lock a parent out for that.
  return left > 0 && left <= PIN_WAIT_MS ? left : 0;
}

export function loadCoins(): CoinState {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(COINS_STORAGE_KEY) ?? 'null');
    if (saved && typeof saved === 'object') return { ...NEW_COIN_STATE, ...saved };
  } catch {
    // Unreadable or blocked storage: start with nothing
  }
  return NEW_COIN_STATE;
}

/** Returns false when the browser refuses to save, so nobody is shown coins that will be lost. */
export function saveCoins(state: CoinState): boolean {
  try {
    window.localStorage.setItem(COINS_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
