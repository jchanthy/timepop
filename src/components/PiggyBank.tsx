import React, { useId, useState } from 'react';
import { Check, ChevronDown, Hourglass, Lock, Minus, Pencil, Plus, Target } from 'lucide-react';
import { useCoins } from '../context/CoinsContext';
import {
  ANSWERS_PER_COIN,
  ASK_STEP,
  askForMoney,
  cancelRequest,
  CoinEvent,
  coinPrice,
  coinsOnDay,
  completedCoins,
  dayKey,
  formatCoins,
  formatNumber,
  formatRiel,
  goalProgress,
  MAX_GOAL_RIEL,
  NEW_FACT_DAYS,
  setGoal,
  tableLimit,
  toRiel,
  wholeCoins,
} from '../lib/coins';
import { playCardFlip, playFanfare } from '../lib/sound';
import { ignoreSecondTap } from '../lib/taps';
import { Coin, EffortReceipt, NextCoin } from './CoinParts';
import { Sheet } from './Sheet';

const NEWS_SHOWN_MS = 7 * 24 * 60 * 60 * 1000;

const BIG_BUTTON =
  'w-full min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border-b-4 font-display text-lg font-extrabold active:translate-y-0.5 transition-all cursor-pointer disabled:cursor-not-allowed disabled:active:translate-y-0';
const GREEN = 'bg-emerald-500 border-emerald-700 text-white hover:bg-emerald-600';
const GREY = 'bg-slate-100 border-slate-300 text-slate-500';
const STEP_BUTTON =
  'w-14 h-14 shrink-0 rounded-2xl bg-sky-100 border-b-4 border-sky-300 text-sky-900 flex items-center justify-center hover:bg-sky-200 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed';

