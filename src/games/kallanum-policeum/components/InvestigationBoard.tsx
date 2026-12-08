import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Siren, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Player } from '../../../types/room';
import { getAvatarMeta } from '../../../utils/avatars';
import type { ChitItem, KallanPhase } from '../types';

interface InvestigationBoardProps {
  phase: Extract<KallanPhase, 'reveal-wait' | 'investigation'>;
  playersList: Player[];
  myPlayerId: string;
  myChit: ChitItem | undefined;
  policePlayerId: string | null;
  requiredThiefCount: number;
  investigationEndsAt: number | null;
  selectedSuspectIds: string[];
  onRevealPolice: () => void;
  onToggleSuspect: (suspectId: string) => void;
  onSubmitAccusation: () => void;
  onTimeout: () => void;
}

export function InvestigationBoard({
  phase,
  playersList,
  myPlayerId,
  myChit,
  policePlayerId,
  requiredThiefCount,
  investigationEndsAt,
  selectedSuspectIds,
  onRevealPolice,
  onToggleSuspect,
  onSubmitAccusation,
  onTimeout,
}: InvestigationBoardProps) {
  const isPolice = myChit?.kind === 'police';
  const policePlayer = playersList.find((p) => p.id === policePlayerId);
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [busyPhase, setBusyPhase] = useState<string | null>(null);
  const submitting = busyPhase === phase;

  useEffect(() => {
    if (phase !== 'investigation' || !investigationEndsAt) return;

    const updateTimer = () => {
      const remaining = Math.max(0, Math.ceil((investigationEndsAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        onTimeout();
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 300);
    return () => clearInterval(interval);
  }, [investigationEndsAt, onTimeout, phase]);

  if (phase === 'reveal-wait') {
    return (
      <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_6px_0_rgba(30,36,51,0.14)]">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#1D4E89] bg-[#E7F0FA] text-3xl">
          🚔
        </div>
        <h3 className="font-display mt-3 text-xl font-bold text-[#1E2433] sm:text-2xl">
          {isPolice ? '👮 നിങ്ങളാണ് പോലീസ്!' : 'ആരുടെ കയ്യിലാണ് പോലീസ് ചീട്ട്?'}
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs font-medium text-[#1E2433]/75 sm:text-sm">
          {isPolice
            ? 'വിസിൽ അടിച്ച് അന്വേഷണം തുടങ്ങൂ — കള്ളനെ പിടിക്കാം!'
            : 'മുഖഭാവം മാറാതെ നോക്കണേ... പോലീസ് വിസിൽ അടിക്കാൻ കാത്തിരിക്കുന്നു.'}
        </p>

        {isPolice ? (
          <button
            type="button"
            data-testid="reveal-police-btn"
            disabled={submitting}
            onClick={() => {
              if (submitting) return;
              setBusyPhase(phase);
              onRevealPolice();
            }}
            className="btn-tactile mt-5 inline-flex min-h-[50px] touch-manipulation items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] px-6 py-3 font-display text-sm font-bold text-white ring-4 ring-[#1D4E89]/25 hover:bg-[#163d6d] disabled:opacity-60 sm:text-base"
          >
            <Siren className="h-5 w-5" />
            വിസിൽ അടിക്കാം &amp; തുടങ്ങാം 🚔
          </button>
        ) : (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-1.5 text-xs font-bold text-[#1D4E89]">
            <span className="h-2 w-2 animate-ping rounded-full bg-[#1D4E89]" />
            പോലീസ് വരാൻ കാത്തിരിക്കുന്നു...
          </div>
        )}
      </div>
    );
  }

  const suspects = playersList.filter((p) => p.id !== policePlayerId);
  const canSubmit = selectedSuspectIds.length === requiredThiefCount;

  return (
    <div className="space-y-4">
      {/* Police Siren Banner + Countdown */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-[#1E2433] bg-[#1D4E89] p-4 text-white shadow-[0_6px_0_#1E2433] sm:p-5"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-white/30 bg-white/15 text-2xl">
            🚔
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/75">
              Police Revealed!
            </p>
            <h3 className="font-display text-lg font-bold sm:text-xl">
              {policePlayer?.name || 'Police'} is hunting{' '}
              {requiredThiefCount > 1 ? `${requiredThiefCount} Kallans` : 'the Kallan'}!
            </h3>
          </div>
        </div>

        <div
          className={`flex items-center gap-1.5 rounded-2xl border-2 px-4 py-2 font-display text-lg font-bold ${
            secondsLeft <= 7
              ? 'animate-pulse border-[#FCECE7] bg-[#D95D39] text-white'
              : 'border-white/25 bg-white/15 text-white'
          }`}
        >
          <Timer className="h-4 w-4" />
          <span>{secondsLeft}s</span>
        </div>
      </motion.div>

      {/* Unmistakable Glowing Prompt for Police vs Watching Banner */}
      {isPolice ? (
        <div
          data-testid="police-hunt-prompt"
          className="rounded-2xl border-2 border-[#D95D39] bg-[#FFF4CE] px-4 py-2.5 text-center font-display text-sm font-extrabold text-[#1E2433] shadow-[0_3px_0_#D95D39] sm:text-base"
        >
          നിങ്ങളാണ് പോലീസ്! ആരാണ് കള്ളൻ എന്ന് കണ്ടുപിടിക്കൂ 🕵️
        </div>
      ) : (
        <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-2 text-center text-xs font-bold text-[#1D4E89]">
          🤔 {policePlayer?.name || 'Police'} കള്ളനെ തിരയുന്നു...
        </div>
      )}

      {/* Suspect Selection Grid */}
      <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-3.5 shadow-[0_6px_0_rgba(30,36,51,0.12)] sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-display text-base font-bold text-[#1E2433] sm:text-lg">
              {isPolice
                ? `${requiredThiefCount} പേരെ തിരഞ്ഞെടുത്ത് പിടിക്കൂ!`
                : 'Suspect Lineup — Watch the Police!'}
            </h4>
            <p className="text-xs text-[#1E2433]/65">
              {isPolice
                ? 'തെറ്റിയാൽ പോയിന്റ് കള്ളന് കിട്ടും — സൂക്ഷിച്ചു തൊടൂ!'
                : 'Use Table Chatter below to convince the Police you are innocent!'}
            </p>
          </div>
          {isPolice ? (
            <span className="rounded-full bg-[#FCECE7] px-3 py-1 text-xs font-bold text-[#D95D39]">
              Selected {selectedSuspectIds.length}/{requiredThiefCount}
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4">
          {suspects.map((suspect) => {
            const avatar = getAvatarMeta(suspect.avatar);
            const selected = selectedSuspectIds.includes(suspect.id);
            const isMe = suspect.id === myPlayerId;

            return (
              <button
                key={suspect.id}
                type="button"
                data-suspect-id={suspect.id}
                disabled={!isPolice}
                onClick={() => onToggleSuspect(suspect.id)}
                className={`relative flex min-h-[112px] touch-manipulation flex-col items-center justify-center rounded-2xl border-2 p-3 text-center transition active:scale-95 ${
                  selected
                    ? 'border-[#D95D39] bg-[#FCECE7] ring-4 ring-[#D95D39]/25 -translate-y-0.5'
                    : isPolice
                      ? 'border-[#1E2433]/25 bg-[#FAF7F0] hover:border-[#1D4E89] hover:bg-[#E7F0FA]/50'
                      : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                }`}
              >
                {selected ? (
                  <span className="pointer-events-none absolute right-2 top-2 text-[#D95D39]">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                ) : null}
                <div
                  className={`pointer-events-none flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#1E2433]/15 text-2xl ${avatar.bgClass}`}
                >
                  {avatar.emoji}
                </div>
                <p className="pointer-events-none mt-2 line-clamp-1 font-display text-sm font-bold text-[#1E2433]">
                  {suspect.name}
                  {isMe ? ' (You)' : ''}
                </p>
                <span className="pointer-events-none mt-0.5 text-[11px] font-semibold text-[#1E2433]/60">
                  {selected ? 'തിരഞ്ഞെടുത്തു!' : isPolice ? 'കള്ളനെന്ന് തൊടൂ' : 'Under watch'}
                </span>
              </button>
            );
          })}
        </div>

        {isPolice ? (
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              data-testid="catch-kallan-btn"
              disabled={!canSubmit || submitting}
              onClick={() => {
                if (submitting || !canSubmit) return;
                setBusyPhase(phase);
                onSubmitAccusation();
              }}
              className="btn-tactile inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] px-6 py-3 font-display text-base font-bold text-white transition hover:bg-[#c34c29] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
            >
              <AlertTriangle className="h-4 w-4" />
              {requiredThiefCount > 1
                ? `${requiredThiefCount} പേരെ അറസ്റ്റ് ചെയ്യാം! 🚔`
                : 'കള്ളനെ പിടിക്കൂ! 🚔 (Catch Kallan!)'}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
