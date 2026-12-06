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
    id: 'mundu',
    label: 'Mundu Chettan',
    malayalamHint: 'മുണ്ട് ചേട്ടൻ',
    emoji: '🧔🏽',
    bgClass: 'bg-[#FFF4CE]',
    ringClass: 'ring-[#9B6B0D]',
    textClass: 'text-[#7C4A2D]',
  },
  {
    id: 'kallan',
    label: 'Kallan',
    malayalamHint: 'കള്ളൻ',
    emoji: '🥷',
    bgClass: 'bg-[#FCECE7]',
    ringClass: 'ring-[#D95D39]',
    textClass: 'text-[#A63A1B]',
  },
  {
    id: 'police',
    label: 'Kerala Police',
    malayalamHint: 'പോലീസ്',
    emoji: '👮',
    bgClass: 'bg-[#E7F0FA]',
    ringClass: 'ring-[#1D4E89]',
    textClass: 'text-[#1D4E89]',
  },
  {
    id: 'crown',
    label: 'Rajavu',
    malayalamHint: 'രാജാവ്',
    emoji: '👑',
    bgClass: 'bg-[#FDF5E2]',
    ringClass: 'ring-[#E5A93B]',
    textClass: 'text-[#9B6B0D]',
  },
  {
    id: 'detective',
    label: 'Manthri',
    malayalamHint: 'മന്ത്രി',
    emoji: '📜',
    bgClass: 'bg-[#F3EEF8]',
    ringClass: 'ring-[#7B4B94]',
    textClass: 'text-[#5C3470]',
  },
  {
    id: 'elephant',
    label: 'Komban',
    malayalamHint: 'ആന',
    emoji: '🐘',
    bgClass: 'bg-[#EFEBE5]',
    ringClass: 'ring-[#6D5D4B]',
    textClass: 'text-[#4E4132]',
  },
  {
    id: 'thatha',
    label: 'Thatha',
    malayalamHint: 'തത്ത',
    emoji: '🦜',
    bgClass: 'bg-[#DCFCE7]',
    ringClass: 'ring-[#15803D]',
    textClass: 'text-[#166534]',
  },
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
    id: 'coconut',
    label: 'Coconut Palm',
    malayalamHint: 'തെങ്ങ്',
    emoji: '🌴',
    bgClass: 'bg-[#E8F3EB]',
    ringClass: 'ring-[#2E6F40]',
    textClass: 'text-[#21532F]',
  },
  {
    id: 'pencil',
    label: 'HB Pencil',
    malayalamHint: 'പെൻസിൽ',
    emoji: '✏️',
    bgClass: 'bg-[#FEF3C7]',
    ringClass: 'ring-[#D97706]',
    textClass: 'text-[#92400E]',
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
