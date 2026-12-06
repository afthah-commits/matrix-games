import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, X } from 'lucide-react';
import { useRoom } from '../../context/RoomContext';

/**
 * Floating notification banner that auto-dismisses after 2.5s (managed in RoomContext).
 */
export function RoomToast() {
  const { error, clearError } = useRoom();

  return (
    <div className="pointer-events-none fixed left-1/2 top-16 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2">
      <AnimatePresence>
        {error ? (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-auto flex items-center justify-between gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FCECE7] px-3.5 py-2.5 text-xs font-bold text-[#A63A1B] shadow-[0_4px_0_#1E2433]"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#D95D39]" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={clearError}
              aria-label="Dismiss notification"
              className="rounded-lg p-1 text-[#A63A1B]/70 hover:bg-black/5 hover:text-[#A63A1B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
