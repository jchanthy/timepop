import React, { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Delete, Minus, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { toKid, useCoins } from '../context/CoinsContext';
import {
  adjustCoins,
  ANSWERS_PER_COIN,
  answerRequest,
  CoinEvent,
  coinPrice,
  countPinTry,
  DAILY_LIMIT_STEPS,
  formatCoins,
  formatNumber,
  formatRiel,
  isPin,
  Kid,
  leftoverWallets,
  MONEY_STEPS,
  MoneyRequest,
  moveCoins,
  pinWaitMs,
  setPin,
  toRiel,
  walletOf,
  wholeCoins,
} from '../lib/coins';
import { launchFireworks } from '../lib/fireworks';
import { playCardFlip, playFanfare, playWrongSound } from '../lib/sound';
import { ignoreSecondTap } from '../lib/taps';
import { AvatarBadge } from './AvatarBadge';
import { Coin, EffortReceipt } from './CoinParts';
import { Sheet } from './Sheet';

const PIN_LENGTH = 4;
const PIN_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'delete'];
/** Whole coins. */
const ADJUST_AMOUNTS = [1, 2, 3, 5, 10];
const HISTORY_PAGE = 10;

const BUTTON =
  'min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl border-b-4 font-display text-base font-extrabold active:translate-y-0.5 transition-all cursor-pointer';
const GREEN = 'bg-emerald-500 border-emerald-700 text-white hover:bg-emerald-600';
const GREY = 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200';
const TEXT_BUTTON =
  'min-h-[44px] px-4 rounded-2xl text-sm font-bold text-sky-700 hover:bg-sky-50 transition-colors cursor-pointer';

type Step = 'intro' | 'locked' | 'forgot' | 'new_pin' | 'forgotten_pin' | 'home';

/** Behind a PIN: answer the kids' requests, change coins and rules. Closing it locks it again. */
export function ParentAreaModal({ onClose }: { onClose: () => void }) {
  const { coinState, saveFailed } = useCoins();
  const [step, setStep] = useState<Step>(coinState.pin ? 'locked' : 'intro');

  const goTo = (next: Step) => {
    ignoreSecondTap();
    setStep(next);
  };

  return (
    <Sheet title="សម្រាប់ឪពុកម្តាយ" onClose={onClose}>
      {saveFailed && (
        <p className="px-3.5 py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-sm font-bold text-rose-700">
          កម្មវិធីរុករកនេះរក្សាទុកកាក់មិនបានទេ។ ការប្តូរមុននេះមិនត្រូវបានរក្សាទុកទេ។
        </p>
      )}

      {step === 'intro' && <Intro onNext={() => goTo('new_pin')} />}
      {step === 'locked' && (
        <EnterPin onOpen={() => goTo('home')} onForgot={() => goTo('forgot')} />
      )}
      {step === 'forgot' && (
        <div className="space-y-5">
          <p className="text-base font-semibold text-slate-700">
            អ្នកអាចជ្រើសលេខសម្ងាត់ថ្មី។ ការប្តូរនេះនឹងត្រូវកត់ទុកក្នុងប្រវត្តិ
            ដើម្បីឲ្យអ្នកដឹង បើកូនជាអ្នកប្តូរ។
          </p>
          <div className="grid gap-2">
            <button
              type="button"
              onClick={() => goTo('forgotten_pin')}
              className={`${BUTTON} ${GREEN}`}
            >
              ជ្រើសលេខថ្មី
            </button>
            <button type="button" onClick={() => goTo('locked')} className={TEXT_BUTTON}>
              ត្រឡប់ក្រោយ
            </button>
          </div>
        </div>
      )}
      {(step === 'new_pin' || step === 'forgotten_pin') && (
        <ChoosePin forgotten={step === 'forgotten_pin'} onDone={() => goTo('home')} />
      )}
      {step === 'home' && <ParentHome onNewPin={() => goTo('new_pin')} />}
    </Sheet>
  );
}

