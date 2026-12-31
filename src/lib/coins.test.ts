import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameMode, RoundFactResult } from '../types';
import {
  adjustCoins,
  answerRequest,
  askForMoney,
  cancelRequest,
  coinPrice,
  CoinState,
  coinsOnDay,
  completedCoins,
  countPinTry,
  dayKey,
  earnCoins,
  formatCoins,
  goalProgress,
  isPin,
  leftoverWallets,
  loadCoins,
  moveCoins,
  NEW_COIN_STATE,
  pinWaitMs,
  saveCoins,
  setGoal,
  setPin,
  walletOf,
} from './coins';

const maya = { profileId: 'maya', name: 'Maya', avatarId: 'fox' };
const dara = { profileId: 'dara', name: 'Dara', avatarId: 'owl' };
const start: CoinState = setPin(NEW_COIN_STATE, '4826', 'salt', 0);

/** Noon on a day in January 2027, far from midnight in every time zone. */
const day = (n: number) => new Date(2027, 0, n, 12);

/** Answers of one table: right ones first, going through 2×1, 2×2 … 2×9 again and again. */
function answers(table: number, right: number, wrong = 0): RoundFactResult[] {
  return Array.from({ length: right + wrong }, (_, i) => ({
    key: `${table}x${(i % 9) + 1}`,
    correct: i < right,
  }));
}

function play(
  state: CoinState,
  factResults: RoundFactResult[],
  on = day(1),
  { mode = 'speed_quiz' as GameMode, durationSec = 60, kid = maya } = {}
) {
  const result = earnCoins(state, kid, { mode, durationSec, factResults }, on);
  assert.ok(result.earned);
  return { state: result.state, earned: result.earned };
}

/** A kid with this many tenths of a coin, given by the parent. */
const withCoins = (coins: number, kid = maya) => adjustCoins(start, kid, coins, '', 0);

test('coins are off until a parent chooses a PIN', () => {
  const round = { mode: 'speed_quiz' as const, durationSec: 60, factResults: answers(7, 5) };
  assert.deepEqual(earnCoins(NEW_COIN_STATE, maya, round, day(1)), {
    state: NEW_COIN_STATE,
    earned: null,
  });
  assert.equal(start.on, true);
});

test('ten right answers are one coin of 100៛, however fast they were', () => {
  const { state, earned } = play(start, answers(7, 12, 3));
  assert.deepEqual(earned, {
    coins: 12,
    newCoins: 1,
    riel: 100,
    total: 12,
    newFacts: 0,
    limit: null,
    fullTables: [],
  });
  assert.equal(coinPrice(start.rielPer100), 100);
  assert.equal(walletOf(state, 'maya').coins, 12);
  assert.equal(walletOf(state, 'dara').coins, 0);
});

test('right answers that are not a whole coin yet count in the next game, also the next day', () => {
  const seven = play(start, answers(7, 7));
  assert.equal(seven.earned.newCoins, 0);
  assert.equal(seven.earned.riel, 0);
  assert.equal(seven.earned.total, 7);
  assert.equal(play(seven.state, answers(7, 3)).earned.newCoins, 1);
  assert.equal(play(seven.state, answers(7, 3), day(2)).earned.newCoins, 1);
});

test('a full day is 100 right answers, 10 coins and 1,000៛, whatever was left from before', () => {
  for (let left = 0; left < 10; left++) {
    let state = play(withCoins(50), answers(9, left)).state;
    let coins = 0;
    let riel = 0;
    for (const table of [2, 3, 4, 5]) {
      // Games of 7, so most of them end between two coins
      for (let game = 0; game < 6; game++) {
        const round = play(state, answers(table, 7), day(2));
        state = round.state;
        coins += round.earned.newCoins;
        riel += round.earned.riel;
        // The piggy bank shows the same number for today as all the games together
        const wallet = walletOf(state, 'maya');
        assert.equal(completedCoins(wallet, coinsOnDay(wallet, dayKey(day(2)))), coins);
      }
    }
    assert.deepEqual([coins, riel], [10, 1000]);
    assert.equal(walletOf(state, 'maya').coins, 50 + left + 100);
  }
});

