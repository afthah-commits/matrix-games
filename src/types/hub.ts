import type { ComponentType } from 'react';

export type GameCategory =
  | 'All'
  | 'Nostalgia'
  | 'Paper & Pen'
  | 'Party'
  | 'Strategy'
  | 'Word'
  | '2-Player'
  | 'Quick Reflex'
  | 'Arcade'
  | 'Action';

export type GameStatus = 'live' | 'coming-soon';

export interface GameComponentProps {
  roomCode: string;
}

export interface GameDefinition {
  id: string;
  title: string;
  malayalamTitle: string;
  malayalamDescription: string;
  malayalamHowToPlay: string[];
  manglishTagline: string;
  description: string;
  category: Exclude<GameCategory, 'All'>;
  tags: Exclude<GameCategory, 'All'>[];
  minPlayers: number;
  maxPlayers: number;
  estimatedMinutes: string;
  icon: string;
  accentColor: string;
  badgeBg: string;
  status: GameStatus;
  featured?: boolean;
  howToPlay?: string[];
  setupComponent?: ComponentType;
  component?: ComponentType<GameComponentProps>;
}
