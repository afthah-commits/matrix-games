import { CircleDot, Settings2, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { AnjamSettings, AnjamTargetStages } from '../types';

interface HostAnjamPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: AnjamSettings) => void;
}

export function HostAnjamPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostAnjamPanelProps) {
  const { sound } = useSound();
  const [maxStages, setMaxStages] = useState<AnjamTargetStages>(5);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D95D39]">
            <Settings2 className="h-3.5 w-3.5" />
            Anjamkallu Setup (Five Stones)
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            അഞ്ചാംകല്ല് — Courtyard Pebble Reflex
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {Math.min(playerCount, 4)}/4 Players
        </span>
      </div>

      <div className="mt-4">
        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <CircleDot className="h-3.5 w-3.5 text-[#D95D39]" />
          Target Stage
        </label>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {([
            { val: 3 as const, label: 'Stages 1–3', hint: 'Quick Courtyard Match' },
            { val: 5 as const, label: 'Full 5 Stages', hint: 'Classic Anjamkallu' },
          ]).map((opt) => (
            <button
              key={opt.val}
              type="button"
              disabled={!isHost}
              onClick={() => {
                sound.playPop();
                setMaxStages(opt.val);
              }}
              className={`min-h-[54px] rounded-xl border-2 px-3 py-2 text-left transition ${
                maxStages === opt.val
                  ? 'border-[#1E2433] bg-[#FCECE7] text-[#D95D39]'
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
              sound.playPaperRustle();
              onStartMatch({ maxStages });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] py-3.5 font-display text-base font-bold text-white hover:bg-[#c34e2c]"
          >
            🪨 Gather 5 Pebbles &amp; Start!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to start Anjamkallu...
          </div>
        )}
      </div>
    </div>
  );
}
