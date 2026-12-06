import type { AvatarId } from '../types/room';

export interface AvatarOption {
  id: AvatarId;
  label: string;
  malayalamHint: string;
  emoji: string;
  bgClass: string;
  ringClass: string;
  textClass: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  {
    id: 'chaya',
    label: 'Chaya Glass',
    malayalamHint: 'ചായ ഗ്ലാസ്',
    emoji: '☕',
    bgClass: 'bg-[#FDF0D5]',
    ringClass: 'ring-[#C97B2A]',
    textClass: 'text-[#8C4A0E]',
  },
  {
    id: 'boat',
    label: 'Paper Boat',
    malayalamHint: 'കടലാസ് തോണി',
    emoji: '⛵',
    bgClass: 'bg-[#E7F0FA]',
    ringClass: 'ring-[#1D4E89]',
    textClass: 'text-[#1D4E89]',
  },
  {
    id: 'crown',
    label: 'King Crown',
    malayalamHint: 'രാജകിരീടം',
    emoji: '👑',
    bgClass: 'bg-[#FDF5E2]',
    ringClass: 'ring-[#E5A93B]',
    textClass: 'text-[#9B6B0D]',
  },
  {
    id: 'detective',
    label: 'Magnifier',
    malayalamHint: 'കള്ളനെ പിടിക്കാൻ',
    emoji: '🔍',
    bgClass: 'bg-[#FCECE7]',
    ringClass: 'ring-[#D95D39]',
    textClass: 'text-[#A63A1B]',
  },
  {
    id: 'pencil',
    label: 'HB Pencil',
    malayalamHint: 'പെൻസിൽ',
    emoji: '✏️',
    bgClass: 'bg-[#F3EEF8]',
    ringClass: 'ring-[#7B4B94]',
    textClass: 'text-[#5C3470]',
  },
  {
    id: 'coconut',
    label: 'Coconut Tree',
    malayalamHint: 'തെങ്ങ്',
    emoji: '🌴',
    bgClass: 'bg-[#E8F3EB]',
    ringClass: 'ring-[#2E6F40]',
    textClass: 'text-[#21532F]',
  },
  {
    id: 'elephant',
    label: 'Komban',
    malayalamHint: 'കൊമ്പൻ',
    emoji: '🐘',
    bgClass: 'bg-[#EFEBE5]',
    ringClass: 'ring-[#6D5D4B]',
    textClass: 'text-[#4E4132]',
  },
  {
    id: 'schoolbag',
    label: 'School Bag',
    malayalamHint: 'സ്കൂൾ ബാഗ്',
    emoji: '🎒',
    bgClass: 'bg-[#FDE8EC]',
    ringClass: 'ring-[#C94A6A]',
    textClass: 'text-[#9A2D49]',
  },
];

export function getAvatarMeta(id: AvatarId): AvatarOption {
  return AVATAR_OPTIONS.find((item) => item.id === id) ?? AVATAR_OPTIONS[0];
}
