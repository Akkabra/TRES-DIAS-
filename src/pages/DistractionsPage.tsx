import React, { useCallback, useState } from 'react';
import type { User } from 'firebase/auth';
import { Shuffle } from 'lucide-react';
import { SharedScoreboard } from '../components/SharedScoreboard';
import { AtrapaGirasoles } from '../games/AtrapaGirasoles';
import { HazFlorecer } from '../games/HazFlorecer';
import { useSharedGameStats } from '../hooks/useSharedGameStats';
import type { GameName, Invitation } from '../types';

interface DistractionsPageProps {
  user: User;
  invitation: Invitation;
}

export const DistractionsPage: React.FC<DistractionsPageProps> = ({ user, invitation }) => {
  const [selectedGame, setSelectedGame] = useState<GameName>(() =>
    Math.random() < 0.5 ? 'atrapa_girasoles' : 'haz_florecer'
  );
  const [livePendingPoints, setLivePendingPoints] = useState(0);

  const { getPlayerSummary, loading } = useSharedGameStats(invitation.invitationId);
  const myCommittedTotal = getPlayerSummary(user.uid).totalPoints;

  const handlePendingPointsChange = useCallback((pending: number) => {
    setLivePendingPoints(pending);
  }, []);

  const toggleOtherGame = () => {
    setSelectedGame((prev) =>
      prev === 'atrapa_girasoles' ? 'haz_florecer' : 'atrapa_girasoles'
    );
  };

  return (
    <section className="py-1 sm:py-2">
      <div className="max-w-lg mx-auto mb-3.5 sm:mb-5 flex items-center justify-between gap-2 px-1">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#29252E]/55 whitespace-nowrap">
          Distracciones
        </p>

        <button
          type="button"
          onClick={toggleOtherGame}
          className="inline-flex items-center gap-1.5 text-xs text-[#29252E]/70 hover:text-[#29252E] underline underline-offset-4 decoration-[#29252E]/25 transition py-1.5 px-2 min-h-[40px] whitespace-nowrap shrink-0"
        >
          <Shuffle className="w-3.5 h-3.5 shrink-0" />
          <span>
            {selectedGame === 'atrapa_girasoles' ? 'Probar Haz florecer' : 'Probar Atrapa girasoles'}
          </span>
        </button>
      </div>

      {selectedGame === 'atrapa_girasoles' ? (
        <AtrapaGirasoles
          user={user}
          invitationId={invitation.invitationId}
          committedTotalPoints={myCommittedTotal}
          onPendingPointsChange={handlePendingPointsChange}
        />
      ) : (
        <HazFlorecer
          user={user}
          invitationId={invitation.invitationId}
          committedTotalPoints={myCommittedTotal}
          onPendingPointsChange={handlePendingPointsChange}
        />
      )}

      <SharedScoreboard
        invitation={invitation}
        currentUid={user.uid}
        getPlayerSummary={getPlayerSummary}
        loading={loading}
        livePendingPoints={livePendingPoints}
      />
    </section>
  );
};
