import { CheckCircle2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { GAMES_REGISTRY, getGameById } from '../../config/gamesRegistry';
import { useRoom } from '../../context/RoomContext';
import { useSound } from '../../context/SoundContext';
import { submitBugReport } from '../../services/communityService';

interface BugReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ISSUE_CHIPS = [
  'സ്ക്രീൻ അനങ്ങുന്നില്ല',
  'പോയിന്റ് തെറ്റാണ്',
  'മറ്റുള്ളവ',
];

export function BugReportModal({ isOpen, onClose }: BugReportModalProps) {
  const { room, profile } = useRoom();
  const { sound } = useSound();

  const [gameId, setGameId] = useState<string>(room?.gameId || 'general');
  const [category, setCategory] = useState<string>(ISSUE_CHIPS[0]);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setGameId(room?.gameId || 'general');
      setSubmitted(false);
    }
  }, [isOpen, room?.gameId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    sound.playPop();
    const g = gameId === 'general' ? null : getGameById(gameId);
    await submitBugReport({
      gameId,
      gameTitle: g ? `${g.title} (${g.malayalamTitle})` : 'General / Home Hub',
      category,
      note,
      reporterName: profile.name,
    });
    setNote('');
    setSubmitted(true);
    setTimeout(() => {
      onClose();
    }, 1100);
  };

  return (
    <div
      data-testid="bug-report-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2433]/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-5 shadow-[0_8px_0_#1E2433]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-dashed border-[#1E2433]/15 pb-3">
          <h2 className="font-display text-lg font-bold text-[#1E2433]">
            🐞 പ്രശ്നം അറിയിക്കാം (Report Issue)
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bug report"
            className="rounded-xl p-1.5 text-[#1E2433]/60 hover:bg-[#FAF7F0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-[#2E6F40]" />
            <p className="font-display mt-2 text-base font-bold text-[#2E6F40]">
              നന്ദി! റിപ്പോർട്ട് ലഭിച്ചു.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="bug-game-select"
                className="block text-xs font-bold text-[#1E2433]/75"
              >
                ഏത് ഗെയിം? (Game)
              </label>
              <select
                id="bug-game-select"
                value={gameId}
                onChange={(e) => setGameId(e.target.value)}
                className="mt-1 min-h-[44px] w-full rounded-xl border-2 border-[#1E2433]/20 bg-[#FAF7F0] px-3 text-sm font-semibold text-[#1E2433] outline-none focus:border-[#2E6F40]"
              >
                <option value="general">General / Home Screen</option>
                {GAMES_REGISTRY.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.malayalamTitle} — {g.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-bold text-[#1E2433]/75">
                പ്രശ്നം (Quick Issue)
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {ISSUE_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      setCategory(chip);
                    }}
                    className={`rounded-full border-2 px-3 py-1 text-xs font-bold transition ${
                      category === chip
                        ? 'border-[#1E2433] bg-[#FCECE7] text-[#D95D39]'
                        : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]/75'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="bug-note-input"
                className="block text-xs font-bold text-[#1E2433]/75"
              >
                ചെറിയ കുറിപ്പ് (Optional Note)
              </label>
              <input
                id="bug-note-input"
                data-testid="bug-note-input"
                type="text"
                maxLength={140}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="എന്താണ് സംഭവിച്ചത്?..."
                className="mt-1 min-h-[44px] w-full rounded-xl border-2 border-[#1E2433]/20 bg-[#FAF7F0] px-3 text-sm font-medium text-[#1E2433] outline-none focus:border-[#2E6F40]"
              />
            </div>

            <button
              type="submit"
              data-testid="bug-submit-btn"
              className="btn-tactile flex min-h-[46px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#D95D39] font-display text-sm font-bold text-white hover:bg-[#bf4e2d]"
            >
              അയയ്ക്കൂ (Send Report)
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
