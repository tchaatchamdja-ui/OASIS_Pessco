# P3 — Écriture d'un enregistrement (patron des modules)

Diagramme : [`P3-ecriture-enregistrement.bpmn`](P3-ecriture-enregistrement.bpmn)

**Déclencheur** : un module envoie une écriture (POST, PUT, DELETE) sur son préfixe d'API.
**Exemple suivi** : `POST /api/m/pr/evaluations/:id/soumettre-directeur` (`src/modules/profil_risque/routes-workflow.js:28-40`). Les gardes du socle sont communes à tous les modules ; la partie « lecture, privilège, écriture » varie de route en route, et le diagramme en donne le patron.
**Participants** : Agent ; OASIS — couloirs Module (écran), Serveur, Magasin.
**Appelle** : S2, S1 (deux fois).

## Étapes

1. Le module envoie la requête par `json()`.
2. Gardes du socle, dans l'ordre :
   - en-tête `X-OASIS-Request` (403 sinon) ;
   - forme du corps (400) ;
   - écoute d'audit posée ;
   - S2 (401 ou 429) ;
   - schéma propre à la route, s'il y en a un (400).
3. Lecture de l'enregistrement courant (404 s'il est absent).
4. Privilège effectif calculé : accès au module, portée secteur, portée domaine, puis privilège de base. Rang insuffisant → 403.
5. Transformation atomique dans le magasin : file par collection, relecture, application, fichier temporaire puis renommage. Enregistrement disparu entre-temps → 404.
6. Journal du socle (S1) avec l'action propre à la route, puis réponse 2xx.
7. Audit du module (S1), inscrit **avant** que la réponse parte quand elle est en JSON ; l'écran s'affiche ensuite. Une réponse d'un autre type (fichier, flux) le laisse s'inscrire en parallèle, après coup — c'est la branche que le diagramme dessine.

## Règles et leur source

| Règle | Code |
|---|---|
| Origine applicative exigée pour toute écriture sur `/api/` | `src/protections.js:197-205` ; posée par `server.js:90` |
| Forme bornée du corps sur chaque préfixe de module | `src/module_loader.js:59-66` ; `src/valider.js:191-219` |
| Schéma déclaratif, sur les seules routes qui le déclarent | `src/valider.js:71-106, 153-175` |
| Privilège : accès au module, puis portée secteur > domaine > privilège de base | `src/module_rights.js:95-122` |
| Rang : GESTIONNAIRE > VALIDATEUR > CONTRIBUTEUR > LECTEUR > AUCUN | `src/module_rights.js:20, 124-131` |
| Un compte d'organisme n'a pas ce privilège | `src/modules/profil_risque/roles.js:23-26` |
| Lire-modifier-réécrire atomique, une file par collection | `src/magasin.js:154-161, 206-215` |
| Écriture de fichier atomique (temporaire puis renommage) | `src/store.js:74-83` |
| Retrait logique (`retire_le`) plutôt que suppression, là où il est employé | `src/magasin_module.js:90-114` |
| Audit du module : toute mutation 2xx, action déduite de l'URL ; référence et statut lus dans l'enregistrement rendu | `src/module_audit.js:44-56, 173-250` |
| Erreur imprévue : 500 avec une référence, journalisée | `server.js:1148-1160` |

## Fins

Écran à jour et entrées d'audit · 400, 401, 403, 404, 429 · 500 (non dessiné : possible à chaque étape).

## Écarts

