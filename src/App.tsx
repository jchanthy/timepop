import React, { useState } from 'react';
import { Award, BarChart3, BookOpen, Gamepad2, QrCode, Trophy, Users, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { CoinsProvider, useCoins } from './context/CoinsContext';
import { AvatarBadge } from './components/AvatarBadge';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FireworksOverlay } from './components/FireworksOverlay';
import { FriendsModalTab, FriendsQrModal } from './components/FriendsQrModal';
import { GamesView } from './components/GamesView';
import { LeaderboardView } from './components/LeaderboardView';
import { ParentAreaModal } from './components/ParentAreaModal';
import { ProgressView } from './components/ProgressView';
import { RewardsView } from './components/RewardsView';
import { StudentProfileModal } from './components/StudentProfileModal';
import { StudyView } from './components/StudyView';
import { ignoreSecondTap } from './lib/taps';
import { NavTab, TableScope } from './types';

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  activeColor: string;
  activeBg: string;
  activeUnderline: string;
}[] = [
  {
    id: 'study',
    label: 'រៀន',
    mobileLabel: 'រៀន',
    icon: BookOpen,
    activeColor: 'text-sky-600',
    activeBg: 'bg-sky-100 text-sky-700',
    activeUnderline: 'bg-sky-500',
  },
  {
    id: 'games',
    label: 'លេងហ្គេម',
    mobileLabel: 'ហ្គេម',
    icon: Gamepad2,
    activeColor: 'text-emerald-600',
    activeBg: 'bg-emerald-100 text-emerald-700',
    activeUnderline: 'bg-emerald-500',
  },
  {
    id: 'progress',
    label: 'លទ្ធផល',
    mobileLabel: 'លទ្ធផល',
    icon: BarChart3,
    activeColor: 'text-violet-600',
    activeBg: 'bg-violet-100 text-violet-700',
    activeUnderline: 'bg-violet-500',
  },
  {
    id: 'leaderboard',
    label: 'កំពូល',
    mobileLabel: 'កំពូល',
    icon: Trophy,
    activeColor: 'text-amber-600',
    activeBg: 'bg-amber-100 text-amber-700',
    activeUnderline: 'bg-amber-500',
  },
  {
    id: 'rewards',
    label: 'រង្វាន់',
    mobileLabel: 'រង្វាន់',
    icon: Award,
    activeColor: 'text-rose-600',
    activeBg: 'bg-rose-100 text-rose-700',
    activeUnderline: 'bg-rose-500',
  },
];

