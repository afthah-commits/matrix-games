import { BookOpen, Palette, Settings2, Timer, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type {
  VarayumDrawTime,
  VarayumRoundsPerPlayer,
  VarayumSettings,
  VarayumWordPack,
} from '../types';

interface HostVarayumPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: VarayumSettings) => void;
}

export function HostVarayumPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostVarayumPanelProps) {
  const { sound } = useSound();
  const [wordPack, setWordPack] = useState<VarayumWordPack>('nostalgia');
  const [drawSeconds, setDrawSeconds] = useState<VarayumDrawTime>(60);
  const [turnsPerPlayer, setTurnsPerPlayer] = useState<VarayumRoundsPerPlayer>(2);

  const canStart = playerCount >= 3;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9B6B0D]">
            <Settings2 className="h-3.5 w-3.5" />
            Varayum Oohavum Setup (Pictionary)
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            വരയും ഊഹവും — Draw &amp; Guess
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playerCount}/8 Seated
        </span>
      </div>

      <div className="mt-4">
        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <BookOpen className="h-3.5 w-3.5 text-[#2E6F40]" />
          Word Pack
        </label>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {([
            { id: 'nostalgia' as const, label: 'Kerala Nostalgia', hint: 'Chaya, Auto, Sadya...' },
            { id: 'movies' as const, label: 'Malayalam Movies', hint: 'Drishyam, Aavesham...' },
            { id: 'mixed' as const, label: 'Mixed Easy', hint: 'Quick doodles' },
          ]).map((pack) => (
            <button
              key={pack.id}
              type="button"
              disabled={!isHost}
              onClick={() => {
                sound.playPop();
                setWordPack(pack.id);
              }}
              className={`min-h-[54px] rounded-xl border-2 px-3 py-2 text-left transition ${
                wordPack === pack.id
                  ? 'border-[#1E2433] bg-[#FDF5E2] text-[#1E2433]'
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
            <Timer className="h-3.5 w-3.5 text-[#D95D39]" />
            Draw Time
          </label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {([45, 60, 80] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setDrawSeconds(sec);
                }}
                className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  drawSeconds === sec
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
            <Palette className="h-3.5 w-3.5 text-[#2E6F40]" />
            Turns Per Player
          </label>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {([2, 3] as const).map((turns) => (
              <button
                key={turns}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  sound.playPop();
                  setTurnsPerPlayer(turns);
                }}
                className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                  turnsPerPlayer === turns
                    ? 'border-[#1E2433] bg-[#2E6F40] text-white'
                    : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
                } disabled:opacity-70`}
              >
                {turns} Turns
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5">
        {!canStart ? (
          <div className="flex items-center gap-2 rounded-2xl border border-[#D95D39]/35 bg-[#FCECE7] px-4 py-3 text-xs font-semibold text-[#A63A1B]">
            <Users className="h-4 w-4 shrink-0" />
            <span>Varayum Oohavum needs 3–8 players — invite friends or add Practice Bots above!</span>
          </div>
        ) : isHost ? (
          <button
            type="button"
            onClick={() => {
              sound.playPaperRustle();
              onStartMatch({ wordPack, drawSeconds, turnsPerPlayer });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34]"
          >
            🎨 Open Sketchbook &amp; Start!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to open the drawing book...
          </div>
        )}
      </div>
    </div>
  );
}
