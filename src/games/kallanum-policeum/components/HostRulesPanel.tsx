import { RotateCcw, Settings2, ShieldAlert, Sparkles, Timer, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import { getPresetRoles } from '../presets';
import type { KallanSettings, RoleDefinition } from '../types';

interface HostRulesPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: KallanSettings) => void;
}

export function HostRulesPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostRulesPanelProps) {
  const { sound } = useSound();
  const effectiveCount = Math.max(3, Math.min(8, playerCount));

  const [totalRounds, setTotalRounds] = useState<3 | 5 | 10>(5);
  const [turnSeconds, setTurnSeconds] = useState<15 | 30 | 45>(30);
  const [twoThievesMode, setTwoThievesMode] = useState<boolean>(effectiveCount >= 6);
  const [roles, setRoles] = useState<RoleDefinition[]>(() =>
    getPresetRoles(effectiveCount, effectiveCount >= 6)
  );
  const [showRoleEditor, setShowRoleEditor] = useState(false);

  const handleToggleTwoThieves = () => {
    if (effectiveCount < 4 || !isHost) return;
    sound.playPop();
    const next = !twoThievesMode;
    setTwoThievesMode(next);
    setRoles(getPresetRoles(effectiveCount, next));
  };

  const handleResetPreset = () => {
    sound.playPop();
    setRoles(getPresetRoles(effectiveCount, twoThievesMode));
  };

  const handleRoleLabelChange = (idx: number, label: string) => {
    setRoles((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, label: label.slice(0, 16) } : r))
    );
  };

  const handleRolePointsChange = (idx: number, raw: string) => {
    const parsed = Math.max(0, Math.min(5000, Number.parseInt(raw || '0', 10) || 0));
    setRoles((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, points: parsed } : r))
    );
  };

  const canStart = playerCount >= 3 && playerCount <= 8;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
            <Settings2 className="h-3.5 w-3.5" />
            Kallanum Policeum Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            Match Rules &amp; Chit Deck
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playerCount}/8 Seated
        </span>
      </div>

      {/* Rounds & Timer */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Sparkles className="h-3.5 w-3.5 text-[#E5A93B]" />
            Rounds
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([3, 5, 10] as const).map((r) => (
              <button
                key={r}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setTotalRounds(r);
                }}
                className={`rounded-xl border-2 py-2 font-display text-sm font-bold transition ${
                  totalRounds === r
                    ? 'border-[#1E2433] bg-[#2E6F40] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433] hover:border-[#1E2433]/35'
                } disabled:opacity-70`}
              >
                {r} Rounds
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Timer className="h-3.5 w-3.5 text-[#D95D39]" />
            Investigation Timer
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([15, 30, 45] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setTurnSeconds(sec);
                }}
                className={`rounded-xl border-2 py-2 font-display text-sm font-bold transition ${
                  turnSeconds === sec
                    ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433] hover:border-[#1E2433]/35'
                } disabled:opacity-70`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Two Thieves Mode */}
      <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-3.5">
        <div>
          <div className="flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 text-[#D95D39]" />
            <span className="font-display text-sm font-bold text-[#1E2433]">
              Two Thieves Mode
            </span>
          </div>
          <p className="text-xs text-[#1E2433]/65">
            {effectiveCount < 4
              ? 'Requires 4+ players to deploy multiple Kallans.'
              : 'Police must catch all Kallans for full points!'}
          </p>
        </div>

        <button
          type="button"
          disabled={!isHost || effectiveCount < 4}
          onClick={handleToggleTwoThieves}
          className={`relative h-7 w-13 shrink-0 rounded-full border-2 border-[#1E2433] transition-colors ${
            twoThievesMode && effectiveCount >= 4 ? 'bg-[#D95D39]' : 'bg-[#E5E0D5]'
          } disabled:opacity-50`}
          aria-label="Toggle Two Thieves Mode"
        >
          <span
            className={`block h-5 w-5 rounded-full border border-[#1E2433] bg-white transition-transform ${
              twoThievesMode && effectiveCount >= 4 ? 'translate-x-6' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>

      {/* Role Deck Preview & Customizer */}
      <div className="mt-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            Active Chit Deck ({effectiveCount} Chits)
          </span>
          {isHost ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetPreset}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1D4E89] hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                Smart Preset
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playPop();
                  setShowRoleEditor((s) => !s);
                }}
                className="rounded-lg border border-[#1E2433]/15 bg-[#FAF7F0] px-2.5 py-1 text-xs font-bold text-[#1E2433] hover:bg-[#EFE8DA]"
              >
                {showRoleEditor ? 'Done Editing' : 'Customize Roles'}
              </button>
            </div>
          ) : null}
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {roles.map((role, idx) => (
            <div
              key={`${role.id}-${idx}`}
              className="rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] p-2.5"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-lg">{role.emoji}</span>
                {showRoleEditor && isHost ? (
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    step={50}
                    value={role.points}
                    onChange={(e) => handleRolePointsChange(idx, e.target.value)}
                    className="w-16 rounded-md border border-[#1E2433]/20 bg-white px-1.5 py-0.5 text-right font-hand text-sm font-bold text-[#2E6F40]"
                  />
                ) : (
                  <span className="font-hand text-base font-bold text-[#2E6F40]">
                    {role.points} pts
                  </span>
                )}
              </div>

              {showRoleEditor && isHost ? (
                <input
                  type="text"
                  value={role.label}
                  onChange={(e) => handleRoleLabelChange(idx, e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#1E2433]/20 bg-white px-1.5 py-0.5 text-xs font-bold text-[#1E2433]"
                />
              ) : (
                <p className="mt-1 truncate font-display text-xs font-bold text-[#1E2433]">
                  {role.label}
                </p>
              )}
              <p className="font-ml truncate text-[10px] text-[#1E2433]/55">
                {role.malayalamLabel}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Start CTA */}
      <div className="mt-5">
        {!canStart ? (
          <div className="flex items-center gap-2 rounded-2xl border border-[#D95D39]/35 bg-[#FCECE7] px-4 py-3 text-xs font-semibold text-[#A63A1B]">
            <Users className="h-4 w-4 shrink-0" />
            <span>
              Kallanum Policeum needs 3 to 8 players! Invite friends with your room code or add Practice Bots above.
            </span>
          </div>
        ) : isHost ? (
          <button
            type="button"
            onClick={() => {
              sound.playPaperRustle();
              onStartMatch({
                totalRounds,
                turnSeconds,
                twoThievesMode: twoThievesMode && effectiveCount >= 4,
                customRoles: roles,
              });
            }}
            className="btn-tactile flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            📜 Toss Chits &amp; Start Match!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to toss the chits...
          </div>
        )}
      </div>
    </div>
  );
}
