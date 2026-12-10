import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Music, Volume2, VolumeX, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { launchFireworks } from '../lib/fireworks';
import {
  playCorrectSound,
  playWrongSound,
  SoundTheme,
} from '../lib/sound';

const SOUND_THEMES: { id: SoundTheme; label: string; activeClass: string }[] = [
  { id: 'marimba', label: 'រនាត', activeClass: 'bg-sky-500 text-white shadow-xs' },
  { id: 'arcade', label: 'ហ្គេម', activeClass: 'bg-violet-500 text-white shadow-xs' },
  { id: 'bell', label: 'កណ្តឹង', activeClass: 'bg-amber-400 text-slate-950 shadow-xs' },
];

export function SoundControlsPopover() {
  const { muted, volume, soundTheme, toggleMuted, updateVolume, updateSoundTheme } = useApp();
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const updateAlignment = () => {
      if (!buttonRef.current) return;
      const rect = buttonRef.current.getBoundingClientRect();
      setAlignRight(rect.right >= 304);
    };

    updateAlignment();

    const onPointerDown = (e: MouseEvent) => {
      if (window.innerWidth < 640) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', updateAlignment);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', updateAlignment);
    };
  }, [open]);

  const pct = Math.round(volume * 100);

  const renderControlsBody = (isMobileSheet: boolean) => (
    <div className={isMobileSheet ? 'space-y-5' : 'space-y-4'}>
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-2 font-display font-extrabold text-slate-900 ${
            isMobileSheet ? 'text-lg' : 'text-sm'
          }`}
        >
          <Music className="w-5 h-5 text-sky-600" />
          សំឡេង
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMuted}
            className={`inline-flex items-center gap-1.5 rounded-xl font-bold border-2 transition-colors cursor-pointer ${
              isMobileSheet ? 'min-h-[42px] px-3.5 text-sm' : 'px-2.5 py-1 text-xs rounded-lg'
            } ${
              muted
                ? 'bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100'
                : 'bg-sky-50 border-sky-300 text-sky-700 hover:bg-sky-100'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            {muted ? 'បិទ' : 'បើក'}
          </button>
          {isMobileSheet && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="បិទ"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Volume Slider */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor={isMobileSheet ? 'sound-volume-slider-mobile' : 'sound-volume-slider'}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600"
          >
            <Volume2 className="w-4 h-4 text-sky-600" />
            កម្រិតសំឡេង
          </label>
          <span
            className={`font-mono font-extrabold text-sky-700 tabular-nums ${
              isMobileSheet ? 'text-sm' : 'text-xs'
            }`}
          >
            {muted ? '0%' : `${pct}%`}
          </span>
        </div>
        <input
          id={isMobileSheet ? 'sound-volume-slider-mobile' : 'sound-volume-slider'}
          type="range"
          min={0}
          max={100}
          step={5}
          value={muted ? 0 : pct}
          onChange={(e) => {
            const next = Number(e.target.value) / 100;
            if (muted && next > 0) toggleMuted();
            updateVolume(next);
          }}
          className={`w-full accent-sky-500 cursor-pointer ${isMobileSheet ? 'h-3' : ''}`}
        />
      </div>

      {/* Colorful Sound Style Selector */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-sky-50 border border-sky-100">
        {SOUND_THEMES.map((item) => {
          const active = soundTheme === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                updateSoundTheme(item.id);
                if (muted) toggleMuted();
                window.setTimeout(() => playCorrectSound(2), 15);
              }}
              className={`rounded-xl font-bold transition-all cursor-pointer ${
                isMobileSheet ? 'min-h-[44px] text-sm' : 'py-2 text-xs'
              } ${
                active ? item.activeClass : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Big Tactile Correct & Wrong Sound Test Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            if (muted) toggleMuted();
            playCorrectSound(3);
            launchFireworks('normal');
          }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display font-extrabold hover:bg-emerald-600 active:translate-y-0.5 transition-all cursor-pointer whitespace-nowrap ${
            isMobileSheet ? 'min-h-[50px] text-sm px-3' : 'py-2.5 px-2.5 text-xs'
          }`}
        >
          <Check className="w-4 h-4 stroke-[3]" />
          ត្រូវ
        </button>
        <button
          type="button"
          onClick={() => {
            if (muted) toggleMuted();
            playWrongSound();
          }}
          className={`inline-flex items-center justify-center gap-1.5 rounded-2xl bg-rose-500 border-b-4 border-rose-700 text-white font-display font-extrabold hover:bg-rose-600 active:translate-y-0.5 transition-all cursor-pointer whitespace-nowrap ${
            isMobileSheet ? 'min-h-[50px] text-sm px-3' : 'py-2.5 px-2.5 text-xs'
          }`}
        >
          <X className="w-4 h-4 stroke-[3]" />
          ខុស
        </button>
      </div>
    </div>
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={muted ? 'បិទសំឡេង' : 'បើកសំឡេង'}
        className={`inline-flex items-center justify-center gap-1.5 h-11 sm:h-10 px-3.5 rounded-2xl border-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          muted
            ? 'bg-slate-100 border-slate-200 text-slate-500 hover:text-slate-800'
            : 'bg-white border-sky-200 text-sky-700 hover:bg-sky-50'
        }`}
      >
        {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5 text-sky-600" />}
        <span className="hidden sm:inline">{muted ? 'បិទ' : 'សំឡេង'}</span>
      </button>

      {/* Desktop / Tablet Anchored Popover */}
      {open && (
        <div
          role="dialog"
          aria-label="Sound settings"
          className={`hidden sm:block absolute ${
            alignRight ? 'right-0' : 'left-0'
          } mt-2 w-72 bg-white border-2 border-sky-100 rounded-3xl shadow-xl p-4 z-50`}
        >
          {renderControlsBody(false)}
        </div>
      )}

      {/* Mobile Full-Width Kid-Friendly Bottom Sheet */}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="sm:hidden fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-end justify-center"
            role="dialog"
            aria-modal="true"
            aria-label="Sound settings"
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div className="w-full max-w-md bg-white border-t-2 border-sky-100 rounded-t-3xl shadow-2xl px-5 pt-3 pb-7">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 mx-auto mb-4" />
              {renderControlsBody(true)}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
