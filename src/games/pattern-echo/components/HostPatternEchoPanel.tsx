import { useState } from 'react';
import { Music, Play, Zap } from 'lucide-react';
import type { EchoPadCount, EchoSpeed, PatternEchoSettings } from '../types';

interface HostPatternEchoPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: PatternEchoSettings) => void;
}

export function HostPatternEchoPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostPatternEchoPanelProps) {
  const [padCount, setPadCount] = useState<EchoPadCount>(4);
  const [speed, setSpeed] = useState<EchoSpeed>('normal');

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
          <Music className="h-3 w-3" />
          കളർ പാറ്റേൺ എക്കോ · 2–6 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Color Pattern Echo
        </h3>
        <p className="text-xs text-[#64748B]">
          Watch &amp; hear the growing musical color pattern, then repeat it before the clock expires. One wrong tap knocks you out!
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Pad Layout
          </p>
          <div className="grid grid-cols-2 gap-2">
            {([
              { val: 4 as const, label: '4 Pads', sub: 'Classic' },
              { val: 6 as const, label: '6 Pads', sub: 'Pro' },
            ]).map((opt) => (
              <button
                key={opt.val}
                type="button"
                disabled={!isHost}
                onClick={() => setPadCount(opt.val)}
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition ${
                  padCount === opt.val
                    ? 'border-[#1E3A5F] bg-[#EEF4FB] text-[#1E3A5F] shadow-sm'
                    : 'border-[#E2DCD0] bg-white text-[#475569]'
                } disabled:opacity-60`}
              >
                <div className="text-sm font-bold">{opt.label}</div>
                <div className="text-[11px] opacity-75">{opt.sub}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Tempo Speed
          </p>
          <div className="grid grid-cols-2 gap-2">
            {([
              { val: 'normal' as const, label: 'Normal', sub: 'Steady beat' },
              { val: 'turbo' as const, label: 'Turbo', sub: 'Fast notes' },
            ]).map((opt) => (
              <button
                key={opt.val}
                type="button"
                disabled={!isHost}
                onClick={() => setSpeed(opt.val)}
                className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                  speed === opt.val
                    ? 'border-[#C84B31] bg-[#FCEAEA]/60 text-[#C84B31] shadow-sm'
                    : 'border-[#E2DCD0] bg-white text-[#475569]'
                } disabled:opacity-60`}
              >
                <Zap className="h-3.5 w-3.5 shrink-0" />
                <div>
                  <div className="text-sm font-bold">{opt.label}</div>
                  <div className="text-[11px] opacity-75">{opt.sub}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ padCount, speed })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Start Echo Challenge (${Math.min(playerCount, 6)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to launch Pattern Echo...
        </div>
      )}
    </div>
  );
}
