import { Flame, Settings2, Shield, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { BallsFormat, HandCricketSettings, WicketFormat } from '../types';

interface HostHandCricketPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: HandCricketSettings) => void;
}

export function HostHandCricketPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostHandCricketPanelProps) {
  const { sound } = useSound();
  const [wickets, setWickets] = useState<WicketFormat>(1);
  const [maxBalls, setMaxBalls] = useState<BallsFormat>(6);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
            <Settings2 className="h-3.5 w-3.5" />
            Hand Cricket Setup (1v1 Duel)
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            ഓഡ്-ഈവൻ ഹാൻഡ് ക്രിക്കറ്റ്
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playerCount} Seated
        </span>
      </div>

      {playerCount > 2 ? (
        <div className="mt-3 rounded-xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-3.5 py-2 text-xs font-semibold text-[#1D4E89]">
          Spectator Mode Active: 2 players duel on the pitch while {playerCount - 2} watch live and rotate in next match!
        </div>
      ) : null}

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Shield className="h-3.5 w-3.5 text-[#D95D39]" />
            Wickets
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([
              { val: 1 as const, label: '1 Wkt', hint: 'Sudden Death' },
              { val: 2 as const, label: '2 Wkts', hint: 'Standard' },
              { val: 3 as const, label: '3 Wkts', hint: 'Test' },
            ]).map((item) => (
              <button
                key={item.val}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setWickets(item.val);
                }}
                className={`min-h-[52px] rounded-xl border-2 px-2 py-2 text-center transition ${
                  wickets === item.val
                    ? 'border-[#1E2433] bg-[#2E6F40] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                <p className="font-display text-sm font-bold">{item.label}</p>
                <p className="text-[10px] opacity-80">{item.hint}</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Flame className="h-3.5 w-3.5 text-[#E5A93B]" />
            Innings Length
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([
              { val: 6 as const, label: '1 Over (6 Balls)' },
              { val: 0 as const, label: 'Unlimited Balls' },
            ]).map((item) => (
              <button
                key={item.val}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setMaxBalls(item.val);
                }}
                className={`min-h-[52px] rounded-xl border-2 px-2 py-2 font-display text-xs font-bold transition sm:text-sm ${
                  maxBalls === item.val
                    ? 'border-[#1E2433] bg-[#1D4E89] text-white'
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
              onStartMatch({ wickets, maxBalls });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            🏏 Step Onto the Pitch &amp; Toss!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to start Hand Cricket...
          </div>
        )}
      </div>
    </div>
  );
}
