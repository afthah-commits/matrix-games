import { motion } from 'framer-motion';
import { ArrowRight, Bot, Play, Sparkles, Users } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import type { GameDefinition } from '../../types/hub';
import { getUiText } from '../../utils/i18n';
import { GameThumbnail } from './GameThumbnail';

interface HeroShowcaseProps {
  game: GameDefinition;
  onCreateRoom: (gameId: string) => void;
  onPlayWithAi?: (game: GameDefinition) => void;
  onJoinRoom: () => void;
}

export function HeroShowcase({
  game,
  onCreateRoom,
  onPlayWithAi,
  onJoinRoom,
}: HeroShowcaseProps) {
  const { settings } = useSettings();
  const isMl = settings.language === 'ml';
  const ui = getUiText(settings.language);

  return (
    <section className="relative overflow-hidden rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 shadow-[0_8px_0_#1E2433] sm:p-8 lg:p-10">
      <div className="pointer-events-none absolute inset-0 notebook-grid opacity-70" />

      <div className="pointer-events-none absolute -right-7 top-6 rotate-45 bg-[#E5A93B]/90 px-10 py-1 text-[10px] font-bold uppercase tracking-widest text-[#1E2433] shadow-sm">
        Matrix Flagship
      </div>

      <div className="relative grid items-center gap-8 lg:grid-cols-[1.25fr_0.9fr]">
        <div className="space-y-5">
          <div className="inline-flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2E6F40]/30 bg-[#E8F3EB] px-3 py-1 text-xs font-bold text-[#2E6F40]">
              <Sparkles className="h-3.5 w-3.5" />
              {ui.liveGamesBadge}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-1 text-xs font-semibold text-[#1E2433]/80">
              <Users className="h-3.5 w-3.5 text-[#1D4E89]" />
              {game.minPlayers}–{game.maxPlayers} Players
            </span>
            <span className="font-hand text-lg font-bold text-[#D95D39]">
              &ldquo;Chit Edutho? Kallane Pidicho?&rdquo;
            </span>
          </div>

          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#1E2433] sm:text-4xl lg:text-5xl">
              {isMl ? game.malayalamTitle : game.title}
            </h1>
            <p className="font-ml mt-1 text-lg font-bold text-[#2E6F40] sm:text-xl">
              {isMl ? game.title : game.malayalamTitle}
            </p>
          </div>

          <p className="max-w-xl text-sm leading-relaxed text-[#1E2433]/80 sm:text-base">
            {isMl ? game.malayalamDescription : game.description}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onCreateRoom(game.id)}
              className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-5 py-3 font-display text-sm font-bold text-white hover:bg-[#255b34] sm:text-base"
            >
              <Play className="h-4 w-4 fill-current" />
              {ui.createRoom}
            </button>

            {onPlayWithAi && (
              <button
                type="button"
                onClick={() => onPlayWithAi(game)}
                className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#EEF4FB] px-5 py-3 font-display text-sm font-bold text-[#1D4E89] hover:bg-[#dde9f8] sm:text-base"
              >
                <Bot className="h-4 w-4" />
                {ui.playWithAi}
              </button>
            )}

            <button
              type="button"
              onClick={onJoinRoom}
              className="btn-tactile inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FDF5E2] px-5 py-3 font-display text-sm font-bold text-[#1E2433] hover:bg-[#fae9c3] sm:text-base"
            >
              {ui.joinRoom}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Playful folded chit stack visual */}
        <div className="relative mx-auto flex w-full max-w-sm items-center justify-center py-4">
          <div className="wooden-desk relative flex h-56 w-full items-center justify-center rounded-3xl border-2 border-[#1E2433] p-5 sm:h-64">
            <motion.div
              initial={{ rotate: -9, y: 8 }}
              animate={{ rotate: [-9, -7, -9], y: [8, 4, 8] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="paper-chit paper-chit-crease absolute left-6 top-7 flex h-28 w-24 flex-col items-center justify-center rounded-xl p-2"
            >
              <span className="text-2xl">👑</span>
              <span className="font-hand mt-1 text-lg font-bold text-[#9B6B0D]">Rajavu</span>
              <span className="text-[10px] font-bold text-[#1E2433]/60">1000 pts</span>
            </motion.div>

            <motion.div
              initial={{ rotate: 8, y: -4 }}
              animate={{ rotate: [8, 10, 8], y: [-4, 0, -4] }}
              transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut' }}
              className="paper-chit paper-chit-crease absolute right-6 top-6 flex h-28 w-24 flex-col items-center justify-center rounded-xl p-2"
            >
              <span className="text-2xl">🕵️</span>
              <span className="font-hand mt-1 text-lg font-bold text-[#D95D39]">Kallan</span>
              <span className="text-[10px] font-bold text-[#1E2433]/60">Shh...</span>
            </motion.div>

            <motion.div
              initial={{ rotate: -2 }}
              animate={{ scale: [1, 1.03, 1] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="paper-chit paper-chit-crease relative z-10 mt-14 w-44 overflow-hidden rounded-2xl border-2 border-[#2E6F40] p-1.5 shadow-lg"
            >
              <GameThumbnail
                gameId={game.id}
                accentColor={game.accentColor}
                badgeBg={game.badgeBg}
                icon={game.icon}
              />
              <p className="font-hand mt-1 text-center text-sm font-bold text-[#1D4E89]">
                {game.malayalamTitle}
              </p>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