function Intro({ onNext }: { onNext: () => void }) {
  const { coinState } = useCoins();
  const { rielPer100, dailyLimit } = coinState;
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Coin className="w-12 h-12" />
        <h3 className="font-display text-xl font-extrabold text-slate-900">
          កូនខិតខំរៀន បានលុយពីអ្នក
        </h3>
      </div>
      <ul className="space-y-3 text-base font-semibold text-slate-700">
        <li>
          កូនឆ្លើយត្រូវ {ANSWERS_PER_COIN} ដងក្នុងហ្គេម បាន 1 កាក់។ 1 កាក់ ={' '}
          {formatRiel(coinPrice(rielPer100))}។
        </li>
        <li>
          កូនម្នាក់បានច្រើនបំផុត {formatRiel(toRiel(dailyLimit, rielPer100))} ក្នុងមួយថ្ងៃ។
          អ្នកអាចប្តូរចំនួននេះបាន។
        </li>
        <li>កូនសុំប្តូរយកលុយ ហើយអ្នកឲ្យលុយដោយដៃ។ កម្មវិធីនេះមិនផ្ញើលុយទេ។</li>
        <li>
          កាក់រក្សាទុកតែក្នុងឧបករណ៍នេះ។ បើលុបទិន្នន័យកម្មវិធីរុករក កាក់នឹងបាត់។
        </li>
      </ul>
      <button type="button" onClick={onNext} className={`w-full ${BUTTON} ${GREEN}`}>
        ជ្រើសលេខសម្ងាត់ ដើម្បីបើក
      </button>
    </div>
  );
}

/** Big keys instead of a text box, so the browser never saves the PIN and fills it in for a kid. */
function PinPad({
  title,
  error,
  disabled = false,
  onPin,
}: {
  title: string;
  error: string;
  disabled?: boolean;
  onPin: (pin: string) => void;
}) {
  const [digits, setDigits] = useState('');

  const press = useCallback(
    (key: string) => {
      if (disabled) return;
      setDigits((prev) =>
        key === 'delete' ? prev.slice(0, -1) : (prev + key).slice(0, PIN_LENGTH)
      );
    },
    [disabled]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      if (e.key === 'Backspace') press('delete');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [press]);

  useEffect(() => {
    if (digits.length < PIN_LENGTH) return;
    // A short pause, so the last dot can be seen
    const timer = window.setTimeout(() => {
      // A second tap on the last key is not the first number of the next try
      ignoreSecondTap();
      setDigits('');
      onPin(digits);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [digits, onPin]);

  return (
    <div className="space-y-4 text-center">
      <h3 className="font-display text-lg font-extrabold text-slate-900">{title}</h3>
      <div className="flex justify-center gap-3" role="img" aria-label={`${digits.length}/4`}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span
            key={i}
            className={`w-5 h-5 rounded-full border-2 ${
              i < digits.length ? 'bg-sky-500 border-sky-600' : 'bg-white border-slate-300'
            }`}
          />
        ))}
      </div>
      <p aria-live="polite" className="min-h-6 text-sm font-bold text-rose-600 tabular-nums">
        {error}
      </p>
      <div className="grid grid-cols-3 gap-2.5 max-w-xs mx-auto">
        {PIN_KEYS.map((key) =>
          key === '' ? (
            <span key="space" />
          ) : (
            <button
              key={key}
              type="button"
              disabled={disabled}
              onClick={() => press(key)}
              aria-label={key === 'delete' ? 'លុប' : key}
              className="min-h-[60px] flex items-center justify-center rounded-2xl bg-white border-2 border-b-4 border-sky-200 font-display text-2xl font-extrabold text-slate-900 hover:border-sky-400 active:translate-y-0.5 disabled:opacity-40 transition-all cursor-pointer disabled:cursor-not-allowed select-none"
            >
              {key === 'delete' ? <Delete className="w-6 h-6" /> : key}
            </button>
          )
        )}
      </div>
    </div>
  );
}

