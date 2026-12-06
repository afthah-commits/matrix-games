import { Flag, Settings2, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { ThayamSettings, ThayamTrackLength } from '../types';

interface HostThayamPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: ThayamSettings) => void;
}

export function HostThayamPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostThayamPanelProps) {
  const { sound } = useSound();
  const [trackLength, setTrackLength] = useState<ThayamTrackLength>(24);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
            <Settings2 className="h-3.5 w-3.5" />
            Thayam Sprint Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            തായം റേസ് — Festival Stick Race
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {Math.min(playerCount, 4)}/4 Players
        </span>
      </div>

      <div className="mt-4">
        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <Flag className="h-3.5 w-3.5 text-[#D95D39]" />
          Track Length
        </label>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {([
            { val: 24 as const, label: '24 Steps', hint: 'Quick Sprint' },
            { val: 36 as const, label: '36 Steps', hint: 'Classic Festival' },
          ]).map((opt) => (
            <button
              key={opt.val}
              type="button"
              disabled={!isHost}
              onClick={() => {
                sound.playPop();
                setTrackLength(opt.val);
              }}
              className={`min-h-[54px] rounded-xl border-2 px-3 py-2 text-left transition ${
                trackLength === opt.val
                  ? 'border-[#1E2433] bg-[#E8F3EB] text-[#2E6F40]'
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
              sound.playCowrieToss();
              onStartMatch({ trackLength });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            🎲 Roll Thayam &amp; Sprint!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to open Thayam Sprint...
          </div>
        )}
      </div>
    </div>
  );
}
