import { useMemo } from 'react';
import { useApp } from './store';
import type { Participation, Race } from '../lib/types';

export interface RaceStats {
  registered: Participation[];
  interested: Participation[];
  mine: Participation | undefined;
  favNames: string[];
}

export function useRaceStats() {
  const { partsByRace, user, memberById, priv } = useApp();
  return useMemo(() => {
    const fav = new Set(priv.favorites);
    return (raceId: string): RaceStats => {
      // n'affiche que les participations de membres encore existants et actifs
      const parts = (partsByRace.get(raceId) ?? []).filter((p) => memberById.get(p.uid)?.status === 'active');
      const registered = parts.filter((p) => p.status === 'registered');
      const interested = parts.filter((p) => p.status === 'interested');
      const favNames = parts
        .filter((p) => fav.has(p.uid))
        .map((p) => memberById.get(p.uid)?.firstName)
        .filter((n): n is string => !!n);
      return { registered, interested, mine: parts.find((p) => p.uid === user?.uid), favNames };
    };
  }, [partsByRace, user, memberById, priv.favorites]);
}

/** Filtre « Club / Favoris / Moi » */
export type Scope = 'club' | 'fav' | 'me';

export function useScopeFilter(scope: Scope) {
  const stats = useRaceStats();
  return useMemo(
    () => (r: Race) => {
      if (scope === 'club') return true;
      const s = stats(r.id);
      if (scope === 'me') return !!s.mine;
      return s.favNames.length > 0;
    },
    [scope, stats]
  );
}
