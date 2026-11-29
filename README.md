# Allure — le programme des courses du club

Webapp mobile (installable sur l'écran d'accueil) pour centraliser qui, dans le club, est inscrit à quelle course.

- **Programme** : un bloc par week-end (même vide), samedi et dimanche triés séparément ; les courses en semaine s'intercalent. Plusieurs distances au même endroit le même jour (ex. Semi + Marathon de Deauville) sont fusionnées dans une seule carte, triées par distance. Onglets *Club / ★ Favoris / Moi*, filtres de distance.
- **Mois** : calendrier classique, samedi et dimanche élargis.
- **Fiche course** : Inscrit / J'y pense / Non, « complet », inscrits et intéressés, chronos du club, messages (covoit', dossards), partage WhatsApp, ajout à l'agenda (.ics).
- **Popup chrono** : à partir de 18h le jour de la course, une seule fois (« Passer » ou « Je n'ai pas couru » ne relancent plus).
- **Membres** : prénom + nom uniquement (jamais d'e-mail ni de téléphone), favoris, profil avec courses à venir, historique et records perso.
- **Explorer** : recherche, distance, plage de dates, rayon autour d'une ville, week-ends uniquement ; liste ou carte (OpenStreetMap).
- **Groupes** : chaque club/groupe a un identifiant et un type (club ou autre). Une personne peut être dans plusieurs groupes.
- **Admin** : valider les nouveaux comptes, liens d'invitation, désactiver / réactiver / supprimer un membre, nommer d'autres admins, supprimer n'importe quelle course, message ou chrono.

## Stack

React 19 + TypeScript + Vite, Firebase (Auth Google, Firestore, Hosting), CSS maison (variables dans `src/styles/tokens.css`), Leaflet + OpenStreetMap, [API Adresse](https://adresse.data.gouv.fr/api-doc/adresse) pour les villes (gratuite, sans clé), PWA (vite-plugin-pwa).
Tout tient dans le plan gratuit Firebase (Spark) : pas de Cloud Functions.

## Mise en route Firebase (une fois)

1. Sur <https://console.firebase.google.com>, crée un projet (Google Analytics inutile).
2. **Authentication → Sign-in method** : active **Google**.
3. **Firestore Database** : crée la base (mode production, région `eur3` ou `europe-west`).
4. **Paramètres du projet → Vos applications → Web (</>)** : enregistre une app et copie la config.
5. En local :
   ```bash
   cp .env.example .env.local   # puis colle les valeurs de la config
   npm install
   npx firebase login
   ```
   Remplace `REMPLACER-PAR-ID-DU-PROJET` dans `.firebaserc` par l'ID du projet.
6. Déploie les règles de sécurité et le site :
   ```bash
   npm run deploy
   ```
   L'app est en ligne sur `https://<id-du-projet>.web.app`.

### Créer le club et devenir admin

Les comptes sont « en attente » tant qu'ils n'ont pas été validés. Pour le tout premier admin, il faut passer par la console :

1. Ouvre l'app, connecte-toi avec ton compte Google, renseigne prénom et nom.
2. Console Firebase → Firestore :
   - crée le document `groups/ml-athle-78` avec les champs `name` = `ML Athlé - Athlé 78` (texte) et `type` = `club` (texte) ;
   - ouvre `users/<ton uid>` et mets `status` = `active`, `role` = `admin`, `groupIds` = tableau contenant `ml-athle-78`.
3. Recharge l'app : l'écran **Administration** (icône bouclier) apparaît. Crée un **lien d'invitation** et partage-le sur le WhatsApp du club. Chacun rejoint le groupe en un clic après connexion Google.

D'autres groupes se créent ensuite depuis l'écran Administration.

## Développement

```bash
npm run dev          # avec le vrai projet Firebase (.env.local)
```

Sans toucher au vrai projet, avec les émulateurs et des données de démo (Java 11+ requis) :

```bash
npm run emulators    # terminal 1
npm run seed         # terminal 2 : crée des membres et des courses de démo
npm run dev:emu      # puis http://localhost:5173 → « Connexion test »
```

Tests :

```bash
npm test             # logique du programme (regroupements, dates, distances)
npm run test:rules   # règles de sécurité Firestore dans l'émulateur
```

## Domaine personnalisé

Firebase Hosting gère les domaines personnalisés gratuitement, HTTPS compris : Console → Hosting → *Ajouter un domaine personnalisé*, puis ajoute les enregistrements DNS indiqués. Pense à ajouter ce domaine dans **Authentication → Paramètres → Domaines autorisés** pour la connexion Google.

## Modèle de données (Firestore)

| Collection | Contenu | Qui lit |
|---|---|---|
| `users/{uid}` | prénom, nom, `groupIds`, `status` (pending/active/disabled), `role` (member/admin) | membres actifs |
| `userPrivate/{uid}` | e-mail, favoris | la personne + admins |
| `groups/{id}` | nom, type (club/other) ; sous-collections `invites` (admins) et `joins` | comptes connectés |
| `races/{id}` | nom, date, type, distance, ville + coordonnées, complet, groupes, auteur ; sous-collection `messages` | membres actifs |
| `participations/{raceId_uid}` | statut (registered/interested), chrono, réponse à la popup | membres actifs |

Les règles complètes et commentées sont dans `firestore.rules`, couvertes par `tests/rules.test.ts`.

> La suppression d'un membre efface son profil, ses inscriptions et ses chronos. Le compte Google lui-même reste (le supprimer demanderait un serveur) : s'il se reconnecte, il repart « en attente ». Pour bloquer quelqu'un durablement, utilise plutôt **Désactiver**.
