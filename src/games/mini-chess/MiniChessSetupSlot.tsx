import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostMiniChessPanel } from './components/HostMiniChessPanel';
import { createInitialChessState } from './engine';
import type { ChessGameState, ChessSettings } from './types';

export function MiniChessSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: ChessSettings) => {
    await resetScores();
    await mutateRoomState<ChessGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialChessState(ordered, settings),
      };
    });
  };

  return (
    <HostMiniChessPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
