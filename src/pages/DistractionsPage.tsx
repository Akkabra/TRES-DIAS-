import React, { useCallback, useState } from 'react';
import type { User } from 'firebase/auth';
import { BreezeCurvesIcon } from '../components/BotanicalIcons';
import { SharedScoreboard } from '../components/SharedScoreboard';
import { AtrapaGirasoles } from '../games/AtrapaGirasoles';
import { ElCaminoDelSol } from '../games/ElCaminoDelSol';
import { MariposasViajeras } from '../games/MariposasViajeras';
import { RecuerdosDeGirasol } from '../games/RecuerdosDeGirasol';
import { RiegaElJardin } from '../games/RiegaElJardin';
import { GAME_LABELS, pickRandomActiveGame } from '../games/gameEngines';
import { useSharedGameStats } from '../hooks/useSharedGameStats';
import type { ActiveGameName, Invitation } from '../types';

interface DistractionsPageProps {
  user: User;
  invitation: Invitation;
}

export const DistractionsPage: React.FC<DistractionsPageProps> = ({ user, invitation }) => {
  const [selectedGame, setSelectedGame] = useState<ActiveGameName>(() => pickRandomActiveGame());
  const [livePendingPoints, setLivePendingPoints] = useState(0);

  const { getPlayerSummary, loading } = useSharedGameStats(invitation.invitationId);
  const myCommittedTotal = getPlayerSummary(user.uid).totalPoints;

  const handlePendingPointsChange = useCallback((pending: number) => {
    setLivePendingPoints(pending);
  }, []);

  const pickRandomOther = () => {
    const next = pickRandomActiveGame(selectedGame);
    setLivePendingPoints(0);
    setSelectedGame(next);
  };

  return (
    <section className="py-1 sm:py-2">
      <div className="max-w-lg mx-auto mb-3.5 sm:mb-5 flex items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#29252E]/55 whitespace-nowrap">
            Distracciones · Al azar
          </p>
          <p className="text-[11px] text-[#29252E]/50 truncate">
            {GAME_LABELS[selectedGame].subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={pickRandomOther}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#29252E] bg-[#F8E8A8]/75 hover:bg-[#F8E8A8] rounded-xl border border-[#29252E]/10 transition py-2 px-3 min-h-[40px] whitespace-nowrap shrink-0"
        >
          <BreezeCurvesIcon className="w-3.5 h-3.5 shrink-0" />
          <span>Otro juego al azar</span>
        </button>
      </div>

      {selectedGame === 'atrapa_girasoles' && (
        <AtrapaGirasoles
          user={user}
          invitationId={invitation.invitationId}
          committedTotalPoints={myCommittedTotal}
          onPendingPointsChange={handlePendingPointsChange}
        />
      )}
      {selectedGame === 'riega_jardin' && (
        <RiegaElJardin
          user={user}
          invitationId={invitation.invitationId}
          committedTotalPoints={myCommittedTotal}
          onPendingPointsChange={handlePendingPointsChange}
        />
      )}
      {selectedGame === 'mariposas_viajeras' && (
        <MariposasViajeras
          user={user}
          invitationId={invitation.invitationId}
          committedTotalPoints={myCommittedTotal}
          onPendingPointsChange={handlePendingPointsChange}
        />
      )}
      {selectedGame === 'camino_del_sol' && (
        <ElCaminoDelSol
          user={user}
          invitationId={invitation.invitationId}
          committedTotalPoints={myCommittedTotal}
          onPendingPointsChange={handlePendingPointsChange}
        />
      )}
      {selectedGame === 'recuerdos_girasol' && (
        <RecuerdosDeGirasol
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
