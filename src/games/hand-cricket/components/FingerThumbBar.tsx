import { motion } from 'framer-motion';
import { FINGER_EMOJI, FINGER_VALUES } from '../engine';
import type { FingerValue } from '../types';

interface FingerThumbBarProps {
  selectedFinger: FingerValue | null;
  disabled: boolean;
  label: string;
  onSelect: (val: FingerValue) => void;
}

export function FingerThumbBar({
  selectedFinger,
  disabled,
  label,
  onSelect,
}: FingerThumbBarProps) {
  return (
    <div className="rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-2.5 shadow-[0_5px_0_#1E2433] sm:rounded-3xl sm:p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-sm">{label}</span>
        {selectedFinger ? (
          <span className="shrink-0 rounded-full bg-[#E8F3EB] px-2 py-0.5 text-[11px] font-bold text-[#2E6F40]">
            ലോക്ക്: {selectedFinger}
          </span>
        ) : (
          <span className="shrink-0 text-[11px] font-semibold text-[#D95D39]">നമ്പർ തൊടൂ!</span>
        )}
      </div>

      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {FINGER_VALUES.map((num) => {
          const picked = selectedFinger === num;
          return (
            <motion.button
              key={num}
              type="button"
              disabled={disabled}
              whileTap={{ scale: 0.92 }}
              onClick={() => onSelect(num)}
              className={`btn-tactile flex min-h-[52px] flex-col items-center justify-center rounded-xl border-2 transition sm:min-h-[60px] sm:rounded-2xl ${
                picked
                  ? 'border-[#1E2433] bg-[#2E6F40] text-white -translate-y-1'
                  : 'border-[#1E2433]/25 bg-[#FAF7F0] text-[#1E2433] hover:border-[#1D4E89] hover:bg-[#E7F0FA]'
              } disabled:cursor-not-allowed disabled:opacity-65`}
            >
              <span className="text-lg leading-none">{FINGER_EMOJI[num]}</span>
              <span className="font-display mt-1 text-lg font-bold leading-none">
                {num}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
