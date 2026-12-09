import React, { useMemo } from 'react';
import { SunMedallionIcon } from './BotanicalIcons';
import type { PlayerScoreSummary } from '../hooks/useSharedGameStats';
import type { Invitation } from '../types';

interface SharedScoreboardProps {
  invitation: Invitation;
  currentUid: string;
  getPlayerSummary: (uid: string | null) => PlayerScoreSummary;
  loading: boolean;
  livePendingPoints?: number;
}

interface PlayerCardData extends PlayerScoreSummary {
  uid: string | null;
  name: string;
  roleLabel: string;
}

export const SharedScoreboard: React.FC<SharedScoreboardProps> = ({
  invitation,
  currentUid,
  getPlayerSummary,
  loading,
  livePendingPoints = 0,
}) => {
  const { organizerStats, guestStats, leaderText } = useMemo(() => {
    const orgBase = getPlayerSummary(invitation.organizerId);
    const guestBase = getPlayerSummary(invitation.invitedUserId);

    const orgExtra = invitation.organizerId === currentUid ? livePendingPoints : 0;
    const guestExtra = invitation.invitedUserId === currentUid ? livePendingPoints : 0;

    const org: PlayerCardData = {
      uid: invitation.organizerId,
      name: invitation.organizerName || 'Organizador',
      roleLabel: 'Organizador',
      ...orgBase,
      totalPoints: orgBase.totalPoints + orgExtra,
    };

    const guest: PlayerCardData = {
      uid: invitation.invitedUserId,
      name: invitation.invitedName || 'Invitada',
      roleLabel: 'Invitada',
      ...guestBase,
      totalPoints: guestBase.totalPoints + guestExtra,
    };

    const anyPoints = org.totalPoints > 0 || guest.totalPoints > 0 || org.catchRounds > 0 || guest.catchRounds > 0 || org.bloomsCount > 0 || guest.bloomsCount > 0;

    let summary = 'Completen una partida para iniciar el marcador';
    if (anyPoints) {
      if (org.totalPoints > guest.totalPoints) {
        summary = `Lidera ${org.name} con ${org.totalPoints} pts`;
      } else if (guest.totalPoints > org.totalPoints) {
        summary = `Lidera ${guest.name} con ${guest.totalPoints} pts`;
      } else {
        summary = `Empate actual · ${org.totalPoints} pts cada uno`;
      }
    }

    return { organizerStats: org, guestStats: guest, leaderText: summary };
  }, [invitation, currentUid, getPlayerSummary, livePendingPoints]);

  const players = [organizerStats, guestStats];
  const hasTie = organizerStats.totalPoints === guestStats.totalPoints;

  return (
    <section
      aria-label="Marcador compartido"
      className="max-w-lg mx-auto mt-8 pt-7 border-t border-[#29252E]/10"
    >
      <div className="flex items-center justify-between gap-4 mb-4 px-1">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#29252E]/50">
            Puntaje general acumulado
          </p>
          <h3 className="font-editorial text-2xl font-semibold text-[#29252E] mt-0.5">
            Marcador entre ambos
          </h3>
        </div>
        <span className="p-2.5 rounded-2xl bg-[#F8E8A8]/70 text-[#29252E] shrink-0">
          <SunMedallionIcon className="w-4 h-4" />
        </span>
      </div>

      <p className="text-xs text-[#29252E]/70 mb-4 px-1">
        {loading ? 'Cargando puntuaciones…' : leaderText}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {players.map((player) => {
          const isLeader =
            !hasTie &&
            player.uid !== null &&
            player.totalPoints >= organizerStats.totalPoints &&
            player.totalPoints >= guestStats.totalPoints;
          const isCurrentUser = player.uid === currentUid;

          return (
            <div
              key={player.roleLabel}
              className={`rounded-3xl p-4 sm:p-5 border transition ${
                isLeader
                  ? 'bg-[#F8E8A8]/35 border-[#29252E]/15'
                  : 'bg-white/70 border-[#29252E]/10'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-[#29252E] truncate min-w-0">
                  {player.uid ? player.name : 'Por vincular'}
                </p>
                <span className="text-[11px] text-[#29252E]/50 whitespace-nowrap shrink-0">
                  {player.roleLabel}
                  {isCurrentUser ? ' · Tú' : ''}
                </span>
              </div>

              <div className="mt-2.5 sm:mt-3 flex items-baseline gap-1.5">
                <span className="font-editorial text-3xl font-semibold text-[#29252E] tabular-nums">
                  {player.totalPoints}
                </span>
                <span className="text-xs text-[#29252E]/60">pts generales</span>
              </div>

              <div className="mt-3 pt-3 border-t border-[#29252E]/8 space-y-1.5 text-xs text-[#29252E]/70 tabular-nums">
                <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                  <span>Atrapa girasoles</span>
                  <span className="font-medium text-[#29252E]">
                    {player.atrapaPoints} pts · récord {player.bestCatch}
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                  <span>Riega el jardín</span>
                  <span className="font-medium text-[#29252E]">
                    {player.riegaPoints + player.florecerPoints} pts
                  </span>
                </div>
                <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                  <span>Mariposas viajeras</span>
                  <span className="font-medium text-[#29252E]">{player.mariposasPoints} pts</span>
                </div>
                <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                  <span>El camino del sol</span>
                  <span className="font-medium text-[#29252E]">{player.caminoPoints} pts</span>
                </div>
                <div className="flex flex-wrap justify-between gap-x-2 gap-y-0.5">
                  <span>Recuerdos de girasol</span>
                  <span className="font-medium text-[#29252E]">{player.recuerdosPoints} pts</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