test('mostly wrong answers give nothing and are not counted as effort', () => {
  const guessed = play(start, answers(7, 4, 5));
  assert.equal(guessed.earned.coins, 0);
  assert.equal(guessed.earned.limit, 'half_right');
  assert.equal(guessed.state, start);

  const half = play(start, answers(7, 5, 5));
  assert.equal(half.earned.coins, 5);
});

test('misses in Memory Match are fine, but matching never proves a new fact', () => {
  let state = start;
  for (const d of [1, 2, 3, 4]) {
    const round = play(state, answers(7, 6, 14), day(d), { mode: 'memory_match' });
    assert.equal(round.earned.coins, 6);
    assert.equal(round.earned.newFacts, 0);
    state = round.state;
  }
});

test('one table gives at most 4 coins a day, and one day at most 10', () => {
  const two = play(start, answers(2, 70));
  assert.equal(two.earned.coins, 40);
  assert.equal(two.earned.limit, 'table');
  assert.deepEqual(two.earned.fullTables, [2]);

  const three = play(two.state, answers(3, 40));
  assert.equal(three.earned.coins, 40);

  const four = play(three.state, answers(4, 40));
  assert.equal(four.earned.coins, 20);
  assert.equal(four.earned.limit, 'day');
  assert.equal(coinsOnDay(walletOf(four.state, 'maya'), dayKey(day(1))), 100);

  assert.equal(play(four.state, answers(5, 10)).earned.coins, 0);
  assert.equal(play(four.state, answers(5, 10), day(2)).earned.coins, 10);
});

test('going back to an old date does not give its coins again', () => {
  const full = play(play(start, answers(2, 40)).state, [...answers(3, 40), ...answers(4, 40)]);
  const tomorrow = play(full.state, answers(5, 10), day(2));
  assert.equal(play(tomorrow.state, answers(6, 10), day(1)).earned.coins, 0);
});

test('a new fact gives half a coin extra, once, on the third day it is right', () => {
  const fact = [{ key: '7x8', correct: true }];
  let state = start;
  const coins: number[] = [];
  // Twice on the first day, then on four more days
  for (const d of [1, 1, 2, 3, 4, 5]) {
    const round = play(state, fact, day(d));
    coins.push(round.earned.coins);
    state = round.state;
  }
  assert.deepEqual(coins, [1, 1, 1, 6, 1, 1]);
  assert.deepEqual(walletOf(state, 'maya').effort.newFacts, ['7x8']);
});

test('the extra coins wait when the day is already full', () => {
  let state = play(start, answers(7, 1), day(1)).state;
  state = play(state, answers(7, 1), day(2)).state;
  state = play(state, [...answers(2, 40), ...answers(3, 40), ...answers(4, 20)], day(3)).state;
  const full = play(state, answers(7, 1), day(3));
  assert.equal(full.earned.newFacts, 0);
  assert.equal(play(full.state, answers(7, 1), day(4)).earned.coins, 6);
});

test('the effort counts real practice, not a tablet that was put down', () => {
  let state = play(start, answers(7, 6), day(1), { durationSec: 45 }).state;
  state = play(state, answers(2, 3), day(2), { durationSec: 3600 }).state;
  assert.deepEqual(walletOf(state, 'maya').effort, {
    correct: 9,
    seconds: 45 + 60,
    days: ['2027-01-01', '2027-01-02'],
    newFacts: [],
    tables: [2, 7],
  });
});

test('coins are set aside when a kid asks, so they cannot be asked for twice', () => {
  const asked = askForMoney(withCoins(340), maya, 200, 1);
  assert.equal(walletOf(asked, 'maya').coins, 140);
  assert.equal(walletOf(asked, 'maya').request?.riel, 2000);
  // There are enough coins left for another request, but the first one comes first
  assert.equal(askForMoney(asked, maya, 100, 2), asked);
});

