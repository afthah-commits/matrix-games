import confetti from 'canvas-confetti';
import { ArrowLeft, MessageSquare, Shield } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { MiniChat } from '../../components/room/MiniChat';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { useBoardTheme } from '../../utils/boardThemes';
import { getBotRoutineDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import { AshtapadamBoard } from './components/AshtapadamBoard';
import {
  createInitialAshtapadamState,
  getMovableTokenIds,
  moveAshtapadamToken,
  pickAshtapadamBotToken,
  tossCowries,
} from './engine';
import type { AshtapadamGameState } from './types';

export function AshtapadamGame(_props: GameComponentProps) {
  const { room, profile, isHost, mutateRoomState, resetScores } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as AshtapadamGameState | null | undefined;
  const [showDrawer, setShowDrawer] = useState(false);

  const handleToss = useCallback(
    async (actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;
      sound.playCowrieToss();
      navigator.vibrate?.(22);
      await mutateRoomState<AshtapadamGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const nextGs = tossCowries(gs, p.id, p.name);
        return nextGs ? { ...curr, gameState: nextGs } : null;
      });
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  const handleMove = useCallback(
    async (tokenId: number, actor?: Player) => {
      const p = actor ?? room?.players?.[profile.id];
      if (!p) return;

      let captured = false;
      let goal = false;
      let won = false;

      await mutateRoomState<AshtapadamGameState>((curr) => {
        const gs = curr.gameState;
        if (!gs) return null;
        const res = moveAshtapadamToken(gs, p.id, p.name, tokenId);
        if (!res) return null;

        captured = res.captured;
        goal = res.reachedGoal;
        won = res.nextState.phase === 'finished';

        const nextPlayers: Record<string, Player> = { ...curr.players };
        if (won && nextPlayers[p.id]) {
          nextPlayers[p.id] = {
            ...nextPlayers[p.id],
            score: (nextPlayers[p.id].score || 0) + 100,
            roundScores: [...(nextPlayers[p.id].roundScores || []), 100],
          };
        }

        return {
          ...curr,
          players: nextPlayers,
          gameState: res.nextState,
        };
      });

      if (won) {
        sound.playFanfare();
        navigator.vibrate?.([40, 25, 60]);
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      } else if (captured || goal) {
        sound.playBoxClaim();
        navigator.vibrate?.(35);
      } else {
        sound.playPop();
        navigator.vibrate?.(15);
      }
    },
    [mutateRoomState, profile.id, room?.players, sound]
  );

  // Bot turns (executed by Host)
  useEffect(() => {
    if (!isHost || !room || !gameState || gameState.phase === 'finished') return;
    const turnId = gameState.activePlayerIds[gameState.currentTurnIndex];
    const bot = room.players[turnId];
    if (!bot?.isBot) return;

    if (gameState.phase === 'roll') {
      const t = setTimeout(
        () => handleToss(bot),
        getBotRoutineDelayMs(gameState.currentTurnIndex)
      );
      return () => clearTimeout(t);
    }

    if (gameState.phase === 'move') {
      const t = setTimeout(() => {
        const tid = pickAshtapadamBotToken(gameState, bot.id);
        if (tid !== null) handleMove(tid, bot);
      }, getBotRoutineDelayMs(gameState.currentTurnIndex));
      return () => clearTimeout(t);
    }
  }, [gameState, handleMove, handleToss, isHost, room]);

  const handlePlayAgain = useCallback(async () => {
    if (!gameState) return;
    sound.playPaperRustle();
    await resetScores();
    await mutateRoomState<AshtapadamGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialAshtapadamState(ordered, gameState.settings),
      };
    });
  }, [gameState, mutateRoomState, resetScores, sound]);

  const handleBackToLobby = useCallback(async () => {
    sound.playPop();
    await mutateRoomState<AshtapadamGameState>((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  }, [mutateRoomState, sound]);

  if (!room || !gameState) return null;

  const activeTurnId = gameState.activePlayerIds[gameState.currentTurnIndex];
  const isMyTurn = activeTurnId === profile.id;
  const movableIds =
    isMyTurn && gameState.phase === 'move' && gameState.lastRollValue !== null
      ? getMovableTokenIds(gameState, profile.id, gameState.lastRollValue)
      : [];

  const contestants = gameState.activePlayerIds
    .map((id) => room.players[id])
    .filter(Boolean);

  return (
    <div className="space-y-2 sm:space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] px-2.5 py-1.5 shadow-[0_3px_0_rgba(30,36,51,0.08)] sm:px-4 sm:py-2">
        <div className="flex min-w-0 items-center gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-xl border border-[#1E2433]/15 bg-[#FAF7F0] px-2 py-1 text-xs font-bold text-[#1E2433]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Lobby
            </button>
          ) : null}
          <div className="min-w-0">
            <p className="truncate font-display text-xs font-bold text-[#1E2433] sm:text-base">
              അഷ്ടപദം ({gameState.settings.tokensPerPlayer} കരുക്കൾ)
            </p>
            <p className="truncate text-[11px] font-semibold text-[#2E6F40]">
              {gameState.statusBanner}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <BoardThemeButton
            themeId={themeId}
            theme={theme}
            onCycle={() => {
              sound.playPop();
              cycleTheme();
            }}
          />
          <button
            type="button"
            onClick={() => setShowDrawer((v) => !v)}
            className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold lg:hidden ${
              showDrawer
                ? 'border-[#1E2433] bg-[#1E2433] text-white'
                : 'border-[#1E2433]/15 bg-[#FAF7F0] text-[#1E2433]'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
          <span className="hidden items-center gap-1 text-xs font-bold text-[#1D4E89] sm:inline-flex">
            <Shield className="h-3.5 w-3.5" />
            {room.code}
          </span>
        </div>
      </div>

      {gameState.phase === 'finished' ? (
        <FinalPodium
          playersList={contestants}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      ) : (
        <div className="grid min-w-0 gap-4 lg:grid-cols-[1.55fr_0.95fr]">
          <div className="min-w-0 space-y-2 sm:space-y-3.5">
            <div className="grid grid-cols-4 gap-1 sm:gap-2">
              {gameState.activePlayerIds.map((pid) => {
                const p = room.players[pid];
                const meta = gameState.playerMeta[pid];
                if (!p || !meta) return null;
                const finishedCount = (gameState.tokens[pid] || []).filter(
                  (t) => t.step === 24
                ).length;
                const isTurn = pid === activeTurnId;

                return (
                  <div
                    key={pid}
                    className={`flex min-w-0 items-center justify-between gap-1 rounded-xl border-2 px-1.5 py-1 transition sm:rounded-2xl sm:px-3 sm:py-2 ${
                      isTurn
                        ? 'border-[#1E2433] bg-[#FFFDF8] shadow-[0_3px_0_#1E2433]'
                        : 'border-[#1E2433]/15 bg-[#FAF7F0]/80'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-1">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full sm:h-3 sm:w-3"
                        style={{ backgroundColor: meta.colorHex }}
                      />
                      <span className="truncate font-display text-[10px] font-bold text-[#1E2433] sm:text-xs">
                        {p.name}
                      </span>
                    </div>
                    <span className="font-hand shrink-0 text-sm font-bold text-[#2E6F40] sm:text-lg">
                      {finishedCount}/{gameState.settings.tokensPerPlayer}
                    </span>
                  </div>
                );
              })}
            </div>

            <AshtapadamBoard
              gameState={gameState}
              movableTokenIds={movableIds}
              myPlayerId={profile.id}
              themeId={themeId}
              onMoveToken={(tid) => handleMove(tid)}
            />

            {/* Cowrie Shells Toss Control */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#1E2433] bg-[#FFFDF8] p-2.5 shadow-[0_5px_0_#1E2433] sm:rounded-3xl sm:p-4">
              <div className="flex items-center gap-1.5">
                {gameState.cowries.map((up, idx) => (
                  <div
                    key={idx}
                    className={`flex h-9 w-7 items-center justify-center rounded-full border-2 border-[#1E2433] text-sm sm:h-11 sm:w-9 sm:text-lg ${
                      up ? 'bg-[#FFFDF8]' : 'bg-[#D7C7A9]'
                    }`}
                  >
                    {up ? '🐚' : '🟤'}
                  </div>
                ))}
                {gameState.lastRollValue !== null ? (
                  <span className="ml-1 font-display text-base font-bold text-[#D95D39] sm:ml-2 sm:text-lg">
                    {gameState.lastRollValue}
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                data-testid="ashtapadam-toss-btn"
                disabled={!isMyTurn || gameState.phase !== 'roll'}
                onClick={() => handleToss()}
                className="btn-tactile min-h-[46px] flex-1 rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] px-4 font-display text-sm font-bold text-white disabled:opacity-45 sm:min-h-[52px] sm:flex-initial sm:px-5 sm:text-base"
              >
                {gameState.phase === 'move' && isMyTurn
                  ? 'തിളങ്ങുന്ന കരു തൊടൂ!'
                  : isMyTurn
                    ? 'കവടി എറിയാം 🐚'
                    : `${room.players[activeTurnId]?.name}...`}
              </button>
            </div>

            <ReactionBar />
          </div>

          <aside className={`${showDrawer ? 'block' : 'hidden'} min-w-0 space-y-4 lg:block`}>
            <ScoreboardDrawer />
            <MiniChat compact />
          </aside>
        </div>
      )}
    </div>
  );
}
