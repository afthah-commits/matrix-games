import type { WordSearchTheme } from './types';

export interface WordThemePack {
  id: WordSearchTheme;
  label: string;
  malayalam: string;
  words: string[];
}

export const WORD_THEMES: Record<WordSearchTheme, WordThemePack> = {
  kerala: {
    id: 'kerala',
    label: 'Kerala & India',
    malayalam: 'കേരളവും ഇന്ത്യയും',
    words: [
      'KOCHI',
      'MUNNAR',
      'ONAM',
      'CHAYA',
      'KATHAKALI',
      'SADYA',
      'PALAKKAD',
      'THRISSUR',
      'VALLAM',
      'WAYANAD',
      'KOVALAM',
      'LOTUS',
      'MUMBAI',
      'DELHI',
    ],
  },
  food: {
    id: 'food',
    label: 'Food & Fruits',
    malayalam: 'ഭക്ഷണവും പഴങ്ങളും',
    words: [
      'APPAM',
      'PUTTU',
      'DOSA',
      'BIRYANI',
      'MANGO',
      'BANANA',
      'JACKFRUIT',
      'IDIYAPPAM',
      'PAROTTA',
      'PAYASAM',
      'PAPAYA',
      'GUAVA',
      'SAMBAR',
      'CASHEW',
    ],
  },
  animals: {
    id: 'animals',
    label: 'Animals & Nature',
    malayalam: 'പ്രകൃതിയും മൃഗങ്ങളും',
    words: [
      'TIGER',
      'ELEPHANT',
      'PEACOCK',
      'MONKEY',
      'DOLPHIN',
      'MONSOON',
      'RIVER',
      'COCONUT',
      'HORNBILL',
      'BAMBOO',
      'TURTLE',
      'PARROT',
      'LEOPARD',
      'RAINBOW',
    ],
  },
  tech: {
    id: 'tech',
    label: 'Tech & Sports',
    malayalam: 'ടെക്കും കായികവും',
    words: [
      'CRICKET',
      'FOOTBALL',
      'CARROM',
      'CHESS',
      'LAPTOP',
      'CODING',
      'BROWSER',
      'SERVER',
      'ROCKET',
      'BADMINTON',
      'PIXEL',
      'ROUTER',
      'KEYBOARD',
      'SPRINT',
    ],
  },
};
