import { Crown, Settings2, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { AshtapadamSettings, TokensPerPlayer } from '../types';

interface HostAshtapadamPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: AshtapadamSettings) => void;
}

export function HostAshtapadamPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostAshtapadamPanelProps) {
  const { sound } = useSound();
  const [tokensPerPlayer, setTokensPerPlayer] = useState<TokensPerPlayer>(2);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9B6B0D]">
            <Settings2 className="h-3.5 w-3.5" />
            Ashtapadam Setup (Ludo Express)
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            അഷ്ടപദം — Cowrie Shell Race
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {Math.min(playerCount, 4)}/4 Players
        </span>
      </div>

      <div className="mt-4">
        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <Crown className="h-3.5 w-3.5 text-[#E5A93B]" />
          Tokens Per Player
        </label>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {([
            { val: 2 as const, label: '2 Tokens', hint: 'Fast Match (5 min)' },
            { val: 4 as const, label: '4 Tokens', hint: 'Classic Ashtapadam' },
          ]).map((opt) => (
            <button
              key={opt.val}
              type="button"
              disabled={!isHost}
              onClick={() => {
                sound.playPop();
                setTokensPerPlayer(opt.val);
              }}
              className={`min-h-[54px] rounded-xl border-2 px-3 py-2 text-left transition ${
                tokensPerPlayer === opt.val
                  ? 'border-[#1E2433] bg-[#FDF5E2] text-[#1E2433]'
                  : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]/75'
              } disabled:opacity-70`}
            >
              <p className="font-display text-sm font-bold">{opt.label}</p>
              <p className="text-[11px] opacity-75">{opt.hint}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5">
        {!canStart ? (
          <div className="flex items-center gap-2 rounded-2xl border border-[#D95D39]/35 bg-[#FCECE7] px-4 py-3 text-xs font-semibold text-[#A63A1B]">
            <Users className="h-4 w-4 shrink-0" />
            <span>Need at least 2 players — invite friends or add a Practice Bot above!</span>
          </div>
        ) : isHost ? (
          <button
            type="button"
            onClick={() => {
              sound.playCowrieToss();
              onStartMatch({ tokensPerPlayer });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            🐚 Draw 5×5 Board &amp; Toss Cowries!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to open the Ashtapadam board...
          </div>
        )}
      </div>
    </div>
  );
}
