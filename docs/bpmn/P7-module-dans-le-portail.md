# P7 — Ouverture d'un module dans le portail et dialogue par messages

Diagramme : [`P7-module-dans-le-portail.bpmn`](P7-module-dans-le-portail.bpmn)

**Déclencheur** : l'agent clique une carte ou un menu du portail.
**Participants** : Agent ; Portail (fenêtre de tête) ; Module (iframe `prFrame`) ; Serveur (boîte noire, routes `/api/modules/…` après S2). Portail et module sont deux fenêtres : ils ne se parlent que par `postMessage`, d'où deux pools et des flux de messages.

## Étapes

1. Le portail charge, une fois, le registre (super-menus et cartes). Un 401 fait perdre la session (P2) ; toute autre erreur — statut d'échec, réseau, corps qui n'a pas la forme d'un registre — donne un registre vide **marqué en échec**, redemandé au clic suivant.
2. Registre en échec → « Le serveur n'a pas pu fournir la liste des modules » (toast d'erreur au clic sur une carte) ; module absent d'un registre lu → « Module indisponible. » ; sinon plein écran et iframe sur la `src` du manifeste.
3. Dans le cadre, le module pose le socle (`fetch` enveloppé, langue, thème), lit ses super-menus, puis sert l'agent (P3, P8).
4. Trois issues :
   - **retour demandé** : `postMessage({ type: 'oasis:back-portal' }, '*')` ;
   - **autre module** : le cadre navigue vers lui ;
   - **réponse 401** : la fenêtre de tête part à la connexion.
5. Le portail écoute `window.message` :
   - `oasis:back-portal` → défaire le plein écran, aller à l'accueil ;
   - `…:page` → garder le plein écran ; tout autre type est ignoré.

## Règles et leur source

| Règle | Code |
|---|---|
| Registre chargé une fois ; rejouable après connexion | `frontend/portail/modules-hote.ts:90-106, 146-167` |
| Super-menus filtrés par rôle, puis par carte du module courant | `server.js:420-431` ; `frontend/socle/chrome.ts:272-283` |
| L'iframe prend la `src` déclarée par le manifeste | `frontend/portail/modules-hote.ts:122-135` |
| Retour au portail par message | `frontend/socle/chrome.ts:268-270` ; `modules-hote.ts:137-144, 170-177` |
| Les modules signalent leur page par `<préfixe>:page` | `frontend/mesures/coquille.ts:184` ; `public/modules/execution/index.html:132` |
| Navigation entre modules dans le même cadre | `frontend/socle/chrome.ts:243-246` |
| Session perdue dans le cadre : `window.top` part à la connexion | `frontend/socle/requete.ts:40-50` |

## Fins

Accueil du portail · « Module indisponible » · registre en échec · session perdue · autre module dans le même cadre.

## Écarts

- **[lu] Ni l'origine ni la source du message ne sont vérifiées** (`modules-hote.ts:171-177`), et le module envoie avec la cible `'*'` (`chrome.ts:269`). Toute fenêtre qui tient une référence au portail peut le renvoyer à l'accueil ou le mettre en plein écran. La portée se limite à la navigation : aucune donnée ne passe par ces messages. → **Mesuré puis corrigé le 8 décembre 2026** : un message adressé par la fenêtre du portail elle-même, ou un message d'origine étrangère attribué au cadre, ramenait le portail à l'accueil. L'hôte n'accepte plus que les messages de l'origine du portail dont la source est la fenêtre du cadre `#prFrame` ; les trois émetteurs (`chrome.ts`, `mesures/coquille.ts`, `ramp/app-coquille.ts`) visent l'origine du portail et non plus `'*'`. Suite parcours : « un message qui ne vient pas du cadre du module reste sans effet », et le retour part désormais du cadre lui-même — l'ancien contrôle l'adressait depuis la fenêtre du portail, chemin qu'aucun module n'emprunte.
- **[lu]** Une erreur du registre autre que 401 donne un registre vide (`modules-hote.ts:101-104`), qui s'affiche « Module indisponible » sans dire que le serveur a échoué. → **Mesuré puis corrigé le 8 décembre 2026**, et c'était plus grave que lu : un 500 au corps JSON (`{ error }`) était pris pour le registre lui-même, `forEach` levait sur cet objet, et `demarrer()` s'arrêtait avant `naviguer('home')` — **le portail n'affichait pas son accueil**. Un 500 illisible, lui, donnait au clic le toast vert « Module activé — interface métier en attente d'intégration ». Le registre n'est désormais retenu que s'il en a la forme ; un échec est marqué (`registreEnEchec()`), annoncé au clic par un toast d'erreur traduit, et redemandé au clic suivant. Suite parcours : « registre en échec : le clic dit, en erreur, que le serveur a échoué » (rouge avant : aucune carte rendue) et « registre rendu : le même clic ouvre le module ».
