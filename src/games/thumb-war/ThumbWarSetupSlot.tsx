import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostThumbWarPanel } from './components/HostThumbWarPanel';
import { createInitialThumbWarState } from './engine';
import type { ThumbWarGameState, ThumbWarSettings } from './types';

export function ThumbWarSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: ThumbWarSettings) => {
    await resetScores();
    await mutateRoomState<ThumbWarGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialThumbWarState(ordered, settings),
      };
    });
  };

  return (
    <HostThumbWarPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
