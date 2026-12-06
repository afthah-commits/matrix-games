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

function ScrollToTopOnRoute() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export function App() {
  const [bugOpen, setBugOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);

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
    <BrowserRouter>
      <ScrollToTopOnRoute />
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
              <footer className="border-t border-[#1E2433]/10 bg-[#FAF7F0]/80 px-4 py-3 text-center text-xs font-medium text-[#1E2433]/65">
                <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3">
                  <span>Matrix Games &bull; Built for Kerala Nostalgia Nights &amp; Bench Battles</span>
                  <button
                    type="button"
                    data-testid="open-bug-report-btn"
                    onClick={() => setBugOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#D95D39]/30 bg-[#FCECE7] px-3 py-1 text-[11px] font-bold text-[#D95D39] transition hover:bg-[#fadcd3]"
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
    </BrowserRouter>
  );
}

export default App;
