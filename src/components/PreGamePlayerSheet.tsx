import React, { useEffect, useState } from 'react';
import { Check, Play, UserPlus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatGameModeLabel } from '../lib/mathData';
import { AVATAR_CATALOG } from '../lib/rewardsCatalog';
import { playCardFlip } from '../lib/sound';
import { AvatarBadge } from './AvatarBadge';

interface PreGamePlayerSheetProps {
  open: boolean;
  gameMode: 'speed_quiz' | 'memory_match' | 'streak_challenge';
  onClose: () => void;
  onConfirmStart: () => void;
}

export function PreGamePlayerSheet({
  open,
  gameMode,
  onClose,
  onConfirmStart,
}: PreGamePlayerSheetProps) {
  const {
    profiles,
    activeProfile,
    playerSetupDone,
    markPlayerSetupDone,
    selectProfile,
    createStudentProfile,
    updateStudentIdentity,
  } = useApp();

  const [isNewKid, setIsNewKid] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('fox');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setIsNewKid(false);
    // On first visit (default starter name), leave input clear so kid puts their own name
    const isDefaultStarter =
      !playerSetupDone &&
      (activeProfile.displayName === 'Player 1' || activeProfile.displayName === 'Maya');
    setNameInput(isDefaultStarter ? '' : activeProfile.displayName);
    setSelectedAvatar(activeProfile.avatarId || 'fox');
  }, [open, activeProfile.displayName, activeProfile.avatarId, playerSetupDone]);

  if (!open) return null;

  const selectableAvatars = isNewKid
    ? AVATAR_CATALOG.filter((a) => a.isStarter)
    : AVATAR_CATALOG.filter((a) => a.isStarter || activeProfile.unlockedAvatars.includes(a.id));

  const trimmedName = nameInput.trim();
  const canStart = trimmedName.length > 0 && selectedAvatar.length > 0 && !saving;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canStart) return;

    setSaving(true);
    try {
      if (isNewKid) {
        await createStudentProfile(trimmedName, selectedAvatar);
      } else if (
        trimmedName !== activeProfile.displayName ||
        selectedAvatar !== activeProfile.avatarId
      ) {
        await updateStudentIdentity(trimmedName, selectedAvatar);
      }
      markPlayerSetupDone();
      onConfirmStart();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pregame-player-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Sheet Drag Handle */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span className="w-11 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 pt-3 sm:pt-5 pb-3 border-b border-slate-100">
          <div>
            <p className="text-xs font-semibold text-blue-600">
              Before Starting {formatGameModeLabel(gameMode)}
            </p>
            <h2
              id="pregame-player-title"
              className="font-display text-2xl font-extrabold text-slate-900"
            >
              Who is Playing?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close player setup"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-5">
          {/* Quick Saved Kid Switcher (when multiple kids share a phone/tablet) */}
          {profiles.length > 1 && !isNewKid && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-500">Saved Players</div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {profiles.map((p) => {
                  const isCurrent = p.profileId === activeProfile.profileId;
                  return (
                    <button
                      key={p.profileId}
                      type="button"
                      onClick={() => {
                        playCardFlip();
                        selectProfile(p.profileId);
                        setNameInput(p.displayName);
                        setSelectedAvatar(p.avatarId);
                      }}
                      className={`inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 min-h-[44px] rounded-xl border text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-blue-50 border-blue-400 text-blue-900'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <AvatarBadge avatarId={p.avatarId} size="xs" />
                      <span>{p.displayName}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 1: Enter Kid Name */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="pregame-kid-name"
                className="text-sm font-bold text-slate-900"
              >
                1. Type Your Name
              </label>
              {playerSetupDone && !isNewKid && (
                <button
                  type="button"
                  onClick={() => {
                    setIsNewKid(true);
                    setNameInput('');
                    setSelectedAvatar('fox');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  New Player
                </button>
              )}
              {isNewKid && (
                <button
                  type="button"
                  onClick={() => {
                    setIsNewKid(false);
                    setNameInput(activeProfile.displayName);
                    setSelectedAvatar(activeProfile.avatarId);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Back to {activeProfile.displayName}
                </button>
              )}
            </div>

            <input
              id="pregame-kid-name"
              type="text"
              autoFocus
              required
              maxLength={24}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Enter your name (e.g. Leo)"
              className="w-full h-14 px-4 rounded-2xl border-2 border-slate-300 bg-slate-50/70 focus:bg-white focus:border-blue-600 text-lg font-display font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-sans placeholder:font-normal transition-colors"
            />
          </div>

          {/* Step 2: Choose Mascot Avatar */}
          <div className="space-y-2.5">
            <div className="text-sm font-bold text-slate-900">
              2. Pick Your Avatar
            </div>
            <div className="grid grid-cols-2 gap-3">
              {selectableAvatars.map((avatar) => {
                const picked = selectedAvatar === avatar.id;
                return (
                  <button
                    key={avatar.id}
                    type="button"
                    onClick={() => {
                      playCardFlip();
                      setSelectedAvatar(avatar.id);
                    }}
                    className={`relative flex flex-col items-center justify-center gap-2 p-3.5 min-h-[112px] rounded-2xl border-2 transition-all active:scale-[0.98] cursor-pointer ${
                      picked
                        ? 'border-blue-600 bg-blue-50/70 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    {picked && (
                      <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      </span>
                    )}
                    <AvatarBadge avatarId={avatar.id} size="md" />
                    <span className="font-display text-sm font-bold text-slate-900">
                      {avatar.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Big Thumb-Friendly Start CTA */}
          <div className="pt-2 pb-1">
            <button
              type="submit"
              disabled={!canStart}
              className="w-full min-h-[56px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-emerald-600 border-b-4 border-emerald-800 text-white font-display text-lg font-extrabold hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed active:translate-y-0.5 transition-all cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              {saving ? 'Saving…' : `Start ${formatGameModeLabel(gameMode)}!`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
