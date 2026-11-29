/**
 * Données de démonstration pour les émulateurs locaux.
 *   1. npm run emulators      (dans un terminal)
 *   2. npm run seed           (dans un autre)
 *   3. npm run dev:emu        → http://localhost:5173, « Connexion test »
 * Tous les comptes de test ont le mot de passe « demo1234 ».
 */
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';

const PROJECT = 'demo-allure';
const AUTH = 'http://127.0.0.1:9099';
const G = process.env.VITE_DEFAULT_GROUP_ID || 'ml-athle-78';

async function signUp(email) {
  const res = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'demo1234', returnSecureToken: true })
  });
  const j = await res.json();
  if (j.localId) return j.localId;
  // déjà existant : on se connecte pour récupérer l'uid
  const r2 = await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'demo1234', returnSecureToken: true })
  });
  return (await r2.json()).localId;
}

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = new Date();
const wd = (today.getDay() + 6) % 7; // 0 = lundi
/** samedi du week-end courant (ou à venir) + n semaines */
const sat = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + (wd === 6 ? -1 : 5 - wd) + 7 * n);
const sun = (n) => new Date(sat(n).getFullYear(), sat(n).getMonth(), sat(n).getDate() + 1);
const plus = (d, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);

const people = [
  ['admin', 'admin@demo.test', 'Admin', 'Démo', 'active', 'admin'],
  ['camille', 'camille@demo.test', 'Camille', 'Robert', 'active', 'member'],
  ['sarah', 'sarah@demo.test', 'Sarah', 'Benali', 'active', 'member'],
  ['thomas', 'thomas@demo.test', 'Thomas', 'Leroy', 'active', 'member'],
  ['julien', 'julien@demo.test', 'Julien', 'Martin', 'active', 'member'],
  ['ines', 'ines@demo.test', 'Inès', 'Dumas', 'active', 'member'],
  ['marc', 'marc@demo.test', 'Marc', 'Petit', 'active', 'member'],
  ['lea', 'lea@demo.test', 'Léa', 'Garnier', 'active', 'member'],
  ['nouveau', 'nouveau@demo.test', 'Nora', 'Nouveau', 'pending', 'member'],
  ['bloque', 'bloque@demo.test', 'Bruno', 'Bloqué', 'disabled', 'member']
];

const uid = {};
for (const [key, email] of people) uid[key] = await signUp(email);

const env = await initializeTestEnvironment({
  projectId: PROJECT,
  firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 }
});

