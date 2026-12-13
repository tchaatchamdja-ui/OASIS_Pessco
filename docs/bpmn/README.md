# Processus du socle en BPMN 2.0

Ce dossier décrit le socle **tel que le code le met en œuvre au 20 novembre 2026**, non tel qu'il devrait être. Il contient un fichier BPMN 2.0 XML (avec son DI) et une description en texte par processus. Chaque étape et chaque règle y est rattachée au fichier et à la ligne qui l'imposent. Le code n'a pas été modifié pour l'écrire.

Ces diagrammes ne ferment pas le constat « moteur de workflow BPMN » de [CONFORMITE-FICHE-TECHNIQUE.md](../CONFORMITE-FICHE-TECHNIQUE.md) (ligne 83) : ils décrivent, ils n'exécutent rien (`isExecutable="false"`). Ils ne faussent pas non plus le contrôle de ce constat, qui ne cherche que dans `src` et `public` (ligne 200).

## Index

| Fichier | Processus | Déclencheur |
|---|---|---|
| [S1](S1-inscrire-entree-chainee.md) | Inscrire une entrée au journal chaîné (sous-processus) | tout acte journalisé |
| [S2](S2-controler-session.md) | Contrôler la session, `requireAuth` (sous-processus) | toute route protégée |
| [P1](P1-connexion-double-authentification.md) | Connexion et double authentification | formulaire de connexion |
| [P2](P2-session-expiree-reprise.md) | Session expirée et reprise | geste après inactivité |
| [P3](P3-ecriture-enregistrement.md) | Écriture d'un enregistrement (patron des modules) | écriture d'un module |
| [P4](P4-changement-instance-regardee.md) | Changement d'instance regardée | choix dans la barre supérieure |
| [P5](P5-attribution-privilege.md) | Attribution d'un privilège | enregistrement dans DROITS |
| [P6](P6-demarrage-verrou.md) | Démarrage du serveur et verrou | lancement du processus |
| [P7](P7-module-dans-le-portail.md) | Module dans le portail, dialogue par messages | clic sur une carte |
| [P8](P8-telechargement-piece.md) | Téléchargement d'une pièce | « Exporter » |
| [P9](P9-sauvegarde-sonde.md) | Sauvegarde et sonde | cron ; démarrage puis 24 h |

## Conventions

