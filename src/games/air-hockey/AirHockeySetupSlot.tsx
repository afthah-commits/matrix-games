import { useRoom } from '../../context/RoomContext';
import type { Player } from '../../types/room';
import { HostAirHockeyPanel } from './components/HostAirHockeyPanel';
import { createInitialAirHockeyState } from './engine';
import type { AirHockeyGameState, AirHockeySettings } from './types';

export function AirHockeySetupSlot() {
  const { playersList, isHost, mutateRoomState, resetScores } = useRoom();

  const handleStartMatch = async (settings: AirHockeySettings) => {
    await resetScores();
    await mutateRoomState<AirHockeyGameState>((curr) => {
      const ordered = (Object.values(curr.players || {}) as Player[]).sort(
        (a, b) => a.joinedAt - b.joinedAt
      );
      if (ordered.length < 2) return null;
      return {
        ...curr,
        status: 'playing',
        gameState: createInitialAirHockeyState(ordered, settings),
      };
    });
  };

  return (
    <HostAirHockeyPanel
      playerCount={playersList.length}
      isHost={isHost}
      onStartMatch={handleStartMatch}
    />
  );
}
