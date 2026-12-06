import type { AvatarId } from '../../types/room';
import { getAvatarMeta } from '../../utils/avatars';

interface AvatarBadgeProps {
  avatar: AvatarId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarBadgeProps['size']>, string> = {
  xs: 'h-6 w-6',
  sm: 'h-9 w-9',
  md: 'h-12 w-12',
  lg: 'h-14 w-14',
};

function renderAvatarSvg(id: AvatarId) {
  switch (id) {
    case 'mundu':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="14" r="7" fill="#C68642" stroke="#1E2433" strokeWidth="1.6" />
          <path d="M13 12 Q20 6 27 12" fill="#1E2433" />
          <path d="M16 17 Q20 15.5 24 17" stroke="#1E2433" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <rect x="11" y="22" width="18" height="14" rx="4" fill="#FFFDF8" stroke="#1E2433" strokeWidth="1.6" />
          <line x1="11" y1="32" x2="29" y2="32" stroke="#D97706" strokeWidth="2.5" />
        </svg>
      );
    case 'kallan':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="20" cy="18" r="10" fill="#1E2433" />
          <rect x="12" y="14" width="16" height="6" rx="3" fill="#FDE68A" />
          <circle cx="16.5" cy="17" r="1.5" fill="#1E2433" />
          <circle cx="23.5" cy="17" r="1.5" fill="#1E2433" />
          <path d="M11 29 Q20 26 29 29 L30 37 L10 37 Z" fill="#D95D39" stroke="#1E2433" strokeWidth="1.5" />
        </svg>
      );
    case 'police':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path d="M11 12 L29 12 L26 7 L14 7 Z" fill="#1D4E89" stroke="#1E2433" strokeWidth="1.4" />
          <circle cx="20" cy="10" r="1.5" fill="#FACC15" />
          <circle cx="20" cy="18" r="6.5" fill="#D2996C" stroke="#1E2433" strokeWidth="1.5" />
          <path d="M16.5 20 Q20 18.5 23.5 20" stroke="#1E2433" strokeWidth="1.4" fill="none" />
          <rect x="12" y="25" width="16" height="11" rx="3" fill="#C49A6C" stroke="#1E2433" strokeWidth="1.5" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path
            d="M8 28 L10 13 L16 20 L20 10 L24 20 L30 13 L32 28 Z"
            fill="#FACC15"
            stroke="#1E2433"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <rect x="8" y="28" width="24" height="5" rx="2" fill="#D97706" stroke="#1E2433" strokeWidth="1.6" />
          <circle cx="20" cy="23" r="2" fill="#D95D39" />
        </svg>
      );
    case 'detective':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <rect x="11" y="9" width="18" height="22" rx="3" fill="#FFFDF8" stroke="#1E2433" strokeWidth="1.8" />
          <line x1="15" y1="15" x2="25" y2="15" stroke="#7B4B94" strokeWidth="2" strokeLinecap="round" />
          <line x1="15" y1="20" x2="25" y2="20" stroke="#7B4B94" strokeWidth="2" strokeLinecap="round" />
          <circle cx="26" cy="26" r="5" fill="#E7F0FA" stroke="#1E2433" strokeWidth="1.6" />
          <line x1="29.5" y1="29.5" x2="34" y2="34" stroke="#1E2433" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'elephant':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <circle cx="11" cy="18" r="6" fill="#78716C" stroke="#1E2433" strokeWidth="1.5" />
          <circle cx="29" cy="18" r="6" fill="#78716C" stroke="#1E2433" strokeWidth="1.5" />
          <circle cx="20" cy="19" r="9" fill="#A8A29E" stroke="#1E2433" strokeWidth="1.6" />
          <path d="M18 22 Q18 32 24 31" fill="none" stroke="#A8A29E" strokeWidth="4" strokeLinecap="round" />
          <circle cx="16.5" cy="17" r="1.4" fill="#1E2433" />
          <circle cx="23.5" cy="17" r="1.4" fill="#1E2433" />
          <path d="M13 24 Q14 28 17 27" stroke="#FFFDF8" strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M27 24 Q26 28 23 27" stroke="#FFFDF8" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'thatha':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <ellipse cx="20" cy="22" rx="9" ry="11" fill="#22C55E" stroke="#1E2433" strokeWidth="1.6" />
          <circle cx="22" cy="16" r="1.5" fill="#1E2433" />
          <path d="M26 17 Q32 18 28 23 Z" fill="#D95D39" stroke="#1E2433" strokeWidth="1.3" />
          <path d="M14 23 Q19 18 22 27" fill="#15803D" />
        </svg>
      );
    case 'chaya':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path d="M12 14 L28 14 L25 32 L15 32 Z" fill="#D97706" stroke="#1E2433" strokeWidth="1.7" />
          <path d="M12 14 L28 14 L27 18 L13 18 Z" fill="#FFFDF8" />
          <path d="M16 10 Q15 7 17 5 M22 10 Q21 7 23 5" stroke="#8C4A0E" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'boat':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path d="M7 24 L33 24 L27 32 L13 32 Z" fill="#FFFDF8" stroke="#1E2433" strokeWidth="1.7" />
          <path d="M20 9 L28 24 L12 24 Z" fill="#E7F0FA" stroke="#1D4E89" strokeWidth="1.7" />
        </svg>
      );
    case 'coconut':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path d="M20 34 Q18 23 22 15" stroke="#7C4A2D" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M22 15 Q12 10 9 16 M22 15 Q32 10 34 17 M22 15 Q16 7 22 7 M22 15 Q29 8 28 14" stroke="#2E6F40" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <circle cx="20" cy="17" r="2.2" fill="#5C341E" />
          <circle cx="24" cy="17" r="2.2" fill="#5C341E" />
        </svg>
      );
    case 'pencil':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <g transform="rotate(-35 20 20)">
            <rect x="16" y="7" width="8" height="20" rx="1.5" fill="#FACC15" stroke="#1E2433" strokeWidth="1.6" />
            <rect x="16" y="7" width="8" height="4" fill="#F472B6" stroke="#1E2433" strokeWidth="1.4" />
            <path d="M16 27 L24 27 L20 34 Z" fill="#FDE68A" stroke="#1E2433" strokeWidth="1.5" />
          </g>
        </svg>
      );
    case 'schoolbag':
      return (
        <svg viewBox="0 0 40 40" className="h-full w-full" aria-hidden="true">
          <path d="M16 12 Q20 7 24 12" stroke="#1E2433" strokeWidth="2" fill="none" />
          <rect x="10" y="12" width="20" height="21" rx="5" fill="#C94A6A" stroke="#1E2433" strokeWidth="1.7" />
          <rect x="13" y="20" width="14" height="9" rx="2.5" fill="#FCE7F3" stroke="#1E2433" strokeWidth="1.4" />
        </svg>
      );
    default:
      return null;
  }
}

export function AvatarBadge({ avatar, size = 'md', className = '' }: AvatarBadgeProps) {
  const meta = getAvatarMeta(avatar);
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#1E2433]/20 p-0.5 ${SIZE_CLASSES[size]} ${meta.bgClass} ${className}`}
      title={meta.malayalamHint}
    >
      {renderAvatarSvg(meta.id)}
    </span>
  );
}
