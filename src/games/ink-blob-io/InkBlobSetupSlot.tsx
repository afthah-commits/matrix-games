import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostInkBlobPanel } from './components/HostInkBlobPanel';
import { createInitialInkBlobState } from './engine';
import type { InkBlobGameState, InkBlobSettings } from './types';

export function InkBlobSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: InkBlobSettings) => {
    await resetScores();
    await mutateRoomState<InkBlobGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialInkBlobState(ordered, settings),
      };
    });
  };

  return (
    <HostInkBlobPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
