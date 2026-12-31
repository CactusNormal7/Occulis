# Le serveur — `apps/server`

Worker Cloudflare + Durable Objects + base D1. Le serveur est branché au client : il
autorise les comptes, le matchmaking, les salons privés, le déploiement et les parties en
ligne. Voir [README.md](../../README.md) pour l'état fonctionnel du prototype.

## Répartition des responsabilités

```
   Worker (index.ts)                Durable Object (match-do.ts)         D1
   ─────────────────                ────────────────────────────         ──
   sans état                        1 instance = 1 partie                matches
   route les requêtes               détient GameState + 2 PlayerKnowledge match_actions
   écrit la ligne `matches`         applique les actions                 players
   sert le client via ASSETS        envoie à chacun son viewFor()        users
```

Invariants dans [docs/architecture.md](../architecture.md#invariants) (déterminisme, log source de vérité, règles versionnées, hibernation, fog structurel, pas de verrou). Ici :

- **1 Durable Object = 1 partie** : il détient le `GameState` et les deux
  `PlayerKnowledge`, et envoie à chaque joueur **son propre** `viewFor()`.

## Fichiers

| Fichier                                   | Rôle                                                                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `apps/server/src/index.ts`                | Worker : routage et service du client                                                                                         |
| `apps/server/src/legacy-routes.ts`        | **Pur** — anciennes adresses françaises → leur équivalent anglais                                                             |
| `apps/server/src/security-headers.ts`     | **Pur** — en-têtes de sécurité posés sur toute réponse du Worker (`withSecurityHeaders()`)                                    |
| `apps/server/src/match-do.ts`             | `MatchDO` : le Durable Object de partie                                                                                       |
| `apps/server/src/queue-do.ts`             | `QueueDO` : la file d'attente globale et les salons privés                                                                    |
| `apps/server/src/social-do.ts`            | `SocialDO` : le canal social d'un joueur — présence, poussées, défis ; `pushTo()`, `callSocial()`, `openSocial()`             |
| `apps/server/src/social/routes.ts`        | `/api/friends/*`, `/api/players/search`, `/api/blocks/*` : amis, demandes, blocage, fiche, messages, défis                    |
| `apps/server/src/social/queries.ts`       | Les requêtes D1 du système d'amis, **bornées au joueur de la session**                                                        |
| `apps/server/src/social/relations.ts`     | **Pur** — paire canonique, relation affichée, décision d'une demande, garde du spectateur                                     |
| `apps/server/src/social/chat.ts`          | **Pur** — validation d'un message et d'un partage (`checkOutgoing()`), constantes de débit et de rétention                    |
| `apps/server/src/social/search.ts`        | **Pur** — bornes d'une recherche par préfixe de pseudo                                                                        |
| `apps/server/src/auth/guard.ts`           | `guardCaller()` — la garde commune de `/api/me/*` et des routes d'amis                                                        |
| `apps/server/src/match-setup.ts`          | Création d'une partie : ligne D1, jetons de siège, cartes des joueurs, init du DO                                             |
| `apps/server/src/cards.ts`                | La carte d'un joueur (`PlayerCard`) : pseudo, Elo, bilan, faits exhibés                                                       |
| `apps/server/src/rating.ts`               | **Pur** — l'Elo : espérance de gain et variations (K = 32)                                                                    |
| `apps/server/src/http.ts`                 | `readBody()` : le corps JSON d'une requête, `{}` s'il n'est pas un objet                                                      |
| `apps/server/src/feats/catalog.ts`        | **Pur** — le catalogue des faits d'armes, leur déblocage et ce qui s'en exhibe                                                |
| `apps/server/src/feats/stats.ts`          | Les statistiques d'un joueur depuis ses parties (`statsFrom()` pur, `readPlayerStats()` en D1)                                |
| `apps/server/src/me/presets.ts`           | Les équipes préparées (`team_presets`), **bornées au joueur de la session**                                                   |
| `apps/server/src/me/feats.ts`             | Les faits d'armes du joueur et leur exhibition                                                                                |
| `apps/server/src/seating.ts`              | **Pur** — jeton de siège → camp, et autorité de tour                                                                          |
| `apps/server/src/auth/better-auth.ts`     | La configuration Better Auth : hasher, schéma, débit, Google, crochets, gardes ; `anonymize-player.ts` : compte supprimé      |
| `apps/server/src/auth/routes.ts`          | `/api/auth/me` et la délégation du reste à Better Auth                                                                        |
| `apps/server/src/auth/password.ts`        | PBKDF2 enchaîné, comparaison à temps constant, **branchés dans Better Auth** ; contrôle des fuites (HIBP)                     |
| `apps/server/src/auth/handle.ts`          | **Pur** — règles du pseudo : normalisation, caractères, noms réservés, pseudo dérivé, pseudo anonyme                          |
| `apps/server/src/auth/mail.ts`            | Les courriers (HTML et texte), dans la langue de la requête, et leur envoi par Resend                                         |
| `apps/server/src/me/routes.ts`            | `/api/me/*` : la page de profil — gardes, puis profil, pseudo, sessions, parties                                              |
| `apps/server/src/me/queries.ts`           | Les requêtes D1 du profil, **toutes bornées au compte de la session**                                                         |
| `apps/server/src/admin/routes.ts`         | `/api/admin/*` : garde de rôle, puis lectures et renommage du back-office                                                     |
| `apps/server/src/admin/queries.ts`        | Les requêtes D1 du back-office : statistiques, parties, bilan d'un joueur, renommage ; `replayLog()` partagé avec le profil   |
| `apps/server/src/admin/paging.ts`         | **Pur** — pagination et filtres de liste                                                                                      |
| `packages/protocol/src/admin.ts`          | Les réponses de `/api/admin/*` — **paquet partagé**                                                                           |
| `packages/protocol/src/me.ts`             | Les réponses de `/api/me/*` — **paquet partagé**                                                                              |
| `packages/protocol/src/social.ts`         | Les réponses des routes d'amis et les messages du canal social — **paquet partagé**                                           |
| `apps/server/src/test-helpers.ts`         | Outils des suites d'intégration (inscription, cookie, IP distinctes)                                                          |
| `apps/server/scripts/generate-schema.mts` | Recrache le schéma SQL attendu — hors du Worker                                                                               |
| `apps/server/src/pairing.ts`              | **Pur** — la file d'attente comme structure de données                                                                        |
| `apps/server/src/rooms.ts`                | **Pur** — les salons privés : table des codes, tirage, consommation                                                           |
| `apps/server/src/proposals.ts`            | **Pur** — la fenêtre d'acceptation de la file rapide                                                                          |
| `packages/protocol/src/index.ts`          | Messages client/serveur et version de protocole — **paquet partagé**                                                          |
| `apps/server/src/env.d.ts`                | Type des bindings : `DB`, `MATCH`, `QUEUE`, `SOCIAL`, `ASSETS`, `AUTH_SECRET`, `RESEND_API_KEY`, `GOOGLE_*`, `OAUTH_PROXY_*`… |
| `apps/server/wrangler.toml`               | Configuration et environnements                                                                                               |
| `apps/server/migrations/*.sql`            | Schéma D1                                                                                                                     |

---

## `index.ts` — le Worker

Le Worker **ne détient aucun état de partie**. Il authentifie, écrit en D1, puis route
vers le Durable Object.

L'instance Better Auth est construite **à chaque requête** : les bindings n'existent que
dans `fetch`, et son `baseURL` doit valoir l'origine par laquelle on est joint — sinon les
liens envoyés par courrier depuis un preview de branche ramèneraient en production.

| Route                                                                                                                                                       | Méthode               | Traitement                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/.well-known/change-password`                                                                                                                              | toute                 | **302** vers `/profile/#security` — l'adresse que les gestionnaires de mots de passe ouvrent pour « changer le mot de passe »                                                                                                                                                                                                     |
| `/connexion`, `/inscription`, `/mot-de-passe-oublie`, `/reinitialiser`, `/profil(/)`, ou tout chemin portant `?verifiee`, `?supprime`, `?lie`, `?bienvenue` | `GET`                 | **301** vers l'équivalent anglais (`legacyRedirect()`), requête conservée — des courriers déjà envoyés portent ces adresses. **Exception : `/` est servi par les assets statiques avant le Worker**, donc `/?verifiee=1` n'est jamais redirigé ; c'est le client qui reconnaît encore ces anciens paramètres (`account/model.ts`) |
| `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`                                                                                               | `GET`                 | `pageFor()` — la page du jeu (`/`), dont l'îlot de compte lit le chemin ; liste explicite `ACCOUNT_PATHS`, pas de repli global                                                                                                                                                                                                    |
| `/profile`                                                                                                                                                  | `GET`                 | `pageFor()` — la page `/profile/`                                                                                                                                                                                                                                                                                                 |
| `/debrief/:id`                                                                                                                                              | `GET`                 | `pageFor()` — la page du jeu (`/`), qui ouvre l'écran de fin ; c'est `/api/me/matches/:id/debrief` qui dit s'il est encore ouvert                                                                                                                                                                                                 |
| `/api/auth/me`                                                                                                                                              | toute                 | **Au projet** — pseudo, adresse, état de vérification, `admin`, `impersonating`, `providers` ; sans session `{ signedIn: false, providers }`                                                                                                                                                                                      |
| `/api/auth/sign-up/email`                                                                                                                                   | `POST`                | Better Auth — crée un compte, et son profil via le crochet                                                                                                                                                                                                                                                                        |
| `/api/auth/sign-in/social`                                                                                                                                  | `POST`                | Better Auth — rend l'adresse de consentement Google (`{ url }`)                                                                                                                                                                                                                                                                   |
| `/api/auth/callback/google`                                                                                                                                 | `GET`                 | Better Auth — retour de Google : crée ou lie le compte, ouvre la session, redirige                                                                                                                                                                                                                                                |
| `/api/auth/link-social`, `/api/auth/unlink-account`                                                                                                         | `POST`                | Better Auth — lier ou délier Google depuis le profil ; la dernière méthode de connexion ne se délie pas                                                                                                                                                                                                                           |
| `/api/auth/change-password`                                                                                                                                 | `POST`                | Better Auth — mot de passe actuel exigé ; **ferme toujours les autres sessions** ; avis par courrier                                                                                                                                                                                                                              |
| `/api/auth/change-email`                                                                                                                                    | `POST`                | Better Auth — lien à l'**ancienne** adresse, puis vérification de la nouvelle                                                                                                                                                                                                                                                     |
| `/api/auth/delete-user` puis `GET /api/auth/delete-user/callback`                                                                                           |                       | Better Auth — lien par courrier, puis suppression ; le profil est anonymisé                                                                                                                                                                                                                                                       |
| `/api/auth/sign-in/email`                                                                                                                                   | `POST`                | Better Auth — ouvre une session                                                                                                                                                                                                                                                                                                   |
| `/api/auth/sign-out`                                                                                                                                        | `POST`                | Better Auth — ferme la session                                                                                                                                                                                                                                                                                                    |
| `/api/auth/request-password-reset`                                                                                                                          | `POST`                | Better Auth — envoie le message de réinitialisation                                                                                                                                                                                                                                                                               |
| `/api/auth/reset-password`                                                                                                                                  | `POST`                | Better Auth — consomme le jeton et change le mot de passe                                                                                                                                                                                                                                                                         |
| `/api/auth/send-verification-email`                                                                                                                         | `POST`                | Better Auth — renvoie le message de vérification                                                                                                                                                                                                                                                                                  |
| `/api/auth/verify-email`                                                                                                                                    | `GET`                 | Better Auth — marque l'adresse vérifiée                                                                                                                                                                                                                                                                                           |
| `/api/auth/admin/*`                                                                                                                                         | `GET`/`POST`          | Greffon `admin` de Better Auth — comptes, rôles, suspensions, sessions ; **403 sans le rôle `admin` ou `goy`**                                                                                                                                                                                                                    |
| `/api/auth/update-user`, `/api/auth/admin/update-user` avec un `name`                                                                                       | `POST`                | **400 `HANDLE_READONLY`** — le pseudo se change par `/api/me/handle` ou `/api/admin/players/:id/handle`                                                                                                                                                                                                                           |
| routes de compte de Better Auth (`ACCOUNT_MUTATIONS`) sous usurpation                                                                                       | `POST`                | **403 `IMPERSONATION_READONLY`**                                                                                                                                                                                                                                                                                                  |
| tout le reste de `/api/auth/*`                                                                                                                              | toute                 | `auth.handler(request)`                                                                                                                                                                                                                                                                                                           |
| `/api/admin/*`                                                                                                                                              | `GET`/`POST`          | `handleAdmin()` — **401 sans session, 403 sans le rôle `admin`**, 403 sur un `POST` d'une autre origine                                                                                                                                                                                                                           |
| `/api/me`, `/api/me/*`                                                                                                                                      | `GET`/`POST`          | `handleMe()` — **401 sans session**, 403 sur un `POST` d'une autre origine **ou sous usurpation**                                                                                                                                                                                                                                 |
| `/api/friends*`, `/api/players/search`, `/api/blocks*`                                                                                                      | `GET`/`POST`/`DELETE` | `handleSocial()` — mêmes gardes que `/api/me` (`guardCaller()`), plus **403 `EMAIL_UNVERIFIED`** sans adresse vérifiée ; voir « `social/` »                                                                                                                                                                                       |
| `/api/queue`                                                                                                                                                | WebSocket             | `joinQueue()` — **403 venue d'une autre origine, 401 sans session, 403 sans adresse vérifiée** (`realtimeAccount()`)                                                                                                                                                                                                              |
| `/api/social?surface=game\|profile`                                                                                                                         | WebSocket             | `joinSocial()` — **403 venue d'une autre origine, 401 sans session, 403 sans adresse vérifiée** ; ouvre le `SocialDO` du joueur de la session                                                                                                                                                                                     |
| `/api/auth/*`, `/api/admin/*`, `/api/me*`, `/api/queue`, `/api/social`, routes d'amis, `/match/:id/watch` sans `AUTH_SECRET`                                | toute                 | **503** — garde-fou `hasAuthSecret()`, avant toute construction de Better Auth                                                                                                                                                                                                                                                    |
| `/match/:id/watch?side=A\|B`                                                                                                                                | WebSocket             | `watchMatch()` — 403 venue d'une autre origine, **401 sans session**, 403 sans adresse vérifiée, 404 partie inconnue, **403 `OWN_MATCH` / `NOT_FRIENDS` / `SPECTATORS_REFUSED`**, 409 `MATCH_FINISHED` ; puis requête construite `https://do/watch?side=` vers le `MatchDO`                                                       |
| `/match/:id?seat=<jeton>`                                                                                                                                   | WebSocket             | `env.MATCH.get(env.MATCH.idFromName(matchId)).fetch(request)`                                                                                                                                                                                                                                                                     |
| tout le reste                                                                                                                                               | toute                 | `env.ASSETS.fetch(request)` — le client statique                                                                                                                                                                                                                                                                                  |

| Fonction                              | Emplacement                           | Rôle                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fetch()` (handler par défaut)        | `apps/server/src/index.ts`            | Routage                                                                                                                                                                                                                                                                                                                   |
| `hasAuthSecret()`                     | `apps/server/src/index.ts`            | Vrai si `AUTH_SECRET` fait au moins 32 caractères ; sinon l'authentification et la file répondent 503                                                                                                                                                                                                                     |
| `scheduled()` (handler cron)          | `apps/server/src/index.ts`            | Appelle `sweep()`                                                                                                                                                                                                                                                                                                         |
| `sweep()`                             | `apps/server/src/maintenance.ts`      | Ménage nocturne, **chaque purge indépendante** (un échec est journalisé, `purge-failed`, sans retenir les autres) : sessions, vérifications, compteurs de débit, profils orphelins (leurs presets d'abord), anonymisations manquées, clés de pseudo manquantes, **messages de plus de 90 jours** (`MESSAGE_RETENTION_MS`) |
| `pageFor()`                           | `apps/server/src/index.ts`            | Chemin de parcours de compte, `/debrief/:id` ou `/profile` → page à servir, sinon `undefined`                                                                                                                                                                                                                             |
| `legacyRedirect()`                    | `apps/server/src/legacy-routes.ts`    | Ancienne adresse → nouvelle (chemin et paramètres renommés), sinon `undefined`                                                                                                                                                                                                                                            |
| `localeOf()`                          | `apps/server/src/index.ts`            | La langue d'une requête : cookie `occulis-locale`, sinon `Accept-Language`, sinon l'anglais (`resolveLocale()` de `@occulis/i18n`)                                                                                                                                                                                        |
| `buildAuth()`                         | `apps/server/src/auth/better-auth.ts` | Construit l'instance Better Auth autour des bindings et de la langue de la requête                                                                                                                                                                                                                                        |
| `currentAccount()`                    | `apps/server/src/auth/routes.ts`      | Session → `{ userId, playerId, handle, email, emailVerified, admin, impersonating }`                                                                                                                                                                                                                                      |
| `isImpersonated()`                    | `apps/server/src/auth/better-auth.ts` | Vrai si la session porte un `impersonatedBy` non vide                                                                                                                                                                                                                                                                     |
| `availableProviders()`, `hasGoogle()` | `apps/server/src/auth/better-auth.ts` | `["google"]` si les deux secrets Google sont posés, sinon `[]`                                                                                                                                                                                                                                                            |
| `handleMe()`                          | `apps/server/src/me/routes.ts`        | `guardCaller()`, puis routage de `/api/me/*`                                                                                                                                                                                                                                                                              |
| `guardCaller()`                       | `apps/server/src/auth/guard.ts`       | Origine vérifiée hors `GET`, session exigée (401), `playerId` tiré du cookie, écriture refusée sous usurpation (403 `IMPERSONATION_READONLY`) ; rend `{ session, playerId, impersonating }` ou la `Response` de refus                                                                                                     |
| `handleSocial()`                      | `apps/server/src/social/routes.ts`    | `guardCaller()`, adresse vérifiée, puis routage des routes d'amis                                                                                                                                                                                                                                                         |
| `realtimeAccount()`                   | `apps/server/src/index.ts`            | La garde des trois canaux temps réel : `Origin`, si présente, égale à celle du site (`SameSite=Lax` laisse passer le cookie d'un autre sous-domaine du même site), session, adresse vérifiée                                                                                                                              |
| `joinSocial()`                        | `apps/server/src/index.ts`            | Le WebSocket `/api/social` : `realtimeAccount()`, puis `openSocial()`                                                                                                                                                                                                                                                     |
| `watchMatch()`                        | `apps/server/src/index.ts`            | La garde du spectateur (`readWatchRow()`, `isFriend()`, `decideWatch()`), puis `https://do/watch`                                                                                                                                                                                                                         |
| `isAdmin()`                           | `apps/server/src/auth/better-auth.ts` | Vrai si la colonne `role` contient `admin` ou `goy` (Better Auth y range plusieurs rôles séparés par des virgules) ; `isGoy()` ne reconnaît que `goy`, que `/api/auth/me` signale (`goy`) pour que le back-office chiffre ses textes                                                                                      |
| `handleAdmin()`                       | `apps/server/src/admin/routes.ts`     | Garde de rôle, puis routage de `/api/admin/*`                                                                                                                                                                                                                                                                             |
| `handleAuth()`                        | `apps/server/src/auth/routes.ts`      | `/api/auth/me`, puis délégation                                                                                                                                                                                                                                                                                           |
| `sendLetter()`                        | `apps/server/src/auth/mail.ts`        | Resend ; sans clé, le courrier dans la console en local (`MAIL_TO_CONSOLE`), une erreur sans corps ailleurs                                                                                                                                                                                                               |
| `startMatch()`                        | `apps/server/src/match-setup.ts`      | Identifiant, jetons de siège, cartes des joueurs, `POST /init` (refus → exception), puis ligne `matches` (avec `rated`) ; `{ rated }` vaut vrai pour la file rapide seule                                                                                                                                                 |
| `readPlayerCard()`                    | `apps/server/src/cards.ts`            | Profil de jeu → `PlayerCard`, lue une fois à la création de la partie                                                                                                                                                                                                                                                     |

**`idFromName(matchId)`** est le point clé : deux joueurs de la même partie atteignent
forcément la même instance de DO, sans annuaire ni coordination.

`startMatch()` enchaîne : `crypto.randomUUID()` pour l'identifiant **et pour chacun des
deux jetons de siège**, les deux cartes de joueur, la carte figée
(`snapshotScenario(scenarioFor(DEFAULT_SCENARIO))`, dans `MatchConfig.map` et `matches.map`),
un `POST /init` vers le DO pour y déposer la configuration — une réponse en erreur lève —,
**puis** un `INSERT` dans `matches` (avec `CURRENT_RULESET_VERSION` et `DEFAULT_SCENARIO`).
Dans cet ordre : une ligne sans DO initialisé enverrait ses joueurs, par
`GET /api/me/current-match`, vers une partie inexistante ; un DO sans ligne n'est connu de
personne, ses jetons ne sortant pas de `startMatch()`. Il répond `{ matchId, seats }`. Ses seuls appelants sont la file (`QueueDO.seat()`) et
l'acceptation d'un défi (`SocialDO`) : **aucune route ne crée de partie**, et les deux
joueurs ont donc toujours un profil — la clé étrangère de `matches` le vérifie. Les
suites d'intégration passent par `startTestMatch()` (`test-helpers.ts`), qui crée au
besoin des profils sans compte avant d'appeler `startMatch()`.

`crypto.randomUUID()` et `Date.now()` sont utilisés **ici, dans le Worker** — pas dans
`packages/core`. L'invariant de déterminisme ne porte que sur `core` : l'identifiant et
l'horodatage sont figés en base à la création, puis rejoués à l'identique.

**Le client est servi par le même Worker**, via le binding `ASSETS` pointant sur
`apps/web/dist`. Client et serveur partent donc du même commit, donc du même `core`
(`docs/architecture.md` section 4). Cela a un corollaire utile : sur le web, le client et
l'API sont **de même origine**, une URL relative suffit.

**Un fichier qui existe dans `dist` est servi avant le Worker** : `/`, `/profile/`, `/admin/`
et `/assets/*` n'entrent jamais dans `fetch()`, seuls les chemins sans fichier y arrivent (les
parcours de compte, `/profile` sans barre, l'API). Le Worker ne peut donc pas poser d'en-tête sur
les fichiers du client ; c'est `apps/web/public/_headers`, copié dans `dist` par Vite et lu par
les assets de Cloudflare, qui garde un an (`immutable`) les fichiers hachés de `/assets/`. Le
HTML garde la politique par défaut, `public, max-age=0, must-revalidate` : c'est lui qui
désigne les fichiers du déploiement courant. Vérifié sous `wrangler dev`.

**Les en-têtes de sécurité sont donc posés deux fois, à l'identique** (audit de sécurité du
2026-11-23, constat 2) : par `withSecurityHeaders()` (`security-headers.ts`) sur toute réponse
de `fetch()`, sauf une montée de WebSocket (101), et par le bloc `/*` de
`apps/web/public/_headers` sur les fichiers servis sans lui. Ils interdisent l'encadrement
(`frame-ancestors 'none'`, `X-Frame-Options: DENY`), le reniflage de type (`nosniff`), et
bornent `Referrer-Policy` et `Permissions-Policy`. Une politique de scripts (`script-src`)
reste à poser : le script de thème en ligne du bloc critique et le rendu Pixi demandent
d'abord des essais dans le navigateur.

---

## `match-do.ts` — `MatchDO`

Étend `DurableObject<Env>`. Champ privé `live: Live | null`, avec
`Live = { state: GameState; knowledge: Record<PlayerId, PlayerKnowledge> }`.

| Méthode                                | Visibilité | Rôle                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `constructor()`                        | publique   | Pose la réponse automatique du battement de cœur (`setWebSocketAutoResponse`, `ping` → `pong`), servie par le runtime sans réveiller le DO                                                                                                                                                                                                                                                                                |
| `fetch()`                              | publique   | `/init` (et, sur une carte à déploiement, l'échéance et son alarme) ; 404 sur un DO jamais initialisé ; `/seat?side=` (le jeton d'un camp, pour `/api/me/current-match`) et `/watch?side=` (spectateur), atteints par le seul Worker ; sinon négociation WebSocket d'un siège — qui efface l'absence de ce camp et fait compter celle de l'adversaire s'il n'est pas là                                                   |
| `webSocketMessage()`                   | publique   | Aiguille `hello` (`welcome`, puis `deployment` ou la vue de **ce seul socket**, `sendView()`), `deploy` (sous `exclusive()`) et `action` ; un socket de spectateur part vers `greetSpectator()`                                                                                                                                                                                                                           |
| `webSocketClose()`, `webSocketError()` | publique   | `left()` : le départ d'un spectateur est annoncé au camp suivi ; le dernier socket ouvert d'un siège qui se ferme note son absence (`absent:A\|B`) et réarme l'alarme                                                                                                                                                                                                                                                     |
| `connected()`                          | privée     | Le camp a un socket à l'état `OPEN` et vivant — un socket en fermeture reste listé par `getWebSockets`, un socket muet (`silent()`) ne compte plus                                                                                                                                                                                                                                                                        |
| `silent()`                             | privée     | Le socket n'a plus répondu au battement de cœur depuis `HEARTBEAT.silentMs` (60 s) — `getWebSocketAutoResponseTimestamp()` ; un socket qui n'a jamais battu n'est pas tenu pour mort                                                                                                                                                                                                                                      |
| `closeSilentSockets()`                 | privée     | Ferme (code 4002) les sockets muets des joueurs et note leur départ par `left()`, comme une déconnexion franche                                                                                                                                                                                                                                                                                                           |
| `greetSpectator()`                     | privée     | `hello` → `watching`, puis la vue du camp suivi — **aucune pendant le déploiement** ; toute autre chose → `rejected` `unknown-seat`                                                                                                                                                                                                                                                                                       |
| `announceSpectators()`                 | privée     | Envoie `spectators { count }` aux sockets du camp suivi                                                                                                                                                                                                                                                                                                                                                                   |
| `watchedBy()`                          | privée     | Tag `watch:A` / `watch:B` → camp suivi, sinon `undefined`                                                                                                                                                                                                                                                                                                                                                                 |
| `alarm()`                              | publique   | D'abord la clôture en attente (`unrecorded-outcome`), s'il y en a une — un échec est journalisé et laissé à l'alarme suivante ; puis deux échéances sur une alarme : `closeDeploymentIfDue()` sous `exclusive()` ; hors déploiement, `closeSilentSockets()` puis `forfeitAbsent()` ; enfin, toujours, `scheduleAlarm()`                                                                                                   |
| `forfeitAbsent()`                      | privée     | Sous `exclusive()`. Ne relit la partie que si un forfait est échu — l'alarme passe chaque minute, le plus souvent après une hibernation. Le siège absent depuis `ABSENCE_MS` (30 s) et toujours sans socket abandonne (`{ kind: "resign", player }` par `commit()`) — le premier parti si les deux le sont ; efface les absences                                                                                          |
| `scheduleAlarm()`                      | privée     | Recale l'alarme sur la prochaine échéance : celle du déploiement **seule** pendant la phase (une absence échue y sonnerait en boucle), sinon la plus proche absence, et `HEARTBEAT_CHECK_MS` (60 s) tant qu'une partie dure avec un joueur connecté — la fin est retenue dans le stockage (`finished`, posé par `closeMatch()`), qui survit à l'hibernation ; une clôture en attente la ramène à `OUTCOME_RETRY_MS` (5 s) |
| `closeDeploymentIfDue()`               | privée     | Sous `exclusive()`. Si la partie est encore en déploiement et l'échéance passée, pose l'équipe par défaut de qui n'a rien verrouillé et ouvre la partie (`start()`)                                                                                                                                                                                                                                                       |
| `deploy()`                             | privée     | Sous `exclusive()`. Lit, valide et verrouille une équipe ; ouvre la partie quand les deux le sont                                                                                                                                                                                                                                                                                                                         |
| `start()`                              | privée     | Toujours sous `exclusive()`, après `deploying()` : un second départ remplacerait `setup` sous un coup déjà inscrit. `deployTeams()`, écrit les pièces de départ dans `matches.setup` **puis** dans le DO (c'est le `setup` du DO qui clôt la phase : un échec de D1 la laisse ouverte, et l'alarme retente), fait compter l'absence d'un siège sans socket, réarme l'alarme, diffuse les vues                             |
| `sendDeployment()`                     | privée     | Le message `deployment` d'un camp : sa zone, celle d'en face, son équipe par défaut, le temps restant, les verrous, les deux cartes                                                                                                                                                                                                                                                                                       |
| `deploying()`                          | privée     | Vrai sur une carte à déploiement tant que les pièces ne sont pas posées                                                                                                                                                                                                                                                                                                                                                   |
| `exclusive()`                          | privée     | File un par un les coups, la pose des équipes et l'ouverture de la partie : pendant un `await` sur D1, les _input gates_ laissent entrer un autre message                                                                                                                                                                                                                                                                 |
| `play()`                               | privée     | Sous `exclusive()`. Refuse pendant le déploiement ; estampille l'abandon, refuse un déplacement hors tour, puis `commit()`                                                                                                                                                                                                                                                                                                |
| `commit()`                             | privée     | Applique une action autorisée (`advanceMemory()`), journalise, **puis seulement** avance le cache, clôt si besoin, rediffuse ; rend l'`ActionError` d'un refus. Si l'`INSERT` échoue : `report()` puis `resyncFromLog()`                                                                                                                                                                                                  |
| `resyncFromLog()`                      | privée     | Oublie le cache (`forgetCache()`), relit la position du log, clôt la partie si le coup perdu la finissait, et rediffuse les vues : le joueur voit son coup joué ou non                                                                                                                                                                                                                                                    |
| `closeMatch()`                         | privée     | Marque `unrecorded-outcome`, appelle `recordOutcome()`, efface la marque ; en cas d'échec, l'alarme retentera                                                                                                                                                                                                                                                                                                             |
| `recordOutcome()`                      | privée     | Clôt la partie ; **classée**, fait varier l'Elo des deux joueurs dans le même lot. **Rejouable** : chaque écriture exige une partie encore ouverte                                                                                                                                                                                                                                                                        |
| `appendToLog()`                        | privée     | `INSERT` dans `match_actions`                                                                                                                                                                                                                                                                                                                                                                                             |
| `sendView()`                           | privée     | La vue d'un seul socket, celui qui vient de dire `hello`                                                                                                                                                                                                                                                                                                                                                                  |
| `broadcastViews()`                     | privée     | Envoie à chaque joueur son `viewFor()`, et à ses spectateurs la même vue par `spectatorView()`                                                                                                                                                                                                                                                                                                                            |
| `report()`                             | privée     | Journalise une écriture D1 refusée (`console.error`, JSON : événement, partie, `seq`, cause) — identifiants seulement, jamais de position                                                                                                                                                                                                                                                                                 |
| `send()`                               | privée     | Sérialise un `ServerMessage`                                                                                                                                                                                                                                                                                                                                                                                              |
| `config()`                             | privée     | Relit `MatchConfig` depuis le stockage du DO ; **lève** si absente                                                                                                                                                                                                                                                                                                                                                        |
| `load()`                               | privée     | Le cache, sinon la relecture en cours (`loading`), sinon une nouvelle (`rebuild()` → `replayStoredLog()`)                                                                                                                                                                                                                                                                                                                 |
| `forgetCache()`                        | privée     | Oublie `live` et `loading`, et change `generation` : une relecture commencée avant ne s'installera pas                                                                                                                                                                                                                                                                                                                    |

### L'hibernation — le point de coût

```ts
this.ctx.acceptWebSocket(pair[1], [player]);
```

`acceptWebSocket()` — et **non** `server.accept()` — est ce qui autorise l'hibernation.
Sans lui le DO n'hiberne pas (invariant 4, [docs/architecture.md](../architecture.md#invariants) ; chiffrage dans `docs/costs.md`).

Le second argument est une **étiquette** (`[player]`, donc `"A"` ou `"B"`) : c'est elle
qui permet à `broadcastViews()` de retrouver les sockets d'un joueur donné via
`this.ctx.getWebSockets(player)`, sans conserver de référence en mémoire — ce qui serait
incompatible avec l'hibernation.

`fetch()` refuse une requête sans `?player=A|B` (400) ou sans en-tête
`Upgrade: websocket` (426).

### Le déploiement

Sur une carte qui en prévoit un (`Scenario.deployment`, `breach-1`), la partie commence par
**poser les équipes**. `/init` fixe l'échéance (`DEPLOYMENT_MS`, 90 s) et pose une
**alarme** deux secondes après (`DEPLOYMENT_GRACE_MS`, le temps au dernier envoi du client
d'arriver) : une alarme et non un minuteur, parce qu'elle survit à l'hibernation.

- À chaque `hello` pendant la phase, le joueur reçoit `welcome` puis `deployment` (et non
  une vue) : sa zone, la zone d'en face — elle fait partie de la carte, publique —, son
  équipe par défaut, le **temps restant** (et non l'échéance : l'horloge du client n'est pas
  celle du serveur), les verrous, sa carte et celle de l'adversaire, et si la partie est
  classée.
- `deploy` : `parseTeam()` lit la forme (`malformed-team` sinon), `validateTeam()` les
  règles (une `TeamError`). Une équipe acceptée est **verrouillée** — une seconde reçoit
  `already-locked` — et chaque camp reçoit `deployment-update` avec les verrous **de son
  point de vue**. Aucune pièce d'en face ne transite : on sait seulement qu'elle est posée.
- Les deux verrouillées, ou l'alarme sonnée (l'équipe par défaut de la carte pour qui n'a
  rien envoyé) : `start()` assemble la position (`deployTeams()`), l'écrit dans le stockage
  du DO **et** dans `matches.setup`, retire l'alarme et diffuse les premières vues.
- Un coup pendant la phase, ou une équipe après, reçoit `wrong-phase`. Un joueur
  déconnecté n'arrête rien : l'échéance pose son équipe — et son absence, si elle dépasse
  déjà `ABSENCE_MS`, se solde dès l'ouverture.

### L'absence et le forfait

Un siège resté **30 s sans connexion** (`ABSENCE_MS`) perd la partie par forfait : c'est
un abandon ordinaire, `{ kind: "resign", player }`, écrit au log et rejoué comme tel. Le
temps de réflexion reste illimité — seule l'absence est bornée — et 30 s laissent à un
rechargement de page le temps de reconnecter (le client se rassoit seul par
`/api/me/current-match`).

- Le dernier socket ouvert d'un siège qui se ferme note `absent:<camp>` (l'instant du
  départ) dans le stockage du DO ; une reconnexion de ce siège l'efface.
- Un siège qui n'a laissé aucune fermeture à compter — jamais connecté, ou parti pendant le
  déploiement — commence à compter à l'ouverture de la partie (`start()`), ou au retour de
  l'adversaire (le cas des parties d'avant le forfait, orphelines sans absence notée).
- L'alarme est partagée avec le déploiement : `scheduleAlarm()` la recale sur la prochaine
  échéance, et `alarm()` vérifie ce qui est réellement échu.
- **L'adversaire en est prévenu** pour l'ATH : `announcePresence()` envoie
  `opponent-presence` au camp d'en face et à ses spectateurs dès qu'une absence est notée
  (`left()`, `start()`) ou levée (retour du siège), avec le temps restant avant forfait
  (`forfeitInMs`). Un `hello` redit une absence en cours (`sendPlayers()`) : un onglet
  rechargé retrouve son alerte. L'absence qu'un siège qui se connecte fait compter à
  l'adversaire n'est pas annoncée dans `fetch()` — le seul à l'apprendre est ce joueur, et
  son `hello` la lui dit.

Le placement adverse reste caché par la seule LOS : les zones de `breach-1` n'ont pas de vue
mutuelle, donc la première vue de chacun ne contient que ses propres pièces.

### Les spectateurs

Un ami regarde une partie **du côté de son ami, et de ce côté seulement**. Tout se décide
dans le Worker (`watchMatch()`) : le spectateur doit être ami du joueur de ce camp, ce
joueur doit accepter les spectateurs (`players.allow_spectators`), la partie doit être en
cours, et **le spectateur ne doit être aucun des deux joueurs** — un joueur qui regarderait
le camp d'en face verrait exactement ce que le fog lui refuse (`decideWatch()`,
`social/relations.ts`). Le Worker transmet ensuite au DO une requête **qu'il construit
lui-même**, `https://do/watch?side=A` : la route publique `/match/:id` ne transmet que son
propre chemin, donc `/watch` n'est pas atteignable de l'extérieur, comme `/init`.

Le socket du spectateur porte le tag `watch:A` ou `watch:B` — jamais `A` ni `B`, donc
`playerOf()` ne le reconnaît pas et il ne peut rien jouer. Il reçoit `watching { side,
scenario, rulesetVersion }`, **rien pendant le déploiement** — la zone et les choix de son ami
ne le regardent pas, et aucune position n'existe encore — puis, au départ et à chaque coup, **la même vue que le joueur suivi,
`legalActions` vidé** (`spectatorView()`). Le joueur suivi reçoit `spectators { count }` à
chaque arrivée et départ, et au `hello`.

L'amitié n'est vérifiée qu'à la connexion : un spectateur dont l'amitié ou l'autorisation
tombe en cours de partie reste connecté jusqu'à sa déconnexion.

### Le siège : à qui parle-t-on ?

Se connecter à une partie exige un **jeton de siège**, tiré à la création et connu des
seuls deux joueurs (`?seat=<jeton>`). `seatFor()` (`seating.ts`, pur) le traduit en camp ;
un jeton inconnu, vide ou absent reçoit un `403` et **aucune vue**.

Ce n'est pas de l'authentification : ça n'identifie personne. Mais c'est ce qui rend le fog
of war structurel — sans jeton, on n'obtient la vue d'aucun des deux camps. Auparavant un
client annonçait `?player=A` et pouvait donc demander la vue de son adversaire.

Le camp est ensuite porté par un **tag de socket**, posé à l'acceptation : c'est la seule
donnée liée à la connexion que l'expéditeur ne contrôle pas, et la seule qui survive à
l'hibernation.

### L'autorité de tour

`denyOutOfTurn()` (`seating.ts`, pur) refuse tout déplacement venu d'un autre camp que
celui au trait. C'est la moitié de la règle que `core` ne peut pas tenir : `applyAction()`
vérifie que la pièce appartient au joueur **au trait**, pas que l'expéditeur est ce
joueur-là. Sans ce refus, B jouerait les pièces de A.

**L'abandon y échappe** : il se joue à tout moment. `play()` le réécrit en
`{ kind: "resign", player }`, `player` venant du tag du socket — tout `player` envoyé par
le client est écrasé, sans quoi un joueur ferait abandonner l'autre. C'est cette forme
estampillée qui est appliquée et écrite au log. Le client s'en sert en quittant une partie
vivante (« Quitter la partie » abandonne, après confirmation) : aucun chemin ne ramène à un
siège quitté, et la partie resterait sinon « en cours » à jamais.

### Le cycle d'une action

```
webSocketMessage  ──►  play(action, player, ws)
                         │
                         ├─ load()                     état courant (cache ou rejeu)
                         ├─ resign ? estampille le camp du siège
                         ├─ denyOutOfTurn(...)          seating.ts — sauf pour l'abandon
                         │     └─ refus ──► send({ kind: "rejected", error })  ← à l'émetteur seul
                         ├─ advanceMemory(live, action) @occulis/core
                         │     └─ échec ──► send({ kind: "rejected", error })  ← à l'émetteur seul
                         ├─ appendToLog(action, seq)    INSERT dans match_actions
                         ├─ this.live = …               le cache n'avance qu'après l'écriture
                         ├─ closeMatch()                si la partie s'achève : UPDATE matches (+ Elo si classée)
                         └─ broadcastViews()            un viewFor() par joueur
```

L'ordre compte : **le log est écrit avant que le cache avance, et avant la diffusion** — un
cache en avance sur D1 rejouerait, après hibernation, un log décalé d'un coup (« Corrupted
log »). Si l'`INSERT` échoue, rien ne dit que l'écriture n'a pas abouti, sa réponse seule
ayant pu se perdre : `resyncFromLog()` oublie le cache et relit le log, qui fait foi. Garder
le cache figé ferait buter chaque nouvel essai sur la clé `(match_id, seq)`.
Tout `play()` passe par `exclusive()`, qui file les coups un par un : les _input gates_ d'un
DO ne couvrent que son propre stockage, et un second message entré pendant l'`await` sur D1
se validerait sinon contre la même position.

**L'Elo** (`rating.ts`) ne bouge qu'à la clôture d'une partie **classée** — la file rapide ;
un salon privé ou un défi entre amis ne l'est pas (`MatchConfig.rated`). `recordOutcome()`
relit les deux Elo à ce moment-là, calcule des variations opposées (K = 32, départ 1200) et
écrit d'un même lot les deux `players.elo` (par incrément), puis la clôture et
`rating_change_a/b` : un Elo qui bougerait sans que la partie soit close, ou l'inverse, ne
se rattraperait jamais. Chaque écriture du lot exige une partie encore ouverte (`finished_at
IS NULL`), la clôture venant en dernier : retenter le lot (`closeMatch()`, puis `alarm()`)
ne compte jamais l'Elo deux fois. Aucun classement n'en est tiré (pilier « pas de leaderboard »).

`seq` est l'index du coup dans `state.history` **avant** application : la première action
porte `seq = 0`. Il ne dépend donc plus de `turn` — deux notions qui coïncident aujourd'hui
mais qu'une règle à résolution différée (`docs/design.md` section 3.2) séparerait. La
séquence est monotone et unique par partie, ce que la clé primaire `(match_id, seq)`
garantit.

### `load()` — la reconstruction par rejeu

Si `this.live` est en cache, elle le renvoie ; si une relecture est déjà en cours, elle
en partage la promesse (`loading`) — au réveil, un `hello` et un coup arrivent souvent
ensemble, et deux relectures concurrentes laisseraient la plus lente écraser un coup joué
entre-temps. Sinon, `rebuild()` lance `replayStoredLog()` :

1. `config()` relit la `MatchConfig` du stockage du DO.
2. `frozenScenario()` et `rulesetFor()` reconstruisent le plateau et les règles **figés à
   la création** — la carte depuis `MatchConfig.map`, ou le registre pour une partie d'avant ; les pièces de départ sont celles du déploiement
   (stockage du DO, `setup`), ou celles de la carte si elle n'en a pas.
3. `createGame()` reconstruit l'état initial.
4. Toutes les lignes de `match_actions` sont relues `ORDER BY seq ASC` et passées à
   `replayMemory()` (`@occulis/core`), qui rejoue la position **et** fait avancer la
   mémoire fantôme des deux joueurs à chaque coup.

`replayMemory()` vit dans `core` et non ici : la mémoire fantôme dépend de toutes les
positions traversées, pas seulement de la dernière. L'écrire ici, c'était une seconde
occasion de diverger de la règle.

Un rejeu qui échoue lève `Corrupted log for <matchId> at move <seq>` — volontairement fatal :
poursuivre sur un état divergent serait pire.

Cette méthode suppose le déterminisme de `core` (invariant 1) : sans lui, la mémoire
fantôme reconstruite ne correspondrait plus à celle des joueurs.

---

## `queue-do.ts` — `QueueDO`

**Une seule instance pour tout le service** (`QUEUE_SINGLETON = "global"`). Son
mono-threading écarte le double appariement par construction : deux joueurs ne peuvent
pas être servis en même temps, donc aucun ne peut être apparié deux fois. Aucun verrou.

Elle porte **trois** façons d'entrer en partie, annoncées dans le `hello` :

| Intention                | Ce que le serveur répond                                        | Ce qu'il fait                                                                                                |
| ------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `{ kind: "quick" }`      | `waiting`, puis `proposal`, puis `matched` ou `proposal-lapsed` | Met en file, puis propose une partie aux deux plus anciennes attentes ; ne la crée que si les deux acceptent |
| `{ kind: "host" }`       | `hosting` avec un code                                          | Ouvre un salon privé sous un code libre                                                                      |
| `{ kind: "join", code }` | `matched`, ou `room-fault`                                      | Consomme le salon désigné et crée la partie                                                                  |

**Les trois passent par le même canal, et c'est délibéré.** Un joueur ne doit pouvoir
attendre qu'à un seul endroit : séparer les salons dans un second Durable Object
rouvrirait la course entre « être apparié » et « voir son salon rejoint », que le
mono-threading écarte tant que tout se décide au même endroit. Une intention reçue
efface donc la précédente (`forget()`), file d'attente **et** salons — **et celles des
autres onglets du même joueur** (`displaceOtherTabs()`, décision du 2026-10-21), qui
reçoivent `room-fault { code: "replaced" }` et reviennent au menu. Deux exceptions : un
salon que le joueur héberge survit quand il en héberge de nouveau (un hôte qui se
reconnecte retrouve son code), et l'entrée par code n'évince qu'une fois le code reconnu
valable — saisir son propre code depuis un second onglet est refusé (`own`) sans fermer
le salon.

L'appariement et l'entrée par code aboutissent au même `seat()` : une partie créée par
`startMatch()`, un jeton par camp, et un `matched` envoyé à chacun — **même si l'un des
deux sockets se ferme à ce moment** : `send()` avale l'erreur d'un socket mourant, comme
dans le `MatchDO`, faute de quoi l'autre joueur ne recevrait jamais son siège. Dans un salon,
**l'hôte tient le camp A et l'arrivant le camp B**. La file rapide crée une partie
**classée**, un salon une partie qui ne l'est pas. La proposition ou le salon étant déjà
consommé, une création qui échoue est journalisée (`start-match-failed`) et annoncée aux
deux joueurs par `room-fault { code: "unavailable" }` : ils reviennent au menu au lieu
d'attendre un siège qui ne viendra pas.

### La fenêtre d'acceptation — `proposals.ts`

La file rapide n'assied plus directement : `tryPair()` crée une **proposition**
(`propose()`, 15 s, `ACCEPT_MS`) et envoie `proposal` (avec le temps restant) aux deux
joueurs, sortis de la file. Les deux répondent `accept` ou `decline` ; chaque acceptation
est annoncée (`proposal-update`, du point de vue de chacun).

- **Les deux acceptent** : la proposition est réglée (`settle()`) et `seat()` crée la partie.
- **Un refus, une connexion fermée ou une nouvelle intention** (`withdraw()`), **ou
  l'échéance** (`expire()`, par l'alarme du DO) : la proposition tombe. Qui avait accepté
  est **remis en tête de file** (`requeueFront()`) et reçoit `proposal-lapsed` avec
  `requeued: true` ; les autres en sortent (`requeued: false`). Aucune pénalité.
- Un joueur déjà sous proposition qui se remet en file depuis un autre onglet quitte sa
  proposition : il n'attend qu'à un endroit.

L'échéance est tenue par une **alarme** recalée à chaque changement sur la plus proche
(`nextDeadline()`) : elle survit à l'hibernation, ce qu'un minuteur ne ferait pas. Les
propositions vivent dans le stockage du DO, sous `"proposals"`, à côté de `"queue"` et
`"rooms"`.

| Fonction                   | Emplacement                    | Rôle                                                                                    |
| -------------------------- | ------------------------------ | --------------------------------------------------------------------------------------- |
| `propose()`                | `apps/server/src/proposals.ts` | Une proposition à échéance de 15 s                                                      |
| `accept()`                 | `apps/server/src/proposals.ts` | Enregistre une acceptation ; ignore une connexion étrangère ou une proposition inconnue |
| `isSettled()` / `settle()` | `apps/server/src/proposals.ts` | Acceptée des deux côtés / retirée pour créer la partie                                  |
| `withdraw()`               | `apps/server/src/proposals.ts` | Un refus ou une disparition : la proposition tombe, avec qui revient et qui sort        |
| `expire()`                 | `apps/server/src/proposals.ts` | Les propositions échues tombent ; qui n'avait pas accepté sort                          |
| `nextDeadline()`           | `apps/server/src/proposals.ts` | L'échéance la plus proche, pour l'alarme                                                |
| `requeueFront()`           | `apps/server/src/pairing.ts`   | Remet des attentes en tête de file, sans doublon du même joueur                         |

| Fonction          | Emplacement                | Rôle                                                              |
| ----------------- | -------------------------- | ----------------------------------------------------------------- |
| `codeFrom()`      | `apps/server/src/rooms.ts` | Octets tirés → code de 5 caractères                               |
| `normalizeCode()` | `apps/server/src/rooms.ts` | Saisie manuelle → code comparable (capitales, sans espaces)       |
| `openRoom()`      | `apps/server/src/rooms.ts` | Ouvre un salon, ou **rend son code à un hôte qui revient**        |
| `takeRoom()`      | `apps/server/src/rooms.ts` | Retire le salon apparié : il ne peut plus l'être une seconde fois |
| `closeRoom()`     | `apps/server/src/rooms.ts` | Referme le salon d'une connexion partie                           |
| `freeCode()`      | `apps/server/src/rooms.ts` | Premier tirage dont le code n'est pas déjà pris                   |

**L'alphabet des codes exclut les caractères confondables** (`B I L O S Z 0 1 2 5 8`) :
un code se lit à voix haute ou se recopie à la main, et `O` lu `0` coûte une partie
manquée. Cinq caractères sur 25 font ~9,7 millions de combinaisons.

**Un code n'est pas un secret.** Il ne donne accès qu'à un salon que son hôte vient
d'ouvrir et surveille, et il est consommé au premier arrivant. Le léger biais du modulo
dans `codeFrom()` est donc sans portée.

**Deux purges, pour deux raisons distinctes.** Les attentes dont le socket a disparu sont
retirées avant tout appariement — `webSocketClose()` peut n'avoir jamais été appelé, et
apparier un joueur absent perdrait la partie créée pour lui. Les salons subissent la même
purge à l'entrée d'un joueur, **sauf celui de l'hôte qui parle** : une reconnexion arrive
avec une nouvelle `connectionId`, et lui donner un nouveau code périmerait celui qu'il
vient de transmettre.

**Refuser son propre code ne ferme pas le salon.** Le cas se produit avec deux onglets du
même compte ; le retrait n'a pas lieu, et l'hôte reste joignable.

---

## `auth/` — comptes et sessions

**Deux garanties distinctes, à ne pas confondre :**

| Question               | Répondue par         | Où                                     |
| ---------------------- | -------------------- | -------------------------------------- |
| Qui êtes-vous ?        | Le cookie de session | `auth/`, résolu dans le Worker         |
| Quel camp jouez-vous ? | Le jeton de siège    | `seating.ts`, résolu dans le `MatchDO` |

La seconde ne dépend pas de la première : une partie reste jouable par qui détient le
jeton. Seules la file et les défis le distribuent, toujours à des joueurs connectés.

**L'identité passée à la file d'attente vient du cookie, jamais de la requête.** Le
Worker résout le compte, puis réécrit `?player=<id>` dans l'URL transmise au `QueueDO`.
Un Durable Object n'est pas routable de l'extérieur : ce que le Worker y écrit est donc
hors de portée du client — un `?player=` envoyé par le navigateur est simplement écrasé.

### Better Auth, et ce que le projet garde

L'authentification est portée par **Better Auth**, configuré dans
`auth/better-auth.ts`. Elle tourne dans le Worker, sur la base D1 du projet : aucun tiers
ne détient l'identité et rien n'est facturé à l'utilisateur actif. Quatre écarts aux
réglages par défaut méritent d'être connus.

**Le hachage reste celui du projet.** `password.ts` est branché sur
`emailAndPassword.password.{hash,verify}`. Better Auth utiliserait scrypt sinon, ce qui
aurait imposé de réencoder chaque mot de passe existant.

PBKDF2-HMAC-SHA256 via WebCrypto. **Compromis assumé** : ni bcrypt ni argon2 ne sont
disponibles dans un Worker sans embarquer du WASM, et PBKDF2 résiste moins bien qu'argon2
à une attaque par GPU à coût CPU égal. La comparaison est à temps constant.

**Le runtime Workers plafonne PBKDF2 à 100 000 itérations par appel.** Au-delà,
`deriveBits` lève `NotSupportedError: Pbkdf2 failed: iteration counts above 100000 are
not supported` — une limite codée en dur pour qu'un Worker ne se serve pas de PBKDF2
comme d'un déni de service (cloudflare/workerd#1346). Le coût recommandé par l'OWASP
(600 000 pour SHA-256) est donc atteint en **enchaînant six passes de 100 000** : la
sortie d'une passe est l'entrée de la suivante, avec le même sel, si bien qu'aucune ne
peut être calculée avant la précédente. Compter environ 150 ms de CPU par connexion et
par inscription, ce qui **exige le plan Workers Paid** : les 10 ms de CPU du plan gratuit
ne suffisent à aucun hachage sérieux.

Le paramétrage est stocké **dans l'empreinte**
(`pbkdf2-sha256$<passes>x<itérations>$<sel>$<empreinte>`), ce qui permet de le durcir
plus tard sans invalider les mots de passe existants. `verifyPassword()` lit aussi la
forme d'avant le chaînage (`pbkdf2-sha256$<itérations>$…`), interprétée comme une passe
unique.

**Le workerd local n'applique pas ce plafond** — il accepte deux millions d'itérations
sans broncher. Ni les tests ni `wrangler dev` ne peuvent donc reproduire l'échec, et le
projet a été déployé une fois avec 210 000 itérations, suite verte, pour un 500 sur
chaque inscription et chaque connexion en recette. D'où le test de garde de
`password.test.ts`, qui verrouille la valeur au lieu d'éprouver le comportement.

**Le compte et le profil de jeu restent deux choses.** Better Auth possède `users` ;
`players` porte le pseudo affiché et l'ELO ; le lien est le champ `playerId`, déclaré en
`additionalFields` avec `input: false` — il est posé par le serveur, jamais accepté depuis
le corps d'une requête. Le crochet `databaseHooks.user.create.before` crée le profil
**avant** le compte : un pseudo déjà pris doit faire échouer l'inscription entière plutôt
que de laisser derrière lui un compte sans profil, que la file refuserait sans rien
expliquer. Il distingue deux cas par `ctx.path` (`isProviderSignUp()`) :

- **formulaire** (`claimHandle()`) : le pseudo passe `checkHandle()`, et un pseudo invalide
  ou pris fait échouer l'inscription (`HANDLE_LENGTH`, `HANDLE_CHARSET`,
  `HANDLE_RESERVED`, `HANDLE_TAKEN`) ;
- **retour de Google** (`/callback/:id`, `claimDerivedHandle()`) : le pseudo est **dérivé du
  nom Google** — `handleCandidates()` le nettoie, puis essaie `nom`, `nom-2`… `nom-9`, puis
  deux suffixes aléatoires ; un compte Google ne doit jamais échouer pour un pseudo qu'il
  n'a pas choisi, et le joueur le change depuis son profil.

Dans les deux cas, `users.name` reçoit **la même valeur normalisée** que `players.handle`.
Si l'inscription échoue entre le profil et le compte (une course sur l'adresse), le profil
orphelin est ramassé par le ménage nocturne.

`databaseHooks.user.delete.after` **anonymise le profil** d'un compte supprimé, par le
joueur comme par un administrateur : `players.handle` devient `anonymousHandle()`
(`deleted-<12 caractères de l'identifiant>`). Le profil survit, parce que les logs de
parties le référencent et doivent rester rejouables pour l'adversaire. Le préfixe est
réservé, donc personne ne peut se faire passer pour un compte supprimé. Ses relations
(`forgetPlayer()`) et ses équipes préparées partent dans le même lot : un preset
retiendrait sinon, par sa clé étrangère, le profil orphelin que la purge doit effacer.

Le crochet passe **après** la suppression : si celle-ci échoue, le compte garde un profil
intact. Si c'est l'anonymisation (`anonymizePlayer()`) qui échoue, l'échec est journalisé
(`anonymize-failed`) sans être propagé : le joueur voit sa suppression aboutir et son cookie
effacé. Plus aucun compte ne permettant de la redemander, le ménage nocturne la relance
(`anonymizeAccountlessPlayers()`) sur les profils sans compte, créés il y a plus d'un jour et
pas encore en `deleted-`, 50 par nuit au plus.

`databaseHooks.account.create.after` envoie un **avis par courrier** quand un fournisseur
est ajouté à un compte existant depuis plus d'une minute (liaison automatique ou depuis le
profil) : c'est une nouvelle porte d'entrée sur le compte.

**Les noms de colonnes sont ramenés au style du projet** (`email_verified`, `created_at`,
`user_id`…) par les blocs `fields`. Une seule échappe à la règle : `rate_limits.lastRequest`,
que la bibliothèque n'expose pas au renommage.

**Le schéma n'est jamais écrit à la main.** `pnpm --filter @occulis/server auth:schema`
rejoue d'abord les migrations existantes dans une base en mémoire, puis recrache **le
delta** attendu (`ALTER TABLE …`, rien si le schéma est à jour) ; il est recopié tel quel
dans une nouvelle migration. Le rejouer à chaque greffon ajouté (OAuth, 2FA) ou champ
supplémentaire.

**Le greffon `admin` est branché** (`plugins: [admin(…)]`) : il ajoute `role`, `banned`,
`ban_reason` et `ban_expires` à `users`, `impersonated_by` à `sessions`, et les routes
`/api/auth/admin/*`. Ses noms de champs sont ramenés au style du projet par son option
`schema`, comme pour les tables. Un compte suspendu voit ses sessions révoquées et ne
peut plus en ouvrir — donc plus entrer dans la file. Voir « `admin/` » plus bas.

**Le pseudo est en lecture seule pour les routes de Better Auth.** Il vit deux fois —
`users.name` pour la bibliothèque, `players.handle` pour le jeu, qui en tient l'unicité —
et `/update-user` comme `/admin/update-user` n'écriraient que le premier. Le crochet
`hooks.before` (`createAuthMiddleware`) refuse donc tout `name` sur ces deux chemins
(400, `HANDLE_READONLY`). Le pseudo ne change que par **deux routes**, qui écrivent les
deux tables dans le même lot : `POST /api/me/handle` (le joueur, au plus une fois par
30 jours) et `POST /api/admin/players/:id/handle` (un administrateur).

**Le crochet `hooks.before` porte trois autres gardes :**

- **usurpation = lecture seule** : sur les routes de `ACCOUNT_MUTATIONS` (`/change-password`,
  `/change-email`, `/delete-user` et son rappel, `/link-social`, `/unlink-account`,
  `/revoke-*`, `/update-user`, `/set-password`), une session marquée `impersonatedBy` reçoit
  403 `IMPERSONATION_READONLY`. Un administrateur qui usurpe voit ce que voit le joueur, il
  ne change rien à son compte ;
- **mots de passe ayant fuité** : sur `/sign-up/email`, `/change-password` et
  `/reset-password`, le nouveau mot de passe passe `breachedPassword()` (`password.ts`) —
  k-anonymat, seuls 5 caractères de l'empreinte SHA-1 partent chez Have I Been Pwned, avec
  `Add-Padding`. Refus : 400 `PASSWORD_COMPROMISED`. **Échoue ouvert** : une panne du service
  (2 s au plus) laisse passer, c'est pourquoi le greffon `haveIBeenPwned` de Better Auth,
  qui échoue fermé, n'est pas utilisé. `PASSWORD_BREACH_CHECK=off` coupe le contrôle (tests) ;
- **changer de mot de passe ferme toujours les autres sessions** : le crochet force
  `revokeOtherSessions: true`, quoi que demande le client.

`hooks.after` envoie l'avis « votre mot de passe a changé » après un `/change-password`
réussi.

### Google

`socialProviders.google`, **activé seulement si `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET`
sont posés** (`hasGoogle()`) ; sinon `/api/auth/me` rend `providers: []` et le client
masque le bouton. `prompt: "select_account"` : toujours proposer le choix du compte, pour
qu'un poste partagé ne connecte pas d'office avec le compte Google d'un autre. Procédure de
création du client dans `docs/setup.md` section 7.

**Liaison automatique** (`account.accountLinking.enabled`) : se connecter avec Google sur
une adresse qui a déjà un compte rattache Google à ce compte. Deux garde-fous de la
bibliothèque, et c'est pour eux que Google n'est **pas** déclaré en `trustedProviders` (ce
qui les lèverait) :

- Google doit affirmer l'adresse vérifiée (`email_verified`) ;
- le compte local doit l'être aussi (`requireLocalEmailVerified`, par défaut). Sans lui,
  quelqu'un pourrait inscrire votre adresse avec son propre mot de passe, et récupérer
  votre compte le jour où vous arriveriez par Google. Le retour porte alors
  `?error=account_not_linked`, que le client explique.

Un compte Google sans mot de passe en obtient un **par le lien de réinitialisation** :
`/reset-password` crée le compte `credential` absent (vérifié dans la 1.7.3). La preuve de
possession de l'adresse est le courrier, ce que la seule session ne prouve pas.

**Le proxy OAuth des environnements de branche** (`oauthProxyPlugin()`). Google exige des
adresses de retour exactes, sans joker ; chaque branche a son domaine. Le greffon
`oAuthProxy` fait revenir Google par la recette, qui renvoie le profil **chiffré** à la
branche (`/callback/google/oauth-proxy`, charge utile valable 60 s). Il n'est branché que si
`OAUTH_PROXY_URL` (l'URL de la recette) et `OAUTH_PROXY_SECRET` (32 caractères au moins)
sont posés, **sur la recette et sur chaque branche** — la recette y reconnaît sa propre URL
et ne proxifie pas ses propres connexions. Ni la production ni le local ne le portent :
leur adresse de retour est déclarée chez Google. Le secret est **dédié** : une fuite côté
branche ne permet pas de signer des sessions de recette, ce que permettrait le partage
d'`AUTH_SECRET`.

### Les règles du pseudo — `handle.ts`

| Fonction             | Rôle                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `normalizeHandle()`  | NFKC, trim, espaces internes réduits à un seul                                                                                                                                                                                                                                                                                                                                                                                       |
| `checkHandle()`      | `{ ok, handle }` ou `{ ok: false, code }` : 2 à 24 caractères (code points) ; lettres, chiffres, diacritiques, `_ . -` et espace ; **pas** de contrôle, d'invisible, de bidi (U+202E), de symbole ni d'emoji ; pas deux diacritiques empilés ; ni nom réservé (`admin`, `moderateur`, `occulis`… comparés sans casse, accents ni séparateurs), ni préfixe `deleted` ou `supprime` (l'ancien, que portent encore des profils en base) |
| `handleCandidates()` | Les pseudos à essayer pour un compte Google, tous valides ; `player` si rien ne reste du nom                                                                                                                                                                                                                                                                                                                                         |
| `anonymousHandle()`  | Le pseudo d'un profil dont le compte est supprimé : `deleted-<12 caractères de l'identifiant>`                                                                                                                                                                                                                                                                                                                                       |

L'unicité est **insensible à la casse et aux accents** : la clé `players.handle_key`
(`handleKey()` : NFKC, diacritiques latins, grecs et cyrilliques retirés, minuscules ;
séparateurs gardés) porte l'index unique `players_handle_key` (migration 0011), écrit à
chaque changement de pseudo — inscription, changement par le joueur, renommage admin,
anonymisation. `players_handle_nocase` (0006) et la contrainte `UNIQUE` d'origine
restent. Les pseudos existants de plus de 24 caractères
ne sont pas revalidés ; la règle s'applique au prochain changement.

### La session

Le cookie est `__Secure-occulis.session_token`, en `HttpOnly`, `Secure` et `SameSite=Lax`.
Le préfixe `__Secure-` n'est pas décoratif : un navigateur refuse un cookie qui le porte et
n'arrive pas par HTTPS. Better Auth l'ajoute dès que les cookies sécurisés sont actifs,
donc partout sauf sur un `wrangler dev` en clair.

**Le jeton est stocké en clair en base**, là où l'implémentation précédente n'en gardait
que le SHA-256. C'est une régression sur cet axe, et elle est compensée : le cookie porte
`<jeton>.<signature>`, la signature dépend d'`AUTH_SECRET` qui n'est pas en base, et une
session ouverte avec le seul jeton lu en base est refusée — c'est vérifié par un test.
Sept jours d'inactivité, `updateAge` repoussant l'échéance chaque jour d'usage.

**`AUTH_SECRET` est donc ce qui tient toute la construction.** Sans lui, Better Auth ne
refuse **pas** de démarrer dans un Worker : il ne reconnaît la production qu'à `NODE_ENV`,
absent ici, et retombe en silence sur son secret par défaut, qui est public. C'est
`hasAuthSecret()` (`index.ts`) qui ferme la porte : sans secret d'au moins 32 caractères,
`/api/auth/*` et `/api/queue` répondent 503, le client statique et les parties restent
servis — vérifié par un test. Le changer déconnecte tout le monde ; le divulguer permet de forger n'importe
quelle session.

### La limitation de débit

En base (`rate_limits`), et non en mémoire : une isolate Worker ne survit pas d'une requête
à l'autre, un compteur mémoire ne limiterait donc rien. Cent requêtes par minute par
défaut, et des règles plus serrées : cinq connexions par minute, cinq inscriptions par
heure, trois demandes de réinitialisation par heure (`/request-password-reset`), dix
réinitialisations, cinq renvois de vérification, cinq changements d'adresse et trois
demandes de suppression par heure, cinq changements de mot de passe par quart d'heure,
vingt départs vers Google par minute, dix liaisons par heure.

**La règle de réinitialisation a longtemps été morte** : elle portait sur
`/forget-password`, renommée `/request-password-reset` en 1.7, et la route retombait sur
la limite générale. Un test verrouille désormais le 429. Les routes `/api/me/*` ne passent
pas par ce limiteur ; le seul geste qui y compte, le changement de pseudo, est borné par
son délai de 30 jours.

Le comptage se fait **par adresse IP, lue dans `CF-Connecting-IP`**, que la bordure
Cloudflare écrase — contrairement à `X-Forwarded-For`, elle ne se falsifie donc pas pour
se donner un seau neuf. Better Auth **valide** que l'en-tête contient une vraie adresse :
une valeur qui n'en est pas une le fait retomber sur un seau unique partagé, en journalisant
un avertissement. C'est le piège des tests, qui doivent fournir de vraies IPv4.

### Ce que le serveur ne dit pas

`/api/auth/sign-in/email` répond exactement la même chose à une adresse inconnue qu'à un
mot de passe faux, et `/api/auth/request-password-reset` répond `200` que l'adresse existe
ou non. Distinguer les deux dirait à un inconnu quelles adresses sont inscrites.

### L'origine est vérifiée

Better Auth refuse `403 MISSING_OR_NULL_ORIGIN` sur les routes qui changent l'état quand
l'en-tête `Origin` manque — une protection CSRF que l'implémentation précédente n'avait
pas, elle ne comptait que sur `SameSite`. Un navigateur pose cet en-tête de lui-même.
**C'est le point à traiter pour Electron** : un client qui n'est plus de même origine devra
être déclaré en `trustedOrigins` (`docs/architecture.md` section 7).

### La vérification d'adresse

Exigée pour **entrer dans la file d'attente**, pas pour se connecter (`joinQueue()`, 403).
Un compte reste utilisable tant que le message n'est pas arrivé, mais le jeu apparié —
celui qui porte le classement et qu'un compte jetable viendrait polluer — ne s'ouvre
qu'une fois l'adresse prouvée.

### L'envoi des messages

Six courriers, chacun en **HTML et en texte** (`compose()`), **dans la langue de la requête
qui les déclenche** : `buildAuth()` reçoit celle de `localeOf()`, et chaque fonction de
courrier la prend en premier paramètre (`verificationLetter(locale, to, url)`…) ; les
textes sont ceux du domaine `mail` de `@occulis/i18n`. L'instance étant construite par
requête, un courrier ne peut pas partir dans la langue d'un autre joueur. Les courriers :
vérification, réinitialisation,
confirmation de changement d'adresse (à l'ancienne), suppression, avis de mot de passe
changé, avis de fournisseur lié. Le gabarit (`html()`) est fait de tableaux et de styles en
ligne — ce que les clients de messagerie savent rendre — sans image : la marque est un
mot-symbole en texte. Les couleurs viennent de `@occulis/ui/tokens`, **précomposées sur le
fond** par `hexColor()` (Outlook et d'autres ignorent `rgb(… / alpha)`). Toute valeur venue
de l'extérieur est échappée (`escapeHtml()`), lien compris. `MAIL_REPLY_TO`, s'il est posé,
devient l'en-tête `reply_to`.

Envoi par Resend : un Worker n'a pas de socket sortant, seulement `fetch`, et
MailChannels a fermé son offre gratuite aux Workers en 2024. **Sans `RESEND_API_KEY`, les
messages ne partent pas.** En local et en test, `MAIL_TO_CONSOLE = "on"` (`[vars]` racine
de `wrangler.toml`) les écrit dans la console, lien compris — c'est ce qui rend les
parcours traversables sans compte Resend. Les environnements nommés n'héritant pas de
`vars`, un environnement hébergé sans clé n'écrit qu'une erreur portant le sujet : le
corps contient des liens à jeton, qui ne doivent pas finir dans des journaux hébergés. Un échec d'envoi est
journalisé sans être propagé : le compte existe, un second message peut être demandé. Le
corps de la réponse de Resend est journalisé avec le statut, parce que c'est lui qui dit
pourquoi l'envoi est refusé (domaine non vérifié, expéditeur non autorisé, clé révoquée) —
visible par `wrangler tail --env <env>`.

**En déployé, la clé n'est pas facultative en pratique** : la file d'attente et les salons
privés passent tous deux par `/api/queue`, qui exige une adresse vérifiée. Sans message
reçu, aucun joueur ne peut entrer en partie.

## `admin/` — le back-office

Le back-office se partage en deux familles de routes, selon qui possède la donnée :

| Préfixe             | Porté par                      | Couvre                                                                                                                                                             |
| ------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/api/auth/admin/*` | Greffon `admin` de Better Auth | Le **compte** : liste et recherche, fiche, création, adresse et vérification, rôle, suspension (motif, durée), mot de passe, sessions, suppression, **usurpation** |
| `/api/admin/*`      | `admin/routes.ts`, le projet   | Ce que Better Auth ignore : **statistiques**, **parties**, **bilan d'un joueur**, et le **pseudo**, qui vit dans les deux mondes                                   |

**La garde de rôle est faite côté serveur, à chaque appel.** `handleAdmin()` résout la
session depuis le cookie et exige `isAdmin(user.role)` avant toute route ; le greffon
porte son propre contrôle, indépendant. Le lien du menu et la vérification faite par la
page `/admin/` ne sont qu'une politesse d'affichage. Un `POST` sur `/api/admin/*` doit en
plus venir de la même origine (`Origin`), comme Better Auth l'exige pour ses routes.

Le premier administrateur se nomme à la main, par une requête sur la base de
l'environnement (`docs/setup.md` section 7) ; les suivants, depuis le back-office.

| Route                                               | Méthode | Fonction         | Réponse                                                                                                                    |
| --------------------------------------------------- | ------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `/api/admin/stats`                                  | `GET`   | `readStats()`    | `AdminStats` — comptes, vérifiés, suspendus, admins, profils, parties, en cours, coups, et les deux compteurs sur 7 jours  |
| `/api/admin/matches?player=&status=&limit=&offset=` | `GET`   | `listMatches()`  | `AdminMatchPage` — les parties, les plus récentes d'abord, avec les deux pseudos et le nombre de coups, et le total filtré |
| `/api/admin/matches/:id`                            | `GET`   | `readMatch()`    | `AdminMatchDetail` — la partie, son log **rejoué**, et une image de la position par coup (`frames`)                        |
| `/api/admin/players/:id`                            | `GET`   | `readPlayer()`   | `AdminPlayer` — profil, compte lié s'il existe, bilan victoires/défaites/en cours                                          |
| `/api/admin/players/:id/handle`                     | `POST`  | `renamePlayer()` | `{ handle }`, ou 400 (`HANDLE_LENGTH`, `HANDLE_CHARSET`, `HANDLE_RESERVED` — `checkHandle()`), 422 `HANDLE_TAKEN`, 404     |

Quelques points de fonctionnement :

- **`parsePage()` borne la taille de page à 100** (25 par défaut) : une page démesurée
  ferait lire toute la table à chaque appel. `parseMatchFilter()` n'accepte que les
  statuts `ongoing` et `finished`.
- **`listMatches()` partage son filtre** (`MATCH_FILTER`, paramètres `?1`/`?2`) entre la
  page et le décompte, pour que la pagination ne mente pas.
- **`readStats()` compare chaque seuil dans le format de sa colonne** : texte ISO pour
  `users.created_at`, millisecondes pour `matches.started_at` — le piège déjà décrit pour
  le ménage nocturne.
- **`readPlayer()` rapporte le vainqueur au joueur par le siège** :
  `json_extract(outcome, '$.winner')` donne `A` ou `B`, et `player_a` joue toujours `A`.
- **`readMatch()` rejoue le log avec `core`** par `replayLog()` (`createGame`,
  `startMemory`, `advanceMemory`), comme `MatchDO.load()` ; `replayLog()` prend la
  fonction qui tire une image d'une position, ce qui le rend partagé avec le profil. Deux usages : attribuer chaque coup à son camp
  — l'`Action` sérialisée ne nomme pas son auteur — et produire les **images** du rejeu
  (`frameOf()`) : `frames[0]` est la position de départ, `frames[n + 1]` celle qui suit le
  coup `n`, chacune avec **toutes** les pièces, les pièges posés des deux camps (`traps`) et
  les cases que chaque camp voyait alors.
  Passer par la mémoire de brouillard plutôt que par `replay` seul est ce qui donne ces
  lignes de vue. Si le rejeu échoue — log corrompu, ruleset retiré du registre — le log est
  rendu quand même, les images s'arrêtent au coup fautif, le camp passe à `null`, et
  `replayError` dit pourquoi : `{ seq, code }` (`ReplayFailure`), le code d'erreur de
  `core`, ou `{ seq: null, code: "unreadable" }` quand la partie ne se lit pas — la cause
  brute part dans les journaux (`replay-unreadable`), jamais chez le client.
- **Ces images sont exactement ce que le serveur refuse à un joueur** : la position
  complète, pièces hors LOS comprises, **partie en cours comprise** — un administrateur voit
  tout (implementation-notes 32). Elles ne sortent que derrière la garde de rôle, et
  un administrateur qui joue une partie en cours pourrait s'en servir — c'est une
  confiance accordée au rôle, pas une garantie du protocole.
- **`renamePlayer()` écrit `players.handle` et `users.name` dans un même `batch`**, que D1
  exécute en transaction : un pseudo pris laisse les deux tables intactes. Un profil sans
  compte — celui d'un compte supprimé, anonymisé exprès — passe pour introuvable (404) :
  le renommer rattacherait de nouveau un nom à quelqu'un qui est parti.

### L'usurpation

`POST /api/auth/admin/impersonate-user` ouvre une session **au nom du joueur** : le cookie
de session est remplacé par celui d'une session neuve, marquée `impersonated_by` avec
l'identifiant de l'administrateur, et la session de ce dernier est mise de côté dans un
cookie signé (`occulis.admin_session`). `POST /api/auth/admin/stop-impersonating` supprime
la session d'emprunt et rend la sienne à l'administrateur. Trois garde-fous :

- **une heure au plus** (`impersonationSessionDuration`) : une session d'emprunt oubliée
  tombe d'elle-même ;
- **jamais un autre administrateur** — réglage par défaut du greffon, verrouillé par un
  test ;
- **toujours visible** : `currentAccount()` lit `session.impersonatedBy`, `/api/auth/me`
  le rend en `impersonating`, et le client affiche un bandeau sur tous ses écrans.

Pendant l'usurpation, **tout ce qui lit l'identité lit celle du joueur** : le profil, ses
amis, son historique, et le back-office lui-même, qui se ferme (403) faute de rôle. C'est ce
qui permet de reproduire ce qu'il voit. Deux limites (décision du 2026-10-21) : **aucun canal
temps réel ne s'ouvre** — file, salons, canal social, spectateur (`realtimeAccount()`, 403
`IMPERSONATION_READONLY`) —, car une partie classée jouée en son nom changerait son Elo ; et
**ses messages privés restent privés** (`GET /api/friends/:id/messages`, 403 `PRIVATE`). Le
client ne propose ni de jouer ni le canal social sous emprunt (`canPlay()`).

## `me/` — la page de profil

Le pendant du back-office, pour **son propre** compte. Deux familles, comme pour l'admin :
tout ce qui touche au compte passe par Better Auth (mot de passe, adresse, Google,
suppression — voir le tableau des routes) ; le projet ne porte que ce que la bibliothèque
ignore, sous `/api/me/`.

**Trois gardes, posées à l'entrée de `handleMe()` pour toutes les routes** (`guardCaller()`,
`auth/guard.ts`, partagé avec les routes d'amis) **:**

1. **l'identité vient de la session.** Aucune route ne prend d'identifiant de compte ou de
   joueur, et **chaque requête de `me/queries.ts` reprend celui de la session dans sa
   clause `WHERE`** : une partie, une session ou un profil d'autrui répond « introuvable »,
   exactement comme une ligne qui n'existe pas ;
2. **un `POST` doit venir de la même origine** (`Origin`), comme pour l'admin ;
3. **une session d'emprunt est en lecture seule** : tout `POST` y reçoit 403
   `IMPERSONATION_READONLY` — le même refus que `hooks.before` oppose aux routes de compte
   de Better Auth.

| Route                               | Méthode  | Fonction                                    | Réponse                                                                                                                                                                                                  |
| ----------------------------------- | -------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/me`                           | `GET`    | `readProfileRow()`                          | `MeProfile` — pseudo, adresse, vérification, date d'inscription, prochain changement de pseudo, mot de passe défini ou non, fournisseurs liés et proposés, usurpation, bilan, **Elo**                    |
| `/api/me/feats`                     | `GET`    | `readMyFeats()`                             | `MeFeats` — le catalogue, chaque fait débloqué ou non, et ceux exhibés                                                                                                                                   |
| `/api/me/showcase`                  | `POST`   | `setShowcase()`                             | `{ showcase }`, ou **400 `SHOWCASE_INVALID`** : fait inconnu, non débloqué, en double, ou plus de trois                                                                                                  |
| `/api/me/presets`                   | `GET`    | `listPresets()`                             | `TeamPresetList` — vos équipes, la carte et le ruleset courants, la limite (10)                                                                                                                          |
| `/api/me/presets`                   | `POST`   | `createPreset()`                            | `TeamPreset` ; 400 `PRESET_NAME` / `PRESET_TEAM`, **409 `PRESET_LIMIT`** ; la première devient celle par défaut — décidé dans l'`INSERT` même, sans quoi deux créations simultanées en marqueraient deux |
| `/api/me/presets/:id`               | `PUT`    | `updatePreset()`                            | `TeamPreset` renommé et/ou d'équipe remplacée — rattaché alors à la carte et au ruleset courants ; 404 si elle n'est pas à vous                                                                          |
| `/api/me/presets/:id`               | `DELETE` | `deletePreset()`                            | `{ deleted: 1 }` ; supprimer celle par défaut en désigne une autre (la plus récente)                                                                                                                     |
| `/api/me/presets/:id/default`       | `POST`   | `setDefaultPreset()`                        | `{ isDefault: true }` — une seule par défaut                                                                                                                                                             |
| `/api/me/handle`                    | `POST`   | `changeHandle()`                            | `{ handle, nextHandleChangeAt }`, ou 400 (`checkHandle()`, `HANDLE_UNCHANGED`), 422 `HANDLE_TAKEN`, 429 `HANDLE_COOLDOWN`                                                                                |
| `/api/me/sessions`                  | `GET`    | `listSessions()`                            | `MeSession[]` — **sans jeton** : la session se désigne par son identifiant de ligne                                                                                                                      |
| `/api/me/sessions/:id/revoke`       | `POST`   | `revokeSession()`                           | `{ revoked: 1 }`, ou 404 si la session n'est pas à vous                                                                                                                                                  |
| `/api/me/sessions/revoke-others`    | `POST`   | `revokeOtherSessions()`                     | `{ revoked: n }`                                                                                                                                                                                         |
| `/api/me/matches?limit=&offset=`    | `GET`    | `listMyMatches()`                           | `MeMatchPage` — vos parties, votre camp, le pseudo adverse, le résultat de votre point de vue                                                                                                            |
| `/api/me/matches/:id`               | `GET`    | `readMyMatch()`                             | `MeMatchDetail`, **409 `MATCH_ONGOING`** pour une partie en cours, 404 si elle n'est pas à vous                                                                                                          |
| `/api/me/matches/:id/debrief`       | `GET`    | `readMyDebrief()`                           | `MeMatchDebrief` — le replay et l'Elo des deux joueurs ; 409 `MATCH_ONGOING`, 404 si elle n'est pas à vous, **410 `DEBRIEF_CLOSED`** une fois que les deux joueurs ont quitté l'écran, lien compris      |
| `/api/me/matches/:id/debrief/leave` | `POST`   | `leaveMyDebrief()`                          | `{ left: true }` — note le départ de votre camp (le premier compte) ; 404 si la partie n'est pas à vous ou pas finie                                                                                     |
| `/api/me/current-match`             | `GET`    | `readCurrentMatch()` puis `https://do/seat` | `MeCurrentMatch` — votre plus récente partie pas finie, votre camp et **votre jeton de siège** — ou `null` ; toujours `null` pour une session d'emprunt, qui ne s'assied pas à la place du joueur        |
| `/api/me/spectators`                | `POST`   | `setAllowSpectators()`                      | `{ allow: boolean }` → `{ allowSpectators }` ; 400 `INVALID` sinon                                                                                                                                       |

Quelques points de fonctionnement :

- **Le délai de pseudo (`HANDLE_COOLDOWN_MS`, 30 jours) est vérifié dans l'écriture
  elle-même** (`UPDATE … WHERE handle_changed_at IS NULL OR handle_changed_at <= ?`), pas
  seulement lu avant : deux requêtes simultanées ne passent pas toutes les deux. La
  seconde instruction du lot ne touche `users.name` que si la première a écrit le nouveau
  pseudo. Le renommage par un administrateur ne touche pas `handle_changed_at`.
- **Le bilan se calcule par `recordStatement()` / `recordOf()`**, partagés avec la fiche
  d'un ami. `MeProfile` porte aussi `allowSpectators`, et chaque `MeMatchSummary` son
  `opponentId` — de quoi ajouter l'adversaire en ami depuis l'historique.
- **Les faits d'armes ne sont jamais stockés débloqués** : `feats/catalog.ts` les recalcule
  depuis les parties terminées (`statsFrom()` : jouées, gagnées, perdues, plus longue série,
  dans l'ordre des fins ; Elo). Seul le choix exhibé l'est (`players.showcase`), et ce qui
  n'est plus débloqué en est retiré à l'affichage (`shownFeats()`). Le serveur ne connaît
  que les identifiants ; noms et descriptions vivent dans `@occulis/i18n` (domaine `feats`).
- **Un preset s'écrit dans la zone du camp A** de sa carte ; au déploiement, le client le
  transpose vers le camp tenu (`teamForSide()`). Sa validité est **recalculée à chaque
  lecture** contre sa carte et le ruleset **courant** (`isValid()`), celui des parties qu'il
  servira : une équipe que de nouvelles règles rendent caduque (une équipe à huit pièces de
  `provisional-1` sous `provisional-2`) est gardée et signalée (`valid: false`), jamais
  effacée.
- **Les sessions ne passent pas par `/api/auth/list-sessions`**, qui rend les jetons au
  JavaScript de la page. `listSessions()` lit `sessions` directement et n'en sort que
  l'identifiant, les dates, l'agent, l'IP et le marqueur d'usurpation.
- **Le replay d'une partie finie est révélé en entier.** `readMyMatch()` rejoue le log par
  `replayLog()` avec `frameOf()` du back-office : la position complète, la ligne de vue de
  chaque camp et tous les coups, le client choisissant le point de vue (le sien, celui de
  l'adversaire, ou les deux). Plus rien n'est à cacher une fois la partie finie — décision
  de design. Une partie **en cours** reste refusée (409) : le replay resservirait sa
  position courante, fog compris.

## `social/` et `social-do.ts` — le système d'amis

Amis, demandes, blocage, recherche, fiche et replay d'un ami, messages privés, présence,
défis. Tout s'indexe sur **`players.id`**, le profil de jeu, et non sur le compte.

### Les routes — `social/routes.ts`

`handleSocial()` pose `guardCaller()` (identité tirée du cookie, origine vérifiée hors
`GET`, **usurpation en lecture seule**, messages privés fermés sous emprunt), puis exige une **adresse vérifiée** (403
`EMAIL_UNVERIFIED`), comme la file d'attente. Un `:id` dans l'URL désigne toujours
_l'autre_ joueur ; chaque requête de `social/queries.ts` reprend celui de la session.

| Route                                           | Méthode           | Fonction                                                    | Réponse                                                                                                                                                  |
| ----------------------------------------------- | ----------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/friends`                                  | `GET`             | `readOverview()`                                            | `FriendsOverview` — amis (présence, non-lus, 3 parties en cours au plus avec `watchable`), demandes reçues et envoyées, bloqués                          |
| `/api/players/search?q=`                        | `GET`             | `searchPlayers()`                                           | `PlayerSearchResult[]` — 10 au plus, préfixe de 2 caractères au moins, insensible à la casse ; ni soi, ni profil sans compte, **ni qui vous a bloqué**   |
| `/api/friends/requests`                         | `POST`            | `decideRequest()` puis `sendRequest()` ou `acceptRequest()` | `{ relation: "outgoing" \| "friend" }` ; 400 `SELF`, 404 `UNKNOWN_PLAYER`, 403 `BLOCKED` / `UNAVAILABLE`, 409 `ALREADY_FRIENDS`, 429 `TOO_MANY_REQUESTS` |
| `/api/friends/requests/:id/accept`              | `POST`            | `acceptRequest()`                                           | `{ relation: "friend" }` ou 404                                                                                                                          |
| `/api/friends/requests/:id/decline`, `/cancel`  | `POST`            | `deleteRequest()`                                           | `{ relation: "none" }` ou 404 — refuser une demande reçue, retirer une demande envoyée                                                                   |
| `/api/friends/:id`                              | `DELETE`          | `removeFriend()`                                            | `{ relation: "none" }` ; annule les défis entre les deux                                                                                                 |
| `/api/blocks`                                   | `POST`            | `block()`                                                   | `{ relation: "blocked" }` — efface amitié et demandes dans les deux sens, annule les défis                                                               |
| `/api/blocks/:id`                               | `DELETE`          | `unblock()`                                                 | `{ relation: "none" }` ou 404                                                                                                                            |
| `/api/friends/:id`                              | `GET`             | `readFriendProfile()`                                       | `FriendProfile` — pseudo, présence, ami depuis, réglage spectateurs, bilan                                                                               |
| `/api/friends/:id/matches`                      | `GET`             | `listMyMatches()` **sur l'ami**                             | `MeMatchPage`, de son point de vue                                                                                                                       |
| `/api/friends/:id/matches/:matchId`             | `GET`             | `readMyMatch()` **sur l'ami**                               | `MeMatchDetail` (partie révélée en entier), 409 en cours, 404 hors de ses parties                                                                        |
| `/api/friends/:id/messages?before=`             | `GET`             | `listMessages()`                                            | `ChatPage` — 50 messages, du plus ancien au plus récent, `hasMore` ; chacun avec son partage relu (`share`) et ses réactions                             |
| `/api/friends/:id/messages`                     | `POST`            | `checkOutgoing()`, `shareAllowed()`, puis `insertMessage()` | `ChatMessage` ; `{ body?, share? }`, 400 `MESSAGE_EMPTY` / `MESSAGE_TOO_LONG` / `BAD_SHARE`, 404 `SHARE_UNAVAILABLE`, 429 `RATE_LIMITED`                 |
| `/api/friends/:id/messages/:messageId/reaction` | `PUT` / `DELETE`  | `setReaction()`                                             | `ChatMessage` aux réactions à jour ; `PUT { reaction }` pose ou remplace, `DELETE` retire ; 400 `BAD_REACTION`, 404 hors du fil des deux amis            |
| `/api/friends/:id/messages/read`                | `POST`            | `markRead()`                                                | `MessagesRead` ; `{ messageIds }`, 400 `BAD_MESSAGES`                                                                                                    |
| `/api/friends/:id/challenge`                    | `POST` / `DELETE` | `SocialDO` de l'appelant                                    | Lancer (409 `GAME_CLOSED` sans le jeu ouvert, 409 `IN_MATCH` si l'un des deux est en partie) / retirer un défi                                           |
| `/api/friends/:id/challenge/accept`, `/decline` | `POST`            | `SocialDO` de l'ami                                         | Accepter (`{ matchId }`, 404 `NO_CHALLENGE`, 409 `IN_MATCH`) / refuser                                                                                   |

Toutes les routes `/api/friends/:id/*` hors `DELETE` répondent **403 `NOT_FRIENDS`** si
l'amitié n'existe pas (`isFriend()`), avant toute lecture.

Points de fonctionnement :

- **Une amitié est une ligne par paire**, rangée par `pairOf()` (`player_low < player_high`,
  `CHECK` en base). **Une demande croisée accepte** : demander quelqu'un qui vous a déjà
  demandé crée l'amitié (`decideRequest()` → `accept`).
- **`acceptRequest()` n'écrit l'amitié que si la demande existe encore**, dans le lot qui
  l'efface (`INSERT … SELECT … WHERE EXISTS`) : deux acceptations ne font pas deux succès.
- **Un blocage ne se dit jamais au bloqué.** `relationOf()` ignore `theyBlock` ; une
  demande vers qui vous bloque reçoit `UNAVAILABLE`, et la recherche ne le montre plus. Le
  bloqué reçoit seulement `friends-changed`.
- **La recherche est un intervalle** sur la clé, `[clé du préfixe, … + U+10FFFF)`
  (`prefixRange()`), pas un `LIKE` : un pseudo peut contenir `_`, et l'intervalle se sert de
  l'index `players_handle_key`. « él » trouve donc « Élodie » comme « elodie ».
- **Le débit des messages est compté dans l'insertion elle-même** (20 par minute,
  `insertMessage()`), comme le délai de pseudo : deux envois simultanés ne passent pas tous
  les deux. `checkMessage()` normalise en NFKC, retire les caractères de contrôle, resserre
  les lignes vides et borne à 500 caractères.
- **Un message peut partager** (`share`) un replay ou la partie en cours **de l'expéditeur**,
  ou la fiche d'un joueur ; un partage seul part sans texte (`checkOutgoing()`) et compte
  dans le débit comme un message. `shareAllowed()` exige une partie à soi (finie pour un
  replay, en cours sinon — et jamais à son propre adversaire, qui ne pourrait pas la
  regarder), ou un joueur avec compte qui ne vous a pas bloqué — même refus
  `SHARE_UNAVAILABLE` qu'un inconnu, pour ne pas trahir le blocage ; ni soi ni l'ami ne se
  présentent (`BAD_SHARE`, dans `checkOutgoing()`). **Seule la référence est écrite** (`share_kind`, `share_ref`) :
  adversaire, résultat, fin de partie, réglage des spectateurs et pseudo sont relus à chaque
  lecture (`MESSAGE_SELECT`, `sharedItemOf()`), et ce qui n'existe plus se lit `gone` ;
  un adversaire sans profil se lit `null`, que le client met en mots.
- **Un message n'est marqué lu que s'il a été affiché** : `/messages/read` reçoit la liste
  des messages montrés (`{ messageIds }`), jamais « tout le fil ». Un message que l'écran a
  manqué (canal coupé, arrivé pendant la lecture du fil) reste ainsi non lu, même si un plus
  récent est lu. Seuls comptent les messages reçus de cet ami ; la réponse rend ce qu'il
  reste de non lus de lui, que le compteur du client reprend.
- **Une réaction par joueur et par message**, dans la palette fixe `REACTIONS`
  (`@occulis/protocol`) ; seuls les deux amis du fil réagissent (`setReaction()` vérifie le
  fil dans l'écriture même). Une réaction ne compte pas comme un non-lu et n'est pas bornée
  en débit. Chaque changement pousse `reaction` (le message, son fil, ses réactions) aux
  deux amis, comme `message`.
- **La fiche d'un ami réutilise les requêtes du profil** (`listMyMatches()`,
  `readMyMatch()`, `recordStatement()`) avec son identifiant : on voit ses parties comme
  il les voit lui-même, jamais davantage.
- **La suppression d'un compte efface ses relations** : `forgetPlayer()` est ajouté au lot
  d'`anonymizePlayer()` (`auth/anonymize-player.ts`), appelé par le crochet `user.delete.after`.

### `SocialDO` — présence, poussées, défis

**Une instance par joueur** (`idFromName(playerId)`), qui tient les sockets de toutes ses
pages ouvertes. Le tag du socket dit la surface : `game` ou `profile`.

| Méthode / fonction                     | Emplacement    | Rôle                                                                                                                                                           |
| -------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fetch()`                              | `social-do.ts` | `/push`, `/challenge`, `/challenge/cancel`, `/challenge/accept` (appels internes), sinon WebSocket ; mémorise `player`                                         |
| `webSocketMessage()`                   | `social-do.ts` | `hello` : version, puis les défis reçus en attente                                                                                                             |
| `webSocketClose()`, `webSocketError()` | `social-do.ts` | `leave()`                                                                                                                                                      |
| `leave()`                              | `social-do.ts` | Plus de socket `game` ouvert → retire ses défis ; plus aucun socket ouvert → absent (`openSockets()` : un socket en fermeture reste listé par `getWebSockets`) |
| `announce()`                           | `social-do.ts` | Écrit `players.online`, puis `presence` à chaque ami                                                                                                           |
| `receive()`                            | `social-do.ts` | Relaye une poussée à ses sockets (`matched` aux seuls sockets `game`) ; tient la table des défis **reçus**                                                     |
| `challenge()`, `cancel()`, `accept()`  | `social-do.ts` | La table des défis **lancés** ; un défi expiré ne s'accepte plus                                                                                               |
| `alarm()`, `scheduleExpiry()`          | `social-do.ts` | L'échéance des défis lancés (`CHALLENGE_TTL_MS`, 2 min) : l'alarme annule ceux qui ont expiré, comme un retrait, et se recale sur le suivant                   |
| `pushTo()`                             | `social-do.ts` | Poussée vers un joueur ; **une erreur est journalisée, jamais propagée**                                                                                       |
| `callSocial()`                         | `social-do.ts` | Requête interne `https://social<path>?player=`                                                                                                                 |
| `openSocial()`                         | `social-do.ts` | Transmet le WebSocket au DO du joueur                                                                                                                          |

- **La présence se lit au nombre de sockets.** Le premier socket ouvert rend le joueur
  présent, la fermeture du dernier l'en retire ; `players.online` n'en est qu'un **cache**,
  pour que `GET /api/friends` se lise en une requête plutôt qu'un appel par ami. Une
  instance évincée sans fermeture laisserait le cache à 1 jusqu'à la prochaine connexion.
- **Un défi vit dans l'instance de son auteur**, mono-threadée : il est retiré **avant** que
  la partie soit créée, donc une seconde acceptation ne trouve plus rien. Il exige un
  socket `game` chez l'auteur (409 `GAME_CLOSED`) et meurt avec le dernier : personne ne
  serait là pour s'asseoir. `accept()` revérifie l'amitié, appelle `startMatch()` (l'auteur
  en A) et pousse `matched { matchId, player, seat }` aux deux joueurs — le même message que
  la file d'attente. Aucun passage par `QueueDO`.
- **L'instance destinataire garde une copie des défis reçus**, renvoyée à chaque `hello` :
  une page ouverte après l'invitation l'apprend quand même.

## `@occulis/protocol` — le protocole partagé

Il vit dans `packages/protocol` et non dans `apps/server` : `apps/web` doit parler
exactement le même protocole, et deux définitions séparées auraient dérivé au premier
ajout. Le paquet ne contient que des types et la conversion de sérialisation — aucune
règle de jeu (elle vit dans `@occulis/core`), aucun transport (il vit dans chaque app).

```ts
// 11 : `step: "climb"` sur les déplacements de `legalActions`
// 12 : réactions et partages dans les messages privés (`ChatMessage`, poussée `reaction`),
//      messages marqués lus un par un (`MessagesRead`)
const PROTOCOL_VERSION = 12;

type ClientMessage =
  | { kind: "hello"; protocol: number }
  | { kind: "action"; action: Action }
  | { kind: "deploy"; team: TeamEntry[] };

type PhaseDenial =
  { code: "wrong-phase" } | { code: "already-locked" } | { code: "malformed-team" };
type Rejection = ActionError | TeamError | SeatDenial | PhaseDenial;

interface PlayerCard {
  handle: string;
  elo: number;
  played: number;
  won: number;
  feats: string[];
}
interface Locks {
  self: boolean;
  opponent: boolean;
}

type ServerMessage =
  | { kind: "welcome"; player: PlayerId; scenario: string; board: Tile[]; rulesetVersion: string }
  | {
      kind: "deployment";
      zone: Coord[];
      opponentZone: Coord[];
      defaultTeam: TeamEntry[];
      remainingMs: number;
      locks: Locks;
      self: PlayerCard;
      opponent: PlayerCard;
      rated: boolean;
    }
  | { kind: "deployment-update"; locks: Locks }
  | { kind: "watching"; side: PlayerId; scenario: string; board: Tile[]; rulesetVersion: string }
  | { kind: "view"; view: WireView }
  | { kind: "spectators"; count: number }
  | { kind: "players"; self: PlayerCard; opponent: PlayerCard }
  | { kind: "opponent-presence"; present: boolean; forfeitInMs?: number }
  | { kind: "rejected"; error: Rejection }
  | { kind: "protocol-mismatch"; expected: number };

type QueueIntent = { kind: "quick" } | { kind: "host" } | { kind: "join"; code: string };

type QueueClientMessage =
  | { kind: "hello"; protocol: number; intent: QueueIntent }
  | { kind: "accept"; proposalId: string }
  | { kind: "decline"; proposalId: string };

type RoomFault =
  { code: "unknown" } | { code: "own" } | { code: "unavailable" } | { code: "replaced" };

type QueueServerMessage =
  | { kind: "waiting" }
  | { kind: "hosting"; code: string }
  | { kind: "room-fault"; fault: RoomFault }
  | { kind: "proposal"; proposalId: string; remainingMs: number }
  | { kind: "proposal-update"; accepted: { self: boolean; opponent: boolean } }
  | { kind: "proposal-lapsed"; requeued: boolean }
  | { kind: "matched"; matchId: string; player: PlayerId; seat: string }
  | { kind: "protocol-mismatch"; expected: number };
```

| Fonction       | Emplacement                      | Rôle                                   |
| -------------- | -------------------------------- | -------------------------------------- |
| `encodeView()` | `packages/protocol/src/index.ts` | `PlayerView` → `WireView` sérialisable |
| `decodeView()` | `packages/protocol/src/index.ts` | `WireView` → `PlayerView`, côté client |

**Pourquoi `WireView` existe** : `PlayerView.visible` est un `ReadonlySet`, et
`JSON.stringify` sérialise un `Set` en `{}`. `encodeView()` le convertit en tableau,
`decodeView()` le reconstruit — `Scene` (`apps/web/src/render/pixi/scene.ts`) attend bien un
`Set`, et un client qui oublierait la conversion inverse afficherait un fog vide, donc
tout le plateau.

La version est passée de 4 à 5 avec le déploiement (`deploy`, `deployment`,
`deployment-update`, les refus d'équipe et de phase). Elle était passée de 3 à 4 avec le retrait de la capture et de la règle d'échec
(`docs/design.md` sections 3.1 et 7.1) : `Action` a perdu son champ `capture` et `WireView`
son drapeau `check`. Un client resté en 3 enverrait des coups d'une forme que le serveur ne
comprend plus — la négociation le refuse explicitement plutôt que de le laisser diverger.

**`legalActions`** accompagne chaque vue : le client ne peut pas les recalculer, ne voyant
qu'un camp, et sans eux son interface propose des coups que le serveur refuse. Un refus
**ne rediffuse aucune vue** — les deux branches de refus de `MatchDO.play` sortent avant
`broadcastViews` — donc un client qui appliquerait le coup de son côté resterait
désynchronisé jusqu'à sa reconnexion. C'est pourquoi le client n'applique plus rien
(`docs/technical/engine.md`, `game/online-match.ts`).

La version est passée de 8 à 9 avec l'ATH « Bandeaux » : `players` (les plaques des deux
camps, à chaque `hello`), `opponent-presence` (départ et retour de l'adversaire), et quatre
champs de `WireView` — `journal` (les coups tels que le destinataire les a vus),
`rosters`, `sinceCapture` et `noCaptureLimit` (`docs/technical/core.md`, `fog.ts`).

La version est passée de 10 à 11 avec le marquage des montées : les entrées
`{ kind: "move", …, step: "climb" }` dans `legalActions` transmises par chaque `view`
(type `LegalAction` de `core` ; champ optionnel, que `parseAction()` retire d'un coup reçu et
qui n'entre donc jamais dans le log).

La version est passée de 5 à 6 avec les spectateurs (`watching`, `spectators`). Le canal
social (`SocialClientMessage` / `SocialServerMessage`, `packages/protocol/src/social.ts`)
négocie la même version.

**`welcome`** dit au client de quel camp il tient le siège. Il ne le sait pas autrement :
c'est le jeton qui le détermine, et le serveur seul le résout. Il porte aussi **les cases de
la carte figée** (`board`), que le client dessine telles quelles : son registre peut avoir
changé depuis la création de la partie.

**Pourquoi la version est négociée** : un client téléchargé (cible Electron) embarque un
vieux `core` et calcule donc les coups légaux avec de vieilles règles. Le serveur doit
pouvoir le refuser explicitement (`protocol-mismatch`, puis fermeture avec le code 4001)
plutôt que le laisser diverger en silence.

---

## Le registre versionné des rulesets

| Fonction / constante      | Emplacement                            | Rôle                                                                                                                            |
| ------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `CURRENT_RULESET_VERSION` | `packages/core/src/rulesets/index.ts`  | Version attribuée aux nouvelles parties — `"provisional-3"`                                                                     |
| `rulesetFor()`            | `packages/core/src/rulesets/index.ts`  | Version → `Ruleset` ; **lève** si inconnue                                                                                      |
| `DEFAULT_SCENARIO`        | `packages/core/src/scenarios/index.ts` | Scénario des nouvelles parties — `"breach-1"`                                                                                   |
| `scenarioFor()`           | `packages/core/src/scenarios/index.ts` | Nom → `Scenario` ; **lève** si inconnu. Ne sert plus qu'à figer la carte d'une nouvelle partie et à rejouer les parties d'avant |
| `frozenScenario()`        | `packages/core/src/scenarios/index.ts` | La carte d'une partie : `MatchConfig.map` / `matches.map`, sinon le registre                                                    |

Le registre vit désormais dans `@occulis/core` : le client doit appliquer la version de la
partie qu'il joue (annoncée par `welcome`), donc le connaître aussi ; le serveur l'importe
de `@occulis/core` comme le client. Il ne définit **aucun type de pièce lui-même** : il assemble ceux
du roster (`packages/core/src/pieces/roster/`). Client et
serveur doivent appliquer exactement les mêmes règles, donc une seule définition — voir
[core.md](core.md), section `pieces/`.

Règles versionnées par partie (invariant 3, [docs/architecture.md](../architecture.md#invariants)). Conséquence ici :
**les anciennes versions doivent rester chargeables indéfiniment**. Ne jamais
retirer une entrée du registre tant qu'une partie peut la référencer.

**Attention** : ni le roster ni les cartes ne sont actés (`docs/design.md` points ouverts 5
et 12). Le roster provisoire et le scénario de démonstration existent pour que le squelette
tourne. **Ce n'est pas du contenu de jeu, et il ne faut bâtir aucun équilibrage dessus.**

---

## Le schéma D1

Un DO n'est pas une base : aucune requête transversale entre DO n'est possible. Tout ce
qui se cherche, se classe ou s'agrège va donc en D1.

### `migrations/0001_init.sql`

| Table           | Rôle                       | Points notables                                                                       |
| --------------- | -------------------------- | ------------------------------------------------------------------------------------- |
| `players`       | Profil de jeu              | `handle` unique, `elo` défaut 1200                                                    |
| `matches`       | Une partie                 | `ruleset_version` **figée à la création** ; index par joueur et date                  |
| `match_actions` | Un enregistrement par coup | `PRIMARY KEY (match_id, seq)` ; `action` est l'`Action` de `@occulis/core` sérialisée |

`match_actions` est le log source de vérité (invariant 2) ; le rejouer reconstruit l'état exact, mémoire fantôme comprise.

### `migrations/0002_users.sql` et `0003_sessions.sql`

Le premier état des comptes et des sessions, **entièrement remplacé par `0004`**. Gardés
tels quels : une migration jouée ne se réécrit pas.

---

### `migrations/0004_better_auth.sql`

Le passage à Better Auth. Le DDL des cinq tables est **généré** (`auth:schema`), pas écrit
à la main : la bibliothèque émet ses requêtes sur ces noms exacts.

| Table           | Rôle                                                                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`         | Identité : `email` unique, `email_verified`, `name`, et `player_id` vers le profil                                                                       |
| `accounts`      | Un moyen d'authentification par ligne. Le mot de passe vit ici, sous `provider_id = 'credential'` — c'est aussi là qu'atterriront les fournisseurs OAuth |
| `sessions`      | `token` (en clair), `expires_at`, `user_id`                                                                                                              |
| `verifications` | Jetons de vérification d'adresse et de réinitialisation                                                                                                  |
| `rate_limits`   | Compteurs de débit. `lastRequest` garde sa casse, non configurable                                                                                       |

Trois choses à savoir sur cette migration :

- **Les comptes existants sont repris**, leur empreinte PBKDF2 déménageant vers `accounts`.
  Elle reste vérifiable puisque le hasher du projet est branché dans la configuration.
- **Les sessions existantes sont perdues** : elles ne stockaient que l'empreinte du jeton,
  quand Better Auth a besoin du jeton. Chacun se reconnecte une fois.
- **Les horodatages changent de représentation.** Le schéma précédent comptait en
  millisecondes ; Better Auth écrit du **texte ISO 8601**. La migration convertit avec
  `strftime('%Y-%m-%dT%H:%M:%fZ', ms / 1000.0, 'unixepoch')`, et un test verrouille le
  format produit. C'est le piège de ce schéma : SQLite classe tout entier avant tout texte,
  donc comparer une échéance à un nombre de millisecondes est **toujours faux**, sans rien
  signaler. Le ménage nocturne compare des chaînes ISO pour cette raison.

### `migrations/0005_admin.sql`

Le greffon `admin`. Les cinq `ALTER TABLE` sont **générés** par `auth:schema` (`role`,
`banned`, `ban_reason`, `ban_expires` sur `users` ; `impersonated_by` sur `sessions`).
S'y ajoute une reprise : les comptes existants prennent le rôle `user`, celui que Better
Auth donne aux nouveaux. **Aucun administrateur n'est désigné par la migration.**

### `migrations/0006_handles.sql`

Écrite à la main — elle ne touche que `players`, que Better Auth ignore. Elle ajoute
`players.handle_changed_at` (millisecondes, `NULL` pour un pseudo jamais changé) et l'index
`players_handle_nocase` (`handle COLLATE NOCASE`), qui rend l'unicité insensible à la casse.

**Les pseudos qui ne diffèrent que par la casse sont départagés avant l'index**, sans quoi
sa création échouerait et la migration bloquerait le déploiement : le plus ancien garde son
pseudo, les autres reçoivent `-<6 caractères de leur identifiant>`, et `users.name` suit.
C'est arrivé sur la base locale du porteur du projet (`Cactus` / `cactus`). Leur
`handle_changed_at` reste `NULL` : ils peuvent changer de pseudo aussitôt.

### `migrations/0007_match_preparation.sql`

Écrite à la main. `matches` gagne `rated` (0 par défaut, donc les parties d'avant ne sont pas
classées), `setup` (JSON des pièces déployées, `NULL` sur une carte à position fixe — c'est
avec elles que le log se rejoue) et `rating_change_a` / `rating_change_b`. `players` gagne
`showcase` (JSON des faits exhibés). Nouvelle table `team_presets` (`id`, `player_id`,
`name`, `scenario`, `ruleset_version`, `team` en JSON, `is_default`, `created_at`,
`updated_at`), indexée par `(player_id, updated_at DESC)`.

### `migrations/0009_match_map.sql`

Écrite à la main. `matches` gagne `map`, la carte figée à la création (JSON de
`ScenarioSnapshot`) ; `NULL` pour les parties d'avant, qui repartent du registre. Seules
les requêtes de détail la lisent (`MATCH_DETAIL_COLUMNS`) : quelques kilo-octets par
partie, inutiles à une liste.

### `migrations/0013_chat_update.sql`

Écrite à la main. `messages` gagne `share_kind` (`replay`, `live` ou `player`, `CHECK`) et
`share_ref`, la seule référence de ce qu'un message partage. Table `message_reactions`, une
ligne par message et par joueur (clé primaire), **`ON DELETE CASCADE`** sur le message : la
purge des 90 jours et la suppression d'un compte emportent les réactions avec les messages
(`forgetPlayer()` efface en plus celles du joueur supprimé).

### `migrations/0012_match_debrief.sql`

Écrite à la main. `matches` gagne `debrief_left_a` et `debrief_left_b`, l'instant où chaque
joueur a quitté l'écran de fin (`leaveMyDebrief()`, le premier départ seul compte) ; `NULL`
tant qu'il ne l'a pas quitté. Les deux remplis, `readMyDebrief()` répond **410** : l'écran ne
se rouvre plus, pas même par son lien, et seul reste le replay de l'historique.

### `migrations/0011_handle_key.sql`

Écrite à la main. Ajoute `players.handle_key` et son index unique partiel (hors `NULL`).
SQLite ne sait pas retirer un accent : la migration ne remplit que les pseudos tout en
ASCII imprimable (`lower(handle)`, que 0006 tient déjà uniques) ; les autres sont complétés
par le ménage nocturne (`backfillHandleKeys()`, `maintenance.ts`), qui journalise
`handle-key-conflict` sur un doublon révélé (« Élodie » face à « élodie ») et le laisse
sans clé : c'est à un administrateur de renommer l'un des deux. Tant qu'un pseudo n'a pas
de clé, la recherche ne le trouve pas.

### `migrations/0010_integrity.sql`

Écrite à la main. Deux invariants que seul le code tenait passent au schéma :
`users_by_player` devient **unique** sur `users(player_id)` (hors `NULL`) — un profil de jeu
n'appartient qu'à un compte —, et `team_presets_one_default` interdit deux équipes par
défaut pour un même joueur, après avoir gardé la plus récente des éventuels doublons. Un
doublon de profil déjà présent fait échouer la migration, donc le déploiement qui la suit :
il se résout à la main.

### `migrations/0008_social.sql`

Écrite à la main. Tables `friendships` (paire ordonnée, `CHECK (player_low < player_high)`),
`friend_requests`, `blocks`, `messages` (index par paire, par destinataire non lu, par
date pour la purge), et deux colonnes de `players` : `allow_spectators` (1 par défaut) et
`online` (cache de présence, 0 par défaut).

## `wrangler.toml` — bindings et environnements

Bindings (type dans `apps/server/src/env.d.ts`) :

| Binding                                    | Type                           | Rôle                                                                                                                                         |
| ------------------------------------------ | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `DB`                                       | `D1Database`                   | La base                                                                                                                                      |
| `AUTH_SECRET`                              | `string` (secret)              | Signe les cookies de session. **À provisionner par environnement**                                                                           |
| `RESEND_API_KEY`                           | `string` (secret)              | Sans elle, aucun message ne part — donc aucune adresse vérifiable en déployé                                                                 |
| `MAIL_TO_CONSOLE`                          | `string` (`vars`)              | `on` en local et en test : sans clé, les courriers s'écrivent dans la console ; `off`, posé explicitement, dans chaque environnement hébergé |
| `MAIL_FROM`                                | `string` (optionnel)           | Expéditeur affiché                                                                                                                           |
| `MAIL_REPLY_TO`                            | `string` (optionnel)           | Adresse de réponse des courriers                                                                                                             |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `string` (secrets, optionnels) | Le client OAuth Google ; sans les deux, Google n'est pas proposé                                                                             |
| `OAUTH_PROXY_URL`, `OAUTH_PROXY_SECRET`    | `string` (secrets, optionnels) | Le proxy OAuth : posés sur la recette **et** les branches, jamais en production ni en local                                                  |
| `PASSWORD_BREACH_CHECK`                    | `string` (optionnel)           | `off` coupe le contrôle des fuites (tests, poste hors ligne)                                                                                 |
| `MATCH`                                    | `DurableObjectNamespace`       | Les parties                                                                                                                                  |
| `QUEUE`                                    | `DurableObjectNamespace`       | La file d'attente globale et les salons privés                                                                                               |
| `SOCIAL`                                   | `DurableObjectNamespace`       | Un canal social par joueur ; migration DO `v3`                                                                                               |
| `ASSETS`                                   | `Fetcher`                      | Le client statique, servi depuis `../web/dist`                                                                                               |

Environnements déclarés : le bloc par défaut (`local`), puis `[env.staging]`,
`[env.production]`, et un bloc par environnement de branche créé — aujourd'hui
`[env.feature-engine]`.

Deux contraintes à connaître avant de toucher aux domaines :

- **`custom_domain = true`** fait créer par wrangler l'enregistrement DNS et le
  rattachement : rien à cliquer dans le tableau de bord. Le token de la CI doit porter
  `Zone:Workers Routes:Edit` et `Zone:Zone:Read` en plus des permissions Workers/D1.
- **Un seul niveau sous la zone**, délibérément. Le certificat universel de Cloudflare
  couvre `0kl.fr` et `*.0kl.fr`, mais **pas** `*.*.0kl.fr`. Un nom du type
  `staging.occulis.0kl.fr` exigerait Advanced Certificate Manager, payant — d'où
  `occulis-staging.0kl.fr` et non `staging.occulis.0kl.fr`.

**Les bindings ne sont pas hérités par les environnements nommés** : toute commande visant
`staging` ou `production` doit porter `--env`, sinon wrangler ne lit que la configuration
par défaut et ne voit qu'`occulis-local`. C'est ce que produit `envFlag()`
(`tooling/infra/src/config.ts`).

---

## Les tests

201 tests, la plupart **dans workerd** via `@cloudflare/vitest-plugin` (vitest 4) :
`pnpm --filter @occulis/server test`. Les tests lisent `env` et appellent le Worker par
`exports.default.fetch()`, tous deux de `cloudflare:workers` ; `test-setup.ts` en déclare
les types (`Cloudflare.Env`, `GlobalProps.mainModule`).

| Fichier                              | Où      | Ce qui est verrouillé                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------ | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `seating.test.ts`                    | Node    | Jeton → camp, refus d'un jeton inconnu ou vide, autorité de tour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `pairing.test.ts`                    | Node    | File d'attente, remplacement d'une attente en double, appariement du plus ancien                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `rooms.test.ts`                      | Node    | Codes sans caractères confondables et déterministes, saisie normalisée, salon rendu à l'hôte qui revient, salon consommé une seule fois, code libre au tirage suivant                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `match-do.integration.test.ts`       | workerd | 403 sans jeton, **carte figée à la création et jouée même si elle diffère du registre**, **mêmes vues après éviction du cache (rejeu depuis D1)**, **clôture retentée sans double Elo**, **coup mal formé ignoré sans rien écrire au log**, **aucune partie ni aucun profil créé par une requête anonyme**, **annonce du déploiement** (zones, équipe par défaut, cartes, temps restant), **coup refusé pendant le déploiement, équipe invalide ou illisible refusée**, **verrou annoncé aux deux camps et seconde équipe refusée**, **démarrage à deux équipes sans fuite de pièce adverse**, `setup` écrit en base, **échéance par l'alarme qui pose l'équipe par défaut**, refus hors tour, **abandon hors tour estampillé du siège**, **forfait d'un siège absent au-delà de `ABSENCE_MS`**, **retour à temps qui efface l'absence**, **plaques des deux camps à chaque connexion**, **absence annoncée à l'adversaire avec le temps avant forfait, puis le retour**, **absence en cours redite à la reconnexion**, coup appliqué + écrit au log + diffusé, clôture en base sans Elo pour une partie privée, **Elo des deux joueurs à la fin d'une partie classée**, refus de protocole |
| `rating.test.ts`                     | Node    | Espérance à Elo égal, variations opposées, victoire du moins bien classé mieux payée                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `http.test.ts`                       | workerd | Corps lu en objet ; illisible, `null`, tableau, nombre ou texte → `{}`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `feats/feats.test.ts`                | Node    | Statistiques dans l'ordre des fins (plus longue série), aucun fait sans partie, déblocage par seuil dans l'ordre du catalogue, **exhibition limitée aux faits débloqués, sans doublon, trois au plus**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `legacy-routes.test.ts`              | Node    | Anciennes adresses françaises → anglaises, jeton conservé, paramètres renommés, adresses actuelles intactes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `security-headers.test.ts`           | Node    | Chaque en-tête de sécurité posé, statut, type et corps conservés, encadrement interdit, redirection sécurisée malgré ses en-têtes figés                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `me/preparation.integration.test.ts` | workerd | Elo du profil, **une seule équipe par défaut même créées en même temps**, **faits calculés depuis les parties et exhibition refusée hors déblocage**, presets créés, listés, renommés, changés de défaut et supprimés **pour le seul joueur de la session**, équipe invalide, nom vide et limite refusés                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `proposals.test.ts`                  | Node    | Quinze secondes, réglée à deux acceptations seulement, acceptation étrangère ignorée, **remise en tête de qui avait accepté**, échéance, recherche par joueur, `requeueFront()`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `queue-do.integration.test.ts`       | workerd | **Proposition avant toute partie, acceptations annoncées**, **refus : l'un remis en file, l'autre sorti**, **connexion fermée = refus**, **échéance par l'alarme**, deux joueurs appariés sur une même partie avec des sièges distincts, partie réellement joignable, **401 sans session et sur identité forgée dans l'URL**, salon privé apparié par son code (casse et espaces pardonnés, hôte en A), salon consommé une seule fois, refus d'un code inconnu et de son propre code                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `auth/password.test.ts`              | workerd | **Plafond de 100 000 itérations par passe jamais dépassé**, coût effectif conforme à l'OWASP, aller-retour hachage/vérification, salage, paramétrage inscrit dans l'empreinte, lecture de la forme d'avant le chaînage, empreinte illisible rejetée sans lever ; **contrôle des fuites : seul le préfixe part**, leurres ignorés, **service en panne laissé passer**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `auth/handle.test.ts`                | workerd | Normalisation NFKC, longueur en code points, écritures non latines, **refus des invisibles et du bidi**, symboles, emoji et diacritiques empilés, **noms réservés sous toutes leurs formes**, pseudo dérivé (nettoyage, suffixes, repli), profil anonymisé imprenable                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `auth/mail.test.ts`                  | workerd | Lien présent en texte et en HTML, **échappé**, aucune couleur transparente ni propriété CSS, **valeur utilisateur échappée**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `auth/auth.integration.test.ts`      | workerd | Inscription et profil créés ensemble, **un profil par compte (index unique)**, session reconnue, jeton inventé refusé, attributs du cookie, **jeton lu en base insuffisant pour ouvrir une session**, mot de passe faux, **réponses indiscernables entre adresse inconnue et mot de passe faux**, adresse et pseudo uniques **sans compte orphelin**, mot de passe trop court, déconnexion, **limitation de débit**, **réinitialisation de bout en bout**, **file fermée sans adresse vérifiée**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `admin/paging.test.ts`               | Node    | Taille de page bornée, décalage négatif refusé, valeur illisible ignorée, statut inconnu écarté                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `auth/anonymize-player.*.test.ts`    | workerd | Suppression par le joueur puis par un administrateur : pseudo anonyme, relations et presets effacés ; **anonymisation en panne rattrapée par le ménage**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `me/me.integration.test.ts`          | workerd | **401 sans session**, profil du seul compte de la session, pseudo changé dans les deux tables **puis délai imposé**, **collision insensible à la casse**, nom réservé, bidi, **`POST` d'une autre origine refusé**, pseudo normalisé et réservé à l'inscription, **sessions listées sans jeton**, **révocation refusée sur la session d'un autre compte**, fermeture des autres sessions, **changement de mot de passe qui ferme les autres sessions même sans le demander**, **replay refusé en cours (409) et à un tiers (404)**, **replay où une pièce adverse n'apparaît que sur une case vue**, résultat de chaque point de vue, **usurpation : profil lisible, sept routes de compte refusées**, **suppression par le lien puis profil anonymisé**, **limite des demandes de réinitialisation**, `/.well-known/change-password`                                                                                                                                                                                                                                                                                                                                                       |
| `admin/admin.integration.test.ts`    | workerd | **401 anonyme et 403 joueur ordinaire, sur nos routes comme sur celles du greffon**, `admin` dans `/api/auth/me`, **`POST` d'une autre origine refusé**, **usurpation signalée par `/api/auth/me`, back-office fermé pendant, session rendue à l'arrêt**, **usurpation d'un administrateur refusée**, liste des comptes avec rôle et `playerId`, **suspension qui ferme les sessions et la connexion**, puis levée, **renommage refusé par les routes de Better Auth**, parties filtrées par joueur et paginées, log rejoué avec son camp, une image par coup où chaque camp voit ses pièces, **bilan correct quel que soit le siège**, **renommage des deux tables d'un geste, intactes sur un pseudo pris**                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `social/relations.test.ts`           | workerd | Paire canonique, **blocage subi jamais affiché**, demande croisée acceptée, soi / profil sans compte / ami existant refusés, `UNAVAILABLE` sans nommer le blocage, plafond des demandes, **garde du spectateur : propre partie, non-ami, refus, partie finie**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `social/chat.test.ts`                | workerd | Message normalisé, caractères de contrôle retirés, vide et trop long refusés ; bornes de la recherche par préfixe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `social/social.integration.test.ts`  | workerd | Demande → acceptation → liste → retrait, **demande croisée**, soi et inconnu refusés, **401 et autre origine**, recherche par préfixe sans casse, **blocage : amitié coupée, bloqueur invisible, demande et message refusés**, **fiche et historique refusés à un non-ami, replay vu du camp de l'ami**, message poussé en direct, non-lus, **débit de 20 par minute**, **présence annoncée puis retirée à la fermeture**, **défi accepté une seule fois, `matched` des deux côtés**, défi refusé sans le jeu, **spectateur : vue identique sans coups légaux, action refusée, compteur ; adversaire, non-ami et refus rejetés**, **suppression du compte qui efface relations et messages**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `maintenance.integration.test.ts`    | workerd | Purge des sessions périmées, des vérifications expirées et des compteurs retombés, **des seuls profils orphelins anciens sans partie**, **anonymisation rattrapée sur les seuls profils anciens sans compte, sans effet au second passage et bornée par nuit**, et **format de conversion des horodatages de la migration**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

**Les tests d'intégration sont aussi le test d'hibernation** que `docs/architecture.md` (§7, point 7) réclame :
`webSocketMessage()` et `webSocketClose()` ne sont appelés que sur un socket accepté par
`ctx.acceptWebSocket()`. Passer à `server.accept()` — la variante qui empêche
l'hibernation et multiplie le coût par ~20 000 — ferait taire ces gestionnaires et
échouer tout le fichier.

Quatre choses ont été trouvées en exécutant le vrai runtime, qu'aucun test unitaire ne
voyait : la contrainte de clé étrangère de `matches` qui faisait échouer toute création de
partie ; l'absence de `webSocketClose()` sur `MatchDO`, qui levait une exception non
rattrapée à **chaque** déconnexion ; le ménage nocturne qui ne supprimait rien, ses
échéances étant comparées à un nombre quand la base contient du texte ISO ; et la route de
réinitialisation, qui répondait `404` sous son ancien nom `/forget-password` — le test qui
la couvrait comparait deux statuts égaux, et deux `404` le satisfaisaient. Il exige
désormais `200`.

Les outils communs des suites (inscription, cookie, IP distinctes) vivent dans
`test-helpers.ts`, pas dans un fichier de test : importer un fichier de test depuis un autre
y rattache ses `describe`, et la suite d'origine se retrouvait vide. `vitest.config.ts`
pose `PASSWORD_BREACH_CHECK=off` : aucun appel sortant depuis la suite.

`vitest.config.ts` lit les vraies migrations (`readD1Migrations`) et les applique à la base
de test : le schéma testé ne peut pas dériver de celui qui est déployé. Le stockage — D1
comme celui des Durable Objects — est isolé par fichier de test, les migrations étant
rejouées pour chacun (`test-setup.ts`) ; à l'intérieur d'un fichier, chaque test crée ses
propres comptes et parties sous des identifiants tirés au hasard.

Il crée aussi `apps/web/dist` s'il manque : le plugin fait lire `wrangler.toml` par wrangler,
qui refuse de démarrer quand le dossier d'`[assets]` est absent. Ce dossier vient du build
du client, qui ne précède pas les tests — ni en CI (`typecheck → lint → test → build`), ni
sur un dépôt fraîchement cloné. Aucun test ne sert d'asset : il n'a qu'à exister.

`compatibility_flags = ["nodejs_compat"]` est exigé par le pool. Le drapeau ne fait
qu'ajouter des API Node disponibles ; le Worker n'en utilise aucune.

## Invariants à ne pas casser

1. **Invariants 1 à 5 de [docs/architecture.md](../architecture.md#invariants).** `acceptWebSocket()` jamais `accept()`, aucun verrou
   dans le DO, `viewFor()` seul envoyé, déterminisme de `core` (dépendance dure de `load()`).
2. **Écrire le log avant de diffuser.** Sinon un client peut voir un état que la source de
   vérité ignore.
3. **Ne jamais retirer une version du registre de rulesets** tant qu'une partie peut la
   référencer.
4. **Tout DO qui accepte des sockets hibernables définit `webSocketClose()`.** Sans lui,
   le runtime lève une exception non rattrapée à chaque déconnexion.
5. **Le schéma des tables Better Auth est généré, jamais édité.** `auth:schema` fait foi ;
   une colonne renommée à la main casse silencieusement les requêtes de la bibliothèque.
6. **Les échéances en base sont du texte ISO 8601.** Les comparer à un nombre de
   millisecondes est toujours faux et ne signale rien.
7. **Le pseudo s'écrit dans les deux tables à la fois.** `users.name` et
   `players.handle` ne changent que par `renamePlayer()` (admin) et `changeHandle()`
   (joueur), et à la création par le crochet d'inscription ; le crochet qui refuse `name`
   sur les routes de Better Auth en est la garde. Tout pseudo passe `checkHandle()`.
8. **Toute route `/api/admin/*` passe par la garde de rôle de `handleAdmin()`.** Une
   route ajoutée hors de ce préfixe ne la reçoit pas.
9. **Toute requête de `me/queries.ts` est bornée par l'identifiant de la session.** Jamais
   par le seul identifiant venu de l'URL.
10. **Une session d'emprunt ne modifie pas le compte.** Une route de compte ajoutée à
    Better Auth (un greffon) doit rejoindre `ACCOUNT_MUTATIONS`, une route `/api/me/*` en
    `POST` hérite de la garde de `handleMe()`.
11. **Le replay joueur n'existe que pour une partie finie.** Une partie en cours est
    refusée (409) : `frameOf()` révèle la position complète.
12. **Google n'est pas un `trustedProvider`.** L'y déclarer lèverait les deux garde-fous de
    la liaison automatique, dont celui qui empêche la capture d'un compte par une adresse
    inscrite d'avance.

## Non implémenté

- **Google est le seul fournisseur.** Discord, Apple ou Steam restent ouverts
  (`docs/architecture.md` section 7) ; un fournisseur ajouté reprend la même liaison et le
  même pseudo dérivé.
- **Pas de clés d'accès (passkeys)**, bien que Better Auth ait un greffon : ce serait le
  pas suivant pour les gestionnaires de mots de passe.
- **Aucune authentification à deux facteurs**, bien que le greffon existe — elle serait
  pourtant la bienvenue sur les comptes administrateurs.
- **Aucun journal des actions d'administration.** Qui a suspendu ou renommé qui n'est
  consigné nulle part. Seule l'usurpation laisse une trace, `sessions.impersonated_by`, et
  elle disparaît avec la session.
- **`trustedOrigins` n'est pas configuré.** Sans lui, un client Electron — qui n'est plus
  de même origine — se verra refuser les routes qui changent l'état.
- **Le corps de réponse de Better Auth expose `id`, `playerId` et le jeton brut** à
  l'inscription, à la connexion et au changement de mot de passe (inutilisable sans la
  signature du cookie), là où `/api/auth/me` s'en garde. Ce sont les identifiants du compte qui les
  reçoit, mais c'est un écart à l'intention initiale des routes du projet.
- **La signature de `sendLetter()` ignore les rebonds.** Un envoi refusé par Resend est
  journalisé, sans que personne ne l'apprenne.
- **Aucun classement** — l'Elo existe (`rating.ts`), mais rien ne range les joueurs entre eux.
- **Aucune modération des messages privés** : ni signalement, ni lecture par le
  back-office. Le blocage et la purge à 90 jours sont les seuls recours.
- **Le cache de présence peut mentir** si une instance `SocialDO` disparaît sans que ses
  sockets se ferment : `players.online` reste à 1 jusqu'à la prochaine connexion du joueur.
- **Un spectateur n'est pas renvoyé** quand l'amitié tombe ou que le joueur refuse les
  spectateurs en cours de partie : la garde ne joue qu'à la connexion.
- **Aucune reprise de file après hibernation du `QueueDO`.** Les attentes dont le socket a
  disparu sont purgées à l'appariement suivant, pas activement. Les salons privés suivent
  la même règle : un salon dont l'hôte est parti n'est retiré qu'à la prochaine entrée.
- **Un salon privé n'expire pas de lui-même.** Tant que son hôte tient le socket ouvert,
  le code reste valable sans limite de durée.
- **Les tests tournent sur le runtime déployé.** Depuis le 2026-10-21,
  `@cloudflare/vitest-plugin` embarque un workerd plus récent que la `compatibility_date`
  de `wrangler.toml` : la suite éprouve hibernation, alarmes et rejeu sur le comportement de
  production, et non plus sur un workerd de 2024. Le plugin a remplacé
  `@cloudflare/vitest-pool-workers`, déprécié.
- **`VITE_SERVER_URL` n'existe nulle part dans le code**, contrairement à ce que
  `tooling/infra/CLAUDE.md` laisse entendre. Sur le web, le client étant servi par le même Worker, une
  URL relative suffit. La contrainte « URL gravée dans le binaire » ne vaudra que pour la
  future distribution Electron, où le client n'est plus de même origine.

## Lecture des messages entrants

Aucun message WebSocket n'est casté : `MatchDO`, `QueueDO` et `SocialDO` passent par
`parseClientMessage()`, `parseQueueClientMessage()` et `parseSocialClientMessage()`
(`packages/protocol/src/parse.ts`). Chaque objet est reconstruit champ par champ — un coup
garde `kind`, `pieceId` et des coordonnées entières, rien d'autre ; le `player` d'un abandon
n'est jamais repris du client. Un message illisible (JSON invalide, genre inconnu, champ de
mauvais type, intention de file absente) est ignoré ; une équipe illisible reste refusée par
`malformed-team`. C'est ce qui garantit que le log D1 ne contient que des actions canoniques.
