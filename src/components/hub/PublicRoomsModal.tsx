import { X } from 'lucide-react';
import { PublicRoomsBoard } from './PublicRoomsBoard';

interface PublicRoomsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJoinPublicRoom: (roomCode: string) => void;
  onQuick1v1Match: () => void;
}

export function PublicRoomsModal({
  isOpen,
  onClose,
  onJoinPublicRoom,
  onQuick1v1Match,
}: PublicRoomsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/60 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        className="relative max-h-[88dvh] w-full max-w-4xl overflow-y-auto rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Public Rooms"
          className="absolute right-3.5 top-3.5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#1E2433] bg-[#FFFDF8] text-[#1E2433] shadow-xs hover:bg-[#FAF7F0]"
        >
          <X className="h-4 w-4" />
        </button>

        <PublicRoomsBoard
          onJoinPublicRoom={(code) => {
            onClose();
            onJoinPublicRoom(code);
          }}
          onQuick1v1Match={() => {
            onClose();
            onQuick1v1Match();
          }}
        />
      </div>
    </div>
  );
}
