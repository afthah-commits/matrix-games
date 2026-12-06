import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostMinesweeperPanel } from './components/HostMinesweeperPanel';
import { createInitialMinesweeperState } from './engine';
import type { MinesweeperGameState, MinesweeperSettings } from './types';

export function MinesweeperSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: MinesweeperSettings) => {
    await resetScores();
    await mutateRoomState<MinesweeperGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialMinesweeperState(ordered, settings),
      };
    });
  };

  return (
    <HostMinesweeperPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
