import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostCarromPanel } from './components/HostCarromPanel';
import { createInitialCarromState } from './engine';
import type { CarromGameState, CarromSettings } from './types';

export function CarromSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: CarromSettings) => {
    await resetScores();
    await mutateRoomState<CarromGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialCarromState(ordered, settings),
      };
    });
  };

  return (
    <HostCarromPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
