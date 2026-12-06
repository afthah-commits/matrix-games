import { useState } from 'react';
import { Crown, Play } from 'lucide-react';
import type { CheckersSettings } from '../types';

interface HostCheckersPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: CheckersSettings) => void;
}

export function HostCheckersPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostCheckersPanelProps) {
  const [mandatoryCapture, setMandatoryCapture] = useState(true);

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#FCEAEA] px-2.5 py-0.5 text-[11px] font-bold text-[#C84B31]">
          <Crown className="h-3 w-3" />
          ചെക്കേഴ്സ് · 2 Players (+ Spectators)
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Checkers — King Jump
        </h3>
        <p className="text-xs text-[#64748B]">
          Chain diagonal jumps across the walnut board, crown Kings on the back row, and clear all opponent discs!
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Mandatory Capture
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {([
            {
              val: true,
              label: 'On — Classic',
              sub: 'Must jump when a capture exists',
            },
            {
              val: false,
              label: 'Off — Casual',
              sub: 'Optional captures anytime',
            },
          ]).map((opt) => (
            <button
              key={String(opt.val)}
              type="button"
              disabled={!isHost}
              onClick={() => setMandatoryCapture(opt.val)}
              className={`min-h-[50px] rounded-xl border px-3 py-2 text-left transition ${
                mandatoryCapture === opt.val
                  ? 'border-[#C84B31] bg-[#FCEAEA]/60 text-[#C84B31] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <div className="text-sm font-bold">{opt.label}</div>
              <div className="text-[11px] opacity-80">{opt.sub}</div>
            </button>
          ))}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ mandatoryCapture })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : 'Start Checkers Match'}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to set up Checkers...
        </div>
      )}
    </div>
  );
}
