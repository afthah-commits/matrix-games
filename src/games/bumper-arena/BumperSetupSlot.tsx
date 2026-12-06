import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostBumperPanel } from './components/HostBumperPanel';
import { createInitialBumperState } from './engine';
import type { BumperGameState, BumperSettings } from './types';

export function BumperSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: BumperSettings) => {
    await resetScores();
    await mutateRoomState<BumperGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialBumperState(ordered, settings),
      };
    });
  };

  return (
    <HostBumperPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