test('only steps of 10 coins that the kid really has can be asked for', () => {
  const state = withCoins(240);
  for (const coins of [0, 50, 150, 300, -100]) {
    assert.equal(askForMoney(state, maya, coins, 1), state);
  }
});

test('a request is paid once, and a new price does not change it', () => {
  const asked = { ...askForMoney(withCoins(240), maya, 200, 1), rielPer100: 500 };
  const paid = answerRequest(asked, maya, 'paid', 1, 2);
  assert.equal(walletOf(paid, 'maya').coins, 40);
  assert.equal(walletOf(paid, 'maya').request, null);
  assert.equal(paid.history[0].kind, 'paid');
  assert.equal(paid.history[0].riel, 2000);
  assert.equal(answerRequest(paid, maya, 'paid', 1, 3), paid);

  // An old window still shows the first request while a second one is waiting
  const again = askForMoney(adjustCoins(paid, maya, 60, '', 4), maya, 100, 5);
  assert.equal(answerRequest(again, maya, 'paid', 1, 6), again);
});

test('"not yet" and a cancelled request give back the coins and the effort', () => {
  const played = play(withCoins(200), answers(7, 9)).state;
  const asked = play(askForMoney(played, maya, 200, 1), answers(8, 5)).state;
  assert.equal(walletOf(asked, 'maya').effort.correct, 5);

  for (const back of [
    cancelRequest(asked, maya),
    answerRequest(asked, maya, 'not_yet', 1, 2),
  ]) {
    const wallet = walletOf(back, 'maya');
    assert.equal(wallet.coins, 214);
    assert.equal(wallet.request, null);
    assert.equal(wallet.effort.correct, 14);
    assert.deepEqual(wallet.effort.days, ['2027-01-01']);
    assert.deepEqual(wallet.effort.tables, [7, 8]);
  }
});

test('a parent can add and remove coins, but never below zero', () => {
  const added = adjustCoins(start, maya, 20, '  Helped at home ', 1);
  assert.equal(added.history[0].note, 'Helped at home');
  const removed = adjustCoins(added, maya, -50, '', 2);
  assert.equal(walletOf(removed, 'maya').coins, 0);
  assert.equal(removed.history[0].coins, 20);
  assert.equal(adjustCoins(removed, maya, -10, '', 3), removed);

  // 3 coins, and 4 right answers of the next one that only the kid can have earned
  const played = play(withCoins(30), answers(7, 4)).state;
  const emptied = adjustCoins(played, maya, -100, '', 4);
  assert.equal(walletOf(emptied, 'maya').coins, 4);
  assert.equal(formatCoins(emptied.history[0].coins), '3');
  assert.equal(adjustCoins(emptied, maya, -10, '', 5), emptied);
});

test('the goal shows its days only after 3 days of practice', () => {
  let state = setGoal(start, maya, { name: 'Book', riel: 10000 });
  const progress = (today: number, coins?: number) =>
    goalProgress(walletOf(state, 'maya'), state.rielPer100, dayKey(day(today)), coins);

  state = play(state, answers(2, 40), day(1)).state;
  state = play(state, answers(3, 40), day(2)).state;
  assert.deepEqual(progress(2), { percent: 8, daysLeft: null });
  state = play(state, answers(4, 40), day(3)).state;
  assert.deepEqual(progress(3), { percent: 12, daysLeft: 22 });

  // One right answer this morning does not make the goal look further away
  state = play(state, answers(5, 1), day(4)).state;
  assert.deepEqual(progress(4), { percent: 12, daysLeft: 22 });
  assert.deepEqual(progress(4, 1000), { percent: 100, daysLeft: 0 });
});

test('the goal is full when the whole coins are worth its price, not earlier', () => {
  // With coins of 1,000៛, a pen of 1,500៛ needs 2 coins
  const wallet = { ...walletOf(start, 'maya'), goal: { name: 'Pen', riel: 1500 } };
  const percent = (coins: number) => goalProgress(wallet, 10000, dayKey(day(1)), coins)?.percent;
  assert.equal(percent(19), 95);
  assert.equal(percent(20), 100);
});

