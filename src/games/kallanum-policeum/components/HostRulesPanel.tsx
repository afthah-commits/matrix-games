import { Minus, Plus, RotateCcw, Settings2, ShieldAlert, Sparkles, Timer, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import { buildCustomRoles, getPresetRoles } from '../presets';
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
  const [thiefCount, setThiefCount] = useState<number>(() => (effectiveCount >= 6 ? 2 : 1));
  const [policeCount, setPoliceCount] = useState<number>(1);
  const [includeKing, setIncludeKing] = useState<boolean>(true);
  const [includeMinister, setIncludeMinister] = useState<boolean>(true);
  const [roles, setRoles] = useState<RoleDefinition[]>(() =>
    buildCustomRoles(effectiveCount, {
      thiefCount: effectiveCount >= 6 ? 2 : 1,
      policeCount: 1,
      includeKing: true,
      includeMinister: true,
    })
  );
  const [showRoleEditor, setShowRoleEditor] = useState(false);

  const maxPolice = effectiveCount >= 5 ? 2 : 1;
  const maxThieves = Math.max(1, Math.min(4, effectiveCount - Math.min(policeCount, maxPolice) - 1));

  useEffect(() => {
    const nextPolice = Math.max(1, Math.min(maxPolice, policeCount));
    const nextMaxThieves = Math.max(1, Math.min(4, effectiveCount - nextPolice - 1));
    const nextThieves = Math.max(1, Math.min(nextMaxThieves, thiefCount));
    if (nextPolice !== policeCount) setPoliceCount(nextPolice);
    if (nextThieves !== thiefCount) setThiefCount(nextThieves);
    setRoles(
      buildCustomRoles(effectiveCount, {
        thiefCount: nextThieves,
        policeCount: nextPolice,
        includeKing,
        includeMinister,
      })
    );
  }, [effectiveCount, maxPolice, policeCount, thiefCount, includeKing, includeMinister]);

  const handleThiefStep = (delta: number) => {
    if (!isHost) return;
    const next = Math.max(1, Math.min(maxThieves, thiefCount + delta));
    if (next === thiefCount) return;
    sound.playPop();
    setThiefCount(next);
  };

  const handlePoliceStep = (delta: number) => {
    if (!isHost) return;
    const next = Math.max(1, Math.min(maxPolice, policeCount + delta));
    if (next === policeCount) return;
    sound.playPop();
    setPoliceCount(next);
  };

  const handleResetPreset = () => {
    sound.playPop();
    const defaultThieves = effectiveCount >= 8 ? 3 : effectiveCount >= 6 ? 2 : 1;
    setThiefCount(defaultThieves);
    setPoliceCount(1);
    setIncludeKing(true);
    setIncludeMinister(true);
    setRoles(getPresetRoles(effectiveCount, defaultThieves >= 2));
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

      {/* Role Count Customizer (Thief, Police, King, Minister) */}
      <div className="mt-4 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 text-[#D95D39]" />
            <span className="font-display text-sm font-bold text-[#1E2433]">
              Chit Role Customizer
            </span>
          </div>
          <span className="font-ml text-[11px] font-bold text-[#2E6F40]">
            കള്ളന്മാരുടെ എണ്ണം ക്രമീകരിക്കാം
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {/* Thief Count Stepper (1 - 4) */}
          <div className="flex items-center justify-between rounded-xl border border-[#1E2433]/15 bg-white px-2.5 py-2">
            <div className="min-w-0">
              <p className="font-display text-xs font-bold text-[#D95D39]">🕵️ Thieves</p>
              <p className="text-[10px] font-semibold text-[#1E2433]/55">1–{maxThieves} Kallan</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!isHost || thiefCount <= 1}
                onClick={() => handleThiefStep(-1)}
                aria-label="Decrease thieves"
                data-testid="kallan-thief-dec"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#1E2433]/20 bg-[#FAF7F0] text-[#1E2433] active:scale-95 disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span
                data-testid="kallan-thief-count"
                className="w-5 text-center font-display text-sm font-bold text-[#1E2433]"
              >
                {thiefCount}
              </span>
              <button
                type="button"
                disabled={!isHost || thiefCount >= maxThieves}
                onClick={() => handleThiefStep(1)}
                aria-label="Increase thieves"
                data-testid="kallan-thief-inc"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#1E2433]/20 bg-[#FAF7F0] text-[#1E2433] active:scale-95 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Police Count Stepper (1 - 2) */}
          <div className="flex items-center justify-between rounded-xl border border-[#1E2433]/15 bg-white px-2.5 py-2">
            <div className="min-w-0">
              <p className="font-display text-xs font-bold text-[#1D4E89]">🚔 Police</p>
              <p className="text-[10px] font-semibold text-[#1E2433]/55">1–{maxPolice} Cops</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!isHost || policeCount <= 1}
                onClick={() => handlePoliceStep(-1)}
                aria-label="Decrease police"
                data-testid="kallan-police-dec"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#1E2433]/20 bg-[#FAF7F0] text-[#1E2433] active:scale-95 disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span
                data-testid="kallan-police-count"
                className="w-5 text-center font-display text-sm font-bold text-[#1E2433]"
              >
                {policeCount}
              </span>
              <button
                type="button"
                disabled={!isHost || policeCount >= maxPolice}
                onClick={() => handlePoliceStep(1)}
                aria-label="Increase police"
                data-testid="kallan-police-inc"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#1E2433]/20 bg-[#FAF7F0] text-[#1E2433] active:scale-95 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* King & Minister Toggles */}
        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!isHost}
            onClick={() => {
              sound.playPop();
              setIncludeKing((k) => !k);
            }}
            data-testid="kallan-toggle-king"
            className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition ${
              includeKing
                ? 'border-[#1E2433] bg-[#FFF4CE] text-[#1E2433]'
                : 'border-[#1E2433]/15 bg-white text-[#1E2433]/55'
            } disabled:opacity-60`}
          >
            👑 King (രാജാവ്): {includeKing ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            disabled={!isHost}
            onClick={() => {
              sound.playPop();
              setIncludeMinister((m) => !m);
            }}
            data-testid="kallan-toggle-minister"
            className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-bold transition ${
              includeMinister
                ? 'border-[#1E2433] bg-[#E7F0FA] text-[#1D4E89]'
                : 'border-[#1E2433]/15 bg-white text-[#1E2433]/55'
            } disabled:opacity-60`}
          >
            📜 Minister (മന്ത്രി): {includeMinister ? 'ON' : 'OFF'}
          </button>
        </div>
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
                twoThievesMode: thiefCount >= 2,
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
