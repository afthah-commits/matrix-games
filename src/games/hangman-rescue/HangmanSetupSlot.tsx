import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostHangmanPanel } from './components/HostHangmanPanel';
import { createHangmanRoundState } from './engine';
import type { HangmanGameState, HangmanSettings } from './types';

export function HangmanSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: HangmanSettings) => {
    await resetScores();
    await mutateRoomState<HangmanGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createHangmanRoundState(ordered, settings, 1, {}, []),
      };
    });
  };

  return (
    <HostHangmanPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
