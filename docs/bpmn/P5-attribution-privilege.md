# P5 — Attribution d'un privilège (Gestion des Droits)

Diagramme : [`P5-attribution-privilege.bpmn`](P5-attribution-privilege.bpmn)

**Déclencheur** : un administrateur enregistre les droits d'un compte dans l'écran DROITS (un module à la fois : `window.DR_MODULE`, PLAN par défaut — `frontend/droits/i18n.ts:457`).
**Participants** : Administrateur (SUPERADMIN ou ADMIN) ; OASIS — couloirs Module DROITS (écran), Serveur, Magasin (`module_rights`).
**Appelle** : S2, S1 (journal du socle, puis journal du module).

## Étapes

1. `PUT /api/m/droits/<module>/users/<compte>` avec `{ privilege, scopes }`.
2. Gardes du socle : origine (403), forme du corps (400), S2 (401 ou 429).
3. Refus successifs :
   - rôle autre que SUPERADMIN ou ADMIN : 403 ;
   - compte inconnu : 404 ;
   - module absent de ses modules : 400 `no_module_access` ;
   - rôle non géré pour ce module : 400 `role_hors_perimetre` ;
   - privilège inconnu : 400 `unknown_privilege`.
4. Les portées sont normalisées : domaine exigé, doublons ôtés, organismes connus seulement pour PRESTATAIRE.
5. LECTEUR sans portée → l'entrée du compte est retirée (retour au défaut) et `DROITS_MODULE_DEFAUT` est journalisé. Sinon l'entrée est écrite et `DROITS_MODULE_MODIFIES` journalisé.
6. Réponse ; l'écran relit la liste. En parallèle, l'audit s'inscrit dans la chaîne du module réglé (celle de PLAN jusqu'au 8 décembre 2026).

## Règles et leur source

| Règle | Code |
|---|---|
| Gérer les droits est réservé aux rôles SUPERADMIN et ADMIN, non au privilège GESTIONNAIRE | `src/module_rights.js:167, 307` |
| Privilèges : GESTIONNAIRE, VALIDATEUR, CONTRIBUTEUR, LECTEUR ; PRESTATAIRE en plus pour SURV et RAMP | `src/module_rights.js:17-31` |
| Rôles gérés : SUPERADMIN, ADMIN, AAC ; ADMIN_PRESTATAIRE en plus pour SURV et RAMP | `src/module_rights.js:37-44` |
| Défaut LECTEUR : absence d'entrée | `src/module_rights.js:19, 59-63, 331-335` |
| Portées : domaine connu obligatoire, secteur de ce domaine, privilège de portée parmi les cinq (AUCUN compris), une seule par couple domaine-secteur ; toute ligne fautive refusée (400 `portee_invalide`) | `src/module_rights.js:133-143` |
| Portées d'organisme : organismes connus du référentiel seulement | `src/module_rights.js:148-155` |
| Écriture atomique de `module_rights`, instantané mis à jour | `src/module_rights.js:68-76` ; `src/instantane.js:104-109` |
| La liste des comptes, et depuis le 6 décembre 2026 l'écriture, sont filtrées par instance | `src/module_rights.js:278-318` |

## Fins

Liste à jour (défaut ou droits posés) · 400, 401, 403, 404, 429.

## Écarts

