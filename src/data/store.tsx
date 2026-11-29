import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import { auth, db, DEFAULT_GROUP_ID, firebaseConfigured } from '../firebase';
import { addDays, toISODate } from '../lib/dates';
import type { Group, Member, Participation, PrivateProfile, Race } from '../lib/types';

interface AppState {
  ready: boolean;
  user: User | null;
  me: Member | null;
  /** true quand le doc users/{uid} a été lu (existant ou non) */
  meLoaded: boolean;
  priv: PrivateProfile;
  isAdmin: boolean;
  isActive: boolean;
  groups: Group[];
  groupId: string;
  setGroupId: (id: string) => void;
  group: Group | null;
  /** tous les profils (actifs, en attente, désactivés) */
  allMembers: Member[];
  /** membres actifs du groupe courant */
  members: Member[];
  memberById: Map<string, Member>;
  /** toutes les courses chargées (tous groupes) */
  allRaces: Race[];
  /** courses du groupe courant */
  races: Race[];
  raceById: Map<string, Race>;
  participations: Participation[];
  partsByRace: Map<string, Participation[]>;
  error: string | null;
}

const Ctx = createContext<AppState | null>(null);

/** Historique chargé : 18 mois en arrière (profils, chronos). */
const HISTORY_FROM = toISODate(addDays(new Date(), -548));

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!firebaseConfigured);
  const [user, setUser] = useState<User | null>(null);
  const [me, setMe] = useState<Member | null>(null);
  const [meLoaded, setMeLoaded] = useState(false);
  const [priv, setPriv] = useState<PrivateProfile>({ favorites: [] });
  const [groups, setGroups] = useState<Group[]>([]);
  const [allMembers, setAllMembers] = useState<Member[]>([]);
  const [allRaces, setAllRaces] = useState<Race[]>([]);
  const [participations, setParticipations] = useState<Participation[]>([]);
  const [groupIdPref, setGroupIdPref] = useState<string>(() => localStorage.getItem('groupId') || DEFAULT_GROUP_ID);
  const [error, setError] = useState<string | null>(null);
  /** statut tel que confirmé par le serveur (pas l'écriture locale en attente) */
  const [serverStatus, setServerStatus] = useState<string | null>(null);
  /** relance des abonnements après un refus d'accès (ex. activation pas encore propagée) */
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!firebaseConfigured) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setReady(true);
      if (!u) {
        setMe(null);
        setMeLoaded(false);
      }
    });
  }, []);

  // Profil + données privées
  useEffect(() => {
    if (!user) return;
    setMeLoaded(false);
    const onErr = (e: Error) => setError(e.message);
    const u1 = onSnapshot(
      doc(db, 'users', user.uid),
      { includeMetadataChanges: true },
      (s) => {
        setMe(s.exists() ? ({ id: s.id, ...s.data() } as Member) : null);
        // une écriture locale (ex. rejoindre via invitation) n'est effective côté règles
        // qu'une fois validée par le serveur : on attend cette confirmation
        if (!s.metadata.hasPendingWrites) setServerStatus(s.exists() ? ((s.data().status as string) ?? null) : null);
        setMeLoaded(true);
      },
      onErr
    );
    const u2 = onSnapshot(
      doc(db, 'userPrivate', user.uid),
      (s) => setPriv({ favorites: [], ...(s.data() as Partial<PrivateProfile>) }),
      () => undefined
    );
    return () => {
      u1();
      u2();
    };
  }, [user]);

  const isActive = me?.status === 'active' && serverStatus === 'active';
  const isAdmin = isActive && me?.role === 'admin';

  // Groupes : lisibles dès qu'on est connecté
  useEffect(() => {
    if (!user || !me) return;
    return onSnapshot(collection(db, 'groups'), (s) => setGroups(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Group)), () => undefined);
  }, [user, me]);

  // Données du club : uniquement pour les comptes actifs
  useEffect(() => {
    if (!isActive) {
      setAllMembers([]);
      setAllRaces([]);
      setParticipations([]);
      return;
    }
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const onErr = (e: Error & { code?: string }) => {
      if (e.code === 'permission-denied' && retry < 5) {
        // droits pas encore propagés : on réessaie un peu plus tard, sans alarmer
        retryTimer ??= setTimeout(() => setRetry((r) => r + 1), 1000 * (retry + 1));
        return;
      }
      setError(e.code === 'permission-denied' ? "Accès refusé aux données du club. Recharge la page ; si ça persiste, préviens un admin." : e.message);
    };
    const ok = () => setError(null);
    const u1 = onSnapshot(collection(db, 'users'), (s) => (ok(), setAllMembers(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Member))), onErr);
    const u2 = onSnapshot(query(collection(db, 'races'), where('date', '>=', HISTORY_FROM)), (s) => setAllRaces(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Race)), onErr);
    const u3 = onSnapshot(
      query(collection(db, 'participations'), where('raceDate', '>=', HISTORY_FROM)),
      (s) => setParticipations(s.docs.map((d) => ({ id: d.id, timeSeconds: null, chronoPrompt: null, ...d.data() }) as Participation)),
      onErr
    );
    return () => {
      clearTimeout(retryTimer);
      u1();
      u2();
      u3();
    };
  }, [isActive, retry]);

  const value = useMemo<AppState>(() => {
    const myGroups = me?.groupIds ?? [];
    const groupId = myGroups.includes(groupIdPref) ? groupIdPref : (myGroups[0] ?? groupIdPref);
    const members = allMembers
      .filter((m) => m.status === 'active' && m.groupIds?.includes(groupId))
      .sort((a, b) => a.firstName.localeCompare(b.firstName, 'fr') || a.lastName.localeCompare(b.lastName, 'fr'));
    const races = allRaces.filter((r) => r.groupIds?.includes(groupId)).sort((a, b) => a.date.localeCompare(b.date));
    const partsByRace = new Map<string, Participation[]>();
    for (const p of participations) {
      const l = partsByRace.get(p.raceId) ?? [];
      l.push(p);
      partsByRace.set(p.raceId, l);
    }
    return {
      ready,
      user,
      me,
      meLoaded,
      priv,
      isAdmin,
      isActive,
      groups: groups.filter((g) => isAdmin || myGroups.includes(g.id)),
      groupId,
      setGroupId: (id: string) => {
        localStorage.setItem('groupId', id);
        setGroupIdPref(id);
      },
      group: groups.find((g) => g.id === groupId) ?? null,
      allMembers,
      members,
      memberById: new Map(allMembers.map((m) => [m.id, m])),
      allRaces,
      races,
      raceById: new Map(allRaces.map((r) => [r.id, r])),
      participations,
      partsByRace,
      error
    };
  }, [ready, user, me, meLoaded, priv, isAdmin, isActive, groups, groupIdPref, allMembers, allRaces, participations, error]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp hors AppProvider');
  return v;
}

export const fullName = (m: Pick<Member, 'firstName' | 'lastName'>) => `${m.firstName} ${m.lastName}`;
export const shortName = (m: Pick<Member, 'firstName' | 'lastName'>) => `${m.firstName} ${m.lastName.charAt(0)}.`;
export const initials = (m: Pick<Member, 'firstName' | 'lastName'>) => `${m.firstName.charAt(0)}${m.lastName.charAt(0)}`.toUpperCase();