function EnterPin({ onOpen, onForgot }: { onOpen: () => void; onForgot: () => void }) {
  const { coinState, updateCoins } = useCoins();
  const [isWrong, setIsWrong] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const waitSec = Math.ceil(pinWaitMs(coinState, now) / 1000);
  const isWaiting = waitSec > 0;

  useEffect(() => {
    if (!isWaiting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [isWaiting]);

  const check = (pin: string) => {
    const isRight = isPin(coinState, pin);
    const triedAt = Date.now();
    updateCoins((state) => countPinTry(state, isRight, triedAt));
    setNow(triedAt);
    setIsWrong(!isRight);
    if (isRight) onOpen();
    else playWrongSound();
  };

  return (
    <div className="space-y-3 text-center">
      <PinPad
        title="វាយលេខសម្ងាត់"
        error={
          isWaiting
            ? `ខុសច្រើនដងហើយ។ រង់ចាំ ${waitSec} វិនាទី`
            : isWrong
              ? 'លេខមិនត្រឹមត្រូវ'
              : ''
        }
        disabled={isWaiting}
        onPin={check}
      />
      <button type="button" onClick={onForgot} className={TEXT_BUTTON}>
        ភ្លេចលេខសម្ងាត់?
      </button>
    </div>
  );
}

function ChoosePin({ forgotten, onDone }: { forgotten: boolean; onDone: () => void }) {
  const { updateCoins } = useCoins();
  const [first, setFirst] = useState<string | null>(null);
  const [isDifferent, setIsDifferent] = useState(false);

  const onPin = (pin: string) => {
    if (first === null) {
      setFirst(pin);
      setIsDifferent(false);
      return;
    }
    if (pin !== first) {
      playWrongSound();
      setFirst(null);
      setIsDifferent(true);
      return;
    }
    const salt = Math.random().toString(36).slice(2);
    if (updateCoins((state) => setPin(state, pin, salt, Date.now(), forgotten))) onDone();
  };

  return (
    <PinPad
      title={first === null ? 'ជ្រើសលេខសម្ងាត់ 4 ខ្ទង់' : 'វាយលេខនោះម្តងទៀត'}
      error={isDifferent ? 'លេខទាំងពីរមិនដូចគ្នាទេ។ ជ្រើសម្តងទៀត។' : ''}
      onPin={onPin}
    />
  );
}

function ParentHome({ onNewPin }: { onNewPin: () => void }) {
  const { profiles } = useApp();
  const { coinState, updateCoins } = useCoins();
  const kids = profiles.map(toKid);
  const leftovers = leftoverWallets(
    coinState,
    kids.map((k) => k.profileId)
  ).map(([profileId, wallet]) => ({ profileId, name: wallet.name, avatarId: wallet.avatarId }));

  return (
    <div className="space-y-6">
      {!coinState.on && (
        <div className="p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 space-y-3">
          <p className="text-sm font-bold text-slate-700">
            កាក់ត្រូវបានបិទ។ កូនមើលមិនឃើញ ហើយមិនបានកាក់ថ្មីទេ។ កាក់ចាស់នៅដដែល។
          </p>
          <button
            type="button"
            onClick={() => updateCoins((state) => ({ ...state, on: true }))}
            className={`w-full ${BUTTON} ${GREEN}`}
          >
            បើកកាក់វិញ
          </button>
        </div>
      )}

      {[...kids, ...leftovers].map((kid) => {
        const { request } = walletOf(coinState, kid.profileId);
        return request && <RequestCard key={kid.profileId} kid={kid} request={request} />;
      })}

      <section className="space-y-2.5">
        <h3 className="font-display text-base font-extrabold text-slate-900">កាក់របស់កូន</h3>
        {kids.map((kid) => (
          <KidCoins key={kid.profileId} kid={kid} />
        ))}
      </section>

      {leftovers.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="font-display text-base font-extrabold text-slate-900">
            កាក់របស់ឈ្មោះដែលលុបហើយ
          </h3>
          {leftovers.map((from) => (
            <LeftoverCoins key={from.profileId} from={from} kids={kids} />
          ))}
        </section>
      )}

      <div className="border-t border-sky-100">
        <Fold title="ការកំណត់">
          <Settings onNewPin={onNewPin} />
        </Fold>
        <Fold title="ប្រវត្តិ">
          <History events={coinState.history} />
        </Fold>
      </div>
    </div>
  );
}

function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className="group border-b border-sky-100">
      <summary className="min-h-[52px] flex items-center justify-between font-display text-base font-extrabold text-slate-900 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="w-5 h-5 text-slate-500 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

function RequestCard({ kid, request }: { kid: Kid; request: MoneyRequest }) {
  const { updateCoins } = useCoins();

  const answer = (how: 'paid' | 'not_yet') => {
    // This card goes away, and the next kid's card can take its place
    ignoreSecondTap();
    const saved = updateCoins((state) =>
      answerRequest(state, kid, how, request.askedAtMs, Date.now())
    );
    if (saved && how === 'paid') {
      playFanfare();
      launchFireworks('grand');
    }
  };

  return (
    <section className="p-4 rounded-3xl bg-amber-50 border-2 border-amber-300 border-b-[6px] space-y-3.5">
      <div className="flex items-center gap-3">
        <AvatarBadge avatarId={kid.avatarId} size="md" />
        <div className="min-w-0 font-display font-extrabold tabular-nums">
          <h3 className="text-base text-slate-900 break-words">{kid.name} សុំ</h3>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-3xl text-emerald-700 leading-tight">
              {formatRiel(request.riel)}
            </span>
            <span className="text-sm text-slate-600">{formatCoins(request.coins)} កាក់</span>
          </p>
        </div>
      </div>
      <EffortReceipt effort={request.effort} />
      <div className="grid grid-cols-[3fr_2fr] gap-2.5">
        <button type="button" onClick={() => answer('paid')} className={`${BUTTON} ${GREEN}`}>
          បានឲ្យលុយហើយ
        </button>
        <button type="button" onClick={() => answer('not_yet')} className={`${BUTTON} ${GREY}`}>
          មិនទាន់ឲ្យ
        </button>
      </div>
    </section>
  );
}

function KidCoins({ kid }: { kid: Kid }) {
  const { coinState, updateCoins } = useCoins();
  const wallet = walletOf(coinState, kid.profileId);
  const kidCoins = wholeCoins(wallet.coins);
  const [mode, setMode] = useState<'add' | 'remove' | null>(null);
  const [amount, setAmount] = useState(1);
  const [note, setNote] = useState('');

  const open = (next: 'add' | 'remove') => {
    ignoreSecondTap();
    setMode(mode === next ? null : next);
    setAmount(1);
    setNote('');
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    ignoreSecondTap();
    const change = (mode === 'remove' ? -amount : amount) * ANSWERS_PER_COIN;
    if (updateCoins((state) => adjustCoins(state, kid, change, note, Date.now()))) {
      playCardFlip();
      setMode(null);
    }
  };

  return (
    <div className="p-3 rounded-2xl border-2 border-slate-200 space-y-3">
      <div className="flex items-center gap-3">
        <AvatarBadge avatarId={kid.avatarId} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="font-display text-base font-extrabold text-slate-900 truncate">
            {kid.name}
          </div>
          <div className="text-sm font-bold text-slate-600 tabular-nums">
            {formatNumber(kidCoins)} កាក់ = {formatRiel(kidCoins * coinPrice(coinState.rielPer100))}
          </div>
          {wallet.goal && (
            <div className="text-xs font-bold text-slate-500 break-words tabular-nums">
              គោលដៅ៖ {wallet.goal.name} {formatRiel(wallet.goal.riel)}
            </div>
          )}
        </div>
        <div className="flex gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => open('add')}
            aria-expanded={mode === 'add'}
            className="min-h-[44px] px-3.5 rounded-xl bg-emerald-100 text-sm font-bold text-emerald-800 hover:bg-emerald-200 transition-colors cursor-pointer"
          >
            ថែម
          </button>
          <button
            type="button"
            onClick={() => open('remove')}
            disabled={kidCoins === 0}
            aria-expanded={mode === 'remove'}
            className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 text-sm font-bold text-slate-700 hover:bg-slate-200 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            ដក
          </button>
        </div>
      </div>

      {mode && (
        <form onSubmit={save} className="space-y-2.5">
          <div className="grid grid-cols-5 gap-1.5">
            {ADJUST_AMOUNTS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setAmount(value)}
                aria-pressed={amount === value}
                className={`min-h-[44px] rounded-xl border-2 font-display text-base font-extrabold tabular-nums transition-colors cursor-pointer ${
                  amount === value
                    ? 'bg-sky-50 border-sky-500 text-sky-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-sky-200'
                }`}
              >
                {value}
              </button>
            ))}
          </div>
          <input
            type="text"
            autoComplete="off"
            maxLength={60}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            aria-label="មូលហេតុ"
            placeholder={mode === 'add' ? 'មូលហេតុ (ឧ. ជួយការងារផ្ទះ)' : 'មូលហេតុ'}
            className="w-full h-12 px-4 rounded-2xl border-2 border-sky-200 bg-sky-50/40 text-base font-bold text-slate-900 focus:bg-white focus:border-sky-500"
          />
          <button type="submit" className={`w-full ${BUTTON} ${mode === 'add' ? GREEN : GREY}`}>
            {mode === 'add' ? 'ថែម' : 'ដក'} {amount} កាក់
          </button>
        </form>
      )}
    </div>
  );
}

