# P6 — Démarrage du serveur et verrou du répertoire de données

Diagramme : [`P6-demarrage-verrou.bpmn`](P6-demarrage-verrou.bpmn)

**Déclencheur** : l'exploitant ou la plateforme lance `node server.js`.
**Participants** : Exploitant ou plateforme ; OASIS — couloirs Serveur, Système de fichiers (`data/.verrou`), Magasin.

## Étapes

1. Lire la configuration ; monter les modules avec leurs gardes (forme du corps, audit).
2. Verrou :
   - `OASIS_VERROU=0` → alerte, pas de verrou ;
   - sinon créer `.verrou` en mode exclusif. Créé → suite. Autre erreur → refus.
   - S'il existe déjà, le lire. Lisible et posé par une autre machine → refus `VERROU_ETRANGER`. Lisible, de cette machine, processus vivant → refus `VERROU_TENU`. Sinon (illisible ou processus mort) → l'effacer, reposer le sien, alerter.
3. Refus : trace « démarrage refusé » avec la conduite à tenir, puis `exit(1)`.
4. Le verrou est rendu à la sortie (`exit`, `SIGINT`, `SIGTERM`, `SIGHUP`).
5. Amorçage, dans l'ordre :
   - préparer le magasin ;
   - recharger les sessions ;
   - amorcer comptes et référentiels ;
   - contrôler la MFA en production ;
   - reprendre les journaux hérités ;
   - migration RAMP et amorçage des modules.

   Toute erreur → `exit(1)`.
6. Écouter sur `PORT` ; port occupé → `exit(1)`.

En parallèle, sans bloquer, partent la sonde des sauvegardes (P9) et la vérification de l'horloge (`server.js:1225-1249`). Elles ne sont pas dessinées.

## Règles et leur source

| Règle | Code |
|---|---|
| Un processus par répertoire de données | `src/verrou.js:1-19` ; `DEPLOYMENT.md:237-257` |
| Prise atomique par création exclusive (`wx`) | `src/verrou.js:50-56` |
| Processus vivant : signal 0 (EPERM compte comme vivant) | `src/verrou.js:30-34` |
| D'une autre machine, rien n'est vérifiable : refus | `src/verrou.js:76-86` |
| Verrou périmé de cette machine : repris, avec une alerte | `src/verrou.js:88-91` ; `server.js:1168-1171` |
| On ne relâche que son propre verrou | `src/verrou.js:97-104` |
| `OASIS_VERROU=0` lève le verrou, avec une alerte | `src/verrou.js:45` ; `server.js:1172` |
| Ordre d'amorçage ; tout échec arrête le serveur avant l'écoute | `server.js:1288-1323` |
| MFA désactivée en production : alerte et entrée d'audit | `server.js:1182-1201` |
| Port occupé : conduite à tenir tracée | `server.js:1277-1284` |

## Fins

En service · démarrage refusé · amorçage interrompu · port occupé (les trois derniers en `exit(1)`).

## Écarts

- **[lu] La reprise d'un verrou périmé n'est pas atomique** (`src/verrou.js:89-90`). Deux démarrages simultanés qui trouvent le même verrou mort peuvent chacun l'effacer et reposer le leur. Le second efface alors celui du premier, et tous deux se croient seuls. → **Mesuré puis corrigé le 8 décembre 2026** : huit démarrages lancés au même instant sur un verrou périmé — plusieurs tenants dans 13 tours sur 20, jusqu'à quatre. Le verrou périmé est désormais écarté par un renommage, qui n'a qu'un gagnant ; celui qui l'a écarté vérifie qu'il a pris le verrou mort qu'il avait lu, et sinon le remet en place et recommence — ce qui le fait refuser. Après : 0 tour sur 30. Reste une fenêtre, écrite dans `src/verrou.js` : trois démarrages dans la même milliseconde. Contrôle unitaire « verrou en course (verrou périmé) ». → **La fenêtre, mesurée puis fermée le 8 décembre 2026.** Un démarrage qui avait renommé le verrou d'un autre le remettait — mais, entre les deux, un troisième posait le sien, la remise échouait, et le premier tenant perdait son verrou sans le savoir. Mesuré : plusieurs tenants dans 6 tours sur 80 à seize démarrages, un tour sur quarante environ à huit (le contrôle à huit passait donc presque toujours). On ne touche plus au verrou d'un autre : seul celui qui crée en exclusivité la **porte** liée au contenu exact du verrou mort peut l'écarter, après l'avoir relu porte tenue ; les autres attendent un instant et sont refusés. Une porte laissée par un arrêt brutal s'efface au-delà de dix secondes. Après : 0 tour sur 150 à vingt-quatre démarrages. Le contrôle de course passe à seize démarrages, et un contrôle couvre la porte périmée.
- **[lu] Un verrou lu pendant qu'il s'écrit passe pour périmé.** Entre la création (`53`) et l'écriture du contenu (`54`), le fichier est vide. Un second démarrage le lit comme illisible (`26-28`) et le reprend (`88-90`) — même effet. → **Mesuré puis corrigé le 8 décembre 2026** : sur un répertoire neuf, deux tenants dans 2 tours sur 20. Le verrou est écrit complet dans un brouillon, puis lié sous son nom (`link` échoue si le nom existe, comme `wx`) : il n'est jamais visible à moitié écrit. Repli sur `wx` pour un système de fichiers sans liens physiques. Les brouillons sont exclus de l'archive (`scripts/sauvegarde.sh`). Contrôle unitaire « verrou en course (répertoire neuf) ».
- **[lu] Conteneur recréé après un arrêt brutal.** Son nom de machine change, donc le verrou laissé passe pour « étranger » et le démarrage est refusé (`76-86`) jusqu'à intervention manuelle. C'est documenté (`DEPLOYMENT.md:244-255`), mais le processus n'a pas d'autre issue que la main de l'exploitant.
- **[lu]** Le verrou est posé après le montage des modules (`server.js:1036` puis `1166`) ; sans effet tant que le montage n'écrit rien.
