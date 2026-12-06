import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostHandCricketPanel } from './components/HostHandCricketPanel';
import { createInitialHandCricketState } from './engine';
import type { HandCricketGameState, HandCricketSettings } from './types';

export function HandCricketSetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: HandCricketSettings) => {
    await resetScores();
    await mutateRoomState<HandCricketGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialHandCricketState(ordered, settings),
      };
    });
  };

  return (
    <HostHandCricketPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
