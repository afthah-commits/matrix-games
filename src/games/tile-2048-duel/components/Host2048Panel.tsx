import { Grid2X2, Settings2, Timer, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { Duel2048Duration, Tile2048Settings } from '../types';

interface Host2048PanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: Tile2048Settings) => void;
}

export function Host2048Panel({
  playerCount,
  isHost,
  onStartMatch,
}: Host2048PanelProps) {
  const { sound } = useSound();
  const [durationSeconds, setDurationSeconds] = useState<Duel2048Duration>(90);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9B6B0D]">
            <Settings2 className="h-3.5 w-3.5" />
            2048 Tile Duel Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            2048 ബാറ്റിൽ — Seeded Speed Race
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {Math.min(playerCount, 4)}/4 Racers
        </span>
      </div>

      <div className="mt-4">
        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <Timer className="h-3.5 w-3.5 text-[#D95D39]" />
          Match Duration
        </label>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {([
            { val: 60 as const, label: '60s Blitz' },
            { val: 90 as const, label: '90s Classic' },
            { val: 120 as const, label: '120s Marathon' },
          ]).map((opt) => (
            <button
              key={opt.val}
              type="button"
              disabled={!isHost}
              onClick={() => {
                sound.playPop();
                setDurationSeconds(opt.val);
              }}
              className={`min-h-[48px] rounded-xl border-2 px-2 font-display text-xs font-bold transition sm:text-sm ${
                durationSeconds === opt.val
                  ? 'border-[#1E2433] bg-[#E5A93B] text-[#1E2433]'
                  : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
              } disabled:opacity-70`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#1E2433]/10 bg-[#FAF7F0] px-3.5 py-2 text-xs text-[#1E2433]/75">
        <Grid2X2 className="h-4 w-4 shrink-0 text-[#1D4E89]" />
        <span>Every player gets the exact same starting board and tile spawns!</span>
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
              onStartMatch({ durationSeconds });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#E5A93B] py-3.5 font-display text-base font-bold text-[#1E2433] hover:bg-[#d79c2d]"
          >
            🔢 Start Seeded 2048 Duel!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to launch 2048 Tile Duel...
          </div>
        )}
      </div>
    </div>
  );
}
