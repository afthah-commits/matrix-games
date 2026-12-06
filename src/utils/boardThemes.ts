import { useState, useCallback } from 'react';

export type BoardThemeId = 'leaf' | 'wood' | 'neon';

export interface BoardThemeConfig {
  id: BoardThemeId;
  emoji: string;
  labelMl: string;
  labelEn: string;
  boardBg: string;
  boardBorder: string;
  tileEven: string;
  tileOdd: string;
  tileText: string;
  accent: string;
  // Canvas / SVG hex colors
  frameOuter: string;
  frameInner: string;
  surfacePrimary: string;
  surfaceSecondary: string;
  lineColor: string;
}

const STORAGE_KEY = 'matrix_board_theme';

export const BOARD_THEMES: Record<BoardThemeId, BoardThemeConfig> = {
  leaf: {
    id: 'leaf',
    emoji: '🌿',
    labelMl: 'നാടൻ പച്ച',
    labelEn: 'Kerala Leaf',
    boardBg: 'bg-emerald-950/80',
    boardBorder: 'border-emerald-500/40',
    tileEven: 'bg-emerald-900/60',
    tileOdd: 'bg-teal-950/60',
    tileText: 'text-emerald-100',
    accent: 'text-emerald-300',
    frameOuter: '#14532d',
    frameInner: '#065f46',
    surfacePrimary: '#ecfdf5',
    surfaceSecondary: '#d1fae5',
    lineColor: '#047857',
  },
  wood: {
    id: 'wood',
    emoji: '🪵',
    labelMl: 'ക്ലാസിക് വുഡ്',
    labelEn: 'Teak Wood',
    boardBg: 'bg-amber-950/85',
    boardBorder: 'border-amber-600/45',
    tileEven: 'bg-amber-900/55',
    tileOdd: 'bg-stone-900/65',
    tileText: 'text-amber-100',
    accent: 'text-amber-300',
    frameOuter: '#451a03',
    frameInner: '#78350f',
    surfacePrimary: '#fef3c7',
    surfaceSecondary: '#fde68a',
    lineColor: '#92400e',
  },
  neon: {
    id: 'neon',
    emoji: '⚡',
    labelMl: 'നൈറ്റ് നിയോൺ',
    labelEn: 'Night Neon',
    boardBg: 'bg-slate-950/95',
    boardBorder: 'border-cyan-400/50',
    tileEven: 'bg-indigo-950/75',
    tileOdd: 'bg-slate-900/85',
    tileText: 'text-cyan-100',
    accent: 'text-cyan-300',
    frameOuter: '#090d16',
    frameInner: '#1e1b4b',
    surfacePrimary: '#0f172a',
    surfaceSecondary: '#1e293b',
    lineColor: '#22d3ee',
  },
};

const THEME_ORDER: BoardThemeId[] = ['leaf', 'wood', 'neon'];

export function getSavedBoardTheme(): BoardThemeId {
  try {
    const val = localStorage.getItem(STORAGE_KEY) as BoardThemeId | null;
    if (val && val in BOARD_THEMES) return val;
  } catch {
    // ignore storage failures
  }
  return 'leaf';
}

export function cycleBoardTheme(current: BoardThemeId): BoardThemeId {
  const idx = THEME_ORDER.indexOf(current);
  const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // ignore
  }
  return next;
}

export function useBoardTheme(): {
  themeId: BoardThemeId;
  theme: BoardThemeConfig;
  cycleTheme: () => void;
} {
  const [themeId, setThemeId] = useState<BoardThemeId>(getSavedBoardTheme);

  const cycleTheme = useCallback(() => {
    setThemeId((prev) => cycleBoardTheme(prev));
  }, []);

  return {
    themeId,
    theme: BOARD_THEMES[themeId],
    cycleTheme,
  };
}
