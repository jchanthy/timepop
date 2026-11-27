import React, { useState } from 'react';
import { Check, Cloud, LogOut, Plus, Trash2, UserPlus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AVATAR_CATALOG } from '../lib/rewardsCatalog';
import { AvatarBadge } from './AvatarBadge';

interface StudentProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function StudentProfileModal({ open, onClose }: StudentProfileModalProps) {
  const {
    user,
    profiles,
    activeProfile,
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

        <div className="flex items-center justify-between px-5 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200">
          <div>
            <h2 id="student-modal-title" className="font-display text-xl font-bold text-slate-900">
              {mode === 'create'
                ? 'Add Student Profile'
                : mode === 'edit'
                  ? 'Edit Student Profile'
                  : 'Students & Cloud Sync'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {user
                ? `Synced to cloud leaderboard · ${profiles.length} student${profiles.length === 1 ? '' : 's'}`
                : 'Playing locally · Sign in with Google to join the shared weekly leaderboard'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          {/* Cloud Leaderboard Auth Banner */}
          {mode === 'list' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900">
                  {user ? 'Cloud Leaderboard Connected' : 'Join Shared Cloud Leaderboard'}
                </div>
                <p className="text-xs text-slate-600 mt-0.5 truncate">
                  {user
                    ? `Signed in as ${user.email || user.displayName}`
                    : 'Save scores across devices and compete for weekly trophies.'}
                </p>
              </div>
              {user ? (
                <button
                  type="button"
                  onClick={() => signOutCloud()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => signInCloud()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  Sign in with Google
                </button>
              )}
            </div>
          )}

          {mode === 'list' && (
            <>
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {profiles.map((profile) => {
                  const isActive = profile.profileId === activeProfile.profileId;
                  return (
                    <div
                      key={profile.profileId}
                      className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                        isActive
                          ? 'bg-blue-50/60 border-blue-300'
                          : 'bg-white border-slate-200 hover:border-slate-300'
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
                          <div className="font-semibold text-sm text-slate-900 truncate">
                            {profile.displayName}
                          </div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            {profile.weeklyPoints} pts this week · {profile.masteredCount}/72 mastered
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isActive && (
                          <button
                            type="button"
                            onClick={openEdit}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            Edit
                          </button>
                        )}
                        {profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={() => deleteStudentProfile(profile.profileId)}
                            aria-label={`Remove ${profile.displayName}`}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={openCreate}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Add Student
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Done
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
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Student Nickname
                </label>
                <input
                  id="student-nickname-input"
                  type="text"
                  maxLength={24}
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Maya, Leo, Sam"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                />
                <p className="text-xs text-slate-500 mt-1">
                  First name or playful nickname only (max 24 characters).
                </p>
              </div>

              <div>
                <div className="text-sm font-semibold text-slate-800 mb-2">
                  Choose Classroom Mascot
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {availableEditAvatars.map((avatar) => {
                    const isPicked = selectedAvatar === avatar.id;
                    return (
                      <button
                        key={avatar.id}
                        type="button"
                        onClick={() => setSelectedAvatar(avatar.id)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          isPicked
                            ? 'border-blue-600 bg-blue-50/70'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <AvatarBadge avatarId={avatar.id} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {avatar.name}
                          </div>
                        </div>
                        {isPicked && <Check className="w-4 h-4 text-blue-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                {mode === 'create' && (
                  <p className="text-xs text-slate-500 mt-2">
                    Earn weekly points and master facts to unlock Honor Fox and Grandmaster Owl.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setMode('list')}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !nameInput.trim()}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {mode === 'create' ? 'Create Student' : 'Save Changes'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