- **[lu] Pas de cloisonnement par instance à l'écriture.** La liste est filtrée par l'instance de l'administrateur (`module_rights.js:282-283`), mais le `PUT` cherche le compte dans tout l'annuaire (`310`). Un ADMIN d'une AAC peut modifier les droits d'un compte d'une autre s'il connaît son identifiant. → **Mesuré puis corrigé le 6 décembre 2026** : l'ADMIN obtenait 200 et le privilège était écrit ; le `PUT` cherche désormais le compte dans la population filtrée de la liste, et répond 404 `unknown_user` au-delà (suite droits, « droits hors instance »). Le super-administrateur régional, comme pour la liste, n'agit que sur l'instance qu'il a prise en barre supérieure.
- **[lu] Les droits de tous les modules s'inscrivent dans le journal de PLAN** : le manifeste de DROITS déclare `auditModule: "PLAN"` (`src/modules/droits/module.json`), et l'action est `DROITS` (`src/module_audit.js:55`). Un droit SURV ne figure donc pas dans la chaîne de SURV. → **Mesuré puis corrigé le 8 décembre 2026** : un `PUT` sur un compte de SURV laissait la chaîne de SURV à 0 et portait celle de PLAN à 1 ; le journal de SURV, tel que l'écran l'affiche, ne disait pas qui en avait changé les droits. Le manifeste de DROITS déclare désormais `auditSelonModule: true` : `module_loader.js` résout la chaîne à la requête, d'après le code de l'URL, parmi les chaînes que les modules déclarent — un code inconnu retombe sur PLAN, sans chaîne parasite. Les entrées passées restent dans la chaîne de PLAN : une chaîne scellée ne se réécrit pas. Suite droits, « chaîne du module » ; la lecture Java du journal la voit à travers la passerelle. Au passage, le contrôle « chaîne d'audit intègre » testait `ok`, champ que `/audit/verify` ne renvoie pas (il renvoie `valid`) : il ne pouvait pas échouer ; il teste `valid === true`.
- **[lu] Deux lectures de l'accès divergent.** `can()` lit l'absence de liste `modules` comme « tout accès » (`module_rights.js:99`) ; `/me` et `/my-access` la lisent comme « aucun accès » (`218, 255`). Un écran peut donc dire « pas d'accès » à un compte que le serveur laisse écrire. → **Mesuré puis corrigé le 8 décembre 2026.** Le cas n'est pas théorique : les trois comptes d'amorçage n'ont pas de liste — seul le jeu d'essai en donne une à chacun, d'où le silence des contrôles. Sur une installation neuve, l'administrateur ouvrait PLAN, `/me` et `/my-access` lui répondaient `hasAccess: false`, la gestion des droits ne le listait pas et refusait ses droits (`no_module_access`). Une seule règle désormais, `ouvertA` — celle de `accesAuModule` et de l'accueil du portail : liste absente, tous les modules ; super-administrateur, toujours — lue par `/me`, `/my-access`, la liste, les évaluateurs et l'écriture, côté Node comme côté Java (`MoteurDeDroits.ouvertA`). Conséquence voulue : le super-administrateur figure dans la liste de chaque module (suite droits, « installation neuve » ; `AccesAuModuleTest`).
- **[lu]** Une portée invalide est ôtée sans être signalée (`module_rights.js:141-142`) : l'administrateur croit l'avoir posée. → **Mesuré puis corrigé le 7 décembre 2026** : le `PUT` répondait 200, ôtait un secteur hors de son domaine, un privilège inconnu ou un doublon, et **enregistrait** un domaine inexistant. Il répond désormais 400 `portee_invalide` avec `details` — le rang de chaque ligne fautive et son motif (`domaine_manquant`, `domaine_inconnu`, `secteur_inconnu`, `privilege_inconnu`, `portee_en_double` ; en mode Prestataire `prestataire_manquant`, `prestataire_inconnu`) — et n'écrit rien. Les portées domaine/secteur envoyées avec le privilège Prestataire restent écartées sans erreur : elles n'y ont pas de sens (suite droits, « portées invalides »).
- **[lu]** L'entrée d'audit suit l'écriture sans lui être liée (`338-339`) : un échec du journal laisse les droits changés. → **Mesuré puis corrigé le 8 décembre 2026** : journal du socle protégé en écriture le temps d'un `PUT`, la réponse partait en 500 et le privilège passait de VALIDATEUR à GESTIONNAIRE, sans aucune trace (le journal du module ne s'inscrit que sur un succès). Désormais, si l'inscription échoue, l'enregistrement d'avant est rétabli et la réponse est `503 journal_indisponible`. C'est une compensation, non une transaction : une autre écriture du même compte, dans le même module et au même instant, serait recouverte par le rétablissement — cas accepté et écrit dans le code. Suite droits, « journal indisponible ». Le même motif demeure dans les routes des modules métier (P3).
- **Question** : un ADMIN peut modifier les droits d'un SUPERADMIN, puisque ce rôle est « géré » (`module_rights.js:37`). Est-ce voulu ? → **Tranché le 7 décembre 2026 : non.** Mesuré : l'ADMIN abaissait le super-administrateur de GESTIONNAIRE à LECTEUR. Le `PUT` répond désormais 403 `superadmin_reserve` ; la liste porte `modifiable`, et l'écran rend « Modifier » inerte sur cette ligne, avec sa raison (suites droits et droits-navigateur).
