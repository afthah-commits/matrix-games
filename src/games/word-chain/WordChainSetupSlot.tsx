import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostWordChainPanel } from './components/HostWordChainPanel';
import { createInitialWordChainState } from './engine';
import type { WordChainGameState, WordChainSettings } from './types';

export function WordChainSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: WordChainSettings) => {
    await resetScores();
    await mutateRoomState<WordChainGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialWordChainState(ordered, settings),
      };
    });
  };

  return (
    <HostWordChainPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
