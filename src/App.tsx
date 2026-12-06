import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Navbar } from './components/layout/Navbar';
import { RoomToast } from './components/layout/RoomToast';
import { SettingsModal } from './components/layout/SettingsModal';
import { RoomProvider } from './context/RoomContext';
import { SettingsProvider } from './context/SettingsContext';
import { SoundProvider } from './context/SoundContext';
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
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </div>
              <footer className="border-t border-[#1E2433]/10 bg-[#FAF7F0]/80 py-4 text-center text-xs font-medium text-[#1E2433]/60">
                Matrix Games &bull; Built for Kerala Nostalgia Nights &amp; Bench Battles
              </footer>
              <SettingsModal />
            </div>
          </RoomProvider>
        </SoundProvider>
      </SettingsProvider>
    </BrowserRouter>
  );
}

export default App;
