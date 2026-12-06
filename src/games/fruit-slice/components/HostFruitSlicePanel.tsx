import { useState } from 'react';
import { Clock, Play, Sparkles } from 'lucide-react';
import type { FruitSliceSettings } from '../types';

interface HostFruitSlicePanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: FruitSliceSettings) => void;
}

export function HostFruitSlicePanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostFruitSlicePanelProps) {
  const [durationSec, setDurationSec] = useState<45 | 60>(45);

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5E2] px-2.5 py-0.5 text-[11px] font-bold text-[#9B6B0D]">
          <Sparkles className="h-3 w-3" />
          പഴം മുറിക്കൽ · Arcade · 2–4 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Fruit Slice Battle
        </h3>
        <p className="text-xs text-[#64748B]">
          Swipe fast across flying mangoes, jackfruits, coconuts, and bananas for multi-slice combos while dodging bombs!
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Slice Timer
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([
            { val: 45 as const, label: '45s Sprint', sub: 'Fast action' },
            { val: 60 as const, label: '60s Feast', sub: 'High combos' },
          ]).map((opt) => (
            <button
              key={opt.val}
              type="button"
              disabled={!isHost}
              onClick={() => setDurationSec(opt.val)}
              className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                durationSec === opt.val
                  ? 'border-[#C84B31] bg-[#FCEAEA]/60 text-[#C84B31] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <Clock className="h-4 w-4 shrink-0" />
              <div>
                <div className="text-sm font-bold">{opt.label}</div>
                <div className="text-[11px] opacity-75">{opt.sub}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ durationSec })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Start Fruit Slice (${Math.min(playerCount, 4)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to toss the fruits...
        </div>
      )}
    </div>
  );
}
