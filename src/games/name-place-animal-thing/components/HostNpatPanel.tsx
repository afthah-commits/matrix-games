import { Hand, Languages, Settings2, Sparkles, Timer, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { NpatSettings, ScriptMode } from '../types';

interface HostNpatPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: NpatSettings) => void;
}

export function HostNpatPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostNpatPanelProps) {
  const { sound } = useSound();
  const [scriptMode, setScriptMode] = useState<ScriptMode>('english');
  const [totalRounds, setTotalRounds] = useState<3 | 5 | 8>(5);
  const [roundSeconds, setRoundSeconds] = useState<30 | 45 | 60>(45);
  const [allowStopButton, setAllowStopButton] = useState(true);

  const canStart = playerCount >= 2 && playerCount <= 8;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1D4E89]">
            <Settings2 className="h-3.5 w-3.5" />
            Name, Place, Animal, Thing Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            പേര്, സ്ഥലം, പഴം, മൃഗം
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playerCount}/8 Seated
        </span>
      </div>

      {/* Script Mode */}
      <div className="mt-4">
        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <Languages className="h-3.5 w-3.5 text-[#2E6F40]" />
          Alphabet Mode
        </label>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={!isHost}
            onClick={() => {
              sound.playPop();
              setScriptMode('english');
            }}
            className={`min-h-[48px] rounded-xl border-2 px-4 py-2.5 text-left transition ${
              scriptMode === 'english'
                ? 'border-[#1E2433] bg-[#E7F0FA] text-[#1D4E89]'
                : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
            } disabled:opacity-70`}
          >
            <p className="font-display text-sm font-bold">English Letters (A–Z)</p>
            <p className="text-[11px] opacity-75">Classic school bench edition</p>
          </button>

          <button
            type="button"
            disabled={!isHost}
            onClick={() => {
              sound.playPop();
              setScriptMode('malayalam');
            }}
            className={`min-h-[48px] rounded-xl border-2 px-4 py-2.5 text-left transition ${
              scriptMode === 'malayalam'
                ? 'border-[#1E2433] bg-[#E8F3EB] text-[#2E6F40]'
                : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
            } disabled:opacity-70`}
          >
            <p className="font-ml text-sm font-bold">മലയാളം (ക, ച, ട, ത, പ...)</p>
            <p className="text-[11px] opacity-75">Malayalam Aksharangal + Peer Review</p>
          </button>
        </div>
      </div>

      {/* Rounds & Timer */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Sparkles className="h-3.5 w-3.5 text-[#E5A93B]" />
            Rounds
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([3, 5, 8] as const).map((r) => (
              <button
                key={r}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setTotalRounds(r);
                }}
                className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  totalRounds === r
                    ? 'border-[#1E2433] bg-[#2E6F40] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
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
            Round Timer
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([30, 45, 60] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setRoundSeconds(sec);
                }}
                className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  roundSeconds === sec
                    ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Stop! Bell Toggle */}
      <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-3.5">
        <div>
          <div className="flex items-center gap-1.5">
            <Hand className="h-4 w-4 text-[#D95D39]" />
            <span className="font-display text-sm font-bold text-[#1E2433]">
              &ldquo;STOP!&rdquo; 10-Second Countdown
            </span>
          </div>
          <p className="text-xs text-[#1E2433]/65">
            First player to fill all 4 fields can ring the 10s final bell!
          </p>
        </div>

        <button
          type="button"
          disabled={!isHost}
          onClick={() => {
            sound.playPop();
            setAllowStopButton((prev) => !prev);
          }}
          className={`relative h-8 w-14 shrink-0 rounded-full border-2 border-[#1E2433] transition-colors ${
            allowStopButton ? 'bg-[#D95D39]' : 'bg-[#E5E0D5]'
          } disabled:opacity-50`}
          aria-label="Toggle STOP button rule"
        >
          <span
            className={`block h-6 w-6 rounded-full border border-[#1E2433] bg-white transition-transform ${
              allowStopButton ? 'translate-x-6' : 'translate-x-0.5'
            }`}
          />
        </button>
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
              sound.playPaperRustle();
              onStartMatch({
                scriptMode,
                totalRounds,
                roundSeconds,
                allowStopButton,
              });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            📝 Open Notebooks &amp; Spin Letter!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to spin the first letter...
          </div>
        )}
      </div>
    </div>
  );
}
