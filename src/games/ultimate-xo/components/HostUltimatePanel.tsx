import { Grid3X3, Settings2, Timer, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { UltimateSettings, UltimateTimer } from '../types';

interface HostUltimatePanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: UltimateSettings) => void;
}

export function HostUltimatePanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostUltimatePanelProps) {
  const { sound } = useSound();
  const [turnSeconds, setTurnSeconds] = useState<UltimateTimer>(20);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1D4E89]">
            <Settings2 className="h-3.5 w-3.5" />
            Ultimate Tic-Tac-Toe Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            അൾട്ടിമേറ്റ് X-O — 9-Board Meta Duel
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playerCount} Seated
        </span>
      </div>

      {playerCount > 2 ? (
        <div className="mt-3 rounded-xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-3.5 py-2 text-xs font-semibold text-[#1D4E89]">
          Spectator Mode Active: 2 strategists clash while {playerCount - 2} watch live and rotate next match!
        </div>
      ) : null}

      <div className="mt-4">
        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <Timer className="h-3.5 w-3.5 text-[#D95D39]" />
          Turn Timer
        </label>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {([
            { val: 0 as const, label: 'Off' },
            { val: 20 as const, label: '20s' },
            { val: 35 as const, label: '35s' },
          ]).map((opt) => (
            <button
              key={opt.val}
              type="button"
              disabled={!isHost}
              onClick={() => {
                sound.playPop();
                setTurnSeconds(opt.val);
              }}
              className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                turnSeconds === opt.val
                  ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                  : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
              } disabled:opacity-70`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#1E2433]/10 bg-[#FAF7F0] px-3.5 py-2 text-xs text-[#1E2433]/75">
        <Grid3X3 className="h-4 w-4 shrink-0 text-[#E5A93B]" />
        <span>Your cell position sends your opponent to the matching mini-board!</span>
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
              onStartMatch({ turnSeconds });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] py-3.5 font-display text-base font-bold text-white hover:bg-[#163d6d]"
          >
            ❌⭕ Draw Meta-Grid &amp; Start!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to draw the Ultimate X-O grid...
          </div>
        )}
      </div>
    </div>
  );
}
