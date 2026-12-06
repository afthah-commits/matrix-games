import { ArrowLeftRight, Flame, Settings2, Trophy, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { Player } from '../../../types/room';
import { getAvatarMeta } from '../../../utils/avatars';
import { autoBalanceTeams } from '../engine';
import type { VadamvaliFormat, VadamvaliMode, VadamvaliSettings, VadamvaliTeam } from '../types';

interface HostVadamvaliPanelProps {
  playersList: Player[];
  isHost: boolean;
  onStartMatch: (settings: VadamvaliSettings) => void;
}

export function HostVadamvaliPanel({
  playersList,
  isHost,
  onStartMatch,
}: HostVadamvaliPanelProps) {
  const { sound } = useSound();
  const [bestOf, setBestOf] = useState<VadamvaliFormat>(3);
  const [mode, setMode] = useState<VadamvaliMode>('classic');
  const [teamAssignments, setTeamAssignments] = useState<Record<string, VadamvaliTeam>>(() =>
    autoBalanceTeams(playersList)
  );

  const togglePlayerTeam = (pid: string) => {
    if (!isHost) return;
    sound.playPop();
    setTeamAssignments((prev) => ({
      ...prev,
      [pid]: prev[pid] === 'banana' ? 'laterite' : 'banana',
    }));
  };

  const bananaTeam = playersList.filter((p) => (teamAssignments[p.id] ?? 'banana') === 'banana');
  const lateriteTeam = playersList.filter((p) => teamAssignments[p.id] === 'laterite');
  const canStart =
    playersList.length >= 2 && bananaTeam.length >= 1 && lateriteTeam.length >= 1;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
            <Settings2 className="h-3.5 w-3.5" />
            Vadamvali Setup (Tug of War)
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            വടംവലി — Onam Rope Showdown
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playersList.length}/8 Players
        </span>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Trophy className="h-3.5 w-3.5 text-[#E5A93B]" />
            Match Format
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
            <Flame className="h-3.5 w-3.5 text-[#D95D39]" />
            Stamina Mode
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([
              { val: 'classic' as const, label: 'Classic Mash', hint: 'Fast tap frenzy' },
              { val: 'rhythm' as const, label: 'Rhythm Pulse', hint: 'Hit gold zone 2.2x' },
            ]).map((item) => (
              <button
                key={item.val}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setMode(item.val);
                }}
                className={`min-h-[52px] rounded-xl border-2 px-2 py-1.5 text-center transition ${
                  mode === item.val
                    ? 'border-[#1E2433] bg-[#D95D39] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                <p className="font-display text-xs font-bold sm:text-sm">{item.label}</p>
                <p className="text-[10px] opacity-80">{item.hint}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Team Balancing Roster */}
      <div className="mt-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            Teams {isHost ? '(Tap player to swap side)' : ''}
          </span>
        </div>

        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border-2 border-[#2E6F40]/35 bg-[#E8F3EB]/65 p-3">
            <p className="font-display text-xs font-bold uppercase tracking-wider text-[#2E6F40]">
              🌿 Team Banana Leaf ({bananaTeam.length})
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {bananaTeam.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={!isHost}
                  onClick={() => togglePlayerTeam(p.id)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#2E6F40]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#1E2433]"
                >
                  <span>{getAvatarMeta(p.avatar).emoji}</span>
                  <span>{p.name}</span>
                  {isHost ? <ArrowLeftRight className="h-3 w-3 opacity-50" /> : null}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border-2 border-[#D95D39]/35 bg-[#FCECE7]/70 p-3">
            <p className="font-display text-xs font-bold uppercase tracking-wider text-[#D95D39]">
              🧱 Team Laterite ({lateriteTeam.length})
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {lateriteTeam.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={!isHost}
                  onClick={() => togglePlayerTeam(p.id)}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#D95D39]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#1E2433]"
                >
                  <span>{getAvatarMeta(p.avatar).emoji}</span>
                  <span>{p.name}</span>
                  {isHost ? <ArrowLeftRight className="h-3 w-3 opacity-50" /> : null}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5">
        {!canStart ? (
          <div className="flex items-center gap-2 rounded-2xl border border-[#D95D39]/35 bg-[#FCECE7] px-4 py-3 text-xs font-semibold text-[#A63A1B]">
            <Users className="h-4 w-4 shrink-0" />
            <span>Need at least 1 player on each team!</span>
          </div>
        ) : isHost ? (
          <button
            type="button"
            onClick={() => {
              sound.playPaperRustle();
              const normalized: Record<string, VadamvaliTeam> = {};
              playersList.forEach((p) => {
                normalized[p.id] = teamAssignments[p.id] ?? 'banana';
              });
              onStartMatch({ bestOf, mode, teamAssignments: normalized });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            🪢 Grab the Coir Rope &amp; Pull!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to blow the whistle...
          </div>
        )}
      </div>
    </div>
  );
}
