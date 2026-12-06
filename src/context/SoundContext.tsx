import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { soundEngine } from '../utils/soundEngine';
import { useSettings } from './SettingsContext';

interface SoundContextValue {
  muted: boolean;
  toggleMute: () => void;
  sound: typeof soundEngine;
}

const SoundContext = createContext<SoundContextValue | null>(null);

export function SoundProvider({ children }: { children: ReactNode }) {
  const { settings, updateSettings } = useSettings();
  const muted = !settings.soundEnabled;

  const toggleMute = useCallback(() => {
    const nextEnabled = !settings.soundEnabled;
    soundEngine.setMuted(!nextEnabled);
    updateSettings({ soundEnabled: nextEnabled });
    if (nextEnabled) {
      soundEngine.playPop();
    }
  }, [settings.soundEnabled, updateSettings]);

  return (
    <SoundContext.Provider value={{ muted, toggleMute, sound: soundEngine }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSound() {
  const ctx = useContext(SoundContext);
  if (!ctx) {
    throw new Error('useSound must be used inside SoundProvider');
  }
  return ctx;
}
