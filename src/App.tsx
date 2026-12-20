import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { BugReportModal } from './components/common/BugReportModal';
import { LeaderboardModal } from './components/common/LeaderboardModal';
import { WelcomeModal } from './components/common/WelcomeModal';
import { Navbar } from './components/layout/Navbar';
import { RoomToast } from './components/layout/RoomToast';
import { SettingsModal } from './components/layout/SettingsModal';
import { RoomProvider } from './context/RoomContext';
import { SettingsProvider } from './context/SettingsContext';
import { SoundProvider } from './context/SoundContext';
import { AdminPage } from './pages/AdminPage';
import { HomePage } from './pages/HomePage';
import { RoomPage } from './pages/RoomPage';
import {
  startPresenceTracking,
  startVisitorEngagementTracking,
} from './services/communityService';
import { isPreviewEnvironment } from './utils/env';

function ScrollToTopOnRoute() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function AppContent() {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.toLowerCase().startsWith('/admin');
  const skipVisitorTracking = isAdminRoute || isPreviewEnvironment();
  const [bugOpen, setBugOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);

  useEffect(() => {
    if (skipVisitorTracking) return;
    const sessionId =
      sessionStorage.getItem('matrix_presence_sid') ||
      `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      sessionStorage.setItem('matrix_presence_sid', sessionId);
    } catch {
      // Ignore storage issues
    }
    const stopPresence = startPresenceTracking(sessionId);
    const stopVisitorTracking = startVisitorEngagementTracking();
    return () => {
      stopPresence();
      stopVisitorTracking();
    };
  }, [skipVisitorTracking]);

  useEffect(() => {
    const onBug = () => setBugOpen(true);
    const onLb = () => setLeaderboardOpen(true);
    window.addEventListener('matrix:open-bug-report', onBug);
    window.addEventListener('matrix:open-leaderboard', onLb);
    return () => {
      window.removeEventListener('matrix:open-bug-report', onBug);
      window.removeEventListener('matrix:open-leaderboard', onLb);
    };
  }, []);

  return (
    <SettingsProvider>
      <SoundProvider>
        <RoomProvider>
          <div className="notebook-paper min-h-[100dvh] flex flex-col overflow-x-hidden">
            <Navbar />
            <RoomToast />
            <div className="flex-1">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/room/:roomCode" element={<RoomPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
            <footer className="border-t border-[#1E2433]/10 bg-[#FAF7F0]/80 px-3 py-2 text-center text-[11px] font-medium text-[#1E2433]/65">
              <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-2">
                <span>Matrix Games &bull; 51 Games</span>
                <button
                  type="button"
                  data-testid="open-bug-report-btn"
                  onClick={() => setBugOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-[#D95D39]/30 bg-[#FCECE7] px-2.5 py-0.5 text-[11px] font-bold text-[#D95D39] transition hover:bg-[#fadcd3]"
                >
                  🐞 പ്രശ്നം അറിയിക്കാം
                </button>
              </div>
            </footer>
            <WelcomeModal />
            <BugReportModal isOpen={bugOpen} onClose={() => setBugOpen(false)} />
            <LeaderboardModal isOpen={leaderboardOpen} onClose={() => setLeaderboardOpen(false)} />
            <SettingsModal />
          </div>
        </RoomProvider>
      </SoundProvider>
    </SettingsProvider>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ScrollToTopOnRoute />
      <AppContent />
    </BrowserRouter>
  );
}

export default App;
