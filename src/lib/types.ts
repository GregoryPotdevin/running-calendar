export type GroupType = 'club' | 'other';

export interface Group {
  id: string;
  name: string;
  type: GroupType;
}

export type UserStatus = 'pending' | 'active' | 'disabled';
export type UserRole = 'member' | 'admin';

/** Profil public : uniquement prénom / nom. Jamais d'e-mail ni de téléphone ici. */
export interface Member {
  id: string;
  firstName: string;
  lastName: string;
  groupIds: string[];
  status: UserStatus;
  role: UserRole;
}

/** Données privées (lisibles par la personne elle-même et les admins). */
export interface PrivateProfile {
  email?: string;
  favorites: string[];
}

export type RaceKind = 'road' | 'trail' | 'hyrox';
export type HyroxFormat = 'solo' | 'doubles' | 'relay';

export interface Race {
  id: string;
  name: string;
  /** YYYY-MM-DD (date locale de la course) */
  date: string;
  startTime?: string | null;
  kind: RaceKind;
  /** null pour Hyrox */
  distanceKm: number | null;
  elevation?: number | null;
  hyroxFormat?: HyroxFormat | null;
  city: string;
  /** pays (libellé) et code ISO — absents sur les anciennes courses = France */
  country?: string | null;
  countryCode?: string | null;
  postcode?: string | null;
  lat?: number | null;
  lng?: number | null;
  url?: string | null;
  registrationDeadline?: string | null;
  full: boolean;
  groupIds: string[];
  createdBy: string;
  createdByName: string;
}

export type ParticipationStatus = 'registered' | 'interested';
export type ChronoPrompt = 'done' | 'skipped' | 'dnr';

export interface Participation {
  id: string;
  raceId: string;
  uid: string;
  raceDate: string;
  status: ParticipationStatus;
  timeSeconds: number | null;
  chronoPrompt: ChronoPrompt | null;
}

export interface Message {
  id: string;
  authorUid: string;
  authorName: string;
  text: string;
  createdAt: number;
}
