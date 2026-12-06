import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostLaneRunnerPanel } from './components/HostLaneRunnerPanel';
import { createInitialLaneRunnerState } from './engine';
import type { LaneRunnerGameState, LaneRunnerSettings } from './types';

export function LaneRunnerSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: LaneRunnerSettings) => {
    await resetScores();
    await mutateRoomState<LaneRunnerGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialLaneRunnerState(ordered, settings),
      };
    });
  };

  return (
    <HostLaneRunnerPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
