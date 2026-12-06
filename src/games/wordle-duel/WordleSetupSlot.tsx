import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostWordlePanel } from './components/HostWordlePanel';
import { createWordleRoundState } from './engine';
import type { WordleGameState, WordleSettings } from './types';

export function WordleSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: WordleSettings) => {
    await resetScores();
    await mutateRoomState<WordleGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createWordleRoundState(ordered, settings, 1, {}, []),
      };
    });
  };

  return (
    <HostWordlePanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
