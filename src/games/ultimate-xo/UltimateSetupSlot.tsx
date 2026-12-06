import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostUltimatePanel } from './components/HostUltimatePanel';
import { createInitialUltimateState } from './engine';
import type { UltimateGameState, UltimateSettings } from './types';

export function UltimateSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: UltimateSettings) => {
    await resetScores();
    await mutateRoomState<UltimateGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialUltimateState(ordered, settings),
      };
    });
  };

  return (
    <HostUltimatePanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