- **Pools** : l'humain (agent, super-administrateur, administrateur, exploitant) a son pool. OASIS en a un autre, avec les couloirs Portail, Module, Navigateur, Serveur, Magasin, Système de fichiers. Les échanges entre eux sont des flux de messages. En P7, portail et module sont deux pools, parce que ce sont deux fenêtres qui ne se parlent que par `postMessage`. Un service extérieur (messagerie) ou interrogé seulement (serveur, en P7) est une boîte noire.
- **Sous-processus** : S1 et S2 sont des processus appelables (`Proc_S1_Oasis`, `Proc_S2_Oasis`), référencés par des activités d'appel (`callActivity`). P2 appelle P1 par `Proc_P1_Oasis`.
- **Source** : chaque élément porte sa source dans `bpmn:documentation`. bpmn.io et Camunda Modeler l'affichent dans le panneau des propriétés.
- **Fins** : une fin par réponse distincte (code HTTP et code d'erreur). Les arrêts du processus Node (`exit(1)`) et du script sont des fins d'erreur BPMN.
- **Écarts** : chaque description se termine par les écarts entre le code et un processus bien formé. **[mesuré]** = constaté en exécutant le code ; **[lu]** = déduit de la lecture.

## Ouvrir un diagramme

Glisser le fichier `.bpmn` dans <https://demo.bpmn.io> ou l'ouvrir dans Camunda Modeler.

## Comment ces fichiers ont été produits et contrôlés

Les fichiers sont générés à partir d'une description compacte (nœuds placés par colonne et rangée ; DI et tracés calculés). Le générateur contrôle :
- les identifiants en double ;
- les flux qui sortent d'un pool ;
- les nœuds sans entrée ou sans sortie ;
- les superpositions ;
- les sorties de décision sans nom.

Une seconde passe, indépendante, relit le XML produit et vérifie :
- références des flux et des erreurs ;
- cohérence `incoming` / `outgoing` ;
- couloirs complets ;
- flux de messages entre pools différents, jamais sur une passerelle ;
- un élément DI pour chaque nœud, flux, couloir et pool.

Elle a été contre-éprouvée sur un fichier volontairement abîmé (DI ôté, référence cassée, entrée oubliée), et a signalé les trois défauts. `xmllint` confirme que les 11 fichiers sont bien formés.

Deux contrôles par les outils de bpmn.io, le 20 novembre 2026 :
- **`bpmn-moddle` 10.3.1** (méta-modèle BPMN 2.0) : les 11 fichiers se lisent et se réécrivent sans aucun avertissement. Contre-éprouvé : un élément inconnu et des références non résolues sont signalés. Il ne contrôle pas le type des attributs (`isExecutable="peut-etre"` passe).
- **`bpmn-js` 18.33.1**, dans Chromium sans fenêtre : les 11 fichiers s'importent sans avertissement et s'affichent. Le nombre de formes et d'arêtes rendues est égal à celui des nœuds, pools, couloirs et flux du modèle.

**Pas fait** : la validation contre le schéma XSD de l'OMG, qui demanderait de télécharger les schémas.

Le générateur, les descriptions compactes et le contrôleur ne sont pas dans le dépôt.

## Écarts relevés, par gravité

*Relevés le 24 novembre 2026.* **Revus le 6 décembre 2026**, pour ceux que des
corrections ont touchés depuis — les autres n'ont pas été revérifiés :

- **corrigés** : le renvoi du code MFA lié à son défi, l'historique des mots de
  passe, et la revérification de l'instance et du blocage au second facteur
  (2a3f7da) ; `config/` hors de l'archive, et la restauration non écrite
  (3ad26e2) ; sans MFA, session et `LOGIN` posés avant le refus pour instance
  désactivée, l'archive interrompue sous son nom final, la rétention par l'âge
  seul, le `PUT` des droits sans contrôle d'instance (6 décembre), un ADMIN
  qui règle les droits d'un SUPERADMIN, un fichier JSON illisible lu comme
  vide puis écrasé, une portée de droits invalide ôtée sans le dire,
  `locked` et `mustChange` ignorés par `requireAuth` (7 décembre), `can()`
  et `/me` qui lisaient différemment un compte sans liste de modules, les
  droits de tous les modules journalisés dans la chaîne de PLAN, un droit
  posé sans que son journal s'inscrive, le 401 d'un téléchargement en JSON
  brut, les messages du module acceptés de toute fenêtre, la reprise non
  atomique d'un verrou périmé et le verrou vide lu comme périmé, le registre
  des modules en échec qui empêchait l'accueil du portail, la file hors ligne
  bloquée par une session expirée, la décision du directeur et la
  soumission admises depuis tout statut, le circuit contourné par le
  `PUT`, la page perdue à la reconnexion, la reprise
  d'un verrou périmé qui pouvait encore emporter celui d'un autre (8 décembre),
  le journal d'un module sans référence de création ni statut atteint, le
  privilège non revérifié sur l'état écrit (9 décembre) — chacun mesuré par un contrôle rouge avant correction ;
- **corrigé le 13 décembre** : en mode PostgreSQL, la sauvegarde emporte la base.


| | Écart | Processus |
|---|---|---|
| ~~**[mesuré]**~~ corrigé | Le renvoi du code MFA ne lie pas le défi à son compte : un défi valide permet d'en obtenir un pour un autre compte, et d'ouvrir sa session sans son mot de passe | P1 |
| ~~**[mesuré]**~~ corrigé | L'historique des mots de passe ne refuse aucune réutilisation, pas même du mot de passe courant | P1 |
| ~~[lu]~~ corrigé | Un fichier JSON illisible devient la valeur par défaut, puis est écrasé à l'écriture suivante | P3 |
| ~~[lu]~~ corrigé | `PUT` des droits sans contrôle d'instance : un ADMIN peut toucher un compte d'une autre AAC | P5 |
| ~~[lu]~~ corrigé | En mode PostgreSQL, la sauvegarde n'emporte pas les collections migrées (mesuré et corrigé, 13 décembre) ; `config/` n'est jamais archivé | P9 |
| ~~[lu]~~ corrigé | Archive interrompue sous son nom final ; rétention par l'âge seul ; aucune restauration écrite | P9 |
| ~~[lu]~~ corrigé | Sans MFA, session et `LOGIN` posés avant le refus pour instance désactivée ; `/api/login/mfa` ne revérifie ni instance ni blocage | P1 |
| ~~[lu]~~ corrigé | `locked` et `mustChange` ne sont pas vérifiés par `requireAuth` | S2 |
| [lu] | ~~Audit du module non attendu, déduit du corps reçu~~ (corrigé pour les réponses JSON, 9 décembre ; exports inscrits « Export » et non plus « Création », 10 décembre) ; ~~audit du socle après l'écriture~~ (corrigé pour les droits par compensation, 8 décembre ; pour les modules métier, réponse 2xx et échec tracé, 10 décembre) | P3, P5 |
| [lu] | ~~Privilège vérifié hors de la transformation atomique~~ (corrigé, 9 décembre ; un retrait de droits fait par le processus est vu à l'écriture, celui d'un autre processus ne l'est qu'à la requête suivante) ; ~~pas de précondition de statut sur la décision du directeur ni sur la soumission ; statut posé par le PUT ou la création~~ (corrigés, 8 décembre) | P3 |
| ~~[lu]~~ corrigé | Les droits de tous les modules s'inscrivent dans la chaîne de PLAN | P5 |
| ~~[lu]~~ corrigé | Une portée de droits invalide est ôtée sans être signalée | P5 |
| ~~[lu]~~ corrigé | `can()` et `/me` lisent différemment un compte sans liste de modules | P5 |
| ~~[lu]~~ corrigé | Une session expirée pendant une coupure fait échouer toute la file hors ligne, sans rejeu après reconnexion | P2 |
| ~~[lu]~~ corrigé | Pas de reprise après reconnexion : la page (corrigé, 8 décembre) et la saisie (mesuré et corrigé, 12 décembre) étaient perdues | P2 |
| ~~[lu]~~ corrigé | Aucun avertissement avant l'expiration ; un portail ouvert n'expirait jamais, son relevé des notifications prolongeant la session (mesuré et corrigé, 10 décembre) | P2 |
| ~~[lu]~~ corrigé | Le 401 d'un téléchargement par navigation sort en JSON brut : `requireAuth` précède `pageDeRefus` | P8 |
| ~~[lu]~~ corrigé | ~~Reprise d'un verrou périmé non atomique ; verrou vide lu comme périmé~~ (corrigés, 8 décembre) ; ~~conteneur recréé refusé~~ (battement du verrou — mesuré et corrigé, 11 décembre) | P6 |
| [lu] | ~~Choix d'instance par compte, non par session~~ (gardé par compte ; l'onglet en retard ne peut plus écrire dans l'instance qu'un autre a prise — mesuré et corrigé, 10 décembre) ; ~~instance regardée mise en sommeil : écriture possible, régional enfermé dehors~~ (mesuré et corrigé, 10 décembre) ; ~~`instances` hors de la base~~ (corrigé, 13 décembre) | P4 |
| ~~[lu]~~ corrigé | Messages du module sans contrôle d'origine, cible `'*'` | P7 |
| ~~[lu]~~ corrigé | Registre des modules en échec lu comme vide — l'accueil du portail ne s'affichait pas | P7 |