await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, 'groups', G), { name: 'ML Athlé — Athlé 78', type: 'club' });
  await setDoc(doc(db, 'groups', G, 'invites', 'demo-invite'), {});
  for (const [key, email, firstName, lastName, status, role] of people) {
    await setDoc(doc(db, 'users', uid[key]), {
      firstName,
      lastName,
      groupIds: status === 'pending' ? [] : [G],
      status,
      role
    });
    await setDoc(doc(db, 'userPrivate', uid[key]), {
      email,
      favorites: key === 'admin' ? [uid.camille, uid.sarah] : []
    });
  }

  const R = (id, d) => ({ id, ...d, full: d.full ?? false, groupIds: [G], createdBy: uid[d.by ?? 'camille'], createdByName: d.byName ?? 'Camille R.' });
  const races = [
    R('cross', { name: 'Cross des Yvelines', date: iso(plus(today, -1)), kind: 'road', distanceKm: 8, city: 'Plaisir', lat: 48.823, lng: 1.948 }),
    R('corrida', { name: 'Corrida de Noël', date: iso(sun(1)), startTime: '10:00', kind: 'road', distanceKm: 10, city: 'Versailles', lat: 48.8049, lng: 2.1204, registrationDeadline: iso(plus(sun(1), -4)) }),
    R('chevreuse', { name: 'Trail de la Vallée de Chevreuse', date: iso(sat(1)), kind: 'trail', distanceKm: 23, elevation: 650, city: 'Saint-Rémy-lès-Chevreuse', lat: 48.705, lng: 2.071, full: true, by: 'julien', byName: 'Julien M.' }),
    R('terrasse', { name: 'Foulées de la Terrasse', date: iso(sun(2)), kind: 'road', distanceKm: 5, city: 'Saint-Germain-en-Laye', lat: 48.8989, lng: 2.0938 }),
    R('sylvestre', { name: 'Corrida de la Saint-Sylvestre', date: iso(plus(sat(4), -2)), kind: 'road', distanceKm: 10, city: 'Rambouillet', lat: 48.6436, lng: 1.8299 }),
    R('hyrox', { name: 'Hyrox Paris', date: iso(sat(6)), kind: 'hyrox', distanceKm: null, hyroxFormat: 'doubles', city: 'Paris', lat: 48.8566, lng: 2.3522, full: true, by: 'lea', byName: 'Léa G.' }),
    R('semi', { name: 'Semi des Étangs', date: iso(sun(7)), kind: 'road', distanceKm: 21.1, city: 'Le Mesnil-Saint-Denis', lat: 48.7446, lng: 1.9606 }),
    R('deauville-semi', { name: 'Semi-marathon de Deauville', date: iso(sun(9)), kind: 'road', distanceKm: 21.1, city: 'Deauville', lat: 49.36, lng: 0.0751, by: 'thomas', byName: 'Thomas L.' }),
    R('deauville-mara', { name: 'Marathon de Deauville', date: iso(sun(9)), kind: 'road', distanceKm: 42.195, city: 'Deauville', lat: 49.36, lng: 0.0751, by: 'thomas', byName: 'Thomas L.' }),
    R('deauville-10', { name: '10K de Deauville', date: iso(sat(9)), kind: 'road', distanceKm: 10, city: 'Deauville', lat: 49.36, lng: 0.0751, by: 'thomas', byName: 'Thomas L.' }),
    R('marly', { name: '20 km de la Forêt', date: iso(sun(10)), kind: 'road', distanceKm: 20, city: 'Marly-le-Roi', lat: 48.8667, lng: 2.0939 })
  ];
  for (const { id, ...r } of races) await setDoc(doc(db, 'races', id), r);

  const P = (race, who, status, timeSeconds = null) => {
    const r = races.find((x) => x.id === race);
    return setDoc(doc(db, 'participations', `${race}_${uid[who]}`), { raceId: race, uid: uid[who], raceDate: r.date, status, timeSeconds, chronoPrompt: timeSeconds ? 'done' : null });
  };
  // course d'hier : l'admin n'a pas encore saisi son temps → la popup s'affiche
  await P('cross', 'admin', 'registered');
  await P('cross', 'camille', 'registered', 33 * 60 + 5);
  await P('cross', 'thomas', 'registered', 31 * 60 + 48);
  await P('cross', 'julien', 'registered');
  for (const w of ['admin', 'camille', 'sarah', 'thomas', 'marc', 'julien']) await P('corrida', w, 'registered');
  for (const w of ['lea', 'ines']) await P('corrida', w, 'interested');
  await P('chevreuse', 'julien', 'registered');
  await P('chevreuse', 'ines', 'registered');
  await P('terrasse', 'sarah', 'registered');
  await P('terrasse', 'admin', 'interested');
  await P('sylvestre', 'marc', 'registered');
  await P('hyrox', 'lea', 'registered');
  await P('hyrox', 'thomas', 'registered');
  for (const w of ['camille', 'sarah', 'thomas', 'julien']) await P('semi', w, 'registered');
  await P('semi', 'admin', 'interested');
  await P('deauville-semi', 'camille', 'registered');
  await P('deauville-mara', 'thomas', 'registered');
  await P('deauville-mara', 'admin', 'interested');
  await P('marly', 'marc', 'registered');

  await setDoc(doc(db, 'races', 'corrida', 'messages', 'm1'), { authorUid: uid.camille, authorName: 'Camille R.', text: 'Retrait des dossards samedi 14h–18h. Je peux en prendre 3.', createdAt: new Date() });
});

await env.cleanup();
console.log('Données de démo créées. Comptes : admin@demo.test, camille@demo.test, nouveau@demo.test, bloque@demo.test (mot de passe demo1234)');
console.log(`Lien d'invitation de test : http://localhost:5173/rejoindre/${G}/demo-invite`);
