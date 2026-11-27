import React, { useState } from 'react';
import { Award, BarChart3, BookOpen, Gamepad2, Trophy, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { AvatarBadge } from './components/AvatarBadge';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GamesView } from './components/GamesView';
import { LeaderboardView } from './components/LeaderboardView';
import { ProgressView } from './components/ProgressView';
import { RewardsView } from './components/RewardsView';
import { StudentProfileModal } from './components/StudentProfileModal';
import { StudyView } from './components/StudyView';
import { NavTab, TableScope } from './types';

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'study', label: 'Study', mobileLabel: 'Study', icon: BookOpen },
  { id: 'games', label: 'Games', mobileLabel: 'Games', icon: Gamepad2 },
  { id: 'progress', label: 'Progress', mobileLabel: 'Progress', icon: BarChart3 },
  { id: 'leaderboard', label: 'Leaderboard', mobileLabel: 'Top', icon: Trophy },
  { id: 'rewards', label: 'Rewards', mobileLabel: 'Rewards', icon: Award },
];

function TimesPopShell() {
  const { activeProfile, notifications, dismissNotification, syncError, clearSyncError } = useApp();

  const [activeTab, setActiveTab] = useState<NavTab>('study');
  const [gameScope, setGameScope] = useState<TableScope>('all');
  const [studyScope, setStudyScope] = useState<TableScope>('2');
  const [studyFactKey, setStudyFactKey] = useState<string | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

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
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-slate-900">
      {/* Strict 3-Zone Top Bar (scrolls naturally on mobile to respect 15% sticky cap alongside bottom thumb nav) */}
      <header className="md:sticky md:top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('study')}
            className="font-display text-2xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] inline-flex items-center"
          >
            Times<span className="text-blue-600">Pop</span>
          </button>

          {/* Zone 2: 5 concise single-line text nav links (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'text-blue-700'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      className="absolute left-0 right-0 -bottom-[17px] h-[3px] bg-blue-600 rounded-t-full"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action button (Kid Student Switcher & Cloud Sync) */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setProfileModalOpen(true)}
              className="inline-flex items-center gap-2 pl-1.5 pr-3.5 min-h-[40px] md:min-h-[42px] py-1 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <AvatarBadge avatarId={activeProfile.avatarId} size="xs" />
              <span className="max-w-[100px] sm:max-w-[130px] truncate">
                {activeProfile.displayName}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Non-blocking sync warning banner if needed */}
      {syncError && (
        <div className="max-w-[1200px] w-full mx-auto px-4 sm:px-6 pt-3">
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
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
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 pt-5 pb-24 md:py-9">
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
          />
        )}
        {activeTab === 'progress' && (
          <ProgressView
            onStudyFact={handleStudyFact}
            onPracticeWeak={handleLaunchGame}
          />
        )}
        {activeTab === 'leaderboard' && (
          <LeaderboardView onPlayGames={() => setActiveTab('games')} />
        )}
        {activeTab === 'rewards' && <RewardsView />}
      </main>

      {/* Quiet Footer (desktop only to keep mobile screen focused for kids) */}
      <footer className="hidden md:block border-t border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-5 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>TimesPop Classroom Multiplication Studio · 2×1 = 2 to 9×9 = 81</span>
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
          >
            Switch Student or Cloud Sync
          </button>
        </div>
      </footer>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] rounded-xl transition-colors cursor-pointer ${
                  isActive
                    ? 'text-blue-600'
                    : 'text-slate-500 active:bg-slate-100'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[2]'}`} />
                <span className={`text-[11px] mt-1 leading-none whitespace-nowrap ${isActive ? 'font-bold' : 'font-medium'}`}>
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Unlock Celebration Toasts (raised above bottom bar on mobile) */}
      {notifications.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-20 md:bottom-5 right-4 md:right-5 z-40 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)]"
        >
          {notifications.map((note) => (
            <div
              key={note.id}
              className="bg-slate-900 text-white border border-slate-700 rounded-2xl p-4 shadow-lg flex items-start gap-3"
            >
              <div className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display font-bold text-sm">{note.title}</div>
                <p className="text-xs text-slate-300 mt-0.5">{note.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissNotification(note.id)}
                aria-label="Dismiss notification"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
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
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <TimesPopShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
