import { motion } from 'framer-motion';
import type { VadamvaliTeam } from '../types';

interface RopeArenaProps {
  ropeOffset: number;
  lastPullTeam: VadamvaliTeam | null;
  bananaScore: number;
  lateriteScore: number;
}

export function RopeArena({
  ropeOffset,
  lastPullTeam,
  bananaScore,
  lateriteScore,
}: RopeArenaProps) {
  // Map -100..+100 onto 12%..88% horizontal track
  const flagPercent = 50 + ropeOffset * 0.38;

  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-[#1E2433] bg-gradient-to-b from-[#E7F0FA] via-[#FAF7F0] to-[#E5C9A3] p-3 shadow-[0_6px_0_#1E2433] sm:rounded-3xl sm:p-5">
      {/* Temple-ground / School-yard top scoreboard */}
      <div className="flex items-center justify-between gap-2 text-xs font-bold">
        <div className="rounded-xl border border-[#2E6F40]/40 bg-[#E8F3EB] px-2.5 py-1 text-[#2E6F40]">
          🌿 വാഴയില: <span className="font-display text-sm sm:text-base">{bananaScore}</span>
        </div>
        <span className="font-hand text-sm font-bold text-[#1E2433]/75 sm:text-base">
          കളിക്കളം
        </span>
        <div className="rounded-xl border border-[#D95D39]/40 bg-[#FCECE7] px-2.5 py-1 text-[#D95D39]">
          🧱 ചെങ്കല്ല്: <span className="font-display text-sm sm:text-base">{lateriteScore}</span>
        </div>
      </div>

      {/* Stage Illustration */}
      <div className="relative my-3 h-28 w-full overflow-hidden rounded-2xl border-2 border-[#1E2433]/15 bg-[#EAD4B2]/75 sm:my-5 sm:h-36">
        {/* Mud-pit chalk boundary lines */}
        <div className="absolute inset-y-0 left-[12%] w-1 border-l-4 border-dashed border-[#2E6F40]" />
        <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-[#1E2433]/25" />
        <div className="absolute inset-y-0 right-[12%] w-1 border-r-4 border-dashed border-[#D95D39]" />

        <span className="absolute left-2 top-2 text-[10px] font-bold uppercase text-[#2E6F40]">
          Win Line
        </span>
        <span className="absolute right-2 top-2 text-[10px] font-bold uppercase text-[#D95D39]">
          Win Line
        </span>

        {/* Animated Coir Rope & Center Flag */}
        <motion.div
          animate={{
            x: `${ropeOffset * 0.36}%`,
            y: lastPullTeam ? [0, -2, 1, 0] : 0,
          }}
          transition={{ type: 'spring', stiffness: 300, damping: 22 }}
          className="absolute inset-y-0 left-[-35%] right-[-35%] flex items-center"
        >
          {/* Coir Rope Bar */}
          <div
            className="h-4 w-full rounded-full border-2 border-[#5C3A1B] shadow-md"
            style={{
              background:
                'repeating-linear-gradient(45deg, #C7924F, #C7924F 10px, #A97232 10px, #A97232 20px)',
            }}
          />
          {/* Center Knot & Red/Gold Flag */}
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="h-7 w-7 rounded-full border-2 border-[#1E2433] bg-[#E5A93B] shadow-sm" />
            <div className="mx-auto h-8 w-1 bg-[#1E2433]" />
            <div className="mx-auto -mt-8 ml-1 h-5 w-7 rounded-r-md border border-[#1E2433] bg-[#D95D39]" />
          </div>
        </motion.div>

        {/* Bottom Progress Indicator */}
        <div className="absolute bottom-2 left-3 right-3 h-2 rounded-full bg-white/60">
          <div
            className="h-2 w-3 -translate-x-1/2 rounded-full bg-[#1E2433] transition-all duration-100"
            style={{ left: `${flagPercent}%`, position: 'relative' }}
          />
        </div>
      </div>

      <p className="text-center font-hand text-base font-bold text-[#1E2433]/80 sm:text-lg">
        {ropeOffset < -15
          ? '🌿 ടീം വാഴയില കയർ വലിച്ചെടുക്കുന്നു!'
          : ropeOffset > 15
            ? '🧱 ടീം ചെങ്കല്ല് മുന്നേറുന്നു!'
            : '⚡ ഒപ്പത്തിനൊപ്പമുള്ള പോരാട്ടം!'}
      </p>
    </div>
  );
}
