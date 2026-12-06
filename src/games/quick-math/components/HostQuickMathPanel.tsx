import { useState } from 'react';
import { Calculator, Clock, Play } from 'lucide-react';
import type { MathDifficulty, QuickMathSettings } from '../types';

interface HostQuickMathPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: QuickMathSettings) => void;
}

export function HostQuickMathPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostQuickMathPanelProps) {
  const [difficulty, setDifficulty] = useState<MathDifficulty>('arithmetic');
  const [durationSec, setDurationSec] = useState<45 | 60>(45);

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4FB] px-2.5 py-0.5 text-[11px] font-bold text-[#1E3A5F]">
          <Calculator className="h-3 w-3" />
          ക്വിക്ക് മാത്ത് ഡ്യുവൽ · 2–8 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Quick Math Duel
        </h3>
        <p className="text-xs text-[#64748B]">
          Solve rapid-fire equations on ruled math paper! Build up to a 3× combo multiplier — wrong taps cause a 1.5s ink-blot freeze.
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Difficulty Track
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {([
            {
              id: 'arithmetic' as const,
              label: 'Speed Arithmetic',
              sub: 'Fast + − × sums',
            },
            {
              id: 'brain' as const,
              label: 'Brain Teaser',
              sub: '× ÷ % & missing □ equations',
            },
          ]).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => setDifficulty(opt.id)}
              className={`min-h-[50px] rounded-xl border px-3 py-2 text-left transition ${
                difficulty === opt.id
                  ? 'border-[#1E3A5F] bg-[#EEF4FB] text-[#1E3A5F] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <div className="text-sm font-bold">{opt.label}</div>
              <div className="text-[11px] opacity-80">{opt.sub}</div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Sprint Duration
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([
            { val: 45 as const, label: '45 Seconds', sub: 'Lightning Sprint' },
            { val: 60 as const, label: '60 Seconds', sub: 'Full Minute' },
          ]).map((opt) => (
            <button
              key={opt.val}
              type="button"
              disabled={!isHost}
              onClick={() => setDurationSec(opt.val)}
              className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-3 py-2 text-left transition ${
                durationSec === opt.val
                  ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40] shadow-sm'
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
          onClick={() => onStartMatch({ difficulty, durationSec })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Start Math Duel (${Math.min(playerCount, 8)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to kick off Quick Math Duel...
        </div>
      )}
    </div>
  );
}
