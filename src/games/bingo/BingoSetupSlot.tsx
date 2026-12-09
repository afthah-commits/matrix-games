import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostBingoPanel } from './components/HostBingoPanel';
import { createInitialBingoState } from './engine';
import type { BingoGameState, BingoSettings } from './types';

export function BingoSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: BingoSettings) => {
    await resetScores();
    await mutateRoomState<BingoGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialBingoState(ordered, settings),
      };
    });
  };

  return (
    <HostBingoPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
