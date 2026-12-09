import confetti from 'canvas-confetti';
import { Delete, MessageSquare, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BoardThemeButton } from '../../components/room/BoardThemeButton';
import { MiniChat } from '../../components/room/MiniChat';
import { ReactionBar } from '../../components/room/ReactionBar';
import { ScoreboardDrawer } from '../../components/room/ScoreboardDrawer';
import { useRoom } from '../../context/RoomContext';
import { getBotThinkDelayMs } from '../../utils/botPacing';
import { useSound } from '../../context/SoundContext';
import type { GameComponentProps } from '../../types/hub';
import type { Player } from '../../types/room';
import { useBoardTheme } from '../../utils/boardThemes';
import { FinalPodium } from '../kallanum-policeum/components/FinalPodium';
import {
  createWordleRoundState,
  pickBotWordleGuess,
  submitWordleGuess,
} from './engine';
import type { WordleGameState, WordleLetterStatus } from './types';

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'DEL'],
];

const STATUS_CLASS: Record<WordleLetterStatus, string> = {
  correct: 'border-[#2E6F40] bg-[#2E6F40] text-white',
  present: 'border-[#D99B26] bg-[#D99B26] text-white',
  absent: 'border-[#64748B] bg-[#64748B] text-white',
};

export function WordleDuelGame(_props: GameComponentProps) {
  const { room, playersList, profile, isHost, mutateRoomState } = useRoom();
  const { sound } = useSound();
  const { themeId, theme, cycleTheme } = useBoardTheme();

  const gameState = room?.gameState as WordleGameState | null | undefined;
  const [draft, setDraft] = useState('');
  const [wordToast, setWordToast] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const playerMap = useMemo(() => {
    const map: Record<string, Player> = {};
    playersList.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [playersList]);

  const phase = gameState?.phase ?? null;
  const iFinished = Boolean((gameState?.finishedPlayers || {})[profile.id]);

  const syncScoresToRoom = useCallback(
    (currPlayers: Record<string, Player>, scores: Record<string, number>) => {
      const updated = { ...currPlayers };
      for (const [pid, sc] of Object.entries(scores)) {
        if (updated[pid]) {
          updated[pid] = { ...updated[pid], score: sc };
        }
      }
      return updated;
    },
    []
  );

  useEffect(() => {
    if (phase === 'podium') {
      sound.playFanfare();
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
    }
  }, [phase, sound]);

  const botPendingIds = useMemo(() => {
    if (!gameState || gameState.phase !== 'playing') return [];
    const finishedMap = gameState.finishedPlayers || {};
    return (gameState.playerOrder || []).filter(
      (pid) => playerMap[pid]?.isBot && !finishedMap[pid]
    );
  }, [gameState, playerMap]);

  useEffect(() => {
    if (!isHost || phase !== 'playing' || botPendingIds.length === 0) return;
    const targetBotId = botPendingIds[0];
    const botIdx = gameState?.playerOrder.indexOf(targetBotId) ?? 0;
    const timer = window.setTimeout(() => {
      void mutateRoomState<WordleGameState>((curr) => {
        let gs = curr.gameState;
        if (!gs || gs.phase !== 'playing') return null;
        if (gs.finishedPlayers[targetBotId]) return null;
        const word = pickBotWordleGuess(gs, targetBotId);
        const bName = curr.players?.[targetBotId]?.name ?? 'Bot';
        const next = submitWordleGuess(gs, targetBotId, word, bName);
        if (!next) return null;
        gs = next;
        return {
          ...curr,
          players: syncScoresToRoom(curr.players, gs.scores),
          gameState: gs,
        };
      });
    }, getBotThinkDelayMs(Math.max(0, botIdx)));
    return () => window.clearTimeout(timer);
  }, [isHost, phase, botPendingIds, gameState?.playerOrder, mutateRoomState, syncScoresToRoom]);

  const handleKey = useCallback(
    async (key: string) => {
      if (phase !== 'playing' || iFinished) return;
      if (key === 'DEL' || key === 'BACKSPACE') {
        sound.playPop();
        setDraft((prev) => prev.slice(0, -1));
        return;
      }
      if (key === 'ENTER') {
        if (draft.length !== 5) {
          sound.playTick();
          navigator.vibrate?.(40);
          setWordToast('5 അക്ഷരങ്ങൾ നൽകൂ!');
          return;
        }
        const word = draft;
        setDraft('');
        setWordToast('');
        const res = await mutateRoomState<WordleGameState>((curr) => {
          const gs = curr.gameState;
          if (!gs) return null;
          const nextGs = submitWordleGuess(gs, profile.id, word, profile.name);
          if (!nextGs) return null;
          return {
            ...curr,
            players: syncScoresToRoom(curr.players, nextGs.scores),
            gameState: nextGs,
          };
        });
        if (res?.gameState?.solvedBy?.[profile.id]) {
          sound.playCatchSuccess();
          navigator.vibrate?.(35);
          setWordToast('ശരിയാക്കി! 🟩🎉');
        } else {
          sound.playPaperRustle();
          navigator.vibrate?.(25);
        }
        return;
      }
      if (/^[A-Z]$/.test(key) && draft.length < 5) {
        sound.playPop();
        navigator.vibrate?.(10);
        setWordToast('');
        setDraft((prev) => prev + key);
      }
    },
    [draft, iFinished, mutateRoomState, phase, profile.id, profile.name, sound, syncScoresToRoom]
  );

  useEffect(() => {
    if (phase !== 'playing' || iFinished) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter') void handleKey('ENTER');
      else if (e.key === 'Backspace') void handleKey('DEL');
      else if (/^[a-zA-Z]$/.test(e.key)) void handleKey(e.key.toUpperCase());
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, iFinished, handleKey]);

  const handleNextRound = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    setDraft('');
    await mutateRoomState<WordleGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        gameState: createWordleRoundState(
          ordered,
          gs.settings,
          gs.roundNumber + 1,
          gs.scores,
          gs.usedWords
        ),
      };
    });
  };

  const handlePlayAgain = async () => {
    if (!isHost || !gameState) return;
    sound.playPaperRustle();
    setDraft('');
    await mutateRoomState<WordleGameState>((curr) => {
      const gs = curr.gameState;
      if (!gs) return null;
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      return {
        ...curr,
        players: syncScoresToRoom(curr.players, {}),
        gameState: createWordleRoundState(ordered, gs.settings, 1, {}, []),
      };
    });
  };

  const handleBackToLobby = async () => {
    if (!isHost) return;
    await mutateRoomState((curr) => ({
      ...curr,
      status: 'lobby',
      gameState: null,
    }));
  };

  const myRows = useMemo(
    () => (gameState ? (gameState.guesses || {})[profile.id] || [] : []),
    [gameState, profile.id]
  );

  const keyStates = useMemo(() => {
    const map: Record<string, WordleLetterStatus> = {};
    const rank = { correct: 3, present: 2, absent: 1 };
    for (const row of myRows) {
      row.word.split('').forEach((ch, idx) => {
        const st = row.statuses[idx];
        const prev = map[ch];
        if (!prev || rank[st] > rank[prev]) {
          map[ch] = st;
        }
      });
    }
    return map;
  }, [myRows]);

  if (!room || !gameState) return null;

  if (gameState.phase === 'podium') {
    return (
      <div className="mx-auto max-w-4xl px-3 py-4 sm:px-4">
        <FinalPodium
          playersList={playersList}
          isHost={isHost}
          onPlayAgain={handlePlayAgain}
          onBackToLobby={handleBackToLobby}
        />
      </div>
    );
  }

  const guessesMap = gameState.guesses || {};
  const solvedMap = gameState.solvedBy || {};
  const playerOrder = gameState.playerOrder || [];

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-2.5 py-2 sm:gap-3 sm:px-4 sm:py-3">
      <div className="paper-card flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="shrink-0 rounded-lg bg-[#E8F3EB] px-2 py-0.5 text-[11px] font-extrabold text-[#2E6F40] sm:text-xs">
            വാക്ക് {gameState.roundNumber}/{gameState.settings.rounds}
          </span>
          <span className="truncate text-xs font-bold text-[#1E3A5F]">
            {wordToast || gameState.lastAction}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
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
            onClick={() => setDrawerOpen((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#E2DCD0] bg-white px-2 py-1 text-xs font-bold text-[#1E3A5F] lg:hidden"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            ചാറ്റ്
          </button>
          {isHost && (
            <button
              type="button"
              onClick={handleBackToLobby}
              className="min-h-[36px] rounded-xl border border-[#E2DCD0] bg-white px-2.5 py-1 text-xs font-bold text-[#64748B]"
            >
              Lobby
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 lg:grid-cols-12 lg:gap-3">
        <div className="flex flex-col gap-2 lg:col-span-8">
          {/* Rival Color Minimaps */}
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {playerOrder
              .filter((pid) => pid !== profile.id)
              .map((pid) => {
                const pl = playerMap[pid];
                const rows = guessesMap[pid] || [];
                const solved = solvedMap[pid];
                return (
                  <div
                    key={pid}
                    className="flex items-center gap-1.5 rounded-xl border border-[#E2DCD0] bg-white px-2 py-1"
                  >
                    <span className="text-[10px] font-bold text-[#1E3A5F] sm:text-[11px]">
                      {pl?.name.split(' ')[0] ?? 'Rival'}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      {rows.map((r, rIdx) => (
                        <div key={rIdx} className="flex gap-0.5">
                          {(r.statuses || []).map((st, cIdx) => (
                            <span
                              key={cIdx}
                              className={`h-1.5 w-1.5 rounded-[2px] sm:h-2 sm:w-2 ${
                                st === 'correct'
                                  ? 'bg-[#2E6F40]'
                                  : st === 'present'
                                    ? 'bg-[#D99B26]'
                                    : 'bg-slate-300'
                              }`}
                            />
                          ))}
                        </div>
                      ))}
                    </div>
                    {solved && <span className="text-xs">✅</span>}
                  </div>
                );
              })}
          </div>

          {/* 6x5 Wordle Board */}
          <div className="paper-card flex flex-col items-center gap-2.5 p-2.5 sm:gap-4 sm:p-4">
            <div
              data-testid="wordle-board"
              className={`grid w-full max-w-[235px] gap-1 rounded-2xl border-2 p-1.5 sm:max-w-[295px] sm:gap-1.5 sm:p-2 ${theme.boardBg} ${theme.boardBorder}`}
            >
              {Array.from({ length: 6 }).map((_, rIdx) => {
                const submitted = myRows[rIdx];
                const isActive = !iFinished && rIdx === myRows.length;
                return (
                  <div key={rIdx} className="grid grid-cols-5 gap-1 sm:gap-1.5">
                    {Array.from({ length: 5 }).map((__, cIdx) => {
                      const ch = submitted
                        ? submitted.word[cIdx]
                        : isActive
                          ? draft[cIdx] ?? ''
                          : '';
                      const st = submitted ? submitted.statuses[cIdx] : null;
                      return (
                        <div
                          key={cIdx}
                          className={`flex aspect-square items-center justify-center rounded-lg border-2 font-display text-base font-black uppercase sm:rounded-xl sm:text-xl ${
                            st
                              ? STATUS_CLASS[st]
                              : ch
                                ? 'border-[#1E3A5F] bg-white text-[#1E3A5F]'
                                : 'border-[#D8D0C2] bg-[#FAF6EE] text-[#1E3A5F]'
                          }`}
                        >
                          {ch}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {gameState.phase === 'roundEnd' ? (
              <div className="w-full space-y-2 rounded-2xl bg-[#F4FAF5] p-3 text-center">
                <p className="text-sm font-extrabold text-[#1E3A5F]">
                  ഉത്തരം: <span className="text-[#2E6F40]">{gameState.secretWord}</span>
                </p>
                {isHost && (
                  <button
                    type="button"
                    onClick={handleNextRound}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[#2E6F40] px-5 py-2 text-xs font-extrabold text-white shadow"
                  >
                    <RotateCcw className="h-4 w-4" /> അടുത്ത വാക്ക്
                  </button>
                )}
              </div>
            ) : (
              <div
                data-testid="wordle-keyboard"
                className="flex w-full flex-col items-center gap-1 sm:gap-1.5"
              >
                {KEYBOARD_ROWS.map((row, rIdx) => (
                  <div key={rIdx} className="flex w-full max-w-[440px] justify-center gap-1">
                    {row.map((k) => {
                      const st = keyStates[k];
                      const wide = k === 'ENTER' || k === 'DEL';
                      return (
                        <button
                          key={k}
                          type="button"
                          data-testid={`wordle-key-${k}`}
                          disabled={iFinished}
                          onClick={() => void handleKey(k)}
                          className={`flex min-h-[38px] touch-manipulation select-none items-center justify-center rounded-lg border text-xs font-extrabold transition active:scale-95 sm:min-h-[46px] ${
                            wide ? 'px-2 text-[10px] sm:px-2.5 sm:text-[11px]' : 'flex-1'
                          } ${
                            st
                              ? STATUS_CLASS[st]
                              : k === 'ENTER'
                                ? 'border-[#2E6F40] bg-[#2E6F40] text-white'
                                : 'border-[#CBD5E1] bg-white text-[#1E3A5F]'
                          }`}
                        >
                          {k === 'DEL' ? <Delete className="h-4 w-4" /> : k}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
          </div>

          <ReactionBar />
        </div>

        <div className={`${drawerOpen ? 'flex' : 'hidden'} flex-col gap-3 lg:col-span-4 lg:flex`}>
          <ScoreboardDrawer />
          <MiniChat compact />
        </div>
      </div>
    </div>
  );
}
