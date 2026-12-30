import React, { useState } from 'react';
import {
  Camera,
  Check,
  ChevronRight,
  Cloud,
  Lock,
  LogOut,
  Plus,
  QrCode,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useCoins } from '../context/CoinsContext';
import { AVATAR_CATALOG } from '../lib/rewardsCatalog';
import { AvatarBadge } from './AvatarBadge';
import { FriendsModalTab } from './FriendsQrModal';

interface StudentProfileModalProps {
  open: boolean;
  onClose: () => void;
  onOpenFriends?: (tab: FriendsModalTab) => void;
  onOpenParents: () => void;
}

export function StudentProfileModal({
  open,
  onClose,
  onOpenFriends,
  onOpenParents,
}: StudentProfileModalProps) {
  const { waitingRequests } = useCoins();
  const {
    user,
    isGoogleUser,
    profiles,
    activeProfile,
    friends,
    syncError,
    clearSyncError,
    signInCloud,
    signOutCloud,
    selectProfile,
    createStudentProfile,
    updateStudentIdentity,
    deleteStudentProfile,
  } = useApp();

  const [mode, setMode] = useState<'list' | 'create' | 'edit'>('list');
  const [nameInput, setNameInput] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('fox');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const openCreate = () => {
    setNameInput('');
    setSelectedAvatar('fox');
    setMode('create');
  };

  const openEdit = () => {
    setNameInput(activeProfile.displayName);
    setSelectedAvatar(activeProfile.avatarId);
    setMode('edit');
  };

  const handleSaveCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || busy) return;
    setBusy(true);
    try {
      await createStudentProfile(nameInput, selectedAvatar);
      setMode('list');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || busy) return;
    setBusy(true);
    try {
      await updateStudentIdentity(nameInput, selectedAvatar);
      setMode('list');
    } finally {
      setBusy(false);
    }
  };

  const availableEditAvatars =
    mode === 'edit'
      ? AVATAR_CATALOG.filter((a) => activeProfile.unlockedAvatars.includes(a.id))
      : AVATAR_CATALOG.filter((a) => a.isStarter);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white border-t sm:border border-slate-200 rounded-t-3xl sm:rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span className="w-11 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
        </div>

        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-sky-100">
          <h2 id="student-modal-title" className="font-display text-xl font-extrabold text-slate-900">
            {mode === 'create'
              ? 'បន្ថែមក្មេងថ្មី'
              : mode === 'edit'
                ? 'កែប្រែឈ្មោះ'
                : 'ឈ្មោះអ្នកលេង'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="បិទ"
            className="min-h-[44px] min-w-[44px] rounded-2xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-sky-50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {syncError && (
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              <span>{syncError}</span>
              <button
                type="button"
                onClick={clearSyncError}
                aria-label="បិទ"
                className="p-1 text-rose-500 hover:text-rose-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* QR Friends Quick Card (No Google Sign-In Needed) */}
          {mode === 'list' && onOpenFriends && (
            <div className="p-4 rounded-3xl bg-violet-50 border-2 border-violet-200 flex flex-col gap-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-violet-500 text-white flex items-center justify-center shrink-0">
                  <QrCode className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-base font-extrabold text-slate-900">
                    QR មិត្តភក្តិ ({friends.length})
                  </div>
                  <p className="text-xs font-semibold text-violet-800/80">
                    ស្កេនបន្ថែមមិត្តដោយមិនបាច់ចូល Google
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 w-full">
                <button
                  type="button"
                  onClick={() => onOpenFriends('my_qr')}
                  className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-violet-500 border-b-4 border-violet-700 text-white font-display text-base font-extrabold hover:bg-violet-600 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
                >
                  <QrCode className="w-5 h-5 shrink-0" />
                  QR ខ្ញុំ
                </button>
                <button
                  type="button"
                  onClick={() => onOpenFriends('scan')}
                  className="w-full min-h-[54px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white font-display text-base font-extrabold hover:bg-emerald-600 active:translate-y-0.5 transition-all whitespace-nowrap cursor-pointer"
                >
                  <Camera className="w-5 h-5 shrink-0" />
                  ស្កេន
                </button>
              </div>
            </div>
          )}

          {/* Optional Cloud Google Auth Banner */}
          {mode === 'list' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-sky-50 border-2 border-sky-100">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900">
                  {isGoogleUser ? 'បានភ្ជាប់គណនី Google' : 'ភ្ជាប់គណនី Google (ជម្រើស)'}
                </div>
                {isGoogleUser && user && (
                  <p className="text-xs text-slate-600 mt-0.5 truncate">
                    {user.email || user.displayName}
                  </p>
                )}
              </div>
              {isGoogleUser ? (
                <button
                  type="button"
                  onClick={() => signOutCloud()}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border-2 border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  ចាកចេញ
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => signInCloud()}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 border-b-4 border-sky-700 text-white text-xs font-bold hover:bg-sky-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  ចូលគណនី
                </button>
              )}
            </div>
          )}

          {/* Coins and real money, behind the parent's PIN */}
          {mode === 'list' && (
            <button
              type="button"
              onClick={onOpenParents}
              className="w-full min-h-[56px] flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-emerald-50 border-2 border-emerald-200 text-left hover:border-emerald-400 transition-colors cursor-pointer"
            >
              <Lock className="w-5 h-5 text-emerald-700 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-slate-900">សម្រាប់ឪពុកម្តាយ</span>
                <span className="block text-xs font-semibold text-slate-600">
                  កាក់ និងលុយរបស់កូន
                </span>
              </span>
              {waitingRequests > 0 && (
                <span className="min-w-6 h-6 px-1.5 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold tabular-nums inline-flex items-center justify-center">
                  {waitingRequests}
                </span>
              )}
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
            </button>
          )}

          {mode === 'list' && (
            <>
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {profiles.map((profile) => {
                  const isActive = profile.profileId === activeProfile.profileId;
                  return (
                    <div
                      key={profile.profileId}
                      className={`flex items-center justify-between gap-3 p-3 rounded-2xl border-2 transition-colors ${
                        isActive
                          ? 'bg-sky-50 border-sky-300'
                          : 'bg-white border-slate-200 hover:border-sky-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          selectProfile(profile.profileId);
                          onClose();
                        }}
                        className="flex items-center gap-3 flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <AvatarBadge avatarId={profile.avatarId} size="sm" />
                        <div className="min-w-0">
                          <div className="font-display font-extrabold text-base text-slate-900 truncate">
                            {profile.displayName}
                          </div>
                          <div className="text-xs font-bold text-slate-500 tabular-nums">
                            {profile.weeklyPoints} ពិន្ទុ · {profile.masteredCount}/72
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isActive && (
                          <button
                            type="button"
                            onClick={openEdit}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold text-sky-700 hover:bg-sky-100 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            កែ
                          </button>
                        )}
                        {profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={() => deleteStudentProfile(profile.profileId)}
                            aria-label={`លុប ${profile.displayName}`}
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-sky-100">
                <button
                  type="button"
                  onClick={openCreate}
                  className="min-h-[46px] inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 text-white text-sm font-display font-extrabold hover:bg-emerald-600 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  បន្ថែមក្មេង
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[46px] px-4 py-2.5 rounded-2xl text-sm font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  រួចរាល់
                </button>
              </div>
            </>
          )}

          {(mode === 'create' || mode === 'edit') && (
            <form
              onSubmit={mode === 'create' ? handleSaveCreate : handleSaveEdit}
              className="space-y-5"
            >
              <div>
                <label
                  htmlFor="student-nickname-input"
                  className="block text-sm font-display font-extrabold text-slate-800 mb-1.5"
                >
                  ឈ្មោះ
                </label>
                <input
                  id="student-nickname-input"
                  type="text"
                  maxLength={24}
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="សរសេរឈ្មោះ..."
                  className="w-full h-12 px-4 rounded-2xl border-2 border-sky-200 bg-sky-50/40 text-base font-bold text-slate-900 focus:bg-white focus:border-sky-500"
                />
              </div>

              <div>
                <div className="text-sm font-display font-extrabold text-slate-800 mb-2">
                  រូបតំណាង
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {availableEditAvatars.map((avatar) => {
                    const isPicked = selectedAvatar === avatar.id;
                    return (
                      <button
                        key={avatar.id}
                        type="button"
                        onClick={() => setSelectedAvatar(avatar.id)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-2xl border-2 text-left transition-colors cursor-pointer ${
                          isPicked
                            ? 'border-sky-500 bg-sky-50'
                            : 'border-slate-200 hover:border-sky-200 bg-white'
                        }`}
                      >
                        <AvatarBadge avatarId={avatar.id} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {avatar.name}
                          </div>
                        </div>
                        {isPicked && <Check className="w-4 h-4 text-sky-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-sky-100">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="min-h-[44px] px-4 py-2 rounded-2xl text-sm font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  disabled={busy || !nameInput.trim()}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 rounded-2xl bg-sky-500 border-b-4 border-sky-700 text-white text-sm font-display font-extrabold hover:bg-sky-600 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {mode === 'create' ? 'បង្កើត' : 'រក្សាទុក'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