- **[lu] Le contrôle et l'écriture sont séparés.** Le privilège est évalué sur la portée (domaine, secteur) lue avant la transformation (`routes-workflow.js:29-31`) et n'est pas revérifié dedans (`33-36`). Une portée modifiée entre-temps n'est pas vue. La route suivie ne pose en outre aucune précondition de statut : deux soumissions concurrentes passent toutes deux, la seconde réécrivant les dates de la première. D'autres routes ont leurs propres gardes, non relues ici. → **Décision du directeur : mesuré puis corrigé le 8 décembre 2026.** `decision-directeur` validait un brouillon (200, évaluation « valide », sans soumission ni réunion), clôturait depuis « soumis au directeur », et deux décisions parties ensemble passaient toutes deux. Chaque décision n'est plus admise que depuis le statut où l'écran l'offre — accepter, renvoyer, rejeter depuis `soumis_directeur` ; clôturer depuis `acceptee` ; valider depuis `cloturee` —, relu **dans** la transformation ; sinon 409 `transition_refusee` (`tests/smoke/profil-risque.smoke.js`, quatre contrôles). **Soumission : mesuré puis corrigé le 8 décembre 2026**, sur décision de la maîtrise d'ouvrage : elle ne part que de `brouillon` ou `renvoyee`. Une évaluation déjà décidée se resoumettait (200, décision effacée, circuit rouvert) et deux soumissions parties ensemble passaient toutes deux ; le statut est relu dans la transformation, 409 sinon, et l'onglet des réunions n'offre plus le bouton hors de ces deux statuts (trois contrôles). **Contournement par le PUT et la création : mesuré puis corrigé le 8 décembre 2026.** Une évaluation se créait « valide » (200), et un PUT `{statut:'valide'}` validait un brouillon (200) : les gardes du circuit n'auraient rien gardé. Aucun écran n'envoyait de statut par ces routes — le commentaire qui disait le contraire était périmé. La création refuse un statut de décision, le PUT refuse tout changement de statut (409 `statut_par_le_circuit`, comparé dans la transformation) ; le même statut renvoyé passe (trois contrôles). **Privilège : mesuré puis corrigé le 9 décembre 2026.** La course a été mise en scène, non attendue au hasard : l'évaluation déplacée vers un domaine où l'agent n'est que lecteur, exactement entre le contrôle et l'écriture. La soumission, la décision, la réévaluation, le PUT et la suppression passaient tous (200, écriture faite), et un PUT qui changeait `domaine_id` sortait l'évaluation vers une portée sans privilège (200). Le contrôle d'avant reste ; le même se rejoue **dans** la transformation, sur l'enregistrement écrit — et, pour le PUT, aussi sur la portée d'arrivée ; 403 sinon. L'import Excel, aligné de même, a été mesuré après coup : sur l'ancien code il écrivait sa note sur l'évaluation sortie de la portée (200) ; il est refusé désormais, sans note écrite (`tests/smoke/portee-en-course.js`, joué par `unitaires` : huit contrôles, dont un témoin). **Retrait de droits pendant la requête : mesuré le 9 décembre 2026.** On le croyait invisible, l'instantané étant pris en tête de requête. Il ne l'est pas : l'instantané est l'état du processus, et `setRights` le met à jour pour toutes les requêtes en cours. Un privilège retiré entre le contrôle et l'écriture d'une soumission ou d'un PUT passait sur le code d'avant le correctif (200) ; il est vu désormais (403, deux contrôles). L'en-tête de `src/instantane.js`, qui affirmait le contraire, est corrigé. *Reste ouvert* : un retrait écrit par **un autre processus** n'est vu qu'au rafraîchissement suivant (mesuré : 200). Le verrou du répertoire interdit ce second processus en mode fichiers ; la question renaîtrait avec plusieurs instances sur une même base PostgreSQL.
- **[lu] L'audit du module n'est pas attendu.** Il est inscrit après le départ de la réponse. Un échec ne laisse qu'une trace, et un arrêt du processus entre les deux laisse un acte sans entrée. Ses détails viennent du corps reçu, non de ce qui a été écrit. → **Mesuré puis corrigé le 9 décembre 2026.** Trente créations d'évaluation sur trente laissaient une entrée de référence vide — l'identifiant naît au serveur, l'URL ne le porte pas —, et une soumission ne disait pas le statut atteint. `res.json` est désormais intercepté : l'entrée s'inscrit, puis la réponse part ; la référence d'une création est l'identifiant rendu, le statut celui de l'enregistrement rendu (`src/module_audit.js:192-250` ; suite profil-risque, deux contrôles). *Reste ouvert* : un échec du journal n'empêche toujours pas la réponse — l'acte a eu lieu, il est tracé, non défait — et une réponse qui ne passe pas par `res.json` s'inscrit encore après coup. **Ces réponses, recensées le 10 décembre 2026** : treize dans les modules, toutes des fichiers ; hors des GET, qui ne s'inscrivent pas, seuls les exports Excel — des POST qui n'écrivent rien. Aucune écriture n'en dépend donc. Mais le journal les inscrivait « Création » (67 entrées dans le journal de travail : 57 tables, 8 constatations, 1 inspection, 1 contact) ; ils s'inscrivent désormais « Export » (`src/module_audit.js`, suite ramp, un contrôle). Les 67 entrées anciennes restent telles quelles : le journal est chaîné, il ne se réécrit pas.
- **[lu] L'audit du socle est attendu, mais après l'écriture** (`routes-workflow.js:33-38`). Un échec du journal rend 500 alors que l'écriture est faite. *Corrigé pour les droits seuls le 8 décembre 2026 (compensation, voir P5) ; les routes des modules métier gardent l'écart : la compensation y suppose de savoir défaire chaque transformation, ce qu'aucune route ne sait encore faire.*
- **[lu] Un fichier JSON illisible devient la valeur par défaut** (`src/store.js:62-68`), et l'écriture suivante l'écrase sans bruit : une collection corrompue disparaît au premier enregistrement. → **Mesuré puis corrigé le 7 décembre 2026** : un `users.json` abîmé de quinze comptes faisait réamorcer les trois comptes initiaux par-dessus, sans trace. Un fichier présent et illisible lève désormais (`COLLECTION_ILLISIBLE`), n'est pas mis en cache et reste tel quel ; au démarrage, le serveur refuse d'écouter en nommant le fichier (`tests/smoke/magasin-illisible.js`).
- **[lu]** Le schéma par route n'est déclaré que sur une minorité de routes (`grep -rn "enregistrement(\|valider({" src/modules`) ; ailleurs, seule la forme bornée protège.
