# P2 — Session expirée et reprise

Diagramme : [`P2-session-expiree-reprise.bpmn`](P2-session-expiree-reprise.bpmn)

**Déclencheur** : un geste de l'agent (ou le retour du réseau) après plus de `sessionTimeoutMinutes` d'inactivité.
**Participants** : Agent de l'AAC ; OASIS — couloirs Socle navigateur (portail ou module), Serveur.
**Appelle** : S2, P1.

## Étapes

1. Le `fetch` enveloppé pose `X-OASIS-Request` et fusionne deux écritures identiques en vol.
2. S2 contrôle la session. Valide → la requête est traitée et l'écran se met à jour.
3. Expirée → le serveur répond 401. Ce qui suit dépend de l'émetteur :
   - **un écran, dans le portail** : la requête refusée attend, et la page de connexion s'ouvre **par-dessus** l'écran, qui reste en place avec sa saisie (`reconnexion.ts`). L'agent se reconnecte (P1). Le même compte : le voile se retire et la requête repart d'elle-même. Un autre compte, ou un mot de passe à changer : la page repart de l'accueil, sans l'écran, la saisie ni la requête en attente. Passé huit heures, la page part à la connexion ;
   - **un écran sans portail** (module ouvert seul, page rechargée sans session) : `sessionPerdue()` envoie la fenêtre de tête vers `/login.html`. La place retenue est rouverte une fois, pour le même compte, pendant huit heures ;
   - **le rejeu de la file hors ligne** (RAMP, SURV) : dans le portail, l'envoi attend la reconnexion comme toute requête, puis la file continue. Hors du portail, le rejeu s'arrête, l'entrée reste **en attente** et l'ordre est préservé ; le bandeau dit de se reconnecter, et le chargement qui suit la reconnexion rejoue la file. Un autre refus du serveur marque l'entrée en échec et la garde pour un humain.

## Règles et leur source

| Règle | Code |
|---|---|
| Pas de minuteur côté navigateur ; `/api/politique-session` n'est lu que par la page des cookies | `server.js:198-203` ; `frontend/portail/pages/cookies-page.ts:34` |
| `fetch` enveloppé une fois ; POST et DELETE identiques fusionnés | `frontend/socle/requete.ts:64-129` |
| Une requête refusée faute de session attend, puis repart une fois ; la connexion, la déconnexion et les relevés de fond n'attendent pas | `frontend/socle/requete.ts`, `attendLaSession` et `fetchMarque` |
| Le portail vérifie lui-même qui est revenu (`/api/me`) : le message du cadre ne le dit pas | `frontend/portail/reconnexion.ts`, `conclure` |
| `sessionPerdue()` se reconnecte sur place si le portail est là ; sinon elle ne part qu'une fois et vise `window.top` | `frontend/socle/requete.ts`, `sessionPerdue` |
| L'appelant reçoit quand même une erreur, traduite | `frontend/socle/commun.ts:326-332` |
| Après reconnexion, `/` ; le portail y rouvre la place retenue si elle revient au même compte | `frontend/portail/pages/login-page.ts:132, 191` ; `frontend/socle/requete.ts`, `retenirLaPlace` et `reprendreLaPlace` ; `frontend/portail/demarrage.ts`, `demarrer` |
| Rejeu : un refus du serveur marque l'entrée en échec, sans la jeter | `frontend/socle/hors-ligne.ts:196-208` |
| Les entrées en échec ne sont pas rejouées | `frontend/socle/hors-ligne.ts:180-182` |
| Un 401 au rejeu arrête la file sans marquer d'échec ; une entrée tombée sur un 401 est remise en file au chargement | `frontend/socle/hors-ligne.ts`, `rejouer` et `remettreLesRefusDeSession` |

## Fins

Écran à jour · session neuve, écran et saisie en place, requête renvoyée · session neuve à la même page, sans la saisie (page rechargée) · session neuve sur l'accueil (autre compte) · saisie différée en attente de reconnexion · saisie différée refusée, à reprendre.

## Écarts

- **[lu] Pas de reprise.** La page quittée n'est pas retenue (`login-page.ts:132`), et ce qui était saisi dans l'écran est perdu avec lui. Aucun avertissement n'arrive avant l'expiration, faute de minuteur. → **La page : mesuré puis corrigé le 8 décembre 2026.** Dans un navigateur, un module ouvert depuis sa carte, le cookie retiré, un appel du module en 401 : la reconnexion posait l'agent sur l'accueil. La place est désormais retenue et rouverte pour le même compte, une fois, et seulement si c'est une page de `/modules/` (`tests/smoke/reprise.navigateur.smoke.js`, quatre contrôles). **La saisie : mesuré puis corrigé le 12 décembre 2026.** Une carence remplie dans CARE, la session coupée, « Enregistrer » : après reconnexion, le volet avait disparu et le serveur n'avait rien reçu. L'écran reste désormais en place sous la page de connexion, et l'enregistrement part au retour du même compte, une seule fois ; reconnecté dans un autre onglet, le premier se rouvre quand on y revient (`tests/smoke/reprise.navigateur.smoke.js`, douze contrôles). *Restent ouverts* : une page rechargée, ou un module ouvert hors du portail, perdent encore la saisie ; et le voile verrouille l'écran sans effacer les données déjà affichées de la mémoire de l'onglet. **L'avertissement : mesuré puis corrigé le 10 décembre 2026.** La mesure a d'abord trouvé pire que l'absence de préavis : l'échéance n'arrivait jamais tant que le portail restait ouvert. Le relevé des notifications, toutes les soixante secondes, prolongeait la session comme un geste. Délai réglé à une minute : une session relevée toutes les vingt secondes répondait encore 200 après quatre-vingt-deux, quand la session témoin, restée sans activité, était coupée (401). Une requête marquée de fond (`X-OASIS-Fond`) lit désormais la session sans la prolonger ; le relevé des notifications l'est. Mesure rejouée : la session relevée tombe à l'échéance (401 à soixante secondes). Le portail demande l'échéance au serveur (`GET /api/session`, qui ne prolonge pas) — les requêtes du cadre d'un module la repoussent sans qu'il les voie — et ouvre un avertissement à deux minutes, avec son décompte et « Rester connecté » (`POST /api/session/prolonger`). Une activité dans le cadre le referme d'elle-même ; à l'échéance, le serveur consulté, la place est retenue et l'agent ramené à la connexion (`frontend/portail/expiration.ts`). Contrôles : unitaires (deux), socle (deux), `expiration-navigateur` (cinq).
- **[lu] Une session expirée pendant une coupure bloque toute la file hors ligne.** Au retour du réseau, chaque entrée reçoit 401 et passe en échec (`hors-ligne.ts:196-208`). Elle n'est pas rejouée après reconnexion (`180-182`) : un humain doit la reprendre, alors que la cause est seulement la session. Non vérifié dans un navigateur. → **Mesuré puis corrigé le 8 décembre 2026** : dans un navigateur, saisie différée hors réseau puis cookie de session retiré au retour du réseau, l'entrée passait « à reprendre » avec le statut 401, et le restait après reconnexion et rechargement. Un 401 arrête désormais le rejeu sans marquer l'entrée ; le bandeau dit « session expirée — reconnectez-vous pour envoyer ce qui attend » ; au chargement, la file repart, et les entrées qu'un rejeu antérieur avait marquées sur un 401 y sont remises. Suite parcours : trois contrôles « session expirée au rejeu » et « après reconnexion », rouges avant le correctif.
