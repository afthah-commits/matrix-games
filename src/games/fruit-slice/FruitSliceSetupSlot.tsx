import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostFruitSlicePanel } from './components/HostFruitSlicePanel';
import { createInitialFruitSliceState } from './engine';
import type { FruitSliceGameState, FruitSliceSettings } from './types';

export function FruitSliceSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: FruitSliceSettings) => {
    await resetScores();
    await mutateRoomState<FruitSliceGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialFruitSliceState(ordered, settings),
      };
    });
  };

  return (
    <HostFruitSlicePanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
