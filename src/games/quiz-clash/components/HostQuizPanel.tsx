import { BookOpen, HelpCircle, Settings2, Users } from 'lucide-react';
import { useState } from 'react';
import { useSound } from '../../../context/SoundContext';
import type { QuizCategoryId, QuizQuestionCount, QuizSettings } from '../types';

interface HostQuizPanelProps {
  playerCount: number;
  isHost: boolean;
  onStartMatch: (settings: QuizSettings) => void;
}

export function HostQuizPanel({
  playerCount,
  isHost,
  onStartMatch,
}: HostQuizPanelProps) {
  const { sound } = useSound();
  const [category, setCategory] = useState<QuizCategoryId>('mixed');
  const [questionCount, setQuestionCount] = useState<QuizQuestionCount>(5);

  const canStart = playerCount >= 2;

  return (
    <div className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_6px_0_rgba(30,36,51,0.14)] sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#1E2433]/15 pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1D4E89]">
            <Settings2 className="h-3.5 w-3.5" />
            Quiz Clash Kerala Setup
          </span>
          <h3 className="font-display text-xl font-bold text-[#1E2433]">
            കേരള ക്വിസ് ക്ലാഷ് — Live Trivia
          </h3>
        </div>
        <span className="rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-bold text-[#1E2433]/75">
          {playerCount}/8 Seated
        </span>
      </div>

      <div className="mt-4">
        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <BookOpen className="h-3.5 w-3.5 text-[#2E6F40]" />
          Quiz Pack
        </label>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {([
            { id: 'mixed' as const, label: 'Mixed Kerala & World', hint: 'All topics shuffled' },
            { id: 'cinema' as const, label: 'Malayalam Cinema & Pop', hint: 'Drishyam, Aavesham...' },
            { id: 'sports' as const, label: 'Sports & Football', hint: 'Blasters, Cricket, Olympics' },
            { id: 'science' as const, label: 'Science & Tech', hint: 'Thumba, Space, Computing' },
          ]).map((cat) => (
            <button
              key={cat.id}
              type="button"
              disabled={!isHost}
              onClick={() => {
                sound.playPop();
                setCategory(cat.id);
              }}
              className={`min-h-[54px] rounded-xl border-2 px-3 py-2 text-left transition ${
                category === cat.id
                  ? 'border-[#1E2433] bg-[#E7F0FA] text-[#1D4E89]'
                  : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]/80'
              } disabled:opacity-70`}
            >
              <p className="font-display text-sm font-bold">{cat.label}</p>
              <p className="text-[10px] opacity-75">{cat.hint}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E2433]/65">
          <HelpCircle className="h-3.5 w-3.5 text-[#D95D39]" />
          Questions
        </label>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {([5, 8, 10] as const).map((cnt) => (
            <button
              key={cnt}
              type="button"
              disabled={!isHost}
              onClick={() => {
                sound.playPop();
                setQuestionCount(cnt);
              }}
              className={`min-h-[48px] rounded-xl border-2 font-display text-sm font-bold transition ${
                questionCount === cnt
                  ? 'border-[#1E2433] bg-[#2E6F40] text-white'
                  : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
              } disabled:opacity-70`}
            >
              {cnt} Qs
            </button>
          ))}
        </div>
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
              onStartMatch({ category, questionCount });
            }}
            className="btn-tactile flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] py-3.5 font-display text-base font-bold text-white hover:bg-[#163d6d]"
          >
            ⚡ Launch Quiz Clash!
          </button>
        ) : (
          <div className="rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Waiting for Host to launch Quiz Clash...
          </div>
        )}
      </div>
    </div>
  );
}
