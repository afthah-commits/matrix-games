import { Settings2, Timer, Trophy, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { PinHoldDuration, ThumbWarFormat, ThumbWarSettings } from '../types';

interface HostThumbWarPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: ThumbWarSettings) => void;
}

export function HostThumbWarPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostThumbWarPanelProps) {
  const { sound } = useSound();
  const [bestOf, setBestOf] = useState<ThumbWarFormat>(3);
  const [pinHoldMs, setPinHoldMs] = useState<PinHoldDuration>(2500);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
            <Settings2 className="h-3.5 w-3.5" />
            Thumb War Setup (Panchagusthi)
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            പഞ്ചഗുസ്തി — Bench Thumb Duel
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playerCount} Seated
        </span>
      </div>

      {playerCount > 2 ? (
        <div className="mt-3 rounded-xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-3.5 py-2 text-xs font-semibold text-[#1D4E89]">
          Spectator Mode Active: 2 duelists clash while {playerCount - 2} watch live and rotate next match!
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Trophy className="h-3.5 w-3.5 text-[#E5A93B]" />
            Format
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([
              { val: 1 as const, label: 'Best of 1' },
              { val: 3 as const, label: 'Best of 3' },
            ]).map((item) => (
              <button
                key={item.val}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setBestOf(item.val);
                }}
                className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  bestOf === item.val
                    ? 'border-[#1E2433] bg-[#2E6F40] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Timer className="h-3.5 w-3.5 text-[#D95D39]" />
            Pin Hold Duration
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([
              { val: 2500 as const, label: '2.5s Pin' },
              { val: 3500 as const, label: '3.5s Pin' },
            ]).map((item) => (
              <button
                key={item.val}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setPinHoldMs(item.val);
                }}
                className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  pinHoldMs === item.val
                    ? 'border-[#1E2433] bg-[#D95D39] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {item.label}
              </button>
            ))}
          </div>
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
              onStartMatch({ bestOf, pinHoldMs });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            👍 Lock Thumbs &amp; Start!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to start Panchagusthi...
          </div>
        )}
      </div>
    </div>
  );
}
