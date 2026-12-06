import { CircleDot, Settings2, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { PallankuzhiSettings, SeedsPerPit } from '../types';

interface HostPallankuzhiPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: PallankuzhiSettings) => void;
}

export function HostPallankuzhiPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostPallankuzhiPanelProps) {
  const { sound } = useSound();
  const [seedsPerPit, setSeedsPerPit] = useState<SeedsPerPit>(5);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6D5D4B]">
            <Settings2 className="h-3.5 w-3.5" />
            Pallankuzhi Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            പല്ലങ്കുഴി — Manjadi Seeds
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playerCount} Seated
        </span>
      </div>

      {playerCount > 2 ? (
        <div className="mt-3 rounded-xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-3.5 py-2 text-xs font-semibold text-[#1D4E89]">
          Spectator Mode Active: 2 players duel at the teak board while {playerCount - 2} watch live and rotate next match!
        </div>
      ) : null}

      <div className="mt-4">
        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <CircleDot className="h-3.5 w-3.5 text-[#D95D39]" />
          Manjadi Seeds Per Pit
        </label>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {([
            { count: 5 as const, label: '5 Seeds / Pit', hint: '70 total seeds • Crisp duel' },
            { count: 6 as const, label: '6 Seeds / Pit', hint: '84 total seeds • Long chain' },
          ]).map((opt) => (
            <button
              key={opt.count}
              type="button"
              disabled={!isHost}
              onClick={() => {
                sound.playPop();
                setSeedsPerPit(opt.count);
              }}
              className={`min-h-[56px] rounded-xl border-2 px-3 py-2 text-left transition ${
                seedsPerPit === opt.count
                  ? 'border-[#1E2433] bg-[#EFEBE5] text-[#1E2433]'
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
            <span>Need at least 2 players — invite a friend or add a Practice Bot above!</span>
          </div>
        ) : isHost ? (
          <button
            type="button"
            onClick={() => {
              sound.playPaperRustle();
              onStartMatch({ seedsPerPit });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#6D5D4B] py-3.5 font-display text-base font-bold text-white hover:bg-[#57493a]"
          >
            🪵 Open Teak Board &amp; Fill Manjadi!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to set up the Pallankuzhi board...
          </div>
        )}
      </div>
    </div>
  );
}