function LeftoverCoins({ from, kids }: { from: Kid; kids: Kid[] }) {
  const { coinState, updateCoins } = useCoins();
  const { coins, request } = walletOf(coinState, from.profileId);
  return (
    <div className="p-3 rounded-2xl border-2 border-slate-200 space-y-2.5">
      <div className="flex items-center gap-3">
        <AvatarBadge avatarId={from.avatarId} size="sm" />
        <div className="min-w-0">
          <div className="font-display text-base font-extrabold text-slate-900 truncate">
            {from.name}
          </div>
          <div className="text-sm font-bold text-slate-600 tabular-nums">
            {formatNumber(wholeCoins(coins + (request?.coins ?? 0)))} កាក់
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-sm font-bold text-slate-600">ផ្ទេរទៅ</span>
        {kids.map((kid) => (
          <button
            key={kid.profileId}
            type="button"
            onClick={() => {
              ignoreSecondTap();
              updateCoins((state) => moveCoins(state, from.profileId, kid, Date.now()));
            }}
            className="min-h-[44px] max-w-full inline-flex items-center gap-2 pl-2 pr-3.5 rounded-2xl border-2 border-slate-200 text-sm font-bold text-slate-800 hover:border-sky-300 transition-colors cursor-pointer"
          >
            <AvatarBadge avatarId={kid.avatarId} size="xs" />
            <span className="truncate">{kid.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Stepper({
  label,
  value,
  steps,
  format,
  onChange,
}: {
  label: string;
  value: number;
  steps: number[];
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const index = steps.indexOf(value);
  const stepButton = (next: number | undefined, name: string, icon: React.ReactNode) => (
    <button
      type="button"
      disabled={next === undefined}
      onClick={() => next !== undefined && onChange(next)}
      aria-label={`${label}៖ ${name}`}
      className="w-11 h-11 shrink-0 rounded-xl bg-sky-100 border-b-[3px] border-sky-300 text-sky-900 flex items-center justify-center hover:bg-sky-200 disabled:opacity-40 transition-colors cursor-pointer disabled:cursor-not-allowed"
    >
      {icon}
    </button>
  );
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
      <span className="text-sm font-bold text-slate-700">{label}</span>
      <div className="flex items-center gap-2">
        {stepButton(steps[index - 1], 'បន្ថយ', <Minus className="w-5 h-5" />)}
        <span
          aria-live="polite"
          className="min-w-[5rem] text-center font-display text-lg font-extrabold text-slate-900 tabular-nums"
        >
          {format(value)}
        </span>
        {stepButton(steps[index + 1], 'ដំឡើង', <Plus className="w-5 h-5" />)}
      </div>
    </div>
  );
}

function Settings({ onNewPin }: { onNewPin: () => void }) {
  const { coinState, updateCoins } = useCoins();
  const { rielPer100, dailyLimit, on } = coinState;
  return (
    <div className="space-y-4">
      <Stepper
        label="លុយសម្រាប់ 1 កាក់"
        value={rielPer100}
        steps={MONEY_STEPS}
        format={(value) => formatRiel(coinPrice(value))}
        onChange={(value) => updateCoins((state) => ({ ...state, rielPer100: value }))}
      />
      <Stepper
        label="កាក់ច្រើនបំផុតក្នុងមួយថ្ងៃ"
        value={dailyLimit}
        steps={DAILY_LIMIT_STEPS}
        format={formatCoins}
        onChange={(value) => updateCoins((state) => ({ ...state, dailyLimit: value }))}
      />
      <p className="px-3.5 py-2.5 rounded-2xl bg-sky-50 border-2 border-sky-200 text-sm font-bold text-sky-900 tabular-nums">
        កូនម្នាក់អាចបានច្រើនបំផុត {formatRiel(toRiel(dailyLimit * 7, rielPer100))} ក្នុងមួយសប្តាហ៍។
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onNewPin} className={`flex-1 ${BUTTON} ${GREY}`}>
          ប្តូរលេខសម្ងាត់
        </button>
        <button
          type="button"
          onClick={() => {
            ignoreSecondTap();
            updateCoins((state) => ({ ...state, on: !on }));
          }}
          className={`flex-1 ${BUTTON} ${GREY}`}
        >
          {on ? 'បិទកាក់' : 'បើកកាក់វិញ'}
        </button>
      </div>
    </div>
  );
}

function eventText(event: CoinEvent): string {
  const coins = `${formatCoins(event.coins)} កាក់`;
  switch (event.kind) {
    case 'paid':
      return `បានឲ្យ ${event.name} ${formatRiel(event.riel)} (${coins})`;
    case 'not_yet':
      return `មិនទាន់ឲ្យ ${event.name} ${formatRiel(event.riel)} (${coins})`;
    case 'added':
      return `ថែមឲ្យ ${event.name} ${coins}`;
    case 'removed':
      return `ដកពី ${event.name} ${coins}`;
    case 'moved':
      return `ផ្ទេរ ${coins} ពី ${event.note} ទៅ ${event.name}`;
    case 'forgot_pin':
      return 'ភ្លេចលេខសម្ងាត់ ហើយជ្រើសលេខថ្មី';
  }
}

function History({ events }: { events: CoinEvent[] }) {
  const [shown, setShown] = useState(HISTORY_PAGE);
  if (events.length === 0) {
    return <p className="text-sm font-semibold text-slate-600">មិនទាន់មានអ្វីទេ។</p>;
  }
  return (
    <>
      <ul className="divide-y divide-slate-100">
        {events.slice(0, shown).map((event, i) => (
          <li key={events.length - i} className="py-2.5">
            <div
              className={`text-sm font-bold break-words tabular-nums ${
                event.kind === 'forgot_pin' ? 'text-rose-700' : 'text-slate-900'
              }`}
            >
              {eventText(event)}
            </div>
            {event.note && event.kind !== 'moved' && (
              <div className="text-sm font-semibold text-slate-600 break-words">{event.note}</div>
            )}
            <div className="text-xs font-semibold text-slate-500 tabular-nums">
              {new Date(event.atMs).toLocaleString('en-GB', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </div>
          </li>
        ))}
      </ul>
      {events.length > shown && (
        <button
          type="button"
          onClick={() => setShown(shown + HISTORY_PAGE)}
          className={`w-full ${TEXT_BUTTON}`}
        >
          មើលបន្ថែម
        </button>
      )}
    </>
  );
}
