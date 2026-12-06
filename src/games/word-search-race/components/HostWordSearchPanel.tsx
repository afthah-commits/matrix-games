import { useState } from 'react';
import { Play, Search } from 'lucide-react';
import type { WordSearchSettings, WordSearchTheme } from '../types';
import { WORD_THEMES } from '../wordThemes';

interface HostWordSearchPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: WordSearchSettings) => void;
}

export function HostWordSearchPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostWordSearchPanelProps) {
  const [theme, setTheme] = useState<WordSearchTheme>('kerala');
  const [durationSec, setDurationSec] = useState<60 | 90>(60);

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
          <Search className="h-3 w-3" />
          വാക്ക് തിരച്ചിൽ · 2–6 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Word Search Race
        </h3>
        <p className="text-xs text-[#64748B]">
          Everyone gets the exact same 10×10 puzzle grid. Swipe straight across letters to claim words first!
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Word Theme
        </p>
        <div className="grid grid-cols-2 gap-2">
          {Object.values(WORD_THEMES).map((pack) => (
            <button
              key={pack.id}
              type="button"
              disabled={!isHost}
              onClick={() => setTheme(pack.id)}
              className={`min-h-[50px] rounded-xl border px-3 py-2 text-left transition ${
                theme === pack.id
                  ? 'border-[#1E3A5F] bg-[#EEF4FB] text-[#1E3A5F] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <div className="text-xs font-bold sm:text-sm">{pack.label}</div>
              <div className="text-[11px] opacity-75">{pack.malayalam}</div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Race Timer
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([
            { value: 60 as const, label: '60 Seconds', sub: 'Fast Sprint' },
            { value: 90 as const, label: '90 Seconds', sub: 'Full Hunt' },
          ]).map((opt) => (
            <button
              key={opt.value}
              type="button"
              disabled={!isHost}
              onClick={() => setDurationSec(opt.value)}
              className={`min-h-[48px] rounded-xl border px-3 py-2 text-left transition ${
                durationSec === opt.value
                  ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              <div className="text-sm font-bold">{opt.label}</div>
              <div className="text-[11px] opacity-75">{opt.sub}</div>
            </button>
          ))}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ theme, durationSec })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Start Word Race (${Math.min(playerCount, 6)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to start the Word Search Race...
        </div>
      )}
    </div>
  );
}
