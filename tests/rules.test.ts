/**
 * Tests des règles Firestore — à lancer avec : npm run test:rules
 * (démarre l'émulateur Firestore, nécessite Java 11+).
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, updateDoc, writeBatch, collection, getDocs } from 'firebase/firestore';

let env: RulesTestEnvironment;
const G = 'ml-athle-78';

const race = (createdBy: string, extra: Record<string, unknown> = {}) => ({
  name: 'Corrida de Noël',
  date: '2026-12-06',
  kind: 'road',
  distanceKm: 10,
  city: 'Versailles',
  full: false,
  groupIds: [G],
  createdBy,
  createdByName: 'X',
  ...extra
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-allure',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 }
  });
});
afterAll(async () => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'groups', G), { name: 'ML Athlé — Athlé 78', type: 'club' });
    await setDoc(doc(db, 'groups', G, 'invites', 'secret123'), {});
    await setDoc(doc(db, 'users', 'admin'), { firstName: 'Ad', lastName: 'Min', groupIds: [G], status: 'active', role: 'admin' });
    await setDoc(doc(db, 'users', 'alice'), { firstName: 'Alice', lastName: 'A', groupIds: [G], status: 'active', role: 'member' });
    await setDoc(doc(db, 'users', 'bob'), { firstName: 'Bob', lastName: 'B', groupIds: [G], status: 'disabled', role: 'member' });
    await setDoc(doc(db, 'users', 'newbie'), { firstName: 'New', lastName: 'Bie', groupIds: [], status: 'pending', role: 'member' });
    await setDoc(doc(db, 'userPrivate', 'alice'), { email: 'alice@example.com', favorites: [] });
    await setDoc(doc(db, 'races', 'r1'), race('alice'));
    await setDoc(doc(db, 'participations', 'r1_alice'), { raceId: 'r1', uid: 'alice', raceDate: '2026-12-06', status: 'registered' });
  });
});

const as = (uid: string, email?: string) => env.authenticatedContext(uid, email ? { email } : {}).firestore();

describe('profils', () => {
  it('un nouveau compte crée son profil en attente, sans pouvoir se donner de rôle', async () => {
    const db = as('carl');
    await assertFails(setDoc(doc(db, 'users', 'carl'), { firstName: 'Carl', lastName: 'C', groupIds: [], status: 'active', role: 'member' }));
    await assertFails(setDoc(doc(db, 'users', 'carl'), { firstName: 'Carl', lastName: 'C', groupIds: [], status: 'pending', role: 'admin' }));
    await assertSucceeds(setDoc(doc(db, 'users', 'carl'), { firstName: 'Carl', lastName: 'C', groupIds: [], status: 'pending', role: 'member' }));
  });

  it("un membre ne peut pas se nommer admin ni modifier quelqu'un d'autre", async () => {
    const db = as('alice');
    await assertFails(updateDoc(doc(db, 'users', 'alice'), { role: 'admin' }));
    await assertFails(updateDoc(doc(db, 'users', 'newbie'), { status: 'active' }));
    await assertSucceeds(updateDoc(doc(db, 'users', 'alice'), { firstName: 'Alicia' }));
  });

  it('un compte en attente ne lit pas les données du club', async () => {
    const db = as('newbie');
    await assertFails(getDoc(doc(db, 'races', 'r1')));
    await assertFails(getDocs(collection(db, 'users')));
    await assertSucceeds(getDoc(doc(db, 'users', 'newbie')));
  });

  it("l'e-mail n'est lisible que par la personne et les admins", async () => {
    await assertSucceeds(getDoc(doc(as('alice'), 'userPrivate', 'alice')));
    await assertSucceeds(getDoc(doc(as('admin'), 'userPrivate', 'alice')));
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'dave'), { firstName: 'D', lastName: 'D', groupIds: [G], status: 'active', role: 'member' });
    });
    await assertFails(getDoc(doc(as('dave'), 'userPrivate', 'alice')));
  });

  it("on ne peut pas enregistrer l'e-mail de quelqu'un d'autre", async () => {
    await assertFails(setDoc(doc(as('alice', 'alice@example.com'), 'userPrivate', 'alice'), { email: 'autre@example.com', favorites: [] }));
    await assertSucceeds(setDoc(doc(as('alice', 'alice@example.com'), 'userPrivate', 'alice'), { email: 'alice@example.com', favorites: ['admin'] }));
  });
});

describe('invitations', () => {
  it('rejoindre avec un code valide active le compte', async () => {
    const db = as('newbie');
    const b = writeBatch(db);
    b.set(doc(db, 'groups', G, 'joins', 'newbie'), { code: 'secret123' });
    b.update(doc(db, 'users', 'newbie'), { groupIds: [G], status: 'active' });
    await assertSucceeds(b.commit());
  });

  it('un mauvais code est refusé', async () => {
    const db = as('newbie');
    const b = writeBatch(db);
    b.set(doc(db, 'groups', G, 'joins', 'newbie'), { code: 'faux' });
    b.update(doc(db, 'users', 'newbie'), { groupIds: [G], status: 'active' });
    await assertFails(b.commit());
  });

  it("on ne peut pas s'activer sans passer par une invitation", async () => {
    await assertFails(updateDoc(doc(as('newbie'), 'users', 'newbie'), { groupIds: [G], status: 'active' }));
  });

  it('un compte désactivé ne peut pas se réactiver via une invitation', async () => {
    const db = as('bob');
    const b = writeBatch(db);
    b.set(doc(db, 'groups', G, 'joins', 'bob'), { code: 'secret123' });
    b.update(doc(db, 'users', 'bob'), { groupIds: [G, 'autre'], status: 'active' });
    await assertFails(b.commit());
  });

  it('les codes ne sont pas lisibles par les membres', async () => {
    await assertFails(getDocs(collection(as('alice'), 'groups', G, 'invites')));
    await assertSucceeds(getDocs(collection(as('admin'), 'groups', G, 'invites')));
  });
});

describe('administration', () => {
  it('un admin désactive, réactive, supprime un membre', async () => {
    const db = as('admin');
    await assertSucceeds(updateDoc(doc(db, 'users', 'alice'), { status: 'disabled' }));
    await assertSucceeds(updateDoc(doc(db, 'users', 'alice'), { status: 'active' }));
    await assertSucceeds(deleteDoc(doc(db, 'users', 'alice')));
  });

  it('un membre désactivé ne voit plus rien', async () => {
    await assertFails(getDoc(doc(as('bob'), 'races', 'r1')));
    await assertFails(setDoc(doc(as('bob'), 'participations', 'r1_bob'), { raceId: 'r1', uid: 'bob', raceDate: '2026-12-06', status: 'registered' }));
  });

  it("un admin supprime une course, un message ou un chrono d'un autre", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'races', 'r1', 'messages', 'm1'), { authorUid: 'alice', authorName: 'Alice A.', text: 'yo' });
    });
    const db = as('admin');
    await assertSucceeds(deleteDoc(doc(db, 'races', 'r1', 'messages', 'm1')));
    await assertSucceeds(updateDoc(doc(db, 'participations', 'r1_alice'), { timeSeconds: null }));
    await assertSucceeds(deleteDoc(doc(db, 'races', 'r1')));
  });

  it("un membre ne supprime pas le contenu des autres", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'races', 'r2'), race('admin'));
      await setDoc(doc(ctx.firestore(), 'races', 'r1', 'messages', 'm1'), { authorUid: 'admin', authorName: 'Ad M.', text: 'yo' });
    });
    const db = as('alice');
    await assertFails(deleteDoc(doc(db, 'races', 'r2')));
    await assertFails(deleteDoc(doc(db, 'races', 'r1', 'messages', 'm1')));
    await assertFails(updateDoc(doc(db, 'participations', 'r1_admin'), { timeSeconds: 1 }));
  });
});

describe('courses & participations', () => {
  it("un membre crée une course dans son groupe, pas dans un autre", async () => {
    const db = as('alice');
    await assertSucceeds(setDoc(doc(db, 'races', 'r3'), race('alice')));
    await assertSucceeds(setDoc(doc(db, 'races', 'r3b'), race('alice', { city: 'Barcelone', country: 'Espagne', countryCode: 'ES' })));
    await assertFails(setDoc(doc(db, 'races', 'r3c'), race('alice', { countryCode: 'ESP-trop-long' })));
    await assertFails(setDoc(doc(db, 'races', 'r4'), race('alice', { groupIds: ['autre-groupe'] })));
    await assertFails(setDoc(doc(db, 'races', 'r5'), race('admin')));
  });

  it("n'importe quel membre peut signaler « complet », mais pas renommer la course d'un autre", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => setDoc(doc(ctx.firestore(), 'races', 'r2'), race('admin')));
    const db = as('alice');
    await assertSucceeds(updateDoc(doc(db, 'races', 'r2'), { full: true, fullUpdatedBy: 'alice' }));
    await assertFails(updateDoc(doc(db, 'races', 'r2'), { name: 'Piraté' }));
  });

  it('chacun gère uniquement sa participation et son chrono', async () => {
    const db = as('alice');
    await assertSucceeds(updateDoc(doc(db, 'participations', 'r1_alice'), { timeSeconds: 2700, chronoPrompt: 'done' }));
    await assertFails(updateDoc(doc(db, 'participations', 'r1_alice'), { timeSeconds: -5 }));
    await assertFails(setDoc(doc(db, 'participations', 'r1_admin'), { raceId: 'r1', uid: 'admin', raceDate: '2026-12-06', status: 'registered' }));
  });
});
