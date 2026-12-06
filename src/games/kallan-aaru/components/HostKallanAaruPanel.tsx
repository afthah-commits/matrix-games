import { BookOpen, Settings2, Sparkles, Timer, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type {
  ImposterDiscussionSeconds,
  ImposterPackId,
  ImposterRounds,
  KallanAaruSettings,
} from '../types';

interface HostKallanAaruPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: KallanAaruSettings) => void;
}

export function HostKallanAaruPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostKallanAaruPanelProps) {
  const { sound } = useSound();
  const [packId, setPackId] = useState<ImposterPackId>('spots');
  const [discussionSeconds, setDiscussionSeconds] =
    useState<ImposterDiscussionSeconds>(60);
  const [totalRounds, setTotalRounds] = useState<ImposterRounds>(3);

  const canStart = playerCount >= 3;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D95D39]">
            <Settings2 className="h-3.5 w-3.5" />
            Kallan Aaru? Setup (Word Imposter)
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            കള്ളൻ ആര്? — Social Deduction
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playerCount}/8 Seated
        </span>
      </div>

      <div className="mt-4">
        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <BookOpen className="h-3.5 w-3.5 text-[#2E6F40]" />
          Secret Word Pack
        </label>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {([
            { id: 'spots' as const, label: 'Kerala Spots & Food', hint: 'Chayakkada, Munnar...' },
            { id: 'movies' as const, label: 'Movies & Stars', hint: 'Drishyam, Aavesham...' },
            { id: 'objects' as const, label: 'Everyday Objects', hint: 'Cooker, KSRTC...' },
          ]).map((pack) => (
            <button
              key={pack.id}
              type="button"
              disabled={!isHost}
              onClick={() => {
                sound.playPop();
                setPackId(pack.id);
              }}
              className={`min-h-[54px] rounded-xl border-2 px-3 py-2 text-left transition ${
                packId === pack.id
                  ? 'border-[#1E2433] bg-[#FCECE7] text-[#1E2433]'
                  : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]/80'
              } disabled:opacity-70`}
            >
              <p className="font-display text-sm font-bold">{pack.label}</p>
              <p className="text-[10px] opacity-75">{pack.hint}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Timer className="h-3.5 w-3.5 text-[#1D4E89]" />
            Voting Timer
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([45, 60, 90] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setDiscussionSeconds(sec);
                }}
                className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  discussionSeconds === sec
                    ? 'border-[#1E2433] bg-[#1D4E89] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {sec}s
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
            <Sparkles className="h-3.5 w-3.5 text-[#E5A93B]" />
            Rounds
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([3, 5] as const).map((r) => (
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
      </div>

      <div className="mt-5">
        {!canStart ? (
          <div className="flex items-center gap-2 rounded-2xl border border-[#D95D39]/35 bg-[#FCECE7] px-4 py-3 text-xs font-semibold text-[#A63A1B]">
            <Users className="h-4 w-4 shrink-0" />
            <span>Kallan Aaru? needs 3–8 players — invite friends or add Practice Bots above!</span>
          </div>
        ) : isHost ? (
          <button
            type="button"
            onClick={() => {
              sound.playPaperRustle();
              onStartMatch({ packId, discussionSeconds, totalRounds });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] py-3.5 font-display text-base font-bold text-white hover:bg-[#c34e2c]"
          >
            🕵️ Deal Secret Chits &amp; Start!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to deal the secret word chits...
          </div>
        )}
      </div>
    </div>
  );
}
