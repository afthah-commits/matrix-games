import { Layers, Settings2, Sparkles, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { OruCardSettings, OruStartingCards } from '../types';

interface HostOruPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: OruCardSettings) => void;
}

export function HostOruPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostOruPanelProps) {
  const { sound } = useSound();
  const [startingCards, setStartingCards] = useState<OruStartingCards>(7);
  const [stackDrawTwo, setStackDrawTwo] = useState(true);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D95D39]">
            <Settings2 className="h-3.5 w-3.5" />
            Oru Card! Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            ഒരു കാർഡ്! — Color &amp; Action Clash
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {Math.min(playerCount, 6)}/6 Players
        </span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Layers className="h-3.5 w-3.5 text-[#1D4E89]" />
            Starting Hand
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([
              { val: 5 as const, label: '5 Cards (Quick)' },
              { val: 7 as const, label: '7 Cards (Classic)' },
            ]).map((opt) => (
              <button
                key={opt.val}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setStartingCards(opt.val);
                }}
                className={`min-h-[48px] rounded-xl border-2 px-2 font-display text-xs font-bold transition sm:text-sm ${
                  startingCards === opt.val
                    ? 'border-[#1E2433] bg-[#D95D39] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Sparkles className="h-3.5 w-3.5 text-[#E5A93B]" />
            Stack +2 Cards
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([true, false] as const).map((val) => (
              <button
                key={String(val)}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setStackDrawTwo(val);
                }}
                className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  stackDrawTwo === val
                    ? 'border-[#1E2433] bg-[#2E6F40] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {val ? 'On' : 'Off'}
              </button>
            ))}
          </div>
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
              sound.playPaperRustle();
              onStartMatch({ startingCards, stackDrawTwo });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] py-3.5 font-display text-base font-bold text-white hover:bg-[#c34e2c]"
          >
            🃏 Deal Hands &amp; Play Oru Card!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to deal the cards...
          </div>
        )}
      </div>
    </div>
  );
}
