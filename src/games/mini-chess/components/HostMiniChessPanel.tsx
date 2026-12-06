import { useState } from 'react';
import { Clock, Play, Shield } from 'lucide-react';
import type { ChessClockMode, ChessSettings, ChessVariant } from '../types';

interface HostMiniChessPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: ChessSettings) => void;
}

export function HostMiniChessPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostMiniChessPanelProps) {
  const [variant, setVariant] = useState<ChessVariant>('los-alamos-6x6');
  const [clockMode, setClockMode] = useState<ChessClockMode>('3min');

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4FB] px-2.5 py-0.5 text-[11px] font-bold text-[#1E3A5F]">
          <Shield className="h-3 w-3" />
          മിനി ചെസ്സ് ബ്ലിറ്റ്സ് · 2 Players (+ Spectators)
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Mini Chess Blitz
        </h3>
        <p className="text-xs text-[#64748B]">
          Outthink your opponent on parchment &amp; walnut! Supports 6×6 Speed Chess or classic 8×8 with live dual clocks.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Board Variant
          </p>
          <div className="grid grid-cols-1 gap-2">
            {([
              {
                id: 'los-alamos-6x6' as const,
                label: '6×6 Los Alamos Speed',
                sub: 'No bishops — fast tactical clashes',
              },
              {
                id: 'standard-8x8' as const,
                label: 'Standard 8×8 Chess',
                sub: 'Full board + Castling & En Passant',
              },
            ]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!isHost}
                onClick={() => setVariant(opt.id)}
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition ${
                  variant === opt.id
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
            Chess Clock
          </p>
          <div className="grid grid-cols-1 gap-2">
            {([
              { id: '3min' as const, label: '3 Min Blitz', sub: '3:00 per player' },
              { id: '5min' as const, label: '5 Min Rapid', sub: '5:00 per player' },
            ]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={!isHost}
                onClick={() => setClockMode(opt.id)}
                className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                  clockMode === opt.id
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
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ variant, clockMode })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : 'Start Chess Match'}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to set the board...
        </div>
      )}
    </div>
  );
}
