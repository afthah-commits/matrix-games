import { QrCode, X } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

interface QrInviteModalProps {
  isOpen: boolean;
  roomCode: string;
  inviteUrl: string;
  onClose: () => void;
}

export function QrInviteModal({
  isOpen,
  roomCode,
  inviteUrl,
  onClose,
}: QrInviteModalProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    QRCode.toDataURL(inviteUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#1E2433', light: '#FFFDF8' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [inviteUrl, isOpen]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="qr-invite-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xs rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 text-center shadow-[0_8px_0_#1E2433]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-dashed border-[#1E2433]/15 pb-2.5">
          <span className="inline-flex items-center gap-1.5 font-display text-base font-bold text-[#1E2433]">
            <QrCode className="h-4 w-4 text-[#2E6F40]" />
            Scan to Join
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR"
            className="rounded-xl p-1 text-[#1E2433]/60 hover:bg-[#FAF7F0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col items-center">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR code for room ${roomCode}`}
              className="h-48 w-48 rounded-2xl border-2 border-[#1E2433]/15"
            />
          ) : (
            <div className="flex h-48 w-48 items-center justify-center rounded-2xl bg-[#FAF7F0] text-xs font-bold text-[#1E2433]/50">
              Generating QR...
            </div>
          )}
          <p className="mt-3 font-display text-2xl font-bold tracking-[0.16em] text-[#1D4E89]">
            {roomCode}
          </p>
          <p className="mt-1 text-xs font-medium text-[#1E2433]/65">
            കൂട്ടുകാരോട് ഫോൺ ക്യാമറ വഴി സ്കാൻ ചെയ്യാൻ പറയൂ!
          </p>
        </div>
      </div>
    </div>
  );
}
