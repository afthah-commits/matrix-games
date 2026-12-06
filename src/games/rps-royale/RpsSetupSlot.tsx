import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostRpsPanel } from './components/HostRpsPanel';
import { createInitialRpsState } from './engine';
import type { RpsGameState, RpsSettings } from './types';

export function RpsSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: RpsSettings) => {
    await resetScores();
    await mutateRoomState<RpsGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialRpsState(ordered, settings),
      };
    });
  };

  return (
    <HostRpsPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
