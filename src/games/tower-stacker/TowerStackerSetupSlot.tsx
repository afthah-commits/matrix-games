import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostTowerPanel } from './components/HostTowerPanel';
import { createInitialTowerStackerState } from './engine';
import type { TowerStackerGameState, TowerStackerSettings } from './types';

export function TowerStackerSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: TowerStackerSettings) => {
    await resetScores();
    await mutateRoomState<TowerStackerGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialTowerStackerState(ordered, settings),
      };
    });
  };

  return (
    <HostTowerPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