test('being paid the price of the goal finishes the goal', () => {
  const saving = setGoal(withCoins(300), maya, { name: 'Ball', riel: 2000 });
  const pay = (coins: number) =>
    walletOf(answerRequest(askForMoney(saving, maya, coins, 1), maya, 'paid', 1, 2), 'maya').goal;
  assert.equal(pay(100)?.name, 'Ball');
  assert.equal(pay(200), null);
});

test('coins of a deleted kid can be moved to another kid', () => {
  let state = play(start, answers(7, 9)).state;
  state = askForMoney(adjustCoins(state, maya, 191, '', 1), maya, 200, 2);
  state = play(state, answers(7, 35), day(1), { kid: dara }).state;
  assert.deepEqual(leftoverWallets(state, ['dara']).map(([id]) => id), ['maya']);

  const moved = moveCoins(state, 'maya', dara, 3);
  const wallet = walletOf(moved, 'dara');
  assert.equal(wallet.coins, 235);
  assert.equal(coinsOnDay(wallet, dayKey(day(1))), 44);
  assert.equal(wallet.effort.correct, 44);
  assert.equal(moved.wallets.maya, undefined);
  assert.deepEqual([moved.history[0].kind, moved.history[0].note], ['moved', 'Maya']);
  // Both already used today's coins of the 7 table: 9 + 35 is over 40
  assert.equal(play(moved, answers(7, 5), day(1), { kid: dara }).earned.coins, 0);
  assert.equal(moveCoins(moved, 'maya', dara, 4), moved);
});

test('less than one coin of a deleted kid is not shown, and moving writes down whole coins', () => {
  const nine = play(start, answers(7, 9)).state;
  assert.deepEqual(leftoverWallets(nine, ['dara']), []);
  const more = play(nine, answers(7, 14)).state;
  const moved = moveCoins(more, 'maya', dara, 1);
  assert.equal(walletOf(moved, 'dara').coins, 23);
  assert.deepEqual([moved.history[0].coins, moved.history[0].riel], [20, 200]);
});

test('five wrong PINs mean a one-minute wait', () => {
  assert.equal(isPin(start, '4826'), true);
  assert.equal(isPin(start, '0000'), false);
  assert.equal(isPin(NEW_COIN_STATE, '4826'), false);

  let state = start;
  for (let i = 0; i < 4; i++) state = countPinTry(state, false, 1000);
  assert.equal(pinWaitMs(state, 1000), 0);
  state = countPinTry(state, false, 1000);
  assert.equal(pinWaitMs(state, 1000), 60_000);
  assert.equal(pinWaitMs(state, 61_000), 0);
  // The tablet's clock was set back by a day
  assert.equal(pinWaitMs(state, 1000 - 86_400_000), 0);
});

test('a forgotten PIN is written in the history, a normal change is not', () => {
  assert.equal(setPin(start, '1111', 'new', 5).history.length, 0);
  const reset = setPin({ ...start, on: false }, '1111', 'new', 5, true);
  assert.equal(reset.history[0].kind, 'forgot_pin');
  assert.equal(reset.on, false);
  assert.equal(isPin(reset, '1111'), true);
  assert.equal(isPin(reset, '4826'), false);
});

test('everything is still there after a reload', () => {
  const saved = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  };
  Object.assign(globalThis, { window: { localStorage } });

  assert.deepEqual(loadCoins(), NEW_COIN_STATE);
  const state = askForMoney(withCoins(240), maya, 200, 1);
  assert.equal(saveCoins(state), true);
  assert.deepEqual(loadCoins(), state);

  localStorage.setItem = () => {
    throw new Error('full');
  };
  assert.equal(saveCoins(start), false);
  assert.deepEqual(loadCoins(), state);
});
