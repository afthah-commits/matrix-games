import { useState } from 'react';
import { Palmtree, Play } from 'lucide-react';
import type { HangmanCategory, HangmanMode, HangmanSettings } from '../types';

interface HostHangmanPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: HangmanSettings) => void;
}

export function HostHangmanPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostHangmanPanelProps) {
  const [mode, setMode] = useState<HangmanMode>('competitive');
  const [category, setCategory] = useState<HangmanCategory>('mixed');

  return (
    <div className="paper-card space-y-4 p-4 sm:p-5">
      <div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F3EB] px-2.5 py-0.5 text-[11px] font-bold text-[#2E6F40]">
          <Palmtree className="h-3 w-3" />
          വാക്ക് രക്ഷാപ്രവർത്തനം · 2–8 Players
        </span>
        <h3 className="mt-1 font-display text-lg font-extrabold text-[#1E3A5F]">
          Hangman Word Rescue
        </h3>
        <p className="text-xs text-[#64748B]">
          Guess letters on the notebook keyboard before all 7 coconuts drop from the tree! Team up or compete turn-by-turn across 3 words.
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
          Play Mode
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {([
            {
              id: 'competitive' as const,
              label: 'Competitive Turn Race',
              sub: 'Keep turn on hits, rotate on misses',
            },
            {
              id: 'coop' as const,
              label: 'Co-op Team Rescue',
              sub: 'Everyone guesses together freely',
            },
          ]).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => setMode(opt.id)}
              className={`min-h-[50px] rounded-xl border px-3 py-2 text-left transition ${
                mode === opt.id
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
          Word Category
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([
            { id: 'cinema' as const, label: '🎬 Malayalam Cinema' },
            { id: 'kerala' as const, label: '🌴 Kerala & Geography' },
            { id: 'sports' as const, label: '⚽ Sports & Football' },
            { id: 'mixed' as const, label: '🎲 Mixed Bag' },
          ]).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={!isHost}
              onClick={() => setCategory(opt.id)}
              className={`min-h-[46px] rounded-xl border px-3 py-2 text-left text-xs font-bold transition sm:text-sm ${
                category === opt.id
                  ? 'border-[#2E6F40] bg-[#E8F3EB] text-[#2E6F40] shadow-sm'
                  : 'border-[#E2DCD0] bg-white text-[#475569]'
              } disabled:opacity-60`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {isHost ? (
        <button
          type="button"
          disabled={playerCount < 2}
          onClick={() => onStartMatch({ mode, category })}
          className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#2E6F40] px-4 py-3 font-display text-base font-extrabold text-white shadow-md transition hover:bg-[#255933] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Play className="h-5 w-5 fill-current" />
          {playerCount < 2
            ? 'Need at least 2 players (or Add Practice Bot)'
            : `Start Rescue (${Math.min(playerCount, 8)} Players)`}
        </button>
      ) : (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2.5 text-center text-xs font-semibold text-[#64748B]">
          Waiting for Host to pick a Word Pack...
        </div>
      )}
    </div>
  );
}
