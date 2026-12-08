import { ArrowRight, Check, X } from 'lucide-react';
import { useSound } from '../../../context/SoundContext';
import type { Player } from '../../../types/room';
import { getAvatarMeta } from '../../../utils/avatars';
import { computeNpatScores, isValidWordForLetter } from '../engine';
import type { NpatCategoryKey, NpatGameState } from '../types';
import { NPAT_CATEGORIES } from '../wordBank';

interface NpatReviewSheetProps {
  gameState: NpatGameState;
  players: Record<string, Player>;
  playersList: Player[];
  isHost: boolean;
  onToggleValid: (playerId: string, category: NpatCategoryKey, nextValid: boolean) => void;
  onConfirmNext: () => void;
}

export function NpatReviewSheet({
  gameState,
  players,
  playersList,
  isHost,
  onToggleValid,
  onConfirmNext,
}: NpatReviewSheetProps) {
  const { sound } = useSound();
  const outcome = computeNpatScores(gameState, players || {});
  const totalRounds = gameState.settings?.totalRounds ?? 5;
  const isFinalRound = gameState.roundNumber >= totalRounds;

  return (
    <div className="space-y-4">
      <div className="notebook-paper rounded-2xl border-2 border-[#1E2433] p-3 shadow-[0_5px_0_rgba(30,36,51,0.14)] sm:rounded-3xl sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 pl-6 sm:mb-4 sm:pl-10">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#1D4E89]">
              റൗണ്ട് {gameState.roundNumber} &bull; അക്ഷരം &ldquo;{gameState.currentLetter}&rdquo;
            </span>
            <h3 className="font-display text-lg font-bold text-[#1E2433] sm:text-2xl">
              നോട്ട്ബുക്ക് പരിശോധന &bull; Notebook Comparison
            </h3>
            <p className="text-[11px] text-[#1E2433]/65">
              Unique = 10 &bull; Shared = 5 &bull; വാക്കിൽ തൊട്ട് തിരുത്താം
            </p>
          </div>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#FDF5E2] font-display text-2xl font-bold text-[#D95D39]">
            {gameState.currentLetter}
          </span>
        </div>

        <div className="space-y-2.5 pl-6 sm:space-y-3 sm:pl-10">
          {playersList.map((player) => {
            const avatar = getAvatarMeta(player.avatar);
            const sub = gameState.submissions?.[player.id]?.answers;
            const roundPts = outcome.awardedPoints?.[player.id] ?? 0;

            return (
              <div
                key={player.id}
                className="rounded-2xl border-2 border-[#1E2433]/15 bg-[#FFFDF8]/95 p-3.5"
              >
                <div className="mb-2.5 flex items-center justify-between border-b border-dashed border-[#1E2433]/15 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{avatar.emoji}</span>
                    <span className="font-display text-base font-bold text-[#1E2433]">
                      {player.name}
                    </span>
                  </div>
                  <span className="font-hand text-xl font-bold text-[#2E6F40]">
                    +{roundPts} pts
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {NPAT_CATEGORIES.map((cat) => {
                    const rawVal = sub?.[cat.key];
                    const word = typeof rawVal === 'string' ? rawVal.trim() : '';
                    const pts = outcome.cellScores?.[player.id]?.[cat.key] ?? 0;
                    const overrideKey = `${player.id}:${cat.key}`;
                    const override = gameState.peerOverrides?.[overrideKey];
                    const autoValid = isValidWordForLetter(
                      word,
                      gameState.currentLetter || 'A',
                      gameState.settings?.scriptMode ?? 'english',
                      cat.key,
                      gameState.onlineValidated
                    );
                    const currentlyValid =
                      override !== undefined ? override && word.length > 0 : autoValid;

                    return (
                      <button
                        key={cat.key}
                        type="button"
                        disabled={!word}
                        onClick={() => {
                          if (!word) return;
                          sound.playPop();
                          onToggleValid(player.id, cat.key, !currentlyValid);
                        }}
                        className={`flex min-h-[54px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                          !word
                            ? 'cursor-default border-[#1E2433]/10 bg-[#FAF7F0]/60 opacity-60'
                            : currentlyValid
                              ? pts === 10
                                ? 'border-[#2E6F40]/40 bg-[#E8F3EB]/70 hover:bg-[#E8F3EB]'
                                : 'border-[#E5A93B]/60 bg-[#FDF5E2]/80 hover:bg-[#FDF5E2]'
                              : 'border-[#D95D39]/40 bg-[#FCECE7]/75 hover:bg-[#FCECE7]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E2433]/55">
                            {cat.emoji} {cat.label}
                          </p>
                          <p className="truncate font-hand text-lg font-bold text-[#1E2433]">
                            {word || '—'}
                          </p>
                          {word && !currentlyValid ? (
                            <p className="mt-0.5 text-[10px] font-bold text-[#D95D39]">
                              Not a valid {cat.label}
                            </p>
                          ) : null}
                        </div>

                        {word ? (
                          <div className="flex shrink-0 items-center gap-1">
                            {currentlyValid ? (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-bold text-[#2E6F40]">
                                <Check className="h-3 w-3" />
                                {pts}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-white/85 px-2 py-0.5 text-[11px] font-bold text-[#D95D39]">
                                <X className="h-3 w-3" />
                                0
                              </span>
                            )}
                          </div>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        {isHost ? (
          <button
            type="button"
            onClick={onConfirmNext}
            className="btn-tactile inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-6 py-3.5 font-display text-base font-bold text-white hover:bg-[#255b34] sm:w-auto"
          >
            {isFinalRound ? 'സ്കോർ സീൽ ചെയ്യാം 🏆 (Open Podium)' : 'അടുത്ത അക്ഷരം → (Confirm & Next)'}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <div className="w-full rounded-2xl border border-[#1D4E89]/25 bg-[#E7F0FA] px-4 py-3 text-center text-xs font-bold text-[#1D4E89]">
            Review words with the room — Host will advance to {isFinalRound ? 'the Podium' : 'Next Round'}!
          </div>
        )}
      </div>
    </div>
  );
}
