import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { soundEngine } from '../utils/soundEngine';

export type AppLanguage = 'ml' | 'en';
export type DefaultTurnTimerPref = 'off' | 15 | 30 | 45;
export type BotDifficulty = 'easy' | 'normal' | 'pro';

export interface MatrixSettings {
  language: AppLanguage;
  soundEnabled: boolean;
  sfxVolume: number; // 0..100
  vibrationEnabled: boolean;
  defaultTurnTimer: DefaultTurnTimerPref;
  botDifficulty: BotDifficulty;
  darkMode: boolean;
}

const SETTINGS_STORAGE_KEY = 'matrixgames_settings_v1';

const DEFAULT_SETTINGS: MatrixSettings = {
  language: 'ml', // Malayalam default
  soundEnabled: true,
  sfxVolume: 85,
  vibrationEnabled: true,
  defaultTurnTimer: 30,
  botDifficulty: 'normal',
  darkMode: false,
};

function loadInitialSettings(): MatrixSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MatrixSettings>;
      return {
        language: parsed.language === 'en' ? 'en' : 'ml',
        soundEnabled: parsed.soundEnabled ?? true,
        sfxVolume:
          typeof parsed.sfxVolume === 'number'
            ? Math.max(0, Math.min(100, parsed.sfxVolume))
            : 85,
        vibrationEnabled: parsed.vibrationEnabled ?? true,
        defaultTurnTimer:
          parsed.defaultTurnTimer === 'off' ||
          parsed.defaultTurnTimer === 15 ||
          parsed.defaultTurnTimer === 30 ||
          parsed.defaultTurnTimer === 45
            ? parsed.defaultTurnTimer
            : 30,
        botDifficulty:
          parsed.botDifficulty === 'easy' ||
          parsed.botDifficulty === 'normal' ||
          parsed.botDifficulty === 'pro'
            ? parsed.botDifficulty
            : 'normal',
        darkMode: Boolean(parsed.darkMode),
      };
    }
  } catch {
    // Ignore storage issues
  }
  return DEFAULT_SETTINGS;
}

interface SettingsContextValue {
  settings: MatrixSettings;
  settingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
  updateSettings: (patch: Partial<MatrixSettings>) => void;
  setLanguage: (lang: AppLanguage) => void;
  toggleDarkMode: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<MatrixSettings>(loadInitialSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    soundEngine.setMuted(!settings.soundEnabled);
    soundEngine.setVolume(settings.sfxVolume / 100);
    soundEngine.setVibrationEnabled(settings.vibrationEnabled);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('matrix-dark', settings.darkMode);
    }
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage issues
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<MatrixSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const setLanguage = useCallback((language: AppLanguage) => {
    setSettings((prev) => ({ ...prev, language }));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setSettings((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  }, []);

  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        settingsOpen,
        openSettings,
        closeSettings,
        updateSettings,
        setLanguage,
        toggleDarkMode,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used inside SettingsProvider');
  }
  return ctx;
}
