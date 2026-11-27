import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Volume2, VolumeX, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  playCorrectSound,
  playWrongSound,
  SoundTheme,
} from '../lib/sound';

const SOUND_THEMES: { id: SoundTheme; label: string }[] = [
  { id: 'marimba', label: 'Marimba' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'bell', label: 'Bell' },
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
          className={`font-display font-bold text-slate-900 ${
            isMobileSheet ? 'text-lg' : 'text-sm'
          }`}
        >
          Sound Effects
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMuted}
            className={`rounded-xl font-semibold border transition-colors cursor-pointer ${
              isMobileSheet ? 'min-h-[40px] px-3.5 text-sm' : 'px-2.5 py-1 text-xs rounded-lg'
            } ${
              muted
                ? 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
            }`}
          >
            {muted ? 'Unmute' : 'Mute'}
          </button>
          {isMobileSheet && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close sound settings"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Volume Slider with explicit label & numeric value */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor={isMobileSheet ? 'sound-volume-slider-mobile' : 'sound-volume-slider'}
            className={`font-semibold text-slate-700 ${isMobileSheet ? 'text-sm' : 'text-xs'}`}
          >
            Volume
          </label>
          <span
            className={`font-mono font-bold text-slate-900 tabular-nums ${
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
          className={`w-full accent-blue-600 cursor-pointer ${isMobileSheet ? 'h-3' : ''}`}
        />
      </div>

      {/* Sound Theme Segmented Selector */}
      <div className="space-y-2">
        <div className={`font-semibold text-slate-700 ${isMobileSheet ? 'text-sm' : 'text-xs'}`}>
          Sound Style
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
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
                className={`rounded-lg font-semibold transition-colors cursor-pointer ${
                  isMobileSheet ? 'min-h-[44px] text-sm' : 'py-1.5 text-xs'
                } ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quick Sound Preview */}
      <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            if (muted) toggleMuted();
            playCorrectSound(3);
          }}
          className={`rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold hover:bg-emerald-100 transition-colors cursor-pointer whitespace-nowrap ${
            isMobileSheet ? 'min-h-[48px] text-sm px-3' : 'py-2 px-2.5 text-xs'
          }`}
        >
          Test Correct
        </button>
        <button
          type="button"
          onClick={() => {
            if (muted) toggleMuted();
            playWrongSound();
          }}
          className={`rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold hover:bg-rose-100 transition-colors cursor-pointer whitespace-nowrap ${
            isMobileSheet ? 'min-h-[48px] text-sm px-3' : 'py-2 px-2.5 text-xs'
          }`}
        >
          Test Wrong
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
        aria-label={muted ? 'Sound settings (muted)' : 'Sound settings'}
        className={`inline-flex items-center gap-1.5 h-11 sm:h-10 px-3.5 sm:px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          muted
            ? 'bg-slate-100 border-slate-200 text-slate-500 hover:text-slate-800'
            : 'bg-white border-slate-200 text-slate-700 hover:text-slate-900 hover:border-slate-300'
        }`}
      >
        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-blue-600" />}
        <span>{muted ? 'Muted' : 'Sound'}</span>
      </button>

      {/* Desktop / Tablet Anchored Popover (auto-aligns left or right to never clip) */}
      {open && (
        <div
          role="dialog"
          aria-label="Sound settings"
          className={`hidden sm:block absolute ${
            alignRight ? 'right-0' : 'left-0'
          } mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-lg p-4 z-50`}
        >
          {renderControlsBody(false)}
        </div>
      )}

      {/* Mobile Full-Width Kid-Friendly Bottom Sheet (portaled above bottom tab bar) */}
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
            <div className="w-full max-w-md bg-white border-t border-slate-200 rounded-t-3xl shadow-2xl px-5 pt-3 pb-7">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 mx-auto mb-4" />
              {renderControlsBody(true)}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
