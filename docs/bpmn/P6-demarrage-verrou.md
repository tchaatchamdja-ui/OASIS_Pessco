# P6 — Démarrage du serveur et verrou du répertoire de données

Diagramme : [`P6-demarrage-verrou.bpmn`](P6-demarrage-verrou.bpmn)

**Déclencheur** : l'exploitant ou la plateforme lance `node server.js`.
**Participants** : Exploitant ou plateforme ; OASIS — couloirs Serveur, Système de fichiers (`data/.verrou`), Magasin.

## Étapes

1. Lire la configuration ; monter les modules avec leurs gardes (forme du corps, audit).
2. Verrou :
   - `OASIS_VERROU=0` → alerte, pas de verrou ;
   - sinon créer `.verrou` en mode exclusif. Créé → suite. Autre erreur → refus.
   - S'il existe déjà, le lire. Posé par une autre machine → l'observer trois battements : il bat, ou il n'a pas de battement → refus `VERROU_ETRANGER` ; il ne bat plus → le reprendre, alerter. Lisible, de cette machine, processus vivant → refus `VERROU_TENU`. Sinon (illisible ou processus mort) → l'effacer, reposer le sien, alerter.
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
| D'une autre machine : observer trois battements ; il bat, refus ; il ne bat plus, reprise ; sans battement, refus | `src/verrou.js` (`observer`, `battre`) ; `server.js` (`perdu`) |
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
- **[lu] Conteneur recréé après un arrêt brutal.** Son nom de machine change, donc le verrou laissé passe pour « étranger » et le démarrage est refusé (`76-86`) jusqu'à intervention manuelle. C'est documenté (`DEPLOYMENT.md:244-255`), mais le processus n'a pas d'autre issue que la main de l'exploitant. → **Mesuré puis corrigé le 11 décembre 2026.** Un verrou d'une autre machine, inerte depuis une heure : refusé à chaque redémarrage. Et un second cas, trouvé en écrivant le correctif : recréé sous le même nom de machine, avec Node en PID 1, le conteneur trouvait le verrou de sa vie précédente sous son propre numéro, jugé vivant — refusé « tenu », à chaque redémarrage. Le tenant **bat** désormais : il rafraîchit la date de son verrou toutes les vingt secondes et déclare ce rythme dans le verrou. Un démarrage qui trouve le verrou d'une autre machine l'observe trois battements, en comparant les dates du fichier entre elles (jamais à l'horloge locale) : il bat, refus ; il ne bat plus, reprise par la même porte que le verrou périmé, avec une alerte. Un verrou sous notre propre numéro que ce processus ne tient pas est un reste, et se reprend. Un tenant qui découvre au battement que son verrou n'est plus le sien s'arrête (trace en erreur, `exit(1)`). *Restent* : un verrou étranger sans battement (version antérieure) est toujours refusé ; un tenant dont la boucle d'événements resterait bloquée plus d'une minute serait cru mort — il s'arrêterait au battement suivant, mais un instant deux processus auraient tenu le répertoire. Six contrôles unitaires, dont cinq rouges sur l'ancien code.
- **[lu]** Le verrou est posé après le montage des modules (`server.js:1036` puis `1166`) ; sans effet tant que le montage n'écrit rien.
