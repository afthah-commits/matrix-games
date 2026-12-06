import { Sparkles } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import type { RoomState } from '../../types/room';
import { deriveGameBanner, type BannerTone } from '../../utils/gameStatusHelper';

interface GameStatusBannerProps {
  room: RoomState;
  myId: string;
  showGameStartedFlash?: boolean;
}

const TONE_CLASSES: Record<BannerTone, string> = {
  police: 'border-[#1D4E89] bg-[#E7F0FA] text-[#102A43]',
  thief: 'border-[#D95D39] bg-[#FCECE7] text-[#7A271A]',
  royal: 'border-[#E5A93B] bg-[#FDF5E2] text-[#6B4605]',
  myTurn: 'border-[#2E6F40] bg-[#E8F3EB] text-[#144524] ring-2 ring-[#2E6F40]/25',
  botThinking: 'border-[#1D4E89]/60 bg-[#EEF4FB] text-[#1E3A5F]',
  result: 'border-[#E5A93B] bg-[#FFFBEB] text-[#78350F]',
  neutral: 'border-[#1E2433]/25 bg-[#FFFDF8] text-[#1E2433]',
};

export function GameStatusBanner({
  room,
  myId,
  showGameStartedFlash = false,
}: GameStatusBannerProps) {
  const { settings } = useSettings();
  const isMl = settings.language === 'ml';
  const info = deriveGameBanner(room, myId, room.players || {});

  return (
    <div data-game-status-banner="true" className="mb-2 space-y-1.5">
      {showGameStartedFlash ? (
        <div className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#1E2433] bg-[#2E6F40] px-3 py-1.5 text-center font-display text-xs font-extrabold text-white shadow-[0_3px_0_#1E2433]">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>കളി തുടങ്ങി! • Game Started!</span>
        </div>
      ) : null}

      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 shadow-xs transition-colors ${TONE_CLASSES[info.tone]}`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-black/10 bg-white/80 text-lg">
            {info.roleEmoji}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-extrabold sm:text-sm">
              {isMl ? info.roleMl : info.roleEn}
            </p>
            <p className="truncate text-[11px] font-semibold opacity-80">
              {isMl ? info.actionMl : info.actionEn}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {info.isMyTurn ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#2E6F40] bg-[#2E6F40] px-2.5 py-0.5 text-[10px] font-extrabold text-white animate-pulse">
              {isMl ? 'നിങ്ങളുടെ ഊഴം' : 'Your Turn'}
            </span>
          ) : info.thinkingBotName ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#1D4E89]/35 bg-white/85 px-2.5 py-0.5 text-[10px] font-extrabold text-[#1D4E89]">
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#1D4E89]" />
              {isMl ? 'ആലോചിക്കുന്നു...' : 'Thinking...'}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