function TimesPopShell() {
  const { activeProfile, friends, notifications, dismissNotification, syncError, clearSyncError } =
    useApp();
  const { waitingRequests } = useCoins();

  const [activeTab, setActiveTab] = useState<NavTab>('study');
  const [gameScope, setGameScope] = useState<TableScope>('all');
  const [studyScope, setStudyScope] = useState<TableScope>('2');
  const [studyFactKey, setStudyFactKey] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [friendsModalOpen, setFriendsModalOpen] = useState(false);
  const [friendsModalTab, setFriendsModalTab] = useState<FriendsModalTab>('my_qr');
  const [parentAreaOpen, setParentAreaOpen] = useState(false);

  // The second tap of a double tap must not press a PIN key
  const openParentArea = () => {
    ignoreSecondTap();
    setProfileModalOpen(false);
    setParentAreaOpen(true);
  };

  const handleOpenFriends = (tab: FriendsModalTab = 'my_qr') => {
    setFriendsModalTab(tab);
    setFriendsModalOpen(true);
  };

  const handleLaunchGame = (scope: TableScope) => {
    setGameScope(scope);
    setActiveTab('games');
  };

  const handleStudyFact = (factKey: string) => {
    const tableNum = factKey.split('x')[0] as TableScope;
    setStudyScope(tableNum);
    setStudyFactKey(factKey);
    setActiveTab('study');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F2F7FF] text-slate-900">
      {/* Strict 3-Zone Top Bar */}
      <header className="md:sticky md:top-0 z-30 bg-white/95 backdrop-blur-xs border-b-2 border-sky-100">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Playful Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('study')}
            className="font-display text-2xl font-extrabold tracking-tight text-sky-600 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] inline-flex items-center"
          >
            Times<span className="text-amber-500">Pop</span>
          </button>

          {/* Zone 2: 5 concise single-line icon+text nav links (Desktop) */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 inline-flex items-center gap-1.5 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? item.activeColor : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                  {isActive && (
                    <span
                      className={`absolute left-0 right-0 -bottom-[17px] h-[3.5px] ${item.activeUnderline} rounded-t-full`}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: QR Friends + Kid Avatar Switcher */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenFriends('my_qr')}
              aria-label="QR មិត្តភក្តិ"
              className="relative inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 min-h-[40px] md:min-h-[42px] rounded-2xl bg-violet-500 border-b-[3px] border-violet-700 text-white text-xs sm:text-sm font-bold hover:bg-violet-600 active:translate-y-0.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">QR មិត្ត</span>
              {friends.length > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 font-mono text-[11px] font-extrabold inline-flex items-center justify-center">
                  {friends.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="relative inline-flex items-center gap-2 pl-1.5 pr-3 sm:pr-3.5 min-h-[40px] md:min-h-[42px] py-1 rounded-2xl bg-sky-600 border-b-[3px] border-sky-800 text-white text-xs sm:text-sm font-bold hover:bg-sky-700 active:translate-y-0.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AvatarBadge avatarId={activeProfile.avatarId} size="xs" />
              <span className="max-w-[84px] sm:max-w-[124px] truncate">
                {activeProfile.displayName}
              </span>
              {waitingRequests > 0 && (
                <span className="absolute -top-1.5 right-0 min-w-[20px] h-5 px-1 rounded-full bg-amber-400 border-2 border-white text-slate-950 font-mono text-[11px] font-extrabold inline-flex items-center justify-center">
                  {waitingRequests}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Non-blocking sync warning banner if needed */}
      {syncError && (
        <div className="max-w-[1200px] w-full mx-auto px-4 sm:px-6 pt-3">
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
            <span>{syncError}</span>
            <button
              type="button"
              onClick={clearSyncError}
              aria-label="Dismiss error"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-rose-600 hover:text-rose-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 pt-4 pb-24 md:py-8">
        {activeTab === 'study' && (
          <StudyView
            initialScope={studyScope}
            initialFactKey={studyFactKey}
            onLaunchGame={handleLaunchGame}
          />
        )}
        {activeTab === 'games' && (
          <GamesView
            initialScope={gameScope}
            onOpenLeaderboard={() => setActiveTab('leaderboard')}
            onOpenRewards={() => setActiveTab('rewards')}
          />
        )}
        {activeTab === 'progress' && (
          <ProgressView
            onStudyFact={handleStudyFact}
            onPracticeWeak={handleLaunchGame}
          />
        )}
        {activeTab === 'leaderboard' && (
          <LeaderboardView
            onPlayGames={() => setActiveTab('games')}
            onOpenFriends={handleOpenFriends}
          />
        )}
        {activeTab === 'rewards' && <RewardsView onOpenParents={openParentArea} />}
      </main>

      {/* Quiet Footer (desktop only) */}
      <footer className="hidden md:block border-t border-sky-100 bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>TimesPop · មេគុណ 2×1 – 9×9</span>
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="text-sky-700 hover:text-sky-900 font-semibold cursor-pointer"
          >
            ប្តូរឈ្មោះ
          </button>
        </div>
      </footer>

      {/* Mobile Fixed Colorful Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t-2 border-sky-100 shadow-[0_-4px_16px_rgba(37,99,235,0.08)]"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1.5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className="flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-transform active:scale-95 cursor-pointer"
              >
                <span
                  className={`w-10 h-7 rounded-xl flex items-center justify-center transition-colors ${
                    isActive ? item.activeBg : 'text-slate-400'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[2]'}`} />
                </span>
                <span
                  className={`text-[11px] mt-0.5 leading-snug whitespace-nowrap ${
                    isActive ? `font-extrabold ${item.activeColor}` : 'font-semibold text-slate-500'
                  }`}
                >
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Joyful Unlock Celebration Toasts */}
      {notifications.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-20 md:bottom-5 right-4 md:right-5 z-40 flex flex-col gap-2.5 max-w-xs w-[calc(100vw-2rem)]"
        >
          {notifications.map((note) => (
            <div
              key={note.id}
              className="bg-amber-400 text-slate-950 border-2 border-amber-500 rounded-2xl p-3.5 shadow-lg flex items-center gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-white/80 text-amber-600 flex items-center justify-center shrink-0">
                {note.kind === 'friend' ? (
                  <Users className="w-6 h-6 text-violet-600" />
                ) : (
                  <Award className="w-6 h-6" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display font-extrabold text-sm">{note.title}</div>
                <p className="text-xs font-medium text-amber-950 truncate">{note.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissNotification(note.id)}
                aria-label="Dismiss notification"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-amber-950 hover:bg-amber-500/30 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <StudentProfileModal
        open={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        onOpenFriends={(tab) => {
          setProfileModalOpen(false);
          handleOpenFriends(tab);
        }}
        onOpenParents={openParentArea}
      />

      <FriendsQrModal
        open={friendsModalOpen}
        initialTab={friendsModalTab}
        onClose={() => setFriendsModalOpen(false)}
        onPlayGames={() => setActiveTab('games')}
      />

      {/* Not kept mounted while closed, so the PIN is asked for every time */}
      {parentAreaOpen && <ParentAreaModal onClose={() => setParentAreaOpen(false)} />}

      <FireworksOverlay />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <CoinsProvider>
          <TimesPopShell />
        </CoinsProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}
