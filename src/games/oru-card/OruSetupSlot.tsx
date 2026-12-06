import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostOruPanel } from './components/HostOruPanel';
import { createInitialOruState } from './engine';
import type { OruCardGameState, OruCardSettings } from './types';

export function OruSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: OruCardSettings) => {
    await resetScores();
    await mutateRoomState<OruCardGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialOruState(ordered, settings),
      };
    });
  };

  return (
    <HostOruPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