/** The coins in the belly rise toward the goal, or toward the first coins that can be changed. */
function PiggyArt({ percent }: { percent: number }) {
  const bellyId = useId();
  return (
    <svg viewBox="0 0 160 132" aria-hidden="true" className="w-28 sm:w-36 shrink-0">
      <defs>
        <clipPath id={bellyId}>
          <circle cx="92" cy="74" r="29" />
        </clipPath>
      </defs>
      <path
        d="M137 62c12-9 17 5 7 6-8 1-5-13 8-11"
        className="fill-none stroke-rose-400"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <g className="fill-rose-500">
        <rect x="48" y="98" width="18" height="26" rx="7" />
        <rect x="104" y="98" width="18" height="26" rx="7" />
      </g>
      <ellipse cx="86" cy="77" rx="56" ry="44" className="fill-rose-500" />
      <ellipse cx="86" cy="73" rx="56" ry="43" className="fill-rose-300" />
      <path d="M47 41l3-21c7 1 15 6 19 13z" className="fill-rose-400" />
      <ellipse cx="29" cy="76" rx="12" ry="14" className="fill-rose-400" />
      <g className="fill-rose-800">
        <ellipse cx="25.5" cy="73" rx="2" ry="3.2" />
        <ellipse cx="32" cy="73" rx="2" ry="3.2" />
        <rect x="76" y="28" width="32" height="6" rx="3" />
      </g>
      <circle cx="49" cy="59" r="4.5" className="fill-slate-900" />
      <circle cx="50.5" cy="57.5" r="1.5" className="fill-white" />

      <circle cx="92" cy="74" r="31.5" className="fill-rose-400" />
      <circle cx="92" cy="74" r="29" className="fill-rose-50" />
      <g clipPath={`url(#${bellyId})`}>
        <g
          className="transition-transform duration-700"
          style={{ transform: `translateY(${58 - (58 * percent) / 100}px)` }}
        >
          <path
            d="M60 49q8-6 16 0t16 0 16 0 16 0v66H60z"
            className="fill-amber-400"
          />
          <g className="fill-amber-300">
            <circle cx="74" cy="62" r="6" />
            <circle cx="96" cy="69" r="6" />
            <circle cx="112" cy="59" r="6" />
            <circle cx="82" cy="84" r="6" />
            <circle cx="106" cy="88" r="6" />
          </g>
        </g>
      </g>

      <circle cx="92" cy="13" r="12.5" className="fill-amber-600" />
      <circle cx="92" cy="11.5" r="11.5" className="fill-amber-400" />
      <path
        d="M88 7.5l8 8m0-8l-8 8"
        className="stroke-amber-700"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** A pale part up to `from` shows how much would be lost. */
function Bar({ percent, color, from = 0 }: { percent: number; color: string; from?: number }) {
  return (
    <div className="relative w-full h-3.5 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
      <div className={`absolute inset-y-0 left-0 opacity-30 ${color}`} style={{ width: `${from}%` }} />
      <div
        className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 ${color}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

function newsText(event: CoinEvent): string | null {
  const reason = event.note ? `៖ ${event.note}` : '';
  switch (event.kind) {
    case 'paid':
      return `បានទទួល ${formatRiel(event.riel)} ហើយ!`;
    case 'not_yet':
      return `${formatRiel(event.riel)} មិនទាន់បានទេ។ កាក់នៅក្នុងកូនជ្រូកដដែល។`;
    case 'added':
      return `ឪពុកម្តាយថែមឲ្យ ${formatCoins(event.coins)} កាក់${reason}`;
    case 'removed':
      return `ឪពុកម្តាយដក ${formatCoins(event.coins)} កាក់${reason}`;
    default:
      return null;
  }
}

/** The kid's own page about coins: what they earned, the effort behind it, and what it can become. */
export function PiggyBank({ onOpenParents }: { onOpenParents: () => void }) {
  const { coinState, kid, wallet, saveFailed, updateCoins } = useCoins();
  const [sheet, setSheet] = useState<'ask' | 'goal' | null>(null);

  if (!coinState.on) return null;

  const { rielPer100, dailyLimit, history } = coinState;
  const price = coinPrice(rielPer100);
  const kidCoins = wholeCoins(wallet.coins);
  const today = dayKey();
  const todayCoins = coinsOnDay(wallet, today);
  const progress = goalProgress(wallet, rielPer100, today);
  const canAsk = wallet.coins >= ASK_STEP;
  const lastEvent = history.find((e) => e.profileId === kid.profileId);
  const news =
    lastEvent && Date.now() - lastEvent.atMs < NEWS_SHOWN_MS ? newsText(lastEvent) : null;

  const showSheet = (next: 'ask' | 'goal' | null) => {
    ignoreSecondTap();
    setSheet(next);
  };
  const openSheet = (next: 'ask' | 'goal') => {
    playCardFlip();
    showSheet(next);
  };

  return (
    <section
      aria-label="កូនជ្រូកសន្សំ"
      className="bg-white border-2 border-rose-200 border-b-[6px] border-b-rose-300 rounded-3xl p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-5"
    >
      {/* Coins, as the same kind of multiplication the kid just practiced */}
      <div className="space-y-4">
        <div className="flex items-center gap-3 sm:gap-5">
          <PiggyArt percent={progress ? progress.percent : Math.min(100, wallet.coins)} />
          <div className="min-w-0 font-display font-extrabold tabular-nums">
            <h2 className="text-lg text-rose-700">កូនជ្រូកសន្សំ</h2>
            <p className="flex flex-wrap items-center gap-x-2 text-slate-900">
              <Coin className="hidden sm:block w-9 h-9" />
              <span className="text-4xl sm:text-5xl leading-tight">{formatNumber(kidCoins)}</span>
              <span className="text-lg">កាក់</span>
            </p>
            <p className="flex flex-wrap gap-x-1.5 text-xl sm:text-2xl text-slate-900">
              <span>
                <span className="text-sky-500">×</span> {formatRiel(price)}
              </span>
              <span className="text-emerald-600">
                <span className="text-amber-500">=</span> {formatRiel(kidCoins * price)}
              </span>
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm font-bold text-slate-700 tabular-nums">
            <span>{todayCoins >= dailyLimit ? 'ថ្ងៃនេះគ្រប់ហើយ!' : 'ថ្ងៃនេះ'}</span>
            <span>
              {completedCoins(wallet, todayCoins)}/{formatCoins(dailyLimit)}
            </span>
          </div>
          <Bar percent={Math.min(100, (todayCoins / dailyLimit) * 100)} color="bg-amber-400" />
          {todayCoins < dailyLimit && <NextCoin coins={wallet.coins} />}
        </div>

        {saveFailed && (
          <p className="px-3.5 py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-sm font-bold text-rose-700">
            កម្មវិធីរុករកនេះរក្សាទុកកាក់មិនបានទេ។
          </p>
        )}
      </div>

      {/* What the kid did for it */}
      <div className="space-y-2.5">
        <h3 className="font-display text-base font-extrabold text-slate-900">ការខិតខំរបស់ខ្ញុំ</h3>
        <EffortReceipt effort={wallet.effort} />
      </div>

      {/* What it can become */}
      <div className="lg:col-start-2 space-y-2">
        {wallet.goal && progress ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <h3 className="min-w-0 font-display text-base font-extrabold text-slate-900 break-words">
                គោលដៅសន្សំ៖ {wallet.goal.name}{' '}
                <span className="text-emerald-700 whitespace-nowrap">
                  {formatRiel(wallet.goal.riel)}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => openSheet('goal')}
                aria-label="កែគោលដៅ"
                className="shrink-0 min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-sky-50 transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>
            <Bar percent={progress.percent} color="bg-emerald-500" />
            <p className="text-sm font-bold text-slate-700 tabular-nums">
              {progress.percent}%{' · '}
              {progress.percent >= 100
                ? 'គ្រប់ហើយ! ប្តូរយកលុយបាន'
                : progress.daysLeft === null
                  ? 'លេង 3 ថ្ងៃសិន ទើបដឹងថានៅសល់ប៉ុន្មានថ្ងៃ'
                  : `នៅសល់ប្រហែល ${progress.daysLeft} ថ្ងៃទៀត`}
            </p>
          </>
        ) : (
          <button
            type="button"
            onClick={() => openSheet('goal')}
            className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border-2 border-dashed border-emerald-300 text-emerald-700 font-display text-base font-extrabold hover:bg-emerald-50 transition-colors cursor-pointer"
          >
            <Target className="w-5 h-5" />
            ដាក់គោលដៅសន្សំ
          </button>
        )}
      </div>

      {/* Change to money, or wait for the parent */}
      <div className="lg:col-start-1 lg:row-start-2 space-y-3">
        {wallet.request ? (
          <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 space-y-3">
            <div className="flex items-center gap-3">
              <Hourglass className="w-7 h-7 text-amber-600 shrink-0" />
              <div>
                <div className="font-display text-lg font-extrabold text-slate-900 tabular-nums">
                  បានសុំ {formatRiel(wallet.request.riel)}
                </div>
                <p className="text-sm font-bold text-amber-800">កំពុងរង់ចាំឪពុកម្តាយ</p>
              </div>
            </div>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <button
                type="button"
                onClick={onOpenParents}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-3 rounded-2xl bg-amber-400 border-b-4 border-amber-600 text-slate-950 font-display text-base font-extrabold hover:bg-amber-300 active:translate-y-0.5 transition-all cursor-pointer"
              >
                <Lock className="w-4 h-4 shrink-0" />
                សម្រាប់ឪពុកម្តាយ
              </button>
              <button
                type="button"
                onClick={() => {
                  ignoreSecondTap();
                  updateCoins((state) => cancelRequest(state, kid));
                }}
                className="min-h-[48px] px-4 rounded-2xl text-sm font-bold text-slate-600 hover:bg-amber-100 transition-colors cursor-pointer"
              >
                បោះបង់
              </button>
            </div>
          </div>
        ) : (
          <>
            {news && (
              <p className="px-3.5 py-2.5 rounded-2xl bg-sky-50 border-2 border-sky-200 text-sm font-bold text-sky-900 break-words">
                {news}
              </p>
            )}
            <button
              type="button"
              disabled={!canAsk}
              onClick={() => openSheet('ask')}
              className={`${BIG_BUTTON} ${canAsk ? GREEN : GREY}`}
            >
              ប្តូរយកលុយ
            </button>
            {!canAsk && (
              <p className="text-center text-sm font-bold text-slate-600 tabular-nums">
                នៅខ្វះ {wholeCoins(ASK_STEP) - kidCoins} កាក់ទៀត
              </p>
            )}
          </>
        )}
      </div>

      <details className="group lg:col-span-2 border-t border-rose-100 pt-1 -mb-1">
        <summary className="min-h-[44px] flex items-center gap-1.5 text-sm font-bold text-slate-600 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
          ធ្វើម៉េចទើបបានកាក់?
        </summary>
        <ul className="pb-2 space-y-1.5 text-sm font-semibold text-slate-700">
          <li>ឆ្លើយត្រូវ {ANSWERS_PER_COIN} ដង ក្នុងហ្គេម = 1 កាក់</li>
          <li>ឆ្លើយលំហាត់ដដែលត្រូវ {NEW_FACT_DAYS} ថ្ងៃផ្សេងគ្នា = ថែមកន្លះកាក់</li>
          <li>
            មួយថ្ងៃបានច្រើនបំផុត {formatCoins(dailyLimit)} កាក់ ហើយមេគុណមួយច្រើនបំផុត{' '}
            {formatCoins(tableLimit(dailyLimit))} កាក់
          </li>
        </ul>
      </details>

      {sheet === 'ask' && <AskSheet onClose={() => showSheet(null)} />}
      {sheet === 'goal' && <GoalSheet onClose={() => showSheet(null)} />}
    </section>
  );
}

function AskSheet({ onClose }: { onClose: () => void }) {
  const { coinState, kid, wallet, updateCoins } = useCoins();
  const [picked, setPicked] = useState(ASK_STEP);
  const most = Math.floor(wallet.coins / ASK_STEP) * ASK_STEP;
  const coins = Math.min(picked, most);
  const riel = formatRiel(toRiel(coins, coinState.rielPer100));
  const today = dayKey();
  const now = goalProgress(wallet, coinState.rielPer100, today);
  const after = goalProgress(wallet, coinState.rielPer100, today, wallet.coins - coins);

  const pick = (next: number) => {
    playCardFlip();
    setPicked(next);
  };

  const ask = () => {
    if (updateCoins((state) => askForMoney(state, kid, coins, Date.now()))) playFanfare();
    onClose();
  };

  return (
    <Sheet title="ប្តូរយកលុយ" onClose={onClose}>
      <div aria-live="polite" className="text-center font-display font-extrabold tabular-nums">
        <div className="inline-flex items-center gap-1.5 text-lg text-slate-700">
          <Coin />
          {formatCoins(coins)} កាក់
        </div>
        <div className="text-4xl text-emerald-600 leading-tight">{riel}</div>
      </div>

      {most > ASK_STEP && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => pick(coins - ASK_STEP)}
            disabled={coins <= ASK_STEP}
            aria-label={`ដក ${formatCoins(ASK_STEP)} កាក់`}
            className={STEP_BUTTON}
          >
            <Minus className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={() => pick(most)}
            disabled={coins === most}
            className="min-h-[44px] px-3 rounded-2xl text-sm font-bold text-sky-700 hover:bg-sky-50 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-default"
          >
            យកទាំងអស់ ({formatCoins(most)} កាក់)
          </button>
          <button
            type="button"
            onClick={() => pick(coins + ASK_STEP)}
            disabled={coins >= most}
            aria-label={`ថែម ${formatCoins(ASK_STEP)} កាក់`}
            className={STEP_BUTTON}
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        <h3 className="font-display text-base font-extrabold text-slate-900">ការខិតខំរបស់ខ្ញុំ</h3>
        <EffortReceipt effort={wallet.effort} />
      </div>

      {wallet.goal && now && after && (
        <div className="space-y-1.5">
          <Bar percent={after.percent} from={now.percent} color="bg-emerald-500" />
          <p className="text-sm font-bold text-slate-700 tabular-nums break-words">
            គោលដៅ {wallet.goal.name}៖ ពី {now.percent}% ទៅ {after.percent}%
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={ask}
        disabled={coins <= 0}
        className={`${BIG_BUTTON} ${GREEN}`}
      >
        សុំ {riel}
      </button>
    </Sheet>
  );
}

/** Numbers only. A Khmer keyboard may type ០–៩ instead of 0–9. */
function readNumber(text: string): number {
  const digits = text
    .replace(/[០-៩]/g, (d) => String(d.charCodeAt(0) - 0x17e0))
    .replace(/\D/g, '');
  return Math.min(Number(digits), MAX_GOAL_RIEL);
}

function GoalSheet({ onClose }: { onClose: () => void }) {
  const { coinState, kid, wallet, updateCoins } = useCoins();
  const [name, setName] = useState(wallet.goal?.name ?? '');
  const [riel, setRiel] = useState(wallet.goal?.riel ?? 0);
  const neededCoins = Math.ceil(riel / coinPrice(coinState.rielPer100));
  const canSave = name.trim().length > 0 && riel >= 100;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    updateCoins((state) => setGoal(state, kid, { name: name.trim(), riel }));
    onClose();
  };

  return (
    <Sheet title="គោលដៅសន្សំ" onClose={onClose}>
      <form onSubmit={save} className="space-y-5">
        <div>
          <label
            htmlFor="goal-name"
            className="block text-sm font-display font-extrabold text-slate-800 mb-1.5"
          >
            ចង់ទិញអ្វី?
          </label>
          <input
            id="goal-name"
            type="text"
            autoFocus
            autoComplete="off"
            maxLength={24}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ឧ. សៀវភៅ"
            className="w-full h-12 px-4 rounded-2xl border-2 border-sky-200 bg-sky-50/40 text-base font-bold text-slate-900 focus:bg-white focus:border-sky-500"
          />
        </div>

        <div>
          <label
            htmlFor="goal-price"
            className="block text-sm font-display font-extrabold text-slate-800 mb-1.5"
          >
            តម្លៃ (៛)
          </label>
          <input
            id="goal-price"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={riel ? formatNumber(riel) : ''}
            onChange={(e) => setRiel(readNumber(e.target.value))}
            placeholder="ឧ. 10,000"
            className="w-full h-12 px-4 rounded-2xl border-2 border-sky-200 bg-sky-50/40 text-lg font-display font-extrabold text-slate-900 tabular-nums focus:bg-white focus:border-sky-500"
          />
          {riel >= 100 && (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-slate-700 tabular-nums">
              <Coin className="w-5 h-5" />
              ត្រូវការ {formatNumber(neededCoins)} កាក់
            </p>
          )}
        </div>

        <div className="space-y-2">
          <button
            type="submit"
            disabled={!canSave}
            className={`${BIG_BUTTON} ${canSave ? GREEN : GREY}`}
          >
            <Check className="w-5 h-5" />
            រក្សាទុក
          </button>
          {wallet.goal && (
            <button
              type="button"
              onClick={() => {
                updateCoins((state) => setGoal(state, kid, null));
                onClose();
              }}
              className="w-full min-h-[44px] rounded-2xl text-sm font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              លុបគោលដៅ
            </button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
