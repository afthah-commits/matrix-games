import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { FINGER_EMOJI } from '../engine';
import type { BallOutcome } from '../types';

interface ClashStageProps {
  ball: BallOutcome;
  batterName: string;
  bowlerName: string;
}

export function ClashStage({ ball, batterName, bowlerName }: ClashStageProps) {
  const [step, setStep] = useState<'count' | 'revealed'>('count');
  const [countText, setCountText] = useState('1...');

  useEffect(() => {
    const t1 = setTimeout(() => setCountText('2...'), 260);
    const t2 = setTimeout(() => setCountText('3... CLASH!'), 520);
    const t3 = setTimeout(() => setStep('revealed'), 780);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  const isBoundary = !ball.isOut && (ball.runsScored === 4 || ball.runsScored === 6);

  return (
    <div className="wooden-desk rounded-2xl border-2 border-[#1E2433] p-3.5 text-center sm:rounded-3xl sm:p-6">
      {step === 'count' ? (
        <motion.div
          key={countText}
          initial={{ scale: 0.7, opacity: 0.5 }}
          animate={{ scale: 1.15, opacity: 1 }}
          className="flex min-h-[120px] flex-col items-center justify-center sm:min-h-[160px]"
        >
          <span className="text-4xl">✊ 🆚 ✊</span>
          <p className="font-display mt-3 text-3xl font-bold text-[#FFFDF8] drop-shadow-sm">
            {countText}
          </p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="space-y-4"
        >
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-3.5 shadow-[0_4px_0_#1E2433]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#2E6F40]">
                🏏 {batterName}
              </p>
              <div className="mt-1 text-4xl">{FINGER_EMOJI[ball.batterFinger]}</div>
              <p className="font-display mt-1 text-3xl font-bold text-[#1E2433]">
                {ball.batterFinger}
              </p>
            </div>

            <span className="font-display text-xl font-bold text-[#FFFDF8]">VS</span>

            <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-3.5 shadow-[0_4px_0_#1E2433]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4E89]">
                ⚾ {bowlerName}
              </p>
              <div className="mt-1 text-4xl">{FINGER_EMOJI[ball.bowlerFinger]}</div>
              <p className="font-display mt-1 text-3xl font-bold text-[#1E2433]">
                {ball.bowlerFinger}
              </p>
            </div>
          </div>

          {ball.isOut ? (
            <motion.div
              initial={{ scale: 1.4, rotate: -6 }}
              animate={{ scale: 1, rotate: -2 }}
              className="inline-block rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] px-5 py-2 font-display text-lg font-bold text-white shadow-[0_4px_0_#1E2433] sm:text-xl"
            >
              ☝️ ഔട്ട്! (OUT! Same Number)
            </motion.div>
          ) : isBoundary ? (
            <motion.div
              initial={{ scale: 0.7 }}
              animate={{ scale: [1.15, 1] }}
              className="inline-block rounded-2xl border-2 border-[#1E2433] bg-[#E5A93B] px-5 py-2 font-display text-lg font-bold text-[#1E2433] shadow-[0_4px_0_#1E2433] sm:text-xl"
            >
              {ball.runsScored === 6 ? '💥 സിക്സർ! +6 RUNS!' : '🔥 ഫോർ! +4 RUNS!'}
            </motion.div>
          ) : (
            <div className="inline-block rounded-2xl border-2 border-[#1E2433] bg-[#E8F3EB] px-5 py-2 font-display text-base font-bold text-[#2E6F40] sm:text-lg">
              +{ball.runsScored} റൺ{ball.runsScored === 1 ? '' : 'സ്'}!
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
