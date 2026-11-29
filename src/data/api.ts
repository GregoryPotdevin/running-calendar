import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore';
import { db } from '../firebase';
import type { ChronoPrompt, GroupType, Member, ParticipationStatus, Race, UserRole, UserStatus } from '../lib/types';

export const participationId = (raceId: string, uid: string) => `${raceId}_${uid}`;

/* ---------- Profil ---------- */

export async function createProfile(uid: string, firstName: string, lastName: string, email: string | null) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid), {
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    groupIds: [],
    status: 'pending',
    role: 'member',
    createdAt: serverTimestamp()
  });
  batch.set(doc(db, 'userPrivate', uid), { email: email ?? null, favorites: [] });
  await batch.commit();
}

export async function updateNames(uid: string, firstName: string, lastName: string) {
  await updateDoc(doc(db, 'users', uid), { firstName: firstName.trim(), lastName: lastName.trim(), updatedAt: serverTimestamp() });
}

/** Rejoindre un groupe avec un lien d'invitation (le code est vérifié par les règles Firestore). */
export async function joinWithInvite(me: Member, groupId: string, code: string) {
  if (me.groupIds.includes(groupId)) return;
  const batch = writeBatch(db);
  batch.set(doc(db, 'groups', groupId, 'joins', me.id), { code, at: serverTimestamp() });
  batch.update(doc(db, 'users', me.id), { groupIds: [...me.groupIds, groupId], status: 'active', updatedAt: serverTimestamp() });
  await batch.commit();
}

export async function toggleFavorite(uid: string, memberId: string, isFav: boolean) {
  await setDoc(doc(db, 'userPrivate', uid), { favorites: isFav ? arrayRemove(memberId) : arrayUnion(memberId) }, { merge: true });
}

/* ---------- Participations ---------- */

export async function setParticipation(race: Race, uid: string, status: ParticipationStatus | null) {
  const ref = doc(db, 'participations', participationId(race.id, uid));
  if (status === null) {
    await deleteDoc(ref);
    return;
  }
  await setDoc(ref, { raceId: race.id, uid, raceDate: race.date, status, updatedAt: serverTimestamp() }, { merge: true });
}

export async function saveTime(race: Race, uid: string, timeSeconds: number | null) {
  await setDoc(
    doc(db, 'participations', participationId(race.id, uid)),
    { raceId: race.id, uid, raceDate: race.date, status: 'registered', timeSeconds, chronoPrompt: 'done', updatedAt: serverTimestamp() },
    { merge: true }
  );
}

export async function setChronoPrompt(race: Race, uid: string, value: ChronoPrompt) {
  await setDoc(doc(db, 'participations', participationId(race.id, uid)), { chronoPrompt: value, updatedAt: serverTimestamp() }, { merge: true });
}

/** Admin : effacer un chrono inapproprié. */
export async function clearTime(participationDocId: string) {
  await updateDoc(doc(db, 'participations', participationDocId), { timeSeconds: null, updatedAt: serverTimestamp() });
}

/* ---------- Courses ---------- */

export type RaceInput = Omit<Race, 'id' | 'createdBy' | 'createdByName'>;

export async function createRace(input: RaceInput, me: Member): Promise<string> {
  const ref = await addDoc(collection(db, 'races'), {
    ...input,
    createdBy: me.id,
    createdByName: `${me.firstName} ${me.lastName.charAt(0)}.`,
    createdAt: serverTimestamp()
  });
  return ref.id;
}

export async function updateRace(id: string, input: Partial<RaceInput>) {
  await updateDoc(doc(db, 'races', id), { ...input, updatedAt: serverTimestamp() });
}

export async function setRaceFull(id: string, full: boolean, uid: string) {
  await updateDoc(doc(db, 'races', id), { full, fullUpdatedBy: uid, fullUpdatedAt: serverTimestamp() });
}

export async function addRaceToGroup(id: string, groupId: string) {
  await updateDoc(doc(db, 'races', id), { groupIds: arrayUnion(groupId) });
}

/** Supprime la course et (si on en a le droit) les participations associées. */
export async function deleteRace(id: string, isAdmin: boolean) {
  if (isAdmin) {
    const snap = await getDocs(query(collection(db, 'participations'), where('raceId', '==', id)));
    const batch = writeBatch(db);
    snap.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'races', id));
    await batch.commit();
  } else {
    await deleteDoc(doc(db, 'races', id));
  }
}

/* ---------- Messages ---------- */

export async function postMessage(raceId: string, me: Member, text: string) {
  await addDoc(collection(db, 'races', raceId, 'messages'), {
    authorUid: me.id,
    authorName: `${me.firstName} ${me.lastName.charAt(0)}.`,
    text: text.trim(),
    createdAt: serverTimestamp()
  });
}

export async function deleteMessage(raceId: string, messageId: string) {
  await deleteDoc(doc(db, 'races', raceId, 'messages', messageId));
}

/* ---------- Administration ---------- */

export async function adminSetStatus(uid: string, status: UserStatus) {
  await updateDoc(doc(db, 'users', uid), { status, updatedAt: serverTimestamp() });
}

export async function adminSetRole(uid: string, role: UserRole) {
  await updateDoc(doc(db, 'users', uid), { role, updatedAt: serverTimestamp() });
}

export async function adminApprove(uid: string, groupId: string) {
  await updateDoc(doc(db, 'users', uid), { status: 'active', groupIds: arrayUnion(groupId), updatedAt: serverTimestamp() });
}

export async function adminRemoveFromGroup(uid: string, groupId: string) {
  await updateDoc(doc(db, 'users', uid), { groupIds: arrayRemove(groupId), updatedAt: serverTimestamp() });
}

/**
 * Supprime le profil et les participations d'un membre.
 * Le compte Google lui-même n'est pas supprimable depuis l'app (il faudrait l'Admin SDK) :
 * s'il se reconnecte, il repart « en attente » et un admin doit l'accepter à nouveau.
 */
export async function adminDeleteMember(uid: string) {
  const snap = await getDocs(query(collection(db, 'participations'), where('uid', '==', uid)));
  const batch = writeBatch(db);
  snap.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'userPrivate', uid));
  batch.delete(doc(db, 'users', uid));
  await batch.commit();
}

export async function adminCreateGroup(id: string, name: string, type: GroupType) {
  await setDoc(doc(db, 'groups', id), { name, type, createdAt: serverTimestamp() });
}

export async function adminCreateInvite(groupId: string): Promise<string> {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const code = Array.from(bytes, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 16);
  await setDoc(doc(db, 'groups', groupId, 'invites', code), { createdAt: serverTimestamp() });
  return code;
}

export async function adminDeleteInvite(groupId: string, code: string) {
  await deleteDoc(doc(db, 'groups', groupId, 'invites', code));
}
