import { useEffect, useState } from 'react';
import { collection, getDocs, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase/config';
import { OperationType, handleFirestoreError } from '../firebase/errorHandler';
import type { GameResult, PlayerGameStats } from '../types';

export interface PlayerScoreSummary {
  totalPoints: number;
  atrapaPoints: number;
  florecerPoints: number;
  riegaPoints: number;
  mariposasPoints: number;
  caminoPoints: number;
  recuerdosPoints: number;
  bestCatch: number;
  catchRounds: number;
  bloomsCount: number;
}

const EMPTY_SUMMARY: PlayerScoreSummary = {
  totalPoints: 0,
  atrapaPoints: 0,
  florecerPoints: 0,
  riegaPoints: 0,
  mariposasPoints: 0,
  caminoPoints: 0,
  recuerdosPoints: 0,
  bestCatch: 0,
  catchRounds: 0,
  bloomsCount: 0,
};

export function useSharedGameStats(invitationId: string) {
  const [statsByUid, setStatsByUid] = useState<Record<string, PlayerScoreSummary>>({});
  const [legacyByUid, setLegacyByUid] = useState<Record<string, PlayerScoreSummary>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    let cancelled = false;

    const statsQuery = query(
      collection(db, 'invitations', invitationId, 'stats'),
      limit(4)
    );

    const unsubscribe = onSnapshot(
      statsQuery,
      (snap) => {
        const next: Record<string, PlayerScoreSummary> = {};
        for (const d of snap.docs) {
          const data = d.data() as PlayerGameStats;
          next[data.userId] = {
            totalPoints: data.totalPoints,
            atrapaPoints: data.atrapaPoints,
            florecerPoints: data.florecerPoints,
            riegaPoints: data.riegaPoints ?? 0,
            mariposasPoints: data.mariposasPoints ?? 0,
            caminoPoints: data.caminoPoints ?? 0,
            recuerdosPoints: data.recuerdosPoints ?? 0,
            bestCatch: data.bestCatch,
            catchRounds: data.catchRounds,
            bloomsCount: data.bloomsCount,
          };
        }
        setStatsByUid(next);
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, `invitations/${invitationId}/stats`);
      }
    );

    // One-time legacy read so any pre-migration games are never lost before a player's stats doc is initialized
    const legacyQuery = query(
      collection(db, 'games'),
      where('invitationId', '==', invitationId),
      limit(500)
    );

    void getDocs(legacyQuery)
      .then((snap) => {
        if (cancelled) return;
        const grouped: Record<string, PlayerScoreSummary> = {};
        for (const d of snap.docs) {
          const r = d.data() as GameResult;
          const prev = grouped[r.userId] ?? { ...EMPTY_SUMMARY };
          if (r.gameName === 'atrapa_girasoles') {
            prev.atrapaPoints += r.score;
            prev.catchRounds += 1;
            if (r.score > prev.bestCatch) prev.bestCatch = r.score;
          } else if (r.gameName === 'haz_florecer') {
            prev.florecerPoints += r.score;
            prev.bloomsCount += 1;
          } else if (r.gameName === 'riega_jardin') {
            prev.riegaPoints += r.score;
            prev.bloomsCount += 1;
          } else if (r.gameName === 'mariposas_viajeras') {
            prev.mariposasPoints += r.score;
          } else if (r.gameName === 'camino_del_sol') {
            prev.caminoPoints += r.score;
          } else if (r.gameName === 'recuerdos_girasol') {
            prev.recuerdosPoints += r.score;
          }
          prev.totalPoints =
            prev.atrapaPoints +
            prev.florecerPoints +
            prev.riegaPoints +
            prev.mariposasPoints +
            prev.caminoPoints +
            prev.recuerdosPoints;
          grouped[r.userId] = prev;
        }
        setLegacyByUid(grouped);
      })
      .catch(() => {
        // Legacy fallback is best-effort; main stats subcollection remains authoritative
      });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [invitationId]);

  const getPlayerSummary = (uid: string | null): PlayerScoreSummary => {
    if (!uid) return EMPTY_SUMMARY;
    return statsByUid[uid] ?? legacyByUid[uid] ?? EMPTY_SUMMARY;
  };

  return { getPlayerSummary, loading };
}
