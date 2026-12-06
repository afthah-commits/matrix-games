import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostWordSearchPanel } from './components/HostWordSearchPanel';
import { createInitialWordSearchState } from './engine';
import type { WordSearchGameState, WordSearchSettings } from './types';

export function WordSearchSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: WordSearchSettings) => {
    await resetScores();
    await mutateRoomState<WordSearchGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialWordSearchState(ordered, settings),
      };
    });
  };

  return (
    <HostWordSearchPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
