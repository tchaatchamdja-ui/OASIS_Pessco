# ADR-003 : Cadre du frontend

**Statut :** Accepté
**Date :** 3 octobre 2026
**Décideurs :** maîtrise d'ouvrage OASIS ; GT2 pour la conformité à la fiche technique
**Clôt :** le jalon n° 8 d'[ADR-002](ADR-002-migration-spring-boot.md) — « acter par écrit
le cadre du frontend »
**Remplace :** la recommandation contraire de [PLAN-CONFORMITE.md](PLAN-CONFORMITE.md) § vague 4

---

## Contexte

La fiche technique prescrit un frontend **PWA React + TypeScript**. L'application en
produit la PWA — manifeste, icônes, service worker, mode dégradé éprouvé — mais son
code d'écran est du **JavaScript sans cadre** : zéro fichier `.ts`, zéro dépendance de
développement, aucune étape de construction. Le constat est porté par
[CONFORMITE-FICHE-TECHNIQUE.md](CONFORMITE-FICHE-TECHNIQUE.md) depuis l'audit.

Deux documents de ce dépôt **déconseillaient** d'y aller : le plan de conformité
(« réécriture complète, aucun gain fonctionnel ») et ADR-002 (« un second chantier, de
même ampleur »). Ces avis étaient techniques, et ils reposaient sur une mesure juste —
celle du volume. Ils ne tranchaient pas la question, qui n'est pas technique : **la
conformité à la fiche technique est une exigence de la maîtrise d'ouvrage**, et c'est
elle qui en dispose.

### Ce que disent les mesures

| | |
|---|---|
| JavaScript d'écran | **63 434 lignes**, 93 fichiers |
| Pages HTML | **9** |
| Modules à reprendre | **7**, du plus petit au plus gros |
| Fichiers TypeScript | **0** |
| Dépendances de développement | **0** — aucune étape de construction |
| Contrôles qui couvrent les écrans | **22** (parcours, vrai navigateur) + **24** (traductions) |

Le détail par module, qui décide de l'ordre :

| Module | Lignes | Fichiers |
|---|---|---|
| DROITS | **933** | 2 |
| `public/shared/js` (socle commun) | 2 250 | 12 |
| `public/js` (portail) | 4 217 | 9 |
| PLAN | 5 949 | 13 |
| CARE | 6 428 | 9 |
| PR | 7 315 | 11 |
| RAMP | 12 470 | 13 |
| SURV | **23 731** | 24 |

### Ce qui ne change pas, et c'est ce qui rend l'opération faisable

**Le backend n'est pas touché.** Les écrans parlent à `/api/…` et rien d'autre ; le
contrat REST — 386 routes — est stable, éprouvé par 854 contrôles, et il vient d'être
rendu indépendant du magasin (ADR-002, jalon n° 13, clos). Un écran réécrit interroge
les mêmes routes avec les mêmes charges.

C'est la même raison qui rend la réécriture du socle en Java possible sans toucher au
front : **les deux chantiers sont séparés par le contrat REST**, et peuvent avancer
sans se croiser.

---

## Décision

**Le frontend passe à React + TypeScript, module par module, en cohabitation.**

1. **React + TypeScript**, tel que la fiche le prescrit. C'est le seul choix qui ferme
   le constat de conformité : React sans TypeScript le laisserait à moitié ouvert.
2. **Module par module**, chacun derrière sa suite de contrôles, les autres servis
   comme aujourd'hui pendant la bascule.
3. **DROITS d'abord** — 933 lignes, 2 fichiers, 20 contrôles. Le plus petit, pour
   mesurer le coût réel d'un module avant d'engager les sept autres. C'est la méthode
   qui a servi à la bascule du magasin, et elle a tenu cinq fois.

---

## Options considérées

### Option A — React + TypeScript, module par module *(retenue)*

| Dimension | Évaluation |
|---|---|
| Complexité | **Haute**, mais découpée en huit morceaux inégaux |
| Coût | Proportionnel au volume ; DROITS le dira |
| Conformité | **Complète** — c'est la prescription, mot pour mot |
| Risque | **Borné par module** : un module en cours de reprise est le seul exposé |

**Pour** : le constat se ferme ; chaque module reste éprouvé par sa suite pendant
l'opération ; le contrat REST isole le backend ; un échec sur un module n'emporte pas
les autres.
**Contre** : huit chantiers à mener, dont un de 23 731 lignes ; une étape de
construction à introduire là où il n'y en a aucune, donc un `Dockerfile` et un
déploiement à reprendre.

### Option B — React sans TypeScript

| Dimension | Évaluation |
|---|---|
| Complexité | Moyenne — pas de typage à écrire |
| Conformité | **Partielle** : le cadre arrive, le typage non |

**Pour** : sensiblement moins de travail ; pas de typage des charges des 386 routes à
tenir à jour.
**Contre** : le constat de conformité resterait ouvert, et il faudrait l'écrire tel
quel. On aurait payé la réécriture sans en retirer la conformité qui la motivait.

### Option C — Réécriture d'un bloc

**Pour** : une seule migration, pas de cohabitation à tenir.
**Contre** : l'application serait sans contrôle de bout en bout pendant des mois. C'est
un outil d'autorité en service dans huit États ; ce n'est pas défendable.

### Option D — Rester sans cadre

C'était la recommandation technique de ce dépôt, et elle avait ses raisons : aucun gain
fonctionnel, et l'offline-first ne l'exige pas — un service worker s'écrit en
JavaScript ordinaire. **Écartée par la maîtrise d'ouvrage** : la conformité à la fiche
est une exigence, non un arbitrage d'ingénierie.

---

## Analyse des compromis

Le compromis n'est pas « React contre vanilla ». Il est **« payer 63 434 lignes de
réécriture pour une conformité exigée, ou la laisser ouverte »** — et cette question
n'appartient pas à l'ingénierie.

Ce que l'ingénierie peut dire, et qui a été dit :

1. **Le volume est réel et il ne se négocie pas.** SURV seul pèse 23 731 lignes, plus
   que les quatre plus petits modules réunis.
2. **Le découpage est possible**, et c'est ce qui change tout. Le contrat REST sépare
   les deux moitiés de l'application ; la bascule du magasin vient de prouver qu'une
   migration collection par collection tient, cinq fois de suite, sous contrôles.
3. **Le typage a un coût qu'on sous-estime toujours** : les charges de 386 routes à
   décrire, et à tenir d'accord avec un backend qui bouge. C'est aussi ce qui donne sa
   valeur à l'opération — un contrat de route décrit est un contrat vérifié.

---

## Conséquences

**Ce qui devient plus facile**
- Le constat de conformité « React + TypeScript » se ferme, module par module.
- Les charges des routes, aujourd'hui tacites, deviennent des types vérifiés à la
  construction. Un champ renommé au backend ne passera plus en silence.
- Les écrans de 2 000 lignes se découpent en composants, ce que les garde-fous de
  taille réclament déjà fichier par fichier.

**Ce qui devient plus difficile**
- **Une étape de construction là où il n'y en avait aucune.** Aujourd'hui `COPY public`
  suffit, et `express.static` sert les fichiers tels quels. Il faudra un `Dockerfile` à
  deux temps, une commande de construction au déploiement, et décider ce qui est versionné.
- **La cohabitation** : deux manières d'écrire un écran dans le même dépôt, le temps de
  la bascule. Les garde-fous de forme devront nommer les deux.
- Le mode dégradé et le service worker — éprouvés, 25 contrôles — sont à reprendre avec
  le cadre, et non à côté.

**Ce qu'il faudra revoir**
- Après DROITS : le coût réel, mesuré, avant d'engager les sept autres modules. Si le
  coût d'un module de 933 lignes ne se projette pas raisonnablement sur 23 731, cet ADR
  se rouvre.
- L'ordre des modules, si une échéance métier l'impose.

---

## Suites

0. [x] **Éprouver l'écran avant de le réécrire** — fait le 3 octobre 2026, et c'est venu
       en premier pour une raison qu'il faut dire : **aucun contrôle n'ouvrait l'écran
       DROITS dans un navigateur.** Les vingt contrôles de la suite « droits » parlent à
       l'API, et une API verte ne dit rien d'un écran qui reste blanc.

       On ne mesure pas une réécriture contre rien. Quatre contrôles décrivent donc ce que
       l'écran fait **aujourd'hui**, en vanilla : il se monte et se remplit, il liste les
       comptes avec leur privilège en pastille, il ne déborde pas à droite, et sa page de
       journal montre que la chaîne d'audit est intacte. Contre-éprouvés trois fois — rendu
       supprimé, pastille retirée, bandeau d'intégrité ôté.

       C'est à ces quatre contrôles que la version React devra répondre, à l'identique.
       Ils sont la définition de « la réécriture marche ».

1. [x] **Reprendre DROITS en React + TypeScript** — l'écran le 3 octobre 2026, le module
       **entier le 6**. Les six contrôles de navigateur passent, à l'identique, et les 20
       contrôles de la suite « droits » n'ont pas bougé : l'API n'est pas touchée.

       **Ce jalon est resté trois jours « fait » avec 379 lignes de JavaScript dedans.**
       `dr-i18n.js`, le répertoire de traduction, chargé en `<script>` classique et lu par
       quatre déclarations écrites à la main. Le compte des lignes converties était juste ;
       le mot « fait » ne l'était pas.

       `socle.ts` portait la justification : « 390 lignes de tables, que **rien ne gagnerait**
       à passer en TypeScript et qu'un portage exposerait à la faute de frappe ». **C'était
       faux, et la conversion l'a prouvé avant d'être finie.** Les trois volets se typent les
       uns par l'autre, et le volet français définit les clés :

       | Ce que le type interdit | Contre-essai |
       |---|---|
       | Une traduction manquante dans un volet | `nav_audit` ôté du portugais → `TS2741` |
       | Une clé en trop dans un volet | `cle_inventee` en anglais → `TS2353` |
       | Une clé appelée qui n'existe pas | `dt('chargement')` → `TS2345` |

       Les trois arrêtent la **construction**, ce qu'aucun contrôle de forme ne peut faire.

       **Et la troisième a trouvé un défaut réel, en place depuis la réécriture.**
       `dt('chargement')` était appelée dans `App.tsx` et **absente de la table** : la légende
       d'attente de l'écran annonçait « chargement », en français comme en anglais comme en
       portugais. Aucun contrôle ne l'aurait dit — la suite « parcours » attend que l'attente
       s'en aille, non qu'elle se nomme.

       Corrigé en **ôtant l'appel** : `oasis-loader` porte déjà « Chargement… » dans les trois
       langues et la lit du contenu de l'élément. Une clé de moins à traduire, et le libellé
       au seul endroit qui le dessine.

       **Quatre affirmations sur `window` s'en vont** — `window.dt`, `window.DR`, et les deux
       globales lexicales `dtPriv` / `dtPrivDesc`. C'est ici que vivait `dtPriv`, **le premier
       des deux mensonges déclaratifs** qui ont motivé la suite `frontend`. Ne reste que
       `ICONS`, qui partira avec le dernier `const` publié par un sas.

       **Un état par défaut supprimé plutôt que gardé.** La première écriture réglait la langue
       par un `poser(lang, module)` appelé avant le premier rendu : le même défaut déplacé. Un
       état qu'il faut régler avant de lire a un état « pas encore réglé », et son secours —
       français, espace `PLAN` — est *plausible*, donc silencieux. L'ancien code **levait**
       (« DR is not defined »), et c'est ainsi qu'on l'avait trouvé. La langue se lit donc de
       `localStorage` au chargement, comme la lisent déjà quatre fichiers du socle ; l'espace
       de `window.DR_MODULE`. Plus d'ordre à tenir pour personne.

       Les trois volets sont repris **à l'octet**, et l'équivalence mesurée sur **3 000
       comparaisons** : 101 clés × 5 langues × 5 espaces, les six échelons de privilège, leurs
       descriptions, les textes à trou, la clé inconnue, la langue inconnue. Trois
       contre-essais, trois morsures — dont une qui ne rend pas un écart mais une exception :
       ôter le repli de langue fait lever la comparaison. Elle refuse de passer, et c'est ce
       qui compte, mais le message est une pile d'appels et non un écart nommé.

       **Deux garde-fous qui se taisaient, ou allaient se taire.**

       · *Le contrôle des accents portugais était **muet** sur la table convertie.* Il cherche
         `pt: {` ou `EXEC_TR.pt` ; une table en TypeScript ouvre `const PT … = {`. Faute de
         marqueur, le fichier tombait dans la branche des paires et des triplets — **lu, et
         vide**. « Gestao » sans tilde, « Codigo » sans accent : verts tous les deux.
         **Deuxième fois que ce contrôle se tait au changement de forme d'une table** ; la
         première avait coûté 84 traductions non vérifiées. Trouvé en contre-essayant, non en
         relisant.
       · *Le répertoire des tables était écrit à la main.* Il se déduit désormais —
         `frontend/<nom>` quand il existe, `public/modules/<nom>/js` sinon. Celui-là ne s'est
         **pas** tu : il a rendu « DROITS (fr:0 en:0 pt:0) », et c'est ainsi qu'on l'a su. Mais
         il ne faut pas compter là-dessus cinq fois de suite.

       **Un garde-fou de plus, écrit pour les cinq conversions qui suivent** : aucun fichier ne
       nomme le `js/` d'un module converti. Celui du socle ne couvre que `shared/js` ; il ne
       dirait rien d'une page chargeant encore `/modules/droits/js/…`, c'est-à-dire d'un **404
       sur un écran entier**. Les deux formes du chemin mordent — écrit d'un trait, et assemblé
       par `path.join`.

       **Et il a dénoncé le texte même qui l'annonçait.** Ce paragraphe nommait
       `/modules/droits/js/…`, et le garde-fou l'a refusé — à juste titre : un fichier qui
       écrit ce chemin est un fichier qui le demande. Mais le garde-fou du socle, lui, ne voit
       pas les trois chemins que cet ADR nomme déjà, **et il y échappe par chance** :
       l'indentation du Markdown place plus de douze caractères entre `'js',` et le nom de
       fichier à la ligne suivante, et sa fenêtre s'arrête à douze.

       La frontière est donc posée explicitement, plutôt que laissée à la largeur d'un retrait :
       `docs/` est **hors de portée** des deux garde-fous — un ADR a le droit de nommer ce qu'il
       raconte avoir supprimé —, et tout le reste y est, **`README.md` et `DEPLOYMENT.md`
       compris** : ceux-là donnent des gestes qu'on recopie, et un chemin mort dans une
       instruction est un chemin qu'un exploitant va taper. Les quatre cas sont contre-essayés.

       **Et un défaut antérieur, trouvé par un contre-essai.** `horsPortee` **n'était pas
       importé** dans la suite « taille », qui l'appelle six fois : chacun de ces six appels
       levait un `ReferenceError`, c'est-à-dire que la suite tombait en exception **pile au
       moment où elle devait dire « hors de portée »**. Aucune des six conditions n'étant jamais
       remplie, personne ne l'avait vu. Trouvé en contre-essayant un septième appel, en ôtant
       le `main.tsx` dont il se déduit.

2. [x] **Le coût réel, mesuré** — c'est lui qui chiffre les sept autres.

       | | |
       |---|---|
       | Avant — `dr-app.js`, vanilla | **554 lignes** |
       | Après — `frontend/droits/`, React + TS | **1 208 lignes**, 8 fichiers |
       | dont la frontière avec le socle non typé (`socle.ts`) | 119 |
       | dont les contrats des huit routes (`api.ts`) | 121 |
       | Paquet servi, minifié | **240 Ko** |
       | Dépendances ajoutées | 4 de développement, 2 de production |

       **Deux fois plus de lignes, et il faut dire où elles vont.** Un cinquième tient
       dans deux fichiers qui n'existaient pas et ne se réécriront pas à chaque module :
       `socle.ts` déclare ce que l'écran emprunte au socle commun — il disparaîtra le jour
       où celui-ci sera porté —, et `api.ts` décrit des charges qui étaient tacites.
       Le reste vient du JSX, plus verbeux qu'une chaîne de balisage, et de l'état rendu
       explicite là où un objet global mutable suffisait.

       **Projeté sur les sept autres :** environ 1,8 ligne écrite pour une remplacée, et
       moins pour les gros modules, où la part fixe pèse moins. SURV, à 23 731 lignes,
       serait donc un chantier d'environ 40 000 lignes à lui seul. Ce chiffre est le fait
       qui doit guider la suite, et il n'est pas une raison de s'arrêter — c'est la mesure
       de ce que la conformité coûte.

       **Quatre défauts trouvés, dont deux de mon fait.** Le répertoire de traduction lit
       un global `DR` que l'écran d'avant portait, et il a fallu le lui rendre. `dtPriv` et
       `dtPrivDesc` sont déclarés en `const` : ils ne sont pas sur `window`, et les y lire
       rendait `undefined`. Mon alias déclaré pour éviter un masquage de nom **mentait** —
       il n'existait pas à l'exécution. Et `exactOptionalPropertyTypes` a refusé de me
       croire sur un champ filtré puis reposé : il avait raison, et `filter` suivi de `map`
       masquait la question.

       **Et un défaut de mon propre contrôle**, trouvé parce que l'écran React échouait :
       `body.textContent` compte le **source des scripts en ligne**. L'écran paraissait
       « rempli » alors qu'il ne rendait rien. C'est `innerText` qu'il fallait lire, et le
       contrôle était plus faible que je ne le croyais depuis le début.
3. [x] **Reprendre le déploiement** — fait le 3 octobre 2026. Trois chemins mènent en
       production, et **les trois étaient faux, chacun à sa manière** :

       | Chemin | Ce qu'il faisait | Ce qu'il fait |
       |---|---|---|
       | `Dockerfile` | `npm ci --omit=dev` : esbuild absent, aucune construction possible ; `COPY public` copiait un `public/` sans le paquet | Un étage `construction` qui installe l'arbre de développement et lance `npm run build` ; l'image finale copie le paquet produit |
       | `render.yaml` | `buildCommand: npm ci` | `npm ci --include=dev && npm run build` |
       | `.dockerignore` | n'excluait pas `public/modules/*/app/` | l'exclut |

       Le défaut que ce point existait pour corriger a été **mesuré avant d'être
       réparé** : en retirant du `Dockerfile` la seule ligne qui copie le paquet,
       l'image démarre, `/api/health` rend 200, `/modules/droits/index.html` rend 200,
       et seul `/modules/droits/app/main.js` rend 404. Les trois vérifications
       évidentes restent vertes. **C'est un écran blanc que rien ne signale.**

       Deux pièges se sont révélés en cours de route, et ils se tiennent :
       `NODE_ENV=production` est ce qui fait bien construire — minification, pas de
       carte de source, React en régime de production : 244 Ko au lieu de 3,2 Mo — et
       c'est aussi ce qui fait mal installer, npm en tirant la conclusion qu'il peut
       écarter les dépendances de développement. D'où `--include=dev` écrit partout où
       la construction passe. Sans lui, l'échec annonce qu'esbuild est introuvable,
       **loin de sa cause**.

       Le `.dockerignore` est le point le moins visible et le plus important : le
       paquet présent sur la machine du développeur était emporté par `COPY public`.
       Une image construite ici aurait donc paru correcte alors que rien dans la chaîne
       ne l'aura construit — **un faux vert dont la seule cause est l'état d'un
       disque**.

       Deux contrôles posés, et c'est la leçon du point : « l'image se construit » ne
       dit rien de ce qu'elle sert.
       · La CI **démarre l'image et demande le paquet** (tâche `image`). Éprouvée dans
         les deux sens : 0 sur l'image correcte, 1 sur l'image dont on a ôté la ligne
         de copie.
       · Neuf garde-fous de forme dans `taille.smoke.js` tiennent les trois chemins
         d'accord — chacun contre-essayé, chacun mord. Le dernier a demandé deux
         écritures : la première cherchait `curl -sf` et `app/main.js` *quelque part*
         dans l'étape, et passait à vide — l'attente de démarrage porte déjà un
         `curl -sf`, et le chemin reste écrit dans son affectation. Le détecteur lie
         désormais les deux **sur la même ligne**, et un second contrôle vérifie que
         l'étape propage son échec : une étape qui constate sans échouer existerait
         sans rien garder.

       `DEPLOYMENT.md` porte le geste : § 1.1 pour les deux pièges, § 6 pour ce que
       l'image construit elle-même, et trois entrées aux ennuis courants — dont
       « écran blanc, la page répondant 200 », avec le `curl -I` qui le confirme.
4. [x] **Les deux manières sont nommées aux garde-fous de forme** — fait. Le paquet
       construit est exclu des gardes de source par son **chemin**, non par sa taille (un
       paquet de deux cents lignes resterait un paquet). Et trois gardes neufs tiennent la
       source React comme le reste : elle est trouvée, aucun fichier au-delà de 600 lignes,
       et **le typage n'est défait nulle part** — ni `any`, ni `as unknown as`. Ce dernier a
       d'abord dénoncé un commentaire qui disait qu'on ne le fait pas ; il écarte désormais
       les commentaires.
5. [ ] Les sept modules restants. **L'ordre par volume était le mauvais critère**, et
       la mesure l'a dit le 3 octobre 2026 :

       | | Chargé par |
       |---|---|
       | `public/js` (« portail », 4 217 l.) | **3 pages** — `index`, `login`, `cookies`. Une feuille. |
       | `public/shared/js` (socle commun, 2 250 l.) | **les neuf écrans**, DROITS compris |

       Le socle n'est pas un écran : il n'a ni interface, ni React. Le convertir veut
       dire autre chose que convertir un module — il devra servir **les deux régimes**
       pendant la cohabitation : des globales pour les sept écrans restés en
       JavaScript, des imports typés pour les écrans en React. Une seule source, deux
       consommations.

       5.a [x] **Mesurer le socle avant d'y toucher** — fait. C'est la leçon de la
           suite n° 0 appliquée là où elle compte le plus : neuf écrans en dépendent,
           et aucune suite ne regardait sa surface.

           **48 noms globaux, 12 fichiers**, relevés dans un navigateur et figés dans
           [`tests/smoke/surface-socle.json`](../tests/smoke/surface-socle.json).
           La mesure a été fausse deux fois avant d'être juste, et dans le sens
           rassurant les deux fois : partie de `login.html`, elle voyait un `window`
           déjà peuplé par les quatre fichiers que cette page charge — **quatre
           fichiers paraissaient alors ne rien apporter du tout** ; partie
           d'`about:blank`, aucun script ne se chargeait, faute d'origine. Il a fallu
           servir une page vierge sur l'origine du serveur.

           Et le constat qui justifie tout le reste : `frontend/droits/socle.ts`
           **déclare** ce que le socle pose, sans que personne ne le vérifie. Une
           déclaration est une affirmation sur le monde ; le compilateur la croit,
           c'est son rôle. Deux fois elle a menti :

           · `window.dtPriv` — `dr-i18n.js` le définit en `const`, qui ne pose rien
             sur `window`. L'écran s'arrêtait net. Trouvé en ouvrant la page.
           · `window.ICONS` — **même cause, et muet** : `oasis-utils.js` le déclare
             aussi en `const`, et `(window.ICONS || {}).shield || ''` rendait la
             chaîne vide sans rien dire. Celui-là, aucun contrôle ne l'aurait trouvé.

           Sa conséquence s'est révélée nulle, et il faut le dire plutôt que de
           s'attribuer une réparation : `module-chrome.js` retire `.header-module-title`
           de tous les écrans de module, pour y mettre ses super-menus. L'icône
           n'était donc visible nulle part. **Défaut réel, conséquence nulle — le
           pire des deux**, parce qu'il survit à toute inspection.

           D'où la suite [`frontend.smoke.js`](../tests/smoke/frontend.smoke.js), six
           contrôles, tous contre-essayés, tous mordants :
           · chaque `window.X` **lu** par le TypeScript existe sur l'écran qui le lit
             (les écritures sont exclues — poser une globale n'exige pas qu'elle
             préexiste) ; mord sur `window.ICONS`, mord sur `oasisEsc` renommé dans le
             socle, et **nomme le coupable** ;
           · chaque globale **lexicale** déclarée existe ; mord sur un nom inventé ;
           · la surface du socle est conforme au relevé ; mord sur un nom ajouté sans
             l'y déclarer — c'est ce qui protégera les sept écrans en JavaScript le
             jour de la conversion.

       5.b [x] **Le socle en TypeScript, servant les deux régimes — fait.** *(**12 sur
           12**, du 3 au 6 octobre 2026. `public/shared/js` n'existe plus.)*

           2 250 lignes de JavaScript deviennent 2 905 lignes de TypeScript, dont
           **306 pour les douze sas** — l'écart est là et dans les commentaires ; le
           code lui-même n'a pas bougé, c'était la règle. Les huit écrans restés en
           JavaScript ne voient aucun changement : chaque sas publie les mêmes noms,
           et le relevé de surface le vérifie à chaque campagne.

           **`oasis-hors-ligne`, le dernier et le plus engageant.** La file des
           écritures différées, le rejeu ordonné, le bandeau, le service worker. Le
           réseau se coupe **dans la sonde** — un témoin qui *lève* comme une panne, et
           non qui répond une erreur : la distinction est tout le sujet du fichier,
           puisque seule l'absence de réseau met une saisie en file. 20 sondes,
           6 contre-essais, tous mordants, dont les trois qui gardent la règle du
           métier : la borne `$` qui écarte `/submit`, la liste d'autorisation qui
           refuse ce qu'on a oublié d'y inscrire, et un rejeu refusé qui n'est **jamais
           jeté**.

           Trois défauts de mesure trouvés en route, et le troisième est antérieur :

           · *compter ne vaut pas identifier.* La sonde du rejeu marqué comptait la
             file. Or sans la marque, le rejeu se réenfile **et** l'original est retiré :
             la taille ne change pas. Elle suit maintenant l'identifiant et la date de
             saisie ;
           · *un bandeau se lit avec l'état qu'il prétend montrer.* Lus séparément, les
             deux semblaient se contredire — le rejeu du chargement s'étant intercalé
             entre les deux lectures. Lus ensemble, ils concordent, et une vraie
             contradiction se verrait ;
           · *la comparaison refuse désormais de tourner sur un fichier déjà converti.*
             L'ancien fichier supprimé, elle mesurait une page vide et rendait un diff
             où **tout** diffère — un rouge spectaculaire qui ne dit rien.

           **Et une lacune antérieure, comblée.** Le contrôle des accents portugais lit
           le troisième élément de chaque **triplet**. Or la table des phrases du
           serveur est faite de **paires** `[en, pt]`, le français y étant la clé : ses
           **84 traductions portugaises n'étaient pas contrôlées**. Trouvé en
           contre-essayant le branchement de ce contrôle sur le socle converti. Les
           paires sont désormais lues, et le contre-essai mord.

           Trois garde-fous ont dû apprendre à suivre la conversion : la liste des
           écritures différables — dont le détecteur nommait la forme JavaScript de la
           déclaration et rendait « 0 entrée(s) », c'est-à-dire qu'il **se taisait au
           moment même où la liste changeait de fichier** —, le contrôle des accents, et
           le parcours des répertoires, `public/shared/js` ayant disparu.

           Ce qu'il reste de dette déclarative : **deux noms**, dans
           [`sans-proprietaire.d.ts`](../frontend/socle/sans-proprietaire.d.ts) —
           `APP_STATE` et `PESSCO`, posés par une page et lus par plusieurs modules.
           Aucun module ne les définit, ils resteront.

           **`oasis-requete` — le premier maillon de la chaîne `fetch`.** L'en-tête
           anti-CSRF posé sur tout appel vers l'application, la déduplication des
           écritures identiques en vol, et le retour à la connexion sur 401. Chargé par
           les **neuf** pages, et **deux fois** sur `execution` et `ramp` — d'où un
           garde de réentrance qui n'est pas décoratif : sans lui, le second passage
           envelopperait le premier et chaque requête porterait deux fois la
           déduplication.

           14 sondes, 9 contre-essais, tous mordants. Mais **deux sondes étaient vides
           de sens**, et il a fallu les contre-essayer pour le voir :

           · celle qui éprouve le chemin « objet `Request` » mesurait la **cécité de mon
             témoin**, non le code : le témoin ne lisait que l'`init`, absent dans ce
             cas, et rendait donc « GET, pas d'en-tête » des deux côtés. Il lit
             maintenant l'objet `Request` ; la sonde rend « POST, en-tête posé » ;
           · celle de la session perdue tentait de redéfinir `window.top` — pas plus
             redéfinissable que `location.href`, et verte pour la même mauvaise raison.
             Elle est désormais **la dernière du jeu**, et laisse le geste agir : on
             relève synchroniquement le stockage vidé et le garde posé, avant que la
             page ne s'en aille.

           **Ce que la comparaison ne couvre pas, et c'est dit plutôt que supposé :**
           que la connexion s'ouvre dans la **fenêtre entière** et non dans le cadre du
           portail. C'est pourtant le point du commentaire d'origine. Vérifié : la suite
           « parcours » *tolère* les 401 sans éprouver la redirection, donc personne ne
           le couvre aujourd'hui.

           La part « fichiers du socle » de `sans-proprietaire.d.ts` est **close** :
           `oasisSessionPerdue` a trouvé son module. Ne restent dans ce fichier que les
           deux globales posées par une page et lues par plusieurs modules.

           Et le garde-fou des anciens chemins a trouvé sa quatrième prise, sous la
           forme **assemblée par segments** — `path.join(…, 'shared', 'js',
           'oasis-requete.js')` dans la suite « socle ». C'est précisément la forme
           qu'il avait appris à voir après avoir manqué la première.

           **`module-chrome` — 377 lignes, et deux leçons sur les sondes.** La barre
           supérieure des modules : super-menus, retour au portail, marque, bloc
           utilisateur, pied, actions déclarées par le module, et la réinjection
           continue sur mutation du shell. Deux requêtes partent au chargement :
           interceptées dans le jeu, sinon les deux côtés mesureraient deux échecs
           réseau identiques.

           **Cinq contre-essais, et trois ne mordaient pas** — pour trois raisons
           différentes, dont deux étaient des défauts de mes sondes :

           · *le jeu de données fait partie de la sonde.* Mon jeu fournissait trois
             super-menus et `hasAccess: true` ; les branches « un seul onglet qu'on
             masque » et « aucun accès » n'étaient donc **jamais atteintes**. Une
             seconde situation demande un second jeu, non une sonde de plus dans le
             premier : `module-chrome-un-seul` les couvre, et les deux contre-essais
             mordent ;
           · *une sonde qui erre des deux côtés est pire que son absence.* Celle qui
             éprouvait « le super-menu courant ne mène pas à lui-même » tentait de
             redéfinir `window.location.href`, ce que Chrome refuse : elle rendait
             « Cannot redefine property » **identiquement**, donc verte, et gonflait le
             compte en rassurant. Retirée, et l'ADR dit ce qui n'est pas couvert.

           **Une globale déclarée avec une forme incomplète.** `utils.ts` annonçait
           `APP_STATE?: { lang?: string }` ; `chrome.ts` y écrit `sidebarCollapsed`, et
           la construction a refusé. Même famille que les cinq signatures
           contradictoires de la veille. D'où un second volet à la règle : un nom que
           **plusieurs** modules lisent sans qu'aucun ne le définisse vit dans
           [`sans-proprietaire.d.ts`](../frontend/socle/sans-proprietaire.d.ts) — et
           un nom qu'un **seul** module lit se déclare chez ce lecteur.

           **Et un faux rouge de ma suite, à la racine du même sujet.** Une déclaration
           ambiante n'est importée par personne : le graphe d'imports ne la traverse
           pas, et le `?` d'`APP_STATE` y était invisible. Deux noms correctement
           déclarés optionnels étaient tenus pour obligatoires. La suite lit désormais
           les `frontend/socle/*.d.ts` en plus du graphe.

       5.b (détail des neuf premiers) *(**9 sur 12** :
           `oasis-theme`, `oasis-cookies`, `oasis-loader` le 3 octobre, `oasis-utils`,
           `oasis-dates`, `oasis-messages-serveur`, `oasis-kpi` le 5 octobre,
           `oasis-toast` et `oasis-commun` le 6 octobre 2026.)*

           **`oasis-commun` — le plus gros, et la règle qu'il a fallu poser.** 322
           lignes, neuf globales, la grande table des refus en trois langues, la
           composition accordée au genre, le client HTTP, la bascule de thème,
           l'anti-rebond, le chargement à la demande. 41 sondes, 6 contre-essais —
           guillemets non échappés, majuscule qui ne tombe plus, état non accordé,
           dépôt de fichier recevant un type JSON imposé, 204 non lu comme vide,
           anti-rebond qui n'annule plus : les six mordent.

           **Quatre globales de plus étaient déclarées deux fois, avec des signatures
           différentes** — après `oasisToast` la veille : `oasisPoserLangue` annoncé
           comme ne rendant rien alors qu'il rend la langue retenue,
           `oasisMessageErreur` à deux paramètres d'un côté et trois de l'autre,
           `oasisSaisieDifferee` sans son délai. Quatre fois la même cause : chaque
           module déclarait de mémoire ce qu'il lisait, et **rien ne confrontait les
           copies**. Cinq déclarations étaient simplement fausses.

           D'où la règle, désormais tenue partout : **le module qui définit un nom le
           déclare, et lui seul.** Ce qu'aucun module ne définit encore vit dans
           [`non-converti.d.ts`](../frontend/socle/non-converti.d.ts), à un seul
           endroit — **un nom reste** (`oasisSessionPerdue`), et la longueur de ce
           fichier mesure la dette.

           Deux précautions du fichier d'origine ont été gardées à dessein :
           `typeof window !== 'undefined'` et les `try/catch` autour de `document`.
           Ce ne sont pas des superstitions — la suite « traductions » charge ce
           fichier dans une **machine virtuelle sans `document`** pour éprouver la
           composition des messages sans navigateur. Le paquet construit y passe sans
           modification.

           Et les cinq tables du serveur restent **lues sur `window`**, non importées,
           alors que `messages-serveur.ts` les exporte : les importer embarquerait
           vingt kilo-octets de tables dans deux fichiers servis pour un bénéfice nul,
           les sept pages qui chargent l'un chargeant toutes l'autre. Mesuré avant de
           décider.

           DROITS y gagne deux déclarations de moins, dont une fausse. Coût : 322
           lignes deviennent 418 — l'écart est en commentaires et en types, le code
           ne bouge pas.

           **`oasis-toast` — et une contradiction que le typage a mise au jour.** Le
           panneau de retour, la confirmation et la saisie : des promesses, du clavier,
           la restauration du focus. 26 sondes, chacune mesurée non vide.

           La construction a refusé de passer, et elle avait raison :
           `Window.oasisToast` était déclaré **deux fois, avec deux signatures
           différentes** — `socle/utils.ts` annonçait deux paramètres rendant
           `unknown`, le sas en annonçait trois rendant un `HTMLElement`. Deux parties
           du code n'avaient pas la même idée de la même fonction, et rien ne l'avait
           jamais dit. La déclaration appartient désormais au module qui porte le
           comportement, une seule fois ; le sas ne fait que publier.

           Six contre-essais, et **deux d'entre eux ont révélé un défaut de
           l'instrument**. En retirant la réponse à Échap, la sonde qui l'éprouve
           attendait une promesse jamais tenue : `page.evaluate` attend
           indéfiniment, l'outil restait **muet**, et mon rapporteur lisait ce silence
           comme « ne mord pas ». Une sonde qui ne rend jamais est désormais un échec
           nommé, pas une absence. C'est exactement le genre de silence qu'on traque
           ailleurs ; il n'avait pas sa place dans l'instrument de mesure.

           Les quatre autres mordent sur ce qu'ils visent : le geste destructeur déduit
           du message, le focus rendu, `requis` qui tient le bouton fermé, et le
           plancher de 1 500 ms sur la durée d'affichage.

           **`oasis-kpi` — et la leçon de ce que « verbatim » veut dire.** Sept figures
           en SVG, deux constructeurs de cartes, 28 sondes. Les corps ont été repris du
           fichier d'origine, **indentation comprise**, et c'est le point : ce sont des
           gabarits multilignes, et **l'espace de début de ligne fait partie de la
           chaîne produite**. Une première écriture les avait désindentés de deux
           espaces pour les mettre au premier niveau — **21 sondes sur 28** ont signalé
           la différence. Le code est donc indenté d'un niveau de trop ; les chaînes
           sont identiques, et c'est ce qui compte.

           Cet épisode a servi de contre-essai à lui seul : les sondes distinguent **un
           espace** dans un tracé. Un contre-essai de plus, sur la logique, en retirant
           le bornage des pourcentages à [0, 100] : trois sondes le signalent.

           `echelle` tire au hasard l'identifiant de son dégradé, donc sa sortie n'est
           pas déterministe. L'identifiant est neutralisé dans la sonde plutôt que
           déclaré comme écart : une sonde qui dirait « différent » à chaque exécution
           n'apprendrait plus rien.

           **`oasis-messages-serveur` — et ce que le typage apporte à une table de
           données.** Six tables, 291 lignes, des centaines de chaînes en trois langues :
           le fichier où le risque de transcription était le plus élevé. Tout a été
           **extrait par script**, commentaires des tables compris.

           Les trois langues y sont **positionnelles** — indice 0 le français, 1
           l'anglais, 2 le portugais — et rien ne le disait. Une entrée à deux éléments
           au lieu de trois se lisait « traduction manquante » à l'affichage, sous la
           forme d'un `undefined` rendu tel quel. Contre-essayé en retirant une
           traduction portugaise : **refusé à la construction.** C'est le bénéfice du
           typage sur une table de données, et il se constate.

           La sonde décisive n'est pas un échantillon mais **l'égalité intégrale** : un
           relevé signé de chaque table — taille, nombre d'entrées, empreinte — plus le
           contenu en clair aux deux bouts, pour que l'écart soit lisible et non réduit
           à un nombre. Contre-essayé en changeant **un seul caractère** d'une seule des
           84 traductions : signalé.

           La suite « traductions », qui charge ce fichier dans une machine virtuelle,
           passe sans modification — le résolveur de chemin posé à la conversion
           précédente a fait son travail, et c'était bien son objet.

           **`oasis-dates` — 25 sondes, aucun écart.** Les deux règles des formulaires,
           les trois langues plus le repli d'une langue inconnue, les bornes posées sur
           les champs, la marque qui suit la correction sans s'allumer d'elle-même, et
           la configuration vide qui ne lève pas. Tables des trois langues extraites du
           fichier existant par script.

           Deux de mes sondes étaient **vides de sens**, et il a fallu les mesurer pour
           le voir :

           · le navigateur d'épreuve tourne en `Africa/Ouagadougou`, **UTC+0** : l'heure
             locale et l'universelle y coïncident, donc la sonde sur le décalage d'un
             jour — le défaut même que `jour()` existe pour empêcher — ne distinguait
             rien. En remplaçant la construction locale par `toISOString()`, la
             comparaison restait conforme. L'outil émule désormais
             `Africa/Porto-Novo`, UTC+1, le fuseau des instances concernées ;
           · la sonde de l'écouteur unique lisait le **marqueur** `dataset`, que `lier`
             pose dans les deux cas. Elle compte maintenant les inscriptions réelles,
             par une enveloppe d'`addEventListener` posée avant le chargement : `3|3`,
             trois au premier appel, toujours trois après deux de plus.

           **Trois défauts d'outillage trouvés par cette conversion, et le troisième est
           le plus instructif.**

           · *Un faux rouge de ma suite.* La mesure de surface rendait « Could not load
             script » pour **les douze fichiers**, y compris ceux qui venaient de
             passer. Cause : `oasis-hors-ligne.js` enregistre le service worker, et le
             contrôle par page visitait désormais six écrans au lieu de trois — dont
             RAMP et EXÉCUTION. La page de mesure héritait du service worker. Reproduit
             en isolation, la mesure passait : ce n'était pas la conversion, c'était
             l'état accumulé par la suite. La mesure se fait maintenant dans un
             **contexte de navigateur à part**.

           · *Un chemin écrit en dur, dans une suite.* La campagne est tombée sur un
             `ENOENT` : une épreuve de « socle » chargeait `oasis-dates.js` par son
             ancien chemin dans une machine virtuelle, et « traductions » en nommait
             deux autres qui auraient cédé aux conversions suivantes. Un seul endroit
             sait désormais où vit un fichier du socle — `harness.cheminSocle`, qui le
             **déduit** de l'existence du sas. Et 22 fichiers portaient encore l'ancien
             chemin en commentaire ou en documentation, dont un `README` montrant une
             balise `<script src>` qui rendrait 404 : corrigés, parce qu'une
             documentation fausse égare qui la suit.

           · *Et le garde-fou qui n'aurait pas attrapé le défaut pour lequel il était
             écrit.* Étendu des pages HTML à tout fichier suivi, il cherchait la chaîne
             littérale `shared/js/<nom>.js`. Or la ligne qui est réellement tombée
             l'assemblait **par segments** — `path.join(…, 'shared', 'js',
             'oasis-dates.js')` — et la chaîne littérale n'y figure nulle part. Mesuré
             en la réintroduisant : le garde-fou restait vert. Le détecteur cherche
             maintenant les trois morceaux dans l'ordre et à courte distance ; les deux
             formes mordent, et un fichier non encore converti reste permis.

           **`oasis-utils` était le fichier qu'on gardait pour la fin, et il est fait.**
           `ICONS` y était un `const` au premier niveau — globale lexicale, absente de
           `window` — avec ~90 lectures nues dans douze fichiers. Le sas le pose
           désormais sur `window`, et le nom est lisible **des deux façons** : les
           lectures nues continuent, et `window.ICONS` fonctionne enfin. C'est la
           correction, à la source, du défaut qui avait vidé l'icône de la coquille
           DROITS. Les deux écarts mesurés sont ceux-là, et ils sont déclarés comme
           voulus.

           Trente icônes et le tracé de l'attente ont été **extraits des fichiers
           existants par script**, jamais recopiés.

           **La comparaison est devenue un outil** — `scripts/comparer-socle.js` —, avec
           deux acquis payés d'avance : la page d'épreuve porte ses balises elle-même
           (sans quoi `DOMContentLoaded` est déjà passé et les sondes du branchement
           sont identiques **à ne rien faire**), et les sondes asynchrones s'attendent.
           Les préalables de chaque fichier y sont nommés : `oasis-utils` lit quatre
           globales d'autres fichiers du socle, et sans elles on ne mesurerait que des
           exceptions.

           Surtout, l'outil demande que **tout écart soit déclaré**, avec sa raison. Un
           écart non déclaré le fait échouer ; un écart déclaré qui ne se produit pas le
           fait échouer aussi — sinon la déclaration survivrait à ce qu'elle décrit. Les
           deux cas sont contre-essayés. Sans ce mécanisme, un écart passait pour
           acceptable **parce qu'on l'avait regardé et trouvé plausible**, ce qui n'est
           pas une méthode.

           **Et une règle que cette conversion a corrigée dans mes contrôles.** `utils.ts`
           lit `window.APP_STATE?.lang` pour le format des dates. Mesuré : `APP_STATE`
           n'est posé que par `pr-shell.js`, donc présent sur **une seule** des trois
           pages qui chargent ce fichier — et `formatDate` n'est appelé ni sur DROITS ni
           sur PLAN. L'absence est réelle, sans conséquence, et déjà déclarée : par le
           `?` du type, qui est un acte d'écriture et non un oubli. Les deux contrôles —
           par écran et par page de sas — honorent donc le `?`, **et impriment
           l'absence** : une optionnelle absente partout est une lecture morte, et il
           faut pouvoir le voir sans la chercher. Ce qui reste refusé, c'est un nom
           déclaré obligatoire et absent ; contre-essayé en ôtant le `?`.

           DROITS y gagne deux déclarations de moins : `api` et `esc` viennent de
           `socle/utils.ts`, et c'est **lui** qui dit d'où elles sortent.

           **L'inconnue du chantier est levée, et ce n'en était pas une.**
           `oasis-utils.js` déclare `ICONS` en `const` au premier niveau — une
           globale **lexicale**, qu'une IIFE construite ne peut pas reproduire —
           et ~90 lectures de `ICONS` nu l'attendent dans douze fichiers. Mesuré
           dans un navigateur : **`window.X = …` est lisible comme identifiant
           nu**, même posé depuis une IIFE. Le sas n'a donc qu'à l'affecter, et
           les 90 lectures continuent de fonctionner. La conversion améliore même
           la situation : le nom devient lisible des deux façons, ce que la
           déclaration de DROITS supposait à tort.

           **Un garde-fou étendu, puis restreint — et il faut dire pourquoi.** Un
           fichier converti pose `window.X` : sa collision avec un `const X` d'un
           autre fichier passerait d'une **erreur franche** qui arrête la page à
           un **masquage silencieux**. Le garde-fou « un nom global, une
           définition » ne voyait que les déclarations au premier niveau. Étendu à
           `window.X = …` partout, il a rendu **treize collisions, toutes
           délibérées** : un `const` exposé à `window` par un fichier voisin, une
           décoration explicite, une sauvegarde rendue dans un `finally`, le
           chaînage de `fetch` par deux couches du socle, et des `window.onload`
           qui n'étaient que du **texte dans un gabarit** d'impression. Cent pour
           cent de bruit. La détection est donc restreinte aux sas, où
           l'affectation *est* la déclaration de la surface publiée — le seul cas
           où cette forme ne soit pas ambiguë. Contre-essayé : un sas posant un
           nom que `dr-i18n.js` déclare, et les deux fichiers sont nommés.

           **Deux défauts de ma propre suite, révélés par ces deux conversions.**
           Elle ajoutait *tous* les fichiers de `frontend/socle/` à *chaque*
           écran : faux, un paquet n'embarque que ce qu'il **importe**, et
           `cookies.ts` lisant `window.t` — posé par `i18n.js` sur les trois pages
           du portail — faisait rougir DROITS pour une globale qu'il n'emploie
           pas. Elle suit maintenant le graphe d'imports. Et du coup cette lecture
           n'était plus vérifiée **nulle part** : un contrôle de plus ouvre, pour
           chaque sas, **les pages qui le chargent** et vérifie que ce qu'il lit y
           existe. C'est celui qui rendra les neuf conversions restantes sûres —
           un fichier du socle est chargé par plusieurs des neuf pages, et une
           globale présente sur l'une peut manquer sur l'autre. Contre-essayé : il
           nomme les trois pages.

           **Et trois verts vides dans ma comparaison, sur les sondes qui
           comptaient.** Le dessin de l'attente se branche sur
           `DOMContentLoaded` ; en injectant le script *après* le chargement,
           l'événement était déjà passé — les deux fichiers étaient identiques **à
           ne rien faire**, et trois sondes sur treize le disaient en vert. La page
           d'épreuve porte désormais sa balise elle-même, comme une vraie page, et
           les sondes asynchrones sont attendues. Les treize mesurent alors : deux
           blocs servis au chargement, un bloc ajouté après coup servi par
           l'observateur de mutations, le tracé à 5 276 octets identique.

           Le coût des trois fichiers, mesuré, et ce qui en sort :

           | Fichier | Avant | Après (source + sas) | Servi, minifié |
           |---|---|---|---|
           | `oasis-theme` | 64 l. | 78 + 38 | 2 633 → 557 o |
           | `oasis-cookies` | 79 l. | 93 + 21 | — |
           | `oasis-loader` | 135 l. | 144 + 27 | — |

           Le tracé SVG de l'attente — 5 254 octets — a été **extrait du fichier
           existant par script**, jamais recopié : quarante lignes de courbes
           retranscrites à la main sont une occasion de faute invisible. Le relevé des 48
           noms est le contrat à préserver, et la suite `frontend` le vérifie.
           **Un fichier sur douze converti** le 3 octobre 2026 — `oasis-theme.js`,
           choisi parce que trois des déclarations de DROITS en venaient.

           La forme, qui vaudra pour les onze suivants :

           | | |
           |---|---|
           | `frontend/socle/theme.ts` | la source typée, **sans un seul `window`**. Les écrans en React l'importent. |
           | `frontend/socle/globales/oasis-theme.ts` | le sas de cohabitation : il en publie les quatre globales, et rien d'autre. |
           | `public/shared/app/oasis-theme.js` | le fichier servi, construit. Les huit écrans en JavaScript ne voient aucun changement. |

           Les deux répertoires disent la vérité : `shared/js/` est ce qui est
           encore écrit en JavaScript, `shared/app/` ce qui est construit. Le jour
           où `shared/js/` est vide, les sas disparaissent avec lui et il ne reste
           que la source typée.

           **Le coût, mesuré.** 32 lignes de code deviennent 40 — 26 pour la source,
           14 pour le sas ; les commentaires, eux, doublent, parce que le double
           régime se documente. Et le fichier servi passe de 2 633 à **557 octets**
           minifié, soit 4,7 fois moins. Quatre déclarations ambiantes disparaissent
           de DROITS, dont une qui était **fausse** : `Window.ICONS` — plus personne
           ne la lisait depuis la correction, mais elle restait un piège posé pour
           le prochain qui la croirait.

           **Ce qui a été prouvé avant de basculer la moindre balise** : le fichier
           construit se comporte comme l'ancien, sur douze sondes dans un
           navigateur — la surface, les quatre fonctions, la conversion de
           l'ancienne clé `grey`, et la réécriture du stockage au chargement.
           Comparaison elle-même contre-essayée : en retirant la conversion de
           `grey`, elle signale trois écarts.

           **Et le défaut que cela a trouvé, qui est le plus gros de la journée.**
           Le contrôle d'image de la CI — posé à la suite n° 3, et dont la liste de
           paquets se **déduit maintenant du dépôt** plutôt que de s'écrire — a
           refusé l'image : `/shared/app/oasis-theme.js` en était absent. Le
           `Dockerfile` copiait `public/modules`, nommé à la main, et le socle ne
           s'y trouvait pas. L'image aurait servi un 404 sur `oasis-theme.js` **pour
           les neuf écrans**, pas pour un seul. Il copie désormais `public/` entier
           depuis l'étage de construction — qui ne porte que ce qu'il a produit.
           Le contrôle a payé son prix deux commits après avoir été écrit.

           Deux contrôles de plus, tous deux contre-essayés :
           · **aucune page ne charge un fichier converti depuis son ancien chemin**,
             le détecteur lisant `frontend/socle/globales/` plutôt qu'une liste ;
           · **chaque script et feuille de style qu'une page référence est servi** —
             114 ressources, 9 pages. Le contrôle le plus bête de la suite, et celui
             qui rendra les onze conversions suivantes sûres : une page oubliée ne se
             plaint pas, le navigateur reçoit 404 et continue.

           Deux garde-fous ont dû apprendre à suivre la conversion plutôt qu'à
           nommer un chemin : l'ordre `oasis-theme` avant `i18n.js`, et la mesure de
           surface elle-même. Écrits en dur, ils auraient **cessé de couvrir le
           fichier le jour de sa conversion**, sans rien dire — c'est ce qui est
           arrivé au garde-fou des magasins de module quand la fabrique a pris des
           options.
       5.c [~] Puis les écrans, en commençant par les feuilles : portail, PLAN, CARE,
           PR, RAMP, SURV.

           **L'état, au 6 octobre 2026.** Le volume dit ce qui reste, et il ne dit que cela :
           la suite n° 0 et la n° 5.c.0 ont montré deux fois que ce n'est pas lui qui ordonne.

           | Écran | Lignes | État |
           |---|---|---|
           | DROITS | — | **converti** (suite n° 1) ; dernier fichier passé le 6 octobre |
           | portail (`public/js`) | **0 — le dossier n'existe plus** | **86 gestes nommés, 68 exercés — le plafond atteignable —, 10 motivés, 8 indécidables** (le choix de l'instance dans la barre, invisible au relevé jusqu'au n° 5.f.98, est couvert) — relevé figé et gardé (5.c.0) ; schémas (5.d.0), CRUD des référentiels (5.d.1), exigences (5.d.2), organigramme (5.d.3), personnel et taxinomie (5.d.4), paramètres de l'instance (5.d.5) et le cycle de rendu (5.d.6) convertis — `app-config.js` supprimé ; le portail en **un** paquet (5.d.7) ; les libellés littéraux et la barre d'écran (5.e.0), l'écran des comptes (5.e.1), le profil (5.e.2), l'accueil et le journal d'audit (5.e.3), le téléphone et les aides (5.e.4) — **le portail est entièrement en TypeScript** ; pont de cohabitation déposé (5.e.5) — **135 noms de surface deviennent 72**, trois sas supprimés, les quatorze comparateurs faits pièces d'archive et remplacés par le relevé figé des 81 noms de la page ; le message de retour au portail corrigé et gardé des deux côtés (5.e.6) ; la construction ne produit plus que ce qu'une page charge — **4 484 Ko en 38 fichiers deviennent 1 224 en 8** (5.e.7) ; le contrat du socle avec le shell des modules écrit et gardé des deux côtés (5.e.8) ; les seize dettes de `window` rendues — **72 noms de surface deviennent 61** (5.e.9) ; la racine partagée des fenêtres a son module, et le dernier cycle non voulu est dissous (5.e.10) |
           | PLAN (`planification`) | 5 955 | **93 gestes nommés, 87 exercés** — le plafond : le seul reste, la barre de sous-onglets, est inatteignable —, 5 indécidables — relevé figé et gardé, suite n° 0.b du 4 novembre 2026, repris le 12 novembre avec la correction du nommage (n° 5.f.83), mesuré par **deux** suites depuis le 14 novembre, `planification-navigateur` et `plan-gestes` (n° 5.f.99) ; l'approbation du directeur et la transmission rendues à l'écran (n° 5.f.100) ; **converti** — 13 fichiers sur 13 : les trois sans interface, puis « Mes activités », les profils de risque, le calendrier, le tableau de bord et sa carte calendrier, la validation et l'historique, la liste et le détail des plans, les fenêtres de saisie, les actes du circuit et les pastilles, la coquille (n° 5.f.101, 5.f.102, 5.f.104 à 5.f.109) ; plus aucun fichier en JavaScript ; l'état déclaré en un seul endroit, la façade `window.PL` retirée, une course des discussions corrigée (n° 5.f.110 à 5.f.112) |
           | CARE (`mesures`) | 6 422 | **89 gestes nommés, 86 exercés** — le plafond : aucun reste non exercé —, 3 indécidables — idem, 4 novembre 2026, repris le 16 novembre et mesuré par **deux** suites, `mesures-navigateur` et `mesures-gestes` (n° 5.f.114, 5.f.115) ; **converti** — 9 fichiers sur 9 : les libellés, les instances, les Paramètres, les états et leur page, le suivi, le traitement, la qualification, la coquille (n° 5.f.116 à 5.f.124) ; plus aucun fichier en JavaScript, la frontière `restant.d.ts` retirée ; la façade retirée — 73 noms posés pour personne, 160 gardés, chacun avec un lecteur (n° 5.f.125) ; l'état et les formes de l'API déclarés une fois, sans signature d'index (n° 5.f.126) |
           | PR (`profil_risque`) | 7 154 | **88 gestes nommés, 85 exercés** — le plafond : les trois restants sont des écouteurs indécidables, exercés par `pr-gestes` —, 3 indécidables — relevé du 5 novembre 2026 (n° 5.f.69 et 5.f.70), repris le 19 novembre et mesuré par **deux** suites, `profil-risque-navigateur` et `pr-gestes` (n° 5.f.127) ; **converti** — 9 fichiers sur 9 : les libellés et les indices, l'instance regardée, la bibliothèque, le tableau de bord, les Paramètres, les évaluations, les profils et les statistiques, la fiche d'évaluation, la coquille (n° 5.f.128 à 5.f.136) ; plus aucun fichier en JavaScript, la frontière `restant.d.ts` retirée ; la façade retirée — 76 noms posés pour personne, 96 gardés (n° 5.f.137) ; l'état déclaré en un seul endroit (n° 5.f.138) |
           | RAMP | 12 489 | **209 gestes nommés, 209 exercés** — mesurés par deux suites, `ramp-navigateur` et `ramp-gestes` (n° 5.f.139) ; **en conversion** — 5 fichiers sur 13 : les libellés, le retour d'action, la barre supérieure, le partage d'une transmission, les comptes de l'organisme (n° 5.f.140 à 5.f.144) |
           | SURV (`execution`) | 24 162 | **323 gestes nommés, 320 exercés** (99 %) — tous les décidables —, 512 occurrences sur 518 dont 6 indécidables — mesuré par **treize** suites depuis le 13 novembre 2026, `surv`, `surv-pieces`, `surv-parametres`, `surv-coquille`, `surv-circuit`, `surv-plans`, `surv-processus`, `surv-documents`, `surv-dossiers`, `surv-barre`, `surv-constatations`, `surv-prestataire` et `surv-fenetres`, dont le relevé réunit les journaux (n° 5.f.81, 5.f.82, 5.f.84 à 5.f.98) ; le plus gros écran. Plus aucune de ses pages n'est sans chemin ; les comptes de l'organisme, le **plan d'actions correctives** et les **notifications** sont exercés en entier — 10 sur 10, 47 sur 47, 33 sur 33 —, la **coquille et sa barre de filtres** à 29 occurrences sur 30, le **paramétrage des checklists** à 60 sur 61 dont le seul reste est indécidable, le **remplisseur de checklist** en entier — 16 sur 16, ses quatre échanges de fichier compris —, les constatations à 59 sur 60, les activités à 66 sur 67 — leurs restes indécidables —, et le **formulaire de constatation** en entier — 18 occurrences sur 18, son tiroir, ses références, sa date due et sa preuve comprises. Plus aucun téléchargement de cet écran n’est sans ronde. **Plus aucun nom décidable n'est sans ronde.** `execViewFNC` et `execAccuserReception`, qu'on disait ici hors de portée — offerts au seul compte qui ne gouverne pas —, le sont en vue Prestataire, que la barre offre au super-administrateur (n° 5.f.97, qui corrige cette phrase). `exec-etats.js` est entier, 34 sur 34 — ses six occurrences d'hier étaient des indécidables, que le relevé sait désormais rapporter à leur geste (n° 5.f.89, qui corrige ce que le n° 5.f.88 en avait dit). La **page des plans** est entière à son tour, `exec-plans.js` 10 sur 10 — export, historique, réinitialisation et archivage (n° 5.f.90). La **configuration des processus** l'est aussi, `exec-processus-config.js` 17 sur 17 — ses deux filtres et le retrait d'un acteur (n° 5.f.91). Les **documents imprimables** sont éprouvés dans leur vraie fenêtre, le mouchard posé dedans — `exec-rapports.js` 6 sur 6, `exec-fiche.js` 10 sur 11 (n° 5.f.92). Les **tris des dossiers** en cours et archivés sont mesurés à deux lignes, `exec-prestataires.js` 8 sur 8 (n° 5.f.93). « Soumettre pour validation » depuis l'aperçu est exercé, `exec-fiche.js` 11 sur 11 — et un dossier supprimé que l'écran redemandait est corrigé (n° 5.f.94). La **barre du socle** est entière, `exec-adapters.js` 4 sur 4 — l'instance regardée et le renvoi vers la gestion des droits —, et un bouton des droits qui manquait quand le compte arrivait le dernier est corrigé (n° 5.f.95). La remise d'une constatation directe, l'œil des statistiques et le fond de la fenêtre de commentaire sont exercés, `exec-dashboard.js` 29 sur 29 (n° 5.f.96) ; l'accusé de réception et la consultation d'une constatation, du côté de l'organisme, le sont aussi — et le dernier « non exercé », `e`, était un paramètre que le relevé lisait comme un nom (n° 5.f.97). Les fonctions fléchées posées en propriété, que le relevé laissait dehors — seize, et non sept —, sont nommées par leur texte des deux côtés ; les cinq renoncements qu'aucune suite ne pressait le sont par `surv-fenetres` (n° 5.f.98). |

           ── Ce tableau a dit « non mesuré » pendant un mois de trop ──

           Il portait « non mesuré » pour les cinq écrans de module, daté du 6 octobre
           2026, alors que chacun a reçu sa suite de navigateur entre le 13 octobre et le
           3 novembre. *Un tableau d'état qui ne suit pas l'état devient un piège : on le
           lit, on le croit, et l'on refait ce qui est fait.* Remis d'accord le 5 novembre
           2026, à partir des relevés figés eux-mêmes (`tests/smoke/gestes-<écran>.json`)
           et non de la mémoire du chantier.

           Ce que la mesure a dit, et qui justifie rétrospectivement de l'avoir faite
           avant de toucher aux écrans : le portail, 4 217 lignes, était couvert par
           « trois vues se remplissent ». Aucun des cinq autres ne valait mieux au départ.
           Les six suites de navigateur qui garnissent aujourd'hui ce tableau sont nées de
           ce constat, et chacune des entrées 5.f ci-dessous nomme ce qu'elle y a trouvé —
           des défauts qu'aucune relecture n'avait vus, dans du code qui passait pour sain.

           5.c.0 [x] **Éprouver le portail avant de le réécrire — reprise du 7 octobre 2026,
               et mon relevé de la veille était faux d'un facteur trois.**

               Le relevé du 6 octobre annonçait **quarante gestes**. Il y en a **cent vingt
               et un**, en **soixante-dix-huit noms distincts**. Les quarante étaient ceux
               d'`app.js` — et le portail porte **neuf fichiers**, dont `app-config.js` qui
               en a cinquante-six à lui seul. *Un relevé fait à la main compte le fichier
               qu'on regarde.*

               Et un dénominateur faux rend une couverture fausse **dans le sens
               rassurant** : c'est le troisième jour de suite que cette direction-là est la
               seule où je me trompe.

               **D'où un outil plutôt qu'un geste** : [`scripts/relever-gestes.js`](../scripts/relever-gestes.js).
               Il relève les gestes d'un écran, **les nomme** — « 121 » ne dit pas lequel
               manque —, puis mesure dans un navigateur lesquels le parcours exerce
               réellement. Les cinq écrans suivants n'auront qu'une ligne à y ajouter.

               | | |
               |---|---|
               | Gestes nommés | **78** (121 occurrences) |
               | Exercés par la suite « parcours » | **4** — 5 % |
               | Indécidables (cible créée en vol, sans identifiant) | 8 |
               | **Non exercés** | **66** |

               ── Ce que l'outil a trouvé, et qui n'était pas le sujet ──

               **La suite appelait les fonctions, elle ne cliquait pas les gestes.** Les onze
               contrôles de sous-vues faisaient `window.cfgNavigate(sous)`. Cela éprouve la
               fonction ; cela n'éprouve ni que l'onglet existe, ni qu'il est trouvable, ni
               qu'il porte son gestionnaire. **Les onze contrôles seraient restés verts sur
               un écran où personne n'aurait pu atteindre une seule sous-vue.**

               Corrigé : la suite clique le bouton. Et le contre-essai mesure la différence —
               l'appel direct laisse `cfgNavigate` **non exercé**, le clic le marque exercé.
               L'outil distingue donc « la fonction marche » de « le geste marche », ce qui
               est tout l'objet d'une suite n° 0.

               **Un contrôle de la veille était vert sur zéro sous-vue.** Il comparait
               `distinctes >= sousVues.length - 1` : sur une liste vide, `0 >= -1`, donc
               **vrai**. Le contrôle écrit contre la vacuité l'était lui-même dans le seul
               cas où la barre ne rend rien — et ce cas se produit en retirant le `onclick`
               des onze boutons. Mes deux contre-essais de la veille passaient tous deux par
               une liste **pleine** : *un contre-essai ne couvre que le chemin qu'il
               emprunte.*

               ── Quatre fautes de l'outil, toutes trouvées en le contre-essayant ──

               Aucune n'aurait été vue en le relisant, et chacune rendait un chiffre
               plausible :

               · **il rejouait le parcours au lieu de le lancer.** Il cherchait
                 `.cfg-nav-item[data-cfg]`, qui ne désigne rien, là où la suite emploie
                 `.cfg-sidebar-item` : il mesurait **sa propre cécité**. La correction n'est
                 pas de rectifier le sélecteur, c'est de supprimer l'imitation —
                 `OASIS_MOUCHARD` fait poser l'instrumentation par la suite elle-même ;
               · **il ne relevait qu'une page sur trois.** La suite en ouvre trois et en
                 ferme deux ; une page fermée n'a plus de `window`. Le registre est passé
                 dans `localStorage`, que les pages d'une origine partagent ;
               · **il comparait la source du gestionnaire mot pour mot.** Or c'est un
                 gabarit : la source écrit `cfgNavigate('${tab.id}')`, le navigateur porte
                 `cfgNavigate('general')`. L'identité d'un geste est **la fonction qu'il
                 appelle** ;
               · **il agissait à l'import.** Sans garde de module, `require()` lançait la
                 mesure entière — découvert en voulant le contre-essayer, qui démarrait un
                 second serveur et réécrivait le relevé avant de commencer.

               Ce que le rapprochement par nom coûte est dit plutôt que découvert : deux
               gestes appelant la même fonction avec des arguments différents ne se
               distinguent plus. La couverture est donc comptée en **noms distincts**, les
               occurrences à côté — annoncer 8/121 sur un seul clic serait une couverture
               surévaluée d'un facteur huit.

               ── Le dénominateur est désormais gardé ──

               Le relevé est figé dans
               [`tests/smoke/gestes-portail.json`](../tests/smoke/gestes-portail.json), et un
               contrôle de la suite « taille » le compare à chaque campagne. Un geste ajouté
               ou retiré sans refaire le relevé fait tomber le contrôle, et son message dit
               quoi lancer. Trois contre-essais : un geste ajouté, un geste retiré, le relevé
               effacé — qui met le contrôle hors de portée plutôt que de le laisser vert.

               C'est ce qui manquait le 6 octobre : non pas la mesure, mais **le fait qu'elle
               se rejoue**.

           5.c.0.b [x] **Couvrir les gestes, et motiver ceux qu'on ne couvre pas** — fait le
               7 octobre 2026. **14 gestes exercés sur 78**, contre 4 au relevé initial, et
               les **56 autres déclarés avec leur raison**.

               | | Avant | Après |
               |---|---|---|
               | Gestes exercés | 4 (5 %) | **14 (18 %)** |
               | Contrôles de la suite « parcours » | 39 | **46** |
               | Gestes non exercés **sans motif écrit** | 66 | **0** |

               ── Deux contrôles passaient par un appel direct, et non par le geste ──

               Après `cfgNavigate`, **`applyLang`** : les deux contrôles de bascule de langue
               faisaient `window.applyLang('en')`. Les trois boutons de la barre pouvaient
               perdre leur gestionnaire sans qu'aucun contrôle ne bouge — c'est-à-dire sur un
               portail où personne ne peut changer de langue. Ils pressent désormais le bouton,
               et un contrôle de plus vérifie que les trois le portent.

               ── Sept contrôles de gestes, et quatre viseurs faux avant d'y arriver ──

               Les palettes, le repli de barre, les deux présentations des modules, la
               recherche, les onglets des utilisateurs, les fenêtres de référentiel. Chacun
               **presse** et vérifie un effet observable. Les six contre-essais mordent, chacun
               sur son contrôle.

               Mais quatre fois le contrôle était rouge **sur le mauvais élément**, et il a
               fallu regarder dans la page plutôt que supposer :

               | Ce que je visais | Ce qui est vrai |
               |---|---|
               | la recherche sur l'accueil | elle est sur la vue « utilisateurs » et quatre sous-vues |
               | `#mainView > *`, puis `.portal-grid` | la classe bascule sur `#portalModules` |
               | `[class*="modal"]` | `closeRefModal` vide `#cfgModalRoot` |
               | les boutons de référentiel dans la sous-vue par défaut | ils sont dans six des onze, et il faut attendre le dessin |

               Aucun de ces quatre n'était un défaut de l'application. **Le dire importe** :
               un rouge qu'on attribue au code quand il vient du contrôle fait « corriger »
               ce qui marchait.

               ── Une cécité de l'instrument, trouvée par un contrôle qui échouait ──

               Le bouton de vidage de la recherche reçoit `reset.onclick = portailViderRecherche` —
               une **propriété**, non un attribut `onclick=`. Ni le relevé statique (qui lit les
               attributs) ni le mouchard (qui cherche `closest('[onclick]')`) ne la voyaient.
               Le contrôle rendait « bouton introuvable » sur un bouton bien présent et bien
               branché.

               Et le nom ne suffisait pas : `window.x = function () {}` **ne nomme pas** la
               fonction — l'inférence de nom de JavaScript ne s'applique pas à une affectation
               sur un membre. `fn.name` rend la chaîne vide. La fonction est donc rapprochée
               **par son identité** parmi les globales, ce qui est exact.

               Deux gestes du portail sont dans ce cas. Peu — mais *une cécité ne se compte pas
               en nombre de cas manqués* : elle se compte en ce qu'elle laisserait passer.

               ── Un contrôle mince, rendu bilatéral ──

               Le filtre de la recherche était éprouvé par « une ligne qui disparaît ». Le bac
               d'essai n'en donne **qu'une** à cette vue : un filtre qui cache tout, quoi qu'on
               tape, aurait passé. Il est désormais éprouvé dans les deux sens — un terme tiré
               de la ligne elle-même, qui doit la garder ; un terme absurde, qui doit la cacher.
               Contre-essayé en forçant le filtre à ne jamais correspondre : la version
               unilatérale passait, la bilatérale tombe.

               ── Et les 56 restants sont **déclarés**, non omis ──

               [`tests/smoke/gestes-non-couverts.json`](../tests/smoke/gestes-non-couverts.json)
               porte chacun avec son motif, en quatre blocs :

               | Bloc | Nombre | Pourquoi |
               |---|---|---|
               | **Ils écrivent** | 24 | Demandent un jeu d'essai, l'assertion du résultat en base, et la vérification du retour en arrière. `supprimerInstance` — retirer l'instance d'un État — est le plus lourd du portail |
               | **Hors de portée du parcours** | 7 | Quittent la session, ou demandent un régime que la suite n'ouvre pas (MFA, mot de passe imposé, changement d'instance) |
               | **À couvrir, pas encore fait** | 22 | Non destructeurs : c'est un reste de travail, non une dispense |
               | **Pas des gestes** | 3 | `event.stopPropagation`, une interpolation de gabarit, un doublon de forme. Déclarés plutôt que filtrés — un filtre silencieux cacherait un jour un vrai geste |

               **Un contrôle rend cette liste obligatoire**, et il mord dans les deux sens :
               un geste non exercé et non déclaré le fait tomber — c'est l'oubli ; un geste
               déclaré qui **est** exercé le fait tomber aussi — *une dispense périmée est une
               dispense qui ment, et c'est elle qu'on finit par croire*. Trois contre-essais.

               C'est ce qui distingue une suite n° 0 d'un vœu : au jour de la réécriture, ce qui
               était un choix et ce qui était un oubli se lisent séparément.

           5.c.1 [~] **Le portail en TypeScript — ses deux fichiers sans interface,
               faits le 7 octobre 2026.** `i18n.js` (859 l.) et `icons.js` (87 l.) deviennent
               `frontend/portail/`, servis depuis `public/app/`. **946 lignes sur 4 217.**

               Ils viennent en premier pour une raison mesurée : ils sont chargés par **les
               trois pages** — l'accueil, la connexion, les témoins — et ils n'ont pas
               d'interface. Leur équivalence se prouve donc entièrement, ce qui n'est vrai
               d'aucun des sept autres.

               | | |
               |---|---|
               | Comparaisons sans écart | **1 435** |
               | Contre-essais | 5, tous mordants (un par exception) |
               | Clés × langues | 268 × 5, dont deux langues inconnues |
               | Icônes × tailles | 46 × 2, plus une inconnue |

               ── `CURRENT_LANG` est tout le sujet de cette conversion ──

               `let CURRENT_LANG` au premier niveau d'un script classique est une globale
               **lexicale** : on l'atteint par son nom, et elle n'est posée **nulle part sur
               `window`**. Mesuré dans un navigateur sur une page vierge, pas supposé.
               `app.js` et `app-config.js` la lisent ainsi.

               Un module ne peut pas créer de globale lexicale. Sans la poser sur `window`, les
               deux lectures lèveraient `ReferenceError` **au premier rendu** et le portail ne
               s'ouvrirait plus. C'est exactement ce qui est arrivé à `window.dtPriv` sur
               l'écran des droits, et c'est pourquoi la surface se mesure avant de convertir.

               Le sas la pose donc, et la **tient à jour** : `applyLang` la réassignait.

               **La comparaison a mis trois passes à savoir le mesurer**, et c'est sa valeur :

               · première passe — elle ne relevait pas `CURRENT_LANG` du tout. Retirer la ligne
                 qui le tient à jour laissait « aucun écart » ;
               · deuxième — elle le relevait après `applyLang` seulement. Retirer la pose **au
                 chargement** laissait encore « aucun écart », sur un portail qui ne s'ouvrirait
                 plus. C'est le défaut le plus grave qu'elle pouvait manquer, et elle le
                 manquait ;
               · troisième — elle le relève **au chargement et après chaque bascule**, dans les
                 deux formes de lecture : `window.CURRENT_LANG` et l'identifiant nu. Le
                 contre-essai rend alors « `"fr"` ≠ `ERREUR: ReferenceError` ».

               ── Une différence **déclarée**, et qui doit se produire ──

               La conversion **ajoute** `window.CURRENT_LANG`. La comparaison ne l'ignore pas :
               elle exige que l'ancien ne l'ait pas et que le converti l'ait, sur chaque langue.
               Une différence déclarée qui ne se produit pas est le signe que la mesure regarde
               ailleurs.

               Ce que l'ajout change, et qui est dit plutôt que découvert : `dates.ts` et
               `toast.ts` lisaient `window.CURRENT_LANG || localStorage`. Ils trouvaient
               `undefined` et retombaient sur le stockage ; ils trouveront la valeur. Même
               langue partout **sauf un cas** — en navigation privée, l'écriture du stockage
               est avalée, et le socle rendait alors la langue d'**avant** la bascule. Il rendra
               la bonne. C'est un changement, et il est meilleur.

               ── La règle d'une seule déclaration, appliquée entre ensembles ──

               `t` et `CURRENT_LANG` étaient déclarés par **trois fichiers du socle** —
               `cookies.ts`, `dates.ts`, `toast.ts` — faute de définisseur : le portail était du
               JavaScript sans types. Il en a un maintenant, et la règle de 5.b veut que ce soit
               lui, et lui seul, qui déclare.

               Ils restent **optionnels**, et c'est la vérité : seules trois pages sur neuf
               chargent ce sas. Le relevé de surface les liste « optionnelle absente, déclarée
               telle » sur les six pages de module, et `/index.html` a cessé de le faire — la
               mesure de l'amélioration.

               ── Les tables scindées, parce qu'un garde-fou avait raison ──

               268 clés × 3 langues font **921 lignes**, au-delà des 600 qu'un garde-fou de
               forme accepte. Un fichier par volet plutôt qu'une exception déclarée : le diff
               d'une traduction corrigée ne touche qu'un fichier.

               La scission a été faite **après** le retrait de l'ancien, donc sans pouvoir être
               prouvée. L'ancien a été restauré depuis `git` le temps de rejouer les 1 435
               comparaisons, puis retiré de nouveau. *Une opération mécanique est exactement
               celle dont on croit n'avoir pas besoin de preuve.*

               ── Quatre garde-fous, dont trois nouveaux ──

               | Garde-fou | Ce qu'il empêche |
               |---|---|
               | Sortie de construction déclarée | Un ensemble converti qui **n'est pas construit** : la table de `construire.mjs` doit couvrir tout dossier `globales/`, sinon la construction s'arrête en le nommant |
               | Sorties ignorées des deux côtés | Un paquet versionné, ou **passé en fraude dans l'image** par `COPY public`. Les sorties se déduisent de la table, non d'une liste |
               | Anciens chemins du portail | Un `/js/i18n.js` encore demandé — **un 404 sur les libellés des trois pages** |
               | Déclarations ambiantes de tous les ensembles | Le contrôle de surface dénonçait `CURRENT_LANG` comme requis et absent sur six pages : son graphe d'imports ne peut pas atteindre une déclaration que le portail porte |

               **Et le garde-fou des anciens chemins ne mordait pas à sa première écriture.**
               J'y avais mis un regard arrière, `(?<![a-z/])js…`, pour écarter le `shared/js` du
               socle. Il rejetait le `/` — donc `src="/js/i18n.js"`, **exactement le cas pour
               lequel il existe**. Mesuré en remettant la balise : le contrôle restait vert.
               Il n'y avait rien à écarter, `i18n` et `icons` n'existant que dans le portail.
               *Un garde-fou qui se protège d'une collision qui n'existe pas se protège surtout
               de mordre.*

               Reste à convertir : `app.js` (1 171 l.), `app-config.js` (1 443 l.),
               `portail-instances.js` (206), `app-demarrage.js` (168), `login-page.js` (159),
               `modules-host.js` (100), `cookies-page.js` (24) — **3 271 lignes**, et celles-là
               portent l'interface. C'est là que React entre.

           5.c.2 [x] **Les deux pages séparées du portail** — faites le 7 octobre 2026.
               `cookies-page.js` (24 l.) et `login-page.js` (159 l.) passent en TypeScript.
               **1 129 lignes du portail converties sur 4 217** ; il reste 3 088.

               Elles viennent avant `app.js` et `app-config.js` pour une raison d'ordre : ce
               sont des **pages séparées**, et leur échec ne pouvait pas casser l'accueil. On
               apprend la forme — un dossier `pages/`, une troisième cible de construction —
               sur les fichiers dont la chute coûte le moins.

               | | |
               |---|---|
               | Globales lues en moins | **4** — `applyLang`, `applyTheme`, `t`, `oasisEffacerPreferences` |
               | Surface posée par les deux fichiers | **vide** : aucun sas |
               | Clés de libellé désormais typées | 12, toutes présentes — vérifié avant de convertir |
               | Contrôles de navigateur ajoutés | 3, tous contre-essayés |

               **Les douze clés existaient.** Il faut le dire plutôt que de laisser croire à une
               trouvaille : la même vérification sur DROITS avait débusqué `dt('chargement')`,
               ici elle ne trouve rien. Un contrôle qui ne trouve rien a fait son travail.

               ── Le geste d'effacement, couvert parce qu'on y touchait ──

               La page des témoins n'a qu'un geste — « Effacer mes préférences sur cet
               appareil » — et il était **déclaré non couvert**. Le convertir était le moment de
               le couvrir. Trois contrôles, dont le troisième est celui qui compte :

               · la durée de session est **demandée au serveur** ;
               · le geste efface les préférences rangées ;
               · il **n'efface que celles-là**. Un effacement glouton déconnecterait un agent
                 qui voulait remettre son thème à zéro, et le contre-essai le montre : rendu
                 glouton, le contrôle rend `gardeReste: false`.

               **Et le premier de ces trois était vide de sens.** Il lisait la durée affichée et
               vérifiait qu'elle porte un chiffre. Or le secours du code est **30** et la
               configuration d'essai dit **30** : couper la requête laissait le contrôle vert
               sur un nombre écrit en dur. Il observe désormais **l'appel lui-même**, qui est ce
               que l'affirmation veut dire — et le contre-essai rend
               « demandée: false ».

               ── `window.onLangChange` s'en va de cette page, et c'est déclaré ──

               L'ancien fichier posait `window.onLangChange = nommerOeil` pour que la bascule de
               langue réécrive l'attribut accessible de l'œil : un `data-i18n` ne couvre pas un
               attribut. Le détour par une globale n'avait d'autre raison que la séparation des
               fichiers. La bascule vit dans la page désormais, et appelle `nommerOeil()`.

               Le nom reste au contrat : `app-demarrage.js` le pose encore pour l'accueil, et le
               sas continue de l'appeler. C'est cette page seule qui n'en a plus besoin.

               ── Quatre fautes de mesure, et la plus instructive est la dernière ──

               · *le relevé des gestes a fait **baisser** la couverture de 14 à 12* au moment de
                 la conversion — sans qu'un seul geste cesse d'être exercé. Son extracteur ne
                 connaissait pas le chaînage optionnel `?.`, que `strict` rend naturel. *Un
                 relevé qui bouge quand rien n'a bougé mesure sa propre syntaxe* ;
               · *puis de 14 à 13* : la pose de `const oeil` est à vingt-cinq lignes de son
                 écouteur, et la fenêtre de rapprochement en faisait douze. Elle lit désormais
                 tout le fichier, et le risque d'une variable réaffectée est écrit ;
               · *le geste d'effacement était **couvert et absent du relevé*** : ma nouvelle page
                 était ouverte par `newPage()` et non par `ouvrirPage()`, qui pose
                 l'instrumentation. Un contrôle qui mord, et un rapport qui l'ignore ;
               · et **le garde-fou des anciens chemins ne voyait pas les fichiers non suivis.**
                 `git ls-files` ne liste pas un fichier nouveau. Les deux garde-fous passaient
                 donc au vert sur un fichier qui vient d'être écrit, et ne mordaient qu'**après
                 le commit** — c'est-à-dire au moment précis où l'on a cessé de regarder. Six
                 mentions ont été dénoncées à la campagne suivante, les fichiers étant devenus
                 suivis entre-temps. `--others --exclude-standard` les ajoute.

               ── Une exemption, et c'est une condition ──

               `scripts/comparer-portail.js` **doit** nommer l'ancien chemin : son objet est
               d'opposer l'ancien au converti. L'exemption ne lui est pas accordée pour son nom
               mais pour une **propriété vérifiable** — il doit porter son propre refus, un test
               d'existence et une sortie en erreur quand l'ancien a disparu. Contre-essayé : le
               refus retiré, l'exemption tombe.

               *C'est la différence entre une exception et une condition.* Le comparateur du
               socle, lui, échappait au garde-fou **par construction** — il assemble son chemin
               — et donc par chance.

               ── Et la palette extraite, re-prouvée ──

               Les trois gestes de `applyTheme` vivaient dans le sas ; la page de connexion les
               importe, et un fichier typé n'a pas à passer par `window` pour en atteindre un
               autre. L'extraction a été faite après le retrait de l'ancien : celui-ci a donc
               été restauré depuis `git` le temps de rejouer les **1 435 comparaisons**, pour la
               deuxième fois en deux étapes.

               Ce n'est pas la même fonction que `appliquerTheme` du socle, et c'est écrit dans
               le fichier : celle du socle **ne normalise pas** la clé. Un thème retiré y
               passerait tel quel. Elles ne sont pas interchangeables, et quelqu'un voudra les
               « dédoublonner ».

           5.c.3 [x] **Le couplage avant l'interface : l'état partagé du portail** — fait le
               7 octobre 2026. *C'est l'étape qui débloque toutes les suivantes, et elle n'était
               pas au plan.*

               ── La mesure qui a changé le plan ──

               L'étape suivante devait être `app-demarrage.js` (168 l.), le plus petit des
               fichiers d'interface. **Il n'est pas convertible seul**, et aucun des autres non
               plus. Mesuré dans un navigateur, et non déduit :

               | | |
               |---|---|
               | Noms déclarés au premier niveau d'un fichier et lus par un autre | **13** |
               | Dont **sur `window`** (déclarés en `function`) | 27 des noms éprouvés — lisibles par un module |
               | Dont **globales lexicales** (`let`/`const`) | **8** — *invisibles à un module* |

               Une globale lexicale n'est posée **nulle part** sur `window` : un module ne peut
               ni la lire ni l'écrire. Le blocage, fichier par fichier :

               | Fichier | Ce qui le bloquait |
               |---|---|
               | `modules-host.js` (100 l.) | lit `VIEWS` |
               | `portail-instances.js` (206 l.) | lit `ME`, `CFG_SUB` |
               | `app-demarrage.js` (168 l.) | **écrit** `VIEWS`, `CURRENT_VIEW`, `ME`, `NOTIF_LAST_SEEN` |

               **C'est le couplage, et non l'interface, qui bloquait la migration.** La même
               leçon que le socle, qui est passé avant les écrans parce que les neuf écrans en
               dépendaient — et qu'il a fallu redécouvrir, un étage plus bas.

               Et ma première mesure en voyait **huit** là où il y en a treize : j'avais listé
               les noms que je soupçonnais au lieu de relever les déclarations. `REFS`,
               `CFG_COLLAPSED`, `PRIO_COLORS`, `LEVEL_COLORS`, `PORTEE_LABELS`, `porteeDe`,
               `jeSuisRegional` manquaient. *Une liste de noms devinés mesure ce qu'on soupçonne.*

               ── Ce qui a été fait ──

               Sept noms passent de `let` au premier niveau d'`app.js` à des propriétés de
               `window`, posées par [`frontend/portail/etat.ts`](../frontend/portail/etat.ts) et
               son sas, **chargé avant `app.js`**.

               Les fichiers en JavaScript **n'ont pas changé d'un caractère** dans leurs
               lectures ni leurs affectations : un nom non déclaré atteint la propriété de
               `window`. Huit lignes de déclaration ont disparu, et c'est tout le diff côté
               JavaScript.

               La source de vérité reste `window`, et c'est délibéré : un module qui tiendrait
               sa propre copie divergerait au premier écrit d'un fichier en JavaScript, **en
               silence**. Le jour où le dernier s'en va, l'état devient un état de React et ce
               fichier disparaît.

               ── La seule différence de comportement, et elle est dite ──

               `let X` au premier niveau est dans sa zone morte avant sa ligne : un accès
               **lève**. Une propriété de `window` rend la valeur initiale. Aucun chemin du
               portail ne lit ces noms avant leur déclaration — et s'il en apparaissait un, il
               rendrait `null` au lieu de lever.

               C'est un affaiblissement, assumé : la contrepartie est qu'un module peut lire et
               écrire cet état, ce qu'aucune zone morte ne permet.

               ── Quatre contrôles de navigateur, et ce qu'ils éprouvent vraiment ──

               Pas « les noms existent » — **qu'ils soient la même chose pour les deux
               régimes**. Les deux sens sont mesurés : une affectation nue atteint `window`, et
               une écriture sur `window` est vue par une lecture nue.

               **Le contre-essai le plus instructif** : un `let ME` réintroduit dans `app.js`.
               Il fait tomber le garde-fou de forme *et* le contrôle de navigateur, qui rend
               « ME rempli: **false** » — l'écran afficherait un état vide pour un état chargé,
               sans erreur ni trace. Les deux disent la même chose, l'un par la forme, l'autre
               par l'effet.

               Et sans le sas, le portail s'effondre : « ReferenceError: CURRENT_VIEW is not
               defined », l'accueil à **0 caractère**.

               ── Un garde-fou, et sa vacuité refermée ──

               Aucun fichier du portail ne redéclare l'un des sept noms, et la liste se
               **déduit** du `declare global` d'`etat.ts` — en ajouter un à l'état le met sous
               garde sans qu'on y pense.

               Mais le contrôle **passait sur zéro nom** : liste illisible, aucune
               redéclaration trouvée, vert. *La même vacuité que celle du contrôle des
               sous-vues, corrigée la veille, reproduite dans le contrôle écrit juste après.*
               La connaître ne suffit pas : il faut l'écrire chaque fois.

               ── Ce qui reste du couplage, et pourquoi on le laisse ──

               Six noms partagés ne sont pas dans l'état : `PRIO_COLORS`, `LEVEL_COLORS`,
               `OASIS_LOGO_IMG`, `PORTEE_LABELS`, `porteeDe`, `jeSuisRegional`. Ce sont des
               **constantes et des fonctions pures**, non de l'état mutable : le fichier qui les
               définit les publiera par son sas le jour de sa conversion, comme le socle l'a
               fait pour les siennes. Elles ne bloquent personne.

           5.c.4 [x] **`modules-host.js` — la première preuve que 5.c.3 a servi** — fait le
               8 octobre 2026. 100 lignes, et il ne lisait qu'**un** nom bloquant : `VIEWS`.
               Posé sur `window` la veille, ce fichier est devenu convertible seul.
               **1 229 lignes du portail sur 4 217** ; il reste 2 998.

               ── Le compilateur a trouvé une collision que rien ne voyait ──

               **`window.api` porte deux fonctions différentes.** Le socle en publie une
               (`oasis-utils`), `app.js` en définit une autre — et une `function` au premier
               niveau se pose sur `window`. Déclarer la seconde a fait lever `tsc` : *aucun
               contrôle ne l'avait vu, et aucune relecture non plus.*

               | | portail (`app.js`) | socle (`utils.ts`) |
               |---|---|---|
               | Rend | la **réponse brute** | le JSON déjà lu |
               | En-têtes | `X-OASIS-Request` seul | plus `Content-Type` et un jeton |
               | Sur un refus | rend la réponse | **lève** avec un message traduit |

               La collision est **latente**, mesurée page par page : `oasis-utils` est chargé
               par trois écrans de module, `app.js` par l'accueil seul. **Aucune page ne charge
               les deux**, et celle qui le ferait prendrait celle que son dernier `<script>`
               pose — sans erreur. Un garde-fou de forme l'interdit désormais ; il ne résout pas
               la collision, il la tient latente jusqu'à la conversion d'`app.js`.

               ── Un garde-fou existant a refusé ma première réponse, et il avait raison ──

               J'avais lu l'appel du portail à travers une affirmation de type, « confinée et
               commentée ». Le contrôle *« le typage du frontend n'est défait nulle part »* l'a
               refusée. **Une affirmation justifiée reste une affirmation** — c'est ainsi que
               `window.dtPriv` avait menti.

               La bonne réponse n'était pas de contourner mais de **supprimer la dépendance**.
               Les deux choses que faisait cet appel sont déjà ailleurs : `X-OASIS-Request` est
               posé sur tout appel par l'enveloppe du socle, et le retour à la connexion sur 401
               est `sessionPerdue`, que le socle **exporte**. Un `fetch` nu suffit, et ce fichier
               ne dépend plus d'`app.js` du tout — une dépendance de moins **avant** sa
               réécriture, non une de plus.

               ── Le dénominateur a encore baissé, et c'était la deuxième fois ──

               Le relevé des gestes ne lisait que `public/js/` et `frontend/portail/pages/`.
               `modules-host.js` est parti vers la **racine** de `frontend/portail/`, et le geste
               `window:message` a disparu du relevé sans cesser d'exister.

               *Hier, la même faute avec `pages/`.* Corriger le chemin une fois de plus serait
               attendre la troisième : le relevé lit désormais l'ensemble, récursivement. Le
               dénominateur est stable — **78 gestes, 15 exercés**, inchangés par la conversion.

               ── Deux contre-essais qui ne mordaient pas, et ce qu'ils ont appris ──

               · *retirer l'enregistrement des vues `mod_<CODE>`* laissait la suite verte. Le
                 contrôle qui monte un module **clique une carte**, et passe donc par l'autre
                 famille de vues — celle des cartes. **L'accès direct n'était couvert par
                 personne.** Couvert : chaque module monté doit avoir sa vue, la liste venant du
                 serveur. Le contre-essai nomme maintenant les deux qui manquent — `PR` et
                 `DROITS`, les deux modules sans carte ;
               · *retirer le retour à la connexion sur 401* laisse la suite verte, et **ce reste
                 vrai**. La suite n'a jamais de session expirée sur le portail. C'est une lacune
                 antérieure à cette conversion, et elle est déclarée ici plutôt que comblée à la
                 hâte : l'éprouver demande d'invalider une session en cours de parcours, ce qui
                 mérite sa propre séance.

               ── Trois noms publiés que personne ne lit ──

               `moduleHostLoadRegistry`, `moduleHostRender`, `moduleHostChrome` étaient sur
               `window` sans lecteur : une `function` du premier niveau s'y pose, qu'on le veuille
               ou non. Ils y restent **parce qu'ils y étaient** — retirer un nom de la surface est
               un changement, qui se fera en le disant. Même conduite que pour `_icon`.

           5.c.5 [x] **`app-demarrage.js` — la navigation, les notifications, le démarrage**
               — fait le 8 octobre 2026. 168 lignes, et **1 389 du portail sur 4 217** ; il
               reste 2 828.

               Il **écrivait** quatre globales lexicales : c'était le plus bloqué des quatre, et
               la suite n° 5.c.3 l'a libéré. Un dernier nom manquait — `OASIS_LOGO_IMG`, une
               constante restée dans `app.js` au premier tri. *Le tri « mutable ou non » n'était
               pas le bon critère : ce qui compte est **ce qu'un fichier converti doit
               atteindre**.*

               ── Le compilateur trouve une deuxième collision, et une lacune réelle ──

               `window.showToast` porte **deux fonctions**, comme `window.api`. Celle du socle
               ne prenait que deux paramètres et appelait `oasisToast(message, type)` : **toute
               durée demandée partait en silence**. Celle d'`app.js` en prend trois et la passe.

               Mesuré appel par appel : les **douze** appels à trois arguments sont tous dans
               `public/js/`, donc sur le portail, qui emploie la version d'`app.js`. Aucun
               fichier de module n'en passe — la lacune était **latente**. Un avis de huit
               secondes demandé depuis un écran de module serait resté quatre.

               Comblée : une ligne, et `toast()` acceptait la durée depuis toujours. *Il n'y
               avait rien à ajouter là, seulement à ne plus l'oublier en route.*

               Et mon premier comptage était faux — mon motif attrapait le `1048576` d'un
               argument de message et annonçait un appel vivant dans `profil_risque`. *Un motif
               trop large transforme une lacune latente en défaut imaginaire.*

               ── Mon omission, et le contrôle qui l'a dite ──

               La conversion a **perdu l'affectation des cinq vues de base**. `naviguer` ne
               trouvait aucune vue et repliait tout sur l'accueil.

               Le contrôle a rendu : *« la vue du profil se remplit **et ne porte pas ses
               champs** »* — mille lignes de contenu, et les mauvaises. **C'est le contrôle de
               champs posé par la suite n° 0 qui l'a dit** ; « l'écran n'est pas vide » aurait
               passé. Quarante-huit heures entre poser un contrôle et lui devoir la découverte
               d'une régression qu'on vient d'écrire.

               Et les vues sont désormais **fusionnées** dans la table, non affectées :
               l'original faisait `VIEWS = {…}`, qui remplace. Cela marchait parce que l'hôte des
               modules chargeait après ; inverser les deux balises aurait effacé les vues des
               modules, sans erreur, et l'on aurait cherché du côté des modules.

               ── Trois comportements que personne n'éprouvait ──

               Les contre-essais les ont nommés, et tous trois sont couverts :

               | Ce qu'on ôtait | Ce que la suite disait | Désormais |
               |---|---|---|
               | `onLangChange` | rien | la bascule **redessine le contenu**, non seulement les menus |
               | le plein écran défait au retour | rien | sortir d'un module rouvre l'accueil et rend la barre |
               | l'écriture de la pastille | rien | la pastille porte le nombre non vu |

               Le premier mérite d'être dit : `poserLangue` retraduit les éléments marqués
               `data-i18n`, et les boutons de navigation en portent. Les deux contrôles de langue
               passaient donc **sans que la vue soit redessinée** — un portail dont les menus
               suivent la langue et dont le contenu reste en français, sans un mot.

               ── Et la pastille a demandé trois écritures ──

               1. *« elle s'affiche et porte un nombre »* : le jeu porte quatre-vingt-quatorze
                  notifications, et j'en avais déduit que le compte en verrait. **L'API en rend
                  zéro pour lui** — elles sont rangées par instance. La pastille disait vrai,
                  c'est le contrôle qui avait tort ;
               2. *« elle s'accorde au compte rendu par l'API »* : vrai, et **vide de sens** —
                  avec zéro notification, la pastille porte « 0 » qu'on l'écrive ou non ;
               3. l'état est **fabriqué** : trois notifications rendues par un `fetch`
                  substitué. Trois contre-essais, trois morsures distinctes.

               *Une mesure prise sur l'état que le jeu donne mesure le jeu, non le code.*

           5.c.6 [x] **`portail-instances.js` — et le geste le plus lourd du portail, couvert**
               — fait le 8 octobre 2026. 206 lignes. **1 595 du portail sur 4 217** ; il reste
               2 622, dans `app.js` et `app-config.js` seuls.

               ── Le blocage, à l'envers ──

               Les trois fichiers précédents étaient bloqués par ce qu'ils **lisaient**.
               Celui-ci l'était par ce qu'il **définit** : `PORTEE_LABELS`, `porteeDe` et
               `jeSuisRegional` sont des `const` — lexicales —, et ce sont `app.js` et
               `app-config.js`, restés en JavaScript, qui les lisent. Le sas les leur pose, et
               ils n'ont pas changé d'une ligne.

               Sa surface compte **douze noms**, dont quatre d'une famille qu'on ne trouve pas
               en cherchant des lecteurs : `basculerInstance`, `supprimerInstance`,
               `ouvrirInstance`, `changerInstance` sont nommés dans des attributs `onclick` que
               **ce fichier écrit lui-même**. Aucun fichier ne les lit, et les retirer casserait
               l'écran.

               ── `supprimerInstance`, couvert par une ronde complète ──

               Il retire l'instance d'un État, **sans retour**. Déclaré non couvert depuis le
               7 octobre ; le convertir était le moment de le couvrir.

               Trois contrôles, et la ronde ne laisse rien derrière elle — l'instance créée est
               celle qu'on supprime :

               | Geste | Ce qui est vérifié |
               |---|---|
               | ouvrir | la ligne paraît dans la table |
               | mettre en sommeil, réveiller | la ligne passe à `row-inactive`, puis en revient |
               | supprimer | la **confirmation est pressée**, et la ligne part |

               Quatre contre-essais, tous mordants, et le premier est le plus parlant : ôter la
               confirmation rend « `confirmation: false` » — le contrôle remarque que la fenêtre
               **n'apparaît plus**, et non seulement que la suppression a eu lieu. Un contrôle
               qui n'aurait regardé que la disparition de la ligne aurait approuvé une
               suppression sans garde-fou.

               ── Le garde-fou du typage mord pour la deuxième fois en deux jours ──

               J'avais lu `instance_vue` et `instance` sur le compte par **quatre affirmations**
               `as unknown as`. Le contrôle *« le typage du frontend n'est défait nulle part »*
               les a refusées.

               La signature d'index de `Moi` les laissait passer en `unknown` — exact, et
               inutilisable. *Un champ que l'application lit est un champ qui a un type* : six
               lignes de déclaration, et les quatre affirmations s'en vont.

               Hier, le même garde-fou avait refusé la même facilité sur l'appel d'API. **Deux
               fois en deux jours, et dans les deux cas la bonne réponse n'était pas de
               contourner mais de nommer ce qu'on lit.**

               ── Une nuance de type qui dit quelque chose du code ──

               `exactOptionalPropertyTypes` a refusé `instances: d.instances`, le serveur pouvant
               ne pas rendre la liste. L'original l'affectait telle quelle : une création
               réussie sans liste aurait mis `undefined`, et le bandeau serait retombé à sa forme
               sans choix. `?? []` donne **exactement le même effet observable** — le bandeau lit
               `(instances ?? []).length`, nul dans les deux cas — et le type cesse de prétendre
               qu'une liste est là.

               **Il ne reste que `app.js` et `app-config.js` dans `public/js/`.** Les deux
               collisions — `window.api` et `window.showToast` — s'y résoudront, et les
               cinquante-deux gestes encore découverts sont presque tous les leurs.

           5.c.7 [x] **Couvrir les écritures avant de réécrire** — fait le 8 octobre 2026.
               **20 gestes exercés sur 78**, contre 15 le matin ; 63 contrôles de parcours
               contre 57.

               C'est l'application de mon propre conseil, et il n'allait pas de soi : `app.js`
               et `app-config.js` restent à réécrire, et la tentation est de s'y mettre. Mais
               la suite n° 0 a déjà prouvé deux fois sa valeur en quarante-huit heures — la
               régression des vues le 8, l'omission des champs le 7 —, et **2 622 lignes
               réécrites sans contrôles se compareraient à peu de chose.**

               ── Un référentiel de bout en bout ──

               Le plus gros bloc de gestes non exercés : `openRefModal` huit fois,
               `closeRefModal` dix, `saveRef`, `deleteRef` quatre. Et ce sont des
               **écritures** — ces tables commandent les organigrammes, les domaines, les
               qualifications.

               `organisation_levels` choisi pour deux raisons **mesurées** : son schéma n'a que
               deux champs, et rien ne référence un niveau qu'on vient de créer. La ronde ne
               laisse rien derrière elle, comme celle des instances.

               | Contrôle | Ce qu'il éprouve |
               |---|---|
               | créer | la ligne paraît **avec sa valeur**, et la fenêtre n'est plus là |
               | modifier | la fenêtre d'édition **porte la valeur enregistrée**, et la remplace |
               | supprimer | la **confirmation est pressée**, et la ligne part |

               Le deuxième est celui qui compte : une fenêtre d'édition qui s'ouvrirait **vide**
               ferait écraser l'enregistrement par du vide, au premier enregistrement, sans
               erreur. Le contre-essai le montre — `relu: {"type":"","ordre":""}`.

               ── Et une assertion qui n'éprouve pas ce qu'elle semble dire ──

               « … et la referme » est satisfait par le **redessin**, non par la fermeture :
               ôter le `closeRefModal()` du chemin de succès ne fait pas tomber le contrôle.
               `<div id="cfgModalRoot">` fait partie du gabarit de la vue, que `renderConfig()`
               redessine ; la fenêtre part avec elle.

               L'appel explicite est donc **redondant sur ce chemin**. C'est écrit dans le
               contrôle : *il faut dire lequel des deux gestes obtient l'effet, sinon on croira
               l'autre couvert.* La ligne n'est pas retirée — elle est défensive, et
               `app-config.js` est le prochain fichier réécrit ; ôter du code mort d'un fichier
               qu'on va refaire est du remue-ménage, non du ménage.

               ── Ce qui reste à couvrir, et par quoi commencer ──

               **50 gestes**, dont **17 écritures**. Les plus lourdes d'abord, au même titre que
               `supprimerInstance` l'a été : `submitEditUser` et `saveUserModules` — qui donnent
               ou retirent l'accès d'un compte à un module —, puis `doImport`, qui écrit en
               masse.

           5.c.8 [x] **Les deux écritures les plus lourdes du portail** — fait le 9 octobre
               2026. **22 gestes exercés sur 78**, contre 20 ; 65 contrôles de parcours.

               `saveUserModules` **donne ou retire l'accès d'un compte à un module** ;
               `submitEditUser` modifie sa fiche. Ce sont les deux gestes dont une régression
               silencieuse coûterait le plus — un agent qui perd l'accès à son module, ou dont
               le nom change sans qu'il l'ait demandé.

               Les deux rondes sont **réversibles** : on bascule, on vérifie, on rétablit, on
               vérifie encore. *Une écriture qui marche dans un sens et pas dans l'autre est à
               moitié éprouvée.* Et le compte visé est `admin@anac.bj`, **non celui qui est
               connecté** : se modifier soi-même romprait la session, et tout ce qui suit.

               ── Le contre-essai qui vaut la séance ──

               La fenêtre d'édition ouverte avec un prénom **vide** : le contrôle rend
               `luDAbord: ""`, et la ligne devient `ADMIN — admin@anac.bj`. C'est le défaut
               complet, et il est silencieux de bout en bout — la fenêtre s'ouvre, on y change
               le téléphone, on enregistre, et le prénom est effacé. Aucune erreur, aucune
               trace.

               Deux autres mordent : les cases cochées non envoyées (`apres: "0/11"` — **tous
               les accès retirés**), et le prénom absent du corps de la requête.

               ── Et ma propre ronde n'en était pas une ──

               La bascule prenait « le premier module décoché » **à chaque appel**. Le second en
               trouvait donc un autre : RAMP accordé, puis CARE accordé, et la pastille passait
               de 2/11 à 3/11 à **4/11**. Le contrôle a rendu « rendu: 4/11 » là où il attendait
               2/11 : *il a dénoncé la ronde, non le code.*

               Le module visé est désormais nommé au premier passage et redonné au second.

               ── Ce qui reste ──

               **48 gestes**, dont **15 écritures**. La suivante par ordre de poids est
               `doImport`, qui écrit en masse depuis un classeur — elle demande un fichier
               d'essai, et c'est le premier geste de la liste qui ne se couvre pas en une
               ronde.


           5.c.9 [x] **L'import d'un classeur, la seule écriture en masse** — fait le
               9 octobre 2026. **24 gestes exercés sur 78**, contre 22 ; 69 contrôles de
               parcours, 955 pour la campagne.

               `doImport` lit un fichier Excel et écrit **autant de lignes qu'il en
               contient**. Les autres écritures du portail touchent une ligne, décidée par
               l'agent ; celle-ci en touche un nombre décidé par le fichier. C'était le
               premier geste de la liste qui ne se couvre pas en une ronde — il lui faut un
               classeur.

               ── Le classeur n'est pas fabriqué, il est pris à la fenêtre ──

               Le test aurait pu écrire un `.xlsx` de toutes pièces. Il porterait alors les
               en-têtes **que je crois justes**. Le classeur du contrôle est donc demandé au
               lien « Télécharger le modèle » de la fenêtre elle-même, rempli d'une ligne
               **dans l'ordre des en-têtes servis**, et renvoyé par le champ de fichier.

               Un contrôle à part compare ces en-têtes à `['code','nom','description','statut']`.
               Contre-essayé en ôtant `description` de `IMPORT_COLS` : **lui seul tombe**, et
               les trois autres restent verts — la dérive est nommée une fois, au lieu de faire
               échouer l'import sans raison lisible.

               ── Pourquoi `domaines`, et non les trois autres collections ──

               L'écran offre l'import sur quatre collections. `domaines` est la seule qui porte
               un **code**, donc la seule où la mise à jour sur le code — la propriété qui
               distingue ce geste de toutes les autres écritures — soit éprouvable. Sur
               prestataires, exigences ou personnel, importer deux fois le même fichier
               n'aurait rien à prouver.

               ── J'avais écrit le contrôle contre le mauvais défaut ──

               Je l'avais écrit contre la **duplication** : « un import qui créerait une
               seconde ligne à chaque passage ». Le contre-essai dit autre chose. Désactiver
               la mise à jour sur le code ne crée aucun doublon — le référentiel refuse un code
               déjà pris — mais rend **« 0 ajout(s), 0 mise(s) à jour — 1 ligne(s) ignorée(s) »** :
               l'import ne fait rien, et le dit à moitié.

               Le vrai danger était l'autre, et c'est le contre-essai qui vaut la séance : en
               ôtant l'écriture du chemin de mise à jour, le compte rendu annonce **« 0 ajout(s),
               1 mise(s) à jour »** et la ligne garde son ancien nom. *Le bandeau ment, et rien
               ne le dit.* C'est pour celui-là que le **nom relu** est asserté, et non seulement
               le message.

               ── Et l'écran, qui peut rester muet quand la base a reçu ──

               Troisième contre-essai : ôter la relecture et le redessin du chemin de succès.
               Les données entrent bien en base, le bandeau annonce « 1 ajout » — et **l'écran
               ne montre rien**. C'est le défaut qui fait importer deux fois. Le contrôle
               regarde donc l'accordéon, et pas seulement l'API.

               ── Cinq contre-essais, cinq rouges ──

               Les quatre contrôles étaient verts **du premier coup** : c'est exactement le cas
               où il faut réintroduire le défaut. Mise à jour désactivée ; mise à jour annoncée
               et non appliquée ; colonne retirée du modèle ; redessin ôté ; suppression non
               envoyée. Chacun mord là où il doit, et le quatrième a dénoncé au passage que la
               défaite de la ronde **dépend de l'affichage** — elle cherche la ligne à l'écran.

               La ronde se défait par l'écran, confirmation pressée, et le référentiel est
               recompté avant et après.

               ── Ce qui reste ──

               **46 gestes**, dont **14 écritures**. Les suivantes se tiennent par trois :
               `saveAAC`, `saveSecurite`, `saveSysteme` — la configuration de l'instance, qui
               se couvre en une ronde chacune. Puis les quatre gestes d'intérim de
               l'organigramme, les photos et logos (`uploadAacLogo`, `uploadProfilePhoto` —
               ils demandent un fichier, comme l'import), et `submitProfilePassword`, qui
               demande un compte dédié puisqu'il change le mot de passe de qui le presse.


           5.c.10 [x] **Les trois écritures de la configuration de l'instance** — fait le
               9 octobre 2026. **28 gestes exercés sur 78**, contre 24 ; 76 contrôles de
               parcours, 962 pour la campagne.

               *Les dénominateurs « sur 78 » de cette entrée et des précédentes sont faux :
               l'outil n'en voyait que 78 sur **84**, faute de connaître six types
               d'événement. Corrigé en 5.c.11, qui le mesure et dit comment. Les chiffres
               sont laissés tels qu'ils ont été relevés — un registre qu'on réécrit ne dit
               plus quand on a su.*

               `saveAAC`, `saveSecurite`, `saveSysteme`, et `openAacEdit` qui ouvre la
               première. Elles se couvrent ensemble parce que le danger qu'elles portent est
               **le même**, et qu'il n'est pas celui qu'on croit.

               Chacune envoie **tout son bloc** à chaque enregistrement : les sept paramètres
               de sécurité que l'écran montre, les huit champs de l'identité, les deux de la
               réplication. L'assertion qui compte n'est donc pas ce qui change, mais **ce qui
               ne doit pas changer** — et les champs visés sont choisis pour ne rien pouvoir
               rompre, puisque `mfaEnabled`, `forceChangeOnFirstLogin`, `sessionTimeoutMinutes`
               et `defaultLang` décident de la session même qui exécute les contrôles.

               ── Le contre-essai qui vaut la séance : la fenêtre ouverte vide ──

               `openAacEdit` privé de `cfg.aac` rend ses huit champs à `""`, et
               l'enregistrement **efface l'identité entière de l'Administration** :

               ```
               rendu : {"nom":"","sigle":"","etat":"","bigramme":"",
                        "pays":"Bénin","ville":"Cotonou","emailAdmin":""}
               ```

               `pays` et `ville` survivent — le premier parce que l'écran ne l'envoie jamais, le
               second parce que c'est le champ que la ronde avait remis. Tout le reste est parti,
               sans erreur et sans trace. C'est le défaut de `submitEditUser` à l'échelle de
               l'instance.

               ── Et ce que ce contrôle n'attrape pas, dit à voix haute ──

               J'ai contre-essayé la sécurité en **supprimant** `mfaEnabled` du corps de la
               requête. **Le contrôle reste vert.** Le serveur n'applique qu'un booléen qu'il
               reçoit (`typeof === 'boolean'`), si bien qu'une case que la fenêtre n'aurait pas
               su relire ne peut pas éteindre un drapeau par omission. *Le défaut du champ
               effacé n'a pas d'équivalent sur ce bloc, et c'est le serveur qui l'empêche, non
               l'écran.*

               Ce qu'il attrape est la valeur **inversée** : `!checked` rend `mfaEnabled: true`,
               le contrôle mord, et celui de la remise en place dénonce en plus que la ronde ne
               se défait pas. Au passage, la séance a **survécu** à cette MFA allumée — elle
               n'est vérifiée qu'à la connexion, et la session était déjà ouverte.

               ── Mon libellé disait six là où le contrôle en vérifie douze ──

               Le bloc `security` porte **treize** champs ; l'écran en montre sept. Les six
               qu'il n'offre pas — les quatre exigences de composition du mot de passe, le
               plafond d'écritures par minute, la profondeur de l'historique — ne doivent pas
               davantage être dérangés. Le contre-essai les a fait apparaître dans le
               diagnostic, et le libellé a été corrigé.

               ── Un diagnostic de 1,4 Mo ──

               Le premier contre-essai de l'identité a craché **1,4 Mo** : le logo de l'AAC est
               une image en base 64 de 374 498 caractères, et je rapportais le bloc entier. Il
               est désormais **comparé** comme le reste et **jamais rapporté** —
               `[image de 374 498 caractères]`. *Un contrôle dont l'échec est illisible n'aide
               personne.*

               ── Une asymétrie nommée, et pourquoi je ne la corrige pas ──

               Le serveur n'écrit l'adresse centrale que si elle est **non vide**
               (`if (replication.centralUrl)`). Vider le champ et enregistrer rend donc
               « Configuration enregistrée. » — et garde l'ancienne adresse. L'opérateur ne peut
               pas effacer la cible par l'écran, et rien ne le lui dit.

               Un contrôle **fixe** ce comportement plutôt que de le bénir : contre-essayé en
               corrigeant le serveur (`!== undefined`), il mord — c'est le propre d'un contrôle
               qui pose un comportement, sa correction devient un choix délibéré.

               Et je ne le corrige pas ici. Ce que signifie « effacer l'adresse du central »
               appartient à la spécification de la réplication, qui n'existe pas
               ([ADR-001](ADR-001-magasin-de-donnees.md) n° 1) : décider qu'un champ vide
               désactive la cible, ou qu'il est refusé, est une décision de cette
               spécification, non la mienne.

               ── Ce qui reste ──

               **42 gestes**, dont **11 écritures**. Les quatre gestes d'intérim de
               l'organigramme (`orgStartInterim`, `orgEndInterim`, `orgConfirmInterim`,
               `orgUnassign`) vont par paires et sont donc réversibles par construction. Puis
               les dépôts de fichiers — `uploadAacLogo`, `uploadProfilePhoto` et leurs retraits
               —, dont le chemin est désormais connu par l'import. Et `submitProfilePassword`,
               qui demande toujours un compte dédié.


           5.c.11 [x] **L'organigramme — et mon relevé ne voyait pas quatre gestes** —
               fait le 9 octobre 2026. **39 gestes exercés sur 84**, contre 29 sur 84 ;
               82 contrôles de parcours, 968 pour la campagne.

               ── D'abord : le dénominateur était faux, et dans le sens flatteur ──

               En allant couvrir l'organigramme, ses quatre gestes de glisser-déposer
               — `orgDragStart`, `orgAllowDrop`, `orgDragLeave`, `orgDrop` — n'étaient **ni
               dans le relevé, ni dans la liste des dispenses**. Ils n'étaient pas déclarés
               non couverts : *ils n'existaient pas pour l'outil.* L'extracteur et le mouchard
               ne connaissaient que `click`, `change`, `submit` et `input`.

               **Un geste qu'un outil ne sait pas voir ne manque jamais à l'appel.** Et
               l'erreur allait dans le sens qui flatte : 78 au dénominateur là où il y en a
               **84**, donc 36 % annoncés pour 35 % réels.

               La liste est élargie à `blur`, `mousedown`, `dragstart`, `dragover`,
               `dragleave`, `drop`. Deux conséquences immédiates :

               · `portailFermerRechercheSiVide` — quitter le champ de recherche le referme —
                 était **déjà exercé** depuis trois jours, sans que rien ne le dise ;
               · `event.preventDefault` du bouton de vidage apparaît, et il est **déclaré**
                 comme précaution plutôt que filtré. Un filtre silencieux cacherait un jour un
                 vrai geste.

               `load` n'y entre pas, et c'est dit : les trois `reader.onload` du portail sont
               des retours de lecture de fichier, non des gestes d'un agent.

               ── Et le commentaire du mouchard annonçait depuis trois jours ce que le code ne faisait pas ──

               « un écouteur en **capture** sur le document » — sans le drapeau de capture.
               Sans effet sur les quatre événements d'alors, qui tous remontent. Mais `blur`
               **ne remonte pas** : c'est pourquoi il était invisible. *Un commentaire juste
               sur un code qui ne l'est pas est la pire des deux erreurs : il dispense de
               regarder.*

               ── Le rattachement : la seule ronde parfaite du portail ──

               Déposer un nom sur une entité crée un rattachement ; la croix de la pastille le
               retire. C'est le seul geste d'écriture du portail dont **l'inverse est offert
               par l'écran au même endroit** — la ronde ne laisse rien, pas même une trace de
               registre.

               Le glisser-déposer ne se presse pas : on dispatche de vrais `DragEvent` portant
               **le même** `DataTransfer`, comme le fait un navigateur. Contre-essayé en ôtant
               le `setData` de `orgDragStart` : le contrôle rend `porte: ""` et toute la chaîne
               tombe. Deux objets distincts auraient mesuré mon montage, non le code.

               Et le survol se mesure **dans les deux sens** — il s'allume au `dragover`, il
               s'éteint au `dragleave`. Première écriture : unilatérale, donc satisfaite par un
               retour visuel qui ne s'éteint jamais et laisse toutes les entités marquées après
               un glisser abandonné. Contre-essayé, et corrigé avant d'être commis.

               ── L'intérim : ce qu'une ronde ne peut pas défaire, et pourquoi ──

               Signaler un intérim **redirige les demandes de validation** vers l'intérimaire.
               C'est l'écriture de cet écran qui porte un effet d'autorité.

               La ronde lève l'intérim mais ne se défait pas entièrement, et c'est **voulu par
               l'application** : le registre garde une entrée fermée — un registre qui s'efface
               ne sert à rien —, et la notification d'activation n'est pas retirée. Les deux
               traces sont donc attendues, et le contrôle les **mesure** plutôt que de les
               subir : l'entrée doit être fermée, et une seule.

               ── Les deux contre-essais qui valent la séance ──

               `orgEndInterim` privé de la fermeture de l'entrée : l'écran dit que le titulaire
               est revenu — `plusDActif: true`, `signalerOffert: true` — et le registre dit que
               l'intérim court toujours (`end: null`). **L'écran et le registre divergent, en
               silence.**

               `orgConfirmInterim` privé de son inscription : `alEcran: true`,
               `retourOffert: true`, `interim_actif: true` — tout est en place, et **rien au
               registre**. Un intérim qui redirige des validations sans laisser de trace est
               exactement ce qu'un auditeur viendrait chercher.

               Sept contre-essais, sept rouges : transfert vide, survol non allumé, survol non
               éteint, dépôt non envoyé, retrait non envoyé, registre non inscrit, entrée non
               fermée. Plus la bascule des deux présentations rendue inopérante.

               ── Ce qui reste ──

               **37 gestes non exercés**, dont **9 écritures** : les exigences et règlements
               (`openExigDrawer`, `saveExigDrawer`, `openReglementForm`, `saveReglement`), le
               profil (`saveProfileInfos`, `saveProfileExtra`), les dépôts de fichiers
               (`uploadAacLogo`, `uploadProfilePhoto` et leurs retraits), la création d'un
               compte (`createUser`, `verifyBtn`), et `submitProfilePassword` qui demande
               toujours un compte dédié. Plus huit **indécidables** — des écouteurs dont la
               cible n'est pas nommable statiquement.


           5.c.12 [x] **Les exigences réglementaires — et l'écriture la plus lourde du
               portail** — fait le 9 octobre 2026. **45 gestes exercés sur 84**, contre 39 ;
               88 contrôles de parcours, 974 pour la campagne.

               Une exigence est l'objet **réglementaire** du dispositif : c'est elle que la
               surveillance vient vérifier. Sa référence et son libellé fondent un écart, et un
               écart fonde une mesure d'application. Une exigence rattachée au mauvais
               règlement, ou dont le libellé s'est perdu, fait une surveillance mal fondée — et
               cela ne se voit pas à l'écran.

               ── `saveReglement`, et pourquoi l'ordre de la ronde n'est pas indifférent ──

               Renommer un règlement réécrit **toutes** les exigences du groupe, une requête par
               exigence, dans une boucle **sans retour en arrière**. Un renommage qui s'arrête au
               milieu **scinde le règlement en deux groupes**, et chaque moitié a l'air normale.

               Le jeu d'essai n'a qu'**une** exigence par règlement. La ronde en **crée donc une
               d'abord**, pour que le renommage porte sur deux : *une boucle qui s'arrête au
               premier tour est juste quand il n'y en a qu'un.* Le contrôle refuse en outre de
               passer si le groupe n'en compte pas au moins deux — la non-vacuité est dite par
               le contrôle, non laissée à qui le relit.

               Contre-essayé avec un `break` après le premier tour :

               ```
               annonce : "Appliqué à 2 exigence(s) de ce règlement."
               après   : ["RAB-OPS (Exploitation)",
                          "ESSAI-PARCOURS (Règlement renommé)",   ← la nouvelle
                          "RAB-145 (Maintenance)"]                ← l'ancienne, restée
               ```

               **Le formulaire annonce 2 et en fait 1.** Le règlement est scindé, et rien ne le dit.

               ── Le couplage que ni l'écran ni le serveur ne montrent ──

               En édition, `saveExigDrawer` n'envoie **que** la référence, le libellé et le
               statut : ni le règlement, ni la date d'adoption. L'exigence les garde uniquement
               parce que le serveur **fusionne** le correctif (`{ ...existant, ...correctif }`).
               Rien, d'aucun des deux côtés, ne dit que l'un dépend de l'autre — et la réécriture
               en React peut le défaire sans s'en apercevoir.

               Contre-essayé en passant `updateItem` du remplacement à la fusion
               (`{ ...champs, id }`) : le contrôle mord, et deux autres rondes avec lui — elles
               reposaient sur la même propriété sans le dire.

               ── L'exigence orpheline ──

               Contre-essai du préréglage : le « + » du bandeau passe le règlement en paramètre,
               le panneau l'affiche **en lecture seule**, et l'enregistrement le renvoie. Privé
               de ce renvoi, le panneau montre bien « RAB-145 (Maintenance) · 02/11/2022 »,
               l'enregistrement rend `reglement: ""`, et l'exigence **disparaît de la table** du
               groupe où l'agent vient de la créer. Elle n'est pas perdue : elle est dans « Sans
               règlement », ce qui est pire — on ne la cherchera pas là.

               ── Et mon propre contrôle a échoué d'abord, pour une raison d'écran ──

               La première écriture de la ronde ne retrouvait plus le groupe après renommage :
               **renommer un règlement replie son groupe**, l'état d'ouverture (`EXIG_OPEN`)
               étant indexé par le nom, qui vient de changer.

               C'est un désagrément d'écran, non un défaut de donnée. Il est désormais
               **constaté par le contrôle** (`renommeReplie`) plutôt que subi : le jour où le
               groupe restera ouvert, le contrôle le dira, au lieu de laisser la surprise à la
               ronde suivante.

               Six contre-essais, six rouges : boucle arrêtée, fusion remplacée par un
               remplacement, panneau ouvert vide, règlement non transmis, annulation qui ne
               referme pas, bandeau qui ne déplie pas.

               ── Ce qui reste ──

               **31 gestes non exercés**, dont **7 écritures** : le profil
               (`saveProfileInfos`, `saveProfileExtra`), les quatre dépôts et retraits de
               fichiers, la création d'un compte (`verifyBtn` puis `createUser`, non réversible
               par l'écran), et `submitProfilePassword` qui demande un compte dédié. Plus huit
               **indécidables** — des écouteurs dont la cible n'est pas nommable statiquement,
               et c'est une limite de l'outil, nommée.


           5.c.13 [x] **Le profil et les quatre dépôts de fichiers — rendre l'original, et
               non « un » logo** — fait le 9 octobre 2026. **50 gestes exercés sur 84**,
               contre 45, soit **60 %** ; 94 contrôles de parcours, 980 pour la campagne.

               Cinq gestes, dont quatre qui passent par un fichier. Le chemin est celui de
               l'import (5.c.9) : un fichier sur le disque, posé dans le champ par le
               navigateur. Ce qui change, c'est qu'il faut **rendre l'original**.

               ── La photo : une ronde parfaite, parce que le compte n'en a pas ──

               Le bouton de retrait **n'existe pas** tant qu'il n'y a pas de photo. Le contrôle
               le vérifie donc dans les deux sens — c'est ce qui distingue « le dépôt a marché »
               de « l'écran s'est mis à jour ».

               ── Le logo : 374 498 caractères à rendre octet pour octet ──

               L'instance **a** un logo. Le remplacer puis en remettre « un » ne serait pas une
               remise en place. La ronde décode donc l'original en un fichier et le
               **redépose par le même champ**, puis compare les deux chaînes **strictement**.
               C'est la seule façon de rendre un fichier par l'écran qui l'a reçu.

               Contre-essai de cette moitié, et il vaut la séance : la limite de taille du
               dépôt abaissée à 1 000 octets. Le PNG d'essai de 1×1 passe ; **l'original est
               refusé** ; le logo reste vide.

               ```
               original : 374 498    rendu : 0    identique : false
               ```

               *Une remise en place silencieusement refusée est pire qu'une ronde qu'on n'a pas
               faite* — on croit avoir rendu ce qu'on a pris.

               ── Le nom du compte connecté ──

               `saveProfileInfos` envoie nom, prénom, téléphone et fonction **à chaque fois**, et
               il s'agit du compte **connecté** — celui dont le nom s'affiche en haut de chaque
               écran. Contre-essayé en envoyant le nom vide : la fenêtre portait bien
               `ADMINISTRATEUR`, et `fullName` passe de « ADMINISTRATEUR Super » à « Super ».

               ── Deux fautes de ma main, dont une qui faisait accuser le code ──

               `allerSousVue` cliquait un élément de la barre latérale de la configuration **sans
               ouvrir cet écran d'abord**. Appelée depuis la vue du profil, elle ne cliquait rien
               et rendait sans erreur ; le contrôle suivant disait alors « le logo ne s'est pas
               remplacé » sur un écran qui ne portait pas de logo. *Un déplacement qui échoue en
               silence fait accuser le code de ce que la navigation n'a pas fait.*

               Et le compte d'amorçage n'a **aucune clé** `fonction` ni `telephone` : le premier
               enregistrement les matérialise à la chaîne vide, si bien que la ronde ne peut pas
               rendre l'enregistrement à l'identique au sens strict. Ce n'est pas un défaut — un
               écran envoie ses quatre champs, un serveur écrit ce qu'il reçoit. Mais c'est une
               asymétrie, et **une asymétrie qu'on normalise sans la nommer redevient une
               surprise** : elle est donc écrite à l'endroit de la normalisation.

               Cinq contre-essais, cinq rouges : nom envoyé vide, photo non transmise, retrait du
               logo non envoyé, limite de taille abaissée, et le nom vide dénoncé jusque dans la
               remise en place.

               ── Et une mesure qui change une dispense ──

               `saveProfileExtra` n'est **pas** couvrable depuis ce compte, et je ne le savais pas
               avant de le mesurer : les deux blocs qu'il enregistre sont **désactivés** pour un
               SUPERADMIN — le bouton n'est pas rendu. Vérifié ensuite, **hors connexion et par
               comparaison de hachage**, qu'aucun des neuf comptes du jeu d'essai autre que le
               super-administrateur ne porte le mot de passe du harnais.

               Sa dispense change donc de raison : non plus « écrit sur son propre profil », mais
               « demande un compte dont le rôle ouvre ce bloc ». Il rejoint la **chaîne du compte
               dédié**, qui est la suite : créer un compte par l'écran (`verifyBtn`,
               `createUser`), s'y connecter — le changement de mot de passe étant imposé au
               premier accès, cela couvre `pwdSubmit` —, puis `saveProfileExtra` et
               `submitProfilePassword`. **Quatre dispenses levées par un seul enchaînement.**

               ── Ce qui reste ──

               **26 gestes non exercés**, dont **4 écritures**, toutes dans la chaîne ci-dessus.
               Plus huit **indécidables**, limite nommée de l'outil.


           5.c.14 [x] **La création et l'effacement d'un compte — et la chaîne que j'avais
               annoncée n'existe pas** — fait le 9 octobre 2026. **59 gestes exercés sur 84**,
               contre 50, soit **70 %** ; 100 contrôles de parcours, 986 pour la campagne.

               ── D'abord : le plan annoncé à la fin de 5.c.13 ne tient pas ──

               J'avais écrit que créer un compte par l'écran permettrait de s'y connecter, et
               donc de lever d'un coup les trois dispenses qui demandent « un compte dédié » :
               `pwdSubmit`, `saveProfileExtra`, `submitProfilePassword`.

               **C'est impossible, et c'est voulu.** Le mot de passe temporaire est tiré au
               hasard et part par courriel ; ce courriel est marqué `secret: true` dans
               `src/email.js`, et **son corps n'est pas conservé** — le registre garde
               « (corps retiré : ce message portait un secret) ». Aucune route ne rend jamais un
               mot de passe : les deux seules générations du serveur passent directement à
               `email.accountCreated` et `email.passwordReset`.

               Les trois dispenses restent donc, **avec cette raison-là**, qui est meilleure que
               celle qu'elles portaient : ce n'est pas « on n'a pas encore fait le compte », c'est
               « l'application refuse de rendre ce mot de passe, et elle a raison ».

               ── Ce qui est couvrable, et qui l'est ──

               Neuf gestes : `newUserBtn`, `nuRole`, `closeModal`, `cancelModal`, `createUser`,
               `efValider`, `euEmail` (saisie), `closeUserModal`, `verifyBtn`.

               Les **deux chemins d'abandon** sont éprouvés la fenêtre remplie : une annulation
               qui enregistrerait ce qu'on vient de taper est le genre de défaut qu'on ne
               découvre qu'après avoir créé un compte par mégarde. Le **rôle** commande les
               champs offerts dans les deux sens — il paraît sur un rôle prestataire et
               **repart** sur un autre.

               ── Le contre-essai de sécurité ──

               L'effacement d'un compte exige de l'opérateur **son propre mot de passe**. Le
               contrôle l'éprouve d'abord avec un **mauvais** : le refus doit se voir dans la
               fenêtre, et le compte rester. Contre-essayé en ôtant la confirmation du serveur :

               ```
               message : null     fenêtre : fermée     comptes restants : 6
               ```

               Le mauvais mot de passe **a effacé le compte**, sans un mot. *La corbeille
               redevient un clic.*

               ── Et `euEmail` ne fait pas ce que je croyais ──

               J'avais écrit ce contrôle en croyant que ce geste vérifiait la **forme** de
               l'adresse. Il fait autre chose, et de plus important : l'adresse **est**
               l'identifiant de connexion, et la changer révèle un champ qui exige le mot de
               passe du super-administrateur. Éprouvé dans les deux sens — le champ paraît quand
               l'adresse diffère, et repart quand on remet l'originale. Sans la seconde moitié,
               un champ qui ne se cacherait jamais demanderait un mot de passe pour une
               modification qui n'en a pas besoin.

               ── Un refus provoqué par un contrôle, et une exception qui reste fine ──

               Le 403 de l'effacement refusé est journalisé par le navigateur, et le relevé de
               console le prenait pour un incident. Une exception de plus dans `ATTENDU` aurait
               rendu la suite **aveugle à tous les 403** — y compris celui d'une écriture sans
               en-tête d'origine, qui est précisément ce que ce relevé doit attraper.
               L'exception est donc liée à **l'étape** qui provoque le refus.

               Contre-essayé en cassant l'en-tête de l'enveloppe du socle : un 403 à l'étape
               « instances du dispositif » est bien dénoncé. L'exception ne rend pas aveugle.

               ── Un contre-essai qui m'a appris que de l'autre code était mort ──

               Mon premier essai pour produire ce 403 fut d'ôter `X-OASIS-Request` de l'`api()`
               d'`app.js`. **Rien n'a bougé** : l'enveloppe du socle (`oasis-requete`) pose cet
               en-tête sur *tout* appel vers l'application. La ligne d'`api()` est donc
               **redondante** — ce que `modules-hote.ts` disait déjà, et que le contre-essai a
               confirmé par l'autre bout. Elle partira avec la réécriture.

               ── Et une méfiance infondée, dite comme telle ──

               En cassant la chaîne d'audit du socle, j'ai vu rester vert un contrôle qui parle
               d'intégrité : « l'écran des droits montre l'intégrité de la chaîne d'audit ». J'ai
               cru à un vert creux.

               **Il n'en était pas un.** Les deux contrôles regardent **deux journaux
               différents** : celui des DROITS vérifie `module_audit.verifyChain(code)` — le
               journal du module —, le nouveau vérifie `audit.verifyChain` — celui du socle.
               Prouvé en cassant l'autre : le contrôle des DROITS mord, et le nouveau reste vert.
               Chacun attrape sa chaîne, aucun n'attrape celle de l'autre, et c'est ce qu'on veut.

               *Un vert qu'on soupçonne se vérifie avant d'être accusé — sinon on « corrige » ce
               qui marchait.*

               Et une faute de motif de ma main : le genre du bandeau est « succes », sans double
               « s » — c'est le mot français. Mon premier contrôle cherchait « success » et
               rendait rouge un journal intègre.

               Sept contre-essais : en-tête d'`api()` (muet, et instructif), en-tête de
               l'enveloppe, confirmation d'effacement ôtée, « Annuler » inerte, champ du rôle
               toujours visible, chaîne du socle rompue, chaîne du module rompue.

               ── Ce qui reste ──

               **17 gestes non exercés**, dont **2 écritures**, et toutes deux sont dans le
               blocage de sécurité ci-dessus. Le reste est de l'affichage : cinq bascules
               (`toggleAcc`, `togglePers`, `toggleCfgSidebar`, `toggleUserSidebar`,
               `toggleInspectorFields`), le panneau des notifications, le départ de session, les
               trois gestes du régime MFA — couverts côté serveur par la suite « mfa » —, et
               quatre que la forme relève sans qu'ils soient des gestes. Plus huit
               **indécidables**.


           5.c.15 [x] **Les six bascules, le départ de session — et le plafond atteint** —
               fait le 9 octobre 2026. **66 gestes exercés sur 84**, contre 59 ; 107 contrôles
               de parcours, 993 pour la campagne.

               **Le plafond atteignable du portail est 66, et il est atteint.** Il ne reste
               aucun geste qui soit à la fois couvrable et non couvert. C'est la fin de la
               suite n° 5.c.

               ── Les six bascules, mesurées trois fois chacune ──

               `toggleCfgSidebar`, `toggleUserSidebar`, `toggleAcc`, `togglePers`,
               `toggleInspectorFields`, et la cloche des notifications. Aucune n'écrit. Ce qui
               les rend néanmoins dignes d'un contrôle est la leçon de deux séances : **une
               bascule qui s'allume sans s'éteindre passe un contrôle unilatéral** — le survol
               du glisser-déposer et la présentation de l'organigramme l'ont montré tous les
               deux, et dans les deux cas la moitié manquante était celle qui défait.

               Chacune est donc mesurée **trois fois** : état de départ, état après le premier
               geste, état après le second. Un contrôle qui ne lirait que le deuxième ne
               distinguerait pas « la bascule agit » de « elle était déjà là ».

               Contre-essayées **toutes les six en une passe**, rendues à sens unique. Six
               rouges, chacun exactement sur son contrôle : `depart: false, apres: true,
               rendu: true` — la bascule ne revient jamais.

               ── Le départ de session, et pourquoi il est le dernier ──

               `logoutBtn` ferme la session : pressé ailleurs, il ferait échouer tout ce qui
               suit. C'est la raison que portait sa dispense depuis trois jours — « à couvrir en
               dernier geste de la suite ». Il l'est.

               Le contrôle mesure deux choses, et la seconde est celle qui compte : la fenêtre
               **entière** part vers la page de connexion, **et** la session est réellement
               close. Contre-essayé en ôtant l'appel à `/api/logout` et en gardant la
               redirection :

               ```
               url : /login.html    formulaire : présent    /api/me : 200
               ```

               L'écran paraît déconnecté, **la session est restée ouverte**. Un cookie valide
               derrière une page d'apparence close — c'est le défaut qu'un contrôle d'apparence
               aurait béni.

               Cela ferme aussi l'une des trois lacunes nommées au relevé du 7 octobre : « la
               redirection vers la connexion dans toute la fenêtre ».

               ── Une précaution d'outillage : pas d'`eval` dans la page ──

               La bascule générique lisait l'état par une expression passée en chaîne, évaluée
               par `new Function`. La page porte une politique de contenu **sans
               `unsafe-eval`** — que cette suite éprouve elle-même —, et le contrôle aurait
               échoué pour une raison étrangère à ce qu'il mesure. Le mode de lecture est donc
               un **mot** (`classe:collapsed`, `affiche`, `bloc`), non une expression.

               ── Le plafond, nommé pour qu'on ne poursuive pas un 100 % qui n'existe pas ──

               Sur 84 gestes nommés, **18 ne sont pas couverts**, et chacun pour une raison qui
               n'est pas un reste de travail :

               | Combien | Lesquels | Pourquoi |
               |---|---|---|
               | **8** | des écouteurs dont la cible est une variable locale | **indécidables** : le relevé ne peut pas les nommer statiquement. Limite de l'outil, nommée |
               | **4** | `${pdf}`, `event.preventDefault`, `event.stopPropagation`, `onchange="orgTypeChanged()"` | relevés par la forme, ce ne sont pas des gestes |
               | **3** | `mfaForm`, `mfaCancel`, `mfaResend` | régime MFA, désactivé dans la configuration d'essai — couverts côté serveur par la suite « mfa » (11 contrôles) |
               | **3** | `pwdSubmit`, `saveProfileExtra`, `submitProfilePassword` | **propriété de sécurité** : le mot de passe temporaire n'est jamais conservé (5.c.14). Un essai ne peut pas se connecter à un compte qu'il vient de créer |

               Le bloc « à couvrir mais pas encore » de `gestes-non-couverts.json` est désormais
               **vide**, et son étiquette est gardée pour que le prochain geste couvrable y
               retombe plutôt que de se glisser ailleurs.

               ── Le bilan de la suite 5.c ──

               | | Au relevé du 6 octobre | Aujourd'hui |
               |---|---|---|
               | Gestes nommés | 40 *(un fichier sur neuf)* | **84** |
               | Exercés | 0 | **66** |
               | Contrôles de parcours | 8 | **107** |
               | Contrôles de la campagne | 915 | **993** |

               Le dénominateur a été refait **trois fois**, chaque fois contre moi : quarante
               gestes d'un fichier sur neuf, puis 78 faute de six types d'événement, puis 84.
               *Un relevé qui n'a jamais démenti celui qui le tient ne mesure rien.*

               La réécriture d'`app.js` et `app-config.js` peut commencer : elle se mesurera
               contre **vingt rondes d'écriture** et 107 contrôles d'écran, et non contre
               « trois vues se remplissent et ne débordent pas ».

           5.c.0.a [x] *Le relevé du 6 octobre, conservé pour mémoire* — fait le 6 octobre
               2026, et c'est la leçon de la suite n° 0 appliquée au deuxième écran.

               **Mesuré d'abord.** Le portail déclare **cinq vues** : trois étaient
               ouvertes, `profile` jamais. Sa configuration porte **onze sous-vues** :
               une seule était atteinte, celle qui s'affiche par défaut. Et **aucun** de
               ses quarante gestes n'était exercé — *chiffre faux, voir la reprise du 7 octobre :
               il y en a 121*. 4 217 lignes couvertes par « trois
               vues se remplissent et ne débordent pas ».

               **Huit contrôles posés**, dont les onze sous-vues parcourues une à une,
               la vue du profil et ses champs, et la bascule de langue — l'attribut
               `lang` du document autant que les libellés des menus.

               **Et mon propre contrôle était vide de sens à sa première écriture.** Il
               attendait « plus de trente caractères et aucune attente en cours » : une
               condition déjà vraie du contenu **précédent**. Les onze sous-vues ont
               donc été mesurées à **1 490 caractères — la même, onze fois**. Deux
               erreurs s'y ajoutaient : un repli sur `mainView`, qui porte la vue
               entière et ne peut pas voir une sous-vue vide, et un conteneur nommé
               `#cfgContent` qui n'existe pas.
 
               Corrigé en attendant que le contenu **change**, et le contrôle refuse
               désormais de passer si les onze se ressemblent : « 1 empreinte distincte
               pour 11 sous-vues » est l'échec que la sonde immobile aurait dû
               produire. La non-vacuité est dite par le contrôle lui-même, non laissée
               à qui le relit.

               Contre-essayé dans les deux sens : une sous-vue rendue muette, et
               `cfgNavigate` qui ne change plus de sous-vue. Les deux mordent.
       **5.d — La réécriture d'`app-config.js` et d'`app.js`.** 5.c a payé le préalable :
       66 gestes exercés sur 84, 107 contrôles d'écran. La réécriture se mesure désormais
       contre du réel.

           5.d.0 [x] **La couche des schémas, extraite et typée** — fait le 9 octobre 2026.
               `app-config.js` passe de **1 443 à 1 272 lignes** ; 993 contrôles, code de
               sortie 0.

               ── Pourquoi cette pièce d'abord ──

               Mesuré, non choisi : c'est la **couche que toutes les autres lisent**.
               `refTable`, `openRefModal`, `fieldValue` et les onze sous-vues en dépendent ;
               aucune ne peut être réécrite avant elle. Elle est aussi la seule qui soit
               **pure** — ni DOM, ni appel d'API, ni état propre —, donc la seule qu'on puisse
               extraire sans rien déplacer d'autre.

               171 lignes partent dans `frontend/portail/schemas.ts` (308 avec son typage et
               ses commentaires) ; un sas de 63 lignes pose les onze noms sur `window` avant
               le chargement d'`app.js`.

               ── La preuve, écrite avant l'édition ──

               Une extraction de libellés et de clés est **exactement** l'opération dont on
               croit n'avoir pas besoin de preuve, et ce dépôt l'a payé deux fois : 84
               traductions portugaises non vérifiées, puis une extraction de thème faite après
               la suppression du fichier d'origine, donc sans recours.

               `scripts/comparer-schemas.js` lit donc la version d'origine **dans `git`**, non
               sur le disque — elle reste rejouable pour toujours. **2 820 comparaisons** sur
               les données réelles : les onze titres, la forme de chaque champ, chaque liste
               d'options, `fieldValue` sur chaque champ de chaque enregistrement, `refLabel` et
               `personnelName` sur chaque identifiant. Trois régimes : régional, national, et
               collections renversées.

               ── Ce que la preuve a trouvé, et que je n'avais pas vu ──

               **1. 486 écarts à la première exécution.** Tous sur `refLabel` demandé avec un
               champ qu'une collection ne porte pas — `refLabel('organisation_levels', …,
               'code')`. L'origine rend `undefined`, que l'interpolation d'un gabarit écrit
               « undefined » dans la page ; le module rend une case vide.

               Mesuré ensuite : l'application ne demande que **cinq couples**
               (collection, champ), et chaque enregistrement porte le champ demandé. La
               divergence est donc **inatteignable** — et la comparaison porte maintenant sur
               les couples **relevés dans la source**, non choisis par moi. Si un sixième
               paraît, il entre de lui-même.

               **2. L'origine trie `REFS` sur place.** Deux fournisseurs d'options écrivent
               `(REFS.organisation_levels || []).sort(…)` sans `slice()`. **Ouvrir une liste
               déroulante réordonne le référentiel**, et la table qui le parcourt ensuite
               l'affiche dans le nouvel ordre — sans qu'aucune écriture n'ait eu lieu.

               Trouvé en cherchant pourquoi un contre-essai ne mordait pas, et cela rendait
               ma preuve **inutilisable** : les deux versions partageaient un objet que
               l'origine modifiait. Chaque côté reçoit désormais sa propre copie.

               **3. `ME` absent fait lever l'origine.** `ME.instance_vue` est lu sans garde :
               la page s'interromprait. Le module lit `window.ME?.…` et rend une liste vide.

               Les trois divergences sont **assumées et vérifiées** : le script tombe le jour
               où l'une cesse d'être vraie. Une divergence tolérée en silence est une
               divergence qui reviendra.

               ── Et un contre-essai qui n'a pas mordu ──

               Ôter le tri par `ordre` des niveaux hiérarchiques ne changeait **rien** : le jeu
               d'essai était déjà dans le bon ordre. *Une assertion que les données satisfont
               par hasard ne vérifie pas le code.* D'où le troisième régime, aux onze
               collections renversées — et le contre-essai mord.

               Quatre contre-essais au total : un libellé retapé, deux champs permutés,
               l'ordre des cas de `fieldValue`, un tri ôté. Plus le refus du script quand son
               terme de comparaison manque (`exit(2)`, éprouvé).

               ── Ce que le typage impose, et qui n'existait pas ──

               Les champs n'avaient aucune forme déclarée : `{ k, l }` ici,
               `{ k, l, type, options, resolve }` là, `inspectorOnly` sur trois, `only` sur un.
               `Champ` impose désormais **une** forme, et un écart devient une erreur de
               compilation plutôt qu'un `undefined` silencieux.

               ── Une alarme du harnais, et ce qu'elle a vraiment attrapé ──

               La campagne a d'abord refusé : « **les données de travail ont été modifiées par
               les contrôles** ». Le coupable n'était pas la campagne — c'est le **serveur
               d'aperçu de la session** qui s'est relancé sur mes modifications de
               `public/index.html`, et `.claude/launch.json` ne lui donne pas de répertoire
               d'essai : il sert le vrai. Son contrôle d'horloge au démarrage a ajouté trois
               entrées au journal d'audit de travail.

               La chaîne a été vérifiée avant toute autre chose — **1 652 entrées, valide** —,
               l'aperçu arrêté, la campagne rejouée au vert. Rien n'a été perdu, et le
               garde-fou avait raison : un processus servait bien le vrai répertoire. *À
               retenir : une campagne et un aperçu ne cohabitent pas.*

               ── Ce qui reste de 5.d ──

               `app-config.js` : **1 272 lignes**, dont les onze sous-vues de configuration,
               les fenêtres de référentiel, l'organigramme et les exigences. `app.js` : 1 179.
               La pièce suivante par ordre d'utilité est `refTable` + `openRefModal` + `saveRef`
               + `deleteRef` — le CRUD générique, qui ne dépend plus que de la couche extraite
               aujourd'hui, et dont la ronde d'écriture est couverte depuis 5.c.7.

           5.d.1 [x] **Le CRUD générique des référentiels, converti** — fait le 12 octobre
               2026. `app-config.js` passe de **1 272 à 1 099 lignes** ; 993 contrôles, code
               de sortie 0.

               Huit fonctions : `refTable`, `openRefModal`, `closeRefModal`, `saveRef`,
               `deleteRef`, `orgTypeChanged`, `toggleInspectorFields`, `orgTopLevelType`. Ce
               sont les gestes les mieux gardés du portail — la ronde complète (créer,
               modifier, supprimer, confirmation pressée) est couverte depuis 5.c.7 —, et ils
               ne dépendaient plus que de la couche extraite en 5.d.0.

               ── `CURRENT_CFG` a dû monter sur `window`, et c'est la leçon de 5.b qui revient ──

               `openRefModal` y prend le sigle et le nom de l'Administration, pour les
               reprendre d'office sur l'entité de niveau 1 de l'organigramme. C'était un
               `let` du premier niveau : une globale **lexicale**, invisible à un module.

               *La dépendance, non l'interface, bloque la conversion.* C'est la même phrase
               qu'au 7 octobre, et c'est la troisième fois qu'elle décide de l'ordre des
               travaux.

               ── La preuve, et ce qu'elle ne couvre pas ──

               Deux des huit fonctions sont **pures** : elles rendent une chaîne de balisage.
               Ce sont aussi les plus volumineuses, et celles où une espace de différence se
               verrait à l'écran. `scripts/comparer-referentiels.js` les compare donc
               **caractère pour caractère** : **640 comparaisons**, les onze référentiels, la
               fenêtre de création, la fenêtre d'édition de chaque enregistrement réel, la
               fenêtre préréglée et un préréglage illisible — en quatre régimes (régional,
               national, configuration non lue, collections renversées).

               Les cinq autres touchent au document ou à l'API. Elles sont couvertes par la
               suite « parcours ». **Dire cette répartition importe** : une preuve qui
               laisserait croire qu'elle couvre les huit serait pire qu'aucune preuve.

               Et la couverture du navigateur a été vérifiée, non supposée : en ôtant un champ
               du corps de la requête, la ronde de la suite « parcours » rend
               `{"creee":true,"ordre":false}`. **Le navigateur exécute bien le module, et non
               une copie restée en place.**

               ── Deux fois où mon montage mesurait mon montage ──

               **1. Huit fonctions extraites, une seule prise.** La première écriture du
               comparateur découpait l'original entre deux bornes de texte, de `refTable` au
               bandeau des exigences. Or les huit fonctions **n'étaient pas contiguës** — les
               exigences et l'organigramme s'intercalaient. Le script est tombé sur
               « o.orgTopLevelType is not a function ». *Il valait mieux qu'il tombe là qu'il
               ne compare une fonction en croyant en comparer huit* ; l'extraction se fait
               désormais par **nom**, et refuse si un nom manque.

               **2. 629 écarts sur une balise `<svg>`.** Je donnais une icône factice à
               l'ancien côté et laissais le nouveau prendre celle du module construit. Les
               deux chargent maintenant `public/app/icons.js` — la même source que celle
               qu'embarque le converti.

               Quatre contre-essais, quatre rouges : une espace de plus dans la table (104
               écarts), le garde-fou du cycle de l'organigramme ôté (20), `allowEmpty` oublié
               (228), l'ordre des cas de la fenêtre changé (32).

               ── Une divergence nommée : un refus qui dit laquelle ──

               `REF_SCHEMAS[coll]` peut être absent, et le compilateur l'a dit. L'original
               lisait `schema.title` sur `undefined` et rendait « Cannot read properties of
               undefined » — un message qui ne dit pas **quelle** collection manque, sur un
               écran resté vide. Le module refuse en la nommant. Inatteignable aujourd'hui
               (les appels passent des littéraux), mais puisqu'il faut traiter le cas, autant
               qu'il se lise.

               ── Un coût qui croît, mesuré avant qu'il surprenne ──

               Chaque sas est **autonome** : esbuild y embarque le socle, les 268 libellés en
               trois langues et les icônes. Le paquet de ce fichier pèse **80 Ko**, comme ses
               deux aînés (86 et 82 Ko). La page du portail sert désormais **503 Ko** de
               JavaScript, dont une bonne part en trois ou quatre exemplaires.

               Ce n'est pas un défaut de cette séance, c'est le compromis du montage actuel —
               et il grossira à chaque conversion. Il se réglera d'un seul coup à la fin de
               5.d, quand les deux derniers fichiers en JavaScript partiront et que la page
               pourra charger **un** paquet au lieu de sept. *Mesuré maintenant pour que ce
               soit une décision, non une surprise.*

               ── Ce qui reste de 5.d ──

               `app-config.js` : **1 099 lignes** — l'organigramme (~250), les exigences
               (~130), le personnel, la configuration de l'instance, et `renderConfig` qui
               orchestre les onze sous-vues. `app.js` : 1 179.

               La pièce suivante est **les exigences** : six gestes, tous couverts depuis
               5.c.12, et un bloc nettement séparé. L'organigramme vient après — il est plus
               gros, et sa ronde d'intérim (5.c.11) le garde bien.

           5.d.2 [x] **Les exigences réglementaires, converties** — fait le 12 octobre 2026.
               `app-config.js` passe de **1 099 à 964 lignes** ; 993 contrôles, code de
               sortie 0.

               Sept gestes, **tous couverts depuis 5.c.12** — dont `saveReglement`, qui
               réécrit toutes les exigences d'un groupe dans une boucle sans retour en
               arrière. Une exigence est l'objet réglementaire du dispositif : sa référence et
               son libellé fondent un écart, et un écart fonde une mesure d'application.

               `EXIG_OPEN` et `fmtDay` partent avec le bloc : il en était le seul lecteur.
               Deux globales lexicales de moins dans `app-config.js`.

               ── La preuve, et les sept régimes ──

               Trois fonctions sur sept sont pures. **84 comparaisons** de balisage,
               caractère pour caractère :

               · bandeaux **tous fermés**, **tous dépliés**, et **un seul déplié** — un état
                 mesuré d'un seul côté n'est pas mesuré, c'est la leçon des bascules (5.c.15),
                 et la classe `collapsed` est précisément ce que la bascule commande ;
               · les **trois langues**, puisque `fmtDay` formate selon `CURRENT_LANG` ;
               · un jeu **bricolé** portant une exigence **orpheline** (sans règlement) et un
                 règlement **sans date** — deux replis du balisage que le jeu d'essai ne
                 contient pas, et qui seraient donc restés non éprouvés.

               Les deux côtés atteignent l'état des bandeaux par des **chemins différents** :
               l'original par son `Set`, que le bac remplit ; le module par son geste
               `toggleExigGroup`, seule porte d'entrée de son état privé. C'est volontaire —
               une erreur dans la bascule se voit alors dans le balisage.

               Cinq contre-essais, cinq rouges : une espace dans la table (7 écarts), le repli
               **inversé** (7), la clé `__none__` ôtée de la bascule (1 — et c'est le groupe
               sans règlement, le seul concerné), `fmtDay` rendant l'ISO brute (30), le tri des
               règlements ôté (7).

               Et la couverture du navigateur vérifiée, non supposée : en ôtant le préréglage
               du règlement, deux contrôles de parcours tombent — dont celui de l'exigence
               orpheline.

               ── Le coût de la page, suivi ──

               **563 Ko** servis, contre 503 au commit précédent : le huitième paquet en ajoute
               60. La courbe est celle qu'on attendait, et elle se renversera à la fin de 5.d.

               ── Ce qui reste de 5.d ──

               `app-config.js` : **964 lignes** — l'organigramme (~250), le personnel, la
               configuration de l'instance, et `renderConfig` qui orchestre les onze
               sous-vues. `app.js` : 1 179.

               L'organigramme vient ensuite : plus gros, mais gardé par la ronde d'intérim et
               le glisser-déposer (5.c.11). Il faudra y décider du sort de
               `normalizeOrgTopLevel`, qui **écrit dans `REFS` au moment du rendu** — la même
               famille que le tri sur place trouvé en 5.d.0.

           5.d.3 [x] **L'organigramme, converti — et deux contre-essais qui n'ont pas mordu**
               — fait le 12 octobre 2026. `app-config.js` passe de **964 à 672 lignes** ;
               993 contrôles, code de sortie 0.

               La plus grosse pièce de 5.d : douze gestes, deux présentations, un
               glisser-déposer et un registre de poste. C'est aussi l'écran qui porte le plus
               d'**autorité** — la chaîne de validation d'une personne, et qui valide à sa
               place en son absence. Tout est couvert depuis 5.c.11.

               ── Deux contre-essais qui n'ont pas mordu, et ce qu'ils disaient ──

               Ôter le **garde-fou du cycle** de `orgChainFor`, et changer la **couleur de
               repli** d'un niveau inconnu : *aucun des deux ne faisait d'écart*. La raison
               était la même — les données ne produisent pas la situation :

               · aucun `parent_id` ne boucle, et la boucle `while` s'arrête d'elle-même ;
               · aucune hiérarchie ne descend au-delà du cinquième niveau, si bien que
                 `levelIndex[type] ?? depth` rend toujours un indice valide de `LEVEL_COLORS`.

               *Un contre-essai qui ne mord pas ne dit pas que le code est bon : il dit que la
               donnée ne l'éprouve pas.* Deux régimes ont donc été **fabriqués** — un cycle de
               rattachement, et une hiérarchie de sept niveaux aux types inconnus. Les deux
               contre-essais mordent alors.

               Le cycle n'est pas une hypothèse d'école : le formulaire l'interdit depuis
               5.d.1 (une entité est ôtée de ses propres options), mais une donnée venue d'un
               **import** ne passe pas par le formulaire. Sans le garde-fou, l'écran se
               figerait.

               ── `normalizeOrgTopLevel` : un rendu qui modifie ce qu'il affiche ──

               Elle recopie le sigle et le nom de l'AAC sur l'entité de niveau 1, **en écrivant
               dans `REFS`**, à chaque rendu de l'écran. Ce n'est pas un oubli : l'entité de
               niveau 1 *est* l'AAC, et `saveRef` impose la même règle à l'écriture (5.d.1).

               Mais sur le jeu de travail elle **ne change rien** — l'entité enregistrée est
               déjà conforme — et son retrait passerait donc inaperçu. La comparaison lui
               fabrique un écart : l'entité porte « AUTRE / Un autre nom », et la normalisation
               doit le remplacer. Quatre configurations sont jouées : conforme, sigle seul, rien
               à reprendre, configuration non lue.

               **Troisième fois dans 5.d** qu'une assertion satisfaite par hasard oblige à
               fabriquer la donnée qui l'éprouve. C'est devenu une habitude de cette suite, et
               c'est tant mieux.

               La conversion ne corrige pas cet effet de bord : elle le **nomme**, à l'endroit
               où il se produit, avec les deux raisons de le savoir — son retrait est
               indétectable sur les vraies données, et c'est ici qu'il faudra regarder le jour
               où l'on voudra que l'entité garde son propre nom.

               ── `LEVEL_COLORS` quitte `app.js`, qui ne s'en servait pas ──

               Un `const` du premier niveau, donc une globale **lexicale** invisible à un
               module — et `app.js` ne la lisait pas : seul `app-config.js` s'en servait, par
               cet écran et par l'accordéon des domaines. Elle vient donc dans le module, qui la
               publie en attendant la conversion de l'accordéon (5.d.4).

               ── Une déclaration corrigée plutôt qu'un appel détourné ──

               `window.fmtDate` était déclaré `(iso: string)`. Le registre des postes lui passe
               des valeurs venues du magasin, de type `unknown`. J'aurais pu convertir à
               l'appel ; **une conversion que le code d'origine ne fait pas est une divergence,
               même inoffensive**. `fmtDate` commence par `if (!iso) return '—'` et accepte
               n'importe quoi : c'est la déclaration qui était fausse, et c'est elle qui a été
               corrigée.

               ── La preuve ──

               **243 comparaisons**, caractère pour caractère, en **onze régimes** : les deux
               présentations, deux langues, les collections renversées, un jeu bricolé (intérim
               actif, poste vacant, entité sans poste, type inconnu, rattachement vers une
               personne absente), une organisation vide, le cycle, et la hiérarchie profonde.
               Cinq contre-essais, cinq rouges après l'ajout des deux régimes manquants.

               Et la couverture du navigateur vérifiée : en ôtant la fermeture de l'entrée du
               registre, le contrôle de parcours tombe.

               ── Ce qui reste de 5.d ──

               `app-config.js` : **672 lignes**. Trois blocs :

               | Bloc | Lignes | Gardé par |
               |---|---|---|
               | accordéons, personnel, domaines | ~200 | 5.c.15 (bascules), 5.c.9 (import) |
               | AAC, sécurité, modules, système | ~290 | 5.c.10, 5.c.13 |
               | `renderConfig`, `cfgNavigate`, `CFG_TABS` | ~130 | 5.c.0 (les onze sous-vues) |

               `CFG_OPEN` lie les trois premiers — accordéons, personnel et domaines — et devra
               partir avec eux, d'un seul coup. `renderConfig` part en dernier : c'est lui qui
               décidera si l'écran devient un composant React.

               La page sert **625 Ko**, contre 563 au commit précédent.

           5.d.4 [x] **Le personnel et la taxinomie — et une garde qui a trouvé mieux que ce
               que je lui demandais** — fait le 12 octobre 2026. `app-config.js` passe de
               **672 à 476 lignes** ; 993 contrôles, code de sortie 0.

               ── Les deux écrans partent ensemble, et ce n'est pas un choix ──

               `CFG_OPEN` les lie : l'ensemble des éléments dépliés sert aux fiches du
               personnel (clés `pers-<id>`) **et** aux accordéons de la taxinomie (`dom-`,
               `sect-`, `sa-`). Les séparer en deux modules donnerait **deux ensembles**, et
               déplier un domaine n'agirait plus sur ce que l'écran rend — sans erreur et sans
               trace.

               C'était le dernier bloc d'`app-config.js` à porter un état partagé.

               ── Une garde posée pour une raison, qui en a trouvé une autre ──

               En rendant les trois prêts de l'organigramme (`LEVEL_COLORS`, `orgChainFor`,
               `circuitHtml`), j'ai posé dans le comparateur une garde exigeant que le
               balisage comparé porte **au moins une** chaîne de validation renseignée. Elle a
               mordu aussitôt, et pas pour la raison prévue :

               **les deux rattachements du jeu de travail désignent des `person_id` qui
               n'existent pas** dans le répertoire du personnel.

               Conséquences, toutes mesurées :

               · aucune personne n'a de chaîne de validation, et la branche « chaîne
                 renseignée » de `circuitHtml` — *le balisage qui dit qui valide les actes d'un
                 agent* — n'était éprouvée **nulle part** ;
               · la preuve de 5.d.3 la comparait cinq fois, **toutes sur `null`** : cinq
                 comparaisons du même cas, présentées comme cinq ;
               · `orgAssignedChips` rend la chaîne vide sur les vraies données : les pastilles
                 de l'organigramme ne paraissaient jamais dans la preuve.

               Les deux comparateurs ajoutent donc des rattachements vers des personnes qui
               **existent**, dont un sur une entité profonde et un sous un intérim actif.
               Contre-essai : casser la règle du validateur (intérim / titulaire / poste
               vacant) rend désormais **4 écarts**, là où il n'en rendait aucun.

               Les pastilles et la chaîne restaient couvertes par la ronde du glisser-déposer de
               la suite « parcours » (5.c.11), qui crée un **vrai** rattachement. Mais *une
               preuve de balisage qui ne rend jamais la pastille ne prouve rien d'elle*, et il
               fallait les deux.

               ── Et une décision que j'ai prise, puis défaite ──

               J'ai voulu retirer les trois publications du sas de l'organigramme, au motif
               qu'« un sas qui publie un nom que personne ne lit mentirait sur ce qui dépend de
               quoi ». Les deux comparateurs se sont cassés.

               **Ils avaient raison, et ma formule était inexacte** : le comparateur les lit.
               Faire tourner `cfgSectionPersonnel` *tel qu'il était* exige que ces noms soient
               dans la portée globale, puisque sa version d'origine les y cherchait. Le prêt se
               rendra avec `app-config.js` lui-même (5.d.6), quand les comparateurs des blocs
               convertis deviendront des pièces d'archive. La raison est écrite dans le sas.

               ── La preuve ──

               **22 comparaisons** de balisage en dix régimes : tout replié, tout déplié, les
               deux mélanges, les deux régimes d'instance — le second change le nombre de
               colonnes et donc le `colspan` —, les collections renversées, un jeu bricolé
               (domaine sans secteur, thème orphelin, fiche non-inspecteur, rattachements
               réels) et le vide.

               Les deux côtés atteignent l'état des éléments dépliés par des **chemins
               différents** : un ensemble rempli d'un côté, les deux gestes de l'autre.

               Cinq contre-essais, cinq rouges : une clé de bascule changée, un champ de détail
               remonté dans la table, le double `JSON.stringify` réduit à un, le bloc des thèmes
               orphelins ôté, le `colspan` mal calculé. Et le quatrième a d'abord **ne rien
               rendu du tout** — mon remplacement ne compilait pas, donc rien n'était mesuré ;
               *un contre-essai qui ne compile pas n'est pas un contre-essai vert, c'est un
               contre-essai absent*.

               ── Ce qui reste de 5.d ──

               `app-config.js` : **476 lignes**, deux blocs.

               | Bloc | Lignes | Gardé par |
               |---|---|---|
               | AAC, sécurité, modules, système | ~290 | 5.c.10, 5.c.13 |
               | `renderConfig`, `cfgNavigate`, `CFG_TABS` | ~130 | 5.c.0 (les onze sous-vues) |

               La page sert **694 Ko**, contre 625. C'est le point haut de la courbe : le
               prochain commit en ôte un bloc, et celui d'après fait disparaître
               `app-config.js`.

           5.d.5 [x] **Les paramètres de l'instance — et deux verts que le balisage ne pouvait
               pas voir** — fait le 13 octobre 2026. `app-config.js` passe de **476 à 259
               lignes** ; 994 contrôles, code de sortie 0.

               L'identité de l'Administration, les sept réglages de sécurité, l'activation des
               modules et le bloc système : dix gestes, aucun état partagé hors du bloc.

               ── Le dernier état d'`app-config.js` ──

               `AAC_CFG` retient la configuration que le dernier rendu a lue, pour que la
               fenêtre d'édition s'ouvre remplie. Aucun autre fichier ne le lisait : il devient
               une variable **privée** du module, sans passer par `window`.

               C'est la différence avec `CURRENT_CFG` et `CFG_OPEN`, qui ont dû monter sur
               `window` parce que du JavaScript les atteint. La règle de 5.b décide seule : **la
               dépendance, non l'interface**. `app-config.js` ne porte désormais plus aucun état.

               ── `PRIO_COLORS`, cinquième fois, et le premier prêt dans l'autre sens ──

               `cfgSectionModules` lit la palette des priorités, `const PRIO_COLORS` au premier
               niveau d'`app.js` — donc une globale **lexicale**, invisible à un module. Même
               obstacle que `CURRENT_CFG` (5.d.1) et `LEVEL_COLORS` (5.d.3), cinquième
               occurrence.

               Elle ne va pas dans le module converti, mais dans `icones.ts`, **parce que deux
               écrans la lisent** : la rangerait-on dans l'un, l'autre la lirait à travers
               `window`, ce qui est la dépendance qu'on retire. Conséquence assumée et écrite
               aux deux endroits : `app.js` la lit maintenant **sur `window`**, et c'est le
               premier prêt dans ce sens — jusqu'ici les modules empruntaient à `app.js`.

               ── Deux verts que le balisage ne pouvait pas voir ──

               Le premier m'a été dit par un contre-essai. `cfgSectionModules` trie sur une
               **copie** (`.slice().sort()`). Retirer le `.slice()` ne change **rien** au
               balisage : chaque côté de la comparaison reçoit déjà sa propre copie, et trier
               la sienne en place rend les mêmes lignes. Le contre-essai était vert, et la
               protection n'était prouvée nulle part. La comparaison rend donc aussi **la liste
               reçue après l'appel** ; le contre-essai mord alors.

               Le second ne l'a pas été, et c'est la forme la plus coûteuse : les deux côtés
               lisent la palette dans le **même** fichier construit, parce que c'est la règle
               depuis 5.d.3 — une fausse icône d'un seul côté avait rendu 629 écarts qui
               mesuraient mon montage. Mais alors **changer une teinte passe sans un écart** :
               la mesure est juste, et aveugle à ce que la conversion a déplacé. Les cinq
               teintes sont donc confrontées à la ligne d'`app.js` lue dans `git`.

               ── La fenêtre ouverte sans son écran : une divergence assumée ──

               L'original écrit `const cfg = AAC_CFG || {}` puis lit `cfg.instance.defaultLang`
               : appelée avant le premier rendu, la fonction lève. Le chemin est inatteignable —
               le bouton « Modifier » n'existe que dans le balisage que le rendu vient de
               produire —, mais le compilateur ne laisse pas écrire `{}` là où un `instance` est
               attendu.

               Le module **lève aussi**, avec un message qui nomme la cause : même choix qu'en
               5.d.1 pour un référentiel inconnu. La divergence est le texte, et elle est
               **assertée** — si l'un des deux cessait de lever, le contrôle le dirait.

               ── Un seul nom retiré de la surface, et il est dit ──

               `saveAacLogo` devient privée : ses deux appelants partent avec elle.
               `cameraIcon`, lui, reste publié bien que personne ne le lise hors du module —
               une `function` du premier niveau **était** sur `window`, et une conversion n'est
               pas le moment de décider d'en retirer un nom. C'est la règle que `_icon` tient
               depuis 5.c.

               ── La preuve ──

               **142 comparaisons** en vingt-trois régimes : les trois langues et une quatrième
               absente du catalogue, les trois langues par défaut et une hors des trois, une
               Administration vide, absente, puis hostile aux cinq caractères d'échappement,
               les quatre combinaisons d'interrupteurs, quatre nombres distincts, les modules
               renversés, tous actifs, tous inactifs, aucun, une priorité hors de la palette.

               Et le **corps des trois enregistrements** tel qu'il partirait au serveur : un
               faux document rend les champs, un faux transport capte l'appel, et la
               comparaison porte sur méthode, chemin et JSON. Les en-têtes ne sont pas
               comparés, et c'est dit : l'original appelle `api()` d'`app.js`, le module un
               `fetch` nu, l'en-tête anti-CSRF étant posé par l'enveloppe du socle (5.d.1).

               **Dix contre-essais, dix rouges** : le tri sur place, le nom non échappé (16
               écarts), deux interrupteurs échangés, la langue par défaut non marquée, la langue
               de l'écran figée, deux champs échangés à l'enregistrement, la fenêtre qui ne lève
               plus, une teinte changée, l'URL de réplication non échappée, et un champ absent
               qui rend une valeur vide.

               ── Le contre-essai du navigateur a mordu ailleurs, et y a trouvé mieux ──

               Pour prouver que c'est bien le module qui s'exécute et non un reste, j'ai renommé
               l'identifiant du champ « Sigle » de la fenêtre et relancé la suite « parcours ».
               Le contrôle visé est tombé — `{"ouvrir":true,"champs":false}` : le module est
               bien celui qui rend la fenêtre.

               Mais le **sigle de l'Administration est parti vide**, et il n'aurait pas dû. Mon
               lecteur de champ rendait `''` quand l'élément manquait ; l'original écrit
               `document.getElementById(id).value` et **lève**, donc rien ne part. Avec `''`, la
               requête part et le serveur écrit le champ vidé.

               C'est la famille du défaut de `submitEditUser` que la suite nomme depuis 5.c —
               *le champ effacé parce qu'il est parti vide* —, et je venais de l'introduire.
               Corrigé : le module lève, en nommant le champ, et les trois gestes sont assertés.

               **Et le même défaut était dans `exigences.ts` depuis 5.d.2.** Le panneau d'une
               exigence lit ses six champs du même lecteur ; le serveur fusionne le correctif à
               l'enregistrement, donc une référence absente aurait écrit une référence vide.
               Corrigé par le même remède.

               Dans `organigramme.ts`, le troisième cas est **nommé et non corrigé** : le
               sélecteur d'intérimaire absent rend `''`, ce que le garde suivant traite par un
               avertissement. Des deux côtés rien ne part — la divergence est inoffensive, et la
               dire suffit.

               ── Trois contrôles d'instance tombés sans cause, et je ne les accuse pas ──

               Le même passage a vu rougir trois contrôles du menu « Instances », 570 lignes
               **avant** celui que je cassais, puis un `Failed to fetch` final. Ils sont verts à
               la campagne complète d'avant, verts au contre-essai du serveur, verts à celle
               d'après. Le bac de données est recopié à chaque séance (`harness.js`), donc aucun
               reste ne les relie.

               Je les porte ici sans explication : *un vert qu'on soupçonne se vérifie avant
               d'être accusé, et un rouge sans cause se note avant d'être oublié.* Si le cas
               revient, cette ligne sera le premier indice.

               ── Et un chiffre faux depuis six étapes, trouvé en comptant ──

               En relevant les mesures de cette étape, `comparer-schemas.js` a rendu **2 751
               comparaisons** quand l'ADR et `app-config.js` en annonçaient **2 820** depuis
               5.d.0. Le script et le jeu de données n'ont pas changé d'une ligne — vérifié sur
               les cinq commits.

               La cause est dans le script, et elle vaut pour toute preuve bâtie de cette
               façon : il **relève** dans le code les couples (collection, champ) que `refLabel`
               reçoit, au lieu de les choisir — c'était la correction des 486 écarts de 5.d.0.
               Mais il ne relevait que les deux fichiers restés en JavaScript, et les cinq
               appels étaient **dans le bloc extrait**. Trois d'entre eux sont partis dans
               `schemas.ts` avec lui.

               Donc : la mesure a été prise **avant** le retrait du bloc, comme la méthode
               l'exige, et le retrait l'a invalidée dans le même commit. *Une preuve qui tire
               ses régimes du code qu'elle remplace s'affaiblit à l'instant où ce code part.*

               Le garde-fou existait et n'a pas mordu : il refuse un relevé **vide**, pas un
               relevé amputé. Deux corrections :

               · le relevé lit désormais **tout le portail**, modules typés compris — la portée
                 suit le code au lieu de vieillir avec lui, et le compte revient à **2 820** ;
               · les cinq couples sont **gelés** dans le script. Qu'un seul cesse d'être relevé
                 est un refus qui le nomme. Contre-essayé : oui.

               Les quatre autres comparateurs sont indemnes — ils lisent l'original dans `git`,
               à un commit figé, et fabriquent leurs régimes. `comparer-parametres.js` lit
               l'`app.js` d'origine de la même façon, et pour la même raison.

               Le commentaire du script annonçait aussi « cinq couples » là où il en relevait
               deux : vrai à la mesure, faux dès le commit. *Un commentaire juste sur un code
               qui ne l'est plus est la pire des deux erreurs — il dispense de regarder.*

               ── Une observation qui n'est pas de ce jalon ──

               `PUT /api/config` ne retient un nombre de sécurité que s'il est
               **strictement positif** (`parseInt`, puis `n > 0`). Saisir `0` ou un texte dans
               « longueur minimale du mot de passe » laisse donc la valeur d'avant, et l'écran
               annonce « Configuration enregistrée ». C'est la même forme que le défaut d'import
               trouvé en 5.c.9 : *une mise à jour annoncée et non appliquée*. Le régime est dans
               la comparaison (`secMinLen: '0'`, `secMaxFail: 'abc'`) — les deux côtés envoient
               la même chose —, mais la décision est côté serveur et appartient à la maîtrise
               d'ouvrage.

               ── Ce qui reste de 5.d ──

               `app-config.js` : **259 lignes**, un seul bloc — `renderConfig`, `cfgNavigate`,
               `toggleCfgSidebar`, `CFG_TABS`, gardés par 5.c.0 (les onze sous-vues).

               La page sert **742 Ko**, contre 694. J'avais écrit en 5.d.4 que 694 était « le
               point haut de la courbe » : c'était faux, et d'un paquet entier. Chaque sas est
               autonome et emporte ce qu'il importe — le douzième a ajouté 48 Ko pour 268 lignes
               retirées. La courbe monte à chaque conversion, et ne redescendra qu'au prochain
               commit : `app-config.js` disparaît, les trois prêts de l'organigramme et celui de
               la palette se rendent, et la page charge **un** paquet au lieu de douze.

           5.d.6 [x] **`app-config.js` n'existe plus — et la décision que 5.d laissait
               ouverte est prise** — fait le 13 octobre 2026.

               `renderConfig`, `cfgNavigate`, `toggleCfgSidebar` et `CFG_TABS` passent dans
               `frontend/portail/configuration.ts`. Le fichier qui portait **1 443 lignes** et
               les onze sous-vues est supprimé du dépôt ; `public/js/` ne contient plus
               qu'`app.js`.

               ── Non, pas React — et la raison n'est pas le coût ──

               Cette étape devait trancher si l'écran de configuration devient un composant
               React. **Il ne le devient pas**, et le motif est la perte de preuve :

               Les onze sous-vues rendent des **chaînes de balisage**, et leurs gestes sont des
               attributs `onclick` qui appellent des globales. Un composant React les poserait
               dans un `dangerouslySetInnerHTML` — ce qui n'est pas du React, c'est du balisage
               dans un emballage —, ou il faudrait réécrire les onze en JSX d'un seul coup. Or
               c'est exactement ce que six étapes se sont interdit : convertir sans changer, en
               comparant caractère pour caractère.

               L'écran reste donc un **assembleur de chaînes typé**. Son passage à React devient
               un chantier à part, qui commencera par les gestes et non par le rendu. Le dire
               ici évite qu'on le croie fait.

               ── Ce que cette preuve couvre, et qu'aucune autre ne couvrait ──

               `renderConfig` n'est pas une fonction de balisage : c'est un **aiguillage**. Les
               onze sous-vues étaient déjà éprouvées une à une. Ce qui ne l'était nulle part,
               c'est la **place** de chacune : une permutation de deux `case` rendrait deux
               écrans parfaitement corrects au mauvais endroit, et aucun des six comparateurs
               précédents ne l'aurait vu.

               D'où les six choses comparées à chaque régime : le balisage de `#mainView`, la
               sous-vue **après** le rendu — `case 'themes'` la réécrit —, `CURRENT_CFG` posé,
               les deux routes lues **dans l'ordre**, les écouteurs branchés, et le fait de
               lever ou non.

               **184 comparaisons**, douze sous-vues plus une inconnue pour le `default`, aux
               deux postes — national et régional —, plus le repli, les deux gestes de
               navigation, les référentiels absents, la vue principale manquante, et
               l'interrupteur d'un module : le seul geste de cet écran qui écrive au serveur.

               Le compte des régimes est **gardé** : les sous-vues sont relevées dans le `switch`
               d'origine, et il doit y avoir autant de régimes que de `case`. Une sous-vue
               retirée des régimes serait une sous-vue dont la place n'est plus prouvée — la
               leçon de `comparer-schemas.js`, découverte la veille.

               ── Quatorze contre-essais, et deux qui ont dû être refaits ──

               Deux `case` permutés (16 écarts), `case 'themes'` qui ne réécrit plus la sous-vue
               (4), le `default` renvoyé ailleurs, le filtre du poste régional inversé (31), le
               chevron du repli inversé (31), un titre de section rendu en bouton (31),
               `CURRENT_CFG` non posé (28), les référentiels non chargés, les interrupteurs non
               branchés (5), l'interrupteur qui envoie l'état inverse, la recherche non
               réinitialisée, la vue principale traitée en silence.

               Les deux derniers ont d'abord échoué comme contre-essais :

               · **« le repli qui ne bascule plus » était vert.** Remplacer
                 `!CFG_COLLAPSED` par `= true` ne se voit pas si l'on ne bascule **qu'une
                 fois** depuis « déplié » : les deux rendent `true`. Le vert disait que le
                 régime manquait, non que le code était bon. On bascule désormais deux fois,
                 l'aller et le retour.
               · **« les deux routes dans l'autre ordre » ne compilait pas.** Donc rien n'était
                 mesuré. Réécrit en deux attentes successives, il rend 28 écarts. *Un
                 contre-essai qui ne compile pas n'est pas un contre-essai vert, c'est un
                 contre-essai absent* — deuxième fois en deux jours.

               ── Et deux écarts qui mesuraient mon montage ──

               Les deux premiers écarts portaient sur les bandeaux de l'interrupteur : l'original
               appelle le `showToast` d'`app.js`, le module importe celui du socle. **Les deux
               sont le même code** — `if (typeof window.oasisToast !== 'function')` puis la
               délégation. Capter `showToast` mesurait donc le chemin et non le message. C'est
               `oasisToast` qu'il faut capter, et les deux écarts ont disparu sans qu'une ligne
               de code change. Troisième fois que ce piège se présente (5.d.3, 5.d.4, ici).

               ── Ce que la disparition d'`app-config.js` change aux sas, et qu'il faut dire ──

               Neuf noms — `cfgSectionAAC`, `refTable`, `cfgSectionOrganigramme`… — n'ont plus
               **aucun lecteur** dans la page : `configuration.ts` les importe de leur source.
               Les sas continuent pourtant de les publier, et ce n'est plus pour la
               cohabitation : c'est pour les **six comparateurs**, qui font tourner les versions
               d'origine, lesquelles les cherchent dans la portée globale.

               La couche des sas n'est donc plus seulement le pont de la cohabitation, elle est
               aussi le **banc des preuves**. C'est un coût, et il a une échéance : le jour où
               `app.js` partira, le pont n'aura plus d'usage et il faudra choisir — ou les
               comparateurs deviennent des pièces d'archive, ou on leur construit un paquet à
               eux. **La décision n'est pas de cette étape ; sa date, si.**

               J'avais annoncé en 5.d.4 que les trois prêts de l'organigramme se rendraient ici.
               Ils ne se rendent pas, et la raison est celle-ci : les rendre casserait deux
               preuves. L'annonce était faite sans avoir vérifié ce qui les lisait.

               ── Ce qui reste : la page, et elle a encore grossi ──

               **835 Ko**, contre 742. Pour la troisième fois j'ai annoncé une baisse qui n'est
               pas venue, et la cause est toujours la même : **chaque sas est un paquet
               autonome**, et douze paquets portent douze fois les mêmes modules — `icones`,
               `traductions`, `schemas`. `configuration.js` pèse 108 Ko à lui seul, parce qu'il
               importe les onze sous-vues.

               La baisse viendra d'un **seul point d'entrée**, et c'est désormais possible —
               plus rien n'oblige les douze à être douze fichiers.

               **J'ai voulu en faire une étape séparée, et c'était une erreur de jugement.**
               Mon raisonnement — « un changement d'empaquetage se mesure et se prouve à part »
               — était juste en forme et faux en fait : la suite « parcours » a rougi sur ce
               commit seul, et ce n'était pas un gain d'octets qui manquait, c'était une
               **correction**. Les douze paquets portaient douze copies de l'état des modules.
               Voir 5.d.7, qui n'est donc pas une étape d'après mais la moitié de celle-ci :
               les deux sont **un seul commit**, parce que la première seule laisse
               l'application fausse.

           5.d.7 [x] **Le portail en un seul paquet — et ce n'était pas une question
               d'octets** — fait le 13 octobre 2026.

               `index.html` chargeait **douze** paquets du portail. Il en charge **un**.
               Mais la raison n'est pas celle que j'annonçais depuis trois étapes.

               ── Ce que je croyais être un poids était un défaut de correction ──

               esbuild construit chaque sas comme un paquet **autonome** : douze fichiers qui
               portent douze fois `traductions`, `icones`, `schemas`. Je l'avais noté comme un
               coût en octets — 835 Ko servis pour 150 de code — et je me promettais de le
               réduire « au prochain commit », trois fois de suite.

               Ce n'était pas un coût. **Douze copies d'un module, ce sont douze copies de son
               état.** `traductions.ts` tient la langue courante dans un `let` de module :
               chaque paquet avait la sienne. `applyLang('en')` changeait celle du paquet des
               libellés, et **celle des onze autres restait au français**. Même chose pour
               `CFG_OPEN`, `CFG_INSTANCES`, `EXIG_OPEN`, `ORG_VIEW`, `AAC_CFG`.

               C'est exactement le mode de défaillance que 5.b avait nommé — *une copie
               lexicale fait que déplier une fiche n'agit plus sur ce que l'écran rend* — et je
               l'avais recréé par l'empaquetage, après l'avoir évité dans le code.

               ── Comment il s'est montré ──

               Le défaut était **latent**. Tant que `renderConfig` vivait dans `app-config.js`,
               il appelait les sous-vues par `window` : toujours la même copie que leurs propres
               gestes. En le convertissant (5.d.6), il a commencé à les importer de la source —
               sa copie — et le contrôle **« la bascule de langue redessine le contenu de la
               vue »** est tombé : `{"avant":972,"apres":972,"change":false}`.

               Ce contrôle avait été écrit pour autre chose : il vient d'un contre-essai de la
               conversion du démarrage, où ôter `onLangChange` laissait la suite verte. *Un
               contrôle écrit pour un défaut en a nommé un autre, d'architecture, que personne
               ne cherchait.*

               Et il était déjà là, avant 5.d.6, visible sur l'écran « Domaines & Secteurs » :
               changer de langue n'y traduisait rien jusqu'au rechargement de la page. Aucun
               contrôle ne passait par là.

               ── Ce que coûte la leçon, dite franchement ──

               J'ai annoncé trois fois une baisse de poids, et trois fois elle n'est pas venue —
               625, 694, 742, 835 Ko. À chaque fois j'ai écrit « le prochain commit la
               renverse », et à chaque fois j'ai ajouté un paquet. *Une prédiction répétée sans
               être vérifiée n'est pas une prévision, c'est une habitude.*

               Pire : je lisais la courbe comme un problème de place, et c'était un problème de
               **correction**. Le symptôme était juste, le diagnostic faux, et le faux
               diagnostic reportait la correction à un jalon « d'optimisation » qui n'aurait
               jamais été urgent.

               ── Le résultat ──

               Un fichier, `frontend/portail/globales/portail.ts`, qui n'ajoute **aucun code** :
               treize imports dans l'ordre où `index.html` les chargeait. Il ne fait rien
               d'autre, délibérément — un fichier qui décide de l'ordre d'exécution ne doit rien
               faire d'autre.

               Deux déplacements à noter, tous deux écrits dans la page :

               · le paquet se charge **après `app.js`**, parce qu'`app-demarrage` appelle
                 `demarrer()`, qui navigue et appelle les fonctions de rendu d'`app.js`. Le
                 premier niveau d'`app.js` ne contient que des déclarations — vérifié —, donc
                 rien n'y lit une globale du paquet avant son chargement ;
               · le bandeau des témoins passe **après** le paquet : il traduit ses libellés par
                 `window.t`, et il était entre les libellés et l'état dans la liste de douze.
                 Chargé avant, il retombait sur le français sans un mot.

               Les douze paquets continuent d'être construits, et c'est voulu : `login.html` et
               `cookies.html` chargent `i18n.js`, et les **sept comparateurs** les lisent pour
               faire tourner les versions d'origine. Ils ne sont plus servis au portail.

               ── La mesure ──

               La page sert **300 Ko**, contre 835 avant ce commit, et contre **503** au début
               de 5.d — la première baisse du jalon, et la seule qui compte : le portail en
               servait 503 quand il était en JavaScript sans types.

               | | Paquets du portail | Page servie |
               |---|---|---|
               | début de 5.d (f55e9e5) | 4 | 503 Ko |
               | après 5.d.5 | 11 | 742 Ko |
               | après 5.d.6 seul | 12 | 835 Ko |
               | **après 5.d.7** | **1** | **300 Ko** |

               `public/js/` ne contient plus qu'`app.js` (1 192 lignes). TypeScript :
               **10 448 lignes** en 68 fichiers ; JavaScript du front : **57 085**.

               ── Et un garde qui regardait la mauvaise chose depuis le début ──

               Le paquet unique fait **3 415 lignes**, et le garde « aucun fichier au-delà de
               2 000 lignes » l'a nommé. Il avait raison de mordre, et tort de regarder : son
               exclusion des paquets construits ne nommait que `public/modules/*/app/`.
               `public/app/` et `public/shared/app/` — les sas du portail et du socle,
               construits par le même esbuild depuis le même `frontend/` — **passaient pour de
               la source** depuis 5.b.

               Tous les gardes de ce fichier tournaient donc sur des paquets : longueur
               lisible, noms globaux, dates, appels au magasin. Personne ne l'a vu parce
               qu'aucun paquet n'atteignait le seuil. *Un garde qui ne mord qu'au-delà d'un
               seuil ne dit pas qu'il regarde la mauvaise chose* — il a fallu un paquet de
               3 415 lignes pour que l'erreur devienne visible.

               Les sorties se **déduisent** désormais de la table de `construire.mjs`, comme le
               faisait déjà le garde des fichiers ignorés de git et de l'image — une liste
               tenue à la main est exactement ce qui a produit l'oubli. Et un contrôle nouveau
               **nomme les exclusions** et exige qu'il y en ait au moins trois : une exclusion
               qui se vide en silence viderait les autres gardes avec elle. Contre-essayé en
               rendant la table illisible : trois contrôles tombent.




       ── La décision prise le 13 octobre 2026 : les comparateurs seront des pièces
          d'archive — **mise en œuvre le même jour, en 5.e.5** ──

       Les sas publient des noms que **plus personne ne lit** dans la page — neuf depuis
       5.d.6, et les trois rendus en 5.e.0 s'y ajouteront. Seuls les huit comparateurs les
       lisent, pour faire tourner les versions d'origine dans la portée globale.

       *Le compte « neuf » était une estimation, et elle était basse d'un facteur sept :
       le relevé écrit pour la mise en œuvre en a trouvé **soixante-trois** sur cent
       trente-cinq. On ne devine pas une surface — voir 5.e.5.*

       La maîtrise d'ouvrage a tranché : **les comparateurs deviendront des pièces
       d'archive**. Le jour où `app.js` disparaîtra, le pont de cohabitation n'aura plus
       d'usage, les sas cesseront de publier ce que rien n'appelle, et les
       `scripts/comparer-*.js` resteront au dépôt comme la trace d'une conversion — plus
       rejouables, mais lisibles.

       Ce que cela coûte, et il faut le dire : **les huit preuves cessent alors d'être des
       contrôles de non-régression.** Ce qu'elles tenaient — que le balisage de chaque
       écran n'a pas bougé — passe entièrement à la suite « parcours » et aux 108 contrôles
       du navigateur. C'est pourquoi la couverture des gestes du portail a été portée à son
       plafond (66 sur 84) **avant** 5.d, et non après : c'est elle qui prend le relais.

   5.e [x] **`app.js` — le dernier JavaScript du portail. Clos le 13 octobre 2026 :
       1 192 lignes devenues 0, et `public/js/` n'existe plus.** Il porte la navigation, les cinq vues, les utilisateurs, le profil et le
       journal d'audit.

       Le découpage n'est pas thématique : il suit **ce que les modules convertis
       empruntent encore**. Chaque pièce rend des prêts, et c'est ce qui décide de son
       rang.

       5.e.0 [x] **Les libellés littéraux et la barre d'écran — les trois prêts rendus** —
           fait le 13 octobre 2026. `app.js` passe de **1 192 à 973 lignes**.

           `tr`, `searchInputHtml` et `exportBar` étaient les trois noms que les cinq
           modules de 5.d lisaient sur `window`, faute de pouvoir les atteindre : leurs
           tables et leur état étaient des globales **lexicales** d'`app.js`. Sixième
           fois que cet obstacle décide d'un déplacement, et la dernière de cette forme —
           il ne reste plus de `const` du premier niveau qu'un module doive lire.

           Deux modules : `libelles.ts` (la table de 65 libellés français littéraux et
           `tr`) et `barre.ts` (la recherche, l'export PDF et Excel, l'import de
           classeur, le filtre client). `PORTAIL_RECHERCHE` devient **privé** — personne
           d'autre ne le lisait.

           ── Deux mécanismes de traduction, et ils restent deux ──

           `traductions.fr.ts` traduit des **clés** (`cfg_save`) ; `libelles.ts` traduit
           des **libellés français littéraux** (`"Date d'adoption"`), qui sont à la fois
           la clé et la valeur française. Les réunir demanderait d'inventer une clé pour
           chacun des 65 et de réécrire tous leurs appels : une amélioration, donc un
           changement, donc pas ici. Le rapprochement est un chantier à part.

           ── Une clé en double, trouvée par le compilateur ──

           `'Domaines'` figurait **deux fois** dans la table — une fois en titre de
           section, une fois en colonne —, avec la **même** valeur. Un littéral d'objet
           JavaScript garde la dernière et ne dit rien ; TypeScript refuse le doublon.

           Le retrait ne change donc rien, et le comparateur le **prouve** : il relève
           les clés dans la table d'origine, où le doublon est déjà effondré. Les deux
           côtés comparent 65 libellés.

           ── Les quatre comparateurs qui fabriquaient ces trois noms ──

           `comparer-referentiels`, `-exigences`, `-taxinomie` et `-parametres` les
           **fabriquaient** : `tr` en identité, les deux autres en marqueurs de
           commentaire. C'était juste tant que les deux côtés les lisaient sur `window`.

           Dès que le module converti les importe, la comparaison opposerait le vrai
           balisage à un marqueur — la mesure de mon montage, non du code, pour la
           quatrième fois (5.d.3, 5.d.4, 5.d.6, ici). Les deux bacs chargent donc le même
           `public/app/barre.js`, et ces quatre preuves comparent désormais le **vrai**
           champ de recherche et la **vraie** barre d'export. Elles en sortent plus
           fortes qu'avant.

           ── Un cycle évité, et le vrai couplage nommé ──

           `barre.ts` lisait `closeRefModal` de `referentiels.ts`, qui importe désormais
           `searchInputHtml` d'elle. L'import en retour ferait un cycle que les deux
           survivraient — les noms n'étant lus qu'à l'appel — mais qui dirait faux sur ce
           qui dépend de quoi. Le prêt reste donc dans ce sens-ci, et la vraie cause est
           écrite : la fenêtre d'import et celles des référentiels **partagent la racine
           `cfgModalRoot`**. Elle se dénouera quand cette racine aura son module.

           ── Une divergence assumée : la fenêtre d'impression bloquée ──

           `window.open` rend `null` quand le navigateur bloque les fenêtres, et
           l'original écrivait dedans sans le vérifier — `TypeError`, console, rien à
           l'écran. Le module **lève**, en nommant la cause ; la divergence est le texte,
           et les deux exports sont assertés.

           ── La preuve, et une comparaison qui tenait à la chance ──

           **355 comparaisons** : les 65 libellés dans les trois langues plus une
           quatrième absente du catalogue, les clés qui n'en sont pas, le champ de
           recherche dans ses cinq états — atteints **par les gestes** des deux côtés —,
           la barre d'export sur un intitulé hostile, le balisage de la fenêtre d'import,
           les deux **documents PDF entiers**, et le corps de l'import dans ses deux
           comptes rendus.

           Le second compte rendu a révélé que le premier passait **par hasard** :
           `doImport` pose un `onload` et ne l'attend pas, et je lisais le résultat juste
           après l'appel. Les deux chaînes avaient le même nombre de micro-tâches ; dès
           que l'enveloppe du module en a ajouté une, l'écart est apparu. *Une
           comparaison qui dépend de l'ordre des micro-tâches n'est pas une comparaison.*
           La promesse de chaque lecture est désormais retenue et attendue.

           **Seize contre-essais, seize rouges** — après deux verts qui ont nommé deux
           régimes manquants : une valeur de recherche posée **sans** ouverture (le cas
           d'un écran redessiné sous un champ rempli), et un import qui rend des lignes
           ignorées. Les deux sont entrés dans la preuve.

       5.e.1 [x] **L'écran des comptes — et les écouteurs, que nul balisage ne dit** —
           fait le 13 octobre 2026. `app.js` passe de **973 à 599 lignes**.

           La pièce la plus lourde de 5.e : six onglets, cinq fenêtres, et **quatre gestes
           qui écrivent** — dont l'effacement d'un compte, irréversible et confirmé par le
           mot de passe de celui qui le prononce.

           ── Trois états, et aucun n'a eu à monter sur `window` ──

           `USER_TAB`, `USER_COLLAPSED` et `ALL_MODULES` étaient des `let` du premier
           niveau — des globales **lexicales** — et personne d'autre ne les lisait : ils
           deviennent privés. Troisième fois après `AAC_CFG` (5.d.5) et
           `PORTAIL_RECHERCHE` (5.e.0), et toujours le même critère.

           ── Ce que cette preuve couvre, et qu'aucune autre ne pouvait ──

           `renderUsers` écrit le balisage **puis branche six familles d'écouteurs** :
           `[data-action]`, `[data-presta]`, `[data-topersonnel]`, `[data-modules]`,
           `[data-edit]`, `[data-effacer]`. *Un écouteur manquant laisse un bouton muet,
           et aucun balisage ne le dirait* — c'est la défaillance la plus silencieuse de
           cet écran, et elle n'était éprouvée nulle part.

           Le faux document **relit le balisage qui vient d'être écrit** pour en tirer ses
           éléments : inventer une liste mesurerait mon montage. Et un garde refuse le
           vide — l'onglet « AAC » doit porter les cinq familles de boutons, celui des
           prestataires son sélecteur de rattachement.

           **100 comparaisons** : les six onglets aux deux privilèges — le privilège
           commande cinq boutons et une colonne —, le repli en aller et retour, les quatre
           fenêtres avec **le focus qu'elles posent**, `userRole` et `splitName` sur treize
           comptes bricolés (un nom en un mot, en quatre, aucun nom du tout), et les quatre
           corps de requête.

           ── Ce que la conversion ne corrige pas, et qui est nommé ──

           `submitEditUser` envoie **tous** les champs de la fenêtre, vides compris, et le
           serveur les écrit : un champ que la fenêtre n'aurait pas su relire effacerait la
           valeur enregistrée. C'est *le champ effacé parce qu'il est parti vide*, que la
           suite « parcours » nomme depuis 5.c — et la même famille que le défaut que j'ai
           **introduit puis corrigé** en 5.d.5.

           Il n'est pas corrigé : le corriger changerait ce que la route reçoit. Mais le
           typage le rend visible — les champs facultatifs passent par
           `valeurFacultative`, qui dit en son nom que l'absence et le vide s'y confondent,
           tandis que les champs attendus passent par `valeur`, qui **lève**.

           ── Une distinction assumée entre ouvrir et refermer ──

           La racine des fenêtres absente fait **lever** les cinq `show*`, comme
           l'original. `closeUserModal`, lui, reste permissif : *refermer une fenêtre qui
           n'est pas là n'est pas une erreur, en ouvrir une dans le vide l'est.* C'est le
           choix fait pour `closeRefModal` en 5.d.1, et il est maintenant écrit.

           ── Un contre-essai vert qui disait autre chose qu'un régime manquant ──

           « La recherche non réinitialisée au changement d'onglet » restait **vert**. J'ai
           d'abord cru à un régime absent et posé une valeur avant la bascule : la
           comparaison a alors rendu un écart — sur mon montage.

           La leçon de 5.d.7, revenue dans la mesure : le côté « origine » lit
           `searchInputHtml` sur `window`, posé par le paquet `barre.js` ; le côté
           « nouvelle » l'**importe**, et `utilisateurs.js` en porte donc **sa propre
           copie**. Poser une valeur par la globale touche la copie du sas — celle que
           l'origine rend, et pas celle du module.

           Sur la page il n'y a **qu'une** copie depuis 5.d.7 : le défaut est de la mesure,
           non du produit. Le régime a donc été retiré, la limite est **écrite dans
           l'en-tête du comparateur**, et la preuve est allée là où il n'y a qu'une copie —
           la suite « parcours » a reçu le contrôle « changer d'onglet des comptes remet la
           recherche au repos », contre-essayé en ôtant l'appel.

           *Un comparateur qui oppose un module à des globales ne voit pas par-dessus les
           frontières de paquet. Il faut le savoir avant de lui demander ce qu'il ne peut
           pas dire.*

           ── Et un garde-fou de taille qui a imposé un découpage — le bon ──

           `utilisateurs.ts` faisait **637 lignes**, et la limite du frontend est 600.
           Première fois qu'une limite de taille décide d'un découpage dans ce jalon, et
           le découpage qu'elle impose est juste : `comptes.ts` prend la **forme** d'un
           compte, les deux tables d'onglets et les deux lectures pures — rien qui touche
           au document, à `window` ou à l'API ; `utilisateurs.ts` garde l'écran.

           ── Un « meilleur nom » qui a fait perdre six gestes de couverture ──

           Le relevé des gestes a signalé six noms changés. J'avais écrit
           `const efValider = element('efValider')` — plus lisible, pensais-je, que
           `document.getElementById('efValider').addEventListener(…)` de l'original.

           `relever-gestes.js` nomme la cible d'un écouteur en **remontant la variable
           jusqu'à son `getElementById`**. Avec l'accesseur, il ne pouvait plus la suivre :
           les six gestes sont passés **indécidables**, et la couverture du portail est
           tombée de **66 à 60** — *sans que rien ne soit moins éprouvé*. J'avais échangé
           une mesure contre une ignorance.

           Deux réponses possibles : élargir l'outil pour qu'il connaisse l'accesseur, ou
           garder la source lisible pour lui. La seconde a été retenue — l'outil connaît
           les primitives du document, et lui apprendre les aides d'un module serait une
           dépendance de plus dans le sens où il ne faut pas. Les six cibles gardent donc
           leur `getElementById` à l'assignation, et le refus est **groupé** : une fenêtre
           à qui manque un champ est une fenêtre cassée, pas un champ à traiter à part.

           *Une mesure qui baisse sans que rien ait changé mesure l'outil, non le produit.*

           ── Seize contre-essais, seize rouges ──

           Dont un qui **ne compilait pas** d'abord — « l'écouteur du rattachement
           prestataire non branché » —, donc ne mesurait rien. Réécrit par un sélecteur qui
           ne trouve rien, il rend des écarts. Troisième fois en trois jours.

           Les quinze autres, du plus parlant : le nom et le prénom échangés (15 écarts),
           le compte par onglet faussé (14), la colonne des accès ouverte à un
           non-super-administrateur (12), le rôle « inspecteur » non replié sur « AAC » (7),
           le bouton d'effacement offert sur soi-même, la bascule d'activité offerte sur un
           pair administrateur, le mot de passe de l'opérateur non envoyé à l'effacement,
           l'identifiant modifié envoyé sans sa confirmation, la portée envoyée à la place
           de l'instance, le focus non posé, les cases lues sans leur filtre `:checked`.

       5.e.2 [x] **L'écran du profil — le premier bloc sans aucun état** — fait le
           13 octobre 2026. `app.js` passe de **598 à 453 lignes**.

           Le seul écran où un agent change **ses propres** identifiants : sa photo, son
           nom, sa fonction, son mot de passe.

           ── Aucun état, et c'est la première fois de 5.e ──

           Ce bloc ne portait pas une variable mutable : tout vient de `ME`, que
           `loadMe()` rafraîchit après chaque enregistrement. Il a donc pu être converti
           sans décider où mettre quoi que ce soit — et c'est assez rare dans ce jalon
           pour être noté.

           `ROLE_LABELS` part avec lui (un `const` lexical que seul cet écran lisait), et
           `saveProfile` devient **privée** : seul nom que ce bloc retire de la surface,
           ses cinq appelants étant partis avec elle.

           ── Huit champs de `ME.user` qui n'avaient pas de type ──

           `email`, `nom`, `prenom`, `telephone`, `fonction`, `active`, les deux dates,
           le rattachement prestataire et le bloc `extra`. La route `/api/me` les rendait
           depuis toujours ; le type ne les disait pas, parce qu'aucun module converti ne
           les avait encore lus. Ils sont déclarés dans `etat.ts`, chez le propriétaire de
           l'état — une forme déclarée deux fois est une forme qui finit par diverger.

           ── Les deux sections facultatives, et leurs deux branches ──

           `pfExtraSection` rend une carte **active** ou **grisée** selon le rôle, et la
           branche change six choses : la classe de la carte, la phrase de réserve,
           l'attribut `disabled` de chaque champ, et la présence du bouton
           d'enregistrement. Deux gardes exigent que le balisage comparé porte les deux —
           sans quoi la moitié de la fonction ne serait éprouvée nulle part, ce qui est
           arrivé à `circuitHtml` en 5.d.3.

           ── Une divergence invisible dans un navigateur, dont la preuve dépendait ──

           L'original écrit `reader.onload = () => saveProfile({…})`, qui **rend** la
           promesse de l'enregistrement. Le type de `onload` ne laisse rien rendre : le
           module l'écarte par `void`. Rien ne lit cette valeur — `FileReader` l'ignore —,
           donc le produit est intact.

           Mais la preuve, elle, **retenait cette promesse** pour savoir quand la requête
           était partie. Du côté converti elle n'existait plus, et la lecture arrivait
           avant la requête : deux écarts, qui disaient ma mesure et non le code. Le
           comparateur vide désormais la file des micro-tâches des deux côtés. *Une
           comparaison qui dépend de l'ordre des micro-tâches n'est pas une comparaison* —
           deuxième fois en deux pièces, et la cause est la même : un geste qui pose un
           `onload` que personne n'attend.

           ── Ce qui n'est pas comparé, et c'est dit ──

           `removeProfilePhoto` passe par la confirmation du socle, qui bâtit un dialogue
           dans le document et attend un clic. Un faux document ne le résoudrait pas, et
           le remplacer d'un seul côté mesurerait le montage. La suite « parcours » le
           couvre (5.c.14), et le corps qu'il envoie est celui de `saveProfile` — la même
           fonction que les quatre gestes comparés.

           ── La preuve ──

           **60 comparaisons** : les huit rôles — dont un inconnu, pour le repli du
           libellé —, avec et sans photo, un nom hostile aux cinq caractères, un compte
           inactif, un compte sans nom, un nom composé seul, un compte sans dates, les
           deux sections renseignées puis vides, un rattachement vers un prestataire
           absent, les référentiels manquants, `pfExtraSection` appelée directement en
           trois jeux, les **quatre corps de requête**, et les **quatre issues** du
           changement de mot de passe — ancien vide, confirmation discordante, politique
           refusée, succès — dont les trois champs que le succès doit vider.

           **Dix-huit contre-essais, dix-huit rouges.** Deux ont d'abord été écrits sur un
           motif absent ou trouvé deux fois, donc ne mesuraient rien : réécrits, ils
           mordent. Les plus parlants : la section grisée qui garde son bouton (19 écarts),
           les champs d'une section grisée restés actifs (19), la photo non remplacée par
           les initiales (18), les initiales prises à l'envers (15), la session non
           rechargée après l'enregistrement (12), la section des prestataires ouverte aux
           indépendants (12).

       5.e.3 [x] **L'accueil et le journal d'audit — et la moitié d'une fonction que la
           suite du navigateur n'atteint pas** — fait le 13 octobre 2026. `app.js` passe
           de **452 à 278 lignes**.

           Deux écrans en une pièce : l'accueil, que **tout le monde** voit, et le journal
           d'audit, le plus court du portail.

           ── La carte éteinte, éprouvée nulle part ──

           Un module fermé au compte s'affiche en gris, porte un `aria-disabled`, et son
           clic dit pourquoi au lieu de mener nulle part. Trois états le commandent : le
           rôle de super-administrateur ouvre tout ; une liste `modules` **absente** ouvre
           tout aussi — c'était l'état de l'application avant que ce champ n'existe ; une
           liste renseignée filtre.

           Le jeu d'essai de « parcours » n'ouvre qu'un compte de super-administrateur :
           **cette moitié de `card` n'était éprouvée nulle part**. Le comparateur la
           fabrique en cinq régimes — liste partielle, vide, absente, code inconnu, valeur
           qui n'est pas un tableau — et une garde exige que le balisage comparé porte les
           **deux** sortes de cartes. C'est la troisième fois qu'une garde de ce genre
           trouve une branche sans preuve, après `circuitHtml` (5.d.3) et le cadre de la
           photo (5.e.2).

           ── Une requête pour rien, et ce que sa mesure a appris ──

           `renderHome` demandait `/api/stats`, en lisait la réponse, et **ne s'en servait
           pas** : la route parcourt tous les comptes du serveur à chaque ouverture du
           portail. La conversion ne la retire pas — ce serait changer ce que la page
           fait —, et la comparaison des routes lues la fixe.

           J'avais écrit cela dans l'en-tête du comparateur **avant** de le vérifier, et le
           contre-essai m'a corrigé : retirer la **lecture** de la réponse ne rend aucun
           écart. Il fallait retirer l'**appel**, ce qui en rend quinze. La phrase était
           juste, le contre-essai visait à côté — et un contre-essai qui vise à côté laisse
           croire qu'on a prouvé ce qu'on a seulement affirmé.

           C'est aussi la mesure de ce que cette requête est morte : seule sa présence
           compte, rien de ce qu'elle rapporte.

           ── `PRIO_COLORS` revient chez lui, et le prêt change de raison ──

           Prêté par le sas des icônes depuis 5.d.5 **pour la carte du portail**, il est
           désormais importé par ce module. `app.js` ne le lit plus. Le sas continue
           pourtant de le publier — pour les comparateurs, qui font tourner les versions
           d'origine. Le prêt n'est donc pas refermé : il a changé de raison, et sa raison
           a l'échéance inscrite plus haut.

           ── Un acte posé puis défait, sur deux noms voisins ──

           Le premier jet du sas publiait `OASIS_FULLNAME_HTML`, et son commentaire disait
           le rendre « à sa place ». C'était faux dans les deux sens : un `const` du
           premier niveau n'est **pas** sur `window`, donc le publier *ajoutait* à la
           surface — ce qu'un sas n'a pas à faire —, et je le confondais avec
           `OASIS_LOGO_IMG`, qui lui **a dû** monter sur `window` en 5.c parce
           qu'`app-demarrage` le lit.

           Deux noms voisins, deux situations contraires. Le critère reste celui de 5.b :
           **ce qu'un autre fichier doit atteindre**. Les quatre globales lexicales de cet
           écran — `MODULES_VIEW`, `COULEURS_MODULE`, `THEMES_ORDER`,
           `OASIS_FULLNAME_HTML` — restent donc privées, et le sas ne pose que deux noms.

           ── Une protection ajoutée, et pourquoi elle n'est pas un changement ──

           `lireVueRetenue` entoure l'accès au stockage d'un `try`. L'original ne s'en
           protégeait pas : dans un script classique, une levée en navigation privée
           arrêtait `app.js` à cette ligne. Ici elle arrêterait **le paquet entier du
           portail**, chargé d'un seul fichier depuis 5.d.7. La portée du dégât a changé,
           donc la protection n'est pas une amélioration gratuite : c'est la même garantie
           qu'avant, dans un empaquetage différent.

           ── La preuve ──

           **87 comparaisons** : sept régimes de compte × deux présentations, les trois
           langues plus une absente, huit régimes de catalogue — vide, tout désactivé, un
           seul thème, sans le thème sans en-tête, un thème inconnu, renversé, un module
           hostile et sans teinte —, la bascule de présentation quatre fois dont un mode
           inconnu et une fois sans sa boîte dans le document, les **cinq issues du clic**
           d'une carte, et six états du journal d'audit avec son bouton de vérification.

           **Vingt et un contre-essais, vingt et un rouges**, après trois qui ne
           compilaient pas et un qui visait à côté. Les plus parlants : l'ordre du
           catalogue remplacé par l'ordre alphabétique (42 écarts), l'en-tête rendu au
           thème de la surveillance (24), la teinte propre au module ignorée (24), la
           requête retirée (15).

       5.e.4 [x] **`public/js/` n'existe plus — le portail est entièrement en
           TypeScript** — fait le 13 octobre 2026.

           Le téléphone (vingt-cinq indicatifs) et les quatre aides du portail —
           `escArg`, `fmtDate`, `reglesMotDePasse`, `loadRefs` — passent dans
           `telephone.ts` et `outils.ts`. `public/js/app.js` est supprimé du dépôt, et
           avec lui le dernier fichier de `public/js/`.

           **1 192 lignes de JavaScript devenues 0** en cinq pièces, du 13 octobre.

           ── Trois noms qui ne sont pas convertis, mais **retirés** ──

           `app.js` définissait aussi `api`, `esc` et `showToast`, et les trois étaient
           des **doublons** de ceux du socle :

           · `esc(s)` **était** `oasisEsc(s)` — la fonction du socle, qu'il écrasait sur
             `window` en se chargeant après lui ;
           · `showToast` était **le même code**, à la ligne près ;
           · `api` ajoutait `X-OASIS-Request` et ramenait à la connexion sur 401 — deux
             gestes déjà ailleurs : l'enveloppe du socle pose cet en-tête sur **tout**
             appel (contre-essayé en 5.c, où le retirer d'`app.js` ne changeait rien) et
             le retour est `sessionPerdue`.

           `window.api` et `window.showToast` portaient donc **deux fonctions**, ce que le
           garde-fou « aucune page ne charge deux définitions du même nom global » nommait
           depuis le 8 octobre 2026 — trouvé **par le compilateur** en déclarant la
           seconde, et par aucun contrôle. Les deux noms n'en portent plus qu'une.

           ── Un tri qu'on ne peut pas prouver, et qui le dit maintenant ──

           `splitPhone` trie les indicatifs correspondants par longueur décroissante, pour
           prendre le plus précis. J'avais écrit que c'était « la règle qu'on éprouve ».

           Deux contre-essais — tri inversé, tri retiré — sont restés **verts** :
           **aucun des vingt-cinq indicatifs n'est préfixe d'un autre**, donc le filtre
           n'en rend jamais deux et le tri ne décide de rien. *On ne peut pas prouver un
           tri que les données rendent sans objet.*

           Il est conservé — le retirer serait changer en convertissant, et la règle
           redeviendra vraie le jour où un indicatif court paraîtra. Une garde le dira :
           elle refuse si un indicatif devient préfixe d'un autre, **ou** si la table
           change de taille, pour qu'on écrive le régime au lieu de croire qu'il existe.

           Cette garde a elle-même échoué deux fois avant de mordre :

           · **elle lisait la table d'origine**, figée dans `git` — une garde qui
             surveille un fichier immuable ne garde rien. Elle lit la table vivante ;
           · puis mon contre-essai **ne modifiait rien**, le motif cherché n'existant pas
             dans le fichier (les indicatifs y vont deux par ligne). Troisième fois en
             trois jours qu'un contre-essai ne mesure rien, et toujours la même cause :
             avoir supposé le motif au lieu de le compter.

           ── Les cinq comparateurs qui fabriquaient ces noms ──

           `comparer-configuration`, `-barre`, `-utilisateurs`, `-profil` et `-accueil`
           **fabriquaient** `fmtDate`, `reglesMotDePasse`, `loadRefs` et les deux
           fonctions du téléphone. Cinquième fois que ce piège se présente (5.d.3, 5.d.4,
           5.d.6, 5.e.0, ici) : les deux bacs chargent désormais le même
           `public/app/outils.js`.

           Et le compteur d'appels de `loadRefs` a cédé la place à la **route lue** : le
           faux n'existe plus, le vrai fait un appel, et c'est l'appel qui se compare.
           Plus proche de ce que la page fait, et ne dépendant plus d'un compteur à moi.

           ── Une duplication nommée, et non corrigée ──

           `escArg` n'a **aucun lecteur** : `exigences.ts` et `instances.ts` en portent
           chacun une copie privée, et leurs commentaires disent d'où elle vient. Trois
           exemplaires du même calcul. Les réunir est une amélioration, donc un
           changement, donc pas ici — mais la copie n'a plus d'excuse : l'original était
           hors d'atteinte, celui-ci s'importe.

           ── La preuve ──

           **432 comparaisons** : les 25 indicatifs × quatre formes de saisie × trois
           langues, onze saisies qui n'en sont pas (un `+` inconnu, un vide, des espaces,
           `null`, `0`), cinq fenêtres de téléphone, cinq recompositions, `escArg` sur
           huit valeurs, `reglesMotDePasse` sur huit formes de détail, `fmtDate` sur huit
           dates dont deux impossibles, la route des référentiels et `REFS` posé, la levée
           sur un champ absent assertée des deux côtés, et les deux gardes.

           **Vingt contre-essais, vingt rouges** — après deux verts qui ont nommé le tri
           inatteignable et un qui ne compilait pas. Le plus parlant : le numéro non
           détaché de son indicatif, **309 écarts**.

           ── Les douze comparateurs, une dernière fois ensemble ──

           **5 169 comparaisons, aucune différence.** C'est le dernier état où ils tournent
           tous : la décision inscrite plus haut les fait pièces d'archive, et sa mise en
           œuvre est la suite immédiate (5.e.5) — un commit à part, pour que celui-ci reste
           vérifiable seul.

           *Le compte écrit ici disait d'abord 5 168. Les douze chiffres de ce document
           — 2 820, 640, 84, 243, 22, 142, 184, 355, 100, 60, 87, 432 — font 5 169, et
           les douze passages rejoués sur ce commit le 13 octobre 2026 les confirment un
           à un. L'erreur était dans l'addition, non dans la mesure ; elle est corrigée
           par un relevé, non par un calcul refait.*

       5.e.5 [x] **La dépose du pont — les sas cessent de publier ce que rien ne lit, et
           les comparateurs deviennent des pièces d'archive** — fait le 13 octobre 2026.

           Mise en œuvre de la décision de la maîtrise d'ouvrage inscrite plus haut.
           Commit à part, pour que 5.e.4 reste vérifiable seul.

           **135 noms publiés deviennent 72. Trois sas sur dix-huit disparaissent.**

           ── Ce que mesure l'outil, et pourquoi il a fallu l'écrire trois fois ──

           `scripts/relever-surface.js` relève ce qu'un sas publie et **qui le lit**. Il
           classe chaque lecteur par sa sorte, et les sortes ne valent pas la même
           chose :

           | Sorte | Ce que c'est | Impose la publication ? |
           |---|---|---|
           | **geste** | le nom est appelé depuis une chaîne qui devient du balisage (`onclick`) | **oui** — et c'est le seul lecteur qu'aucun compilateur ne voit |
           | **hors-paquet** | un autre paquet du même document lit `window.<nom>` | **oui** |
           | **intra** | le paquet qui publie se relit lui-même à travers `window` | **oui**, tant que la dette est là |
           | **essai** | seul un contrôle ou un comparateur le lit | **non** |

           **Les deux premières écritures de cet outil étaient fausses, et la seconde
           dangereusement.**

           La première comptait comme lecteur tout fichier « hors du paquet » qui
           mentionnait le nom : `icon` paraissait lu quarante-deux fois et `t` cent
           cinquante-huit. C'étaient des **homonymes** — les écrans de module ont leur
           propre `icon` et leur propre `t`, et aucun ne charge le moindre `/app/*.js`.
           Un nom global ne se lit que dans le document qui le porte ; le relevé part
           donc des pages HTML et suit les balises `<script>` jusqu'aux sources.

           La seconde n'avait pas la sorte **intra**, et déclarait muets **dix-sept
           noms que le portail se relit sur `window`** : `window.renderConfig()` appelé
           par huit de ses fichiers, `window.onLangChange()` par `applyLang` dans le sas
           lui-même, les cinq vues que `demarrage.ts` appelle ainsi. Les retirer n'aurait
           produit **aucune erreur de compilation** et aurait rendu huit écrans inertes
           au clic.

           ── Et une troisième faute, celle-là trouvée par un filet et non par l'outil ──

           Après la correction, deux noms restaient faussement muets : **`exportPdf` et
           `exportPdfActivites`**. `exportBar` écrit `onclick="${pdf}"` — le gestionnaire
           est **assemblé en deux temps**, et son attribut ne porte qu'une interpolation.
           Le relevé, qui ne lisait que les attributs `on…=`, ne voyait rien. Les
           retirer aurait rendu inertes les boutons « Exporter PDF » de onze
           référentiels et de la taxinomie, **sans une ligne de console**.

           Ce qui l'a trouvé n'est pas une relecture : c'est un `grep` grossier de chacun
           des soixante-trois noms dans tout le dépôt, posé comme filet sous l'outil. Il
           a rendu cinq signalements — trois faux (`class="group-icon"` n'appelle pas
           `icon`, `<tr>` n'appelle pas `tr`, `getElementById('userRole')` nomme un
           élément) et deux vrais. *Un filet grossier sous une mesure fine n'est pas une
           redondance.*

           Le critère est désormais : **le nom suivi d'une parenthèse dans une chaîne**.
           Du code écrit en texte ne peut être évalué que dans la portée globale, quel
           que soit le chemin par lequel il atteint le balisage.

           ── Trois accords indépendants, et c'est ce qui autorise le retrait ──

           1. **L'inventaire des gestes** (`relever-gestes.js`, écrit en 5.c pour une
              tout autre fin) nomme 84 gestes du portail. Les 84 sont dans l'ensemble
              « lu » du relevé de surface : zéro écart entre deux mesures écrites
              séparément, à six jours d'intervalle.
           2. **Le filet `grep`** ci-dessus, qui a corrigé la mesure.
           3. **La campagne**, et la suite « parcours » en particulier, qui exerce 66 des
              84 gestes dans un navigateur.

           ── Une dette qui n'en était pas une ──

           `PRIO_COLORS` comptait parmi les dix-sept lectures **intra** : `accueil.ts`
           lisait `window.PRIO_COLORS[…]`. Or le même fichier **importait déjà**
           `PRIO_COLORS` d'`./icones`, sans s'en servir — un import mort que seul
           `tsc --noUnusedLocals`, lancé pour vérifier que les déclarations retirées ne
           laissaient rien derrière, a nommé. Les deux désignent le même objet : un
           paquet, un module, une table. La ligne lit désormais l'import, le prêt de
           5.d.5 est rendu, et `globales/icons.ts` n'a plus rien à publier.

           Les seize autres dettes sont réelles et restent nommées : ces fichiers
           **pourraient** importer ce qu'ils appellent, et la publication tombera avec
           elles.

           ── Ce qui part, et ce qui reste ──

           | Sas | Publiait | Publie | Déposés |
           |---|---|---|---|
           | `schemas.ts` | 11 | — | le fichier est supprimé |
           | `outils.ts` | 7 | — | le fichier est supprimé |
           | `icons.ts` | 4 | — | le fichier est supprimé |
           | `portail-instances.ts` | 12 | 4 | les trois `const` lexicaux et cinq fonctions |
           | `utilisateurs.ts` | 13 | 6 | `userRole`, `splitName`, et les quatre fenêtres |
           | `barre.ts` | 14 | 9 | les trois prêts de 5.e.0, `pdfWindow`, `filterScope` |
           | `organigramme.ts` | 15 | 10 | les cinq prêts rendus en 5.d.4 et 5.d.6 |
           | `parametres.ts` | 11 | 6 | les quatre sous-vues et `cameraIcon` |
           | `referentiels.ts`, `exigences.ts`, `taxinomie.ts`, `profil.ts`, `app-demarrage.ts` | 8+7+4+7+6 | 7+6+2+6+5 | une sous-vue ou un nom sans lecteur chacun |

           Les déclarations `interface Window` partent avec les publications : *un
           `interface Window` qui nomme un nom que rien ne pose est une affirmation
           fausse sur le monde*, et c'est le défaut même que la suite « frontend » existe
           pour empêcher (`window.dtPriv`, `window.ICONS`). Quatre blocs `declare global`
           entiers disparaissent — `libelles.ts`, `outils.ts`, `telephone.ts`, et celui
           du sas des schémas avec son fichier.

           ── Un nom retiré pour une seconde raison ──

           `userRole` entrait en collision avec le balisage : la page porte un
           `<div id="userRole">`, et **un élément nommé se pose lui aussi sur `window`**.
           Le sas écrasait cette référence par la fonction. Rien n'en dépendait ; deux
           choses sous un même nom au même endroit ne se gardent pas.

           ── Un contrôle d'essai qui tenait un nom en vie ──

           La suite « parcours » appelait `window.planBackToPortal()` pour éprouver la
           sortie d'un module. Elle n'aurait pas dû : **un module ne connaît pas ce
           nom.** Il vit dans un cadre et sort en adressant `oasis:back-portal` à sa
           fenêtre parente. Le contrôle prouvait que la fonction marche, non que le
           chemin que la page emprunte marche. Il part désormais du message —
           contre-essayé en changeant le type d'un caractère : rouge — et c'est cela qui
           a permis de retirer le nom.

           **C'est la sixième fois qu'un montage de preuve se mesurait lui-même**, et la
           première où c'est la *surface de l'application* qu'il maintenait en vie.

           ── Ce qui défaille maintenant si un nom disparaît ──

           Deux contrôles neufs dans `tests/smoke/frontend.smoke.js`, et il faut les
           deux :

           · **`la surface du portail est conforme au relevé`** — les 81 noms que
             `/app/portail.js` ajoute à `window`, mesurés dans un navigateur sur une page
             vierge, figés dans `tests/smoke/surface-portail.json`. 72 viennent des sas,
             9 sont l'état partagé que `etat.ts` pose depuis le module. Un nom qui
             disparaît casse un `onclick` **en silence** : c'est ce contrôle qui le dit.
           · **`aucun sas du portail ne publie un nom que la page ne lit pas`** — le
             relevé statique, qui empêche la surface de se remettre à grossir.

           Les deux sont **complémentaires et ni l'un ni l'autre suffisant** : le premier
           gèlerait aussi bien soixante-trois noms morts ; le second ne voit pas un nom
           qui *part*. Contre-essayés tous les deux — une publication morte ajoutée
           (les deux rougissent), une publication vivante retirée (seul le relevé figé
           rougit), et le relevé rendu incapable de lire `SORTIE_SAS` (le contrôle
           rapporte le refus au lieu de passer).

           La mesure du portail diffère d'une chose de celle du socle : **le portail
           démarre**. On pose `__oasisSessionPerdue` avant de charger quoi que ce soit —
           le drapeau par lequel le socle s'interdit de revenir deux fois à la connexion
           —, et la mesure n'a ainsi aucune session à ouvrir.

           ── Les quatorze pièces d'archive ──

           Chacune porte en tête le commit où elle a tourné vert pour la dernière fois,
           son nombre de comparaisons, ce qui prend le relais, et la commande pour la
           rejouer sur ce commit. Les douze refusent de s'exécuter — `exit(2)`, le même
           refus que la suite « taille » exige d'elles depuis 5.b.

           Deux s'étaient archivées **elles-mêmes**, avant toute décision :
           `comparer-portail.js` depuis 5.c et `comparer-socle.js` depuis la dernière
           conversion du socle, leur terme de comparaison ayant disparu avec le fichier
           qu'il mesurait. C'est la démonstration, faite avant la décision, de ce que la
           décision généralise.

           ── Un défaut trouvé en chemin, et **non corrigé ici** ──

           En vérifiant par quel chemin un module revient au portail : **MESURES et RAMP
           envoient `oasis:back-to-portal`, et l'hôte écoute `oasis:back-portal`** —
           `mes-app.js:505` et `ramp-app.js:1228` contre `modules-hote.ts:184`. Rien
           n'écoute ce type ; le message part et tombe, car un `postMessage` sans
           destinataire **ne lève pas**.

           *J'ai écrit ici que « leur bouton Retour au portail ne fait donc rien », et
           c'était faux — corrigé en 5.e.6, après mesure dans un navigateur. La
           conclusion avait été tirée du code sans ouvrir la page.*

           Corrigé en 5.e.6, avec les deux contrôles qui l'auraient dit.

       5.e.6 [x] **Le message qui tombait, et les deux contrôles qui n'existaient pas** —
           fait le 13 octobre 2026.

           Correction du défaut relevé en 5.e.5, et de ce que j'en avais dit.

           ── Ce que la mesure a démenti ──

           J'avais annoncé « le premier défaut visible par un utilisateur ». Mesuré dans
           un navigateur, sur les trois modules ouverts au compte : **`.btn-back-portal`
           est à 0, `.oasis-back-btn` à 1.** Le bouton de MESURES et de RAMP **n'est pas
           là.** `module-chrome.js` remplace le contenu de `.sidebar-header` par la marque
           OASIS, et un `MutationObserver` le refait à chaque rendu du module — le shell
           étant redessiné à chaque navigation, la chance de cliquer sur ce bouton est
           nulle.

           `mesRetourPortail` et `rampRetourPortail` étaient donc du **code mort portant
           un nom de message faux**, et non un bouton cassé. La différence n'est pas de
           détail : l'une se corrige, l'autre s'enlève, et surtout *ce n'était pas visible
           par un utilisateur*. Le défaut réel est d'une autre nature : deux fonctions et
           leur balisage que personne ne pouvait atteindre, et que rien ne disait.

           **Troisième fois en deux jours qu'une conclusion tirée du code seul s'est
           trouvée fausse à l'ouverture de la page** — après les deux écritures du relevé
           de surface. Le code dit ce qu'il est écrit ; il ne dit pas ce qui survit au
           rendu.

           ── Ce qui est corrigé ──

           Les deux envois prennent le nom que l'hôte écoute. Le code reste mort tant que
           la coquille des modules n'est pas reprise — c'est leur suite n° 0 —, mais un
           code mort qui mentirait au réveil est pire qu'un code mort.

           **Et cinq autres messages tombaient dans le vide**, relevés par le même
           contrôle : `mes:unauthenticated`, `pl:unauthenticated`, `exec:unauthenticated`,
           `ramp:unauthenticated`, `pr:unauthenticated`. Vestiges d'avant que l'enveloppe
           du socle ne reprenne le 401 à son compte — elle ramène la **fenêtre entière** à
           la connexion, ce qu'une redirection locale dans un cadre ne ferait pas. Les cinq
           sont retirés, le jet qui arrête le montage conservé.

           **Sept types envoyés sur douze n'avaient aucun écouteur.**

           ── Les deux contrôles, et ce que chacun voit ──

           · **`aucun module n'adresse au portail un message que rien n'écoute`** (suite
             « taille », statique). Un écran de module ne partage **rien** avec le
             portail : les six pages de module ne chargent aucun `/app/*.js`, et
             `postMessage` est la seule voie. Le contrôle relève les types envoyés et les
             types écoutés — **lus dans le code de l'écouteur**, égalités `data.type === …`
             et motifs `endsWith(…)`, non tenus dans une liste qui aurait divergé. Si
             aucun écouteur ne se lit, il **refuse** : un dépôt sans écouteur et un relevé
             aveugle se ressemblent.

             Il dit l'un et pas l'autre, et il faut le savoir : un **écouteur sans
             émetteur** n'est pas refusé. C'est l'erreur bénigne des deux, et l'exiger
             interdirait d'écrire l'hôte avant le module.

             Contre-essayé trois fois : le mauvais nom remis (rouge, avec le fichier et la
             ligne), un `:unauthenticated` remis (rouge), et l'écouteur réécrit de façon
             que le relevé ne le lise plus (rouge, par le refus).

           · **`le bouton « Retour au portail » du cadre ramène à l'accueil`** (suite
             « parcours », dans un navigateur). Il part du **clic**, non du message : le
             bouton que le socle pose dans la barre du module, `backToPortal()`, le
             `postMessage`, `brancherMessages()` qui l'écoute, et le plein écran défait.

             Le contrôle voisin — celui de 5.e.5 — part du message et n'éprouve que
             l'hôte. **Aucun n'éprouvait le côté socle**, et c'est ce trou qui a laissé
             passer un nom de message pendant des semaines.

             Contre-essayé en changeant d'un caractère le type qu'envoie `chrome.ts` :
             le contrôle du clic rougit, celui du message reste vert — et **le contrôle
             statique rougit aussi**, en nommant `frontend/socle/chrome.ts:235`. Les deux
             neufs mordent donc sur un nom faux, et c'est tant mieux ; mais ils ne mordent
             pas sur les mêmes défauts. Le statique ne voit que des chaînes : un bouton
             que le shell n'affiche plus, un observateur qui l'efface, un écouteur jamais
             atteint le laissent vert. *C'est précisément le défaut qu'il a fallu un
             navigateur pour établir ici — le bouton de MESURES n'est pas là, et aucune
             chaîne ne le dit.*

       5.e.7 [x] **La construction ne produit plus que ce qu'une page charge** — fait le
           14 octobre 2026.

           Conséquence directe de 5.e.5, et mesurée parce qu'elle avait été annoncée.

           **4 484 Ko en 38 fichiers deviennent 1 224 Ko en 8.** Trois mégaoctets et trente
           fichiers écrits à chaque construction, servis par `express.static`, embarqués
           dans l'image — et chargés par **aucune balise**.

           ── Pourquoi ils étaient là, et pourquoi personne ne l'a vu ──

           La construction écrivait **tout** fichier de `globales/` et de `pages/` comme un
           paquet autonome. C'était juste tant que la page les chargeait un à un. Depuis que
           le portail tient en un seul paquet (5.d.7), ses quinze sas n'avaient plus qu'un
           lecteur : les comparateurs, qui chargeaient `public/app/<nom>.js` pour opposer
           l'original au converti. La décision qui en a fait des pièces d'archive (5.e.5) a
           laissé ces quinze paquets sans emploi, et le rapport de 5.e.5 les a comptés.

           Rien ne l'avait dit avant, et c'est le point : *l'écart entre ce qui est construit
           et ce qui est chargé n'était regardé par aucun garde-fou.* Les deux étaient tenus
           séparément — la campagne vérifie que chaque balise est servie, et personne ne
           vérifiait l'inverse.

           ── Trois situations, déduites des pages et non déclarées ──

           | Situation | Ce que fait la construction |
           |---|---|
           | une balise `<script>` le charge | **construit** : c'est un point d'entrée |
           | un point d'entrée l'importe | **non construit à part**, et nommé dans la sortie |
           | ni l'un ni l'autre | **refus**, en le nommant |

           Le refus est le cœur du garde-fou, et non une précaution. Un sas orphelin est du
           code que *rien* n'atteint : ni la page, ni un autre paquet. Le sauter en silence,
           c'est écrire un fichier qui ne sert à rien et ne jamais le savoir — ce qui vient
           d'arriver, en plus discret.

           Et le construire à part quand un paquet chargé l'importe déjà ne serait pas
           seulement du poids : **ce serait une seconde copie de son état de module**, le
           défaut exact que 5.d.7 a corrigé après qu'un contrôle écrit pour autre chose
           l'eut nommé.

           ── La symétrie, qui couvre l'autre moitié du défaut ──

           Un second refus va de la page vers la source : **une balise qui demande un paquet
           que rien ne produit.** Un `<script src="/app/schemas.js">` laissé après la
           suppression du sas rend un **404 silencieux** — la page se charge, le script
           manque, et la moitié de l'écran ne répond plus sans une ligne d'erreur. La
           campagne le dit déjà, mais après coup, un serveur démarré ; ici c'est dit avant
           de construire quoi que ce soit.

           La vérification ne porte que sur les répertoires que cette construction écrit :
           `public/modules/<module>/js/*.js` est du JavaScript non converti, servi tel quel.

           ── Un écran est nommé, non refusé, et c'est délibéré ──

           Un écran en React dont aucune page ne charge le `main.js` est **construit quand
           même**, et la sortie le dit. La raison est pratique : un écran en cours de
           conversion existe légitimement avant que sa page ne pointe sur lui, et un refus
           gênerait le travail sans rien protéger. Un sas n'a pas cette excuse — il n'existe
           que pour être chargé ou importé.

           Deux règles pour deux objets, chacune justifiée par ce qui s'est produit : le
           poids mort venait des sas, et un écran orphelin ne s'est jamais vu.

           ── Contre-essais ──

           Trois, trois fois le comportement attendu :

           · un `globales/orphelin.ts` ajouté : la construction s'arrête en le nommant, avec
             le chemin qu'il aurait servi ;
           · une balise `/app/schemas.js` remise dans `index.html` : la construction
             s'arrête en la nommant ;
           · la balise de l'écran DROITS retirée de sa page : l'écran est **nommé et
             construit**, la construction se poursuit — ce qui est la règle écrite.

           **1 001 contrôles, code de sortie 0**, et la campagne construit avant d'éprouver :
           un refus de construction la fait échouer entière, ce qui est la place juste pour
           ces deux gardes.

       5.e.8 [x] **Le contrat du socle avec le shell des modules — écrit, et gardé des
           deux côtés** — fait le 14 octobre 2026.

           Il existait depuis le premier jour, **nulle part écrit et par rien vérifié**.
           Il a coûté deux boutons morts, et c'est 5.e.6 qui l'a mis au jour.

           ── Ce que le socle exige, et ce qu'il interdit ──

           `module-chrome.js` décore le shell de chaque module. Trois ancres :

           | Ancre | Ce que le socle en fait | Si elle manque |
           |---|---|---|
           | `.sidebar-header` | il en **remplace le contenu** par la marque OASIS | pas de marque |
           | `.btn-logout` | il le **remplace** par « Retour au portail » | **pas de retour au portail** |
           | `.header-left` | il y pose les super-menus et la zone d'actions | pas de super-menus |

           La deuxième est la conséquente : **un module qui cesserait de rendre son bouton
           de déconnexion perdrait le seul chemin vers le portail**, sans une erreur. Le
           bouton de déconnexion d'un module n'est donc pas un geste, c'est une *ancre* —
           et son `onclick` est, à dessein, inatteignable. Le chrome l'annonçait depuis
           5.b (« le bouton Retour au portail, à la place de Déconnexion ») ; ce qu'il ne
           disait pas, c'est que la page doit le rendre pour l'obtenir.

           Et ce que le socle interdit : rendre quoi que ce soit dans `.sidebar-header`,
           et nommer un bouton de retour au portail. MESURES et RAMP faisaient les deux.
           Les deux balisages et les deux fonctions (`mesRetourPortail`,
           `rampRetourPortail`, et leurs publications sur `window`) sont retirés.

           ── Deux contrôles, et le premier ne peut pas voir le défaut qui l'a motivé ──

           · **Dans un navigateur** (suite « frontend »), page de module par page de
             module — les six, là où la suite « parcours » n'en exerce qu'une :
             `.oasis-back-btn` présent, `.btn-back-portal` absent. Il mesure le
             **résultat**, non le mécanisme, et ne sait donc rien de la façon dont le
             shell est écrit.

             Contre-essayé en renommant `.btn-logout` dans RAMP : rouge, et le relevé dit
             `{"socle":0,"propre":0,"ancre":0}` — l'ancre manquante et le retour perdu
             dans la même ligne. *C'est le contrôle qui rend la deuxième ligne du contrat
             tenable.*

           · **De source** (suite « taille ») : aucun écran de module ne nomme
             `btn-back-portal`.

             Il existe parce que le premier **ne mord pas** sur le cas qui a tout
             déclenché. Contre-essai : un `.btn-back-portal` remis **dans**
             `.sidebar-header` laisse le contrôle du navigateur **vert** — le socle vide
             ce conteneur avant la mesure, et le bouton n'est dans aucun DOM observable.
             *Un contrôle du DOM ne peut pas voir un balisage que le DOM n'a jamais
             porté.* Le même bouton placé hors du conteneur est, lui, dénoncé.

             Le garde de source, contre-essayé sur ce même cas invisible : rouge, en
             nommant le fichier.

           Ni l'un ni l'autre suffisant, et pour la raison exacte qui en demande deux à la
           surface du portail (5.e.5) : l'un voit un bouton vivant rendu ailleurs, l'autre
           un balisage mort. Aucun des deux ne voit les deux.

           ── Un contre-essai que je n'avais pas prévu ──

           Ma première rédaction du commentaire expliquant le vide de `.sidebar-header`
           était un commentaire **HTML, posé dans un littéral de gabarit**, et il portait
           des accents graves. Les deux écrans ont cessé de se charger.

           Le contrôle neuf l'a dit dans la seconde, et il l'a dit juste :
           `{"socle":0,"propre":0,"ancre":0}` sur **exactement** les deux pages que je
           venais de toucher. Un contrôle qui attrape une faute commise en l'écrivant est
           la meilleure épreuve qu'il puisse passer.

       5.e.9 [x] **Les seize dettes de `window` rendues — 72 noms de surface deviennent
           61** — fait le 14 octobre 2026.

           Le relevé de 5.e.5 avait nommé dix-sept lectures que le portail faisait **sur
           lui-même** à travers `window` : la navigation, les cinq vues, le redessin de la
           configuration lu par huit fichiers, la langue courante, la session rechargée.
           Aucune n'était une interface ; toutes étaient l'empreinte de l'ordre dans lequel
           les fichiers avaient été écrits. L'une s'est révélée n'être qu'un import oublié
           (`PRIO_COLORS`, rendue le 13 octobre) ; les seize autres sont rendues ici.

           | Dette | Lecteurs | Ce qui la remplace |
           |---|---|---|
           | `renderConfig` | **huit** fichiers de configuration | `import { renderConfig } from './configuration'` |
           | `CURRENT_LANG` | cinq fichiers | `langueRetenue()`, de son définisseur |
           | les cinq vues | `demarrage.ts` | cinq imports, et `Object.assign` sans enveloppe |
           | `navigate` | `accueil.ts`, `modules-hote.ts` | `naviguer` |
           | `loadMe` | `parametres.ts`, `profil.ts` | `chargerMoi` |
           | `portailReinitialiserRecherche` | `configuration.ts`, `demarrage.ts` | un import |
           | `majBandeauInstance`, `moduleHostRegisterViews`, `orgTopLevelType`, `refreshNotifications` | un fichier chacun | un import |

           ── Les cycles sont réels, assumés, et éprouvés ──

           `configuration.ts` importe les sous-vues de sept fichiers, et chacun des sept
           redemande le redessin. Le cycle est **inévitable** : c'est la forme même d'un
           écran dont les parties se redessinent l'une l'autre.

           Il est sûr pour une raison précise, et non par chance : *aucun de ces noms n'est
           lu à l'initialisation d'un module.* Un cycle entre modules ES se résout par des
           liaisons vivantes ; ce qui casse, c'est un `const` lu avant que l'autre module
           ne soit initialisé, et il n'y en a aucun ici — tous ces appels partent d'un
           geste ou d'un gestionnaire.

           Écrit plutôt que supposé : **110 contrôles de la suite « parcours »**, dont les
           rondes complètes de la configuration (les onze sous-vues, l'instance créée puis
           supprimée, le référentiel créé, modifié, supprimé), passent sans un écart.

           ── Deux dettes **restent**, et pour deux raisons différentes ──

           · **`closeRefModal`**, lue par `barre.ts` et `organigramme.ts`. La décision est
             de 5.e.0 et elle tient : l'import en retour ferait un cycle qui *dirait faux
             sur ce qui dépend de quoi*. La vraie cause est que la fenêtre d'import et
             celles des référentiels **partagent la racine `cfgModalRoot`** ; elle se
             dénouera quand cette racine aura son module, et la publication tombera alors
             d'elle-même. Elle reste publiée de toute façon : quatre `onclick` l'appellent.
           · **`onLangChange`**, appelée par `applyLang` dans le sas des libellés. Ce n'est
             **pas** une dette mais une **couture** : `/app/i18n.js` est un paquet à part
             sur la page de connexion et celle des témoins, où `demarrage.ts` n'est pas
             chargé. L'import ferait entrer le portail entier dans un paquet que deux pages
             légères chargent. Le `typeof … === 'function'` qui la garde est donc exact.

           ── Une couture d'essai, déclarée là où elle se paie ──

           Onze publications partent. La douzième, `refreshNotifications`, **reste** — et
           c'est la première exception à la règle « un lecteur d'essai ne justifie rien ».

           La pastille des notifications ne se mesure pas par son geste : `notifBell`
           rafraîchit **puis masque** la pastille, si bien que le nombre qu'on veut lire
           n'est observable à aucun instant par le clic. Le contrôle appelle donc la
           fonction, et un contrôle dans un navigateur n'atteint pas autrement une fonction
           empaquetée.

           La forme de la déclaration compte : un commentaire `couture-essai : <raison>`
           **sur la ligne qui précède la publication**. Une liste de dispenses dans un
           fichier à part aurait pourri — on l'a vu avec les gestes non couverts, dont
           trois dispenses étaient devenues fausses sans que personne ne le sache. Ici la
           raison part avec la publication, et la campagne l'**imprime** à chaque passage.

           Sa limite est nommée : *ce mécanisme accepte par construction une déclaration
           fausse.* Elle est bornée par deux choses — la raison est à côté de ce qu'elle
           justifie, et le relevé figé de la surface nomme le nom de toute façon.
           Contre-essayé en retirant la déclaration : le contrôle rougit en nommant
           `app-demarrage.ts → refreshNotifications`.

           ── Ce qui part de la surface, et ce qu'il reste ──

           **81 noms mesurés dans un navigateur deviennent 70** : 61 publiés par un sas
           (dont une couture déclarée) et 9 d'état partagé que `etat.ts` pose depuis le
           module. Le relevé figé est refait, et il nomme les onze partants.

           Deux sas de plus n'avaient plus rien à publier : `globales/audit.ts` est
           supprimé ; `globales/modules-host.ts` **reste**, et c'est une distinction qui
           vaut d'être écrite — *un sas n'est pas seulement une publication.* Celui-ci porte
           deux **effets** : brancher l'écoute des messages des modules, et enregistrer les
           vues dès le chargement. La place d'un effet est hors du module qu'il concerne,
           et c'est la même règle que le socle suit pour `module-chrome`.

           ── Et une publication qui s'appelait elle-même ──

           La dernière ligne du sas des libellés appelait `window.applyTheme(…)`, c'est-à-
           dire la publication qu'il venait de poser deux lignes plus haut. Elle appelle la
           source. *Une publication n'est pas faite pour être relue par son auteur.*

       5.e.10 [x] **La racine partagée des fenêtres a son module — la dernière dette
           structurelle du portail** — fait le 14 octobre 2026.

           Le portail n'ouvre pas ses fenêtres modales dans un conteneur par écran : il en
           a **deux**, et deux seulement. `cfgModalRoot`, rendue par l'écran de
           configuration, reçoit le balisage que **quatre** fichiers y écrivent à tour de
           rôle — les référentiels, l'organigramme, les paramètres, la barre d'écran ;
           `userModalRoot` est celle des comptes.

           ── Une dette nommée cinq jours avant d'être payée ──

           La fermeture vivait dans `referentiels.ts`. `barre.ts` et `organigramme.ts` la
           lisaient donc sur `window`, parce que l'importer aurait fait un cycle :
           `referentiels.ts` importe déjà `searchInputHtml` et `exportBar` de `barre.ts`.

           La décision de 5.e.0 fut de laisser le prêt dans ce sens-là **et d'écrire la
           vraie cause** : *la fenêtre d'import et celles des référentiels partagent une
           racine que personne ne possède.* Elle est restée écrite cinq jours, et 5.e.9 l'a
           laissée debout en la nommant pour la seconde fois.

           **Le cycle ne disparaît pas par ruse** : il disparaît parce que la racine n'avait
           jamais appartenu au CRUD des référentiels. Elle appartient à l'écran, et les cinq
           fichiers en sont des usagers. C'est la leçon qu'il faut retenir du détour : *un
           cycle d'imports n'est presque jamais un problème d'imports.* Il dit qu'une chose
           partagée n'a pas de propriétaire, et la nommer prend une minute là où la
           contourner prend une heure.

           ── Ce que le module apporte, et que l'ancien code ne pouvait pas avoir ──

           Dix requêtes s'écrivaient `document.querySelector('#cfgModalRoot …')` ou
           `('#userModalRoot …')`, l'identifiant répété dans autant de chaînes. **Une faute
           de frappe y rendait `null` sans un mot** — et le champ lu revenait vide, ce qui
           est le défaut que ce dépôt redoute le plus.

           Les deux racines sont désormais un **type** : `type Racine = 'cfgModalRoot' |
           'userModalRoot'`. Contre-essayé deux fois, et le compilateur refuse les deux :
           `ouvrir('cfgModalRoott', …)` et `dans('userModalRootX', …)` ne compilent plus.

           *Un contre-essai qui ne compile pas est d'ordinaire un contre-essai absent* —
           c'est la règle de 5.e.4. Ici le refus de compiler **est** le contrôle : ce que
           la garde affirme est précisément qu'une racine inventée n'atteint plus le
           navigateur. La distinction tient à ce qui est affirmé, non à l'outil.

           ── Deux conduites devant une racine absente, et elles restent deux ──

           | Geste | Racine absente | Décision |
           |---|---|---|
           | **ouvrir** une fenêtre de configuration | on renonce en silence | 5.d.1 |
           | **ouvrir** une fenêtre de comptes | on **lève**, en nommant la cause | 5.e.1 |
           | **refermer** l'une ou l'autre | on renonce en silence | *refermer une fenêtre qui n'est pas là n'est pas une erreur* |

           Les unifier serait un **changement de comportement**, et un changement ne se
           décide pas au passage d'un déplacement de code. Les deux conduites vivent donc
           côte à côte dans le module, chacune avec sa fonction et sa raison.

           **Et la divergence n'est pas couverte, il faut le dire** : rien n'éprouve que
           l'ouverture d'une fenêtre de comptes lève quand sa racine manque. Le geste n'est
           plus atteignable depuis un navigateur — `showNewUserModal` a quitté la surface
           en 5.e.5 —, et fabriquer un contrôle qui ne mesurerait que son propre montage
           serait pire que l'absence. Elle est nommée ici, et c'est tout ce qu'on peut en
           dire honnêtement aujourd'hui.

           ── La surface est **inchangée**, et c'est la preuve ──

           `closeRefModal` reste publié, sous le même nom, par un sas neuf — *le sas qui
           publie un nom est celui de son définisseur*, règle de 5.b. Les 70 noms du relevé
           figé sont les mêmes, aux types près : le contrôle de surface est passé **sans
           que le relevé soit refait**. Un refactoring qui changerait la surface ne serait
           pas un refactoring.

           ── Les cycles du portail, mesurés ──

           **Douze cycles de deux fichiers.** Dix sont ceux de 5.e.9, assumés et éprouvés —
           `configuration.ts` avec chacun de ses sept écrans, `demarrage.ts` avec trois de
           ses vues. Deux sont les tables de traduction, qui se lisent l'une l'autre depuis
           5.c. **`barre.ts ↔ referentiels.ts` n'y est plus** : c'est le seul qui n'était
           pas voulu, et c'est celui que cette étape dissout.

           ── Et un contrôle à moi qui ne tombait que sous charge ──

           La campagne entière est tombée **deux fois** sur le contrôle du bouton de retour
           écrit en 5.e.8 : « Attempted to use detached Frame », puis « Target closed ».
           Lancé seul, le même contrôle passait — quatre fois.

           La cause n'était pas dans le code mesuré, elle était dans la mesure :
           l'hôte des modules **remplace** l'élément `#prFrame` quand il redessine, et le
           contrôle gardait le cadre obtenu quelques secondes plus tôt. Sous charge, la
           fenêtre entre les deux s'ouvrait ; seul, la machine était trop rapide pour
           qu'elle s'ouvre.

           *Un contrôle qui ne tombe que sous charge tombera un jour en intégration
           continue, pour une raison qu'on n'aura plus sous la main.* Le cadre se reprend
           désormais à l'instant de s'en servir, aux **deux** endroits qui l'emploient — le
           premier n'était pas tombé, et il avait exactement la même fragilité.

           C'est la quatrième fois en trois jours qu'un montage de preuve est la cause d'un
           rouge, et la première où c'est la *charge de la machine* qui le révèle. Un
           contrôle lancé seul n'est pas un contrôle éprouvé.

   5.f [~] **Les cinq écrans de module.** 55 893 lignes de JavaScript, par poids : SURV
       (23 731), RAMP (12 470), PR (7 315), CARE (6 428), PLAN (5 949). Chacun commence par
       sa **suite n° 0** : *mesurer avant de réécrire*, la règle qui a tenu tout le portail.

       Trois temps par écran, et l'ordre compte : **0.a** relever ses gestes et figer le
       dénominateur ; **0.b** l'ouvrir dans un navigateur et mesurer ce que cela couvre ;
       **0.c** couvrir ses écritures, une ronde à la fois. C'est l'ordre qui a porté le
       portail de 14 gestes couverts à 66, et chacun des trois a trouvé des défauts que le
       précédent n'avait pas pu voir.

       5.f.0 [x] **SURV — le relevé de ses gestes, et trois défauts de l'instrument qu'un
           écran de cette taille a révélés** — fait le 14 octobre 2026.

           **503 occurrences, 310 gestes nommés, 0 exercé.** C'est le dénominateur, figé
           avant qu'une ligne soit réécrite — la leçon du portail, dont le premier relevé
           annonçait quarante gestes là où il y en avait cent vingt et un.

           | | |
           |---|---|
           | Fichiers relevés | 25 (`exec-*.js` + `index.html`) |
           | Occurrences | **503** — 495 en ligne, 6 écouteurs, 2 en propriété |
           | Gestes nommés | **310** — 269 noms de fonction (256 préfixés `exec`), 41 expressions |
           | Exercés par un navigateur | **0** |
           | Indécidables | 5 écouteurs dont la cible n'est pas nommable |
           | Les plus chargés | `exec-activites.js` 69, `exec-parametres.js` 61, `exec-constatations.js` 60 |

           ── Pourquoi zéro, et ce que ce zéro dit ──

           **Aucun des cinq écrans de module n'a de suite de navigateur.** Leurs 588
           contrôles passent par HTTP : ils éprouvent le serveur *derrière* l'écran, non
           les gestes de l'écran. Seules deux suites ouvrent un navigateur, et toutes deux
           portent sur le portail et le socle.

           Ce zéro n'est donc pas une négligence de ce jalon : c'est l'état qu'il **mesure
           pour la première fois**. Jusqu'ici personne ne pouvait dire combien de gestes
           SURV porte, ni lesquels.

           ── Une dispense d'écran, et pourquoi elle n'est pas un trou ──

           Le garde-fou de 5.c.0 exige qu'un geste non exercé soit **déclaré avec sa
           raison**. Trois cent cinq dispenses produiraient une liste que personne ne
           relirait — l'inverse de ce que ce garde-fou cherche.

           Un écran peut donc déclarer `_aucun_parcours` : une phrase, une fois. Elle tient
           pour deux raisons, et il a fallu corriger la première :

           · **le chiffre est imprimé** à chaque campagne — `gestes de « execution » :
             0/310 exercés, 503 occurrences, 5 indécidable(s)`. *Cette justification était
             fausse quand je l'ai écrite* : `verifier` n'imprime son détail qu'en cas
             d'échec, et une campagne verte ne montrait rien. Trouvé en relisant la sortie
             pour vérifier ce que je venais d'affirmer. Une couverture qu'on ne voit que
             lorsqu'elle tombe n'est pas une couverture suivie ;
           · **la dispense périme d'elle-même** : qu'un seul geste de cet écran devienne
             exercé, et le garde-fou le dit. Contre-essayé en marquant un geste exercé dans
             le relevé figé : rouge, en le nommant.

           Contre-essayé aussi en retirant la déclaration : rouge, **305 gestes sans
           motif**.

           ── Trois défauts de l'instrument, qu'un écran de 1 192 lignes n'avait pas
              révélés ──

           C'est le vrai produit de cette étape. `relever-gestes.js` a servi six jalons sur
           le portail ; SURV l'a mis en défaut trois fois.

           1. **Un gestionnaire qui n'est qu'une garde** — `onclick="event.stopPropagation();"`
              — rendait un nom **vide** : la garde était ôtée, et il ne restait rien. Quatre
              gestes de SURV étaient sans nom, donc sans existence dans un relevé qui
              compte par nom.
           2. **Un gestionnaire qui commence par une affectation** —
              `onchange="EXEC_STATE.filters.domaine=this.value;execRenderPage()"` — était
              nommé par ses quarante-huit premiers caractères. Vingt-cinq gestes portaient
              un fragment de code pour nom, et **deux fragments ne différant que par une
              interpolation comptaient pour deux gestes** là où il n'y a qu'un réglage. Le
              nom est désormais la cible de l'affectation, interpolations normalisées : le
              même réglage ne compte plus deux fois. Dix noms de moins, et quarante et un
              noms lisibles au lieu de fragments.
           3. **`on<événement> =` dans du JavaScript n'est pas un attribut.** Le portail en
              portait déjà la trace, et personne ne l'avait lue : son relevé figé contenait
              le geste `onchange="orgTypeChanged()"` — **un nom qui n'existe pas**, tiré de
              `let onchange = f.k === 'est_inspecteur' ? ' onchange="…"' : ''`. Un attribut
              s'écrit sans espace avant son `=` ; une affectation en porte toujours un.

           Le troisième laisse une dette que le dépôt n'avait pas : l'extracteur **dépend
           désormais d'une hypothèse de forme**. Un attribut écrit `onclick = "x()"` serait
           ignoré du relevé, donc absent du dénominateur, donc jamais à couvrir — la
           défaillance silencieuse dans le sens flatteur. D'où un garde-fou neuf, qui relit
           tout `public/` et tout `frontend/` : **aucun attribut de gestionnaire n'a
           d'espace avant son `=`**. Contre-essayé en en écrivant un : rouge.

           ── Ce que les deux instruments ne voient pas pareil ──

           Mesuré pour la première fois : les 57 noms que `relever-surface.js` tient pour
           des gestes du portail, contre les 84 du relevé des gestes. **Trois diffèrent**,
           et chacun pour une raison :

           · `exportPdf` et `exportPdfActivites` sont vus par la surface et **pas** par le
             relevé des gestes. Leur attribut ne porte qu'une interpolation
             (`onclick="${pdf}"`), et le nom de la fonction est ailleurs — c'est l'angle
             mort nommé en 5.e.5, qui avait failli coûter deux boutons d'export ;
           · `orgTypeChanged` différait par son **nom**, celui du relevé étant le faux nom
             du défaut n° 3 ci-dessus.

           Le premier cas reste. Un critère « toute chaîne qui est un appel » a été
           prototypé : sur le portail, il rend 64 noms dont **une vingtaine de faux** —
           `rotate(45deg)` d'une transformation CSS, `var(--x)` d'une feuille de style,
           `Number(…)` d'un calcul. Un dénominateur gonflé de 30 % de bruit est pire qu'un
           dénominateur qui manque deux gestes **nommés**, et les deux manquants sont
           gardés par l'autre instrument. Le choix est donc écrit, non subi.

       5.f.1 [x] **SURV ouvert dans un navigateur — un écran, une suite** — fait le
           14 octobre 2026.

           `tests/smoke/surv.smoke.js`, **douze contrôles**. L'écran se monte, ses sept
           pages se parcourent **par de vrais clics**, chacune se remplit, elles diffèrent,
           aucune ne déborde, et la console reste muette.

           **La couverture des gestes de SURV passe de 0 à 1 sur 310.** Un, et c'est la
           vérité : les sept boutons de la barre appellent tous `execNavigateTo`. Les 309
           autres gestes vivent *dans* les pages — boutons de table, volets, fenêtres — et
           ce sont les rondes d'écriture de la suite n° 0.c qui les atteindront, une par
           une, chacune avec l'assertion du résultat **en base** et le retour en arrière.

           ── Une suite à part, et non des contrôles de plus dans « parcours » ──

           `parcours.smoke.js` porte 3 200 lignes et 110 contrôles, tous sur le portail. Y
           ajouter un second écran ferait un fichier que personne ne lirait.
           **Un écran, une suite** — et c'est aussi ce qui permet au relevé des gestes de
           lancer *la suite de l'écran qu'il mesure* : `ECRANS` porte désormais le nom de
           la suite, là où l'outil lançait `parcours` en dur.

           Sans ce changement, mesurer SURV aurait rendu **zéro** : un zéro de la mesure,
           non de l'écran, et impossible à distinguer du vrai. C'est la même faute que la
           première version de l'outil, qui *rejouait* le parcours au lieu de l'instrumenter.

           ── Ce que la mesure a précédé l'écriture ──

           Les sept pages ont été ouvertes à la main **avant** qu'une assertion soit
           écrite : contenu de 759 à 3 873 caractères, aucun débordement, aucun incident de
           console. Les seuils de la suite viennent de là.

           ── Le contrôle qui ne se fie pas à une liste ──

           « La barre porte exactement les pages que la source déclare » lit `EXEC_NAV`
           **dans `exec-app.js`** et la compare au DOM. Une liste tenue dans la suite aurait
           divergé au premier ajout, et le contrôle aurait alors mesuré sa propre liste.
           Il **refuse** si la table ne se lit plus : une table illisible et un écran sans
           pages se ressemblent.

           ── Un contre-essai qui ne mesurait rien, et ce qu'il a fallu pour qu'il morde ──

           Premier essai : retirer `rapports` d'`EXEC_NAV`. **Vert** — la source et le DOM
           perdaient la page ensemble, donc ils concordaient toujours. Le contrôle compare
           deux choses ; les changer toutes les deux ne l'éprouve pas.

           Second essai, celui qui vise le défaut réel — *une page que la source déclare et
           que la barre ne rend pas* : un `continue` dans la boucle de rendu. **Rouge**, en
           nommant `rapports`. Et le refus de lecture, contre-essayé en renommant la
           table : rouge, par le refus.

           ── La dispense d'écran devient une **couverture déclarée** ──

           Le mécanisme écrit le matin déclarait `_aucun_parcours` — une phrase, sans
           chiffre. **Il est devenu faux le jour même**, dès que la suite de SURV a couvert
           son premier geste ; et il n'aurait rien dit si la couverture avait *baissé*.

           Un écran déclare désormais `_couverture_declaree: <n>`, et le garde-fou exige que
           le nombre déclaré **soit** le nombre mesuré. Une dispense cesse d'être une phrase
           vague pour devenir une mesure figée, qui rougit dans les deux sens.
           Contre-essayé des deux côtés : couverture montée à 3 (rouge, « déclarée 1,
           mesurée 3 »), couverture ramenée à 0 (rouge, « déclarée 1, mesurée 0 »).

           *Une dispense sans chiffre ne se vérifie pas.* C'est la leçon, et elle vaut pour
           les quatre écrans qui suivent.

       5.f.2 [x] **SURV — quatre pages que rien n'ouvre, trouvées en cherchant par où
           couvrir la cinquième** — fait le 14 octobre 2026.

           La suite n° 0.c devait couvrir les écritures de SURV, en commençant par
           `exec-activites.js` — **69 occurrences, le fichier le plus chargé de l'écran**.
           Elle a buté sur une chose qu'aucune lecture n'avait dite.

           ── Ce que la mesure a trouvé, et dans quel ordre ──

           1. **Le bac n'a aucun dossier.** `/api/m/execution/dossiers` rend une liste
              vide : le tableau des activités n'affiche que ses deux boutons, et ses 69
              gestes ne sont pas atteignables faute de données. *Un contre-essai qui ne
              mord pas dit que les données n'exercent pas le code* — la leçon est du
              portail, et elle valait encore ici.
           2. **La chaîne de données a été construite** dans le navigateur, par l'API, sur
              la recette de la suite HTTP : plan validé → notification → soumission →
              validation → envoi → accord. Le dossier est créé, l'API le confirme
              (`dossier_28a5bf42`, statut `ouvert`).
           3. **Le tableau reste vide**, même après rechargement complet de la page.
           4. En cherchant pourquoi : *le tableau des activités n'est pas une page du
              menu.* L'aiguillage de `execRenderPage` porte **treize** cas, les deux tables
              de navigation en offrent **neuf**, et **quatre pages ne sont atteignables par
              rien** — ni par un menu, ni par un appel de `execNavigateTo`, ni par une
              ancre d'URL.

           | Page sans chemin | Ce qu'elle rend |
           |---|---|
           | `execution` | le tableau des dossiers d'activité — **69 occurrences de geste** |
           | `prestataires` | le suivi par prestataire, et trois boutons vers le volet de dossier |
           | `declenchement` | le déclenchement d'une activité |
           | `prestataire_home` | l'accueil de l'espace prestataire — `EXEC_NAV_PRESTATAIRE` ouvre `dashboard` à sa place |

           ── Ce que cela ne dit pas ──

           **Le volet de dossier, lui, est atteignable.** `execOpenDossierSlider` est appelé
           par la page « Constatations » (`exec-constatations.js:133`) et par le tableau de
           bord (`exec-dashboard.js:1416`), toutes deux au menu. C'est la **table** qui est
           sans chemin, non le volet qu'elle ouvrait — et la suite n° 0.c passera donc par
           les constatations.

           Il a fallu le vérifier avant de l'écrire : conclure « 69 gestes morts » de la
           seule mort de la page aurait été faux, et dans le sens qui arrange.

           ── Pourquoi ce n'est pas à la conversion d'en décider ──

           Une page que l'aiguillage sait rendre et qu'aucun chemin n'ouvre est soit **un
           écran oublié d'un menu**, soit **du code mort**. Les deux se corrigent, et pas de
           la même façon : l'un est une ligne à ajouter dans `EXEC_NAV`, l'autre quelques
           centaines de lignes à retirer. *C'est une question de maîtrise d'ouvrage, et une
           conversion qui tranche à sa place se trompe une fois sur deux.*

           Les quatre sont donc **déclarées** dans la suite, avec ce que la mesure dit de
           chacune, et un contrôle neuf les tient : **« toute page de SURV est atteignable,
           ou déclarée sans chemin »**. L'aiguillage et les deux tables de navigation sont
           lus **dans la source** — une liste tenue dans la suite aurait divergé au premier
           ajout.

           Contre-essayé des deux côtés, comme toute déclaration de ce dépôt :

           · un `case 'orpheline'` ajouté à l'aiguillage : rouge, « sans chemin et non
             déclarée : orpheline » ;
           · `declenchement` ajouté à `EXEC_NAV` : rouge, « déclaration périmée ». Une page
             qui retrouve un chemin doit faire rougir autant qu'une page qui en perd un.

           Et le refus de lecture, pour que le contrôle ne passe pas en aveugle : si
           l'aiguillage ou les tables ne se lisent plus, il refuse au lieu de rendre vert.

           ── Et un rouge de la campagne qui ne venait pas de la campagne ──

           Le premier passage complet a rendu **1 017 contrôles verts et un code 1** :
           *« LES DONNÉES DE TRAVAIL ONT ÉTÉ MODIFIÉES PAR LES CONTRÔLES »*. Cinq fichiers
           de `data/`, dont une ligne de plus dans `audit.jsonl`.

           Ce n'était pas la campagne. Un serveur tournait sur le **vrai** répertoire de
           données, démarré à `18:23:00.164Z` ; l'entrée ajoutée au journal est son propre
           relevé de démarrage, `HORLOGE_NON_VERIFIEE`, horodaté **17 millisecondes plus
           tard**. Le `.verrou` du répertoire le nomme : PID 16692, cette machine, même
           seconde.

           Vérifié avant de conclure quoi que ce soit : **la chaîne du journal est
           intacte** — le `prevHash` de l'entrée nouvelle est exactement le `hash` de la
           précédente. Et la suite SURV lancée seule, empreinte de `data/` prise avant et
           après : **aucune modification**. Le second passage complet est vert, code 0.

           Le garde-fou a donc dit vrai sur le monde et faux sur la campagne, et les deux
           moitiés comptent : *il a vu une écriture dans les données de travail, ce pour
           quoi il existe*, et il ne pouvait pas savoir qu'elle venait d'ailleurs. Son
           message dirige vers `tests/smoke/bac.js` — la cause connue — là où la cause
           était un serveur voisin. C'est une **suite** à écrire : nommer le tenant du
           `.verrou` dans ce message, puisque le fichier le dit.

       5.f.3 [x] **SURV — la ronde du dossier, et une mesure qui se trompait en sa
           défaveur** — fait le 14 octobre 2026.

           La suite de SURV passe de treize à **dix-huit contrôles**, et sa couverture de
           gestes de **1 à 6 sur 310**.

           ── La ronde, et les trois obstacles qu'il a fallu mesurer pour l'écrire ──

           Elle construit son régime, l'exerce, et ne laisse rien :

           1. la chaîne par l'API — plan validé, notification, soumission, validation,
              envoi, accord — puis une constatation sur le dossier ouvert ;
           2. l'écran rechargé, la page « Constatations », le sous-onglet
              « En Préparation » ;
           3. le bouton du dossier, son volet, une étape commandée, le volet refermé ;
           4. la constatation effacée **par son propre geste**, confirmation pressée, et
              son absence vérifiée **auprès du serveur** ;
           5. le dossier supprimé — ce qui emporte sa notification.

           Chaque obstacle a coûté une mesure, et aucun ne se lisait dans le code :

           · **le bac n'a aucun dossier** — la ronde fabrique donc son régime (5.f.2) ;
           · **le tableau des dossiers n'est atteignable par rien** — elle passe par les
             constatations, où le volet s'ouvre (5.f.2) ;
           · **la page des constatations a trois sous-onglets**, et son défaut est
             « Suivi » ; une constatation en brouillon est dans « En Préparation ». La
             première écriture de la ronde mesurait une table vide avec une constatation
             bien créée.

           ── Le nettoyage mesuré plutôt qu'écrit ──

           Le premier jet supprimait le dossier **puis** la notification, et le second
           appel rendait 404. La console disait « Failed to load resource » **sans
           l'adresse** : il a fallu instrumenter les réponses pour savoir lequel. La suite
           relève désormais code et adresse de toute réponse ≥ 400, ce qui rend un incident
           actionnable au lieu d'énigmatique.

           La cause : *la suppression d'un dossier emporte sa notification et ses
           échanges* — « l'activité redevient à notifier », écrit dans la route elle-même.
           Le contrôle **vérifie la cascade** au lieu de la refaire. *Un nettoyage écrit
           sans être mesuré ajoute du bruit, et le bruit cache les vrais incidents.*

           ── Et une mesure qui se trompait en sa défaveur ──

           Après la ronde, la couverture annonçait **5** et non 6. Le sous-onglet des
           constatations, cliqué, comptait pour non exercé.

           La cause est de ma main, et de la veille : les trois règles de nommage ajoutées
           en 5.f.0 — la garde seule, la cible d'une affectation, les interpolations
           normalisées — n'avaient été appliquées **que d'un côté**. L'extracteur relevait
           le geste sous le nom `EXEC_STATE.currentConstSub` ; le rapprochement avec le
           journal du mouchard le nommait `execRenderPage`, par l'ancienne règle. Les deux
           ne pouvaient plus se rencontrer.

           *Une mesure qui se trompe en sa défaveur ne se fait pas remarquer* — c'est
           pourquoi celle-ci pouvait durer : elle sous-estimait la couverture, et une
           couverture basse n'alerte personne. Les deux côtés appellent désormais la même
           fonction. Vérifié sur le portail : **66/84 inchangé** — l'écart ne touchait que
           les gestionnaires en affectation, que le portail n'a pas.

           C'est la troisième fois en deux jours que deux moitiés d'un même instrument
           divergent : le relevé de surface contre le relevé des gestes (5.f.0), le DOM
           contre la source (5.e.8), et ici le relevé contre son propre rapprochement.
           **Un instrument en deux moitiés doit avoir une seule règle, écrite une fois.**

       5.f.4 [x] **SURV — le volet du dossier, geste par geste : 6 gestes couverts
           deviennent 14** — fait le 14 octobre 2026.

           La suite de SURV passe de dix-huit à **vingt-quatre contrôles**. La ronde entre
           dans le volet et y exerce ce qu'un inspecteur y fait.

           | Geste | Ce que le contrôle vérifie |
           |---|---|
           | `execSwitchDossierStep` | passer à « Notification » **redessine** le volet, et le retour le redessine |
           | `execAddRealisationEquipeMember` | un sélecteur d'inspecteur de plus |
           | `execAddRealisationProgrammeLine` | le message « aucune ligne » part, une ligne de saisie paraît |
           | `execOpenChecklistsPicker` + `shellCloseModal` | la fenêtre s'ouvre **et** se referme |
           | `execSaveRealisation` | l'équipe enregistrée, **relue chez le serveur** |
           | `execCloseSlider` | le volet part du document |
           | `execToggleSidebar` | replie **et** déplie |
           | `EXEC_STATE.filters.trimestre` + `execResetFilters` | la table se restreint, et revient |

           **Quatorze gestes nommés sur 310.** Le reste vit dans les étapes que la ronde
           n'ouvre pas encore — rapport, transmission, clôture, checklists remplies — et 69
           sur une page qu'aucun chemin n'ouvre (5.f.2).

           ── Trois sélecteurs qui ne mesuraient rien, et un qui mesurait trop ──

           Rien de cette séquence n'a pu s'écrire par lecture du code. Chaque sélecteur
           vient d'une mesure, et quatre étaient faux au premier jet :

           · `[class*="slider"]` pour le corps du volet : **zéro**. C'est `#execSlider`.
             Un contrôle qui aurait passé en ne regardant rien ;
           · `.real-prog-objet` pour les lignes de programme : **zéro**. La table est
             `#realisation_programme_table` ;
           · compter les lignes du programme : **1 avant, 1 après** sur un geste qui
             marche. La table porte déjà la ligne du message « aucune ligne », et le geste
             la **remplace**. Ce qu'on mesure est donc le départ du message et l'arrivée
             des champs de saisie ;
           · comparer le `className` entier de la barre latérale : **rouge** sur un geste
             qui marche. La chaîne de départ portait une espace de fin que le redessin ne
             remet pas. *Une assertion sur une chaîne entière mesure aussi ce qui n'a pas
             de sens* — on lit la classe qui porte l'état.

           Les deux derniers sont du même genre que les trois instruments divergents des
           jalons précédents, en plus petit : **l'assertion doit viser la propriété qui
           compte, jamais sa représentation.**

           ── L'écriture, et pourquoi elle est sûre ──

           `execSaveRealisation` écrit vraiment : l'équipe part dans le dossier. Le
           contrôle **redemande le dossier au serveur** et y cherche le nom de
           l'inspecteur choisi — *ce que l'écran montre doit être ce qui est enregistré,
           non ce qu'il espère.*

           Et elle se défait d'elle-même : la ronde supprime le dossier à la fin, ce qui
           emporte la notification. Le bac est une copie jetable, mais un contrôle qui
           laisse un reste fait échouer le suivant pour une raison qui n'est pas la sienne.

           `execCloseRealisation` est **laissé de côté**, et c'est écrit : il clôt l'étape
           et fait avancer le dossier, ce qui peut empêcher sa suppression — une ronde dont
           le ménage dépend de l'état qu'elle vient de changer n'est pas une ronde.

       5.f.5 [x] **SURV — le dossier parcourt son cycle : 14 gestes couverts deviennent
           18** — fait le 14 octobre 2026.

           Vingt-sept contrôles. La ronde ne s'arrête plus à la réalisation : elle **clôt
           le terrain**, rédige, et **soumet le dossier**.

           | Geste | Ce que le contrôle vérifie |
           |---|---|
           | `execCloseRealisation` | confirmation pressée, le dossier passe à « redaction » — **trois** étapes offertes |
           | `execAddAnnexeBlock` | un bloc d'annexe paraît |
           | `execSaveDossier` | l'objet de l'activité rédigé, **relu en base** |
           | `execSubmitDossier` | confirmation pressée ; en base, statut `soumis` et étape `validation` |

           ── La prudence de 5.f.4 était juste, et la mesure la lève ──

           `execCloseRealisation` avait été **laissé de côté** la veille, et c'était écrit :
           *une ronde dont le ménage dépend de l'état qu'elle vient de changer n'est pas une
           ronde.*

           Mesuré avant d'écrire une assertion, et dans cet ordre : terrain clos → étape
           `redaction` ; soumis → statut `soumis`, étape `validation` ; **et le dossier
           reste supprimable dans les deux états** (200), sa constatation aussi. Le ménage
           de la ronde tient donc sur tout le cycle qu'elle parcourt.

           Ce n'était écrit nulle part et aucune suite ne l'avait éprouvé : la suite HTTP
           mène le même cycle, mais elle clôt et archive — elle ne supprime jamais. *La
           réversibilité d'un cycle d'autorité est une propriété qu'on vérifie, pas qu'on
           suppose.*

           ── Ce qui est relevé et **non** exercé, et pourquoi c'est un contrôle ──

           À l'étape « Validation », le volet offre `execValidateRapport`,
           `execReturnDossier` et `execPreviewRapport`. La ronde ne les presse pas : valider
           ou renvoyer un rapport engage le cycle au-delà de ce qu'elle sait défaire.

           Mais elle **vérifie qu'ils sont là**, et c'est un contrôle à part entière : le
           jour où l'un disparaîtra de cette étape, la suite le dira, et la suite n° 0.d
           saura où reprendre. *Relever ce qu'on ne couvre pas encore vaut mieux que de
           l'ignorer, et bien mieux que de le couvrir à moitié.*

           ── Une assertion qu'il a fallu ne pas écrire — et qui était écrite à tort ──

           La suite HTTP affirme qu'un **rapport v1** naît à la soumission. La ronde a donc
           voulu l'asserter, et la mesure a rendu une liste **vide** pour ce dossier. J'en
           ai conclu que « le geste de l'écran ne passe pas par la même route que la suite
           HTTP », et renoncé à l'assertion.

           **Cette conclusion était fausse** — corrigée en 5.f.6 le même jour. Le geste
           appelle bien `PUT /dossiers/:id/submit`, le rapport naît, et il est visible. La
           liste était vide pour une raison de mon fait : *mon relevé interrogeait
           `/rapports` **après** avoir supprimé le dossier*, et supprimer un dossier
           emporte ses rapports.

           La maxime écrite ici — « reprendre l'affirmation d'une autre suite sans la
           mesurer chez soi, c'est hériter d'une vérité qui n'est pas la sienne » — est
           juste, mais elle ne s'appliquait pas : ce n'était pas une vérité héritée, c'était
           **ma mesure qui regardait après le ménage**. Le bon enseignement est ailleurs, et
           il est plus simple : *l'ordre d'un relevé fait partie du relevé.*

       5.f.6 [x] **SURV — le rapport, le renvoi, et une conclusion de la veille à
           corriger** — fait le 14 octobre 2026.

           Vingt-neuf contrôles ; **19 gestes couverts sur 310**.

           ── La correction, d'abord ──

           5.f.5 affirmait que le geste de soumission « ne passe pas par la même route que
           la suite HTTP », au motif que la liste des rapports était revenue vide.
           **C'était faux.** Le geste appelle bien `PUT /dossiers/:id/submit`, et le
           rapport naît : `RAP-2026-001-v1`, statut `soumis`, version 1.

           La liste était vide pour une raison de mon fait : *le relevé interrogeait
           `/rapports` **après** avoir supprimé le dossier*, et la suppression d'un dossier
           emporte ses rapports — la cascade que 5.f.3 avait justement mesurée pour les
           notifications. J'avais écrit une conclusion sur le code à partir d'un relevé mal
           ordonné.

           *L'ordre d'un relevé fait partie du relevé.* La maxime inscrite en 5.f.5 — ne
           pas hériter de la vérité d'une autre suite — reste juste, mais elle ne
           s'appliquait pas ici, et une leçon tirée d'un diagnostic faux est une leçon qui
           trompera la prochaine fois.

           ── Les deux contrôles que la correction permet ──

           | Contrôle | Ce qu'il vérifie |
           |---|---|
           | `la soumission fait naître un rapport « v1 » soumis` | un rapport, un seul, pour ce dossier : version 1, statut `soumis`, référence en `-v1` |
           | `effacer le dossier emporte sa notification **et son rapport**` | la cascade complète, cette fois interrogée dans le bon ordre |

           La seconde est l'assertion même dont l'absence avait masqué l'erreur : elle fait
           désormais du ménage une **propriété vérifiée**, et non une opération de confort.

           ── Le renvoi, exercé ; la validation, non ──

           Des trois gestes de l'étape « Validation », la ronde exerce `execReturnDossier` :
           il ramène le dossier à la rédaction, d'où la soumission l'avait tiré, et la
           soumission est déjà éprouvée. Le contrôle vérifie **en base** que l'étape est
           revenue à `redaction`.

           `execValidateRapport` reste relevé et non exercé, et c'est écrit : valider
           avance le rapport vers la transmission et les suites de « Mesures d'Application »
           — un état dont la réversibilité n'est **pas** mesurée. *On n'exerce pas un geste
           dont on ne sait pas défaire l'effet ; on le relève, et on dit pourquoi.*

       5.f.7 [x] **SURV — la validation du rapport, mesurée réversible avant d'être
           exercée** — fait le 14 octobre 2026.

           Trente contrôles ; **20 gestes couverts sur 310**. La ronde fait désormais le
           cycle entier : soumise, renvoyée, resoumise, validée.

           ── La mesure qui a levé le verrou ──

           5.f.5 et 5.f.6 avaient écarté `execValidateRapport` faute de savoir si son effet
           se défaisait. La question a été posée au système, à trois paliers et sur **trois
           dossiers distincts** — un palier ne se mesure pas sur un dossier qu'on vient de
           détruire :

           | Palier | Suppression du dossier |
           |---|---|
           | rapport **soumis** | 200 |
           | rapport **validé** | **200** — le verrou tombe |
           | rapport **transmis** | la transmission elle-même refuse (400) : non mesuré *(élucidé et mesuré en 5.f.8 : 200)* |
           | dossier **clôturé** | non mesuré — le jeu d'essai n'a pas de troisième activité *(mesuré en 5.f.8 : 200)* |

           Validé, le dossier reste supprimable : la ronde peut valider. Transmettre et
           clôturer **paraissaient** hors de portée, pour un refus qu'on n'avait pas élucidé
           et un manque du jeu d'essai. **Les deux raisons étaient mauvaises** : voir
           5.f.8.

           ── Ce que la validation change dans la page, et ce que cela a coûté ──

           Valider le rapport **fait sortir la constatation de « En Préparation »**. Deux
           contrôles qui passaient sont alors tombés — le filtre de trimestre, qui comptait
           une table devenue plus courte, et l'effacement d'une constatation, dont le bouton
           avait disparu. Les deux rouges portaient sur des gestes qui marchent.

           *Un contrôle dont la précondition est l'état de la page doit passer avant ce qui
           change cet état.* Les trois contrôles de page sont donc remontés avant
           l'ouverture du volet. **L'ordre d'une ronde fait partie de la ronde** — même
           leçon que l'ordre d'un relevé en 5.f.6, et payée deux fois le même jour.

           ── Deux constatations, et trois façons de désigner la bonne ──

           La ronde en crée **deux** : l'une s'efface pour éprouver son geste, l'autre porte
           la ligne qui ouvre le volet. Une seule ne pouvait plus servir aux deux.

           Désigner celle à effacer a pris trois essais, et chacun a dit quelque chose :

           1. **par son rang** — « la dernière, puisqu'elle a été créée en second ». Faux :
              la table trie par date **décroissante**. Le contrôle était vert sur « il en
              reste une » et faux sur *laquelle* ; seule une assertion ajoutée par
              prudence — *la jetable ne doit plus être là* — l'a dit. Sans elle, la ronde
              aurait détruit la ligne dont elle avait besoin et personne ne l'aurait su ;
           2. **par le texte de sa ligne** — la ligne est trouvée, le bouton n'y est pas :
              chaque constatation occupe **deux** `<tr>`, le résumé qui porte les actions et
              le détail, masqué, qui porte le texte ;
           3. **par l'identifiant que son `onclick` porte** — la ronde sait ce qu'elle a
              créé, et le balisage le nomme. *Désigner par ce qu'on a créé, non par où cela
              s'affiche.*

           ── Et une assertion de plus que la ronde a gagnée ──

           La seconde soumission fait un rapport **`v2`**, et la validation le marque
           `valide`. Les deux sont vérifiés **en base**, et c'est la ronde qui les mesure :
           la suite HTTP l'affirme aussi, mais 5.f.6 a montré ce que vaut une vérité qu'on
           hérite sans la mesurer chez soi.

       5.f.8 [x] **SURV — le cycle jusqu'à la clôture, et un « 400 non élucidé » qui était
           une phrase écrite dans la route** — fait le 15 octobre 2026.

           Trente-trois contrôles ; **22 gestes couverts sur 310**. La ronde mène le dossier
           de son ouverture à sa **clôture**.

           ── Le refus que j'avais laissé en énigme ──

           5.f.7 notait la transmission « hors de portée : la route refuse (400), non
           élucidé ». Le refus **est une phrase que la route écrit** :
           *« Le rapport doit être signé par l'inspecteur et le directeur avant
           transmission »*. Légitime, explicite, et lisible en deux minutes.

           Et ce n'est pas la route que l'écran emprunte. Le bouton « Envoyer », qui paraît
           dès que le rapport est validé, appelle `/rapports/:id/send` — la *transmission
           simple*, qui n'exige que le statut `valide`. Les deux coexistent et ne font pas
           la même chose : `/transmit` ouvre en outre les constatations restées en
           brouillon ; `/send` non.

           *Un 400 n'est pas une énigme : c'est une phrase que la route écrit.* Écrire « non
           élucidé » a coûté un jalon là où la lecture coûtait deux minutes — et c'est la
           deuxième fois en deux jours qu'une conclusion hâtive se paie, après le rapport
           prétendu absent de 5.f.6.

           ── Le second « hors de portée » était faux aussi ──

           La clôture était dite non mesurable faute d'une troisième activité dans le jeu
           d'essai. C'était vrai de **mon montage** — qui voulait un dossier neuf par
           palier — et faux du système : la clôture s'offre **sur le même dossier**, une
           fois son rapport transmis. Le balisage le dit (« la clôture n'est offerte qu'une
           fois le rapport transmis »), et le contrôle le vérifie en trouvant son bouton.

           ── La ronde, désormais complète ──

           | Palier | Geste | Vérifié en base |
           |---|---|---|
           | validation | `execValidateRapport` | rapport `valide` |
           | transmission | `execSendRapportValidated` | rapport **`transmis`** |
           | clôture | `execCloseDossier` | dossier **`cloture`** |

           Et la réversibilité, mesurée à **chaque** palier sur des dossiers distincts :
           soumis 200, validé 200, **transmis 200**, **clôturé 200**. Le dossier reste
           supprimable partout ; la ronde ne laisse rien, d'un bout à l'autre du cycle.

           ── Un geste perdu par effet de bord, et rattrapé ──

           `execCloseDossier` referme le volet lui-même. Le geste `execCloseSlider`, qui
           était pressé en fin de ronde, **n'était plus pressé par personne** — et la
           couverture a perdu un nom *sans qu'aucun contrôle ne tombe*.

           *Un geste couvert par effet de bord n'est pas un geste couvert.* Il est désormais
           pressé plus tôt, tant que la ligne qui réouvre le volet existe — après la
           validation, la constatation quitte « En Préparation » et cette ligne disparaît.
           Le contrôle éprouve les deux sens : le volet se referme, et il se réouvre.

       5.f.9 [x] **SURV — les checklists du dossier, et deux ordres qui ne tenaient pas** —
           fait le 15 octobre 2026.

           Trente-sept contrôles ; **25 gestes couverts sur 310**.

           ── Ce que la ronde fait désormais des checklists ──

           Le jeu d'essai porte **deux** modèles de checklist, et le sélecteur n'en propose
           qu'un — *« filtrées par le secteur de l'activité (1 disponible) »*, le secteur
           venant du prestataire du dossier. Le contrôle ne suppose donc **aucun nombre** :
           il exige qu'il y en ait au moins un, et coche le premier.

           | Geste | Vérifié |
           |---|---|
           | `execOpenChecklistsPicker` puis `shellCloseModal` | le sélecteur s'ouvre **et** se referme sans rien retenir |
           | `execSaveChecklistsPicker` | `realisation_checklists` porte l'identifiant coché, **relu chez le serveur** |
           | `execRemoveDossierChecklist` | confirmation pressée, la liste est **vide** en base |
           | `execSetDossierChecklistValidee` | à la rédaction : `checklists_validees` porte l'identifiant |

           La ronde retient une checklist, la retire, puis en retient une de nouveau : sans
           cela, la rédaction n'aurait rien à valider. *Un geste qui défait doit être suivi
           de ce qui rétablit, sinon la ronde se coupe les pieds.*

           ── Deux ordres qui ne tenaient pas, et ce qu'ils enseignent ──

           **Le premier.** Le bloc de l'équipe était avant le sélecteur. Valider le
           sélecteur **redessine le volet**, et la ligne d'équipe ajoutée plus tôt partait
           avec : l'enregistrement de la réalisation a rendu une équipe **vide**, et le
           contrôle de l'équipe est tombé — sur un geste qui marche.

           *Un geste qui redessine efface ce que les précédents ont saisi.* Dans une ronde,
           ce qui se **saisit** vient donc après ce qui **redessine**.

           **Le second.** Le retrait de la checklist était placé à la rédaction, avec sa
           validation. Son bouton n'existe **qu'à l'étape Réalisation** — relevé à la
           rédaction, il n'y est pas. Le contrôle rendait « bouton absent » sur un geste
           qui marche, trois étapes plus loin que là où il vit.

           C'est la troisième fois en deux jours que l'ordre d'une ronde ou d'un relevé est
           la cause d'un rouge — après le ménage qui masquait un rapport (5.f.6) et les
           contrôles de page que la validation déplaçait (5.f.7). **L'ordre fait partie de
           la mesure**, et il se mesure comme le reste.

       5.f.10 [x] **SURV — le remplisseur de checklist, et un indécidable qui se compte
           quand même** — fait le 15 octobre 2026.

           **Quarante-deux contrôles ; 30 gestes couverts sur 310.**

           ── Le dernier gros bloc du volet ──

           `execOpenChecklistFiller` ouvre un éditeur **plein écran** : il se superpose à
           tout, replie la barre du portail, et mémorise son état pour le restaurer en
           partant. Le jeu d'essai y met **141 items en 31 regroupements**, avec quatre
           statuts — Satisfaisant, Non Satisfaisant, Non Applicable, Non Évalué.

           | Geste | Vérifié |
           |---|---|
           | `execOpenChecklistFiller` | `#execChkFillerWrap` est là, avec des items **et** des regroupements |
           | `execChkFillExpandAll` | **les deux sens** : tous ouverts, puis aucun |
           | `execChkFillApplyFilter` | un terme introuvable réduit à **zéro** ligne visible, la remise à zéro les rend **toutes** |
           | `groupsEl:change` | un statut choisi, et la réponse **relue chez le serveur** |
           | `execCloseChecklistFiller` | le remplisseur n'est plus là |

           **Aucun de ces contrôles n'écrit 141 ni 31.** Ils exigent qu'il y ait des items
           et des regroupements, et comparent les états **entre eux** : « autant d'ouverts
           que de regroupements », « autant de lignes rendues qu'avant la recherche ». Un
           modèle de checklist changé ne doit pas faire rougir une mesure de pliage.

           ── Compter les regroupements, non les lignes ──

           La première mesure du dépliage comptait les **lignes** : 141 déplié, 141 plié.
           Le contrôle aurait été vert dans un sens et rouge dans l'autre sans que le geste
           soit en cause — `details.exec-chk-grp` ferme ses enfants par le rendu, non en
           les retirant du document. La propriété qui compte est `[open]` sur le
           regroupement. *L'assertion doit viser la propriété qui change, et non celle qui
           se laisse compter.*

           ── Une limite nommée plutôt qu'une assertion vide ──

           Le remplisseur replie la barre du portail et la restaure en partant. **Ce
           contrôle n'est pas écrit** : `.portal-wrapper` vit dans le cadre du portail,
           hors de la page du module que la suite pilote. Un `querySelector` y rendrait
           `null` avant comme après, et une assertion sur deux `null` égaux serait verte
           sans rien éprouver. Elle est déclarée manquante — c'est tout ce qu'on peut en
           dire honnêtement d'ici.

           ── Un indécidable qui se compte quand même ──

           J'avais annoncé que couvrir `groupsEl:change` **ne lèverait pas** le compte, ce
           geste étant l'un des cinq **indécidables** de SURV : un écouteur délégué posé
           sur une variable locale, que l'extracteur ne sait rattacher à aucune cible
           nommée. La mesure dit 25 → **30**, et non 29 : il est compté.

           Les deux chiffres ne parlent pas de la même chose. « Indécidable » est une
           propriété **statique** — l'extracteur ne sait pas nommer la cible ; « exercé »
           est une propriété **dynamique**, relevée par le mouchard à l'exécution. Un geste
           qu'on ne sait pas rapprocher de son origine se laisse très bien éprouver. Le
           compte des indécidables reste donc à 5, inchangé, pendant que la couverture
           monte. *Une mesure qu'on croit comprendre se vérifie comme les autres.*

       5.f.11 [x] **SURV — les exports : une méthode annoncée qui n'avait pas
           d'objet, et 74 lignes qui en ombrageaient 60** — fait le 15 octobre 2026.

           **Quarante-cinq contrôles pour SURV ; 33 gestes sur 310. Et huit
           contrôles de plus dans la suite HTTP : 111.**

           ── La méthode que j'avais annoncée était fausse ──

           En clôturant 5.f.10, j'ai écrit que les exports seraient « éprouvés
           par la **réponse HTTP** — code, type, taille — et non par une fenêtre
           qu'un navigateur sans tête rend mal ». Lecture faite, **la plupart ne
           parlent pas au serveur** : `execExportConstatations` en classeur
           fabrique un `Blob` et le télécharge par une ancre ; les fiches en PDF,
           comme `execDownloadRapport`, composent le document et l'ouvrent par
           `window.open` + `document.write`. Il n'y a pas de réponse HTTP à
           mesurer, parce qu'il n'y a pas de requête.

           *Une méthode s'arrête sur ce que le code fait, jamais sur ce que son
           nom laisse croire qu'il fait.* « Exporter » ne dit pas qui fabrique.

           ── Ce qui passe bien par le serveur, et son contrat ──

           Un chemin fait exception : les fiches **en Word**. Et le détour est
           motivé — une URL `blob:` téléchargée depuis une iframe est ignorée
           sans message par certains navigateurs, ce que la route écrit en
           commentaire. Le front dépose donc le document composé, puis le
           réclame par un GET.

           Ce dépôt a un contrat qui méritait d'être tenu, et il l'est :

           | Propriété | Éprouvée |
           |---|---|
           | un document vide est refusé | **400** |
           | le dépôt rend un jeton | 32 caractères hexadécimaux |
           | la remise | **200**, `application/msword`, `nosniff`, `attachment` au bon nom |
           | le contenu | rendu **intact** |
           | **usage unique** | la seconde réclamation : **404** |
           | un jeton inventé | **404** |
           | **nominatif** | un autre compte authentifié, jeton valide et non consommé : **404** — et le déposant l'obtient toujours |

           Huit contrôles dans `execution.smoke.js`, et non dans la suite de
           navigateur : ce sont des propriétés de route. Ils sont placés **avant**
           le bloc du privilège Prestataire, qui change l'identité du compte
           d'essai pour de bon — l'ordre, encore.

           Une chose n'y est **pas** contrôlée, et c'est écrit sur place : la
           route préfixe le document d'une BOM pour Word, mais le décodeur de
           `fetch` retire une BOM de tête avant que le texte nous parvienne.
           L'affirmer d'ici serait affirmer une propriété du décodeur, non de la
           route.

           ── L'aperçu du rapport, et ce qu'il prouve de plus ──

           `execPreviewRapport` est le geste par lequel un valideur lit ce qu'il
           va valider. Trois contrôles, à l'étape Validation :

           - le cadre est rendu, **et l'iframe du document est là** — sa seule
             présence prouve que `execDownloadRapport` a rendu un document ;
           - le pavé d'observations est **ouvert à l'écriture**, parce que le
             compte peut valider et que le rapport est « soumis » : c'est une
             branche de permission, et c'est elle qu'on éprouve ;
           - une observation saisie est enregistrée et **relue chez le serveur**,
             puis le retour ramène le volet à sa décision — le bouton de
             validation est repris **après** le retour, l'aperçu ayant remplacé
             le contenu du volet.

           Trois gestes de plus : `execPreviewRapport`, `execSaveApercuComments`,
           `execBackToValidation`. J'en annonçais **quatre** :
           `execDownloadRapport` ne compte pas, et l'instrument a raison — un
           geste est un gestionnaire atteignable **depuis le balisage**, non une
           fonction appelée par une autre. L'aperçu l'appelle en interne ; son
           bouton « Exporter PDF », lui, n'a pas été cliqué.

           ── 74 lignes mortes qui ombrageaient 60 vivantes ──

           `execPreviewRapport` était déclaré **deux fois** : dans
           `exec-rapports.js`, puis dans `exec-fiche.js`. Deux `function` du même
           nom au premier niveau de scripts classiques ne font pas une erreur —
           **la dernière l'emporte, en silence**. `index.html` charge
           `exec-rapports.js` en 105 et `exec-fiche.js` en 108.

           Je ne l'ai pas déduit de l'ordre des balises : mesuré dans le
           navigateur, `execPreviewRapport.toString()` portait bien le corps
           d'`exec-fiche.js`, qui le publie d'ailleurs explicitement sur
           `window`. Les 74 lignes d'`exec-rapports.js` sont supprimées, une note
           à leur place. Les deux auxiliaires qu'elles appelaient —
           `execBackToValidation`, `execSaveApercuComments` — sont appelés par la
           version vivante : ils restent.

           Effet secondaire mesuré, et instructif : l'inventaire est passé de
           **503 à 500 occurrences** pour **310 noms inchangés**. Les trois
           occurrences retirées étaient des **copies** de noms qui vivent
           ailleurs. Le garde-fou de dérive a signalé l'écart de lui-même.

           ── Le même défaut ailleurs, et pourquoi je n'y touche pas ──

           Un garde-fou refuse désormais qu'un nom soit déclaré deux fois sur une
           page de module. Sur les six pages, il trouvait **deux** cas. Le second
           est dans PR, et il est plus grave :

           `renderParamIndices` est déclaré **deux fois dans le même fichier**
           (`pr-parametres.js`, lignes 99 et 691), et les deux versions ne font
           pas la même chose. La **vivante est la seconde**, et c'est
           l'**ancienne** : elle n'oppose aucun contrôle de rôle. La **morte est
           la plus récente**, reprise de PESSCO : elle **désactive les champs**
           pour un compte qui n'est pas M1 Administrateur et masque le bouton
           d'enregistrement.

           L'autorité, elle, est tenue par le serveur : `PUT /api/indices` exige
           le rôle Gestionnaire, et son refus est éprouvé depuis longtemps
           (profil-risque, « barème des indices non réinscriptible », **403**).
           **L'ombrage ne fabrique donc pas une faille, mais une interface qui
           ment** : un non-gestionnaire voit un formulaire ouvert et un bouton
           qui sera refusé.

           Je ne le répare pas. Ici, contrairement à SURV, **la version morte est
           celle qu'on voudrait garder** : supprimer la plus récente pour
           « corriger le doublon » serait décider à la place de la maîtrise
           d'ouvrage. Le cas est donc **déclaré** dans le garde-fou, avec tout ce
           que la mesure en sait — sur le modèle de `PAGES_SANS_CHEMIN`. *Une
           déclaration n'excuse pas ; elle empêche d'oublier.*

           ── Ce que ce pas ne couvre pas, et comment il le couvrira ──

           Le point était « les exports et les fiches » : il est fait **à
           moitié**, et le reste est nommé. Les exports à fenêtre et à `Blob`
           vivent dans l'onglet « Constatations » du volet, qu'un sous-onglet de
           la rédaction ouvre. Leur méthode est arrêtée — capturer le **produit**
           du geste en interceptant `window.open` et `URL.createObjectURL`, ce
           qui prouve le document composé et **non** son rendu ni son
           téléchargement, limite à écrire —, mais ils demandent leur propre
           ronde de navigation. Je préfère le dire que l'écrire à l'aveugle.

       5.f.12 [x] **SURV — les exports par leur produit, la constatation
           engendrée, et un nettoyage qui n'a presque rien trouvé** — fait le
           15 octobre 2026.

           **Cinquante-et-un contrôles pour SURV ; 38 gestes sur 310.**

           ── Mesurer le code mort avant d'écrire : l'ordre, encore ──

           Le nettoyage est venu **en premier**, et non en dernier : couvrir un
           geste qu'on s'apprête à supprimer est du travail perdu. Trois
           instruments, et deux résultats contre-intuitifs :

           | Ce qui a été cherché | Trouvé |
           |---|---|
           | fonctions déclarées et jamais atteintes, par page de module | **0** sur les six pages — les 544 de SURV sont toutes utilisées |
           | fichiers `.js`/`.css` qu'aucune page ne charge et qu'aucun code ne nomme | **0** |
           | règles de style sans porteur | **4**, celles de `.btn-back-portal` |

           Le dépôt est plus propre que je ne le supposais, et le dire vaut mieux
           que de produire un nettoyage pour justifier la demande. Le premier
           instrument a d'ailleurs failli mentir : son critère rendait **0** dès
           la première passe, et il a fallu le contre-essayer — 544 fonctions
           vues, minimum **1** mention hors déclaration, et les dix plus rares
           vérifiées une à une. Toutes vivantes. *Un instrument qui rend zéro se
           vérifie exactement comme un qui rend beaucoup.*

           Les quatre règles de `.btn-back-portal` sont retirées de
           `oasis-module.css`. Elles avaient été **explicitement** gardées hors
           de portée du garde-fou de 5.e.8, au motif qu'elles servaient « les
           shells d'avant la reprise ». Tous sont repris, et deux contrôles le
           vérifient — l'un sur la source, l'autre sur le DOM. La justification
           avait expiré sans que personne la relise. Un garde-fou étroit la
           remplace. *Une mise en forme sans porteur est du code mort qui se lit
           comme une intention.*

           Ce garde-fou a d'ailleurs **rougi sur ma propre note** : sa première
           version interdisait le nom partout dans la feuille, et la note qui
           expliquait la suppression le contenait. Un garde qui interdit un nom
           jusque dans la prose qui en raconte l'histoire empêche d'écrire cette
           histoire. Les commentaires sont donc retirés avant la mesure — même
           leçon que le blanchiment du relevé des gestes. *Un contrôle porte sur
           ce que le code fait, jamais sur ce qui l'explique.*

           ── Les exports, par leur produit ──

           Les quatre exports de la rédaction sont cliqués, et leur produit
           capturé : `window.open` et `URL.createObjectURL` sont relayés le temps
           des clics.

           | Geste | Vérifié |
           |---|---|
           | `execExportConstatations` | un `Blob` typé tableur, **toutes ses lignes de la largeur de son en-tête** |
           | `execFichesConstatDossier` | une page complète et garnie |
           | `execExportFicheConstat` | idem |
           | `execExportFicheSuivi` | idem |

           Le classeur n'est pas éprouvé sur son contenu mais sur sa **forme** :
           autant de colonnes à chaque ligne que dans l'en-tête. C'est une
           propriété de la table, qui ne se dément pas si le jeu d'essai change.

           **Ce que cela ne prouve pas est écrit dans le fichier** : ni que le
           navigateur ouvre la fenêtre, ni qu'il enregistre le fichier —
           seulement que le geste a fabriqué le bon document et l'a remis au bon
           mécanisme. *Un relais mesure le geste jusqu'à la porte, jamais
           au-delà.*

           Les variantes **Word** ne sont pas cliquées ici, et pour une raison
           nommée : elles posent `window.location.href` sur la pièce jointe, ce
           qui emporterait la page et la ronde avec. Leur chemin passe par le
           serveur, et il est éprouvé pour lui-même en 5.f.11.

           ── La constatation engendrée depuis un item ──

           `execChkFillGenConstatation` transforme un item non satisfaisant en
           constatation. Trois contrôles :

           - le bouton est rendu pour **chaque** item mais masqué tant que le
             statut n'est pas non satisfaisant : masqué avant, **visible après**.
             Lequel l'est ne se devine pas d'un libellé — l'écran garde sa propre
             notion dans `_execChkFillerCtx.nonSatIds`, et c'est elle qu'on lit.
             *Deviner d'après un libellé éprouverait ma lecture du français, non
             la règle de l'écran* ;
           - la constatation est **relue chez le serveur**, son `cas_type`
             commence par « Checklist — », et elle porte l'identifiant de l'item ;
           - **le geste se referme sur lui-même** : l'item pourvu voit son bouton
             désactivé, et ne peut plus en engendrer.

           ── Et la cascade, qu'il a fallu étendre ──

           Cette constatation est créée par un geste, non par la chaîne d'API du
           début : la suppression finale du dossier devait donc l'emporter aussi.
           L'assertion de cascade ne regardait que la notification et les
           rapports ; elle compte désormais les constatations, et son libellé le
           dit. Vert du premier coup — mais il ne l'était par **rien** avant que
           ce contrôle existe. *La cascade se mesure sur tout ce que la ronde a
           créé, non sur ce dont on se souvient qu'elle a créé.*

       5.f.13 [x] **Les cinq écrans restants sont inventoriés — et le plus
           converti des six était le seul qu'on ne mesurait plus** — fait le
           15 octobre 2026.

           ── Les six inventaires, et ce qu'ils disent ──

           | Écran | Noms | Occurrences | Couverture |
           |---|---|---|---|
           | SURV (`execution`) | 310 | 500 | **38 exercés** |
           | RAMP (`ramp`) | 207 | 362 | *non mesurée* |
           | PR (`profil_risque`) | 94 | 185 | *non mesurée* |
           | PLAN (`planification`) | 92 | 133 | *non mesurée* |
           | CARE (`mesures`) | 89 | 143 | *non mesurée* |
           | DROITS (`droits`) | 15 | 30 | *non mesurée* |

           Les chiffres annoncés jusqu'ici venaient d'un `grep` grossier et
           étaient faux : RAMP comptait « 365 occurrences », il en porte **362**
           pour 207 noms ; PR « 186 » contre 185 ; CARE « 145 » contre 143.
           L'écart est petit, mais un dénominateur approché n'est pas un
           dénominateur.

           ── « Non mesuré » n'est pas « 0 % », et la différence tenait à un
              `||` ──

           Le lanceur écrivait `ecran.suite || 'parcours'`. Un écran de module
           ajouté sans suite aurait donc fait tourner **le parcours du portail**,
           qui ne clique rien dans un module : le relevé aurait annoncé
           **0 geste exercé sur 207**.

           Ce zéro-là est le pire des résultats, parce qu'il est **indiscernable
           du vrai**. « 0 sur 207 » se lit « cet écran n'est pas couvert » quand
           il faudrait lire « cet écran n'est pas mesuré ». C'est précisément la
           faute que l'entrée du portail dénonce douze lignes plus haut dans le
           même fichier, et elle serait rentrée par la porte de la valeur par
           défaut.

           `suite: null` déclare donc l'absence : l'outil fige l'inventaire et
           **ne prétend à aucune couverture**. Le défaut implicite est supprimé —
           un écran sans `suite` est refusé plutôt que mesuré de travers. Et deux
           garde-fous tiennent la distinction : la ligne imprimée à chaque
           campagne dit « couverture non mesurée, pas de suite de navigateur », et
           la déclaration exige `_couverture_non_mesuree: true` en **refusant**
           un chiffre. *Un zéro déclaré se lit comme une mesure ; celui-là n'en
           est pas une.*

           ── DROITS rendait zéro, et ce n'était pas une panne ──

           Le relevé de DROITS a d'abord rendu **aucun geste**, et l'outil a
           traité ce zéro comme un chemin faux. Il ne l'était pas : DROITS est le
           seul écran **entièrement converti**, il n'a plus aucun fichier
           JavaScript qui lui soit propre, et ses gestionnaires sont des
           propriétés JSX — `onClick={fermer}`, `onClick={() => ouvrir(x)}`.

           Ni attribut de balisage, ni `addEventListener`, ni propriété d'un
           élément du DOM : **les trois formes que l'extracteur savait lire ne le
           voyaient pas**. L'écran en porte trente.

           C'est la faute du portail poussée à son terme — *un dénominateur qui
           baisse à chaque conversion*. Ici il ne baissait pas, il
           **disparaissait** : la conversion achevée d'un écran se serait
           accompagnée de l'arrêt silencieux de sa mesure, et **le plus converti
           des six écrans était le seul qu'on ne mesurait plus**. Le succès de la
           migration effaçait l'instrument qui la juge.

           Une **quatrième forme** est ajoutée, « propriété JSX », avec son
           compteur d'accolades — aucune expression régulière n'équilibre
           `onClick={() => f({a: 1})}`. Elle compte les **trente** que `grep`
           compte, en 15 noms.

           Et son nommeur a demandé deux règles, les mêmes que les autres :

           - **une flèche est une forme, non un nom.** `onClick={() => ouvrir(x)}`
             est le geste « ouvrir » ; le nommer par sa flèche ferait deux gestes
             de deux flèches qui appellent la même fonction ;
           - **une garde n'est pas un geste.** `(e) => { if (e.target ===
             e.currentTarget) surFermer(); }` se nommait **« if »** — le premier
             mot d'un bloc n'est pas toujours un nom. Même règle que la garde
             `event.stopPropagation` de 5.f.0, sous une autre forme : le geste est
             ce que la garde **protège**.

           ── Deux garde-fous qui ont buté sur la prose, en deux pas ──

           Celui du style a rougi sur la note expliquant la suppression (n° 5.f.12),
           et celui du `js` d'un module converti sur la phrase décrivant la
           disparition de ce répertoire. La réponse n'est pas la même des deux
           côtés, et c'est le point :

           - le premier portait sur un fichier de style, où le commentaire est
             **prose par construction** : on le retire avant de mesurer ;
           - le second porte sur n'importe quel fichier suivi, où un chemin en
             JSON peut très bien être une **donnée qu'un code lit**. Le garde
             reste strict, et c'est la phrase qui a été réécrite.

           *Un garde-fou qui interdit une chaîne finira par rencontrer le texte
           qui explique pourquoi elle a disparu. La question n'est pas s'il faut
           l'assouplir, mais si le fichier qu'il lit distingue le code de ce qui
           le commente.*

       5.f.14 [x] **RAMP a sa suite de navigateur — et le tour des pages ne
           couvrait qu'un seul geste** — fait le 15 octobre 2026.

           **Seize contrôles ; 24 gestes sur 207.**

           ── Un tour de pages ne couvre presque rien, et il faut le dire ──

           La première version de cette suite montait l'écran, tenait ses
           contrats et cliquait les sept pages. Sept clics, et la mesure a rendu
           **1 geste exercé sur 207** — parce que les sept boutons de la barre
           appellent tous `rampNavigateTo`, un seul nom.

           Le chiffre est juste, et il enseigne où est la valeur d'un tour de
           pages : **dans les contrats qu'il tient**, non dans sa couverture. La
           barre porte ce que la source déclare, toute page de l'aiguillage est
           atteignable, aucune ne déborde, la console reste muette — quatre
           propriétés qui ne se mesurent qu'ainsi, et qui valaient à SURV sa
           découverte de quatre pages orphelines. Mais couvrir, c'est exercer les
           gestes **des** pages, pas celui qui mène à elles.

           D'où la ronde qui suit, qui n'écrit **rien en base** : volets ouverts
           et refermés, recherche dépliée, saisie et vidée, sous-onglets
           parcourus, fenêtres ouvertes et refermées, trois exports capturés par
           relais. **1 → 24**, soit le même rapport que SURV (38/310).

           ── RAMP s'en sort mieux que SURV sur l'atteignabilité ──

           Le contrôle écrit pour SURV, où **quatre** pages sur treize n'étaient
           atteignables par rien (n° 5.f.2), a été repris ici — et il passe.
           `RAMP_NAV` déclare huit pages, la barre en montre **sept**, et la
           huitième (« Mes Utilisateurs ») est soumise à un droit confié. Le seul
           cas de l'aiguillage sans entrée de menu, `inspection`, s'ouvre par le
           bouton « Traiter » de la table des inspections, dont il est la suite.

           Le contrôle lit donc les **gardes** de `RAMP_NAV` — `aac`,
           `prestataire`, `reserve` — et n'exige dans la barre que les pages qui
           n'en portent aucune. *Un contrôle qui exigerait les huit mesurerait sa
           propre ignorance des droits.*

           ── La même faute, une troisième fois, et pourquoi elle revient ──

           Le contrôle des six sous-onglets des paramètres a rougi sur des
           onglets qui marchent : il comparait les **160 premiers caractères** de
           la page, identiques pour les six — le haut de la page est la barre
           d'onglets elle-même. Mesuré : les six panneaux portent 49 210, 2 276,
           29 125, 11 929, 13 724 et 4 729 caractères, et six en-têtes de table
           distincts.

           C'est la troisième fois en deux jours qu'une assertion vise une
           représentation plutôt que la propriété qui change — après
           `.ramp-slider`, qui **survit** à la fermeture du volet quand c'est
           `.ramp-slider-body` qui disparaît, et après les lignes d'un
           regroupement replié, qui ne bougent pas (n° 5.f.10).

           Le contrôle vise désormais **ce qu'un référentiel tabule** — les
           intitulés de ses colonnes le nomment —, et vérifie en plus que
           l'onglet actif suit le clic. Celui des partages régionaux, qui passait
           sur un préfixe de 120 caractères, a été corrigé par la même occasion :
           il y passait **par chance**, et une chance n'est pas une mesure.

           ── Un contrôle qui n'exige pas trois produits ──

           Trois exports sont cliqués ; le contrôle exige **au moins un**
           document remis à son mécanisme, et non trois. Le bac n'a ni inspection
           ni écart : ces deux exports peuvent légitimement n'avoir rien à
           produire et le dire par un message. *Exiger trois serait affirmer une
           propriété du jeu d'essai, non des gestes.*

           ── Et un nom de suite choisi pour l'outil ──

           La suite s'appelle `ramp-navigateur` et non `ramp` : le lanceur filtre
           par `nom.includes(filtre)`, et le relevé des gestes lance la suite par
           son nom. Deux noms dont l'un contient l'autre lui en feraient lancer
           deux, et la mesure porterait sur une campagne qui n'est pas la sienne.

       5.f.15 [x] **La ronde d'une fiche d'inspection — et une liste qui n'est
           pas l'enregistrement** — fait le 15 octobre 2026.

           **Vingt-six contrôles ; 38 gestes sur 207 (18 %).**

           ── Le cycle, jumeau de celui du dossier de SURV ──

           | Palier | Vérifié chez le serveur |
           |---|---|
           | formulaire ouvert | la date est **aujourd'hui**, le type **SAFA** |
           | items | dépliés puis repliés tous, et un regroupement seul |
           | saisie | trois listes, une immatriculation, un item contrôlé, un inspecteur |
           | `rampEnregistrerPoi` | `brouillon`, référence `POI-…`, en-tête et équipe portés |
           | `rampSoumettrePoi` | `soumis`, **et l'item contrôlé que la route exige** |
           | la soumission | ouvre `rampValiderPoi` et `rampRenvoyerPoi` |
           | `rampConfirmerRenvoi` | motivé par un commentaire, ramène à `brouillon` |
           | `rampConfirmerValidation` | `validee`, **et une inspection inscrite aux états** |
           | suppression de la fiche validée | **200** — réversible jusqu'au bout |

           ── Ce que la validation laisse derrière elle ──

           Supprimer la fiche validée rend 200, mais **l'inspection qu'elle a
           produite lui survit**. C'est juste — l'inspection est l'acte officiel,
           elle ne part pas avec son brouillon — et c'est une **contrainte sur la
           ronde** : sans ce constat, elle aurait laissé une inspection dans le
           bac, et le contrôle suivant aurait hérité d'un état qu'il n'a pas
           créé. La ronde efface donc les deux, et un contrôle l'affirme.

           *Ce qu'un geste crée ne se devine pas de son nom : il se relève.*

           ── Une liste n'est pas l'enregistrement ──

           Le contrôle de la soumission a rougi sur `itemsControles: 0`, alors
           que la route de soumission **refuse** sans item contrôlé et qu'elle
           avait accepté. La contradiction n'était pas dans l'écran.

           `GET /poi` rend `liste.map(resume)` : un résumé qui porte le statut,
           l'en-tête et l'équipe, mais **pas les items**. Je mesurais la
           **projection** au lieu du fait. L'enregistrement complet se lit par
           `GET /poi/:id`.

           C'est une variante nouvelle d'une faute connue : après l'assertion qui
           visait une représentation (`className` au lieu de la classe,
           `.ramp-slider` au lieu de son corps, le haut d'une page au lieu de son
           panneau), celle-ci visait une **autre source** de la même donnée. *Un
           point de lecture choisi pour sa commodité n'est pas forcément celui
           qui porte la vérité.*

           ── Et une case à cocher qui perdait son propre clic ──

           `element.click()` sur la case d'un item ne portait pas : son
           gestionnaire redessine la table des items. Poser `checked` puis
           dépêcher `change` porte. Mesuré dans les deux sens avant d'être écrit,
           et c'est la seule raison pour laquelle la ronde a tenu — un item non
           contrôlé fait refuser la soumission, et le refus serait venu dix
           contrôles plus loin.

           ── Comment les champs se visent, sans un seul identifiant ──

           Aucun champ du formulaire ne porte d'`id` ni de `name` : ils sont liés
           par leur gestionnaire, `oninput="rampPoiChamp('immatriculation', …)"`.
           Le contrôle les vise donc **par la liaison que l'application déclare
           elle-même**, ce qui est plus sûr qu'une position dans la grille et se
           lit. Et ce qu'exige la soumission n'a pas été devinée : la route
           l'écrit, et son premier refus l'a dit mot pour mot — *un 400 n'est pas
           une énigme.*

       5.f.16 [x] **DROITS, premier écran couvert à 100 % — et le succès de la
           migration effaçait l'instrument qui la juge** — fait le 15 octobre 2026.

           **Douze contrôles ; 15 gestes sur 15.**

           ── La question qui valait plus que quinze gestes ──

           DROITS est le plus petit des six écrans. Il a été pris avant PLAN,
           CARE et PR pour une autre raison : il est le seul **entièrement
           converti**, et il répondait à une question qu'aucun autre ne posait.
           *Le mouchard voit-il les gestionnaires d'un écran en React ?*

           Mesuré avant d'écrire une seule assertion : **non**. Après un vrai
           clic sur un bouton de cet écran, le journal du mouchard restait vide.
           React ne pose ni attribut `onclick` ni propriété sur l'élément : il
           attache **un** écouteur par type à la racine et distribue lui-même.
           Les trois lectures du mouchard passaient à côté de tout.

           C'était la panne la plus sournoise du chantier. L'écran **le plus
           avancé** dans la migration était le seul dont la couverture serait
           restée à zéro, et chacune des quatre conversions à venir aurait éteint
           sa mesure en silence. **Le succès de la migration effaçait
           l'instrument qui la juge.**

           ── Une quatrième lecture, et un seul nommage ──

           React laisse ses props sur le nœud, sous une clé `__reactProps$<aléa>`.
           Le mouchard remonte la lignée, y cherche le gestionnaire, et garde **la
           source de la fonction** — non son nom tiré sur place. Le nommage
           appartient au côté Node, qui applique `nomDuGestionnaireJsx`, **la
           même fonction que l'extracteur statique**. *Deux côtés qui nomment
           séparément finissent par nommer différemment* : c'est la leçon payée
           en 5.f.3, et elle n'était pas à repayer.

           Deux conditions ont rendu la chose possible, et elles ont été
           mesurées : esbuild ne minifie pas en développement, donc
           `fn.toString()` rend `() => surPage("audit")` et non du code mangé ; et
           une flèche anonyme reçoit de JavaScript le nom de la **propriété** qui
           la porte — `onClick` —, qui n'est pas un nom de geste mais le nom de
           la place. On nomme alors par la source.

           ── Un contrôle vert qui ne prouvait pas la mesure ──

           À 14 sur 15, le seul geste non reconnu était `surRecherche` — **dont le
           contrôle passait** : la table se restreignait, et se rendait. Le geste
           partait, le mouchard ne le voyait pas.

           La cause : **`onChange` de React n'est pas le `change` du DOM**. React
           l'appelle à chaque frappe, c'est-à-dire sur `input`. Le mouchard ne
           cherchait qu'`onInput`.

           *Un contrôle vert ne prouve pas que la mesure a vu le geste.* Les deux
           instruments sont indépendants, et c'est précisément pourquoi ils se
           contredisent utilement.

           ── Trois gestes simulés qui ne portaient pas, et un qui portait trop ──

           | Ce qui a été essayé | Ce qui s'est passé |
           |---|---|
           | `input.value = …` puis `input` | **rien** — le suivi de valeur de React ignore une écriture impérative. Il faut de **vraies frappes** |
           | `radio.checked = true` puis `change` | **rien** — même cause. Un vrai `click()` porte |
           | `select.value = …` puis `change` | **porte** — et c'est ce qui rendait l'écart difficile à voir |
           | `case.click()` (SURV, 5.f.15) | **perdait son propre clic**, le gestionnaire redessinant la table |

           *Le même geste simulé ne vaut pas pour tous les champs, et la seule
           façon de le savoir est de regarder le résultat.*

           ── Et deux fautes de méthode, dont une déjà payée ──

           **Un contrôle qui ne rétablit pas ce qu'il a changé fait mentir ceux
           qui le suivent.** Le vidage de la recherche par triple clic a échoué
           sans bruit ; la table est restée filtrée sur une ligne, et **quatre
           contrôles ont rougi en cascade** — la fenêtre d'un compte, le
           privilège, l'enregistrement, le journal. Aucun de ces gestes n'était
           en cause. Un seul correctif les a rendus tous les quatre.

           **Une ligne ne se désigne pas par son texte.** Le contrôle de
           l'écriture cherchait `tr.textContent.includes('admin@anac.bj')` — or
           « superadmin@anac.bj » **contient** « admin@anac.bj ». Il a ouvert la
           fenêtre du compte de sa propre session, lui a changé son privilège,
           puis a « rétabli » un compte que rien n'avait touché : le contrôle du
           retour en arrière était **vert sans rien prouver**, et celui de
           l'écriture rouge sur un geste qui marche.

           C'est la faute de 5.f.7 par une autre porte — là, une ligne était
           désignée par son **rang** ; ici, par une **sous-chaîne** de son texte.
           La désignation se fait sur une cellule **égale** au nom.

           ── Ce que la ronde écrit, et ce qu'elle rend ──

           Le privilège d'un compte est le seul geste de cet écran qui écrit. Il
           est éprouvé comme les autres : relevé chez le serveur, changé, relu,
           **puis rétabli et relu encore**. Sans le dernier pas, la campagne
           suivante hériterait d'un compte dont cet essai aurait changé les
           droits — et l'écran règle l'espace **PLAN**, dont d'autres suites
           dépendent.

           Une portée n'y est pas ajoutée, et c'est délibéré : `enregistrer`
           refuse une ligne sans domaine, pose une erreur et **sort sans sauver**.
           La portée s'exerce dans la fenêtre qui ne sauvegarde pas.

       5.f.17 [x] **PLAN — et la bonne assertion était écrite dans le geste
           lui-même** — fait le 15 octobre 2026.

           **Treize contrôles ; 20 gestes sur 92 (22 %).**

           Le quatrième écran à recevoir sa suite, et le patron ne change plus :
           la barre conforme à la source, l'atteignabilité de toute page de
           l'aiguillage, le tour des pages par de vrais clics, puis la ronde des
           gestes **des** pages — volets et fenêtres ouverts puis refermés,
           bascules dans les deux sens, export capturé par relais.

           Deux points propres à cet écran :

           - **Sa septième page n'a aucune entrée de menu, et reste
             atteignable.** « plan-detail » s'ouvre depuis la table des plans en
             posant `currentPage`, et non par un appel nommé. Le contrôle lit
             donc **les deux chemins** — `planNavigateTo('…')` et
             `currentPage = '…'`. Un contrôle qui n'aurait lu que le premier
             aurait dénoncé une page orpheline qui ne l'est pas.
           - **Le volet du calendrier a trois gestes qui le redessinent.**
             Changer d'année, défiler, revenir à aujourd'hui : le contrôle vérifie
             qu'il reste **garni** après chacun — un geste qui viderait le volet
             passerait sinon, puisque le volet serait toujours là.

           ── La quatrième fois que l'assertion visait la grandeur la plus
              visible ──

           Le contrôle de l'accordéon a rougi sur un geste qui marche : il
           comptait les lignes de la table, **34 avant, 34 pendant, 34 après**.
           `planAccBasculer` bascule une classe `expanded` sur son conteneur et
           pose `aria-expanded` sur son en-tête ; le dépliage est affaire de
           rendu, non de document.

           C'est la quatrième du genre, après `.ramp-slider` qui survit à la
           fermeture du volet, le haut d'une page pris pour son panneau, et les
           lignes d'un regroupement replié. Le motif est toujours le même : je
           vais vers la grandeur **la plus facile à compter** au lieu de celle
           que le code change.

           Et ici, le remède était sous les yeux : le geste **nomme** la
           propriété qu'il modifie. *La bonne assertion est souvent écrite dans
           le geste lui-même.* Elle est de surcroît la meilleure : `aria-expanded`
           est ce qu'un lecteur d'écran lit, de sorte que le contrôle éprouve
           maintenant l'accessibilité en même temps que la bascule.

           Le geste a d'ailleurs une **variante clavier**, `planAccClavier`, et
           elle est exercée : *un en-tête qui se clique mais ne répond pas à
           Entrée n'est pas un bouton.*

       5.f.18 [x] **CARE et PR — les six écrans sont mesurés, et PR porte une
           page orpheline de plus** — fait le 16 octobre 2026.

           **Dix contrôles pour CARE, douze pour PR. 11 gestes sur 89, 9 sur 94.**

           Le jalon de la suite 5.f : **les six écrans de module ont désormais
           leur suite de navigateur**, et plus un seul n'est dispensé pour
           absence d'instrument. La ligne imprimée à chaque campagne porte six
           couvertures mesurées, aucune « non mesurée ».

           | Écran | Noms | Exercés |
           |---|---|---|
           | DROITS | 15 | **15 — le plafond** |
           | SURV | 310 | 38 |
           | RAMP | 207 | 38 |
           | PLAN | 92 | 20 |
           | CARE | 89 | 11 |
           | PR | 94 | 9 |

           Les deux derniers chiffres sont modestes, et la raison est dans les
           écrans : CARE et PR ont **peu de gestes de lecture**. L'essentiel de
           leur surface écrit — qualifier une carence, instruire une mesure dans
           son circuit à cinq statuts, créer et valider une évaluation, verser un
           document. Les rondes d'écriture les feront monter ; le tour des pages
           n'y pouvait pas grand-chose.

           ── PR porte une page que rien n'ouvre ──

           Le contrôle écrit pour SURV, où quatre pages sur treize étaient dans
           ce cas (n° 5.f.2), en a trouvé **une** ici, et elle est réelle :
           `'plans'` n'apparaît **que** dans le `case` de l'aiguillage. Pas
           d'entrée dans `NAV_CONFIG`, aucun `navigateTo('plans')`, aucune
           affectation de `currentPage` — vérifié par un relevé de tout le
           module, et non supposé.

           `renderPlans()` vit dans `pr-plans.js` : **121 lignes, 8 gestes
           nommés, 12 occurrences**. Le module « Planification de la
           Surveillance » a depuis son propre écran, et cette vue en est
           probablement l'ancêtre — mais *« probablement » n'est pas une
           décision*. Elle est **déclarée** dans la suite, avec ce que la mesure
           en sait, et le contrôle refuse toute page sans chemin qui ne le serait
           pas.

           Le total du projet passe donc à **cinq** pages rendues et
           inatteignables : les quatre de SURV, et celle-ci. Ce sont les deux
           seules questions de code mort que les instruments ont trouvées et
           qu'ils ne peuvent pas trancher.

           ── Un élément SVG n'a pas de `click()` ──

           Le graphe des taux de PR porte son geste sur un `<rect>`.
           `SVGElement` n'hérite pas de `HTMLElement.click()` : l'appel lève
           « click is not a function », et **la suite entière s'est arrêtée** au
           premier passage — six contrôles perdus pour un geste. Un vrai
           `MouseEvent` dépêché vaut pour les deux familles d'éléments, et c'est
           désormais ce que fait l'auxiliaire de clic de cette suite.

           ── Trois sélecteurs visés à côté, et ce qu'ils ont en commun ──

           | Ce qui était mesuré | Ce qui l'est |
           |---|---|
           | `#mesModal` | **`#mesModalRoot`** — le premier n'existe pas, et rendait 0 sur une fenêtre bien ouverte |
           | `.accordion-item.expanded` | **`.accordion-body.expanded`** — lu dans `toggleAccordion`, qui nomme ce qu'il bascule |
           | deux clics sur « tout déplier » | **deux boutons distincts** — `expandCollapseAll(id, expand)` prend son sens en argument, et cliquer deux fois le même ne revient pas en arrière |

           Les trois ont la même origine : j'ai écrit le sélecteur **avant** de
           lire le geste. Les trois se sont corrigés en le lisant — et le
           troisième est le plus instructif, parce qu'il ne s'agissait pas d'un
           sélecteur mais d'une **hypothèse sur la forme du geste** : j'ai supposé
           une bascule là où l'écran offre deux commandes.

           ── Et l'ordre, une fois de plus ──

           Le contrôle des fenêtres de CARE cherchait la fenêtre d'une catégorie
           **après** avoir changé de sous-menu. Les catégories vivent dans le
           premier sous-menu : changer de panneau avait emporté le bouton, et le
           contrôle rendait « null » sur un geste qui marche. *Ce qui s'ouvre se
           prend là où il vit, et avant ce qui déplace.*

       5.f.19 [x] **SURV — le plan d'actions correctives, et un état qui ne
           s'atteint que par le cycle entier** — fait le 17 octobre 2026.

           **Cinquante-cinq contrôles ; 44 gestes sur 310.**

           La première ronde d'écriture prise par ordre de gisement :
           `exec-pac.js` portait **35 gestes nommés et zéro couvert**, le plus
           gros bloc intact de SURV.

           ── Un état qu'on ne pose pas, et qui coûte huit gestes ──

           Le PAC ne s'ouvre que pour une constatation **en vigueur**. Le premier
           essai a voulu poser son statut par l'API : **refusé, 400**. Le statut
           d'une constatation suit son cycle, il ne se décrète pas — et c'est une
           bonne propriété.

           Relevé palier par palier pour savoir **lequel** l'ouvre :

           | Palier | Statut de la constatation |
           |---|---|
           | création | `brouillon` |
           | dossier soumis | `brouillon` |
           | rapport validé | `brouillon` |
           | **rapport envoyé** | **`ouvert`** |
           | dossier clôturé | `ouvert` |

           C'est donc la **transmission du rapport** qui l'ouvre — et la ronde du
           dossier venait d'y passer. Le bloc est inséré là, et non dans une
           ronde à lui : *un état qui coûte huit gestes à atteindre ne s'atteint
           pas deux fois.*

           ── Une table vide sur une donnée bien créée ──

           Le premier relevé rendait « Suivi 0 » et aucun bouton de PAC, sur une
           constatation `ouvert` **en base**. Le client tenait ses données du
           montage : la chaîne d'API les avait créées derrière son dos.
           `execRefreshDynamic()` les relit, et la table porte alors « Suivi 1 ».

           C'est un geste de **montage**, non une assertion, et il est écrit dans
           la suite parce qu'il était la cause d'un rouge. *Une donnée créée hors
           de l'écran n'existe pour lui que lorsqu'il la relit.*

           ── Et le plan se lit où il s'écrit ──

           L'assertion lisait `constatation.pac.cause_primaire` et rendait `null`
           sur un enregistrement qui avait porté. `execSaveDraftPAC` enregistre un
           **tableau** `actions_correctives` au premier niveau de la
           constatation — lu dans `_collectPACData`, qui dit exactement ce qu'il
           assemble.

           Deuxième fois en deux jours qu'une assertion vise la mauvaise
           **source** plutôt que la mauvaise propriété, après la liste de POI qui
           n'était qu'un résumé (5.f.15). *Quand une écriture a réussi et qu'on
           lit `null`, c'est l'endroit où l'on lit qu'il faut vérifier d'abord.*

           ── Ce que ce bloc ne couvre pas, et pourquoi ce n'est pas sa faute ──

           `exec-pac.js` porte 35 gestes ; le côté AAC en offre **sept**, tous
           couverts. Les autres — soumettre le plan, l'accepter ou le renvoyer,
           déclarer la mise en œuvre, accepter ou refuser les preuves, solder la
           fiche — appartiennent à la **vue Prestataire**, ou à des états que
           seule cette vue fait naître : *c'est l'organisme inspecté qui propose
           son plan, et l'AAC qui l'arbitre.*

           Les couvrir demande de basculer de vue. C'est la prochaine ronde, et
           elle vaut double : elle couvrira le reste du PAC **et** la vue
           Prestataire, éprouvée côté serveur depuis longtemps et jamais à
           l'écran.

       5.f.20 [x] **SURV — la vue Prestataire, et le plan d'actions arbitré à
           deux** — fait le 19 octobre 2026.

           **Soixante-et-un contrôles ; 46 gestes sur 310.**

           ── Deux gestes de plus, et une dimension entière ──

           Le compte ne monte que de 44 à **46** : les cinq pages de la vue
           Prestataire appellent le même `execNavigateTo` que celles de l'AAC, et
           seuls `execSubmitPAC` et `execAccepterPAC` sont des noms nouveaux.

           Le chiffre dit mal ce que la ronde apporte, et il faut le dire
           franchement : ce qui est couvert ici n'est pas une poignée de gestes,
           c'est **un régime de l'écran** — la bascule de vue, les cinq pages
           qu'elle substitue aux sept, le périmètre de données qu'elle restreint,
           et l'arbitrage du plan d'actions **à deux acteurs**. Rien de cela
           n'était éprouvé à l'écran. *Une couverture se compte en gestes, mais
           ce qu'une suite éprouve ne s'y réduit pas.*

           ── Le PAC se joue à deux, et c'est la clé ──

           | Vue | Ce qu'elle offre sur le plan |
           |---|---|
           | AAC, FNC `ouvert` | saisir, enregistrer un brouillon, exporter — **sept** gestes |
           | Prestataire | **soumettre** le plan, verser des preuves |
           | AAC, FNC `pac_soumis` | **accepter**, ou **renvoyer au postulant** |

           Les gestes de l'arbitre **n'existaient pas** à l'état « ouvert » : le
           contrôle l'affirme dans les deux sens — présents après la soumission,
           absents avant. C'est l'organisme inspecté qui propose son plan, et
           l'Autorité qui l'arbitre, et l'écran le tient.

           ── Une bascule qui recharge la page, et qui persiste ──

           `execAppliquerVue` écrit la vue chez le serveur puis appelle
           `window.location.reload()` — « le rôle conditionne la navigation, les
           menus et le périmètre des données », dit son commentaire.

           Deux conséquences pour une suite. Il faut **réattendre le montage**
           après la bascule, et surtout il faut **revenir en vue AAC avant de
           finir** : la vue est persistée chez le serveur, et une campagne qui la
           laisserait sur « Prestataire » livrerait à la suivante un compte qui ne
           voit plus que cinq pages. La suite HTTP du module s'en protège déjà par
           un `PUT /vue` en tête, défensivement ; celle-ci se protège en
           **rétablissant**, ce qui est la même discipline que le reste de la
           ronde.

           ── Et une branche choisie, non oubliée ──

           `execReturnPACtoPostulant` est **vu paraître** et n'est pas exercé :
           l'exercer referait le tour du cycle, et la ronde a pris la branche de
           l'acceptation. C'est écrit dans la dispense — *une branche qu'on
           choisit n'est pas une branche qu'on ignore.*

       5.f.21 [x] **SURV — le circuit d'une constatation, de bout en bout** —
           fait le 19 octobre 2026.

           **Soixante-trois contrôles ; 50 gestes sur 310, et 11 sur les 43 du
           PAC.**

           Le terme du circuit qu'ouvre une inspection, et il se joue à deux
           jusqu'au dernier geste :

           | Qui | Geste | Ce que le serveur dit |
           |---|---|---|
           | organisme | choisit son mode, déclare la mise en œuvre | **horodate** le versement, sans changer le statut |
           | Autorité | accepte les preuves | — |
           | Autorité | **solde la fiche** | **`soldee`**, avec sa date |

           ── Un bouton désactivé, et le code qui dit pourquoi ──

           Le premier essai cliquait le bouton de soumission et rendait « pas
           d'horodatage » sur un geste qui marche. Le bouton est **désactivé**
           tant qu'aucun mode n'est choisi, et la source l'écrit : *« la
           soumission n'a de sens qu'un mode au moins choisi »*.
           `execPacModeEdition` arrête si l'organisme verse des **preuves** ou
           **amende** son plan — un geste de plus, et une condition qu'il fallait
           lire plutôt que deviner.

           C'est la troisième fois que la réponse était dans le code du geste,
           après `aria-expanded` que l'accordéon nomme (5.f.17) et le tableau
           `actions_correctives` que `_collectPACData` assemble (5.f.19). *Le code
           d'un geste dit ce qu'il attend ; il reste à le lire avant de le
           cliquer.*

           ── Une preuve qui n'est pas une transition ──

           `submit-preuves` exige `pac_valide` et **ne change pas le statut** : il
           horodate `date_preuves_mise_oeuvre`. L'assertion porte donc sur
           l'**horodatage**, et vérifie en même temps que le statut est resté le
           même — un contrôle qui aurait attendu une transition aurait rougi sur
           un geste correct, et un contrôle qui n'aurait regardé que le statut
           aurait été vert sans rien éprouver.

           ── Ce qui reste, et ce n'est plus le cycle ──

           La famille du PAC compte **11 gestes exercés sur 43**. Ce qui reste
           n'est pas le circuit, qui est entier : ce sont ses **branches de refus
           et d'amendement** — renvoyer le plan au postulant, refuser les
           preuves, rouvrir un plan accepté avec un motif par champ divergent —
           et les ajustements d'échéance. Chacune referait le tour du circuit.

           `execReturnPACtoPostulant` et `execPreuvesNonAcceptables` sont **vus
           paraître** et non exercés, et c'est écrit dans la dispense.

       5.f.22 [x] **SURV — les référentiels, et une écriture qui ne se voyait
           pas** — fait le 19 octobre 2026.

           **Soixante-sept contrôles ; 61 gestes sur 310 — le plus grand bond
           d'un seul pas (+11).**

           Le plus gros gisement de SURV, `exec-parametres.js`, passe de **2 à 13
           gestes sur 42**. Le patron est le même pour chaque famille de
           référentiel, et il est **réversible par construction** : ouvrir la
           fenêtre, saisir, enregistrer, **voir paraître dans la table**, relire
           chez le serveur, retirer, relire encore.

           ── Le défaut que la ronde a trouvé ──

           Une criticité enregistrée partait bien chez le serveur et **ne
           paraissait pas dans la table**. La cause tient à deux mécanismes qui
           ne se recouvrent pas :

           - `execRefreshDynamic()` recharge ce qui bouge en cours de travail —
             tableau de bord, notifications, dossiers, constatations, rapports,
             délais ;
           - les **référentiels** sont chargés **une fois par session** par
             `execLoadData()`, derrière son verrou `_staticLoaded`.

           Entre les deux, rien ne relisait les criticités. La page se
           redessinait sur un état resté à trois quand le serveur en portait
           quatre.

           Et le défaut avait une **seconde conséquence**, que le contre-essai a
           révélée et que je n'avais pas prévue : faute de ligne dans la table,
           **le bouton de suppression de la criticité n'existait pas**. Une
           criticité créée par erreur était irrécupérable sans recharger la page.
           *Un écran qui n'affiche pas ce qu'il vient d'écrire ne se contente pas
           de douter : il enferme.*

           ── Deux familles sur cinq, et les trois autres savaient déjà ──

           | Famille | Ce qu'elle rechargeait |
           |---|---|
           | statuts de checklist | `execRefreshChecklists()` ✓ |
           | rôles d'équipe | `execChargerRolesEquipe()` ✓ |
           | **criticités** | `execRefreshDynamic()` seul ✗ |
           | **types de cas** | `execRefreshDynamic()` seul ✗ |

           Le correctif ne fait qu'étendre le patron qui existait :
           `execRefreshReferentielsConstatation()`, appelée aux quatre sites
           (enregistrement et suppression des deux familles). *Un écran qui
           redessine après une écriture doit relire ce qu'il a écrit.*

           ── Le contre-essai, parce qu'un correctif sans rouge est une
              affirmation ──

           Le correctif retiré des quatre sites, les deux contrôles rougissent, et
           avec les chiffres du défaut :

           ```
           {"avant":3,"apres":4,"lignesAvant":3,"lignesApres":3,
            "enBase":true,"boutonRetrait":false,"fin":4}
           ```

           Serveur 4, table 3, pas de bouton de retrait, et la donnée reste.
           C'est la moitié du contrôle qui l'a pris — `lignesApres >
           lignesAvant`. Sans elle, le contrôle aurait été **vert sur un écran
           qui n'affichait pas ce qu'il venait d'écrire**, et le défaut aurait
           survécu à sa propre couverture.

       5.f.23 [x] **SURV — les sept familles de référentiels, et quatre erreurs
           de ma part** — fait le 19 octobre 2026.

           **Soixante-douze contrôles ; 78 gestes sur 310. `exec-parametres.js`
           passe de 2 à 28 sur 42.**

           Les sept familles de l'écran des paramètres sont parcourues, chacune
           sur le même patron réversible : criticité, type de cas, rôle d'équipe,
           checklist et son éditeur, sous-thème, statut de checklist, délais du
           processus. **+17 gestes en un pas**, le plus grand bond de la suite.

           Deux particularités de l'écran, relevées avant d'écrire :

           - les gestionnaires de statuts et de sous-thèmes rendent dans la
             fenêtre du **socle** (`#shellModal`), non dans le volet du module ;
           - celui des sous-thèmes s'ouvre **depuis l'éditeur de checklist**, et
             non depuis la page. Un contrôle qui l'aurait cherché sur la page
             aurait rendu « gestionnaire introuvable » sur un geste qui marche.

           ── Quatre erreurs, et ce qu'elles ont coûté ──

           | Ce que j'ai fait | Ce que cela a coûté |
           |---|---|
           | un `fetch` sur `/api/exec-checklists` | **cinq contrôles rouges** — `execRoute()` préfixe `/api/exec-*` pour le client, pas pour moi |
           | lu la réponse des délais sous la clé `delais` | un contrôle rouge — la route répond `{ valeurs, defauts, modifiable }` |
           | attendu une confirmation du geste des défauts | un contrôle rouge — il **remplit le formulaire** et n'écrit rien |
           | mis mon relevé de diagnostic hors de l'objet imprimé | un passage perdu à ne rien voir |

           ── Le préfixe, pour la deuxième fois ──

           En 5.f.9, j'avais pris `api('/api/exec-checklist-responses')` pour une
           adresse fausse chez le client — alors que la mienne l'était. Même
           piège, même sens, et cette fois il a coûté cinq contrôles d'un coup.
           *Une adresse qui marche dans l'écran et pas dans l'essai ne dit rien
           de l'écran : elle dit que l'essai n'emprunte pas le même chemin.*

           ── Un message d'échec qui fait trouver ──

           Le contrôle des délais rendait `{"cles":0}` : impossible d'en rien
           tirer. Instrumenté pour dire le **code** et la **forme** de la réponse,
           il a rendu `forme: "valeurs,defauts,modifiable"` — et la cause était
           lue, non devinée.

           *Un message d'échec qui ne dit que « 0 » fait deviner ; celui qui dit
           la forme de ce qu'il a lu fait trouver.* C'est la même leçon que
           l'instrumentation des réponses de 5.f.6, appliquée au corps et non
           plus au code.

           ── Un geste qui prépare n'est pas un geste qui écrit ──

           `execEtatsDelaisDefaut` pose les valeurs d'origine **dans les champs**,
           et rien de plus : pas de confirmation, parce que pas d'écriture. Le
           rétablissement demande donc **deux** gestes — et le contrôle y gagne :
           il vérifie que le champ porte la valeur d'origine **quand le serveur
           porte encore la valeur modifiée**, puis que l'enregistrement les
           réconcilie. *Un contrôle qui confondrait les deux passerait à côté des
           deux.*

       5.f.24 [x] **SURV — la constatation directe, et un export qui n'avait
           jamais pu marcher** — fait le 19 octobre 2026.

           **Soixante-dix-huit contrôles au navigateur, cent-quatorze en HTTP ;
           87 gestes sur 310.** `exec-constatations.js` passe de 4 à 15 sur 39.

           Une constatation n'est pas toujours la suite d'une inspection :
           l'écran permet d'en ouvrir une **directement**. La ronde la crée — la
           criticité choisie calculant le délai puis la date due —, la commente,
           la valide, et **l'efface elle-même** : elle n'a pas de dossier, et la
           suppression du dossier ne l'emporterait pas.

           ── Un défaut de routage, et l'export ne marchait pour personne ──

           L'export en classeur se prouve en HTTP, le geste emportant la page
           (ci-dessous). C'est là que le GET a rendu **404** —
           `{ error: 'introuvable', objet: 'constatation' }`.

           Express décide par l'ordre de déclaration :
           `/constatations/:id` était déclaré **avant**
           `/constatations/export-xlsx`, et capturait l'adresse littérale en
           traitant « export-xlsx » comme un identifiant.

           Et c'est le chemin **normal** de l'écran : il pose
           `window.location.href` sur ce GET dès que la liste d'identifiants
           tient en moins de 6 000 caractères — c'est-à-dire presque toujours. Le
           recours par POST, prévu pour les listes trop longues, était **le seul
           qui fonctionnait**. L'export des constatations ne marchait donc que
           pour des sélections invraisemblables.

           Corrigé en déclarant la route littérale avant la paramétrée. Le
           contre-essai est au dossier : le contrôle était rouge avec
           `statut: 404` avant, vert après.

           ── Et `node --check` n'est pas un démarrage ──

           Le premier correctif a cassé le serveur : la route déclarée avant le
           `const exporterConstatations` tombait dans sa **zone morte** —
           `ReferenceError: Cannot access 'exporterConstatations' before
           initialization`. La vérification syntaxique passait ; la suite rendait
           `fetch failed`, sans un mot de plus.

           Un relais résout désormais le gestionnaire **à l'appel**, ce qui garde
           l'ordre des routes et la place de la définition. *Une vérification de
           syntaxe dit qu'un fichier se lit, non qu'un serveur démarre.*

           ── Deux gestes qui ne se cliquent pas, et pourquoi ──

           | Geste | Ce qu'il fait | Où il s'éprouve |
           |---|---|---|
           | `execExporterConstatationsXlsx` | pose `location.href` : **la page part**, et l'évaluation meurt avec elle | HTTP, deux voies |
           | `execTransmettreConstatation` | **envoie un courriel** : 502 sans serveur de messagerie | HTTP, pour son refus sans destinataire |

           Le second mérite une précision. Le refus du serveur de messagerie
           n'est **pas** éprouvé : l'atteindre demanderait de franchir quatre
           gardes — statut, destinataire, objet, et une pièce dont le contenu
           serait fabriqué. *Un contrôle qui doit fabriquer ses quatre conditions
           n'éprouve plus qu'une chose : qu'on sait les fabriquer.* Le refus a été
           mesuré une fois, il est propre — « rien n'a été transmis » —, et c'est
           écrit.

           ── Trois erreurs de méthode, dont une nouvelle ──

           **Identifier par un champ supposé.** Je cherchais la constatation créée
           par `c.titre || c.description` comparé au texte saisi : introuvable, 2
           avant et 3 après. *Ce qu'une ronde vient de créer se reconnaît à ce qui
           n'était pas là* — un ensemble d'identifiants relevé avant, et la
           différence après. Plus aucun champ à supposer.

           **Écrire une assertion par analogie.** J'exigeais une confirmation de
           `execValidateConstatationDirecte`, parce que tous les autres gestes
           décisifs de cet écran en demandent une. Celui-ci non : le statut
           passait de `direct_soumis` à `direct_valide` sans qu'aucune fenêtre
           n'apparaisse, et le relevé disait « non confirmée » sur une validation
           qui avait porté. *Un contrôle écrit par analogie éprouve l'analogie,
           non le geste.* Que ce geste seul ne demande rien est relevé et non
           tranché.

           **Cliquer les exports avant qu'il y ait matière.** Les trois tables
           étaient vides : les exports disaient « aucune donnée » par un message,
           non par un document. Déplacés après la création. *L'ordre fait partie
           de la mesure*, pour la cinquième fois de cette suite.

           ── Une alarme sur les données de travail, et ce qu'elle disait ──

           La campagne a crié « LES DONNÉES DE TRAVAIL ONT ÉTÉ MODIFIÉES ».
           Vérifié : `data/.verrou` portait **PID 32819**, `node server.js`,
           démarré à 22:22:15 ; la dernière entrée du journal est la **sienne**,
           14 ms plus tard — `HORLOGE_NON_VERIFIEE`, par `système`. La chaîne
           d'audit est **intacte** : 1 660 entrées, `valid: true`.

           Ce n'est donc pas la campagne : elle tourne sur un bac temporaire, et
           `bac.js` refuse de continuer si le magasin a déjà été chargé sur le
           vrai répertoire. Même situation qu'en 5.f.2, et même décision : ce
           serveur n'est pas le mien et tient le verrou des données, je ne
           l'arrête pas.

       5.f.25 [x] **SURV — la configuration du processus, et une correction que
           je dois à mes propres rapports** — fait le 20 octobre 2026.

           **Quatre-vingt-deux contrôles ; 95 gestes sur 310.**
           `exec-processus-config.js` passe de 1 à 9 sur 13.

           ── Ce que je m'apprêtais à conclure, et que la mesure a démenti ──

           Le relevé disait `exec-notifications.js` : **1 geste sur 25**. J'ai cru
           — et j'allais l'écrire — que ces gestes étaient échoués sur la page
           `declenchement`, l'une des quatre qu'aucun chemin n'ouvre, et que le
           point était donc **bloqué** par une question en attente depuis 5.f.2.

           Deux mesures l'ont démenti :

           1. `execStartNotification` est **aussi** appelé depuis la page
              `processus`, qui est au menu. Le circuit est donc atteignable.
           2. Forcées dans le navigateur — `EXEC_STATE.currentPage` posé, puis
              `execRenderPage()` —, les quatre pages sans chemin rendent
              **731, 681, 425 et 148 caractères**, et **deux** gestes non exercés
              entre elles toutes.

           Le vrai obstacle était ailleurs, et il n'avait rien à voir : la page
           `processus` ne liste pas des activités, elle liste des **processus
           configurés**, et le jeu d'essai n'en portait aucun — « Aucune
           donnée », quel que soit le filtre.

           *Un gisement qu'on croit inaccessible l'est parfois seulement derrière
           une étape qu'on n'avait pas cherchée.*

           ── La correction que je dois à mes rapports ──

           J'ai écrit, à chaque pas depuis 5.f.2, que les quatre pages sans
           chemin retenaient **« 69 gestes »**. Ce chiffre était une
           **attribution, non une mesure** : il venait des 69 occurrences du
           fichier `exec-activites.js`, attribuées en bloc à la page `execution`.
           Or ce fichier sert **aussi** le volet du dossier, qui est atteignable
           et largement couvert depuis.

           La mesure par rendu forcé dit autre chose : ces quatre pages ne
           retiennent, en propre et dans l'état du bac, que **deux** gestes non
           exercés. La question qu'elles posent reste entière — une page rendue
           et ouverte par rien est à corriger —, mais **son coût en couverture
           est faible**, et je l'ai surestimé pendant dix pas.

           *Un chiffre répété n'en devient pas vrai. Celui-là attendait d'être
           mesuré, et il l'est.*

           ── SURV a deux fenêtres de confirmation ──

           Celle du socle (`oasisConfirmer`) pose un `.oasis-confirm-oui` ; celle
           du module (`execProcConfirmer`) pose un `[data-rep="oui"]` dans un
           `.exec-proc-dialogue`. Les suppressions de processus passent par la
           seconde, et la ronde ne cherchait que la première : les deux processus
           posés **restaient**. *Un geste qui demande confirmation ne dit pas
           laquelle : il faut l'avoir lu, ou les essayer toutes.*

           ── Trois lectures du même geste avant de trouver ce qui change ──

           | Ce que je comptais | Résultat |
           |---|---|
           | les lignes d'un `tbody` | **0 avant, 0 après** |
           | les enfants de `.pcfg-acteurs` | **9 avant, 9 après** |
           | les **listes** des lignes d'acteur | 0 → 1, et un bloc vide de moins |

           La troisième est celle que le code décrit : un bloc par étape du
           circuit — neuf —, dont le contenu bascule entre « aucun acteur » et
           ses lignes. Les deux premières comptaient des contenants ; la
           troisième compte ce qui s'y ajoute.

       5.f.26 [x] **SURV — le circuit d'une notification, et le serveur qui
           décidait de mes verdicts** — fait le 20 octobre 2026.

           **Quatre-vingt-huit contrôles ; 101 gestes sur 310.**
           `exec-processus.js` passe de 1 à 12 sur 32, `exec-processus-config.js`
           de 9 à 13, `exec-notifications.js` de 1 à 3.

           Le circuit guidé des notifications —
           la porte « hors plan », la cascade, le brouillon, les quatre états,
           le refus d'effacer ce qui est parti — et, surtout, la correction du
           défaut qui m'a fait chercher dans le code ce qui était dans
           l'environnement.

           ── Sept contrôles rouges sur un code qui n'avait pas changé ──

           La suite rendait **80/87** là où elle avait rendu 87/87 quelques
           heures plus tôt. J'ai fait ce qu'il faut faire : bissecter. Mon code
           nouveau était innocent — le commit précédent, vert le matin,
           rougissait lui aussi. Un code immobile qui change de verdict ne parle
           plus de lui-même.

           Le relevé a tranché en un passage. En instrumentant la ronde pour
           lister les dossiers après chaque bloc, un `dossier_2fd4bc25`
           apparaissait **dès le montage** — avant le premier geste —, et son
           identifiant était *stable* d'un passage à l'autre quand celui que la
           ronde crée varie. Rien ne crée un identifiant stable deux fois : il
           était déjà là.

           Il était dans un **serveur orphelin** — PID 40571, parent 1, sept
           heures cinquante-et-une d'ancienneté — resté d'un de mes passages
           interrompus, à écouter le port 4797, celui de cette suite. Je l'ai
           arrêté, lui seul ; la suite est revenue à 87/87, zéro dossier au
           montage.

           ── Le défaut qui l'a permis, et qui est le vrai sujet ──

           Le harnais lance son serveur, puis **attend qu'une adresse
           réponde**. Les deux gestes se contredisaient sans que rien ne le
           dise : le `spawn` n'obtenait pas le port — l'erreur partait dans la
           sortie capturée, que personne ne lit tant que l'attente réussit — et
           l'attente réussissait **immédiatement**, puisque l'étranger
           répondait. La suite s'adressait alors à lui, avec ses données.

           Et le faux rouge n'est pas le pire. Un serveur resté d'un passage
           **vert** aurait rendu un **faux vert**, et rien ne l'aurait dit. Un
           harnais qui peut taire cela ne mesure rien ; il témoigne.

           `tests/smoke/harness.js` refuse désormais de démarrer sur un port qui
           répond déjà, et son message donne le `lsof` qui retrouve le tenant.
           `OASIS_SMOKE_BASE` reste le chemin **déclaré** pour s'adresser à un
           serveur qu'on a choisi — la différence entre les deux est tout le
           sujet. Contre-essai : deux appels sur le même port, le second refusé,
           le premier debout.

           ── Et le relevé qui l'a trouvé devient un contrôle ──

           Je l'aurais effacé : il avait répondu à sa question. Mais ce qu'il
           disait mérite d'être tenu — *la ronde part d'un magasin vide*. C'est
           exactement ce que l'orphelin démentait, et c'est une ligne. Le
           `console.log` est donc devenu le premier contrôle de la ronde : si la
           ronde juge les écritures d'un autre, elle le dit elle-même, au lieu
           de rougir sept fois plus loin sur des symptômes.

           Un diagnostic qui a servi se garde en contrôle, ou il se jette. Le
           garder en relevé, c'est garder le bruit sans la garde.

           ── Le circuit de la notification ──

           Cinq contrôles, sur le gisement que 5.f.25 avait mal lu. La porte est
           le bouton « hors plan » du sous-onglet des notifications ; la cascade
           des exploitants se cherche **dans les données**, non dans l'ordre des
           options ; la notification naît en `brouillon` ; et ses quatre états
           — `brouillon → soumis → valide → envoye` — se franchissent par leurs
           propres gestes, non par l'API.

           Le dernier contrôle est celui qui apprend quelque chose : **une
           notification envoyée refuse d'être effacée**. Le `DELETE` rend 409 ;
           il faut l'annuler, et l'annulation seule permet le retrait. C'est une
           règle métier — ce qui est parti chez l'exploitant ne disparaît pas des
           registres —, et une suite qui l'ignorerait rapporterait un incident à
           chaque passage.

           D'où un mécanisme nouveau : `REFUS_ATTENDUS` déclare les refus que la
           ronde **provoque exprès**, par code, méthode et chemin. Le crochet de
           console ne les compte plus comme incidents, et tout autre 4xx reste
           un incident. Déclarer un refus attendu n'est pas l'excuser : c'est
           l'inverse d'un filtre, puisque la déclaration nomme ce qu'on attend
           et laisse rougir le reste.

           ── Et une dernière fois, le gisement annoncé n'est pas celui récolté ──

           Le relevé nomme les six gestes que ce bloc a fait passer d'« non
           exercé » à « exercé » : `execOpenDossierSlider`, `execCloseSlider`,
           `execSwitchDossierStep`, `execAddRealisationEquipeMember`,
           `execAddRealisationProgrammeLine`, `execOpenChecklistFiller`. Aucun
           n'est un geste de notification : c'est le **volet du dossier** et le
           **remplisseur de checklist**, que le circuit traverse pour atteindre
           sa porte. `exec-notifications.js` ne gagne que deux gestes.

           J'avais annoncé le gisement des notifications ; j'ai récolté celui du
           volet. La garde de la suite « taille » l'a dit elle-même — couverture
           déclarée 95, mesurée 101, et les six noms —, ce qui est exactement ce
           qu'on demande à une dispense : rougir dans les deux sens.

       5.f.27 [x] **SURV — deux gisements de lecture, et un sélecteur qui
           désignait le voisin** — fait le 20 octobre 2026.

           **Cent-seize contrôles ; 127 gestes sur 310.** Campagne : 1 206. `exec-dashboard.js`
           passe de **1 à 27 sur 29**, `exec-etats.js` de **4 à 14 sur 34**.

           Deux écrans de lecture, choisis pour cela : pas de circuit à
           construire, pas de donnée à restaurer, et le meilleur rapport entre
           gestes gagnés et risque pris. Le gain est de **26 gestes en un pas**,
           le plus grand de la suite 5.f.

           ── La composition des références ──

           Paramètres → Autres paramètres. Chaque objet du circuit porte une
           référence, dont on ordonne les segments — préfixe, code État,
           domaine, année, numéro d'ordre — et dont un aperçu montre aussitôt le
           rendu. Dix gestes `execRefs*`, et quinze contrôles.

           La propriété que ce bloc tient, et qu'aucun compte de lignes ne
           dirait : **deux de ces gestes ne reconstruisent pas la page.** C'est
           écrit dans leur commentaire — « reconstruire la page retirerait le
           curseur du champ à chaque lettre » —, et cela se mesure par
           `document.activeElement`, seul témoin qui distingue un
           rafraîchissement local d'un rendu complet.

           Encore faut-il montrer que le témoin **distingue**. Un contrôle de
           plus le fait : `execRefsMajSegment`, lui, appelle `execRenderPage()`,
           et son propre menu doit avoir quitté le document. Si ce relevé était
           vert aussi, les deux contrôles de curseur ne mesureraient que le fait
           qu'un champ garde le focus quand on ne touche à rien.

           Deux règles du serveur sont éprouvées au passage. La première est
           écrite dans son code : « une référence sans numéro d'ordre ne
           distinguerait plus deux objets » — on retire donc tous les numéros
           par le geste de l'écran, on enregistre, et le serveur en repose un,
           de trois chiffres. La seconde est la garde du premier rang : le
           bouton « Monter » du rang 1 est `disabled` **dans le balisage**. On
           la constate là où elle est, au lieu de cliquer un bouton mort et
           d'appeler cela une preuve.

           ── La piste des activités, et la seule forme honnête de son contrôle ──

           Le Gantt du tableau de bord ne se mesure pas en cliquant ses
           commandes : elles **se ferment quand la piste tient tout entière dans
           son cadre**. Le code le dit — « sur un large écran, une piste qui
           tient tout entière ne bougeait pas d'un clic, et les boutons passaient
           pour cassés ». Cliquer un bouton désarmé et constater que rien ne
           bouge aurait été un faux vert de plus.

           Le contrôle est donc à deux faces : à 1 280 px la piste tient, les
           cinq commandes sont désarmées et **disent pourquoi** ; la fenêtre
           resserrée à 620 px, la piste déborde, les cinq s'arment, et elles
           mènent alors la piste — avancer, le bout, le début, le trait du jour.
           La fenêtre est rendue à sa taille ensuite.

           ── Le formulaire de statistiques, et la chronologie introuvable ──

           Premier jet : trois contrôles rouges, `raccourcis: 0`. La chronologie
           **ne se rend pas** — `_execStatsPeriode` la borne sur les dates des
           constatations, et tout ce que la ronde crée date du même jour. J'avais
           écrit « les poignées ne se croisent pas » avant de regarder s'il y
           avait une piste.

           L'écran y mène pourtant, par sa propre règle : « un prestataire retenu
           impose son cycle de surveillance », et un cycle, lui, s'étend dans le
           temps. Choisir un prestataire fait paraître la chronologie — et cette
           règle est devenue un contrôle, au lieu d'un détour pour atteindre le
           suivant. *Un obstacle qui s'explique par une règle du code n'est pas
           un obstacle : c'est un contrôle qui manquait.*

           Alors seulement les poignées se mesurent, et elles portent une
           propriété que rien ne laisse devenir : **celle qu'on pousse repousse
           l'autre**, et c'est `document.activeElement` qui décide laquelle. On
           pousse donc la poignée de début au-delà de celle de fin, et l'on
           relève que la seconde a suivi.

           ── Et la faute de ce tour : un sélecteur qui désignait le voisin ──

           Pour choisir un secteur, j'ai cherché le menu dont le gestionnaire
           porte `statsFilters.secteur`. Il y en a deux : celui du secteur, et
           **celui du domaine** — qui remet justement le secteur à vide. Mon
           motif a pris le premier venu, j'ai re-sélectionné le domaine en
           croyant prendre le secteur, et le contrôle a rougi en disant
           `secteur: ""`.

           C'est la cinquième fois de cette suite que je vise ce qui s'apparie le
           plus facilement au lieu de la chose même — après `.ramp-slider`, un
           préfixe de page, des lignes repliées et `aria-expanded`. *Un sélecteur
           qui apparie un fragment commun à deux gestionnaires n'en désigne
           aucun.* Le motif dit désormais `secteur=this.value`.

           ── Ce qui reste, et pourquoi ──

           Trois gestes non exercés sur les vingt-neuf du tableau de bord, et
           chacun pour une raison mesurée. `execOuvrirConstatation` ouvre une
           constatation prise dans le **cache du client** : à cet instant de la
           ronde le serveur ne la porte plus, et le volet rougirait sur une
           adresse morte. `EXEC_STATE.statsFilters.secteur` est désormais
           couvert. `window:resize` est déclenché par la ronde — elle resserre la
           fenêtre — mais l'extracteur ne sait pas le nommer : il reste
           indécidable, et les deux chiffres ne parlent pas de la même chose.

           Les dix gestes d'action des états — rappel, archiver, arrêter,
           reprendre, désarchiver, supprimer — exigent des activités dans des
           états que la ronde ne construit pas encore. C'est le prochain pas de
           SURV, et il écrit au lieu de lire.

       5.f.28 [x] **SURV — les deux zéros, et une unité que je ne nommais pas**
           — fait le 20 octobre 2026.

           **Cent-trente contrôles ; 139 gestes sur 310.** Campagne : 1 220. Les deux fichiers que
           le relevé donnait à **zéro**, visités avant d'être expliqués — et un
           zéro, cette fois, cachait deux choses de nature différente.

           ── La faute de mesure, d'abord, parce qu'elle touche ce qui précède ──

           La ligne par fichier du relevé ne disait que `n/total`, **sans dire de
           quoi**. Ce sont des **occurrences** : un même nom posé à trois
           endroits y compte trois fois, quand le bilan du haut compte des
           **noms**. J'ai écrit « gestes » pour les deux, pendant plusieurs
           entrées de cette suite, et rien ne m'a contredit — parce que la mesure
           elle-même ne nommait pas ce qu'elle comptait.

           Ce qui l'a trahie : `exec-rapports.js — 2/6` avec **une seule ligne
           verte**, celle d'un nom posé deux fois. Deux noms exercés ne
           s'écrivent pas sur une ligne.

           La ligne porte désormais les deux, chacun nommé. Et les annonces des
           entrées précédentes se corrigent ici, au lieu d'être réécrites :

           | Ce que j'ai écrit | En occurrences | En noms |
           |---|---|---|
           | 5.f.27 — `exec-dashboard.js` « 1 à 27 sur 29 » | 27/29 | **19/21** |
           | 5.f.27 — `exec-etats.js` « 4 à 14 sur 34 » | 14/34 | **12/26** |
           | 5.f.26 — `exec-processus.js` « 1 à 12 sur 32 » | 12/32 | **7/25** |
           | 5.f.25 — `exec-processus-config.js` « 1 à 9 sur 13 » | 13/17 | **9/13** |

           Les chiffres cités n'étaient pas inventés : ce sont ceux que l'outil
           imprimait. Mais je les nommais mal, et le total de la suite — 139 sur
           310 — n'a jamais compté la même chose qu'eux. *Une mesure qui ne nomme
           pas son unité laisse celui qui la lit en choisir une.*

           ── `exec-pac-suivi.js` : de 0 à 8 noms sur 9 ──

           Le panneau de suivi d'une fiche, dont la suite ne savait rien. Il
           n'est atteignable qu'à un seul moment — « un suivi reste amendable
           tant que la constatation n'est pas clôturée » —, et c'est pourquoi ces
           onze contrôles s'insèrent dans la ronde du solde au lieu de vivre à
           part.

           L'ordre n'y est pas libre : `execEnvoyerEchangePac` **recharge le
           volet** quand il a envoyé. Les discussions passent donc d'abord ; tout
           ce qu'on aurait posé avant serait emporté sans trace.

           Ce que ces contrôles tiennent, et qui ne se devine pas :

           - la zone de réponse du tiroir **grandit sur sa propre hauteur de
             contenu** — quatre lignes doivent la faire croître, sinon le geste
             n'a pas porté ;
           - le composeur de commentaires reste **fermé** tant qu'aucun item
             n'est désigné, et « Autres » **refuse** sans sa précision : rien ne
             s'ajoute, et c'est la seule preuve d'un refus ;
           - décocher un item retire sa ligne — **sauf si l'Autorité y a écrit** :
             « ses mots priment sur la case », et cela s'éprouve dans les deux
             sens ;
           - « Modifier » n'édite pas : il **reprend** le brouillon dans le
             composeur et retire le bloc. Deux effets, un seul geste ;
           - et c'est l'acceptation des preuves — le geste du métier, non un
             appel que l'écran ne fait pas — qui emporte suivis et commentaires
             chez le serveur, **publie** les brouillons, et leur retire alors
             leurs boutons.

           ── `exec-rapports.js` : de 0 à 1 nom sur 5, et quatre qui n'en sont pas ──

           Le relevé nommait six occurrences. **Quatre ne sont pas des gestes de
           l'écran** : `window.print`, `window.close`,
           `this.parentElement.style.display` et l'écouteur `load` vivent dans la
           **chaîne de caractères du document que l'application fabrique**. Ils
           s'exécutent dans la fenêtre ouverte, pas dans une page de
           l'application. Le mouchard instrumente les pages de l'application ; il
           ne les verra jamais, et il a raison.

           Ils n'en sont pas moins réels, et trois contrôles les éprouvent
           autrement : non en les déclenchant, mais en constatant que **le
           document produit les porte** — son bandeau d'impression, son bouton de
           fermeture, son avertissement refermable. C'est le prolongement de
           5.f.10 : un relais mesure le geste jusqu'à la porte ; ici on mesure ce
           qui franchit la porte.

           Et le seul vrai geste d'écran du fichier, `execDownloadRapport`, porte
           une distinction à deux faces : son second argument `autoPrint` ajoute
           — ou n'ajoute pas — l'écouteur qui ouvre la boîte d'impression. Les
           deux documents sont capturés, et comparés.

           ── Ce qui reste de ces deux fichiers ──

           Un seul nom : `this.parentElement.remove`, la pastille d'une pièce
           jointe. Elle exige un **dépôt réel de fichier** — donc un découpage de
           la ronde du solde, puisque `uploadFile` ne s'appelle pas depuis
           l'intérieur d'une évaluation de page. C'est un pas à faire, non une
           dispense à écrire.

       5.f.29 [x] **Une fausse alarme, et le contre-essai qui l'a prise** —
           fait le 20 octobre 2026.

           Ce pas devait couvrir un geste : la pastille d'une pièce jointe. Il a
           surtout produit **une erreur de diagnostic de ma part, complète, et
           la mesure qui l'a arrêtée avant qu'elle n'entre dans le dépôt.** Je la
           rapporte en entier, parce que c'est elle qui enseigne.

           ── Ce que j'ai cru, et comment ──

           `src/protections.js` refuse toute écriture sous `/api/` qui ne porte
           pas `X-OASIS-Request: 1` (SEC-06). J'ai relevé **dix-huit** appels
           `fetch` bruts du client dépourvus de cet en-tête — six versements de
           SURV, trois imports XLSX, des imports de PR, cinq versements de RAMP,
           et **les deux déconnexions** des modules Mesures et RAMP. Tous
           portaient pour seul en-tête un `Authorization: Bearer
           ${localStorage.pr_token}` que rien ne renseigne.

           J'ai sondé la route en HTTP, depuis Node :

           | | |
           |---|---|
           | `POST /api/m/execution/upload` sans l'en-tête | `403 origine_non_reconnue` |
           | `POST /api/logout` sans l'en-tête | `403 origine_non_reconnue` |
           | avec l'en-tête | la route répond |

           Le refus était réel. J'en ai conclu que dix-huit chemins d'écriture
           ne pouvaient pas aboutir, et que la déconnexion de deux modules
           laissait la session ouverte — avec, pour aggraver le tout,
           l'observation juste que **`fetch` ne lève pas sur un 403** : le
           `catch` qui entourait l'appel n'était jamais atteint, et la page
           renvoyait à l'écran de connexion comme si tout s'était bien passé.

           J'ai corrigé les dix-huit sites, écrit une garde, et rédigé une
           entrée d'ADR qui annonçait un défaut de sécurité.

           ── Ce que le contre-essai a dit ──

           J'ai remis le défaut en un point et relancé la ronde, pour voir si
           mes nouveaux contrôles l'auraient pris. **Ils sont restés verts :
           133/133.** Le versement aboutissait, défaut remis.

           La cause tient en une ligne : `frontend/socle/requete.ts` **enveloppe
           `window.fetch`** et pose `X-OASIS-Request: '1'` sur toute requête de
           même origine. Un `fetch` brut de module est donc marqué comme un
           appel d'`api()`. Vérifié ensuite : `oasis-requete.js` est chargé en
           cinquième position sur les six pages de module, **avant** tout script
           propre.

           Ma sonde HTTP mesurait un chemin que le navigateur n'emprunte pas.
           *Une sonde qui n'emprunte pas le chemin de l'écran ne mesure pas
           l'écran — elle mesure la sonde.* C'est la faute de 5.f.22 et de
           5.f.28 dans une troisième variante : là je prenais une adresse pour
           fausse, ici je prends un refus pour un fait.

           ── Ce que j'ai défait ──

           Les dix-huit en-têtes explicites sont retirés, et les corrections de
           RAMP rendues à leur état. Ils n'étaient pas nuisibles, mais ils
           étaient **justifiés par une histoire fausse**, et du code redondant
           adossé à un commentaire faux coûte plus qu'il ne rapporte. L'entrée
           d'ADR qui annonçait le défaut de sécurité n'a jamais été publiée :
           c'est celle-ci qui la remplace.

           ── Ce qui reste, et qui est vrai ──

           **Le jeton mort du portage.** `pr_token` était lu en quinze endroits
           et **écrit nulle part** ; le serveur ne lit aucun Bearer. Les
           en-têtes morts sont retirés — six versements, trois exports, trois
           variables orphelines. Ce n'était pas un défaut, seulement du poids
           qui masquait ce qui compte.

           **Trois téléchargements de PR, et un vrai défaut.** En lisant ces
           sites, le motif enregistré du projet est apparu : **une ancre détachée
           du document, cliquée après un `await`**, ne télécharge rien et ne dit
           rien. Le patron est partout le même — attacher, cliquer, retirer — et
           les trois exports de PR (bibliothèque, évaluation, indicateurs) ne
           l'appliquaient pas. Corrigé.

           **Les deux déconnexions.** Le fait reste entier : `fetch` ne lève pas
           sur une réponse d'erreur, et le `try`/`catch` qui entourait l'appel ne
           gardait rien d'un refus. Rien ne le refusait en pratique, mais
           « l'opérateur se croit déconnecté quand il ne l'est pas » est trop
           coûteux pour reposer sur une enveloppe globale. La réponse est lue.

           **Et une garde — l'autre, celle qui protège le mécanisme.** La
           protection du client ne tient pas à une discipline d'appel : elle
           tient à un `window.fetch` réécrit. Donc à deux choses que rien ne
           vérifiait — que la page **charge** `oasis-requete.js`, et qu'elle le
           charge **avant** ses propres scripts. Une page qui l'oublierait
           verrait toutes ses écritures refusées, et rien dans la campagne ne
           l'aurait dit. La garde le tient ; contre-essai : l'enveloppe retirée
           d'une page, elle rougit et nomme la page.

           Ma première garde cherchait un en-tête explicite dans chaque appel —
           elle gardait une redondance. *Une garde ne vaut que ce que vaut le
           diagnostic qui l'a fait écrire.*

           ── Le versement, éprouvé de bout en bout ──

           **Cent-trente-trois contrôles ; 141 gestes sur 310.** Campagne : 1 224.
           `exec-pac-suivi.js` est **complet — 9 noms sur 9**.

           `uploadFile` de Puppeteer ne
           s'appelle que depuis Node, et la ronde vit dans une évaluation de
           page : un `DataTransfer` suffit — on fabrique un vrai `File`, on le
           pose sur l'entrée, et le `change` déclenche le versement, qui POST au
           serveur.

           Quatre contrôles : la pièce se verse et se nomme, sa pastille se
           retire d'elle-même, l'entrée se vide pour qu'un même fichier puisse
           être redéposé, le brouillon emporte la pièce et l'affiche, **sa
           reprise ne l'oublie pas** — la pastille est reconstruite —, et
           l'acceptation des preuves la porte chez le serveur, sous un chemin
           `/api/m/execution/uploads/…` relu en base.

           Ce que cela ne prouve pas : ni que le sélecteur de fichiers du système
           s'ouvre, ni que l'utilisateur y choisit quelque chose. Aucune suite ne
           peut l'éprouver. La mesure commence au fichier reçu par l'entrée.

           ── La leçon, et elle n'est pas sur le code ──

           Le contre-essai n'était pas une formalité. Je l'ai lancé en pensant
           confirmer que mes contrôles prenaient le défaut ; il m'a appris qu'il
           n'y avait pas de défaut. Sans lui, ce dépôt porterait aujourd'hui une
           entrée d'ADR annonçant une faille de sécurité qui n'existe pas, dix-
           huit modifications inutiles, et une garde qui garde une redondance.

           *Un contre-essai qui confirme ce qu'on attend n'a rien coûté ; celui
           qui dément a payé tout le reste.*

       5.f.30 [x] **SURV — les états d'une activité, et deux repères qui
           nommaient autre chose** — fait le 20 octobre 2026.

           **Cent-quarante-six contrôles ; 153 gestes sur 310.** Campagne : 1 237.
           `exec-etats.js` passe de 12 à **24 noms sur 26**.

           Le dernier gros gisement de SURV, et
           le seul qui **écrit sur l'état du circuit** plutôt que sur son
           contenu : arrêter, reprendre, archiver, désarchiver, supprimer, et le
           rappel.

           ── Ce qu'il fallait construire pour y arriver ──

           Chacun de ces gestes exige une activité dans un état que la ronde ne
           construisait pas. Elle s'en construit donc un : le plan du bac porte
           **deux** activités, la chaîne du montage n'en déclenche qu'une. La
           seconde sert ici — déclenchée par l'API jusqu'à « envoyé », sans
           dossier, elle paraît dans « en cours » et dans « en vie », là où
           vivent les boutons. Le dernier geste du bloc, la suppression
           définitive, l'emporte : rien ne reste pour les blocs suivants.

           ── Ce que ces contrôles tiennent ──

           - **les boutons de la ligne s'excluent** : tant que le circuit court,
             il n'y a que « Arrêter » ; arrêté, « Reprendre » et « Archiver »
             paraissent et « Arrêter » disparaît. Trois états, mesurés dans les
             trois sens ;
           - l'arrêt demande un **motif**, que le serveur garde — et c'est le
             motif relu en base qui le prouve, non la fermeture de la boîte ;
           - l'activité archivée **quitte** « en vie » pour les archives, et y
             revient par son geste ;
           - un **lot d'archives** se replie d'un clic sur son titre, et se
             redéplie ;
           - un **dossier clôturé** s'archive et revient, le serveur portant les
             deux états ;
           - un **plan archivé** forme son lot, et le geste de l'écran le rend
             aux plans validés ;
           - le **rappel** s'ouvre sur un destinataire désigné, **refuse** sans
             destinataire — et le compte des rappels du serveur le prouve : rien
             n'est parti —, puis part et se relit en base ;
           - la **suppression définitive** porte une double garde : une référence
             qui ne correspond pas refuse et n'emporte rien ; la bonne emporte
             tout, et le serveur ne connaît plus l'activité.

           ── Trois erreurs de ma part, et chacune dit la même chose ──

           **1. « Deux activités », quand la route n'en rend qu'une.** Je
           cherchais un plan portant deux activités, parce que le plan du bac en
           porte deux. Dix contrôles ont rougi d'un coup sur
           `planADeuxActivites: false`. `GET /plans-valides` **écarte les
           activités déjà déclenchées** — la chaîne en avait consommé une au
           montage. La « seconde activité » est la **première** que cette route
           rende encore. Le relevé des plans, posé dans le détail du contrôle,
           a tranché en une ligne : `"Plan de Surveillance 202:1"`.

           **2. Un repère qui ne vaut que pour une table.** Je cherchais la ligne
           par l'identifiant de la notification. Il tient dans « en vie », dont
           les boutons portent `execEtatsArreter('<notifId>')`. Dans les
           archives, **aucun bouton ne porte la notification** : l'historique et
           le désarchivage portent celui de l'**activité**. Trois contrôles ont
           rougi en cascade sur ce seul écart. *Un repère pris dans une table ne
           se transporte pas dans une autre : ce ne sont pas les mêmes noms.*

           **3. Une assertion à deux branches, dont une suffisait.** J'avais
           écrit `Number(apresArret.arretee) === 1 || !!apresArret.motif_arret`.
           Le serveur écrit **`arret`**, non `arretee` : le contrôle passait par
           son second terme, et le premier ne mesurait rien. Il est vert, et il
           aurait été vert si le champ n'avait jamais été écrit. *Un « ou » dans
           une assertion mesure la branche la plus facile.* Les deux champs sont
           désormais nommés juste, et exigés.

           ── Une suspicion levée, et il faut le dire aussi ──

           `execEtatsArchiverActivite` appelle
           `/activites-en-cours/<notifId>/archiver`, quand
           `execEtatsDesarchiverActivite` appelle la même famille de routes avec
           `<activiteId>`. J'ai cru à un défaut — un identifiant d'activité là
           où une notification est attendue. La lecture du serveur l'a démenti :
           `notifDeLActivite` résout **les deux**, par construction. Mesuré avant
           d'être annoncé, cette fois.

           ── Et le garde-fou de 5.f.26 s'est exercé en vrai ──

           Entre deux passages, j'en ai lancé un second avant que le premier
           n'ait rendu son port. Le harnais a **refusé de démarrer** et nommé le
           port 4797, au lieu de parler au serveur de l'autre passage. C'est
           exactement ce qu'il a été écrit pour faire — et c'est la première fois
           qu'il le fait sans que je l'y pousse.

           ── Un refus déclaré de plus ──

           Le dernier contrôle relève l'**absence** de l'activité supprimée : le
           `GET` rend 404, et c'est la preuve. `REFUS_ATTENDUS` le déclare, par
           code, méthode et chemin, avec le contrôle qui l'exige. Le crochet
           d'incidents ne le compte plus, et tout autre 404 reste un incident.

           ── Ce qui reste de `exec-etats.js` ──

           `execEtatsDesarchiverPlan` est couvert, mais seulement parce que la
           ronde **archive le plan elle-même** par la route de la Planification.
           Dans le bac, `plansArchivesPlanif` est vide par construction : les
           quatre plans archivés du jeu sont des versions remplacées, que la
           règle écarte — « on range aux archives un plan arrivé à son terme, et
           confondre les deux sorts faisait passer chaque amendement pour une fin
           de plan ».

           ── Et une correction de l'instrument, trouvée en finissant ce fichier ──

           Il restait deux noms « non exercés » dans `exec-etats.js` :
           `${}` — l'angle mort connu — et **`if`, quatre fois**. Ce n'est pas
           un geste : c'est le nom que l'extracteur donnait à
           `onclick="if(!event.target.closest('button'))execEtatsOuvrir(…)"`,
           la garde qui empêche un clic de bouton d'ouvrir la ligne.

           La règle « une garde n'est pas un geste » existait depuis 5.f.0 pour
           les flèches JSX, et **pas pour les attributs en ligne**. Quatre
           occurrences portaient donc un nom éternellement non exercé, quand le
           geste réel l'était sous son vrai nom.

           Premier jet de la correction : « le premier appel qui n'est pas un mot
           du langage ». Il rendait **`event.target.closest`** — l'appel *de la
           garde*, non ce qu'elle protège. Plus trompeur que « if », qui au moins
           s'avouait. La condition se retire désormais **en entier, par comptage
           de parenthèses** : aucune expression régulière n'équilibre
           `if (!a.closest('(x)'))`.

           Contre-essayé sur cinq formes, dont les deux qui échouaient : la garde
           en ligne, l'appel nu, l'affectation, la garde seule, et la flèche JSX
           gardée. **5/5.**

           La règle vit maintenant en un seul endroit, commune aux deux formes.
           C'est la troisième fois que cet extracteur se corrige, et toujours
           dans le même sens : *il nommait ce qui se lit le plus facilement, non
           ce que le code fait.*

           ── Un aléa, et pourquoi il valait d'être traité ──

           La campagne a rougi une fois sur `planification-navigateur` :
           « Runtime.callFunctionOn timed out », au terme de huit suites de
           navigateur. La même suite, rejouée seule, a passé. Ce n'était pas un
           défaut d'écran mais le **délai de protocole par défaut** de
           Puppeteer, atteint sous la charge — sur une suite que ce pas n'avait
           pas touchée.

           Un aléa qui fait rougir une campagne coûte autant qu'un vrai défaut :
           il faut le lire, le rejouer, l'écarter. Les huit suites portent
           désormais un délai de cinq minutes — bien au-delà de ce que ces rondes
           demandent, bien en dessous d'un blocage réel, qui doit toujours finir
           par rendre. *Un essai qui rougit au hasard apprend à ne plus croire
           ceux qui rougissent.*

       5.f.31 [x] **RAMP — le patron des référentiels, porté hors de SURV** —
           fait le 20 octobre 2026.

           **Quarante-trois contrôles sur RAMP ; 55 gestes sur 207.**
           Campagne : 1 254.
           `ramp-parametres.js` passe de **9 à 26 noms sur 52** — c'était le plus
           gros gisement d'un seul fichier du dépôt.

           Le patron écrit pour SURV en 5.f.22–23 se transpose tel quel :
           **ouvrir, saisir, enregistrer, relire chez le serveur, modifier,
           retirer, et rendre l'écran à son état.** La suite de RAMP ouvrait les
           fenêtres de ces référentiels depuis le 14 octobre ; elle n'y écrivait
           jamais. Deux familles sur six sont faites.

           ── Les pays, et trois refus plutôt qu'un cycle ──

           Ce qu'un cycle de création ne dit pas, et que ce bloc dit : un
           référentiel **refuse**. Trois refus, chacun lu dans le code :

           | Saisie | Refus | D'où il vient |
           |---|---|---|
           | nom vide | « Nom requis » | le formulaire |
           | bigramme `Z` | « deux lettres attendues » | le formulaire |
           | bigramme déjà pris | « désigne déjà un pays » | **le serveur, en 409** |

           Le troisième est le plus intéressant : le refus naît du serveur, et le
           formulaire le relaie dans son propre bandeau d'erreur. Et après chaque
           refus, **le compte du référentiel est relevé** : un refus qui créerait
           quand même ne serait pas un refus.

           Deux propriétés de plus, écrites dans le code et mesurées : les
           adresses saisies en une ligne deviennent une **liste** — « on accepte
           aussi bien un tableau qu'une saisie séparée » —, et la case UEMOA
           **écrit seule, sans rouvrir de formulaire** : « on ne rouvre pas un
           formulaire pour un booléen ». C'est l'**absence** de formulaire qui
           fait la moitié de ce contrôle.

           ── Les aéronefs, et deux fautes du premier jet ──

           **1. J'ai cru ce référentiel vide.** Ma sonde lisait
           `corps.aeronefs` ; la route rend
           `{ lignes, total, total_designations, pages }`, et `lignes` n'est
           qu'**une page**. C'est la nomenclature figée d'ADR-001 — 1,9 Mo,
           **9 550 lignes, 1 027 désignations**. Sept contrôles ont rougi sur une
           table que je croyais déserte. *Une sonde qui lit la mauvaise clé rend
           zéro, et zéro ressemble à une réponse.*

           **2. Et celle-là était grave.** Ma boucle de nettoyage prenait **le
           premier bouton de suppression de la page** : elle a effacé six lignes
           de la nomenclature qui ne m'appartenaient pas. Le bac est jetable et
           rien de réel n'a été touché — mais le motif est inacceptable. *Une
           boucle qui efface « le premier » efface ce que le hasard a mis
           premier.* Elle ne retire plus que des lignes dont elle connaît
           l'identifiant, et le compte total doit revenir **exactement** à son
           départ.

           Ce que les contrôles tiennent, une fois la table lue pour ce qu'elle
           est : la pagination compte les **désignations**, non les lignes — « une
           page ne doit pas couper un groupe en deux » —, l'enregistrement
           **ouvre la désignation touchée** pour que « l'agent voie ce qu'il vient
           d'écrire », et le bouton d'ajout d'un lot ouvre le formulaire avec
           **sa désignation déjà portée**. Trois propriétés qu'aucun compte de
           lignes ne montrerait.

           ── Et un télescopage de noms, dans mon propre registre ──

           Ma phase d'épreuve s'appelait « pages », et son relevé **écrasait le
           champ `r.pages`** où j'avais mis le nombre de pages. Le contrôle
           lisait alors `{…} > 1` — faux — sur une pagination qui marche. *Un
           registre partagé entre les phases et leurs noms n'admet pas deux fois
           le même nom.* Le champ s'appelle `nbPages`.

           ── Un refus déclaré, et le mécanisme porté lui aussi ──

           Le 409 du bigramme est un refus que la ronde **provoque exprès**. RAMP
           reçoit donc le `REFUS_ATTENDUS` de SURV (n° 5.f.26) : déclaré par
           code, méthode et chemin, avec le contrôle qui l'exige. Déclarer n'est
           pas filtrer — la déclaration nomme ce qu'on attend et laisse rougir
           tout le reste.

           ── Ce qui reste, et ce que cela vaut ──

           Quatre familles du même fichier : aéroports, paramètres et leurs
           groupes, dépôts, contacts — **vingt-quatre noms** que ce même patron
           couvrira, sans rien inventer. Puis PR (85 non exercés), CARE (78) et
           PLAN (72), où le motif est le même.

       5.f.32 [x] **RAMP — les quatre familles restantes, et une barre de filtres
           qui ne se refaisait pas** — fait le 21 octobre 2026.

           **Soixante contrôles sur RAMP ; 80 gestes sur 207.**
           Campagne : 1 271.
           `ramp-parametres.js` passe de **26 à 51 noms sur 52** : le seul nom
           non exercé y est désormais `${}('${}')`, l'angle mort de l'extracteur
           sur un gestionnaire assemblé en deux temps — le même cas qu'en 5.e.5.

           Six familles sur six. Le patron n'a rien demandé de neuf ; ce que
           chaque famille a apporté, en revanche, ne se devinait pas.

           ── Les aéroports : le pliage à l'envers ──

           Groupés par pays et **dépliés par défaut** — l'inverse des aéronefs.
           `replies` note ce qui est **replié**, et c'est pourquoi
           l'enregistrement se contente d'**effacer** l'entrée du pays touché
           pour que « l'agent voie ce qu'il vient d'écrire ». Deux référentiels
           voisins, deux conventions opposées : un contrôle écrit par analogie
           aurait rougi, et pour une mauvaise raison.

           ── Les items SAFA : un code que l'intitulé ne commande pas ──

           Seule famille à porter **deux familles sur un écran** : les items, et
           les groupes qui les rangent. La règle est écrite deux fois, dans le
           client et dans la route :

           > « Un groupe d'items porte un code technique **dérivé de son
           > intitulé**. Les items le retiennent, si bien qu'un groupe renommé
           > garde les siens. »

           Le bloc la tient : on crée un groupe, on y range un item, **on renomme
           le groupe**, et l'item y reste — le code n'a pas bougé, et le serveur
           refuse d'ailleurs de le changer. Un référentiel qui détacherait ses
           items à chaque correction d'orthographe perdrait le rangement de tout
           un programme d'inspection.

           ── Les dépôts : un fichier versé, et deux refus ──

           Seule famille qui verse un fichier. `uploadFile` de Puppeteer ne
           s'appelle que depuis Node, et la ronde vit dans une évaluation de
           page : un `DataTransfer` suffit — même méthode qu'en 5.f.29. La taille
           et le déposant sont relus en base, et le nom du fichier choisi
           s'affiche avant l'enregistrement.

           ── Les contacts : trois refus, et une liste bornée aux droits ──

           L'État d'abord, puis le nom, puis les prénoms — trois messages
           distincts, et le compte du carnet relevé après chacun. L'État n'est
           offert que parmi **ceux que le compte peut gérer**
           (`etats.filter(rampPeutGererEtat)`).

           ── Le défaut que ce pas a trouvé ──

           `rampChargerDepots()` ne rafraîchissait que le **corps du tableau**.
           La barre de filtres gardait les options calculées au premier rendu —
           c'est-à-dire **avant** que les dépôts ne soient chargés. Deux
           conséquences pour l'agent :

           - à l'arrivée sur l'écran, les listes d'année, de mois et de déposant
             étaient **vides**, alors que la table affichait les dépôts ;
           - après un dépôt, son année n'apparaissait pas dans le filtre : on ne
             pouvait pas filtrer sur ce qu'on venait de déposer.

           Un rendu complet était exclu — `rampChargerDepots` est appelée
           **depuis** `rampRenderPage`, et s'y rappeler bouclerait. La barre est
           donc extraite, porte son propre point d'ancrage, et se refait par le
           même mécanisme partiel que le corps. Elle n'est pas refaite par la
           recherche : son champ y vit, et son curseur serait perdu à chaque
           frappe — c'est la raison d'être du redessin partiel.

           Contre-essai : le défaut réintroduit, le contrôle rougit en nommant
           `optionsAnnee: [""]`.

           ── Et l'assertion qui l'avait d'abord laissé passer ──

           Mon premier contrôle de ce filtre se contentait de
           `d.filtre = !!filtre` : **le menu existe**. Il était vert, et
           `rampSetFiltre` restait non exercé — le geste n'avait pas porté, faute
           d'option à choisir. Deux relevés l'ont tranché : les options offertes,
           et l'état du filtre après le choix.

           C'est la même faute qu'en 5.f.30, sous une autre forme. Là j'écrivais
           un « ou » dont une branche suffisait ; ici je mesurais une présence au
           lieu d'un effet. *Un geste se prouve par ce qu'il change, jamais par
           le fait d'être là.*

           Et un compte trop large, dans la même phase : `tbody tr` englobe la
           ligne « aucun dépôt ». « Une seule ligne cherchée » passait donc sur
           une table **vide**. La ligne d'état est écartée du compte.

           ── Ce qui reste de RAMP ──

           `ramp-stats.js` (3/35 noms), `ramp-communication.js` (2/26),
           `ramp-pac.js` (2/18), `ramp-poi.js` (14/35),
           `ramp-utilisateurs.js` (2/9). Les statistiques sont le plus gros, et
           leurs gestes sont des exports et des tables : le patron des relais de
           5.f.10 s'y applique.

       5.f.33 [x] **RAMP — le volet des statistiques, et semer avant de
           mesurer** — fait le 21 octobre 2026.

           **Soixante-neuf contrôles sur RAMP ; 93 gestes sur 207.**
           Campagne : 1 280.
           `ramp-stats.js` passe de **3 à 16 noms sur 35** — et les trois qui y
           étaient verts étaient génériques (`rampFermerModal`,
           `event.stopPropagation`, `document.getElementById`) : **aucun geste
           propre des statistiques n'était exercé**, dans le plus gros fichier du
           module.

           ── Pourquoi il fallait semer ──

           Les boutons de série et de pas existent sans données. Les **périodes**,
           les **années** et les **États**, non : `rampAnneeTempsBoutons` rend la
           chaîne vide quand aucune inspection ne porte de date, et le panneau
           d'un pas rend « aucune période ». Un relevé fait sur un écran désert
           n'aurait mesuré que des boutons morts — et serait resté vert.

           La ronde sème donc quatre inspections par la route d'importation, qui
           reçoit du **JSON** et non un classeur : deux États, deux années, deux
           exploitants, chacune avec son écart. Puis elle les retire, et le
           module revient à son compte.

           ── Ce que les contrôles tiennent ──

           Les trois blocs qui se replient par leur en-tête ; la série et le pas
           de temps ; le chevron qui ouvre la liste des périodes d'un pas ; une
           période cochée — et c'est là une propriété écrite dans le code :
           « toucher une case **fige la sélection** : elle part de ce qui est
           affiché » — puis le vidage, **qui n'apparaît qu'une fois quelque chose
           retenu** ; l'année observée ; la série des États et l'exclusion d'un
           État ; une part d'anneau masquée puis rendue ; le mode du graphe des
           aéronefs ; et une ligne d'exploitant dépliée sur son détail item par
           item, avec l'export de la situation capturé par relais.

           ── Trois fautes, et l'une est une récidive ──

           **1. Le télescopage de noms, refait deux fois.** Mes phases
           s'appelaient « blocs » et « etats », et leurs relevés ont **écrasé**
           les champs `r.blocs` et `r.etats` où j'avais mis le nombre de blocs et
           la liste des États. C'est exactement la faute de 5.f.30, où je
           l'avais déjà écrite — *un registre partagé entre les phases et leurs
           noms n'admet pas deux fois le même nom.* L'avoir écrite une fois n'a
           pas suffi à ne plus la refaire ; les champs s'appellent désormais
           `nbBlocs` et `listeEtats`.

           **2. Quatre pas de temps, quand il y en a trois.**
           `RAMP_GRANULARITES()` rend mois, trimestre et semestre — j'avais écrit
           quatre par symétrie supposée avec les chevrons, dont il y a cinq sur
           le volet et qui ne sont pas tous les leurs.

           **3. `^=` au lieu de `*=`, encore.** Le bouton d'export de la
           situation porte `event.stopPropagation();` avant son appel, comme les
           bandeaux de groupe des paramètres en 5.f.32. Le relevé disait
           `boutonExport: false` sur un bouton qui existe.

           ── Ce qui reste du fichier ──

           Deux ensembles : le **générateur de tables** — 14 noms, avec son
           glisser-déposer, ses champs en conflit et son export — et l'**import
           d'un classeur** — 5 noms, qui exige un vrai fichier XLSX, alors que la
           route d'importation, elle, accepte du JSON. Le second est un cas à
           part : c'est le seul endroit du dépôt où l'écran fabrique le format
           que le serveur ne demande pas.

           ── Et la campagne, qui veut la machine à elle ──

           Deux suites de navigateur ont rougi dans une campagne : RAMP sur
           « **Target closed** » — le navigateur tué en cours d'évaluation — et
           PLAN sur un délai de protocole. Les mêmes, rejouées seules, passent ;
           les **cinq** suites de navigateur enchaînées passent aussi ; et la
           campagne entière, relancée sans rien d'autre sur la machine, rend
           **1 280 contrôles et le code 0**.

           Le délai de protocole posé en 5.f.30 ne couvre pas ce cas : « Target
           closed » n'est pas une lenteur, c'est un processus de rendu tué. Huit
           navigateurs se succèdent dans une campagne, et le plus lourd — SURV,
           146 contrôles — passe avant les cinq derniers.

           Je n'ajoute pas de mitigation pour autant. Je n'ai **aucune mesure**
           montrant qu'un répit entre les suites empêcherait ce tir, et poser du
           code au nom d'une hypothèse est précisément ce que 5.f.29 a coûté. Le
           fait est consigné, et la règle qui en découle est d'exploitation, non
           de code : *une campagne de huit navigateurs veut la machine à elle.*
           Si cela devait se reproduire sur une machine au repos, ce serait un
           tout autre diagnostic — et il commencerait par une mesure de mémoire,
           non par un répit.

       5.f.34 [x] **RAMP — le générateur de tables, et un inventaire qui ne
           voyait pas six gestes** — fait le 21 octobre 2026.

           **Soixante-dix-huit contrôles sur RAMP ; 108 gestes sur 208.**
           `ramp-stats.js` passe de **16 à 31 noms sur 36**. Campagne : 1 289.

           Deux choses dans ce tour : le générateur de tables, qui était le
           dernier gros ensemble du fichier ; et une faute de l'instrument,
           trouvée en allant le couvrir.

           ── Le seul glisser-déposer du dépôt ──

           Un glissé ne se joue pas à la souris. Chrome n'émet de `DragEvent`
           que pour un glissé venu du système, et `page.mouse` ne porte aucun
           `dataTransfer` — or le porte-données **est** ce que les deux gestes se
           passent. On le construit donc soi-même, `new DataTransfer()`, et on
           le donne aux trois évènements dans l'ordre du navigateur :
           `dragstart` sur la source, `dragover` puis `drop` sur la cible. **Le
           même objet circule** : ce que `rampGenDragStart` y écrit est ce que
           `rampGenDrop` y relit. *C'est la liaison qu'on mesure, et non deux
           appels côte à côte.*

           Le réordonnancement est un second glissé, et il ne porte pas le même
           format — `application/x-ramp-ordre`, non `text/plain`. Les deux
           dépôts vivent sur la même cible : un champ lâché sur une colonne déjà
           posée remonte à `rampGenDrop`, qui ne lit rien et ne fait rien. *Le
           format est la discrimination*, et elle est éprouvée dans les deux
           sens.

           ── Neuf contrôles, et ce qu'ils tiennent ──

           Le catalogue de 25 champs en trois familles ; un champ glissé, un
           second posé au double-clic, et le même champ reglissé qui ne se pose
           pas deux fois ; les trois rôles d'une colonne, avec le mode qui
           **naît et repart** avec le rôle « donnée » ; les trois cases de
           totalisation ; le conflit de familles qui marque les trois colonnes,
           compte au bandeau et **désarme l'export** — seul bouton d'export du
           dépôt qui se ferme tout seul —, puis se dénoue par un retrait ; les
           huit filtres, garnis par les inspections semées ; la permutation de
           deux colonnes, et son inertie sur soi-même ; l'export, qui rend un
           lien de secours vers le classeur préparé ; le vidage, qui retire son
           propre bouton.

           ── Un abandon n'est pas un refus, et il se déclare aussi ──

           Premier tir : **76/77**, et le rouge était la garde globale — « une
           requête a échoué ». L'export mène la fenêtre à l'adresse du classeur,
           servie en pièce jointe : le navigateur enregistre le fichier et
           **abandonne la navigation**. C'est ainsi qu'un téléchargement se
           présente à un moniteur de requêtes, et non une panne.

           Le mécanisme des refus attendus (n° 5.f.26) déclare par **code**, et
           un abandon n'en a pas. Un `ABANDONS_ATTENDUS` le déclare donc par
           motif et chemin — et, parce que *déclarer n'est pas taire*, un
           contrôle à part exige que l'abandon ait bien eu lieu, **une fois, sur
           ce chemin**. Contre-essai : la navigation retirée, ce contrôle rougit
           seul ; le lien de secours, posé avant elle, reste vert. Sans ce
           contrôle, la déclaration serait devenue un filtre muet le jour où
           l'export cesserait de naviguer.

           ── Et la faute de l'instrument, trouvée par le même chemin ──

           `rampGenAjouter` se pose au **double-clic**. Il n'était ni relevé, ni
           déclaré non couvert : `dblclick` manquait à la liste des évènements
           du relevé. *Un geste qu'un outil ne sait pas voir ne manque jamais à
           l'appel* — la phrase était **déjà écrite** dans ce fichier, payée sur
           les quatre gestes de l'organigramme. L'avoir écrite n'a pas suffi à
           relire la liste.

           Le balayage du dépôt rend **six gestionnaires invisibles** : un
           `ondblclick` et cinq `onkeydown`. Les seconds portent
           l'accessibilité au clavier de l'accordéon de PLAN et deux saisies
           validées par Entrée dans SURV.

           Et la correction a buté sur une seconde faute, trois lignes plus bas.
           La liste était **écrite deux fois** : une fois dans le relevé
           statique, une fois dans le mouchard — ce corps étant sérialisé puis
           évalué dans la page, il n'a pas accès aux constantes du module. Le
           commentaire disait la recopie. Posés dans la seule première, les deux
           évènements entraient à l'inventaire **sans que rien ne les
           observe** : le dénominateur montait, le numérateur ne pouvait plus
           suivre. `rampGenAjouter` est resté « non exercé » alors que la ronde
           le double-clique, et que son contrôle était vert. *Deux listes qu'un
           commentaire oblige à rester égales ne le restent pas.* Elle est
           désormais **passée en argument**, et les huit suites n'en savent
           rien.

           Les trois écrans touchés ont été remesurés, et les trois résultats ne
           vont pas dans le même sens — c'est ce qui les rend croyables :

           | Écran | Avant | Après | Ce que cela dit |
           |---|---|---|---|
           | RAMP | 93/207 | **108/208** | les 14 noms du générateur, plus `rampGenAjouter` |
           | PLAN | 20/92 | **21/93** | `planAccClavier` : la suite l'exerçait déjà — elle dépose un Entrée sur l'en-tête d'accordéon et l'assertait — **sans en recevoir le crédit** |
           | SURV | 153/308 | **153/310** | `execCdAddRef` et `execFncAddRef` entrent au dénominateur seul : la couverture **baisse** de 50 % à 49 % |

           *Un inventaire qui s'allonge ne flatte personne.* C'est le seul sens
           dans lequel un dénominateur peut bouger sans mentir.

           ── Trois contre-essais, trois attributions nettes ──

           Famille toujours compatible et dépose d'ordre neutralisée : **deux**
           contrôles rouges, les soixante-seize autres verts. Porte-données vidé
           au `dragstart` : **sept** rouges en cascade — dont le double-clic,
           qui rend alors `["itemsInspectes"]` seul, preuve que les deux chemins
           d'ajout sont bien indépendants. Navigation retirée : **un** seul
           rouge, celui de l'abandon.

           ── Et la campagne, du premier coup ──

           Les vingt suites vertes, **1 289 contrôles, code 0, au premier tir**,
           machine au repos. Les deux suites qui avaient rougi sous charge en
           5.f.33 — `ramp-navigateur` sur « Target closed », `planification-
           navigateur` sur un délai de protocole — passent sans rien de neuf
           pour les y aider : *je n'avais posé aucune mitigation*, et ce tir ne
           prouve pas davantage qu'il n'en faut, il confirme seulement la règle
           d'exploitation déjà écrite — une campagne de huit navigateurs veut la
           machine à elle.

           ── Hors de ce tour ──

           Le serveur de développement de la machine, sur le port 4750, s'est
           arrêté à 11 h 11 — « stopped by the app », huit heures avant ce tour,
           et non de ma main. Les suites montent leur propre serveur sur un port
           d'essai ; rien ici n'en dépend. À relancer par `preview_start`.

       5.f.35 [x] **RAMP — un vrai classeur, du dépôt à l'écriture** — fait le
           22 octobre 2026.

           **Quatre-vingt-six contrôles sur RAMP ; 113 gestes sur 208.**
           `ramp-stats.js` est **couvert en entier : 36 noms sur 36, 46
           occurrences sur 46** — le plus gros fichier du module, qui était à
           3 noms il y a deux tours. Campagne : 1 297.

           ── Le seul endroit où l'écran exige un fichier que la route n'exige pas ──

           `POST /inspections/import` accepte du JSON — la ronde des
           statistiques s'en sert pour semer. Mais l'écran, lui, passe par
           `POST /import/analyser`, qui veut un **classeur**. Rien ne se simule
           donc ici : la ronde **écrit** un `.xlsx` avec le paquet `xlsx` que le
           serveur emploie pour le relire — *deux paquets qui se répondent
           finiraient par ne plus se répondre* —, et le remet à l'entrée de
           fichier par un `DataTransfer`. `uploadFile` de Puppeteer veut un
           chemin sur le disque, et l'entrée est cachée derrière une zone de
           dépôt ; le porte-données est la seule voie qui pose un vrai `File`
           depuis la page.

           ── Le classeur est écrit pour que les sorts paraissent ──

           L'analyse marque chaque inspection « nouvelle », « mise à jour » ou
           « doublon », et **le sort se décide par confrontation à la base**. Un
           classeur quelconque n'aurait rendu que des « nouvelle », et trois
           badges sur quatre seraient restés sans preuve.

           La ronde sème donc deux inspections d'avance, puis dépose un classeur
           de **cinq lignes pour quatre inspections** : deux lignes partageant
           les six clés — une inspection, deux écarts, ce qui éprouve le
           regroupement —, une seconde inspection neuve, une reprise à
           l'identique d'une semée (**doublon**), une reprise avec un autre
           statut (**mise à jour**). Une colonne inconnue, pour la note des
           colonnes non reprises. Et un **rang de titre** avant les intitulés,
           comme en porte le modèle servi par le module : c'est au serveur de
           trouver la ligne d'intitulés.

           Huit contrôles. Le plus instructif porte sur une phrase du code —
           « les totaux suivent la liste » : retirer le **doublon** fait tomber
           son total à zéro **sans changer** ce que le bouton annonce, puisqu'un
           doublon ne partait pas ; retirer une **nouvelle** fait les deux.
           Puis l'écriture, relue chez le serveur : deux inspections créées,
           dont celle qui porte bien ses **deux** écarts, le statut de la mise à
           jour changé, et celui du doublon **intact**.

           ── Le modèle de classeur, et la deuxième déclaration d'abandon ──

           `rampTelechargerModele` mène la fenêtre à une adresse servie en pièce
           jointe : même geste, même abandon qu'au tour précédent. La
           déclaration posée en 5.f.34 accueille donc un second motif, et le
           contrôle de l'abandon du générateur a été réécrit pour **filtrer sur
           son chemin au lieu de compter** : deux contrôles qui se départagent
           par un total dépendent de l'ordre des rondes, et *l'ordre des rondes
           ne doit pas décider d'un verdict.*

           ── Deux fautes, et la même racine ──

           **Un état hérité, pris pour le mien.** Premier tir : huit contrôles
           rouges d'un coup. Le volet des statistiques était resté **ouvert** —
           la ronde précédente ferme la modale du générateur, non le volet qui
           la portait. Mon `un()` cherchant *dans* le volet, le bouton
           d'importation n'y était pas, rien n'a été cliqué, et mon
           `d.volet` était vrai : **le volet de l'autre ronde**. *Un sélecteur
           dont la portée dépend de l'état hérité mesure l'état hérité.* La
           ronde referme désormais ce qu'elle trouve ouvert, et le dit.

           **Le mot de l'écran au lieu de la clé de l'aiguillage.** Deuxième
           tir, huit rouges encore : j'avais écrit `ouvrir('inspections')`, et
           `RAMP_NAV` nomme cette page `etats`. `ouvrir()` **ne dit rien** quand
           sa cible n'existe pas — la page n'a pas changé, et les contrôles ont
           rougi pour une raison qui n'était pas la leur. La ronde relève
           maintenant si le déclencheur est sous la main, pour qu'une prochaine
           erreur de ce genre se nomme elle-même.

           Les deux fautes ont la même racine : **avoir supposé l'état de
           l'écran au lieu de le relever.** C'est, en plus petit, la faute de
           5.f.29.

           ── Deux contre-essais ──

           Quatre défauts en un tir — totaux figés, annulation qui garde son
           analyse, confirmation qui n'emporte que la première ligne, modèle qui
           ne navigue plus : **quatre contrôles rouges**, chacun le sien, plus
           celui du ménage, qui comptait une inspection de moins parce qu'une de
           moins avait été créée. Cascade vraie, et attribuable.

           Puis le classeur retiré de la requête : **sept rouges**, et la garde
           globale nomme le refus — `400 /api/m/ramp/import/analyser`. *Le
           fichier voyage vraiment ; sans lui, la route le dit.*

       5.f.36 [x] **RAMP — le constat d'une fiche, et un contrôle qui promettait
           plus qu'il ne mesurait** — fait le 22 octobre 2026.

           **Quatre-vingt-quinze contrôles sur RAMP ; 127 gestes sur 208 (61 %).**
           `ramp-poi.js` passe de **14 à 25 noms sur 35**, `ramp-poi-actions.js`
           de **4 à 7 sur 10**. Campagne : 1 306.

           La ronde d'une fiche d'inspection existait depuis 5.f.15 : elle la
           créait, la soumettait, la renvoyait, la validait, la supprimait. Elle
           ne touchait pas à ce qu'une fiche **porte**. Ce tour s'y est mis.

           ── Le constat, qui est l'acte de l'inspection ──

           Cocher un item ne dit que « vérifié ». Le **constat** dit ce qui a été
           trouvé : catégorie, référentiel, action, suivi, description — cinq
           champs pour un seul nom de geste, `rampPoiEcart`. La ronde l'ouvre,
           **le retire**, le rouvre, puis le garnit ; et la classe d'action de la
           fiche, qui se déduit de l'action du constat, est relue avant et après
           qu'on la choisisse à la main : *la choisir fige le calcul*, et c'est
           cet effet qu'on mesure, non la présence de la liste.

           Un piège d'écriture, évité par construction : poser la catégorie
           **redessine les items**. Chaque champ est donc retrouvé par le code de
           l'item — lu dans le gestionnaire que l'écran a écrit lui-même — avant
           d'être touché. *Une référence gardée d'un rendu à l'autre vise un nœud
           détaché, qui accepte tout sans rien changer.*

           ── Et un contrôle qui promettait plus qu'il ne mesurait ──

           **C'est le relevé des gestes qui l'a dit, avant toute assertion.**
           `rampPoiAjouterCommentaire`, `rampPoiCommentaireChamp` et
           `rampEnregistrerCommentaires` figuraient « non exercés » — alors que
           la ronde les cliquait depuis 5.f.15. Le volet des commentaires était
           **replié**, les boutons n'existaient pas, et `?.click()` sur un
           élément absent est muet. Le contrôle, lui, s'appelait « le renvoi,
           **motivé par un commentaire**, ramène la fiche en saisie » et
           n'assertait que le retour en brouillon.

           *Un titre qui promet plus que son assertion est un contrôle vert sur
           une phrase.* Le bloc fait maintenant ce qu'il dit — cible choisie,
           texte saisi, second commentaire ajouté puis **retiré**, enregistrement
           relu chez le serveur — et il est scindé en deux contrôles, celui du
           commentaire et celui du renvoi, chacun nommé par ce qu'il mesure.

           ── Trois fois la même faute, dans le même tour ──

           Les deux premières sont consignées en 5.f.35 ; voici la troisième et
           la quatrième, de la même famille — **poser un geste sur un état
           supposé.**

           Le volet des commentaires garde son état d'un rendu à l'autre : le
           recliquer le refermait. J'ai donc relevé l'état au lieu de le
           supposer — `poiCommentairesReplies`, dont le sens est **inversé**. Et
           cela n'a pas suffi : le volet appartient à **`rampPoiVueValidation`**,
           pas à la transmission, et la fiche validée est à l'étape
           transmission. *Relever l'état d'un élément absent rend « fermé », et
           ressemble à une mesure.* La ronde passe donc par l'étape de
           validation, que le circuit a atteinte.

           ── Un commentaire qui annonçait trois volets là où il en reste un ──

           `rampPoiVoletOuvert` était précédé de « Les trois volets de la
           Transmission s'ouvrent un à un ». Il n'en reste **un** : les deux
           autres sont devenus des encarts d'envoi, sans bandeau repliable, et le
           commentaire restait seul à les annoncer. Corrigé — c'est la même règle
           qu'en 5.f.14, dans l'autre sens.

           ── Trois contre-essais ──

           Cinq défauts en un tir — classe qui ne fige plus, inspecteur qui ne se
           retire plus, type d'aéronef qui ne se porte plus, recherche qui ne se
           pose plus, version qui ne s'ouvre plus : **cinq contrôles rouges**,
           chacun le sien, plus celui du brouillon, dont l'équipe comptait deux
           membres au lieu d'un. Puis le constat qui n'enregistre plus ses champs
           et l'étape qui ne change plus : **quatre rouges**, exactement les
           quatre attendus. Puis le texte d'un commentaire non stocké : **un
           seul**, avec `entrees: 0` chez le serveur.

           ── Un fait nouveau sur « Target closed » ──

           La suite est tombée **une fois sur un tir solitaire** —
           `Protocol error (Runtime.callFunctionOn): Target closed`, à la section
           des contacts, loin de tout ce qui est neuf. Cela **contredit** la
           lecture de 5.f.33, qui l'attribuait à la charge d'une campagne de huit
           navigateurs. J'ai mesuré la mémoire au moment du tir : 45 % libre à
           l'échelle du système — *ce n'est pas une famine*. Rejouée, la suite
           passe. Je n'ai donc **aucun mécanisme établi**, et je n'ajoute
           toujours rien : poser une mitigation sur une hypothèse est ce que
           5.f.29 a coûté. Le fait est consigné, et il corrige le précédent.

           Ce que j'ai posé, en revanche, est une **mesure** : un écouteur sur
           l'évènement `error` de la page, qui porte la raison du plantage.
           Sans lui, Puppeteer ne rend que « Target closed » — la conséquence,
           non la cause. L'étape en cours est relevée avec elle, et la ligne part
           aussi sur la sortie standard, car l'exception qui suit emporte le
           bilan. La campagne suivante est passée sans chute : l'écouteur n'a
           donc **rien** à dire encore, et c'est très bien ainsi — il attend la
           prochaine. *Un instrument posé avant la panne vaut dix hypothèses
           posées après.*

       5.f.37 [x] **RAMP — la pièce jointe, la lettre, la table des fiches, et
           trois noms hors de portée du harnais** — fait le 22 octobre 2026.

           **Cent un contrôles sur RAMP ; 139 gestes sur 208 (67 %).**
           `ramp-poi-actions.js` est **couvert en entier — 10 noms sur 10** ;
           `ramp-poi.js` est à **34 sur 35**. Campagne : 1 312.

           ── Trois familles, et l'ordre que le code impose ──

           Les **pièces jointes** passent avant tout : elles ne se modifient
           plus dès que la fiche est transmise, et la transmission s'acquiert
           dès que les deux communications sont parties. L'ordre n'est donc pas
           choisi, il est lu dans le code.

           Un vrai fichier, remis par un porte-données. Deux refus se mesurent
           **sans quitter la page** — sans fichier, puis format non accepté :
           l'écran redit ce que le serveur accepte, et c'est cette garde qu'on
           éprouve, non le serveur. Puis la pièce est reprise **sans nouveau
           fichier** — le serveur garde celui qu'il a — et retirée.

           La **lettre de l'exploitant** est réécrite puis **rétablie au
           modèle** : l'effet se mesure en comparant le texte rendu à celui
           relevé avant d'y toucher. Son envoi se **consigne** : le harnais n'a
           pas de serveur de messagerie, `email.queue` rend « queued », et la
           route inscrit `envoye: false`. *C'est ce que le contrôle exige* — la
           communication écrite est une obligation du programme, et la fiche en
           garde trace même quand le courriel ne part pas. Une seule des deux
           lettres part : les deux marqueraient la fiche transmise.

           La **table des fiches** n'a pas d'entrée de menu — elle s'ouvre par
           le bouton « Traiter » de la table des inspections, où le geste
           précédent venait de déposer la ronde. Et la ronde finit par
           **supprimer sa fiche avec le bouton de la ligne** : le ménage passe
           par le chemin de l'agent, et le `fetch` brut a disparu.

           ── Ce qui reste, et pourquoi il reste ──

           **Trois noms sont hors de portée du harnais**, et c'est dit :
           `rampPoiOuvrirPartage`, `rampPoiPartager`, `rampPoiRappelerPartage`.
           Le partage n'est offert que si une notification est **réellement
           partie** — « une lettre consignée après un échec d'envoi n'est encore
           chez personne », écrit le module —, et le bouton reste désarmé sans
           SMTP. Les exercer demande un collecteur de courriel local dans le
           harnais : *un contrôle qui forcerait `envoye: true` en base
           mesurerait un état que l'écran ne sait pas produire.* **Question pour
           la maîtrise d'ouvrage**, portée au rapport.

           ── Cinq fautes, et toutes de la même famille ──

           Celle-ci n'est pas une bonne journée, et il vaut mieux l'écrire.

           1. **Un sélecteur qui désignait deux boutons.**
              `[onclick*="rampOuvrirPiece("]` vise la modification *et*
              l'ajout — `rampOuvrirPiece()` contient la même chaîne —, et
              l'ajout vient premier dans le document. Je rouvrais un formulaire
              vide. *Un sélecteur qui désigne deux boutons en désigne un au
              hasard.*
           2. **Le marqueur de vide compté comme une ligne.** La table pose un
              rang « aucune fiche » quand elle est vide : « rien trouvé »
              rendait **1**. C'est exactement la faute des dépôts de 5.f.32,
              refaite — et je l'avais consignée.
           3. **Une facette éprouvée avec une seule valeur.** Les listes de
              filtres n'offrent que les valeurs présentes ; avec une seule fiche
              validée, « brouillon » n'est pas une option, et `select.value`
              rend alors la chaîne vide — donc *aucun filtre*, donc la même
              ligne. Je lisais cela comme « le filtre ne restreint pas ». La
              ronde sème désormais **une seconde fiche** et relève les
              **identifiants**, non le compte : *deux lignes de chaque côté se
              dirait aussi d'un filtre qui ne filtre rien.*
           4. **La liste de l'écran ne se recharge pas d'elle-même.** Un drapeau
              dispense `rampRenderPage` de redemander les fiches. La semée
              existait en base et pas dans la table.
           5. **« La première ligne » était la voisine**, deux fois — pour
              rouvrir la fiche et pour la supprimer. La leçon de la nomenclature
              de 5.f.31, qui avait coûté six lignes effacées, s'applique aussi
              quand on ne casse rien : on vise par l'identifiant qu'on connaît.

           Et une sixième, d'une autre sorte : **un geste conditionnel n'est
           exercé que si sa condition se présente.** Le tour précédent ne
           cliquait la bascule des commentaires *que si* le volet était replié ;
           il ne l'était pas, et `rampPoiBasculerCommentaires` est **sorti** de
           la couverture qu'il avait. Le relevé l'a dit. Elle se joue maintenant
           dans les deux sens, toujours — ce que la règle du module demandait de
           toute façon.

           ── Deux contre-essais ──

           Quatre défauts en un tir — intitulé de pièce non transmis, modèle de
           lettre non rétabli, recherche sans effet, filtre sans effet :
           **quatre contrôles rouges**, chacun le sien. Puis les deux
           suppressions neutralisées — pièce et fiche : **quatre rouges**, dont
           celui du ménage, qui a dit « une fiche reste ». Attribution nette
           dans les deux cas.

       5.f.38 [x] **RAMP — le plan d'actions correctives, du constat au solde**
           — fait le 22 octobre 2026.

           **Cent onze contrôles sur RAMP ; 157 gestes sur 208 (75 %).**
           `ramp-pac.js` est **couvert en entier — 18 noms sur 18, 37
           occurrences sur 37**. Campagne : 1 322.

           Le fichier était à 2 noms, et les deux étaient génériques. Le circuit
           entier du suivi d'un écart n'était pas exercé : la cause du constat,
           la correction apportée sur-le-champ, la mesure qui empêche la
           répétition, les preuves de l'une et de l'autre, les commentaires de
           suivi de l'autorité, le renvoi du plan, et le solde de l'écart.

           ── L'ordre n'est pas choisi, il est lu dans le code ──

           `amendable = peut && !rampPacSoumis(e)` : un commentaire de suivi ne
           se modifie ni ne se retire **plus** dès que le plan est soumis. Et
           les deux boutons de l'autorité — renvoyer, clôturer — n'existent
           **qu'après** la soumission. La ronde suit donc cet ordre, et un
           contrôle le dit dans les deux sens : avant la soumission, l'autorité
           n'a rien à décider ; après, les boutons d'amendement s'en vont.

           ── Dix contrôles, et ce qu'ils séparent ──

           Le plus utile sépare deux choses que l'écran distingue et qu'on
           pourrait confondre : **renseigner le solde n'est pas le prononcer.**
           Les deux champs de la carte des résultats s'enregistrent d'eux-mêmes
           par `rampPacEvaluer`, et l'écart n'est pas soldé pour autant ; il
           faut la décision, et c'est elle qui fait passer le suivi à
           « Clôturé ». De même, **enregistrer n'est pas soumettre** : le fil ne
           bouge pas.

           ── Un geste décisif qui n'emploie pas le confirm du socle ──

           `rampPacSupprimerSuivi` appelle `window.confirm` quand tout autre
           geste décisif du module passe par `oasisConfirmer`. La ronde le
           relaie et compte l'appel — un seul —, mais **c'est une incohérence
           d'interface**, et elle est portée au rapport : la fenêtre du
           navigateur ne porte ni la langue de l'agent, ni le thème, ni le
           libellé de l'objet retiré. *Question pour la maîtrise d'ouvrage.*

           ── Deux fautes, et toutes deux le même état hérité ──

           Neuf contrôles rouges, **deux fois de suite**, pour la même raison en
           deux habits.

           D'abord `rampLoadData` au lieu de `rampRecharger` : la première
           charge les données et **ne redessine pas**. L'écart semé existait en
           base, et la table des écarts restait celle d'avant. C'est la faute de
           la table des fiches de 5.f.37, refaite avec l'autre chargeur.

           Puis, le tir suivant, toujours zéro bouton : la ronde précédente
           finit par « voir l'inspection », **qui porte la recherche du module
           sur `TT-RONDE`**. La table des écarts filtre là-dessus, et mon écart
           — `TT-PAC1` — n'y paraissait pas. La ronde relève donc ce qu'elle
           hérite, page et recherche, et rend la table entière **par le geste de
           l'écran** avant de mesurer quoi que ce soit.

           *Cinquième et sixième fois en quatre tours qu'un geste est posé sur
           un état supposé.* La règle est maintenant écrite dans la ronde
           elle-même : **une ronde qui suit une autre commence par relever ce
           qu'elle hérite.**

           ── Deux contre-essais ──

           Cinq défauts en un tir — un champ du plan non transmis, l'amendement
           d'un suivi parti avec un autre texte, une preuve rattachée à la
           mauvaise action, la clôture qui ne solde plus, le brouillon qui ne se
           garde plus : **cinq contrôles rouges**, chacun le sien. Puis la
           bascule du volet et le renvoi neutralisés : **deux rouges**, et le
           contrôle de la clôture est **resté vert** — sans renvoi le plan reste
           soumis, donc la suite tient. C'est la bonne réponse : *un contrôle
           qui rougirait là mesurerait le voisin.*

           ── Et deux contrôles d'hier qui mesuraient l'horloge ──

           La campagne a rougi sur **deux contrôles du tour précédent**, verts en
           tir solitaire : l'envoi de la lettre rendait « zéro communication »,
           et la facette d'État « un rang au lieu de deux ». Aucun défaut
           d'application : cinq secondes et 1 800 ms suffisaient à la machine au
           repos, pas à la machine chargée par vingt suites.

           *Un délai fixe mesure la vitesse de la machine autant que l'écran.*
           Les deux attentes portent maintenant sur **ce qu'elles mesurent** :
           l'une interroge le serveur jusqu'à ce que la communication paraisse —
           et relève le nombre d'essais —, l'autre attend que le nombre de rangs
           **cesse de bouger**. Ce n'est pas une mitigation posée sur une
           hypothèse : la cause était identifiée, et attendre la condition est
           strictement plus juste qu'attendre l'horloge. Campagne reprise :
           **1 322 contrôles, code 0**, vingt suites vertes.

       5.f.39 [x] **RAMP — la correspondance entre autorités** — fait le
           23 octobre 2026.

           **Cent dix-neuf contrôles sur RAMP ; 175 gestes sur 208 (84 %).**
           `ramp-communication.js` passe de **2 à 20 noms sur 26**.
           Campagne : 1 330.

           Ce fichier n'est pas un écran de plus. Il porte la **correspondance
           officielle entre autorités** : un État écrit à un autre au sujet d'un
           écart que celui-ci a relevé, le destinataire répond, et la requête se
           clôt. Il était à 2 noms, tous deux génériques.

           ── Huit contrôles, du constat régional au solde ──

           La ronde part de l'**écart régional**, parce que c'est de là que part
           une requête : `rampComRequeteEcart` remplit le formulaire de ce que
           l'écart dit de lui-même — l'objet et le message le reprennent, et
           **l'État qui a conduit l'inspection est coché d'office**, car c'est
           lui qui sait ce qu'il en est advenu. Puis elle **retire la
           désignation** pour retrouver le choix ordinaire, redésigne à la main
           par les filtres et la table, coche et décoche un destinataire, écrit,
           met une pièce en attente puis la retire, et envoie.

           La pièce monte **derrière** la requête : avant elle, elle n'a rien à
           quoi se rattacher. C'est ce que le code dit, et le contrôle le relit
           chez le serveur.

           Suivent les trois filtres de la table — dont le statut, qui doit
           **tout retrancher** sur « close » quand la seule requête est ouverte
           —, le fil ouvert, une réponse vide refusée, la réponse portée, la
           clôture sur confirmation du socle, et la réouverture. Close, la
           requête ne reçoit plus : le champ de réponse s'en va, et revient
           avec elle.

           ── Trois fautes, dont deux fois le même état hérité ──

           **L'onglet.** `RAMP_COM.onglet` survit à tout, et la ronde des pages
           — bien plus haut dans la suite — laisse celui des **partages**. Mon
           premier tir a cherché les écarts régionaux sur l'onglet d'à côté :
           huit contrôles rouges. *Septième fois dans cette série.* Puis, le tir
           suivant, la table des requêtes introuvable — elle vit sur **son**
           onglet, et l'envoi était parti de celui des écarts régionaux.

           **Et un sélecteur que CSS refuse.** `_rArg` met des guillemets dans
           l'attribut ; `[onclick*="rampComOnglet("regional")"]` n'est pas un
           sélecteur valide. On filtre donc en JavaScript sur ce que l'attribut
           contient — comme ailleurs dans cette suite, mais je l'avais écrit
           à l'envers une fois de plus.

           ── Deux gestes que j'avais comptés sans les faire ──

           Le relevé l'a dit, et c'est exactement à cela qu'il sert.
           `rampComNouvelle` et `this.nextElementSibling.click` figuraient « non
           exercés » : la ronde ouvrait le formulaire depuis l'écart régional
           sans jamais toucher au bouton « Nouvelle requête », et posait les
           fichiers sur l'entrée cachée **sans cliquer le bouton qui l'ouvre**.
           *Un geste qu'on croit couvert parce qu'on a écrit son voisin ne l'est
           pas.*

           Les deux sont maintenant joués. Le second n'a **aucun effet
           observable** — il ouvre le sélecteur de fichiers du navigateur, qu'une
           ronde ne voit pas. Ce qui se mesure est donc le **câblage** : son
           voisin est bien l'entrée de fichier, et la page n'en est pas
           dérangée. C'est dit dans le contrôle plutôt que maquillé en
           assertion.

           ── Deux contre-essais ──

           Cinq défauts en un tir — objet non prérempli, filtres de désignation
           sans effet, bascule d'un destinataire figée, filtre de la table sans
           effet, fil qui ne s'ouvre plus : **cinq contrôles rouges**, chacun le
           sien. Puis la désignation qui ne se retire plus et l'objet altéré à
           l'envoi : **deux rouges voulus**, et quatre de cascade — sans objet
           reconnaissable la ronde ne retrouve plus sa requête, donc le fil et
           le ménage tombent, et la garde globale nomme le `404` sur
           `/requetes/undefined`. Cascade vraie, et lisible.

           ── Deux incidents d'outillage, et ce qu'ils ont appris ──

           Un relevé est mort sur `Tab target session is not defined` — un
           troisième visage des chutes de navigateur, après « Target closed » et
           le délai de protocole. L'écouteur posé en 5.f.36 n'a rien dit : ce
           n'est donc pas un processus de rendu tué, mais une session CDP
           perdue. Et la suite morte en route a **laissé son serveur**, orphelin,
           sur le port d'essai — le relevé suivant a buté dessus, et **le
           garde-fou de 5.f.30 l'a nommé avec le `lsof` qui le retrouve**.
           C'est précisément ce pour quoi il avait été écrit : *un harnais qui
           parle à un serveur inconnu rend un verdict sur les données de
           quelqu'un d'autre.* Processus arrêté, relevé repris, 175 gestes.

       5.f.40 [x] **RAMP — le rapport d'inspection, et les écarts du
           dispositif** — fait le 23 octobre 2026.

           **Cent vingt-six contrôles sur RAMP ; 181 gestes sur 208 (87 %).**
           `ramp-apercu.js` est **complet (3/3)**, `ramp-communication.js`
           atteint **24 sur 26**. Campagne : 1 337.

           **Quatre fichiers du module sont désormais couverts en entier** :
           `ramp-apercu.js`, `ramp-pac.js`, `ramp-poi-actions.js`,
           `ramp-stats.js`.

           ── Un même geste, deux chemins ──

           `rampOuvrirApercu` s'ouvre depuis la table des écarts **et** depuis
           la table régionale, et ce n'est pas une redondance : dans un cas
           l'inspection vient des données de l'instance, dans l'autre de la
           liste que cet écran tient — « elle appartient à un autre État »,
           écrit le module. La ronde emprunte les deux, parce que c'est le même
           nom pour deux provenances.

           ── Ce que l'impression laisse voir, et c'est tout ──

           `rampImprimerRapport` ne lance aucune boîte de dialogue dans ce
           harnais : un navigateur sans imprimante n'en a pas. Mais il fait
           quelque chose d'observable avant : il **écrit la fiche dans un cadre
           à lui**, avec les deux feuilles du module — le module s'en explique,
           « le rapport part dans un document à lui » —, et le retire une
           seconde plus tard. Le contrôle relève le cadre, son titre, les deux
           feuilles, la fiche à l'intérieur, **et sa disparition**. *Un geste
           dont l'effet visible est bref se mesure dans sa fenêtre, non par ce
           qu'on aurait aimé voir.*

           ── La lecture seule, exigée et non supposée ──

           Les preuves d'un constat relevé par un autre État s'ouvrent pour être
           lues et téléchargées. Le contrôle n'affirme pas seulement qu'elles
           paraissent : il exige qu'**aucun bouton de dépôt ni de retrait** n'y
           soit. Une copie figée qui laisserait un bouton d'écriture serait un
           défaut, et rien ne l'aurait dit.

           ── Un contrôle qui serait passé pour rien, resserré avant d'être cru ──

           Mon contrôle de fermeture disait : « plus de fiche, et la table est
           rendue ». Il serait resté **vert sur un aperçu qui ne s'était jamais
           ouvert** — « plus de fiche » ne prouve rien quand il n'y en avait
           pas. J'ai ajouté le relevé de ce qu'il y avait **avant**, et le
           contre-essai l'a confirmé dans le tour même : aperçu neutralisé, ce
           contrôle rougit, avec `ficheAvant: false` en toutes lettres. *Un
           contrôle qui ne relève pas l'état de départ mesure l'arrivée de
           n'importe où.*

           ── Deux contre-essais ──

           Trois défauts en un tir — l'impression qui n'écrit plus la fiche dans
           son cadre, la facette régionale sans effet, les preuves qui ne
           s'ouvrent plus : **trois contrôles rouges**, chacun le sien. Puis
           l'aperçu qui ne se pose plus et la remise à zéro régionale sans
           effet : **six rouges**, dont la fermeture pour la raison dite plus
           haut, et les preuves en cascade — la recherche restée posée vidait la
           table, donc plus de bouton à cliquer. Cascade vraie, et lisible.

           ── Ce qui reste, et ce qui le bloque ──

           Vingt-six noms, en trois paquets dont deux ne tiennent pas à moi :

           - la **coquille du module** (`ramp-app.js`, 14 noms) : facettes de
             pays et de trimestres, thème, langue, barre latérale, déconnexion,
             dépliage d'une ligne, suppression d'une inspection, `window:resize`.
             Atteignable, et c'est la suite naturelle.
           - les **cinq noms de partage** (POI et communication), dispensés :
             il n'y a de partage qu'après une notification **réellement
             partie**, et le harnais n'a pas de serveur de messagerie.
           - l'écran **Mes Utilisateurs** (`ramp-utilisateurs.js`, 7 noms), qui
             vit dans la **vue Prestataire** : `rampPeutGererComptes` exige
             `rampVuePrestataire()`, et la ronde se connecte en superadmin.
             *Et c'est plus large que ces sept noms* — **aucun contrôle du
             dépôt n'exerce la vue Prestataire**, alors qu'elle restreint des
             écrans entiers. Les fixtures portent `admin.prestataire@test.int`
             et le harnais sait ouvrir une session pour n'importe lequel de ses
             comptes : la voie existe, et la décision appartient à la maîtrise
             d'ouvrage. *Question portée au rapport.*

       5.f.41 [x] **RAMP — la coquille, et un contrôle qui mesurait
           l'impossible** — fait le 24 octobre 2026.

           **Cent trente-cinq contrôles sur RAMP ; 191 gestes sur 208 (92 %).**
           `ramp-app.js` passe de **18 à 28 noms sur 32**. Campagne : 1 346.

           ── Ce qui se joue et se rend ──

           Barre latérale, thème et langue s'écrivent dans le **stockage local**
           et vaudraient pour les rondes suivantes. Chacun est donc relevé avant
           d'y toucher, joué, puis **rendu** — et le contrôle exige les trois
           temps. La langue se vérifie à l'attribut `lang` de la page, que le
           module pose « pour qu'un lecteur d'écran prononce l'écran dans la
           langue où il est écrit » : c'est sa raison, et c'est elle qu'on
           mesure.

           Le redimensionnement n'a qu'un effet observable : **remesurer les
           deux hauteurs** de la coquille. La ronde les **efface exprès**,
           redimensionne, et regarde si elles reviennent.

           ── Trois fautes, et une leçon de lecture ──

           **La facette des trimestres n'était pas où je la cherchais.**
           `rampBarreFiltres` ne l'affiche que là où l'écran la demande, et un
           seul le fait : le volet des statistiques. Les trois autres barres
           passent `trimestre: false`. Je la cherchais sur la table des
           inspections, où elle n'a jamais été. *La source dit où vit un geste ;
           la deviner coûte un tir.*

           **Des gestionnaires comptés pour des lignes.** Chaque rang porte
           `rampBasculerInspection` **deux fois** — sur la ligne et sur son
           chevron. Compter les sélecteurs donnait le double, et « une de
           moins » devenait faux.

           **Et une phase qui laissait la page changée.** La facette des
           trimestres ouvre puis referme le volet des statistiques ; la phase
           suivante a trouvé le tableau de bord là où elle attendait la table.
           *Neuvième fois dans cette série qu'un geste est posé sur un état
           supposé* — la règle est désormais écrite dans chaque ronde.

           ── Un contrôle qui mesurait l'impossible, et qui est parti ──

           J'avais écrit un contrôle pour `rampDeconnexion` : clic, retour à la
           page de connexion, et le serveur qui refuse ensuite. Il rougissait —
           **aucun `.btn-logout` dans la page**. Le module en rend bien un, et
           le socle le **remplace**. Son contrat l'écrit en propres termes :

             « un module qui cesserait de rendre son bouton de déconnexion
             perdrait le seul chemin de retour vers le portail, sans une
             erreur. C'est pourquoi la déconnexion du module est, à dessein,
             inatteignable : son bouton n'est pas un geste, c'est une
             **ancre**. »

           Le contrôle est retiré et la raison consignée. *Un contrôle qui
           mesure l'impossible n'est pas un contrôle sévère, c'est un contrôle
           faux.* Reste une question qui n'est pas la mienne : cette fonction
           doit-elle survivre à son bouton ? Le « Retour au portail » du module
           a été retiré en 5.e.8 pour exactement cette raison. *Portée au
           rapport.*

           ── Une limite de l'instrument, nommée ──

           `window:resize` **est** exercé — les deux hauteurs reviennent — et
           l'outil le classe pourtant **indécidable**. Il a raison de ne pas
           prétendre mieux : le mouchard enregistre la cible d'un écouteur par
           `String(this)`, soit `[object Window]`, que rien ne rapproche du
           `window:resize` relevé dans la source, et le rapprochement se fait
           par identifiant — qu'un écouteur de `window` n'a pas.

           *Aucun écouteur posé sur `window` ne peut donc être crédité
           aujourd'hui.* C'est une limite de l'instrument, non du dépôt, et elle
           vaut aussi pour le `window:message` du portail. Le remède est court —
           nommer `window` et `document` au lieu de les stringifier, et
           rapprocher par le nom à défaut d'identifiant —, mais il déplacerait
           les dénominateurs des sept écrans et demande donc son propre tour,
           avec les sept relevés qui vont avec. **Je ne le mêle pas à celui-ci.**

           ── Deux contre-essais ──

           Cinq défauts en un tir — barre latérale figée, thème qui ne se pose
           plus sur la page, hauteur du pied non remesurée, trimestre non
           retenu, ligne qui ne se déplie plus : **cinq contrôles rouges**,
           chacun le sien. Puis la langue, la suppression et la bascule d'un
           écart : **trois rouges voulus**, plus le ménage, qui a compté deux
           inspections à effacer au lieu d'une — conséquence exacte de la
           suppression neutralisée.

       5.f.42 [x] **RAMP — la vue Prestataire, et un cloisonnement qu'on
           n'éprouvait pas** — fait le 29 octobre 2026.

           **Cent quarante-quatre contrôles sur RAMP.** Campagne : 1 355.
           Les gestes restent à **191 sur 208**, et c'est la bonne lecture :
           ces neuf contrôles mesurent ce que cette vue **retire**, et *un
           retrait n'est pas un geste.* Une étape qui n'ajoute pas un point de
           couverture et ajoute neuf garanties.

           ── Pourquoi celle-ci comptait plus que les autres ──

           Aucun contrôle du dépôt n'exerçait cette vue, alors qu'elle restreint
           des écrans entiers. C'est une surface de **droits** : l'endroit où
           une régression ne se voit pas, parce qu'elle n'**ajoute** rien à
           l'écran — elle y **laisse** quelque chose qui devait en partir.

           ── Pas de seconde session : la bascule est un geste de la barre ──

           Je comptais écrire une suite à part, avec une seconde identité. C'est
           inutile : `ramp-vues.js` pose deux boutons dans la barre du socle, et
           la bascule appartient à l'Autorité. Le serveur présente alors le
           compte aux routes **comme un compte du prestataire retenu** — « la
           vue n'est pas un habillage », écrit le module, et c'est exactement ce
           qu'il fallait éprouver.

           La bascule **recharge la page** : ce bloc vient donc après le retrait
           du relais, qui ne survivrait pas au rechargement.

           ── Le contrôle qui compte ──

           Les boutons retirés sont une commodité ; **ce que le compte peut
           lire** est la garantie. La ronde sème donc **deux** inspections —
           une pour l'exploitant du prestataire, une pour un autre — et exige
           que le compte ne lise que la sienne. *Sans la seconde, « il ne voit
           que la sienne » serait vrai d'un écran qui ne cloisonne rien.*

           Le contre-essai l'a dit en toutes lettres : périmètre du serveur
           neutralisé, le contrôle rougit avec
           `exploitants: ["Air Bénin Express", "AUTRE Air"]`. C'est le serveur
           qu'il mesure, non l'écran.

           ── Ce que la vue retire, et ce qu'elle doit garder ──

           Chaque contrôle d'absence dit aussi ce qui **reste** : la table des
           inspections perd ses trois commandes et la suppression mais garde le
           dépliage et l'aperçu ; la table des écarts perd le bouton des preuves
           mais garde celui du plan d'actions ; le volet des statistiques perd
           le générateur mais garde la situation par exploitant. *Une table vide
           prouverait l'absence de tout, et non le retrait de ce qui devait
           partir.*

           Et les quatre menus fermés ne se rouvrent pas par l'aiguillage : un
           détour par `rampNavigateTo('parametres')` ramène au tableau de bord.
           Le contre-essai a montré la fuite exacte quand on élargit la liste —
           `parametres` dans les menus ouverts, et le routeur qui l'accepte.

           ── Ce qui reste hors de portée, et pourquoi ──

           `ramp-utilisateurs.js` **reste à 2 noms sur 9**, et la ronde dit
           pourquoi : `rampPeutGererComptes` exige que l'organisme ait confié la
           gestion des comptes, et **un super-administrateur qui simule la vue
           n'est pas l'administrateur de l'organisme**. Le contrôle l'exige dans
           les deux sens — le menu est là si et seulement si la vue l'accorde —
           plutôt que de supposer l'un ou l'autre. Les exercer demande une
           session sur `admin.prestataire@test.int`, que les fixtures portent.

           ── Deux contre-essais ──

           Trois défauts en un tir — périmètre du serveur retiré, commandes des
           inspections rendues, générateur rendu : **trois contrôles rouges**,
           plus celui des écarts, dont le compte de rangs passait à deux parce
           que le cloisonnement ne tenait plus. Puis la liste des menus élargie,
           la carte des cinq exploitants rendue, le bouton des preuves rendu :
           **trois rouges**, chacun le sien.

           ── Un troisième angle mort de l'instrument, nommé ──

           `ramp-vues.js` — la bascule elle-même — **ne figure pas du tout dans
           l'inventaire des gestes**. Ses gestionnaires sont des `onClick` posés
           sur des objets remis au socle, que ni l'extracteur statique ni le
           mouchard ne voient. Ce n'est pas une omission du relevé : c'est une
           forme qu'il ne connaît pas, comme les écouteurs de `window`. À
           traiter avec eux, dans le tour qui leur sera consacré.

       5.f.43 [x] **Trois angles morts du relevé, et onze gestes que le dépôt
           ne savait pas qu'il avait** — fait le 1er novembre 2026.

           Pas un contrôle de plus : **un instrument corrigé**, et les sept
           écrans remesurés. Campagne : 1 355, inchangée.

           ── Les trois cécités, et leur mécanisme ──

           **(1) Un écouteur de `window` ne pouvait pas être crédité.** Le
           mouchard enregistrait la cible par `String(this)`, soit
           `[object Window]`, et le rapprochement se faisait par identifiant —
           qu'une cible nommée n'a pas. `window:resize` de RAMP et
           `window:message` du portail sortaient donc « indécidables ». Ils se
           nomment désormais, et se rapprochent par leur nom à défaut
           d'identifiant. *« Indécidable » reste pour ce qu'on ne sait pas
           rapprocher — une variable locale —, non pour ce qu'on avait renoncé
           à nommer.*

           **(2) Les actions remises au socle n'apparaissaient nulle part.** Un
           module ne dessine pas sa barre supérieure : il remet au socle une
           liste — `oasisModuleActions([{ key, label, onClick }, …])` — et le
           socle en fait des boutons dont **il** pose le `onclick`. Le
           gestionnaire que le mouchard voyait était donc le sien,
           `() => a.onClick?.(a.key)`, et jamais celui du module.

           Conséquence mesurée au tour précédent : `ramp-vues.js` — la bascule
           Vue AAC / Vue Prestataire — **ne figurait pas du tout** dans
           l'inventaire. Un fichier entier invisible, et onze autres actions
           avec lui dans les cinq modules qui en posent (CARE, PLAN, PR, SURV,
           RAMP).

           Le mouchard enveloppe maintenant **l'API elle-même** : la propriété
           `window.oasisModuleActions` est piégée au `set`, avant que le socle
           ne la pose, et chaque action voit ses deux gestionnaires enveloppés.
           Ce qui est gardé est la **source** de la fonction du module, comme
           pour les props JSX — le nommage appartient au côté Node, qui applique
           `nomDuGeste`, la même fonction que les trois autres formes. *Deux
           côtés qui nomment séparément finissent par nommer différemment*,
           et cette leçon-là est payée depuis 5.f.3.

           **(3) Le rapprochement par nom complète celui par identifiant.**

           ── Ce que cela a changé, écran par écran ──

           | Écran | Avant | Après |
           |---|---|---|
           | portail | 66/84 | **67**/84 |
           | SURV | 153/310 | **156**/**313** |
           | PLAN | 21/93 | 21/**94** |
           | PR | 9/94 | 9/**95** |
           | CARE | 11/88 | 11/**90** |
           | DROITS | 15/15 | 15/**16** |
           | RAMP | 191/208 | **193**/**211** |

           **+11 au dénominateur** — des gestes qui existaient et que rien ne
           comptait — et **+6 au numérateur** — des gestes déjà exercés et non
           crédités. Les pourcentages de PLAN, PR, CARE et DROITS **baissent**
           de ce fait, et DROITS quitte les 100 % qu'il ne tenait que par un
           geste invisible. *Un inventaire qui s'allonge ne flatte personne*, et
           c'est le seul sens dans lequel un dénominateur peut bouger sans
           mentir.

           ── Le contre-essai est dans le résultat ──

           Comment contre-essaie-t-on un instrument ? En regardant s'il
           **départage**. `ramp-vues.js` sort à **1 nom sur 3** :
           `rampAppliquerVue` est vert — la ronde de la vue Prestataire le
           clique, au tour précédent — et `rampAppliquerInstance` ainsi que le
           lien vers la Gestion des Droits restent rouges, faute d'être
           cliqués. *Un canal qui créditait à l'aveugle aurait marqué les
           trois.* Et les indécidables de RAMP passent de 1 à **0**.

           ── Une imperfection, dite plutôt que corrigée ──

           Le lien vers la Gestion des Droits se nomme par ses quarante-huit
           premiers caractères — `{ window.location.href = '/modules/droits…`.
           Ce n'est pas un défaut du relevé : ce gestionnaire est une
           **affectation sans appel**, et il n'y a pas de fonction à nommer. La
           règle des quarante-huit caractères est celle que le relevé applique
           depuis 5.f.0 à ce qu'il ne sait pas nommer. Le nom est laid, stable
           et unique — je ne l'embellis pas pour le plaisir d'un rapport.

       5.f.44 [x] **PLAN — la ronde d'un plan, de la création à la décision** —
           fait le 1er novembre 2026.

           **Dix-neuf contrôles sur PLAN ; 29 gestes sur 94.** Campagne : 1 361.

           PLAN était à 21 gestes sur 94, et *tout ce qui écrit* y était non
           exercé. Un plan de surveillance est l'acte par lequel une AAC engage
           son programme de l'année ; son circuit n'avait aucune preuve.

           ── Deux règles du module, lues plutôt que combattues ──

           **Un plan sans activité ne se soumet pas** —
           `canSubmit = canEdit && activites.length > 0`. Mon premier tir
           cherchait le bouton sur un plan vide : trois contrôles rouges pour
           une règle que la source écrit noir sur blanc. La ronde sème donc une
           activité **par la route** : le formulaire d'activité et ses cascades
           feront leur propre tour, et *semer par la route ce qu'on ne mesure
           pas* est la pratique du dépôt depuis la ronde des statistiques.

           **La décision vit sur la page du circuit**, non sur le détail du
           plan : `planValidate` est rendu par `pl-validation.js`, là où le
           valideur voit ce qui l'attend. Je le cherchais sur le détail.

           ── Deux champs que je demandais à une source qui ne les porte pas ──

           La liste des plans ne rend ni la `version` ni l'horodatage de
           soumission. J'exigeais les deux ; les contrôles rougissaient sur du
           `undefined`. Le **statut est le fait** — `brouillon`, `soumis`,
           `valide` — et c'est lui qu'on exige. *Ne rien demander à une source
           qui ne le porte pas : elle n'a pas tort de ne pas l'avoir.*

           ── Ce que les contrôles séparent ──

           **Modifier n'est pas soumettre** : l'intitulé et l'année changent en
           base, et le statut ne bouge pas — les deux moitiés sont exigées.
           **Un commentaire vide ne s'enregistre pas** : la fonction s'arrête
           avant l'appel, et la ronde l'éprouve avant d'écrire. **Le brouillon
           de décision est rendu** après l'acte : il ne traîne pas d'un plan à
           l'autre.

           ── Trois contre-essais, et une leçon sur le contre-essai lui-même ──

           Mon premier était **trop brutal** : `annee: 1999` fait **refuser la
           création par le serveur** — une borne que j'ignorais —, et sept
           contrôles sont tombés d'un coup. Le second, plus fin, altérait
           l'intitulé : la ronde se reconnaît par l'intitulé qu'elle a écrit,
           elle est devenue aveugle à son propre plan, et tout est tombé encore.
           *Un contre-essai qui casse l'amorce ne départage rien.*

           Le troisième a laissé la création intacte et neutralisé les trois
           gestes du circuit — soumission, retrait d'un commentaire, décision :
           **trois contrôles rouges**, chacun le sien. C'est celui-là qui vaut.

           Et un gain de connaissance au passage, par le détour : **le serveur
           borne l'année d'un plan**, et il le dit par un 400 que la garde
           globale a nommé.

           ── Et une faute d'écriture qui aurait pu passer ──

           Ma mise à jour de la couverture déclarée **n'a pas pris** : dans le
           même script, une assertion sur une phrase de prose a échoué et a
           emporté l'écriture du fichier avec elle. Le chiffre est resté à 21
           quand la mesure disait 29 — et **le garde-fou des dispenses l'a dit**,
           en nommant les six gestes de l'écart. C'est exactement ce pour quoi
           il a été écrit : *une couverture déclarée qui ne suit pas la mesure
           est un mensonge qui dort.* Corrigé, campagne reprise à 1 361.

6. [~] Mettre à jour [CONFORMITE-FICHE-TECHNIQUE.md](CONFORMITE-FICHE-TECHNIQUE.md)
       module par module, et non d'un seul trait à la fin.

       **Premier passage le 6 octobre 2026**, pour le socle et DROITS. La ligne « Frontend »
       disait « **✗** — JavaScript sans cadre, 0 fichier `.ts` » cinq jours après la conversion
       du premier écran. Elle porte maintenant la mesure des deux côtés : **4 932 lignes** de
       TypeScript en 35 fichiers, **60 110** encore en JavaScript.

       **Et la commande de vérification de ce document était fausse.** Il porte, en fin de
       texte, les commandes qui permettent de le contredire — c'est sa meilleure propriété. Or
       celle du TypeScript cherchait dans `public/` :

       ```
       find public -name '*.ts' -o -name '*.tsx' | wc -l   # rendait 0
       ```

       Le TypeScript vit dans `frontend/` ; `public/` reçoit ce qu'esbuild en construit. La
       commande rendait donc **0 sur un dépôt qui porte 4 932 lignes de TypeScript**, et
       confirmait le « ✗ » de la ligne qu'elle était censée éprouver. Les deux fautes se
       tenaient l'une l'autre.

       La commande est corrigée, et une seconde a été ajoutée : le JavaScript qui reste. Une
       mesure qui ne dit que le numérateur ne mesure pas une conversion.

       Les cinq écrans restants mettront cette ligne à jour chacun à son tour. Le jalon reste
       ouvert jusqu'au dernier.

       5.f.45 [x] **PLAN — la saisie d'une activité, et deux instruments qui
           accusaient à tort** — fait le 1er novembre 2026.

           **Vingt-cinq contrôles sur PLAN ; 36 gestes sur 94.** Quatre
           contre-essais, tous mordants.

           Le formulaire d'activité est le cœur de la saisie : c'est là qu'un
           plan cesse d'être un intitulé pour devenir un programme. La ronde du
           pas précédent le contournait — elle semait son activité **par la
           route**, faute de pouvoir soumettre un plan vide. Celle-ci passe par
           le formulaire, et mène le plan jusqu'à sa fin : archivé, puis
           supprimé.

           ── La cascade a deux chemins, non un ──

           Le premier énoncé disait « une sous-activité cochée coche d'office
           ses thèmes ». Vrai en observation, faux en mécanisme : cocher la case
           fait `det.open = saBox.checked`, ce qui **déclenche** l'événement
           `toggle` du `<details>`, et c'est ce gestionnaire-là qui coche les
           thèmes. Deux chemins redondants, chacun suffisant.

           Le contre-essai l'a dit avant moi : désarmer le gestionnaire de la
           case n'a **rien** fait rougir. Le contrôle exerce désormais les deux
           sens — la case ouvre le volet, le chevron le referme et décoche tout,
           un second clic rétablit — et il vérifie le compteur `n/n` du volet.
           Chacun des deux chemins désarmé fait maintenant rougir.

           ── L'archivage ne retire pas des boutons : il retire la ligne ──

           Mon deuxième énoncé disait que l'archivage « retire la suppression ».
           Les boutons sont pourtant rendus **sans condition de statut** : s'ils
           disparaissent, c'est que `planRenderPlans` écarte les statuts
           `archive` et `remplace` (`pl-plans.js:16`). Le plan subsiste en base,
           mais cette page ne le montre plus, et aucun de ses gestes n'y est
           plus atteignable. D'où le plan frère que la ronde doit semer pour
           éprouver la suppression par l'écran — un archivé ne part que par la
           route.

           ── Le garde-fou des données accusait les contrôles ──

           Le harnais a crié que les données de travail avaient été modifiées
           par les contrôles, et conseillé une restauration. C'était faux : le
           serveur de développement avait démarré pendant la suite, et comme
           `.claude/launch.json` ne lui donne pas de répertoire de test, il sert
           le **vrai** `data/`. Les tailles le disaient — seul `audit.jsonl`
           avait grossi, de deux entrées d'horloge ; tous les autres fichiers
           gardaient leur taille au mtime près, la signature d'un démarrage. La
           chaîne SHA-256 était intacte, 1 677 entrées vérifiées, et le conseil
           de restaurer aurait réécrit un journal qu'il est interdit de toucher.

           Le dispositif savait déjà qui écrivait : **le verrou d'ADR-001 n° 2
           porte le numéro du processus qui tient le répertoire.** Le garde-fou
           le lit avant d'accuser, et distingue deux messages — « un autre
           processus sert le répertoire de travail », avec le `ps -p` qui le
           retrouve et le remède (un `OASIS_DATA_DIR` dans
           `.claude/launch.json`), ou l'ancien, quand personne ne le tient. Un
           verrou périmé n'accuse personne : le processus doit vivre.

           Éprouvé dans les deux sens : quatre cas pour la lecture du verrou
           (aucun verrou, verrou périmé, notre propre verrou, tiers vivant), et
           en situation, avec un fichier témoin posé pendant la suite puis
           retiré, qui a fait paraître le message juste.

           ── Un quatrième angle mort de l'extracteur, constaté et non levé ──

           Un attribut dont la valeur est une interpolation — ici le bouton
           d'enregistrement, qui appelle `planUpdateActivity` ou
           `planCreateActivity` selon un ternaire (`pl-crud.js:493`) — reçoit un
           nom illisible, et les vrais noms n'entrent pas au relevé. Ces deux
           fonctions sont donc **absentes** du relevé alors que la ronde les
           exerce, et douze occurrences fantômes de PLAN comptent comme « non
           exercées ».

           La couverture déclarée mesure donc juste ce que l'instrument voit, et
           **sous-estime** ce que la suite exerce. Le lever demande d'extraire
           tous les appels `nom(` d'une valeur interpolée, d'en rendre un geste
           par nom, et de marquer indécidable — non « non exercé » — une valeur
           dont aucun nom ne se tire. Cela déplacera les dénominateurs des sept
           écrans : c'est un pas à lui seul, et il est écrit dans
           `gestes-non-couverts.json`.

           ── Ce que la machine a coûté ──

           Trois exceptions de navigateur en chemin, à 108 Mo de mémoire libre
           et 1,22 Go de swap sur 2, chacune plus tôt que la précédente — dans
           des blocs inchangés et éprouvés, donc pas du fait du dépôt. Une
           attente conditionnelle de trois minutes, jusqu'à ce que la charge
           retombe sous 3,2, a suffi à les faire cesser. Aucun orphelin laissé :
           le garde-fou de 5.f.30 tient.

       5.f.46 [x] **Un attribut interpolé ne porte pas un nom, et ce que vaut
           chacune des quatre pièces** — fait le 1er novembre 2026.

           **Les sept écrans remesurés : 487/887 → 489/884.** Aucun nom perdu.

           `onclick="${actId ? \`planUpdateActivity(…)\` : \`planCreateActivity(…)\`}"`
           (`pl-crud.js:493`) recevait pour nom un fragment illisible, et les
           **deux vrais noms** n'entraient pas au relevé. Dix-huit attributs du
           dépôt sont dans ce cas, sur cinq écrans.

           La correction tient en une phrase : *un attribut dont la valeur est
           une interpolation ne porte pas **un** nom — le code choisit à
           l'exécution.* On pousse donc un geste par nom appelé : c'est
           l'attribut qui est unique, non le geste qu'il porte.

           ── Quatre pièces, et ce que chacune vaut ──

           Le premier contre-essai n'a **rien** fait rougir, et c'est lui qui a
           appris la leçon du pas : *une correction en plusieurs pièces demande
           un contre-essai par pièce, sinon on crédite la mauvaise.* J'avais
           visé l'équilibrage des accolades ; la pièce qui travaille est
           ailleurs.

           **1. Les appels d'une valeur interpolée donnent chacun leur geste.**
           +2 noms sur PLAN — `planCreateActivity` et `planUpdateActivity`,
           exercés par la ronde du pas précédent sans être crédités.
           Contre-essai : branche désarmée, les deux noms disparaissent et le
           garde rougit — « couverture déclarée 38, mesurée 36 ».

           **2. Une valeur dont aucun nom ne se tire sort « indécidable »**, et
           non « non exercée » : *une mesure ne conclut pas de ce qu'elle ne
           voit pas.* Dénominateurs : portail 77 → 76, ramp 211 → 210, mesures
           90 → 87. Le contre-essai n'a d'abord rien fait rougir — le portail
           portait **déjà** une dispense pour ce geste, écrite avant que
           l'angle mort soit nommé, et qui disait exactement la même chose :
           « le relevé des gestes ne peut pas le nommer là où il est posé ».
           Cette dispense ne protégeait plus rien. Le garde des dispenses
           périmées ne le voyait pas : il ne connaissait que deux péremptions,
           le geste exercé et le geste disparu. Il en connaît trois, et il a
           dénoncé la dispense de lui-même. Elle est partie, son contenu
           conservé en note — et le contre-essai mord : « portail : 1 geste non
           exercé sans motif ».

           **3. Un incrément est nommé par sa cible.**
           `PLAN_STATE.calendarYear--;planRenderPage()` était nommé par ses
           quarante-huit premiers caractères : les deux flèches d'année du
           calendrier comptaient pour **deux** gestes là où il n'y a qu'un
           réglage. 2 noms → 1. Effet mesuré, mais qu'aucun garde ne contraint :
           il porte sur le dénominateur, que rien ne déclare.

           **4. Les accolades d'une interpolation se comptent** au lieu de
           s'arrêter au premier `}` — `/\$\{[^}]*\}/` coupe au milieu dès qu'une
           interpolation en contient une autre. Correction juste, et **aucune
           mesure ne la crédite** : le seul cas imbriqué du dépôt est
           entièrement absorbé par la pièce 1, et les trois noms indécidables se
           distinguent déjà sans elle. Elle est gardée parce qu'elle est vraie,
           non parce qu'elle a servi.

           ── Une rectification ──

           La note du pas précédent parlait de « douze occurrences fantômes »
           sur PLAN. Mesure faite, PLAN porte **six** attributs interpolés, dont
           un seul imbriqué ; les autres occurrences que j'avais rangées là —
           `PLAN_STATE.calFilters.prestataire` et ses pareilles — sont de
           **vrais** gestes, correctement nommés, simplement non exercés. Le
           chiffre était faux dans le sens qui flatte la correction : il faisait
           paraître l'angle mort deux fois plus grand qu'il n'est.

       5.f.47 [x] **PLAN — le circuit de décision, et deux actes que l'écran
           n'offre à personne** — fait le 2 novembre 2026.

           **Trente-deux contrôles sur PLAN ; 43 gestes sur 91.** Quatre
           contre-essais, tous mordants.

           La ronde menait un plan jusqu'à la validation. Le circuit en offre
           quatre autres sorties, et chacune est un acte d'autorité : rejeter,
           rejeter définitivement, approuver au nom du directeur général,
           transmettre au prestataire. Et pour un plan déjà validé,
           l'**amendement** — qui en fait une copie en brouillon, l'original
           restant en vigueur.

           Deux mécanismes que le dépôt n'avait jamais exercés : `oasisSaisir`,
           l'invite textuelle du socle, et **deux invites enchaînées**.

           ── Deux actes écrits, et rendus nulle part ──

           `planApprouverDG` et `planTransmettre` (Chap. 4 §4.2.3.e-f) sont
           rendus par `_renderPlanDiffAccordion`, sous condition de statut
           `valide` ou `approuve_dg`. Or ce rendu n'est appelé qu'**une fois**
           dans tout le module, sur `pending = plans.filter(p => p.statut ===
           'soumis')`.

           **Les deux conditions s'excluent.** Un plan soumis n'est ni validé ni
           approuvé : les deux boutons ne peuvent jamais paraître. Mesuré — zéro
           occurrence dans le document, pour tout plan — et le manque est dans
           l'écran seul : les deux transitions du serveur répondent 200 et
           portent le plan à `approuve_dg` puis `transmis`.

           Où placer ces plans — une seconde liste sur la page du circuit, le
           détail du plan ? — est une décision de conception, et elle n'est pas
           mienne. Le contrôle constate le défaut au lieu de le contourner, et
           la question est portée au rapport.

           ── Une seconde définition du même mot, et la plus étroite gagnait ──

           En cherchant pourquoi le bouton manquait, un autre défaut est apparu,
           derrière le premier : `pl-validation.js` testait
           `user.role === 'Administrateur'`. Ce n'est pas un rôle du dispositif,
           qui n'en porte que cinq — SUPERADMIN, ADMIN, AAC, PRESTATAIRE,
           ADMIN_PRESTATAIRE : c'est une valeur **traduite**, que
           `src/modules/profil_risque/roles.js` calcule à partir des deux
           premières. La condition était donc fausse pour tout le monde.

           Le module portait déjà sa règle, dans `pl-shell.js` : `_isAdmin()`
           reconnaît SUPERADMIN, ADMIN, le libellé traduit et le privilège
           M2_Administrateur. Le circuit s'y tient désormais. *Deux définitions
           du même mot dans un même module finissent par diverger, et c'est la
           plus étroite qui gagne en silence.*

           Cette correction aurait pu rester non créditée — le premier défaut la
           masque, puisque l'écran n'appelle jamais le rendu avec un plan
           validé. Le contrôle appelle donc la **fonction de rendu** à la main :
           sur un plan validé elle porte le bouton d'approbation, sur un plan
           approuvé celui de transmission, et sur un plan soumis ni l'un ni
           l'autre. Le contre-essai qui remet l'ancienne comparaison rougit. *Un
           défaut qui en cache un autre n'exempte pas le second de preuve.*

           ── Ce que les contre-essais ont redressé ──

           Le premier jet du contre-essai groupé n'a donné que trois rouges sur
           quatre : le motif de l'amendement, vidé à l'envoi, ne faisait rien
           tomber. La mesure existait — `motifPorte` — et l'**assertion**
           manquait. C'est la même leçon qu'au pas précédent, prise par l'autre
           bout : *mesurer n'est pas vérifier.* Le motif est désormais asserté,
           avec la version de la copie, que le serveur numérote à la suite du
           parent ; le contre-essai mord.

           Trois autres faits, chacun tenu : l'amendement **ne se répète pas**
           (un plan n'a qu'un enfant à la fois, et le serveur refuse le second
           par 409) ; l'annulation rend le parent amendable et ne laisse pas la
           copie ; le rejet passe par une fenêtre qui **récapitule** le
           commentaire du valideur, averti quand il manque — averti, non
           empêché.

           ── Et une règle que j'avais écrite, puis oubliée ──

           La phase du directeur mesurait une page vide : les deux plans soumis
           avaient été rejetés par les phases précédentes. *Une ronde qui suit
           une autre commence par relever ce qu'elle hérite* — elle sème
           désormais son propre témoin soumis.

       5.f.48 [x] **PLAN — treize facettes, et l'ordre dans lequel on les
           interroge** — fait le 2 novembre 2026.

           **Trente-sept contrôles sur PLAN ; 60 gestes sur 91.** Quatre
           contre-essais.

           Treize facettes, et aucune n'était exercée. Deux barres distinctes,
           qui ne partagent ni leur état ni leur code : `_renderFilterBar`, que
           cinq pages se donnent avec des options différentes, écrit dans
           `PLAN_STATE.filters` ; le calendrier a la sienne, dans
           `PLAN_STATE.calFilters` ; et « Mes activités » une troisième, dans
           `PLAN_MA_FILTRES`, hors de l'état partagé.

           ── L'ordre d'interrogation décide de ce qu'on mesure ──

           La leçon de 5.f.37 disait qu'une facette éprouvée avec une valeur
           qu'elle n'offre pas ne filtre rien. Celle-ci en est le revers :
           **une facette dépendante, interrogée après celle qui la restreint,
           n'a plus rien à offrir.** Réglés après le domaine, le thème et le
           prestataire ne proposaient que leur option « tous » ; la facette des
           prestataires du calendrier était dans le même cas. Trois noms
           restaient non exercés faute d'avoir été pris dans le bon ordre. Les
           dépendantes passent désormais en premier.

           ── La cascade ne se mesure pas sur du vide ──

           Mon premier jet réglait le domaine d'emblée et vérifiait que le
           secteur était vide. Il l'était **déjà** : le contrôle passait sur
           rien, et le contre-essai qui retirait l'effacement ne faisait rien
           tomber. C'est la faute de 5.f.40, reprise à l'identique. La ronde pose
           maintenant un secteur et une sous-activité, et c'est leur
           **disparition** qu'elle mesure.

           Même correction pour la réinitialisation : j'avais écrit qu'elle
           « vide les six facettes sans toucher à l'année ». Elle remplace
           l'objet entier, l'année comprise — l'énoncé était faux, et il passait
           parce que l'année était vide. La ronde la pose d'abord, et compte ce
           qui était garni avant d'affirmer que tout a été rendu.

           ── Une frappe simulée ne traverse pas le différé du socle ──

           `_pesSearchInput` délègue à `oasisSaisieDifferee` : 300 ms après la
           dernière frappe, le rappel **relit le champ par son identifiant**. Or
           chaque réglage de facette redessine le volet, donc recrée ce champ :
           une valeur posée à la main sur l'élément d'avant n'était jamais lue.
           La recherche est désormais **frappée pour de vrai**, par `page.type`
           hors du relevé, et le contrôle vérifie les deux côtés — l'état porte
           le mot, et le champ reconstruit le porte aussi.

           ── Les filtres sont un état global, et le contre-essai l'a dit ──

           Le contre-essai qui retirait l'effacement du secteur n'a pas fait
           tomber deux contrôles, mais **onze** : un seul filtre laissé actif, et
           neuf rondes d'autres familles ne voyaient plus leurs plans dans des
           listes restreintes. C'est la preuve la plus nette qu'on pouvait
           obtenir de ce que *les filtres de PLAN traversent toutes les rondes*.

           Cette ronde laissait elle-même les deux facettes de « Mes activités »
           réglées. Elle est la dernière, et rien ne tombait — mais *ce qui est
           vrai pour les autres l'est pour elle* : elle rend l'état de départ, et
           le contrôle le vérifie.

       5.f.49 [x] **PLAN — les profils de risque, et un enregistrement qui n'a
           pas de route** — fait le 2 novembre 2026.

           **Quarante et un contrôles sur PLAN ; 65 gestes sur 91.**

           La page « Profils de risques » montre ce que le module **Profils de
           Risque** produit : PLAN le lit pour en tirer la fréquence de
           surveillance de chaque organisme. Elle porte une fenêtre « Ajouter un
           profil », avec deux cascades, et un bouton d'enregistrement qui envoie
           un **POST** là où le serveur n'offre qu'un GET.

           ── Un troisième geste sans contrepartie serveur ──

           `planSaveRiskProfile` poste vers `/risk-profiles`, et cette route est
           **en lecture seule** — délibérément : les profils appartiennent au
           module qui les produit, non à celui qui les consomme. Mesuré au
           serveur plutôt qu'au comptage : 200 en lecture, **404 en écriture**.
           *Un comptage inchangé a bien des causes ; un code de réponse n'en a
           qu'une.* Le refus est déclaré, avec le nom du contrôle qui l'exige.

           Avec les deux actes du circuit (n° 5.f.47), cela fait **trois** gestes
           d'écran que le serveur ne sert pas. Les trois sont écrits, visibles,
           et sans effet. Qu'il faille retirer le geste ou ajouter la route est
           une décision de conception ; elle n'est pas mienne, et elle est portée
           au rapport.

           ── Deux règles prises pour des défauts ──

           La liste des organismes n'offrait qu'une option, et j'ai d'abord cru
           à une liste vide. `candidates = allPrest.filter(p =>
           !evaluatedIds.has(p.id))` : la fenêtre n'offre que les organismes
           **non encore évalués** — on n'ajoute pas deux profils au même. Dans le
           jeu d'essai, tous le sont. C'est le premier fait du contrôle ; la
           cascade est ensuite rendue atteignable en vidant **en mémoire** la
           liste des évalués, et la ronde la rend aussitôt.

           Le cycle de surveillance refusait ma date. `oasisDatesValider` prend
           les deux champs de la ligne, et je posais un début **après** la fin en
           place : ce n'était pas un défaut, c'était la règle. Elle est devenue
           un fait — une date postérieure est refusée, rien ne part en base ; une
           date antérieure passe, et la fin reste celle qu'elle était.

           ── Deux écouteurs sur le même événement, dont un seul savait ──

           Croyant que PLAN ne relevait que la console, j'ai ajouté un
           `page.on('response')` avec les refus déclarés. Il en existait déjà un,
           quelques lignes plus bas, qui signalait tout 4xx sans rien savoir des
           déclarations : le refus était dispensé par l'un et dénoncé par
           l'autre. Un seul écouteur subsiste, instruit — et son message dit
           désormais la **méthode**, car un chemin seul ne dit pas quelle
           déclaration aurait dû couvrir le refus.

           Trois contre-essais sur quatre ont mordu d'emblée. Le quatrième visait
           un contrôle qui **constate une absence** : viser une autre route ne
           reproduit rien. C'est ce qui a conduit à mesurer le code de réponse —
           un constat d'absence ne se tient que si l'on interroge ce qui est
           absent.

       5.f.50 [x] **PLAN — la coquille, et quatre gestes qu'aucun écran
           n'offre** — fait le 2 novembre 2026.

           **Quarante-six contrôles sur PLAN ; 71 gestes sur 91.**

           Les gestes de la coquille étaient les derniers de PLAN à n'avoir
           jamais été exercés : les deux replis de la barre, le panneau de
           notifications, le thème, la langue. Quatre contrôles sur cinq sont
           passés du premier coup — y compris la **langue**, le geste le plus
           intrusif de l'écran, que la ronde rend aussitôt : un contrôle qui la
           laisserait changée ferait lire à tous les suivants des libellés d'une
           autre langue.

           Chaque bascule est prise **dans les deux sens**, et le panneau de
           notifications de trois façons : par sa cloche, par un clic ailleurs
           — l'écouteur posé sur le document, que rien n'avait exercé — et par
           sa cloche de nouveau.

           ── Le quatrième geste qu'aucun écran n'offre ──

           Le cinquième contrôle cherchait des sous-onglets, et n'en a trouvé
           sur aucune page. `planRenderApp` sait en rendre une barre — `if
           (config?.subs?.length)` — et **aucune** des six entrées de `PLAN_NAV`
           ne déclare de `subs`. Le contrôle constate donc l'inverse de ce qu'il
           cherchait, sur les six pages montées.

           PLAN compte ainsi quatre gestes inatteignables, tous mesurés :
           `planLogout`, parce que le socle **remplace** `.btn-logout` par
           « Retour au portail » — *son bouton n'est pas un geste, c'est une
           ancre* — ; `PLAN_STATE.currentSub`, faute de configuration ; et
           `planApprouverDG` avec `planTransmettre`, dont les conditions
           s'excluent (n° 5.f.47). Les quatre sont écrits dans
           `gestes-non-couverts.json`, avec leur raison.

           Un cinquième nom, `geste`, n'est pas un geste du tout : c'est un
           artefact du relevé. L'attribut porte le **résultat** d'une fonction du
           gabarit — `onclick="${geste(a)}"` —, et aucun extracteur statique ne
           peut nommer ce qu'une fonction va produire. L'angle mort de 5.f.46
           avait un fond que l'on ne pouvait pas atteindre ; celui-ci en est le
           dernier pouce.

       5.f.51 [x] **PLAN — les derniers gestes, et deux contrôles qui se
           croyaient vrais** — fait le 2 novembre 2026.

           **Cinquante et un contrôles sur PLAN ; 77 gestes sur 91 — 77 sur les
           85 qui sont atteignables.**

           Ce qui restait n'avait pas de famille : un champ qui calcule une
           date, un en-tête qui trie, deux dépliants qui ne passent par aucune
           fonction nommée, le fond d'un volet qui le referme, et la
           synchronisation des risques d'un plan. Des gestes que personne ne
           remarque, et dont aucun n'était exercé.

           La durée d'une activité reconstitue sa date de fin : cinq jours
           depuis le 6 juin donnent le 10. La synchronisation interroge le
           serveur avant d'ouvrir quoi que ce soit — s'il n'y a rien à reporter,
           elle le dit et n'ouvre pas de fenêtre ; le contrôle mesure le cas
           rencontré au lieu d'en supposer un.

           ── Deux contrôles qui se croyaient vrais ──

           Le premier relevait l'ordre de tri sur « la première ligne », et
           prenait la première **sous-activité** — qui ne bouge jamais. Il
           comparait trois fois la même chaîne et concluait. Le tri se mesure
           désormais sur les lignes de **la table dont l'en-tête cliqué fait
           partie**, et l'ordre doit changer puis s'inverser.

           Le second cherchait son dépliant sur la liste des plans ; il vit dans
           `_renderActivitiesTable`, c'est-à-dire sur la **page de détail** d'un
           plan — et un plan sans activité n'en a pas. La ronde sème donc une
           activité avant de chercher.

           ── Ce qui reste, et pourquoi ──

           Quatorze noms ne sont pas exercés, et six ne peuvent pas l'être :
           `planLogout` (le socle remplace son bouton), `PLAN_STATE.currentSub`
           (aucune page ne déclare de sous-onglets), `planApprouverDG` et
           `planTransmettre` (conditions qui s'excluent), `planAppliquerInstance`
           (Docker à l'arrêt, et les instances avec lui), et `geste` — un
           artefact du relevé. Les six sont écrits avec leur raison.

           Les huit autres sont des écouteurs et des expressions de bord :
           `window:resize`, `_escAttr` et `planCalDefiler` du calendrier du
           tableau de bord — dont le nom relevé ne coïncide pas avec ce que le
           mouchard voit —, `this.classList.toggle` d'une ligne de différence du
           circuit, et quatre gardes (`event.stopPropagation`,
           `event.preventDefault`, `document.getElementById`,
           `document.querySelectorAll`) que leurs gestes portants exercent déjà
           sous un autre nom.

       5.f.52 [x] **PR — l'aperçu des profils, et une règle tenue deux fois** —
           fait le 2 novembre 2026.

           **Dix-huit contrôles sur PR ; 9 → 28 gestes sur 92.** Dix-neuf noms
           gagnés, aucun perdu.

           PR était l'écran le plus pauvre du dépôt, à 10 %. Sa page « Profils »
           porte tout ce que le module donne à voir d'un coup d'œil : trois vues
           emboîtées — par domaine, par secteur, par prestataire —, une barre de
           filtres, un diagramme en barres, une courbe de tendance avec ses deux
           bornes de date, et des cartes d'indicateur qui ouvrent un volet.

           ── Trois fois la même méthode, trois fois le même profit ──

           Les gestes n'étaient pas là où je les cherchais, et trois corrections
           successives l'ont établi : la page a **trois sous-vues**, et chaque
           geste n'existe que dans l'une ; les deux graphiques vivent sur le
           **tableau de bord**, leur nom le disait (`_dashBarChart`,
           `_dashTrend`) ; et le profil individuel exige un **prestataire
           retenu** — « Required selection: prestataire », dit la source.

           La ronde cherche désormais chaque geste au lieu de supposer où il
           est : elle parcourt les sous-vues de la page courante, puis les pages
           de la barre et leurs sous-vues. Ce qui aurait pris trois lectures de
           source se fait en un essai.

           ── Un élément SVG ne se clique pas comme un bouton ──

           `SVGElement` n'hérite pas de `HTMLElement.click()` : l'appel lève
           « click is not a function ». Les barres d'un graphique sont des
           `<rect>` et des `<text>` — elles reçoivent un vrai `MouseEvent`, ce
           qui est d'ailleurs plus près du geste.

           Et le second graphique n'existe qu'avec une barre du premier :
           `if (window._dashBarChart && window._dashBarChart.selected)`. Ma
           phase précédente l'avait effacée en réinitialisant le diagramme, puis
           cherchait un graphique qu'elle venait de faire disparaître.
           Sélectionner un secteur fait paraître ses sous-activités : une
           **chaîne** de deux gestes, mesurée comme telle.

           ── Une règle tenue deux fois ne se contre-essaie pas une fois ──

           La règle de la page — *un filtre que la vue courante désactive est
           vidé* — est appliquée par **deux chemins redondants** : `setVueApercu`
           vide au changement de vue, et la barre de filtres vide à chaque rendu
           selon la vue courante. Chacun suffit.

           J'ai désarmé le premier : rien n'est tombé. J'ai désarmé le second :
           rien n'est tombé non plus. J'ai conclu deux fois à un contrôle inerte,
           et corrigé son énoncé deux fois — avant de forcer l'affichage des
           valeurs mesurées et de constater qu'elles étaient **exactement**
           celles attendues. C'est la leçon de 5.f.47, reprise à l'identique et
           mise plus longtemps à être revue : *une règle tenue deux fois ne se
           contre-essaie pas une fois.* Les deux chemins désarmés ensemble, le
           contrôle rougit — et lui seul.

       5.f.53 [x] **CARE — la coquille, et un champ sans identifiant** — fait le
           2 novembre 2026.

           **Quinze contrôles sur CARE ; 11 → 16 gestes sur 87.**

           CARE était l'écran le plus pauvre après PR. Sa coquille n'avait jamais
           été touchée : le repli de la barre, les pastilles de thème, les
           boutons de langue, les facettes du tableau de bord et la recherche.

           Quatre contrôles sur cinq sont passés du premier coup, parce que les
           trois leçons des pas précédents y étaient déjà appliquées : *chercher
           le geste là où il est* — la ronde parcourt les pages et leurs
           sous-vues plutôt que de supposer (n° 5.f.52) ; *rendre ce qu'on a
           changé* — thème, langue et facettes reviennent à leur valeur de
           départ, les filtres de CARE étant globaux comme ceux de PLAN
           (n° 5.f.48) ; et *frapper pour de vrai* une recherche différée.

           ── Un champ sans identifiant ──

           Le cinquième contrôle a buté sur un détail que la source dit, et que
           je n'avais pas lu : `mesRechercher` passe au socle une **clé**, non
           l'élément — `oasisSaisieDifferee('mes_xxx', …)`. Le champ n'a donc
           besoin d'aucun identifiant, et il n'en a pas. `page.type('#...')`
           n'avait rien à viser.

           Il se vise désormais par son attribut,
           `input[oninput*="mesRechercher('…'"]`. *Un champ sans identifiant
           n'est pas un champ introuvable : c'est un champ qu'on vise
           autrement.*

       5.f.54 [x] **PR — la fiche d'évaluation : les onglets, les notes,
           l'enregistrement** — fait le 2 novembre 2026.

           **Vingt-deux contrôles sur PR ; 28 → 31 gestes sur 95.**

           `pr-evaluation-fiche.js` est le plus gros fichier du module — **1 825
           lignes, 24 gestes nommés** — et **quatre** seulement étaient exercés,
           tous par la simple ouverture du volet. C'est le cœur du dispositif :
           la notation d'un prestataire, dont sort son profil de risque.

           ── Chercher la pièce que le jeu de référence offre ──

           Cinq évaluations dans les fixtures : trois **validées**, une
           **rejetée**, une **brouillon** sans aucune note. Les quatre premières
           sont en lecture seule (`isReadonly` sur `valide`, `cloturee`,
           `rejetee`) : aucune saisie ne s'y éprouve. La ronde cherche donc la
           fiche **par son statut**, et non par son rang dans la liste — un
           contrôle qui prend la première ligne venue ne mesure que le hasard de
           l'ordre.

           ── Les trois règles éprouvées ──

           **Changer d'onglet ne perd pas une saisie non enregistrée.**
           `switchEvalTab` relit les sept champs libres, les cases d'évaluateur
           désigné et le nombre minimal **avant** de rendre à nouveau la fiche ;
           sans cela le rendu les écraserait par ce que porte le magasin. Le
           contrôle pose un témoin dans le champ, part sur « Conformité »,
           **vérifie qu'il en est bien parti**, revient, et relit le témoin — à
           l'écran et dans l'état du module.

           **Une note recliquée s'efface.** `setScore` compare la valeur posée à
           celle demandée : égales, il **retire la clé** — il ne la met pas à
           zéro. Somme, compte et taux suivent dans les deux sens.

           **Le bouton de soumission ne s'arme qu'au rendu suivant.** `setScore`
           n'appelle que `refreshEvalTotals`, qui met à jour les bandeaux ; le
           pied n'est reconstruit que par `openEvalDetail`. Noter les trois
           familles ne suffit donc pas à voir le bouton actif : il faut un
           changement d'onglet. Le contrôle **relève les deux états** plutôt que
           d'en supposer un — c'est un fait du dispositif, non un défaut, et le
           dire des deux côtés est ce qui empêchera un jour de le « corriger »
           par mégarde.

           ── Ce que l'enregistrement rend ──

           `saveEvalScores` recharge tout depuis le serveur et rouvre la fiche.
           Lire l'état du module **après** le geste, c'est donc lire ce que le
           serveur a gardé, et non ce que la page croyait tenir : les notes des
           trois familles, les champs libres, le nombre minimal, et les
           **résultats calculés** — indice de conformité, cycle de surveillance
           CSRBO, une entrée par sous-activité.

           ── Cinq contre-essais, cinq fois rouge ──

           Chacun des quatre contrôles a été éprouvé en réintroduisant le défaut
           qu'il garde : la relecture des champs retirée de `switchEvalTab` ; la
           bascule de `setScore` remplacée par une affectation ; `canValidate`
           armé d'emblée ; `generalites` retiré du corps du PUT ; et l'onglet
           demandé ignoré. Les quatre contrôles sont passés **du premier coup**,
           et les cinq contre-essais mordent — dont deux en cascade, ce que le
           relevé dit plutôt que de le taire.

       5.f.55 [x] **CARE — la fiche de qualification, et une règle tenue deux
           fois (à nouveau)** — fait le 2 novembre 2026.

           **Dix-neuf contrôles sur CARE ; 16 → 24 gestes sur 90.**

           `mes-qualification.js` — **993 lignes, 26 gestes nommés, aucun
           exercé.** C'est l'étape où l'instance décisionnelle siège sur une
           carence : elle lit l'investigation, consigne ses réunions, dit si
           l'infraction est constituée, et arrête le cas échéant les mesures
           d'application.

           ── Pourquoi aucun geste n'était atteignable ──

           L'étape n'existe que sur une carence **parvenue au rang
           « qualification »** du fil d'avancement : `mesVoirEtape` refuse tout
           rang supérieur à celui atteint, et `mesQualModifiable` ferme la saisie
           dès que l'étape est franchie. Or le jeu de référence n'a **aucune
           constatation** — les collections de CARE partent vides, et les
           carences des autres modules arrivent par le bus de services, qui n'en
           sert aucune ici.

           La ronde construit donc son dossier : cinq appels d'API — ceux-là même
           que `mesures.smoke.js` éprouve un à un — ouvrent la carence,
           l'instruisent, décident d'investiguer, consignent l'investigation et
           la soumettent. **Ce n'est pas contourner l'écran : c'est lui donner la
           pièce qu'il attend.** Tout ce qui suit passe par les gestes de
           l'écran, à commencer par le bouton de la ligne.

           ── Les trois règles éprouvées ──

           **Deux volets, et non trois.** « Recours » ne s'offre qu'avec une
           mesure contestée : un onglet vide inviterait à un travail qui n'existe
           pas.

           **Les trois cases disent une même décision par ses trois faces.**
           Cocher « constituée » décoche « non constituée » et « renvoi », et
           chacune commande ce que la fiche montre — le motif de renvoi paraît et
           s'en va, les trois champs de qualification s'ouvrent, la section des
           mesures cesse de dire qu'elle n'a pas d'objet.

           **Un ajout relève avant de redessiner.** `mesQualModifier` passe par
           `mesMajQualification` : ajouter une réunion ne perd pas le membre
           qu'on venait de saisir, et le passage au volet des mesures ne perd ni
           le comité, ni la nature, ni le résultat de la séance.

           ── Une règle tenue deux fois, et un contre-essai qui n'a rien fait
              tomber ──

           Mon quatrième contre-essai retirait la relève de la saisie de
           `mesEnregistrerQualification` : **les dix-neuf contrôles sont restés
           verts.** `mesQualVoirVolet` l'avait déjà relevée au retour du volet
           précédent — le second chemin suffisait. C'est la leçon de PR
           (n° 5.f.52) une troisième fois : *une règle tenue deux fois ne se
           contre-essaie pas une fois.*

           Le contrôle pose désormais un témoin dans « Circonstances »
           **après** le dernier changement de volet : seule la relève de
           l'enregistrement peut le porter au serveur. Le contre-essai mord.

           ── Et une assertion qui visait une fonction inatteignable ──

           Mon premier jet appelait `mesEtapeCourante()` pour relever l'étape
           regardée. Elle n'est **pas exportée** — la liste de
           `Object.assign(window, …)` de mes-traitement.js le dit —, et l'appel
           rendait une chaîne vide que le contrôle prenait pour un état. C'est
           `mesQualModifiable()`, elle exportée, qui atteste que l'étape courante
           est bien la qualification : elle est fausse dès que le rang atteint
           diffère. *Un contrôle qui relève le défaut de son propre garde-fou ne
           relève rien.*

       5.f.56 [x] **CARE — les mesures arrêtées, et une seconde règle tenue
           deux fois** — fait le 2 novembre 2026.

           **Vingt-trois contrôles sur CARE ; 24 → 34 gestes sur 90.**

           Le second volet de l'étape, celui où la sanction se rédige. Il
           prolonge la ronde précédente : l'infraction y est constituée et
           enregistrée, ce qui est la condition pour que la section s'ouvre —
           sans infraction, elle dit qu'elle n'a pas d'objet, et c'est ce que le
           contrôle de 5.f.55 a éprouvé.

           ── Les quatre règles éprouvées ──

           **Le suivi est attendu par défaut.** `mesQualAjouterMesure` pose
           `suivi_requis: true` : c'est en le **décochant** que l'instance
           déclare qu'une mesure n'appelle pas de suivi de mise en œuvre, non en
           omettant de le cocher. La portée, elle, part indéterminée — rien n'est
           supposé de la sanction.

           **Les trois portées s'excluent**, et « limitée dans le temps » seule
           ouvre la durée et le terme ; décocher celle qui l'était laisse la
           portée indéterminée.

           **Durée et terme se déduisent l'un de l'autre**, la date de sanction
           servant d'ancre : trente jours depuis le 1er octobre donnent le 31,
           trois mois donnent le 1er janvier **sans déborder sur le mois
           suivant**, et le terme posé à la main rend la durée dans l'unité
           retenue — deux mois, ou soixante et un jours. Un terme antérieur à la
           sanction laisse la durée vide et **marque les deux champs** : une
           sanction ne se lève pas avant d'être prononcée, et c'est la règle
           commune du socle (`oasisDatesValider`) qui le dit.

           **La case « suivi requis » commande le bouton « Clôturer ».** Une
           seule mesure qui demande le suivi, et le dossier doit passer par
           l'étape de suivi : la clôture directe reste éteinte. C'est l'effet
           visible de la bascule, et c'est par lui qu'on la mesure — non par
           l'état seul, qu'un bouton mal câblé démentirait sans rien dire.

           ── Une seconde règle tenue deux fois, et ce que l'état seul prouve ──

           Mon contre-essai sur `mesQualCategorieMesure` — retirer la remise à
           vide du type — n'a **rien** fait tomber : le `<select>` du type est
           reconstruit avec les types de la nouvelle catégorie, l'ancienne valeur
           n'y figure pas, et il retombe **seul** sur l'option vide. Les deux
           jeux de types étant disjoints, le document ne peut pas distinguer les
           deux chemins.

           C'est dans **l'état** que la seconde se lit : la relève a recueilli
           l'ancien type avant le redessin, et seule la remise à vide l'en ôte.
           Le contrôle lit donc les deux — le champ du document *et*
           `MES_STATE.traitement.qualification.mesures[0].type_mesure` —, et le
           contre-essai mord. *Quand un document ne peut pas distinguer deux
           chemins, c'est l'état qui le fait.*

           ── Ce qui s'ajoute se retire ──

           Le membre et la réunion de la ronde précédente partent par leur propre
           geste, au volet où ils vivent — leurs boutons de retrait n'existent
           pas au volet des mesures, et le contrôle y revient plutôt que de les
           chercher là où ils ne sont pas.

           Six contre-essais, six fois rouge, après l'amendement des deux
           assertions que les deux premiers ont prises en défaut.

       5.f.57 [x] **PR — le circuit d'une évaluation, et « Accepter » qui ne
           demande rien** — fait le 2 novembre 2026.

           **Vingt-sept contrôles sur PR ; 31 → 36 gestes sur 95.**

           Six statuts, cinq transitions, et chacune gardée — ou non — par une
           invite du socle. Rien ne l'exerçait : `soumettreDirecteur`,
           `decisionDirecteur` et `reevaluerEval` n'étaient atteints par aucun
           contrôle de navigateur, et le pied de la fiche change entièrement d'un
           statut à l'autre.

           Le chemin parcouru, d'un bout à l'autre :

               brouillon → soumis_directeur → renvoyée → soumis_directeur
                         → acceptée → clôturée → validée → réévaluée

           Le renvoi est pris **en premier**, et pour une raison : c'est la seule
           transition qui recule, et celle dont le motif est obligatoire. Une
           fois l'évaluation validée, plus rien ne se rejoue.

           ── Les trois règles éprouvées ──

           **Un renvoi dont la saisie du motif est annulée ne part pas.** Le
           contrôle éprouve d'abord ce refus — on confirme, puis on annule
           l'invite, et le statut ne bouge pas —, puis la même décision avec son
           motif. Le motif est requis : le bouton de l'invite reste éteint tant
           que le champ est vide, et le contrôle relève les deux états.

           **Le commentaire par indicateur n'est saisissable qu'au statut
           « soumis au directeur ».** Avant, aucun bouton `_inlineCommentReveal`
           n'existe — vingt indicateurs, zéro bouton ; après l'acceptation, le
           commentaire se lit sans se modifier. Et `_persistPendingComments` le
           porte au serveur **avec la décision**, non par un enregistrement
           séparé : le contrôle le retrouve après le renvoi.

           **L'onglet « Réunion prestataire » naît de l'acceptation**, et c'est
           lui — non le pied de la fiche — qui porte le bouton de clôture. Le
           compte-rendu s'enregistre au serveur, relu par sa propre route.

           ── Deux faits mesurés plutôt que supposés ──

           **« Accepter » ne demande rien.** Mon premier jet attendait une
           confirmation, comme pour le renvoi et le rejet : il n'en vient aucune.
           `decisionDirecteur` ne confirme que `rejeter`, `renvoyer` et
           `cloturer`, et ne demande de commentaire pour toute décision **sauf**
           `accepter`. L'acceptation part donc d'un seul clic, sans rien à
           relire. Le contrôle le relève — *une invite qu'on attend et qui ne
           vient pas est une mesure, pas une panne* — et la question est posée à
           la maîtrise d'ouvrage : c'est une décision d'autorité, et elle est la
           seule que rien ne retient.

           **Une évaluation validée quitte la sous-vue des évaluations en
           cours.** La liste par défaut ne porte que ce qui reste à décider :
           validée, l'évaluation passe dans « Évaluations validées ». Mon premier
           jet la cherchait là où elle venait de n'être plus, et rendait « pied
           vide » sur un écran qui marche. La ronde parcourt désormais les pages
           et leurs sous-vues jusqu'à retrouver sa fiche — la leçon de 5.f.52,
           une quatrième fois.

           ── Ce que la réévaluation fait, et ne fait pas ──

           Elle ouvre un cycle 2 au circuit vierge, reprend les notes du cycle
           précédent, et **laisse le parent validé** : il demeure le profil de
           risque en vigueur tant que le nouveau n'est pas validé. Le parent
           porte `reevalue_le` et `enfant_id` ; l'enfant porte `parent_id`.

           Cinq contre-essais, cinq fois rouge : le commentaire rendu
           saisissable à tout statut ; la garde du motif vide retirée ; l'onglet
           de la réunion offert dès la soumission ; les recommandations retirées
           du corps enregistré ; et le nouveau cycle héritant du circuit de son
           parent (celui-là côté serveur, dans `routes-workflow.js`).

       5.f.58 [x] **CARE — le circuit du traitement, et trois contrôles tombés par ricochet** — fait le 3 novembre 2026.

           `mes-traitement.js` — **836 lignes, 18 gestes nommés, aucun exercé** :
           la plus grosse poche restante de l'écran. Le fil d'avancement d'une
           carence, de la suite à donner à l'investigation soumise. **Six
           contrôles** de plus, 23 → **29**, et dix-sept noms de plus pour
           CARE : 34 → **51 sur 90**.

           ── Pourquoi aucun geste n'était atteignable ──

           Même raison qu'à la qualification (5.f.56), prise à l'envers : là où
           la qualification demandait un dossier **déjà parvenu** à son rang, le
           traitement demande une carence **neuve**, dont rien n'est décidé. La
           ronde en ouvre une par l'API — un seul appel — puis n'y revient plus :
           tout ce qui suit passe par les gestes de l'écran.

           ── Les cinq règles éprouvées ──

           Une étape non atteinte ne s'ouvre pas : trois chevrons `disabled`, et
           `mesVoirEtape('qualification')` appelé directement laisse l'étape
           regardée vide. Un passage d'étape **se veut** : la fenêtre de
           confirmation nomme l'étape quittée et celle atteinte, n'arme son
           bouton qu'une fois l'aveu coché (`mesConfirmationCocher`), l'éteint à
           nouveau s'il se retire, ne se referme pas sur un clic en son sein, et
           ses **deux** refus — le bouton « Annuler » et le fond — ne décident
           rien. Ce qui est saisi part avec la décision, qui pousse le fil d'un
           cran et laisse l'étape quittée sur son seul verdict : plus de suites
           offertes, plus de motif à saisir, un badge. Le titre d'un bloc
           d'investigation suit son type **sans redessiner le volet**. Et une
           investigation soumise se fige : pied disparu, ajouts disparus, champs
           fermés, badge paru, fil à la qualification.

           ── Prouver un non-redessin ──

           `mesInvMajTitre` écrit dans le titre du bloc et s'arrête là, pour ne
           pas interrompre la saisie du bloc voisin. Mais la saisie survivrait
           **aussi** à un redessin, puisque tout redessin relève d'abord
           (`mesMajInvestigation`) : la mesurer ne distingue pas les deux
           chemins. Le contrôle pose donc sur le nœud voisin un témoin qui n'est
           pas dans le patron du bloc — un `dataset` écrit sur le nœud vivant.
           Un redessin reconstruit le balisage et le perd ; l'écriture du seul
           titre le laisse. *Quand ni le document ni l'état ne distinguent deux
           chemins, c'est l'identité du nœud qui le fait.*

           ── Les pièces jointes, par le vrai sélecteur ──

           Le bouton « Ajouter une pièce » ne fait qu'un geste : il clique
           l'`input type="file"` caché derrière lui. Un `uploadFile` posé
           directement sur cet `input` sauterait ce geste. La ronde passe donc
           par `waitForFileChooser` : le bouton est cliqué, le navigateur ouvre
           son sélecteur, et la ronde y dépose le fichier. C'est le chemin de
           l'agent, entier — et il a rendu une règle que personne n'avait
           nommée : **le module n'accepte que huit extensions** (`EXTENSIONS`,
           `routes-mesures.js`), et un `.txt` est refusé par un 400. Mesuré au
           premier passage, le témoin porte désormais une extension admise.

           ── Dix contre-essais, dix fois rouge, et une attribution fausse ──

           Le garde de rang de `mesVoirEtape` ; `mesConfirmationCocher` rendue
           inoffensive ; `event.stopPropagation` retiré ; la confirmation
           sautée dans `mesPrendreDecision` ; `mesInvMajTitre` remplacée par un
           redessin ; la relève retirée de `mesInvAjouterEnqueteur` ; le pied
           laissé sur une investigation soumise ; la pièce non reportée dans
           l'état ; le motif non envoyé avec la décision.

           **Un défaut peut en faire tomber trois, et l'attribution est alors
           fausse.** Posé en même temps que deux autres, le retrait de
           `event.stopPropagation` a fait tomber trois contrôles : le clic sur
           l'aveu remonte au fond, qui annule — et tout ce qui suivait s'est
           effondré avec. J'ai d'abord compté le motif non envoyé parmi les
           défauts prouvés ; il ne l'était pas. Repris seul, il fait tomber un
           contrôle et un seul, sur la seule assertion qui le vise. *Un
           contre-essai groupé prouve qu'un garde existe ; seul un contre-essai
           isolé dit lequel.*

       5.f.59 [x] **PR — les réunions d'évaluateurs, un document vide de sa substance, et trois gestes que rien n'ouvre** — fait le 3 novembre 2026.

           L'onglet « Réunion évaluateurs » de `pr-evaluation-fiche.js` : la
           consolidation du chapitre 4 §4.2.2.e. **Six contrôles** de plus,
           27 → **33**, et PR passe de 36 à **40 sur 95** — le fichier de la
           fiche, de 12 à 16 sur 24.

           ── Le dossier, et d'où il vient ──

           Le circuit (5.f.57) laisse deux pièces exactement complémentaires :
           une évaluation **validée**, verrouillée, porteuse du compte-rendu de
           réunion prestataire que la ronde y a enregistré ; et le **cycle 2**
           que la réévaluation a ouvert, un brouillon, donc modifiable. La
           consolidation se mène sur le second, et c'est le premier qui dit ce
           qu'un dossier clos n'offre plus.

           ── Les quatre règles éprouvées ──

           Un tour de consolidation **prend l'empreinte des trois familles de
           notes** et les rouvre à la modification quel que soit le statut ; ce
           qui change depuis l'empreinte se lit ligne par ligne, ancienne note
           contre nouvelle, marqué « en cours ». **Clore le tour reverrouille
           les notes** : `isReadonly` porte `(_consolLocked && !_consolActive)`,
           de sorte qu'un brouillon cesse d'être modifiable une fois le
           compte-rendu enregistré — il faut ouvrir un nouveau tour. Rien dans
           l'écran ne l'annonce ; seule la mesure le dit. Les tours **se
           cumulent** : `reunionEvalSaveFromTab` lit les comptes-rendus
           existants avant d'enregistrer, et refuse d'enregistrer s'il n'a pas
           su les lire — le second tour porte deux changements, le premier
           compte-rendu garde le sien. Et un dossier validé n'offre plus que ses
           exports : ni tour, ni réunion nouvelle, ni note.

           ── Un défaut, et sa correction ──

           `exportReunionPrestPdf` passait par `_printCompteRendu`, qui lit
           `participants`, `ordre_du_jour` et `compte_rendu` — les champs d'une
           réunion de **consolidation**. Une réunion prestataire n'en a aucun :
           elle porte deux listes de participants, un résumé des échanges, des
           recommandations et deux signatures. Le document sortait donc avec son
           en-tête, le prestataire, le secteur, la date — et **plus rien**.
           Personne ne l'avait vu parce que personne n'avait lu le document
           produit. `_printCompteRendu` distingue désormais les deux sortes et
           compose chacune avec ses propres champs ; le contrôle lit le document
           dans la fenêtre qui le porte, et non le fait qu'une fenêtre s'ouvre.

           ── Trois gestes que rien n'ouvre ──

           `openReunionEvaluateursList`, `openReunionEvaluateursForm` et
           `saveReunionEval` forment un cycle de fenêtres **fermé sur lui-même** :
           la liste n'est appelée que par le formulaire, le formulaire que par la
           liste. Le chemin en ligne de l'onglet (`reunionEvalEditInline`,
           `reunionEvalSaveFromTab`) les a remplacés sans qu'on les retire.
           `gestesOrphelinsDeLaReunion()` ne l'affirme pas : il retire du fichier
           le corps des trois fonctions, puis cherche leurs appels dans ce qui
           reste **et dans tous les autres fichiers de l'écran**. Zéro. Un appel
           planté dans `pr-plans.js` fait tomber le garde — contre-essayé. Leur
           sort est une question : supprimer les soixante-cinq lignes, ou leur
           rendre une porte d'entrée.

           ── Une limite de l'instrument, nommée ──

           `scripts/relever-gestes.js` ne retient que le **premier** appel d'un
           gestionnaire. Cinq gestionnaires de cet écran commencent par
           `event.preventDefault()` et masquent donc ce qui suit :
           `startConsolidation`, `reunionEvalEditInline` et `exportReunionPdf`
           sont **absents du relevé** alors qu'ils existent, et sont désormais
           exercés. Le relevé compte donc un `event.preventDefault` là où il y a
           trois gestes nommés. Corriger l'extracteur déplacera les dénominateurs
           des six écrans et demandera de refiger les six relevés : c'est un pas
           à part, et c'est le premier des suivants.

           ── Deux de mes propres relevés pris en défaut ──

           **Un objet comparé à lui-même ne dit rien.** `notes_conf` rendu par
           `APP_STATE` est la référence vive que le clic va muter : mon premier
           jet gardait cette référence comme « avant », puis la comparait à
           « après ». Les deux étaient le même objet, et le contrôle affirmait
           qu'aucune note n'avait changé sur un écran où elle venait de changer.
           Corrigé par une copie.

           **Un export se prend sur la fiche qui le porte.** Je lisais le
           compte-rendu de consolidation après avoir ouvert la fiche validée, qui
           n'a aucune réunion : « bouton introuvable », sur un écran qui marche.
           La leçon de 5.f.52, une cinquième fois — et le geste est désormais
           pris sur le compte-rendu **nommé**, non sur celui que la liste met
           devant.

           Six contre-essais, six fois rouge : le reverrouillage des notes
           retiré ; le cumul des tours vidé ; le verrou d'un dossier validé levé ;
           un appel orphelin planté hors du cycle ; l'empreinte du tour non
           écrite ; et le composeur rendu à son état d'avant la correction.

       5.f.60 [x] **L'instrument de mesure, repris deux fois — et l'aller-retour d'un classeur** — fait le 3 novembre 2026.

           Deux corrections au relevé des gestes, et quatre contrôles de plus à
           PR (33 → **37**). PR passe de 40 à **46 sur 97** : *le dénominateur a
           bougé*, et c'est le fait principal de ce pas.

           ── Une garde de plus, et le geste qu'elle cachait ──

           La règle « une garde n'est pas un geste » (n° 5.f.30) ne connaissait
           que `event.stopPropagation()`. Or `event.preventDefault()` en est une
           autre, et les deux se posent ensemble, dans l'ordre que l'auteur
           choisit. Un gestionnaire ouvert par les deux se nommait donc
           `event.preventDefault`, et le geste qui suivait restait **invisible au
           relevé** : `startConsolidation`, `reunionEvalEditInline` et
           `exportReunionPdf` existaient, étaient exercés depuis 5.f.59, et
           n'apparaissaient nulle part. Les gardes en tête se retirent désormais
           toutes ; quand rien ne reste, la garde **est** le geste — un
           `dragover="event.preventDefault();"` ne fait rien d'autre.

           ── Et une asymétrie, trouvée en écrivant le garde du nommeur ──

           J'ai voulu garder la nouvelle règle par des contrôles unitaires, et
           j'ai écrit un cas pour chacune des règles existantes. **Celui de la
           garde conditionnelle est tombé rouge.** Non pas parce que la règle
           n'existe plus, mais parce qu'elle vit dans `nomDuGeste` et non dans
           `nomDuGestionnaire` — et que **le côté du mouchard appelait le
           second**. Un `onclick="if(!event.target.closest('button'))
           execEtatsOuvrir(…)"` était relevé sous le nom `execEtatsOuvrir` et
           reconnu au vol sous le nom `if` : cliqué, il comptait pour non exercé.

           Le commentaire en place disait « les deux côtés appellent désormais
           `nomDuGestionnaire` », et c'était vrai de la ligne qu'il surplombait.
           La correction de 5.f.30 avait ensuite déplacé la règle dans une
           enveloppe, et ce côté-ci n'avait pas suivi. *Un commentaire qui
           affirme une symétrie ne la tient pas ; un contrôle la tient.*

           Le défaut ne se voyait pas parce qu'il est **masqué par
           l'agrégation** : la couverture se compte par nom, et un geste qui
           existe aussi sans garde ailleurs — `mesMesureDepuisConstatation`, sur
           sa ligne **et** sur son bouton — compte exercé par l'autre occurrence.
           Seuls ceux qui n'existent que gardés restaient à zéro.

           Les deux côtés appellent maintenant `nomDuGeste`. **Dix contrôles
           unitaires** éprouvent le nommeur sur ses neuf formes, et un garde de
           forme exige la symétrie : il refuse un `.map(nomDuGestionnaire)` dans
           le fichier. Les six relevés ont été refigés, et **seul PR a bougé** —
           la correction retire un piège futur plus qu'elle ne change un compte.
           *Un instrument qui se trompe ne fait pas tomber une suite : il déplace
           un dénominateur, en silence.*

           ── L'aller-retour du classeur ──

           Trois gestes de la barre de la fiche. Le premier et le troisième
           forment une propriété qu'on éprouve sans rien supposer du format :
           **relire ce qu'on vient d'écrire ne doit rien changer** — plus fort
           que « le fichier existe et pèse quelque chose », car un classeur aux
           mauvaises clés pèserait autant. Le classeur est donc téléchargé pour
           de vrai (`Browser.setDownloadBehavior`, et l'ancre que le module
           fabrique est cliquée), relu avec la **même bibliothèque** que le
           serveur emploie pour l'écrire, puis réimporté par le vrai sélecteur de
           fichiers. Le rapport PDF, lui, est lu **dans la fenêtre qui le
           porte**.

           ── Le défaut que la propriété a dénoncé ──

           L'export écrit une ligne par indicateur, notée ou non, et laisse la
           cellule vide quand il n'y a pas de note (`notes[cle] || ''`). Or
           `Number('')` vaut **0** : fini, et dans les bornes `0..3`. Réimporter
           le classeur qu'on venait d'exporter posait donc un **0 explicite sur
           chaque indicateur non noté** — soixante-deux écritures pour trois
           notes sur le jeu d'essai, autant au journal d'audit d'une autorité, et
           un compte rendu annonçant « 62 notes importées » à qui n'en avait
           changé aucune. Le vide est désormais ce qu'il est : rien de dit.

           Question laissée à la maîtrise d'ouvrage : une cellule portant **0**
           doit-elle effacer la note, comme `setScore` le fait d'un second clic,
           ou poser un zéro ? L'écran rend 0 et « absent » de la même façon ;
           seule la représentation diffère.

           ── Un refus déclaré : ce que le collecteur d'incidents interdisait ──

           Le collecteur prend tout 4xx pour un défaut, et il le faut : un 403
           passé inaperçu est une règle qu'on croit tenue. Mais une règle qui
           **refuse** ne se mesure qu'en la provoquant, et la provoquer faisait
           rougir le collecteur — de sorte qu'aucune règle de refus n'était
           éprouvable. La ronde déclare donc, dans une fenêtre qu'elle ouvre
           avant le geste et referme après, le refus qu'elle attend : son code et
           un fragment d'adresse. Le refus déclaré n'entre pas aux incidents ; il
           est marqué **rencontré**, et un contrôle exige qu'il l'ait été. Une
           déclaration qui cesse de correspondre rougit elle aussi, au lieu de
           masquer — contre-essayé en levant le verrou de `VERROUILLEE` : le 409
           ne vient plus, et le contrôle qui l'attendait tombe.

           Premier usage : le même classeur posé sur une évaluation **validée**
           est refusé, et le verrou est relu *dans la transformation* — sans quoi
           des notes parties au moment de la validation se poseraient après elle.

           ── Le serveur de développement, et le journal qu'il écrivait ──

           Deux campagnes ont rendu 1 sans qu'aucun contrôle ne tombe : le
           serveur de développement du port 4750 servait le **vrai** répertoire
           `data/` et ajoutait son entrée au journal chaîné. Le garde-fou du
           lanceur le dénonçait correctement, en nommant le processus et le
           remède. `npm run dev` pose désormais `OASIS_DATA_DIR=./data-dev` — une
           copie du magasin, ignorée par git — et `npm start` sert seul le vrai
           répertoire. Une archive a été prise avant la copie, et un sondage de
           six secondes sur un port à part a vérifié que le verrou se pose dans
           `data-dev/` et que le journal réel reste intact.

           Quatre contre-essais sur les contrôles de l'écran, quatre fois rouge :
           l'en-tête du classeur amputé ; le verrou de la validée levé des deux
           côtés ; la cellule vide rendue à son état d'avant la correction ; et le
           rapport ne nommant plus le prestataire.

       5.f.61 [x] **Cinq gestes de déconnexion, morts par construction — retirés** — fait le 3 novembre 2026.

           Chacun des cinq écrans de module portait un bouton de déconnexion, et
           les cinq relevés les comptaient « non exercés ». Ils n'étaient pas
           *non couverts* : ils étaient **inexerçables**. Le socle remplace le
           nœud `.btn-logout` par « Retour au portail » —
           `logout.replaceWith(btn)`, `frontend/socle/chrome.ts` —, et remplacer
           un nœud détruit son gestionnaire en ligne. Aucune ronde ne pouvait les
           atteindre, et aucune ne le pourra.

           | écran | geste | ligne |
           |---|---|---|
           | SURV | `execLogout` | 862 |
           | PLAN | `planLogout` | 348 |
           | RAMP | `rampDeconnexion` | 958 |
           | CARE | `mesDeconnexion` | 380 |
           | PR | `handleLogout` | 296 |

           Je les croyais trois — `rampDeconnexion` traînait depuis des semaines
           dans mes questions ouvertes comme un cas isolé. La mesure en a trouvé
           cinq, et un cas général.

           ── Ce qu'un geste mort devient quand rien ne le mesure ──

           **Trois des cinq ne déconnectaient pas.** PR, SURV et PLAN effaçaient
           `pr_token` et `pr_user` du stockage local puis allaient à `/login`,
           *sans appeler `/api/logout`* : la session restait ouverte côté
           serveur. Les deux autres le faisaient correctement, et avaient même
           reçu une correction soignée — « `fetch` ne lève pas sur une réponse
           d'erreur, et le refus passait inaperçu ». On a donc réparé avec soin
           un bouton que personne ne pouvait cliquer, et laissé trois faux
           boutons de déconnexion ailleurs. *Un geste mort n'est mesuré par rien,
           et c'est pourquoi il peut être à la fois soigné et faux.*

           La leçon de ces commentaires survit au code qu'ils expliquaient, parce
           qu'elle vaut partout : **un `try` autour d'un `fetch` ne garde rien
           tant qu'on ne lit pas la réponse.** `fetch` ne rejette que sur une
           panne de réseau ; un 4xx ou un 5xx traverse le `catch` sans un mot.

           ── La lettre de la consigne, et ce qu'elle aurait cassé ──

           La décision était « retirer les cinq fonctions et leur balisage ».
           Retirer le **nœud** aurait ôté « Retour au portail » des cinq écrans :
           c'est l'ancre que le socle cherche, et sans elle il ne crée rien
           (`if (logout && !document.querySelector('.oasis-back-btn'))`). Les
           suites l'exigent déjà — `retour === 1 && mort === 0` — et m'auraient
           arrêté ; mais un garde qui arrête n'est pas une raison de ne pas
           réfléchir. Les cinq fonctions et leurs cinq `onclick` sont donc
           partis ; **le nœud reste, sans gestionnaire**, et c'est écrit.

           ── Le garde, qui tient les deux côtés ──

           Un garde qui n'exigerait que l'absence du gestionnaire laisserait
           supprimer l'ancre ; un garde qui n'exigerait que l'ancre laisserait
           revenir le gestionnaire. Il exige donc les deux, et qu'aucun écran de
           module ne redéclare une fonction dont le nom porte « logout » ou
           « deconnexion ». Trois contre-essais, trois fois rouge, chacun nommant
           sa cause : un `onclick` remis sur l'ancre de PR ; l'ancre de CARE
           renommée ; une `planLogout` redéclarée dans PLAN.

           Les cinq relevés ont été refigés : cinq dénominateurs baissent d'un,
           et cinq lignes « non exercé » qui ne pouvaient pas changer
           disparaissent de l'inventaire.

       5.f.62 [x] **Les facettes et la coquille de PR, les référentiels de CARE — et trois gardes qui regardaient où les données n'étaient plus** — fait le 3 novembre 2026.

           Huit contrôles de plus : PR 37 → **41**, CARE 29 → **33**. Et, au
           milieu, un défaut du serveur que seule la ronde pouvait trouver.

           ── Le mécanisme des refus, remonté dans le harnais ──

           Écrit pour PR au pas précédent, il sert maintenant à deux suites et en
           servira six. `refusAttendus()` vit dans `tests/smoke/harness.js`, et
           les deux rondes l'appellent. Une copie par suite aurait divergé : ce
           dépôt a payé cette leçon deux fois — la liste d'événements du
           mouchard, recopiée dans la page et divergente au premier ajout, et le
           nommeur de gestes appelé par deux côtés qui ont fini par nommer
           différemment (n° 5.f.60).

           ── PR : les facettes, et la quatrième barre qu'on ne peut pas atteindre ──

           Trois barres de filtres éprouvées sur un même contrat : chaque facette
           parvient à l'état, la remise à zéro vide l'objet entier, et la
           recherche traverse le différé du socle. Un choix est nommé dans le
           code : **qu'une facette restreigne la liste n'est pas éprouvable** sans
           supposer le jeu d'essai — selon les données, un domaine peut ne rien
           retirer. Le nombre de lignes avant et après est donc relevé au détail
           sans être exigé.

           Trois, et non quatre. `pr-plans.js` en porte une quatrième,
           inatteignable : la page « Plans » est rendue par l'aiguillage et
           **ouverte par rien**, et elle est déclarée à ce titre dans
           `PAGES_SANS_CHEMIN` depuis la première suite de PR. Mon premier jet la
           cherchait et rendait « introuvable » sur un écran qui marche. Le
           contrôle **lie désormais les deux faits** : il exige que la
           déclaration existe. Si l'on rendait son entrée de menu à la page, les
           deux contrôles réclameraient attention ensemble — celui de
           l'atteignabilité, et celui-ci, qui devrait alors grandir d'une barre.
           Contre-essayé en retirant la déclaration : les deux rougissent.

           La coquille, enfin : les pastilles de thème (et le thème qui suit sur
           la racine du document), les trois langues (et les libellés de la barre
           qui suivent — sans quoi la langue n'est qu'un drapeau), le repli de la
           barre latérale, le menu mobile refermé **par son fond**, et la cloche
           des notifications.

           ── CARE : les référentiels, et ce que « renommer » ne libère pas ──

           Les quatre listes de référence du module, ajoutées, rouvertes,
           renommées, supprimées par leurs propres gestes. Deux règles s'y
           mesurent, et toutes deux **refusent** :

           **Le code ne suit pas le libellé**, et c'est le code qui fait le
           doublon. Mon premier jet reprenait le libellé renommé pour provoquer
           le refus : il est passé, car son code était libre. Le rang renommé
           garde le code qu'il avait à sa création — « une décision déjà rendue le
           porte » —, de sorte que le libellé **d'origine** collisionne alors
           qu'aucun rang ne le porte plus. *Renommer ne libère pas le code*, et
           c'est cela que le contrôle éprouve.

           **Un référentiel qu'un dossier porte ne se supprime pas.** C'est ici
           que la ronde a trouvé le défaut.

           ── Trois gardes qui regardaient où les données n'étaient plus ──

           Quatre gardes d'emploi interdisent de retirer un référentiel qu'un
           dossier porte, et leurs commentaires le disent tous les quatre : « Un
           comité qui a siégé ne se retire pas : la mesure perdrait l'instance
           qui l'a décidée. » **Trois d'entre eux ne regardaient que la
           collection `mesures`.**

           ── Et j'ai d'abord écrit ce constat trop grand ──

           Mon premier jet affirmait qu'aucune route n'alimente plus cette
           collection et que les trois gardes ne pouvaient *jamais* refuser.
           C'était faux : mon grep avait manqué `creerLesMesures`. Le constat
           exact est plus étroit, et plus intéressant.

           Une mesure entre au registre, mais **tard** : à la conclusion de la
           qualification — ouverture du suivi, ou clôture directe du dossier.
           Entre l'arrêt des mesures par l'instance et cette conclusion, la
           mesure ne vit que dans `traitements[].qualification.mesures`, et les
           deux gardes de la catégorie et du type ne la voyaient pas. **C'est une
           fenêtre aveugle, et c'est précisément celle où l'on ajuste les
           référentiels** : l'instance délibère, quelqu'un renomme ou retire un
           type, et la sanction arrêtée perd le sien.

           Le cas du comité, lui, est plus net que ce que j'avais écrit :
           `comite_code` vit sur la **qualification**, et `creerLesMesures` ne le
           recopie pas sur la mesure. Le garde cherchait donc un champ
           qu'**aucune mesure ne porte jamais** — il ne pouvait pas refuser, à
           aucun moment du dossier. *Un garde qui interroge un champ qui n'existe
           nulle part est muet, et son commentaire parle pour lui.*

           Le quatrième — celui des types d'investigation, écrit plus tard —
           regarde bien `traitements`. *Une leçon apprise sur un garde ne se
           propage pas d'elle-même aux trois autres.*

           Les deux emplacements sont désormais lus, et non l'un à la place de
           l'autre : le registre porte les mesures conclues, la qualification
           celles qui sont encore en délibéré, et un garde qui ne lirait que l'un
           des deux laisserait un trou.

           Le contre-essai est décisif : le garde rendu à son mauvais endroit, le
           type porté par la sanction que la ronde vient d'arrêter — et dont la
           qualification n'a pas encore conclu — **est supprimé**, et le 409
           déclaré ne vient pas.

           ── Et c'est un relevé faux de ma part qui l'a montré ──

           Mon premier jet lisait l'emploi sur `/mesures`, la collection
           historique : vide, donc aucune cible, donc le contrôle rouge. J'ai
           d'abord cru mon contrôle mal écrit — il l'était —, et c'est en
           cherchant où vivent vraiment les mesures que le défaut du serveur est
           apparu. *Un contrôle qui cherche au mauvais endroit et un garde qui
           garde au mauvais endroit se trompent de la même façon ; l'un des deux
           finit par dénoncer l'autre.*

           ── Et la leçon de 5.f.52, une sixième fois ──

           Les sous-menus des Paramètres de CARE ne sont pas des `.sub-nav-btn`
           comme ailleurs : ils prennent la bande latérale du portail, et leurs
           boutons portent `mesParamSousMenu`. Mon premier jet cherchait les
           sous-vues des autres pages. *Ce qui s'ouvre se prend là où il vit.*
           Le chemin d'entrée est désormais écrit **une fois** et remis aux trois
           relevés qui en ont besoin — mes deux derniers le cherchaient là où ils
           se trouvaient, c'est-à-dire ailleurs.

           Neuf contre-essais, neuf fois rouge : une facette qui n'écrit plus
           dans l'état ; la recherche qui n'y parvient plus ; le thème qui ne suit
           plus sur la racine ; le repli dont la classe ne suit plus ; la
           déclaration « sans chemin » retirée ; la réouverture d'un comité vidée ;
           le code qui suit le libellé au renommage ; le garde du doublon retiré ;
           et le garde d'emploi rendu à son mauvais endroit.

       5.f.63 [x] **187 lignes de code mort retirées — et deux gardes qui se retournent au lieu de disparaître** — fait le 4 novembre 2026, sur décision de la maîtrise d'ouvrage.

           Deux poches de code mort, mesurées avant d'être retirées. Le
           dénominateur de PR tombe de 96 à **89** ; le compte des exercés ne
           bouge pas — **65** —, puisque aucun des sept noms partis ne l'était.
           *Retirer du code mort nettoie un dénominateur ; il ne couvre rien.*

           | ce qui part | |
           |---|---|
           | les trois gestes de l'ancien chemin par fenêtre | 66 lignes |
           | la page « Plans » | 121 lignes, un cas d'aiguillage, une balise de script, et la barre de facettes qui n'existait que là |

           Ni l'un ni l'autre n'a été supprimé sur une impression. Les trois
           gestes avaient été mesurés par un garde qui retirait du fichier le
           corps des trois fonctions puis cherchait leurs appels dans ce qui
           restait et dans tous les autres fichiers de l'écran — zéro (5.f.59).
           La page était déclarée dans `PAGES_SANS_CHEMIN` depuis la première
           suite de PR : rendue par l'aiguillage, ouverte par rien.

           ── Le point du pas : un garde qui atteste du code mort ──

           Ces deux gardes affirmaient que le code mort **existait** et qu'il
           était orphelin. Le jour où l'on le supprime, un tel garde devient
           faux : il tombe, et l'on est tenté de le retirer **avec** le code —
           perdant du même coup la seule garantie qu'il ne revienne pas. *Un
           garde qui accompagne une suppression doit changer de sens, non
           disparaître avec son objet.*

           Celui des trois gestes exige désormais que leurs noms n'apparaissent
           **nulle part** dans l'écran, et que le chemin en ligne qui les a
           remplacés y soit toujours — sans quoi l'écran n'aurait plus aucun
           chemin vers ses comptes-rendus, et ce garde le dirait.

           Celui de la page atteste sa disparition **de ses quatre côtés** : le
           fichier, le cas de l'aiguillage, la balise de script, la facette. En
           laisser un seul derrière soi, c'est laisser la page revenir sans que
           rien ne le dise — et le contre-essai l'a montré : le seul cas
           d'aiguillage remis fait tomber **deux** contrôles, celui-ci et celui
           de l'atteignabilité.

           Et `PAGES_SANS_CHEMIN` reste, **vide et déclarée**. C'est elle qui a
           dénoncé cette page ; le mécanisme doit survivre à son premier
           occupant, sans quoi la prochaine page orpheline ne serait dénoncée par
           rien.

           ── Six contre-essais, six fois rouge ──

           Les deux gardes sont statiques : ils lisent le dépôt. Les cinq défauts
           se posent donc dans l'arbre et se mesurent en quelques secondes, sans
           navigateur — un des trois noms remis, le chemin en ligne renommé, le
           fichier de la page recréé, son cas d'aiguillage remis, sa balise de
           script remise. Chacun est détecté sur **son propre champ**, sans
           contamination.

           Mais une logique qui mord ne prouve pas qu'un contrôle la lise : le
           sixième contre-essai repose donc le cas d'aiguillage et fait tourner
           la ronde entière. Les deux contrôles tombent, chacun sur sa cause.
           *Éprouver un garde statique demande les deux : sa logique, et son
           câblage.*

           ── Une décision rendue, et une question close ──

           La cellule portant `0` à l'import d'un classeur d'évaluation : la
           maîtrise d'ouvrage a tranché le 4 novembre 2026 — **elle pose un
           zéro**. C'est le comportement en place depuis 5.f.60 : seule la
           cellule **vide** est sautée, parce que `Number('')` vaut 0 et que le
           vide n'est pas une note. La question posée là est donc close, et la
           réponse est celle que le code tenait déjà.

       5.f.64 [x] **« Accepter » demandait rien — elle demande désormais les deux** — fait le 4 novembre 2026, sur décision de la maîtrise d'ouvrage.

           Le renvoi, le rejet et la clôture demandaient chacun une confirmation
           **et** un texte. L'acceptation partait d'un seul clic, sans rien à
           relire — alors qu'elle ouvre l'onglet de la réunion prestataire et que
           le circuit ne revient pas en arrière de lui-même. Relevé par la ronde
           du 3 novembre (5.f.57) — *une invite qu'on attend et qui ne vient pas
           est une mesure, pas une panne* —, la question est partie à la maîtrise
           d'ouvrage, qui a tranché : corriger.

           Elle est alignée sur la clôture, son plus proche voisin : une
           confirmation qui **dit ce que l'acte entraîne** plutôt que « êtes-vous
           sûr ? », puis un commentaire facultatif. Le motif reste obligatoire
           pour les deux seules décisions qui arrêtent ou reculent le circuit.
           Le libellé est écrit dans les trois langues.

           ── Une inexactitude de mon compte rendu, corrigée ──

           J'avais écrit « la seule décision d'autorité que rien ne confirme ».
           C'est faux : **`valider` ne confirme pas non plus** — il demande
           seulement un commentaire, facultatif. `accepter` était la seule à ne
           demander *rien du tout*. Et `valider` est terminale : elle ferme le
           volet, date l'évaluation et fonde le profil de risque que la
           Planification consomme. La question reste donc ouverte pour elle, et
           elle est posée.

           ── Un défaut de mon propre contrôle, trouvé avant de le contre-essayer ──

           `oasisConfirmer` et `oasisSaisir` **partagent leurs boutons**
           (`.oasis-confirm-oui`, `.oasis-confirm-non`). Relever le bouton ne dit
           donc pas lequel des deux dialogues est là : le contrôle aurait passé
           avec la seule invite de commentaire, c'est-à-dire **sans la
           confirmation qu'il prétend exiger**. Ce qui les sépare est le champ —
           `oasisConfirmer` n'en a pas. *Deux dialogues qui partagent leurs
           sélecteurs ne se distinguent que par ce que l'un porte et l'autre
           pas.*

           ── Et une assertion qui a mordu pour une autre raison que la sienne ──

           `inviteFermee` était écrite pour dire « l'invite s'est bien
           refermée ». Le contre-essai qui pose la confirmation mais **ignore son
           refus** l'a fait tomber par elle, et non par le statut : refusé, le
           geste enchaînait sur l'invite de commentaire, et une seconde invite
           paraissait là où plus rien ne doit être demandé. C'est la meilleure
           lecture des deux — *après un refus, l'écran ne demande plus rien* — et
           je la dois au contre-essai, non à mon intention.

           ── Ce que le contre-essai a montré d'autre, et qui reste ouvert ──

           **Annuler l'invite de commentaire accepte quand même**, avec un
           commentaire vide : `(await oasisSaisir(…)) || ''` ne distingue pas
           « rien à dire » de « je renonce ». C'est vrai de `valider`, de
           `cloturer` et désormais d'`accepter`. Le module PLAN a résolu le même
           problème en **nommant le bouton** : « sans commentaire » plutôt qu'un
           « Annuler » qui approuvait quand même (`planApprouverDG`). Question
           posée, non corrigée de ma propre initiative.

           Quatre contre-essais, quatre fois rouge : la confirmation retirée ;
           son refus ignoré ; le commentaire rendu obligatoire ; et le
           commentaire non envoyé au serveur.

       5.f.65 [x] **La route qui manquait au profil de risque — et ce que « exercé » ne dit pas** — fait le 4 novembre 2026, sur décision de la maîtrise d'ouvrage.

           `planSaveRiskProfile` postait vers `POST /risk-profiles`, qu'**aucune
           route ne servait**. Un geste mort depuis l'origine. Six contrôles de
           plus à la suite HTTP de PLAN (65 → **71**), et sept contre-essais.

           ── Trois faits que l'instruction a corrigés avant d'écrire ──

           **Je portais « trois gestes de PLAN sans route serveur » depuis des
           semaines ; deux l'avaient.** `planApprouverDG` et `planTransmettre`
           sont produits par la table `TRANSITIONS` de `routes-workflow.js`, qui
           compose `app.post(\`${M}/plans/:id/${route}\`)`. Mon grep cherchait un
           littéral. *Un grep littéral ne mesure pas un dépôt qui compose ses
           noms — il faut lire la table qui les engendre.* Troisième fois que
           cette méthode m'a trompé en deux jours, avec le nommeur de gestes et
           `creerLesMesures`.

           **La cible n'existait pas.** `PR.riskProfiles` n'est pas une
           collection : c'est une **projection** calculée sur les évaluations de
           statut `valide`, et le bus de services est à sens unique. Écrire la
           route demandait donc une collection — `profils_directs`, septième de
           PLAN. Le magasin PostgreSQL d'ADR-002 étant documentaire (une table
           `collections` indexée par nom), aucun schéma à ajouter.

           **Le champ à remplir n'était pas celui qu'on croit.** Le formulaire
           dit « niveau de risque », et c'est `niveau` que `D.ecartsRisques` lit
           pour en faire le `risk_label` d'une activité — non `matrice`.
           Contre-essayé en rangeant l'un dans l'autre.

           ── Ce que la route tient ──

           Le privilège de **validation** sur le domaine et le secteur du
           prestataire : un profil engage la planification de la surveillance
           d'un organisme. La traçabilité : `origine: 'plan'`, l'auteur, la date,
           et une entrée au journal d'audit — *un profil sans évaluation derrière
           lui doit rester reconnaissable.* La fin du cycle **déduite côté
           serveur**, la même règle pour tous les appelants. Et **une seule
           transformation** pour le profil et le cycle : le formulaire les saisit
           d'un geste, et un profil posé sans son cycle laisserait la page des
           prestataires incohérente.

           ── La primauté, et son hypothèse écrite ──

           L'union rend les dérivés **plus** les directs ; sur un même couple
           prestataire + secteur, l'évaluation l'emporte. *Un profil écrit à la
           main comble un vide, il ne recouvre pas une évaluation validée.*
           L'hypothèse est écrite dans le code, et elle se renverse d'une ligne.

           Mon premier contrôle n'en éprouvait qu'un côté — et il est tombé : le
           prestataire qu'il avait pris était déjà couvert, et son profil direct
           a été masqué, exactement comme la règle que j'avais écrite une page
           plus haut. Mon deuxième jet cherchait un **organisme** que PR ne
           couvre pas, n'en trouvait aucun, et déclarait le contrôle hors de
           portée — abandonnant une moitié de la règle. Or la clé de l'union est
           le **couple**, non l'organisme : le même organisme sur un autre
           secteur est un couple libre, et le jeu d'essai en porte autant qu'il a
           de secteurs. *Quand on ne trouve pas le cas qu'on cherche, il faut
           d'abord vérifier qu'on cherche la bonne clé.*

           ── Et le fait le plus instructif : ce que « exercé » ne dit pas ──

           La couverture de PLAN ne bouge pas. **`planSaveRiskProfile` était
           déjà compté « exercé ».** Le mouchard enregistre qu'un gestionnaire a
           été *appelé*, non qu'il a *abouti* : le garde du client
           (`if (!pid || !secteurId || !riskLabel || !intensite)`) l'arrêtait
           avant le réseau, et le geste restait coché. *Un geste « exercé » dit
           que son gestionnaire a été atteint, non qu'il a fait ce qu'il promet —
           c'est précisément pourquoi l'étape 0.c existe, et pourquoi elle porte
           sur les écritures.*

           Le contrôle de la ronde, lui, affirmait « le geste existe, la fiche
           est complète ». Il mesurait une **sonde** fabriquée à côté du geste,
           dont le 404 le satisfaisait quoi que fît l'écran. *Un contrôle qui
           mesure une sonde au lieu du geste ne dit rien du geste.* Et ma ronde
           traitait « Intensité » comme une liste alors que c'est un champ de
           texte : il restait vide, et le garde du client refusait avant tout
           envoi.

           ── Deux contrôles voisins retournés par cette correction ──

           La déclaration de refus de la suite PLAN portait un **404** sur
           `POST /risk-profiles` avec la raison « aucune route ne sert ». Elle est
           devenue fausse le jour où la route a été écrite, et c'est ce garde-là
           qui l'a dit. Elle porte désormais le **400** que la ronde *provoque*
           en postant un corps vide.

           Et le contrôle du cycle est tombé pour une raison qui mérite d'être
           écrite : il posait une date **en dur**, choisie d'après la fin que
           l'état portait. Du jour où le bloc précédent a su enregistrer un
           profil, il a changé ce cycle en base et la page s'est redessinée avec,
           tandis que la ronde avait restauré l'état d'avant. La date en dur
           n'était plus après la fin affichée, et le contrôle a dénoncé une règle
           qui tenait. *Ce qu'on pose au document se décide d'après le document ;
           l'état peut en diverger, et il l'a fait.*

           Sept contre-essais, sept fois rouge : la marque d'origine retirée ;
           l'ordre des deux dates non vérifié ; le privilège non opposé ; l'union
           rendue aux seuls dérivés ; la primauté inversée ; le niveau rangé dans
           `matrice` ; et le cycle non posé avec le profil.

           ── Ce qui reste, et qui n'est pas de mon ressort ──

           Deux mécanismes de refus déclaré coexistent désormais : celui de la
           suite PLAN (`REFUS_ATTENDUS` — déclaratif, pour toute la ronde, et il
           **nomme la raison**) et celui du harnais (`refusAttendus()` — une
           fenêtre autour du geste qui le provoque). Ils servent deux besoins
           distincts, et le second est né sans voir le premier. À rapprocher.

       5.f.66 [x] **Le circuit du recours — la seule étape qui recule** — fait le 4 novembre 2026.

           `mes-suivi.js` (329 lignes, 6 gestes, un exercé) et les cinq gestes de
           recours de `mes-qualification.js`. **Sept contrôles** de plus, 33 →
           **40**, et CARE passe de 58 à **63 sur 89**.

           ── Ce n'était pas deux poches, mais un seul circuit ──

           Le volet « Recours » ne s'offre que s'il y a un recours à examiner ; un
           recours naît au **suivi** d'une mesure ; et le suivi n'existe que sur
           un dossier dont la qualification a **conclu** — c'est la conclusion
           qui inscrit les mesures arrêtées au registre, avec leur référence, et
           c'est ce registre que le suivi lit. Il fallait donc parcourir le
           circuit dans cet ordre, et non attaquer les deux fichiers séparément.

           ── Les six règles ──

           La conclusion remplit le registre (`MES-0001`, `issue_de:
           'qualification'`). Le suivi y écrit **sans copie** : le menu
           « Mesures » lit la même mesure, et on le relève par l'autre porte. Une
           contestation **suspend le suivi** : le statut passe à « recours » et
           cesse de se choisir ; décocher rend la main. Les deux issues de
           l'étape s'excluent — la contestation arme l'une et éteint l'autre —, et
           **le serveur repose la règle** par un 409 qu'un appel direct ne
           contourne pas. Le fil **recule** à la qualification, et la fenêtre
           d'aveu nomme le retour. Enfin la conclusion applique la décision de
           l'instance : annulée, la mesure sort du suivi.

           ── Un défaut trouvé en cherchant à éprouver la trace du recul ──

           `POST /suivi/recours` écrit `recours_ouvert_le` et
           `recours_ouvert_par` — la trace du seul mouvement de ce fil qui revient
           en arrière. Le GET du traitement expose **toutes** les autres paires
           `*_le / *_par` — classement, qualification, clôture — et oubliait
           celle-là : la date existait au serveur et n'atteignait jamais l'écran,
           qui ne pouvait donc pas dire d'où le dossier revenait. Corrigé.

           ── Trois fautes de ronde, et ce qu'elles enseignent ──

           **J'ai inventé un nom de geste.** `mesQualTypeMesure` n'existe pas :
           le `<select>` du type n'a **aucun gestionnaire**, c'est un champ
           `data-champ` relevé à l'enregistrement. Sa valeur ne parvient à l'état
           qu'à la sauvegarde, et la lire juste après l'avoir posée rendait vide.
           *On relève une valeur là où elle arrive, non là où on la pose.* Trouvé
           en vérifiant les sept noms que j'avais écrits — pour une fois, avant
           de les exécuter.

           **J'ai relevé dans le document un vide que seul l'état porte.**
           `mesSuiviRecours` remet le statut à chaîne vide ; le `<select>`
           reconstruit retombe sur sa première option, faute d'en avoir une qui
           porte le vide. La leçon de 5.f.56, ici pour la seconde fois — et les
           deux sont désormais relevés, le second comme un fait, non comme la
           règle.

           **Et ma sonde a clôturé le dossier.** J'ai provoqué le refus de
           clôture **avant** que la contestation n'atteigne le serveur : il a
           donc légitimement clos la carence, et tout ce qui suivait est tombé
           avec — le fil ne pouvant plus reculer depuis un suivi clos. *Une sonde
           qui mesure un refus doit d'abord mettre le serveur dans l'état où il
           refuse ; sinon elle ne mesure pas un refus, elle fait ce qu'elle
           voulait interdire.*

           ── Sept contre-essais, et un faux défaut instructif ──

           L'inscription au registre retirée ; la suspension du statut ôtée ; le
           refus de clôture levé ; la marque non portée sur la mesure arrêtée ; le
           suivi écrivant sur une copie détachée ; la décision de l'instance non
           appliquée ; la trace du recul non exposée. Sept fois rouge, chacun sur
           son contrôle.

           Et un **faux défaut** : mon premier essai pour « le suivi écrit sur une
           copie » retirait la réaffectation `etat.mesures = mesures`. Il n'a rien
           fait tomber — `mesures` **est** `etat.mesures`, et la mutation tient
           sans la réaffectation. *Un contre-essai qui ne mord pas dit soit que le
           contrôle est creux, soit que le défaut n'en est pas un ; il faut savoir
           lequel avant de conclure.* Le vrai défaut détache la copie.

       5.f.67 [x] **Une fonction déclarée deux fois — et le garde-fou qui l'interdit** — fait le 4 novembre 2026.

           `pr-parametres.js` portait **deux `renderParamIndices`** (lignes 99 et
           690) et deux fonctions d'enregistrement des indices. En script
           classique, deux `function X()` dans le même fichier ne sont pas une
           erreur : la seconde **écrase** la première, en silence.

           La version vivante était donc celle du bas, dont le bouton appelle
           `saveIndices`. Celle du haut — et le `saveModuleIndices` qu'elle seule
           appelait — étaient **inatteignables**. *Qui les aurait modifiées
           n'aurait rien vu changer*, et c'est la pire forme de code mort : elle
           a l'air vivante, et elle se laisse éditer.

           ── La mesure, et non l'intuition ──

           Les deux jumelles ne rangeaient pas leur résultat au même endroit : la
           morte écrivait dans `window.PESSCO.sharedData.indices`, **écrit une
           fois et lu nulle part** ; la vivante écrit dans
           `APP_STATE.data.indices`, que trois endroits relisent
           (`pr-profils.js` deux fois, `pr-parametres.js` une). Le retrait n'a
           donc aucune conséquence — et c'est ce relevé qui le dit, non une
           intuition sur « la bonne jumelle ». Quarante-et-une lignes parties.

           Cela clôt par la mesure une question que je portais ouverte depuis des
           semaines sous le nom « le doublon `renderParamIndices` » : je savais
           qu'il y en avait deux, je ne savais pas laquelle vivait, ni que la
           morte écrivait dans un cul-de-sac.

           ── Le garde-fou ──

           Aucune fonction ne peut plus être déclarée deux fois dans un même
           fichier. C'était **le seul cas du dépôt** — mesuré sur les cinq écrans
           avant d'écrire le garde —, qui part donc sans aucune exception à
           tolérer. Contre-essayé en plantant un doublon ailleurs : il le dénonce
           en nommant le fichier et la fonction.

           La différence avec le garde voisin des sélecteurs CSS, qui tolère
           vingt-cinq doublons hérités, mérite d'être dite : *une règle CSS
           écrite deux fois peut être une maladresse de style ; une fonction
           déclarée deux fois est toujours un défaut, jamais un choix.*

       5.f.68 [x] **Les référentiels d'indicateurs — le cycle entier d'une entité, et l'aller-retour de son classeur** — fait le 5 novembre 2026.

           `pr-parametres.js` portait 13 gestes exercés sur 21. Les huit qui
           restaient tiennent en un seul parcours : ouvrir la fenêtre d'un
           indicateur, l'enregistrer, la rouvrir, le renommer, le supprimer ;
           puis imprimer la page, exporter le classeur des indicateurs et le
           réimporter. Cinq contrôles (41 → **46**).

           ── L'ordre du parcours n'est pas libre ──

           Le classeur doit être exporté **après** le cycle de l'entité.
           Exporté avant, il porterait l'indicateur d'essai, et le réimporter
           le recréerait après sa suppression : l'aller-retour ne dirait plus
           « relire ce qu'on vient d'écrire ne change rien », mais *« réimporter
           ressuscite ce qu'on a retiré »* — une tout autre propriété, et moins
           forte. Et le bandeau d'import ne paraît qu'après un import : son
           bouton de fermeture n'existe pas avant.

           ── Trois règles éprouvées plutôt que supposées ──

           · **Le serveur ne reprend pas l'identifiant proposé.** La ronde en
             pose un dans le corps de la création ; l'enregistrement rendu en
             porte un autre. C'est la garantie du magasin, tenue deux fois —
             par `enregistrement()` et par `insert` —, et c'est pourquoi un
             contre-essai sur une seule des deux couches ne la fait pas tomber.

           · **Un renommage ne touche pas le code.** Le code est ce que les
             évaluations retiennent : s'il bougeait, les notes perdraient leur
             indicateur.

           · **Le retrait demande confirmation, et son refus ne retire rien.**
             Les deux moitiés sont exigées : un garde qui ne vérifie que
             l'acceptation laisse passer une confirmation décorative.

           Le document d'impression est **lu**, non seulement ouvert : l'en-tête
           de l'autorité et au moins un indicateur y figurent. *Une fenêtre qui
           s'ouvre sur une page blanche s'ouvre quand même.*

           Et l'auto-grandissement des zones de texte, qui est un geste de la
           coquille : ma première rédaction comparait la hauteur avant et après
           la saisie — elles étaient égales, la fenêtre étant assez large pour
           que le libellé tienne sur une ligne. Le contrôle exige donc la
           **règle** — la hauteur posée suit celle du contenu — et non un écart
           de pixels qui mesure la largeur de la fenêtre autant que l'écouteur.

       5.f.69 [x] **Le barème de risque se réglait depuis une page qui ne réglait rien** — fait le 5 novembre 2026, sur décision de la maîtrise d'ouvrage.

           `saveIndices` était le dernier geste non exercé de
           `pr-parametres.js`. L'exercer a montré pourquoi personne ne l'avait
           remarqué : **il réussissait**. La page affichait « OK », et rien
           n'était enregistré.

           ── Trois vocabulaires pour une même chose ──

           | Qui | Ce qu'il porte | Qui le lit |
           |---|---|---|
           | Le magasin | `indices: [{cle, valeur}, …]` — trois poids, trois paliers | **personne** |
           | L'écran | `{conf1, conf2, perf1, perf2, expo1, expo2}` | **six endroits du calcul** |
           | `PUT /api/indices` | n'acceptait qu'un tableau | — |

           Le corps envoyé par l'écran n'étant ni un tableau ni
           `{indices: […]}`, la route retombait sur `d.indices` —
           *c'est-à-dire ne changeait rien* — et répondait `{ok: true}`.

           Les six endroits qui lisent le modèle de l'écran : `prSeuils` de
           `pr-profils.js`, et quatre lectures de la fiche d'évaluation. Tous
           écrivent `indices.conf1 || 0.8`. **Tous les niveaux de risque de
           l'application se calculaient donc sur les 0,80 et 0,50 repliés dans
           le code**, et le privilège de Gestionnaire qui gardait la page ne
           gardait rien.

           ── La décision, et pourquoi elle est celle-là ──

           Deux modèles possibles, et un seul qui ne demande pas de réécrire le
           calcul : *le modèle de l'écran fait loi, puisque c'est lui que le
           calcul lit.* Le semis en tableau — écrit par lui seul, lu par
           personne — est remplacé.

           Rien ne change dans aucun calcul tant que personne ne règle les
           seuils : les défauts du magasin sont les valeurs qui étaient
           repliées dans le code. Mais la page devient véritablement réglable.

           ── Ce que la route oppose désormais, et qui n'existait nulle part ──

           Deux bornes, posées côté serveur et non côté écran : le `min`/`max`
           d'un `<input type="number">` ne retient rien d'une valeur posée par
           du code.

           · un seuil hors de `[0,1]` n'a pas de sens ;
           · **un seuil haut sous le seuil bas renverserait le barème** sans
             qu'une ligne du calcul ne s'en plaigne.

           Et `seedSeuils()` au démarrage, sur le modèle de CARE : une instance
           déjà installée porte le tableau, on le convertit plutôt que d'ouvrir
           une page de réglages sur six champs vides. Il **ne touche pas** un
           barème déjà réglé — un semis qui écraserait les seuils de l'AAC à
           chaque redémarrage refondrait le barème de la surveillance en
           silence, ce qui est exactement le défaut qu'on vient de corriger.

           ── Un défaut latent trouvé en chemin, que supposer n'aurait pas vu ──

           `sharedIndices` lisait par `db.list('indices')`. Or `list` filtre les
           enregistrements retirés, et appelle donc `.filter` sur la
           collection. Le barème devenant un objet, **`list` y lève un
           TypeError**. Le contre-essai l'a dit sans ménagement : *la moitié de
           l'écran tombe*, parce que `loadAllData` échoue et que plus rien ne se
           rend. La lecture passe par `load`, et un commentaire dit pourquoi.

           C'est la grammaire du magasin lue, et non devinée, qui l'a trouvé —
           `COLLECTIONS` nomme les clés du magasin, non des listes, et porte
           désormais cette note.

           ── Ce que le contrôle éprouve, et ce qu'il refuse d'éprouver ──

           Le contrôle d'écran ne se contente pas du `GET` : il **recharge la
           page** et relit `APP_STATE.data.indices`, l'état que les six lectures
           du calcul consultent. Un seuil enregistré mais absent de cet état ne
           changerait aucun calcul.

           `loadAllData` compose cet état de deux sources : l'amorce du portail
           quand le module est monté dans la coquille, la route sinon. La ronde
           monte l'écran seul ; le contrôle vérifie donc **l'état**, non la
           source, et relève laquelle a servi. *Ma première rédaction exigeait
           l'amorce : elle rougissait pour une raison qui n'était pas un
           défaut.*

           ── Sept contre-essais, chacun attribué ──

           | Défaut réintroduit | Ce qui rougit |
           |---|---|
           | La route redevient permissive | **trois** contrôles, dont le garde des refus déclarés |
           | `list` au lieu de `load` | l'écran entier — huit contrôles par cascade |
           | Les bornes `[0,1]` retirées | le contrôle des deux refus |
           | Le garde du renversement retiré | le même, sur l'autre moitié |
           | Le semis écrase un barème réglé | « un barème déjà réglé n'est pas réécrit » |
           | Le semis ne convertit plus | la conversion, et le barème troué |
           | Le domaine ne complète plus les défauts | « six nombres même sans clé en magasin » |

           Trois contrôles d'écran de plus (46 → **49**) et quatre unitaires
           (120 → **124**). `pr-parametres.js` est **complet : 21 sur 21**, et
           PR passe à **73 gestes exercés sur 88**.

           Un objet de plus dans la table des erreurs normalisées — `seuil`, en
           trois langues —, puisque le refus nomme ce qu'il concerne et que
           l'écran compose la phrase : « Échec de l'opération — Seuil inconnu ».

       5.f.70 [x] **La bibliothèque documentaire — et deux autorités qui ne se parlaient pas** — fait le 5 novembre 2026.

           `pr-bibliotheque.js` portait **1 geste exercé sur 6**, et le seul
           exercé — `triggerFileUpload` — ne faisait qu'ouvrir le sélecteur de
           fichiers. Les cinq autres forment un cycle : choisir un fichier, le
           nommer, le déposer, le télécharger, le retirer. Cinq contrôles
           (49 → **54**).

           ── Ce que le cycle éprouve, et qui n'est pas « le bouton répond » ──

           La propriété forte est l'**identité de l'aller-retour** : les octets
           téléchargés sont, octet pour octet, ceux déposés. Le fichier traverse
           trois conversions — base64 à l'aller dans du JSON, rangement tel quel
           dans l'enregistrement, `Buffer.from(contenu, 'base64')` au retour — et
           une seule mesure les dit toutes.

           Et la règle que la liste doit tenir : **le contenu n'y voyage
           jamais**. `publicDoc` l'ôte de chaque enregistrement rendu, et seule
           la route de téléchargement le restitue. Une liste qui porterait les
           base64 ferait de chaque ouverture de page le transfert de toute la
           bibliothèque.

           ── Le défaut : deux autorités, et l'écart dans les deux sens ──

           La page gardait ses deux gestes sur `APP_STATE.user.role ===
           'Administrateur'` — le rôle M1, dérivé du rôle portail. Les routes,
           elles, opposent le **privilège du module** dans l'espace « PLAN » :
           `CONTRIBUTEUR` pour déposer, `GESTIONNAIRE` pour retirer. Et
           `pr-shell.js` l'écrit en propres termes depuis sa conversion : *« le
           rôle portail (M1) ne sert plus qu'aux écrans d'administration de
           l'AAC »*. Cette page était restée sur l'ancienne lecture.

           L'écart joue dans les deux sens, et le premier est **le cas
           courant** :

           | Compte | Ce que la page offrait | Ce que la route oppose |
           |---|---|---|
           | Administrateur sans privilège accordé (défaut `LECTEUR`) | les deux boutons | **403 sur les deux** |
           | AAC ou inspecteur à qui l'on a accordé `GESTIONNAIRE` | aucun bouton de retrait | **le retrait est permis** |

           Le privilège par défaut étant `LECTEUR`, un administrateur à qui l'on
           n'a rien accordé dans « Gestion des Droits » voyait un bouton qui
           répondait 403 ; et un droit accordé à un inspecteur restait
           **injoignable**. *Un bouton qui mène à un refus et un droit sans
           bouton sont le même défaut, vu des deux côtés.*

           La correction lit le privilège **de base** (`prPrivilegeOn('')`), et
           non le meilleur privilège tous secteurs confondus : c'est le premier
           que `effectivePrivilege` rend quand la route n'a ni domaine ni secteur
           à opposer. Lire le second rouvrirait l'écart dans un sens —
           gestionnaire d'un seul secteur, le bouton paraîtrait, la route
           refuserait.

           ── Deux défauts de plus, trouvés en écrivant les contrôles ──

           · **Le nom du fichier n'était pas échappé.** `handleDocFileSelected`
             posait `value="${baseName}"` en clair : un guillemet dans le nom du
             fichier refermait l'attribut, et le champ ne portait plus que la
             moitié du nom. C'est le même défaut que celui corrigé dans
             `downloadDoc` — dont le commentaire est resté dans ce fichier —, à
             ceci près qu'il porte sur une valeur que l'agent **ne compose pas**
             : il la reçoit avec le fichier. Le fichier d'épreuve de la ronde
             porte donc un guillemet et une apostrophe, et le contrôle exige le
             nom **entier**.

           · **La taille stockée était celle de l'encodage.**
             `Math.round((contenu.length * 3) / 4)` rend la longueur du base64
             **bourrée** — un base64 a toujours une longueur multiple de quatre,
             et les `=` y comptent. Mesuré : 122 octets déposés, **123
             annoncés**. Deux octets ne font pas un défaut d'exploitation, mais
             une colonne qui s'appelle « Taille » doit dire la taille, et c'est
             le même nombre que la borne des 3,5 Mo compare. Le bourrage est
             désormais défalqué.

           ── Ce que la ronde ne peut pas prouver, et qui est dit plutôt que tenu pour acquis ──

           Le compte de la ronde est super-administrateur **et** gestionnaire :
           les deux autorités y concordent, et aucun 403 ne s'y observe. C'est
           donc la **règle de rendu** qui est mesurée, en posant tour à tour
           chacun des cinq états du privilège dans ce que la page lit — ce qui
           est exactement ce que la correction change, et rien de plus. Le 403
           que recevrait un administrateur sans privilège est établi par lecture
           des gardes, non par mesure : *il faudrait un second compte, et la
           ronde n'en a qu'un.*

           ── Sept contre-essais, six qui mordent, et un qui instruit ──

           | Défaut réintroduit | Ce qui rougit |
           |---|---|
           | Le rôle du portail en place du privilège | la règle des deux boutons |
           | Le nom du fichier non échappé | le dépôt (le nom n'est plus entier) |
           | La taille redevient celle du base64 bourré | le dépôt (122 ≠ 123) |
           | `publicDoc` garde le contenu | le dépôt (le base64 voyage) |
           | La borne de taille du client retirée | le refus sans requête |
           | Le retrait ne demande plus confirmation | le retrait refusé puis consenti |
           | **L'ancre de téléchargement détachée** | **rien — 54/54** |

           ── Le contre-essai qui n'a pas mordu, et ce qu'il apprend ──

           Le commentaire de `downloadDoc` affirmait : « détachée du document
           **et** cliquée après un `await`, elle ne télécharge rien et ne dit
           rien ». Détachée de nouveau, **le fichier arrive quand même**. Les
           deux conditions avaient été jointes à tort ; seule la seconde porte,
           et elle porte sur la **durée** : l'attente du serveur épuise
           l'activation utilisateur qui autorise l'enregistrement, et c'est le
           rendu d'un PDF de quelques secondes qui l'a montré sur CARE. Cent
           vingt-deux octets n'épuisent rien.

           *Un contre-essai qui ne mord pas dit quelque chose du contrôle, non
           du code.* Celui-ci dit que la ronde ne peut pas observer ce
           défaut-là : elle éprouve l'aller-retour des octets, non la fenêtre
           d'activation. Le commentaire est corrigé, la limite est écrite dans
           le contrôle, et le fait est mesuré plutôt que laissé à l'intuition.

           Et il ouvre un chantier dont la taille est mesurée, non estimée :
           **six** des neuf chemins de téléchargement du dépôt portent encore ce
           motif — `await fetch`, puis clic fabriqué.

           | Fichier | Ce qu'il télécharge |
           |---|---|
           | `exec-constatations.js` | le classeur des constatations |
           | `exec-checklists-saisie.js` | le classeur d'une checklist remplie |
           | `exec-parametres.js` (deux fois) | les checklists et leurs sous-thèmes |
           | `pr-evaluation-fiche.js` | le classeur d'une évaluation |
           | `pr-parametres.js` | le classeur des indicateurs |
           | `pr-bibliotheque.js` | une pièce de la bibliothèque |

           Les trois autres (`exec-rapports.js`, `pr-evaluations.js`,
           `ramp-stats.js`) composent leur blob **dans le navigateur**, sans
           attente : ils ne sont pas concernés. La conversion des six en vraie
           ancre suivie par le navigateur n'est pas un détail de forme : elle
           déplace le nom du fichier vers l'en-tête `Content-Disposition` — dont
           la forme actuelle, `filename="${encodeURIComponent(nom)}"`, rendrait
           un nom pour-cent-encodé — et elle fait **afficher** par le navigateur
           toute erreur du serveur, ce qui demande une page lisible plutôt qu'un
           objet JSON. C'est un pas à part, et il porte une question de maîtrise
           d'ouvrage.

           ── Une affirmation de ma part, corrigée ──

           J'avais annoncé ces pièces jointes comme « communes à quatre écrans »
           — le suivi, le recours et la qualification de CARE. **C'est faux**, et
           la lecture le dit : CARE dépose en `multipart/form-data` vers
           `POST /m/mesures/upload`, écrit le fichier sur le disque sous un nom
           tiré au hasard, et ne garde dans l'enregistrement qu'un
           `{nom, path, size}` — avec un garde-fou sur la forme du chemin rendu.
           La bibliothèque de PR, elle, range le base64 **dans
           l'enregistrement**. Deux mécanismes sans un octet de code commun, et
           les couvrir ensemble n'aurait rien économisé.

       5.f.71 [x] **Sept chemins de téléchargement qui échouaient sans bruit — et le garde-fou qui en trouve un huitième** — fait le 5 novembre 2026.

           Un téléchargement fabriqué en JavaScript — `fetch`, puis `blob`, puis
           une ancre qu'on clique — **échoue sans bruit**. Entre le clic de
           l'agent et celui du script, l'attente du serveur épuise l'activation
           utilisateur qui autorise l'enregistrement. Rien n'échoue dans le code :
           le blob se crée, `click()` ne lève pas, aucune erreur de console,
           aucune violation de CSP. Seul le fichier n'arrive jamais, et l'écran
           annonce « opération réussie ».

           Constaté le 4 septembre 2026 sur les exports de CARE, où le rendu
           d'un PDF prend quelques secondes — assez pour que l'activation
           expire. Un export instantané, lui, passe : *c'est pourquoi aucune
           ronde ne l'avait vu.*

           ── Ce que le contre-essai de la veille avait mis au jour ──

           Le contrôle du téléchargement d'une pièce de la bibliothèque
           (n° 5.f.70) ne mordait pas quand on détachait l'ancre du document :
           cent vingt-deux octets n'épuisent rien. *Un contre-essai qui ne mord
           pas dit quelque chose du contrôle.* Celui-ci disait que le défaut ne
           se voit qu'à la lenteur, et qu'il fallait donc le chercher par la
           forme.

           ── Le compte, et pourquoi il était faux ──

           J'avais annoncé **six** chemins, mesurés par `grep createObjectURL`.
           Le garde-fou de forme, lui, en a trouvé un **septième** :
           `execGenerateNotificationPdf`, qui pose un `download` sur une ancre
           **détachée**, cliquée après le rendu d'un PDF — le cas exact qui a
           fait écrire la règle, et que mon motif de recherche ne couvrait pas.
           *Un garde de forme voit ce qu'un grep manque, parce qu'il décrit la
           règle au lieu d'en deviner la trace.*

           | Fichier | Ce qu'il télécharge |
           |---|---|
           | `exec-constatations.js` | le classeur des constatations (voie de recours) |
           | `exec-checklists-saisie.js` | le classeur d'une checklist remplie |
           | `exec-parametres.js` (deux fois) | les checklists et leurs sous-thèmes |
           | `exec-dossier-actions.js` | le PDF d'une notification — **trouvé par le garde** |
           | `pr-evaluation-fiche.js` | le classeur d'une évaluation |
           | `pr-parametres.js` | le classeur des indicateurs |
           | `pr-bibliotheque.js` | une pièce de la bibliothèque |

           Les trois autres emplois de `createObjectURL` du dépôt
           (`exec-rapports.js`, `pr-evaluations.js`, `ramp-stats.js`) composent
           leur blob **dans le navigateur**, sans attente : ils ne sont pas
           concernés, et ce sont eux qui disent que le garde n'est pas vide de
           sens.

           ── Ma première correction reproduisait le défaut qu'elle fermait ──

           J'ai d'abord écrit un `oasisTelecharger` qui **fabriquait** l'ancre et
           la cliquait, en se contentant de supprimer le blob. Or c'est l'attribut
           `download` posé sur une ancre **cliquée par du code** qui dépend de
           l'activation : la fonction portait donc le même défaut, en plus
           discret, et aucune mesure ne l'aurait dit.

           Une **navigation** de premier niveau, elle, n'en dépend pas : le
           navigateur la suit toujours, et la réponse étant servie avec
           `Content-Disposition: attachment`, il l'enregistre sans quitter la
           page. `oasisTelecharger(url)` est donc un `window.location.href`, et
           rien d'autre. C'est la voie que `exec-constatations.js` et le
           générateur de RAMP avaient déjà prise, chacun de son côté ; elle vit
           désormais une seule fois.

           ── Ce que cela exige du serveur, et qui n'était pas tenu ──

           Le nom du fichier vient de l'en-tête, non de la page. Trois
           conséquences, portées par `src/telechargement.js` :

           · **Le nom, dans les deux formes de la RFC 6266.** Un nom hors de
             l'ASCII ne tient pas dans un `filename="…"`. Le dépôt portait une
             **troisième** forme, hybride et fausse —
             `filename="${encodeURIComponent(nom)}"` —, qui faisait enregistrer
             « Rapport%20d%27audit » au lieu de « Rapport d'audit ». Et
             l'apostrophe, que `encodeURIComponent` laisse passer, est le
             séparateur du champ `filename*` lui-même.

           · **Un refus devient une page.** Le navigateur **affiche** ce qu'il
             reçoit : un `{"error":"privilege_insuffisant"}` dans un onglet nu
             n'est pas une réponse à un agent qui attendait un fichier. Le
             discriminant est `X-OASIS-Request`, que l'appel d'API du socle pose
             toujours et qu'une navigation ne porte jamais — les appels de
             l'application gardent donc leur JSON, que l'écran traduit déjà.

             La page ne traduit pas le code du refus, et c'est délibéré : les
             codes normalisés ont leurs phrases dans les trois langues **du côté
             du socle**, et une suite vérifie que chaque objet cité y est nommé.
             Recopier cette table ici en ferait une seconde, qui divergerait. La
             page se tient donc à ce que le **statut** dit — cinq cas, qui ne
             référencent pas le vocabulaire des erreurs.

           · **Un POST ne peut pas être une navigation.** Le garde d'origine
             (SEC-06) refuse toute écriture sans `X-OASIS-Request`, en-tête qu'un
             formulaire de navigation ne peut pas poser — et c'est bien ce qui
             arrête un POST forgé depuis un autre site. Une sélection trop longue
             pour une adresse passe donc par un détour en deux temps : le POST
             **dépose** la pièce sous un jeton, et la page **navigue** vers le
             GET qui la sert. RAMP l'avait trouvé pour son générateur de tables ;
             le dépôt vit maintenant une seule fois, avec ses quatre propriétés —
             il expire, il est lié au compte, il est à usage unique, et chaque
             dépôt balaie ce qui a expiré.

           ── Un défaut de plus, trouvé en chemin ──

           Le bouton « Exporter PDF » d'une activité de SURV appelle
           `GET …/notifications/:id/pdf`, **route qui n'existe pas** : aucune
           n'est montée sous ce chemin, aucune route générique ne l'attrape, et
           le relevé dit qu'aucune ronde ne l'a jamais exercé. Le geste passe
           donc **toujours** par son `catch` — l'aperçu, et « imprimez avec
           Ctrl-P ». La branche du haut était du code mort, et c'est elle qui
           portait le patron interdit.

           Elle est corrigée sans être supprimée : le jour où la route est
           écrite, le geste marchera. Écrire cette route est une question de
           maîtrise d'ouvrage — le moteur de rendu existe (`src/pdf.js`,
           puppeteer, déjà employé par CARE), il manque le gabarit.

           ── Ce qui est mesuré, et ce qui ne peut pas l'être ──

           Le garde-fou est un garde de **forme**, et c'est assumé : aucune ronde
           ne peut voir ce défaut, puisqu'il ne se manifeste qu'à la lenteur.
           Des contrôles l'entourent néanmoins :

           | Où | Ce qui est éprouvé |
           |---|---|
           | Unitaires (douze) | les deux formes du nom et leur réversibilité, l'apostrophe et les caractères que la RFC 5987 interdit, un guillemet et un saut de ligne qui ne sortent pas de l'en-tête, la page de refus et sa phrase par statut, le JSON préservé pour l'application, et les quatre propriétés du dépôt |
           | PR (HTTP) | les trois classeurs en pièce jointe nommée des deux formes ; une pièce au nom accentué, réversible, avec son repli sans accent ; le refus en page pour le navigateur et en JSON pour l'application |
           | SURV (HTTP) | le POST qui dépose et ne sert plus, le jeton à usage unique, un jeton inventé, le refus en page, et les deux classeurs de paramétrage |
           | PR (navigateur) | les trois téléchargements aboutissent, et **les trois abandons de navigation sont venus** |

           Et une limite, nommée plutôt que tue : **les cinq exports de SURV ne
           sont exercés par aucune ronde** — le relevé le dit. Leur moitié écran
           est couverte par le seul garde de forme, leur moitié serveur par les
           contrôles HTTP. Cela appartient au chantier SURV.

           ── Le mécanisme des abandons, hissé dans le harnais ──

           Un téléchargement servi en pièce jointe se présente au moniteur de
           requêtes comme un `net::ERR_ABORTED` : le navigateur enregistre le
           fichier et abandonne la navigation. *C'est la signature du geste
           réussi* — et c'est ce qui a fait rougir le collecteur d'incidents de
           PR au premier passage après la conversion.

           RAMP déclarait déjà ses deux abandons ; PR en a trois. Le mécanisme
           vit donc dans le harnais, et un contrôle exige que chaque abandon
           déclaré soit **venu** : si une route perdait son `attachment`, le
           navigateur afficherait le fichier au lieu de l'enregistrer, l'abandon
           n'arriverait plus, et la déclaration deviendrait un filtre muet.

           ── Cinq contre-essais, chacun attribué ──

           | Défaut réintroduit | Ce qui rougit |
           |---|---|
           | L'en-tête perd sa forme encodée | le nom accentué, **et** le guillemet qui ressort du repli |
           | La page de refus retirée de la pièce préparée | le refus lisible, devenu `[object Object]` |
           | Le POST sert le classeur au lieu de le déposer | la préparation par jeton |
           | La pièce préparée n'est plus liée au compte | **deux** contrôles du dépôt |
           | Un export refabrique son téléchargement | le garde de forme, qui le nomme |

       5.f.72 [x] **Une page de SURV que rien n'ouvrait — et un défaut que j'ai cru y voir** — fait le 7 novembre 2026, sur décision de la maîtrise d'ouvrage.

           `exec-notifications.js` portait **3 gestes exercés sur 26**, le fichier
           le moins couvert du module. La mesure a dit pourquoi, et ce n'était pas
           un trou de ronde : **la page « Déclenchement » n'était dans aucune
           barre**.

           La clé manquait à `EXEC_NAV`. L'aiguillage la rendait
           (`case 'declenchement'`), le sas la déclarait, et aucun bouton ne la
           montrait — ni entrée de menu, ni appel de `execNavigateTo`, ni ancre
           d'URL. *Mille cent vingt-cinq lignes, vingt-six gestes, quatre
           onglets : injoignables.*

           ── Le garde-fou avait fait son office, et l'a fait deux fois ──

           Le contrôle « toute page de SURV est atteignable, ou déclarée sans
           chemin » (n° 5.f.2) l'avait **nommée** le 14 octobre 2026, avec les
           trois autres pages sans chemin. Son en-tête disait déjà la règle :
           *« une page que l'aiguillage sait rendre et qu'aucun chemin n'ouvre est
           soit un écran oublié d'un menu, soit du code mort. Les deux se
           corrigent, mais pas de la même façon, et ce n'est pas à la conversion
           d'en décider. »*

           La question est donc allée à la maîtrise d'ouvrage, qui a tranché :
           rendre la page au menu. Et la déclaration devenue périmée a **rougi au
           passage suivant** — l'autre moitié de l'office de ce garde, qui refuse
           une dispense qui ne correspond plus.

           ── Pourquoi la page, et non le code mort ──

           Le menu « Processus » couvre le même circuit par une autre vue —
           formulaire, transitions, accord, fil d'échange —, ce qui a masqué
           l'absence pendant tout ce temps. Mais le **volet des contacts de
           l'organisme** n'a pas d'autre porte, et il édite cinq champs que le
           référentiel du portail n'édite pas : fonction du responsable, fonction,
           courriel et numéro du point focal, contacts additionnels. Les quatre
           premiers sont lus par le formulaire de notification.

           La page est réservée à qui **contribue**, puisque c'est ce que ses
           routes exigent (`CONTRIBUTEUR` pour créer, soumettre et transmettre).
           Une entrée offerte à un lecteur ne mènerait qu'à des 403 — le défaut
           corrigé deux jours plus tôt dans la bibliothèque de PR (n° 5.f.70). Le
           mécanisme de réserve ne connaissait qu'`admin` ; il connaît désormais
           `contribue`, dans le seul endroit qui le lit.

           ── Un défaut que j'ai rapporté et qui n'existait pas ──

           J'ai annoncé ici un second défaut : le sélecteur de validateur
           interrogeant `/api/users`, route du portail qui ne porte pas
           `role_m3` — champ **dérivé** du privilège SURV et composé par la seule
           route du module. J'en concluais que la liste était toujours vide, que
           la soumission d'une notification était **impossible**, et qu'un compte
           AAC recevait un 403 avant de soumettre sans validateur nommé.

           **Rien de cela n'est vrai.** `exec-boot.js` tient une table d'alias
           qui traduit les chemins transverses de PESSCO vers ceux d'OASIS :

           ```
           '/api/users': '/api/m/execution/utilisateurs'
           ```

           L'appel du sélecteur atteignait donc **déjà** la route du module.
           Mesuré dans le navigateur : la liste porte bien un validateur, et il
           n'y a jamais eu ni refus ni repli.

           *Mon erreur est d'avoir mesuré ailleurs que là où le code tourne.* La
           sonde était un appel HTTP direct, passé par le harnais, où l'alias ne
           s'applique pas : j'y ai lu « zéro validateur » et généralisé à ce que
           fait l'écran.

           **Et c'est le contre-essai qui l'a dit.** Réintroduire le prétendu
           défaut n'a fait rougir aucun contrôle — 160/160. J'ai d'abord cherché
           pourquoi mon contrôle ne mordait pas ; c'était le contrôle qui avait
           raison. *Un contre-essai qui refuse de mordre est la seule chose qui
           distingue un défaut d'une histoire qu'on se raconte.*

           L'appel est rendu à la convention du module — le chemin PESSCO, que
           `execRoute` traduit —, et le contrôle garde ce qui est vrai : le
           sélecteur liste au moins un validateur, refuse sans choix, et la
           soumission désigne celui qui a été retenu.

           ── Le second défaut, celui-là réel : un rafraîchissement qui n'avait jamais lieu ──

           Trouvé non par une relecture mais par un **contrôle de restitution** :
           la ronde enregistre les contacts d'un organisme, puis rend la valeur
           d'avant, et pour cela rouvre le volet. Il portait l'ancienne valeur.

           `execSaveContactChanges` appelait `loadSharedData()` — **fonction qui
           n'existe nulle part**, ni dans le module, ni dans le socle, ni dans les
           paquets construits. Sous son garde `typeof … === 'function'`, elle ne
           levait pas : *elle ne faisait rien.* Et le repli lisait
           `window.PESSCO.sharedData.prestataires`, chargé au montage et que rien
           ne rafraîchissait non plus, avant de retomber sur le cache lui-même.

           Ce n'est pas un défaut d'affichage. `EXEC_STATE.data.prestataires` est
           lu dans **treize fichiers** du module : le formulaire de notification y
           prend l'interlocuteur et son courriel, la fiche officielle son
           dirigeant, le tableau de bord ses libellés. Deux conséquences :

           · une notification rédigée juste après la correction aurait porté
             **l'ancien** interlocuteur ;
           · rouvrir le volet pour corriger autre chose aurait **réécrit
             l'ancienne valeur par-dessus la neuve** — le volet se garnit du cache
             périmé, et l'enregistrement renvoie tout le formulaire.

           Un chemin de perte de données, dans l'unique écran qui édite ces
           champs, et que l'on venait de rendre joignable. Le référentiel se relit
           désormais au serveur, qui est le seul à le savoir.

           ── Ce que la mesure a établi du métier, et qui a contraint le parcours ──

           **L'accord ferme l'étape.** `validate-accord` porte le statut à `acte`,
           et l'onglet des envoyés écarte délibérément les `acte`
           (`envoyeItems.filter(n => n.statut !== 'acte')`). La ligne disparaît
           donc, et avec elle le fil d'échange et l'annulation.

           Ma première rédaction validait l'accord d'abord : les deux gestes
           suivants ne trouvaient plus de ligne, et deux contrôles rougissaient
           sur une cause qui n'était pas la leur. Le fil et l'annulation passent
           donc avant, et le parcours **refait le circuit** après l'annulation
           pour atteindre l'accord — dont aucun des trois gestes du module
           n'était exercé par quoi que ce soit.

           Et l'annulation se mesure sur une notification **transmise** : la route
           n'oppose aucun garde de statut, à la différence des quatre autres
           transitions. Le contrôle relève le fait plutôt que de le supposer voulu.

           ── Six erreurs de ma part sur ce seul bloc ──

           Elles forment un motif, et c'est à ce titre qu'elles sont écrites.

           | Erreur | Ce qu'elle a coûté, et la règle |
           |---|---|
           | `onglets[0].click()` sur une liste vide | l'exception a emporté **la suite entière** : aucun des douze contrôles n'a rendu son verdict. *Une sonde ne doit jamais pouvoir casser ce qu'elle observe* — tout accès indexé est gardé |
           | `window.EXEC_MODULE_API` | un `const` de premier niveau est une liaison **lexicale**, absente de `window` — à la différence de `EXEC_STATE`, que `exec-adapters.js` publie. L'adresse devenait « undefined/notifications » |
           | Bloc placé après les autres rondes | j'avais mesuré le jeu d'essai **vierge**, puis placé le bloc là où il ne l'est plus : l'onglet « à notifier » était vide, et douze contrôles rougissaient sur une cause étrangère |
           | Accord validé avant le fil et l'annulation | *l'ordre d'un parcours n'est pas libre* : une étape qui ferme en ferme d'autres |
           | `lieu`, `equipe`, `message` cherchés dans le magasin | la couche de transport **renomme** : `lieu_activite`, `equipe_membres`, `contenu`. Trois fois le même piège, et c'est un trait de ce module |
           | Un défaut rapporté sur une mesure prise hors du client | *la pire des six* : seule la table d'alias d'`exec-boot.js` distingue les deux routes, et elle ne vit que dans le navigateur. Le contre-essai muet l'a dit |

           Et une conséquence qu'il faut dire : faute d'avoir trouvé sa
           notification, le bloc ne l'effaçait pas, l'activité restait consommée,
           et **onze contrôles de la suite existante tombaient en aval**. *Les
           blocs de cette suite ne sont pas indépendants : chacun suppose un
           magasin que le précédent lui a rendu*, et le dernier contrôle du mien
           exige précisément cette restitution.

       5.f.73 [x] **Les trois dernières pages sans chemin — et les trois défauts qu'ouvrir leur porte a obligé à corriger** — fait le 8 novembre 2026, sur décision de la maîtrise d'ouvrage.

           La table `PAGES_SANS_CHEMIN` est **vide**. Les quatre pages que le
           garde d'atteignabilité avait nommées le 14 octobre 2026 (n° 5.f.2)
           sont tranchées : trois rendues à la barre, une effacée.

           ── Ce que la mesure a dit de chacune ──

           Prise le 8 novembre 2026, sur un jeu portant trois dossiers — un
           ouvert, un clos, un archivé par la route du module —, chaque page
           forcée dans le navigateur :

           | Page | Texte rendu | Gestes rendus | Propre à elle seule |
           |---|---|---|---|
           | `execution` | 1 166 car. | 9 | `execDeleteDossier` — les deux autres boutons ouvrent le volet, atteignable par les constatations |
           | `prestataires` | 900 car. | 14 | trois tris, trois onglets, `execArchiveDossier` |
           | `prestataire_home` | 148 car. | **0** | rien : un titre, le nom de l'organisme, une icône, une phrase |

           *Trois pages, trois questions différentes.* Les présenter comme une
           seule aurait obtenu une seule réponse, et deux d'entre elles
           auraient été mauvaises.

           ── Le premier défaut : deux conventions d'archivage, une seule lue ──

           Le module marque l'archivage d'un dossier par un **champ**,
           `archive`, posé par `PUT /dossiers/:id/archiver`
           (`src/modules/execution/routes-etats.js`) avec sa date et son auteur,
           réservé au super-administrateur et refusé sur un dossier non clos.
           C'est ce champ que les États lisent, et le tableau de bord, et le
           serveur.

           L'écran « Dossiers » avait la sienne : il écrivait **`statut:
           'archive'`** par le PUT générique — celui qui recopie dans
           l'enregistrement tout ce qu'on lui donne sans rien vérifier — et
           relisait `statut === 'archive'` en **six** endroits. Mesuré sur un
           dossier clôturé, les deux chemins côte à côte :

           | | le geste de l'écran | la route du module |
           |---|---|---|
           | `statut` | `cloture` → **`archive`** | `cloture`, conservé |
           | `archive` | **absent** | `1` |
           | `date_archivage` | vide | horodatée |
           | `archive_par` | vide | le compte |
           | réserve au super-administrateur | **tombée** | tenue |
           | exigence d'un dossier clos | **tombée** | tenue |

           Quatre conséquences, et la quatrième est la plus traître : le statut
           réel du dossier était **détruit** — plus rien ne disait s'il avait
           été clos ou laissé ouvert ; le dossier n'apparaissait pas dans les
           archives, qui lisent l'autre champ ; aucune trace de qui ni quand ;
           et, dans l'autre sens, un dossier archivé par la vraie route
           s'affichait ici parmi les **clôturés**, l'onglet des archives
           annonçant zéro. Les deux sens ont été mesurés avant et après.

           *Un statut n'est pas un drapeau. Les confondre perd celui des deux
           qui porte le sens.*

           ── Le second : deux suppressions pour un même effet, deux gardes ──

           `DELETE /dossiers/:id` emporte le dossier, **sa notification et tous
           ses échanges** — l'activité redevient « à notifier », et ce qui s'est
           dit entre l'Autorité et l'organisme disparaît. Le geste de l'écran ne
           demandait qu'un **oui/non**. Le même effet, offert par le menu
           « États », exige de **saisir la référence** de l'activité.

           La garde la plus forte des deux a été posée sur celle qui ne l'avait
           pas, **avant** que la page ne s'ouvre. Reste une asymétrie que le code
           ne décide pas, et qui est écrite sur place : le serveur réserve ce
           chemin aux administrateurs, là où celui des États est réservé au
           super-administrateur. Deux autorités pour un même effet.

           ── Le troisième, auquel le premier a mené ──

           Si l'écran posait le statut d'un dossier par le PUT générique, c'est
           que ce PUT le laissait faire. Mesuré, les deux appels à la suite sur
           le **même** dossier ouvert :

           | Appel | Réponse |
           |---|---|
           | `PUT /dossiers/:id/close` | **400** — « Un rapport transmis est requis pour clôturer » |
           | `PUT /dossiers/:id` avec `{ statut: 'cloture' }` | **200**, et le dossier est clos |

           *Toutes les gardes de transition d'un dossier étaient donc
           facultatives.* Et celle-là n'est pas une formalité : `/close` rend du
           même geste les constatations **opposables** à l'organisme — la route
           porte elle-même le commentaire expliquant qu'elle fait les deux
           ensemble, pour qu'un échec au milieu ne laisse pas un dossier clos
           dont les constatations ne le sont pas. Clôturer par le PUT générique
           sautait cette seconde moitié.

           La même mesure a montré trois autres passages : `archive: 1` avec un
           auteur forgé et une date de 1970 ; un statut qui n'existe nulle part,
           accepté et conservé ; et un champ inventé par le client, persisté.

           Les **deux** seuls appelants de cette route n'envoient que du contenu
           — mesuré, pas supposé. Elle refuse donc les clés du cycle de vie et de
           l'identité, avec un 400 nommé plutôt qu'un rejet silencieux. Trois
           contrôles dans la suite HTTP, et ils se tiennent ensemble :

           | Contre-essai | Verdict |
           |---|---|
           | liste réservée vidée, `{ statut: 'cloture' }` | **rouge** — 200, et `cloture` en base |
           | liste réservée vidée, `{ archive: 1 }` | **rouge** — 200, `archive: 1`, auteur « personne » |
           | le contenu (`conclusion`) passe toujours | **vert** dans les deux cas |

           Le troisième est celui qui compte : sans lui, on aurait pu fermer la
           route entière et croire l'avoir gardée. `execution` passe de 118 à
           **121 contrôles**.

           Une inexactitude relevée au passage : pendant ce contre-essai, un
           contrôle nommé « le PUT générique ne pose pas le statut » est resté
           vert. Il porte sur les **constatations**, non sur les dossiers — il ne
           pouvait pas mordre. Sa route, elle, **écarte** les champs réservés en
           silence au lieu de refuser, et c'est justifié chez elle : ses
           appelants renvoient le formulaire entier, champs réservés compris.
           Refuser y casserait l'enregistrement ordinaire. Les deux conventions
           voisines sont désormais expliquées sur place.

           ── Pourquoi un garde de forme, et non un contrôle d'écran ──

           Les deux défauts vivaient derrière une porte fermée : **aucune ronde
           ne peut cliquer un bouton que rien n'affiche**. Le garde est donc dans
           `taille.smoke.js` — aucun code de SURV ne prend « archivé » pour un
           statut de dossier, ni en écriture ni en lecture —, et il tient la
           correction indépendamment de ce que la maîtrise d'ouvrage décide de la
           page. Contre-essayé dans les deux moitiés : l'écriture remise, il
           rougit ; une lecture remise, il rougit. Et il **ne rougit pas** sur
           `p.statut === 'archive'` de la liste des plans archivés, qui porte
           légitimement cette convention — un garde qui mord sur le juste ne
           garde rien.

           `taille` passe de 69 à **70 contrôles**.

           ── Les trois décisions, et ce qu'elles ont coûté ──

           | Page | Décision | Ce qui a été fait avant d'ouvrir |
           |---|---|---|
           | `execution` | **rendue à la barre** | la suppression demande la référence saisie — cinq clés de traduction en trois langues |
           | `prestataires` | **rendue à la barre** | l'archivage écrit `archive`, les six lectures suivent |
           | `prestataire_home` | **supprimée** | son cas d'aiguillage, sa fonction de rendu, son entrée du sas et ses deux traductions dans les trois langues |

           *Ouvrir une porte, c'est répondre de ce qu'il y a derrière.* Deux des
           trois pages rendues portaient un défaut que leur inaccessibilité seule
           empêchait de nuire ; la question n'était donc pas « faut-il l'ouvrir »
           mais « qu'est-ce qu'on ouvre ».

           ── Ce que la ronde éprouve maintenant, et ce qu'elle a cessé de faire ──

           Le ménage de la ronde du dossier se faisait **par l'API**, faute de
           page. Il se fait désormais par le geste de l'écran : le tableau masque
           les dossiers clôturés, son filtre de statut les rend, une référence
           fausse n'emporte rien, et la bonne emporte la chaîne entière. *Un
           contrôle qui appelle la route prouve que la route marche, non que le
           bouton l'atteint* — et c'était la seule raison pour laquelle il
           appelait la route.

           L'écran « Dossiers » est éprouvé là où la ronde vient de clôturer :
           ses trois onglets, le tri d'une colonne, l'archivage et ce que le
           serveur en retient, le passage de la ligne d'un onglet à l'autre, et
           la restitution — le dossier est désarchivé en partant, pour que les
           blocs suivants le trouvent comme ils l'ont toujours trouvé.

           ── Ce que la couverture y gagne, et le compte des contrôles ──

           SURV passe de **180 à 185 gestes exercés sur 316**. Les cinq sont
           ceux des deux pages rendues : `execDeleteDossier`,
           `execArchiveDossier`, `execSortDossiersClotures`,
           `EXEC_STATE.dossierPageTab` et `EXEC_STATE.filters.statut`. Rien
           n'est perdu, et **le dénominateur ne bouge pas de 316** — ce qui est
           la preuve, et non l'argument, que la page effacée ne portait rien.

           | Suite | Avant | Après |
           |---|---|---|
           | `taille` | 69 | **70** |
           | `execution` (HTTP) | 118 | **121** |
           | `surv` (navigateur) | 160 | **170** |

           Le garde de couverture a été contre-essayé lui aussi : la dispense
           réglée à 184 rougit en nommant l'écart, et à 185 elle passe. *Un
           chiffre déclaré qui ne vaut pas la mesure n'est pas une dispense,
           c'est une fiction.*

           ── Un contrôle vert qui vivait d'un cache périmé ──

           Remplacer le ménage par le geste a fait rougir **deux contrôles du
           tableau de bord**, qui n'avaient rien à voir avec lui. Le geste
           appelle `execRefreshDynamic()`, l'appel d'API non : le cache du
           client gardait donc une notification et des constatations que le
           serveur n'avait plus, et ces deux contrôles vivaient de cette
           péremption.

           | Contrôle | Ce dont il vivait |
           |---|---|
           | le filtre « non initiée » de la piste | `execAvancement` rend `non_initiee` dès qu'il n'y a pas de notification. Sans cache périmé, les **deux** activités du jeu le sont, et cocher le filtre ne restreint plus rien |
           | les boutons d'année du formulaire de statistiques | la rangée se compose des années des **constatations**. Sans aucune, la rangée n'existe pas, et il n'y a plus rien à cliquer |

           Rétablir le ménage par l'API les aurait rendus verts, et aurait
           conservé deux contrôles qui passent sur une fiction. Le régime est
           donc **fabriqué** — une notification en brouillon pour qu'une
           activité se distingue de l'autre, une constatation directe pour
           qu'une année existe —, et rendu à la fin, avec un contrôle pour
           chacun des deux gestes. C'est le patron que cette suite applique
           partout ailleurs ; ces deux contrôles-là en étaient dispensés par
           accident.

           *Un contrôle qui dépend de données que la ronde a déjà détruites
           mesure la péremption du cache, non l'écran.*

           ── Trois erreurs de ma part sur ce bloc ──

           | Erreur | Ce qu'elle a coûté, et la règle |
           |---|---|
           | Une sonde lancée avant de garnir le jeu d'essai | les trois pages rendaient leurs barres de filtres et rien d'autre : **la fixture des tests n'a ni dossier ni notification**, et je l'avais confondue avec `data/`. La première mesure donnait 6 gestes là où il y en a 9 |
           | Un diagnostic annoncé avant d'être éprouvé | j'ai attribué les deux rouges du tableau de bord à des filtres que mon bloc laissait posés, corrigé cela, annoncé le remède — et la ronde a rendu **le même rouge**. La vraie cause était l'inverse : non ce que je laissais, mais ce que je ne laissais plus. *Un remède qu'on annonce avant de l'avoir mesuré n'est qu'une hypothèse qui s'habille* |
           | Un rouge prédit qui n'est pas venu | j'ai annoncé qu'un de mes contrôles rougirait, les trois onglets rendant le même balisage à vide. **Il n'a pas rougi** — les trois rendent trois empreintes distinctes. Mon relâchement à « au moins deux » reste un choix de robustesse, et je ne le présente pas comme la correction d'un rouge |

       5.f.74 [x] **Un bouton « Exporter PDF » qui n'exportait rien, et le document qui était déjà écrit** — fait le 8 novembre 2026.

           `execGenerateNotificationPdf` appelait `GET …/notifications/:id/pdf`.
           **Cette route n'existe pas** : aucune n'est montée sous ce chemin, et
           il n'y a pas de route générique qui l'attrape. L'appel rendait donc
           toujours un 404, le geste tombait toujours dans son repli — l'aperçu
           dans le volet, et « imprimez avec Ctrl-P » —, et son libellé
           promettait ce qu'il ne faisait pas.

           Sa seconde branche était morte aussi : une ancre vers
           `dossier.notification_pdf_path`, champ que **rien n'écrit nulle part**
           dans le dépôt, serveur compris — et qui portait un `download`, le
           patron que le garde de forme interdit depuis le 5 novembre (n° 5.f.71).

           ── Pourquoi personne ne l'avait vu ──

           Parce qu'aucune ronde n'avait jamais cliqué ce bouton : le relevé le
           disait déjà, et c'est tout. Le contrôle de la console de cette suite
           relève la **réponse** et non le seul message, et le contre-essai l'a
           nommé dès le premier clic, avec son adresse :

           > `404 /api/m/execution/notifications/notif_72227c34/pdf`

           *Un geste que rien n'exerce ne ment à personne, et c'est pourquoi il
           peut mentir longtemps.*

           ── Ce que j'avais annoncé, et ce que la mesure a corrigé ──

           J'avais présenté ce point comme une décision de maîtrise d'ouvrage :
           écrire la route, le moteur de rendu existant (`src/pdf.js`, puppeteer)
           mais pas le gabarit. **C'était un mauvais cadrage.**

           Ce module n'a jamais produit de PDF au serveur, et n'en produit
           nulle part. Sa convention est de composer un document HTML dans le
           client, de l'ouvrir en fenêtre, et que ce document porte lui-même son
           impression — `execDownloadRapport` le fait pour le rapport
           d'activité, et la ronde de SURV éprouve déjà le produit de ce geste.
           Ce bouton était le seul à ne pas la suivre.

           Et le corps de la fiche était **déjà écrit** : `exec-fiche.js` compose
           un `official-doc-page` complet, son en-tête disant « présentation de
           document officiel, prête à imprimer sur papier ». Il était seulement
           **irrécupérable** — composé au milieu de `_showNotificationPreview` et
           remis directement au volet, d'où rien ne pouvait l'en tirer.

           *Le document n'existait pas faute que son corps fût accessible, et non
           faute d'être écrit.* Le troisième paramètre qu'`execDownloadRapport`
           porte déjà pour exactement la même raison — « le même document sert à
           l'aperçu intégré : on le renvoie sur demande » — a suffi.

           ── Les feuilles de style vont par lien ──

           Les classes du document vivent dans les feuilles du module :
           `.official-doc-*` dans `exec-documents.css`, les `.fiche-*` dans
           `exec-processus.css`, les règles d'impression dans
           `exec-impression.css`. Les recopier dans une chaîne JavaScript en
           ferait une **seconde** source, qui divergerait au premier ajustement
           de la fiche — le défaut que ce dépôt a rencontré le plus souvent. La
           fenêtre ouverte hérite de l'origine de celle qui l'ouvre, et une
           adresse absolue y suffit.

           Un PDF au serveur aurait par ailleurs exigé Chromium, que
           `DEPLOYMENT.md` déclare hors de portée du plan gratuit — « le rendu
           PDF exige le plan Starter ». Le document du client ne coûte rien de
           cela.

           ── Trois contrôles, et deux contre-essais qui ne disent pas la même chose ──

           | Contre-essai | Ce qui rougit | Ce qu'il établit |
           |---|---|---|
           | le geste rendu à la route absente | les **trois** contrôles de la fiche, **et** celui de la console qui nomme le 404 avec son adresse | que le document n'est pas composé, et que la route n'existe pas |
           | les feuilles retirées du document | **un seul**, celui des feuilles — les deux autres restent verts, et son détail le dit : `{"fiche":true,"titre":"NOTIF-2026-001","officiel":true,"feuilles":0}` | que ce contrôle mord sur sa propre propriété |

           Le second était nécessaire précisément parce que le premier emportait
           les trois d'un coup. *Un contre-essai qui fait tout rougir ne dit pas
           lequel des contrôles tient quoi.*

           ── Couverture ──

           SURV passe de 185 à **186 gestes exercés sur 316** :
           `execGenerateNotificationPdf`, qui n'avait jamais été pressé.
           `exec-fiche.js` passe de 7 à **8 noms sur 11**.

           L'inventaire gagne **trois occurrences et aucun nom** :
           `window.print`, `window.close` et `window:load` du document produit
           portent des noms qu'`exec-rapports.js` déclarait déjà, et les deux
           premiers restent non exercés pour la même raison que leurs pareils —
           ils vivent dans la fenêtre que le geste ouvre, où le mouchard
           n'instrumente rien.

           `surv` passe de 170 à **173 contrôles**.

       5.f.75 [x] **Cinq routes qui détruisent, trois façons de s'en garder** — fait le 8 novembre 2026, sur décision de la maîtrise d'ouvrage.

           Le module porte cinq routes destructrices. Elles se gardaient de
           trois façons différentes, et aucune ne ressemblait aux autres.

           | Route | Garde mesurée |
           |---|---|
           | `DELETE /dossiers/:id` | gestionnaire du module, **toutes portées confondues** |
           | `DELETE /constatations/:id` | idem |
           | `DELETE /rapports/:id` | idem, **et aucune garde de statut** |
           | `DELETE /activites/:id` | idem |
           | `DELETE /activites-en-cours/:id` | rôle portail **SUPERADMIN** du compte réel, **aucune portée** |
           | `PUT /activites-en-cours/:id/reinitialiser` | gestionnaire **et** validateur de la portée |

           `R.isAdmin` répond « ce compte est gestionnaire quelque part » :
           `meilleurPrivilege` le dit de lui-même — « toutes portées
           confondues ». C'est juste pour ce qu'il garde par ailleurs, qui n'a
           pas de portée : les délais du processus, les référentiels, les
           paramètres du module. Mais quatre routes **destructrices** s'y
           adossaient, sur des objets qui en ont une.

           Conséquence, mesurée : **un gestionnaire dont la portée est un
           secteur pouvait détruire dans tous les autres.** Le contre-essai l'a
           reproduit — le dossier d'un autre secteur effacé, `200`, et six
           contrôles tombés en aval avec lui.

           ── Ce que la maîtrise d'ouvrage a tranché, et en deux fois ──

           La portée est exigée partout, et **le privilège du module suffit** :
           le rôle portail n'entre pas en ligne de compte. Une seule règle pour
           les six — `peutDetruire`, gestionnaire **de la portée de l'objet**.

           La décision a été prise deux fois, et il faut dire pourquoi. **Ma
           première question décrivait faussement la cinquième route** : je
           l'avais annoncée comme exigeant « SUPERADMIN ou ADMIN et le privilège
           du module », ayant lu `peutAdministrer`, qui garde l'archivage et
           l'arrêt — non la suppression, qui exige le seul rôle portail
           SUPERADMIN. La question a été reposée sur la mesure corrigée, et la
           réponse n'a pas changé.

           C'est donc un **élargissement assumé** de cette route-ci : la
           destruction définitive d'une activité passe du super-administrateur du
           portail à tout gestionnaire dans sa portée. Il est cohérent — supprimer
           le dossier de l'activité emporte déjà la même cascade, et cette
           suppression-là était ouverte au gestionnaire. Les deux gardes qui
           restent ne sont pas de niveau : une constatation reprise par « Mesures
           d'Application » rend l'activité indestructible, et l'écran exige la
           référence saisie.

           *Une mesure fausse ne se rattrape pas en gardant la décision qu'elle a
           obtenue : elle se reprend, question comprise.*

           ── Le troisième patron existait déjà, et c'était le bon ──

           `reinitialiser` tenait « gestionnaire et validateur de la portée », et
           refusait sous le code `gestionnaire_portee` — « au gestionnaire du
           module, sur sa portée », que le socle traduisait depuis toujours pour
           cette seule route. La règle était donc dans le module, en un seul
           endroit, et c'est elle qui a été généralisée. `peutDetruire` demande
           « gestionnaire **de** la portée », ce qui est plus strict sur l'axe du
           privilège : nul n'y gagne un droit.

           Les cinq refus portent désormais ce code, et non `administrateurs`.
           *Un gestionnaire qui détient une portée ne doit pas lire qu'il n'a pas
           le privilège.*

           ── Un rapport transmis ne se supprime pas ──

           `DELETE /rapports/:id` n'avait **aucune garde de statut** : un rapport
           `transmis` — l'acte envoyé à l'organisme surveillé — s'effaçait comme
           un brouillon, et par `db.remove`, qui ne retient pas son auteur.

           Il est refusé (409 `rapport_transmis`). Les versions antérieures et
           les brouillons restent supprimables, et l'effacement **marque** au
           lieu de détruire, par le geste que le magasin porte depuis le
           3 octobre 2026 : `retire_le`, `retire_par`, et l'enregistrement
           disparaît de toutes les listes. La politique de conservation le dit du
           magasin entier — « actes de surveillance […] l'effacement reste une
           décision de l'autorité » : une décision, donc, mais qui laisse sa
           trace.

           **Une inconséquence reste, et elle est volontaire** : `removeDossier`
           détruit les rapports d'un dossier qu'on efface, et son commentaire en
           donne la raison — on efface alors le dossier entier, et plus rien n'y
           renvoie. Ici on retire **un** rapport d'un dossier qui vit. Ce n'est
           pas le même geste, et l'aligner demanderait un mandat qui n'a pas été
           donné.

           ── La garde d'écran reste grossière, et c'est le partage du module ──

           Le client ne connaît que le meilleur privilège, jamais les portées —
           le module l'écrit déjà : « le serveur revérifie ». Un gestionnaire
           verra donc le geste sur un objet hors de sa portée, et recevra un
           refus qui nomme la portée.

           Ce n'est pas le cas de la page « Déclenchement » (n° 5.f.72), où
           **tous** les gestes étaient refusés à un lecteur et la page entière
           inutile. Ici le geste marche dans la portée et refuse dehors, et le
           module fonctionne déjà ainsi pour l'archivage et l'arrêt.

           La garde de la suppression définitive a suivi la route :
           `execEtatsEstSuperadmin()` est partie — devenue sans emploi, et
           retirée — pour `_execIsAdmin()`, sans quoi la maîtrise d'ouvrage aurait
           confié un droit que rien n'offre.

           ── Sept contrôles, et trois contre-essais ──

           Le bloc éprouve la règle sur un **compte réel dont la portée se
           déplace** : posée sur un autre secteur, le geste est refusé et le
           dossier est toujours là ; posée sur le secteur du dossier, la version
           dépassée d'un rapport part et le transmis refuse. Le compte est rendu
           à sa portée d'origine, et un contrôle l'exige.

           | Contre-essai | Ce qui rougit |
           |---|---|
           | la règle oublie la portée | le contrôle de portée : `200`, et le dossier d'un autre secteur **détruit** — six contrôles tombent en aval |
           | le rapport transmis redevient supprimable | **un seul** des deux contrôles de rapport ; celui de la version dépassée reste vert |

           `execution` passe de 121 à **128 contrôles**.

           ── Ce qui reste ouvert, et qui est hors de ce tour ──

           `routes-notifications.js` laisse un gestionnaire **toutes portées
           confondues** modifier la notification d'un autre. C'est une écriture,
           non une destruction, et elle sort du mandat donné ici — mais c'est le
           même `isAdmin` scope-aveugle sur un objet qui a une portée.

       5.f.76 [x] **Un écran de comptes que rien n'exerçait, et ce qu'il cachait** — fait le 9 novembre 2026.

           `exec-utilisateurs.js` portait **2 gestes exercés sur 10**. L'écran se
           rendait — la ronde des cinq pages de la vue Prestataire l'ouvrait, et le
           contrôle « chaque page se remplit » passait. Aucun de ses boutons n'était
           cliqué. C'est le pire des états : la page est verte, et ce qu'elle *fait*
           n'est mesuré par rien.

           C'est l'écran par lequel un organisme tient ses propres comptes : créer,
           confier des droits, réinitialiser un mot de passe, le **révéler en clair**.
           L'exercer a montré trois choses que personne ne cherchait.

           **Six libellés sur sept s'affichaient en clé brute.** Le fichier demandait
           ses libellés à `pt`, une table de quinze libellés français que le portage
           PESSCO avait laissée à côté de celle du module — avec des clés reprises de
           PR, dont la table les porte. `pt` rendant la clé quand elle manque, le mot
           de passe généré s'annonçait par « password_gen », la fenêtre de l'œil
           s'intitulait « confirm_admin_password », et son champ se nommait
           « password ». Chaque appel portait un repli français écrit à côté —
           `typeof pt === 'function' ? pt('password_gen') : 'Mot de passe'` — et
           **aucun ne pouvait servir** : il gardait de l'absence de la *fonction*,
           quand c'est la *clé* qui manquait. *Un repli placé sur la mauvaise
           défaillance est une précaution qui rassure et ne protège pas.*

           Les sept appels passent par `te`, la table du module — trois volets, gardée
           par la suite « traductions ». La seconde table et sa fonction sont
           retirées : elles n'avaient plus d'appelant, et c'est leur **silence sur
           leurs manques**, non un oubli, qui a produit le défaut.

           **Le périmètre des routes était plus large que celui de la liste.** La
           liste écarte les comptes sans accès à ce module ; `cible()` ne regardait
           que le rattachement. Mesuré sur un compte créé depuis SURV puis rattaché au
           seul module RAMP : absent de la liste de SURV, et pourtant, depuis SURV,
           réinitialiser son mot de passe rendait **200**, le révéler en clair
           **200**, modifier ses droits **200**, le détruire **200**. Le droit
           « utilisateurs » étant propre à chaque module, un agent à qui l'on confie
           les comptes dans un module seul pouvait saisir le mot de passe d'un collègue
           qui n'a jamais eu accès qu'à l'autre. `cible()` applique désormais le même
           filtre que la liste : 404, pour toutes les routes.

           **Une route détruisait un compte du portail, qu'aucun écran n'offrait.**
           Sept comptes puis six, mesuré. Les deux écrans qui servent ces routes n'ont
           qu'un bouton « Désactiver », avec la raison écrite à côté : « plutôt que le
           supprimer : l'historique reste lisible ». Rien ne l'appelait. Et elle n'avait
           rien de la cérémonie que le portail exige pour le même geste
           (`DELETE /api/users/:username`) : celui-là réserve l'effacement au
           super-administrateur, redemande son mot de passe, emporte la fiche du
           répertoire du personnel, ferme les sessions ouvertes, et **écrit au journal
           d'audit**. Celle-ci ne faisait aucun des cinq, et l'ouvrait à
           l'administrateur d'un organisme. Retirée ; le droit à l'effacement reste
           servi par la route du portail et sa cérémonie.

           **Deux contrôles de la campagne rougissent désormais sur ces défauts, et un
           garde-fou ferme la classe entière.** Sept contrôles de navigateur exercent
           les sept gestes — la recherche, la création avec un seul droit confié, l'œil
           qui refuse un mauvais mot de passe puis rend le temporaire, la fenêtre qui
           se rouvre garnie, la désactivation qui n'efface pas, la réinitialisation et
           le courriel qu'elle compose. Sept contrôles HTTP déplacent l'accès au module
           **entre deux requêtes** pour voir les trois routes passer de 200 à 404. Et
           « taille » refuse qu'un écran demande à sa table une clé qu'elle ne porte
           pas : cinq écrans, 2 400 clés demandées, **aucune dispense** — ce que la
           suite « traductions » ne regardait pas, ne gardant que l'accord des trois
           volets entre eux.

           **Trois de mes propres fautes, que les contre-épreuves ont dites.**

           La première est la plus instructive. Mon contrôle « aucune route du module
           ne détruit un compte » passait **route remise** : le compte venait d'être
           sorti du module par le contrôle précédent, et le périmètre masquait la
           route. Deux gardes en série, dont le second n'était pas éprouvé. L'accès est
           rendu avant la tentative ; alors seulement il ne reste, entre la requête et
           un compte détruit, que l'absence de la route. *Un contrôle qui passe pour
           une autre raison que celle qu'il annonce ne garde rien — et seule la
           contre-épreuve le dit.*

           La deuxième : le garde-fou des clés a rougi sur **mon propre analyseur**, et
           non sur CARE. Il ne traversait pas les commentaires, et une apostrophe
           française y ouvrait une chaîne fantôme qui avalait le reste de la table —
           cinq clés annoncées absentes qui y étaient. La suite « traductions » le
           savait et le disait dans son commentaire ; je l'ai réappris.

           La troisième est dans le harnais. `abandonsAttendus` rangeait l'abandon vu
           comme une seule chaîne, « <motif> <chemin> », puis éprouvait les
           déclarations contre cette chaîne : un champ nommé `chemin` confronté au
           motif collé devant. Une déclaration ancrée au début du chemin — `/^mailto:/`
           — ne pouvait **jamais** correspondre, et le contrôle déclarait manquant un
           abandon qui figurait en clair dans son propre relevé. Les deux rondes qui
           s'en servaient n'avaient pas rencontré le défaut, leurs chemins commençant
           par un `/` au milieu de la chaîne : leur motif n'était pas ancré par
           dessein, mais par chance. Les deux faces se relèvent désormais séparées.
           *Un garde qui rend impossible la forme la plus naturelle de sa propre
           déclaration mentait sur ce qu'il mesurait.*

           **Laissé ouvert, et nommé.** `et()`, dans `exec-i18n.js`, lit la table du
           portail avec le même repli « ou la clé » et n'a plus aucun appelant — comme
           `pt` avant ce jour. Son homologue de PLAN non plus. Ce sont deux fonctions
           mortes du même modèle, et le garde-fou des clés ne les voit pas : il ne
           regarde que les tables des modules. Elles tombent avec le prochain passage
           sur ces deux écrans.
       5.f.77 [x] **La décision qu'aucune assertion ne gardait** — fait le 9 novembre 2026.
           `exec-constatations.js`, 61 occurrences, **32 non exercées** : le plus gros
           gisement de SURV après l'avoir ouvert. C'est l'écran des écarts constatés —
           le cœur métier du module — et son circuit de prononcé n'était éprouvé que
           par son issue : « validée, et la transmission lui est offerte ».

           ── Trois clics qui ne touchaient rien, et que rien ne disait ──

           La ronde de la constatation directe cliquait **la poignée** du panneau de
           commentaires, puis « Ajouter », puis « Enregistrer ». Mesuré : à
           l'ouverture le panneau est **déjà déplié** — `EXEC_CD_COM.replie` vaut
           `false`. Le premier clic le **repliait** donc, et un panneau replié se
           réduit à sa poignée : les deux boutons suivants **n'existaient plus**.
           `saisie` valait 0 après les trois clics, et aucun commentaire n'était parti
           au serveur. La zone de texte visée par `[...textarea].pop()` n'existait pas
           non plus — ce volet n'en porte aucune hors du panneau.

           Le relevé des gestes le disait depuis le premier jour :
           `execCdAjouterCommentaire` et `execCdEnregistrerCommentaires` non exercés,
           quand `execCdBasculerCommentaires` l'était. Personne ne l'avait lu. Et rien
           n'avait rougi, pour une raison simple : **aucune assertion ne portait sur
           ces trois clics**. Ils étaient là pour couvrir des gestes, non pour
           éprouver un résultat.

           C'est le pendant du défaut nommé la veille (n° 5.f.76), et il est pire. Un
           contrôle qui passe pour une autre raison que celle qu'il annonce garde au
           moins quelque chose. *Un clic sans assertion ne garde rien, et ne se trahit
           même pas : il passe pour du travail fait.* Les trois sont retirés, et le
           panneau est éprouvé dans l'ordre que l'écran impose — on ajoute d'abord, on
           replie ensuite.

           ── Un titre que la création jetait ──

           Le formulaire porte un champ « Titre » en section B « Constat ». Il l'écrit,
           la route de modification l'accepte, le volet le rend. **La route de création
           ne le portait pas** : mesuré, une constatation créée avec « UN TITRE QUE LA
           RONDE SAISIT » relue ne porte **aucune clé** `titre`, et son champ rend
           « — ». Le titre ne revenait qu'au premier enregistrement suivant, par le
           PUT — de sorte que le champ *semblait* fonctionner à qui modifiait, et
           jamais à qui créait.

           Le repli `cas_type: … || d.titre` compensait cette absence en logeant le
           titre dans le **type de cas** — un `<select>` dont aucune option ne vaut une
           phrase libre : le titre disparaissait de l'un sans paraître dans l'autre.
           Et le service publié aux Mesures d'Application lisait `cas_type || titre`,
           c'est-à-dire la compensation plutôt que le champ. Les deux champs sont
           distincts partout ailleurs — section B pour le titre, section C
           « Traitement » pour le cas, deux entrées du PUT, deux `roField` du volet :
           ils le sont désormais à la création. Le service publié lit `titre ||
           cas_type` : les constatations antérieures gardent leur titre là où il était
           logé, les nouvelles portent le leur.

           ── Ce que l'écran fait, une fois exercé ──

           Le panneau de commentaires est le seul endroit du module où une décision se
           **motive champ par champ**. Le valideur annote — « Description : ne nomme
           pas l'exigence manquée » —, ces annotations vivent par **versions**, et le
           renvoi les transmet **comme motif** : pas de double saisie, et le rédacteur
           relit en tête de son formulaire exactement ce qui lui est demandé. La
           version se fige au prononcé ; le tour suivant en ouvre une autre, et
           l'historique des tours se relit, replié.

           Vingt-deux contrôles en navigateur parcourent le circuit entier, chaque
           palier relu **chez le serveur** : la ligne qui déplie son détail et la
           colonne d'actions qui arrête le clic ; un commentaire ajouté, visé sur un
           champ, rédigé — la cible redessine, la frappe non, sans quoi elle se
           perdrait ; un second retiré **par son rang**, le premier gardant son texte ;
           l'enregistrement qui ouvre une version chez le serveur ; la poignée qui
           replie et rend ; une étape du fil consultée ; la fenêtre du renvoi qui
           rappelle le commentaire dont elle fera le motif ; le renvoi prononcé, qui
           fige la version et journalise la décision ; la constatation rouverte par le
           geste de sa ligne, garnie ; une référence réglementaire posée par Entrée, et
           la même qui ne se dédouble pas ; le délai changé qui recalcule l'échéance ;
           une preuve versée ; la fiche imprimée ; « Soumettre » qui enregistre et
           resoumet d'un geste, les trois corrections relues en base ; l'historique du
           tour précédent et sa version figée qui s'ouvre ; la fenêtre du rejet
           **refusée** sans que rien bouge, puis prononcée ; la remise à l'organisme,
           dont le courriel est composé d'avance et dont le geste d'annexe délègue à un
           sélecteur caché ; et le sous-onglet « Terrain », que le jeu d'essai laissait
           vide et que la ronde garnit pour déplier son détail. Deux contrôles HTTP
           gardent le contrat de création.

           ── Ce qui reste hors de portée, et pourquoi ──

           `execExporterConstatationsXlsx` pose `window.location.href` : le navigateur
           **quitte la page**, et l'évaluation meurt avec elle. Il se prouve en HTTP,
           où huit contrôles l'attendent. `execTransmettreConstatation` envoie un
           courriel : sans serveur de messagerie la route refuse proprement — 502 —, et
           ce refus est éprouvé pour lui-même dans la suite HTTP ; le bouton est donc
           relevé présent, non cliqué.

           ── Une dette nommée ──

           `surv.smoke.js` porte maintenant près de sept mille lignes, et le garde-fou
           de taille **ne regarde que `public/`, `src/` et `server.js`**. Les suites
           n'ont donc aucun plafond, quand c'est précisément l'argument qui a justifié
           de leur donner un fichier par écran. Ce n'est pas un défaut de ce tour,
           c'est un angle mort du garde ; il se traite avec la dette du harnais — les
           compteurs à isoler, et les six suites de navigateur à sortir du port 4797.

           ── Mesuré ──

           `exec-constatations.js` : **29 occurrences exercées sur 61 avant, 57
           après** ; 16 noms sur 39 avant, 35 après. SURV dans son ensemble :
           **193 gestes exercés sur 316 avant, 212 après** — 61 % à 67 %. Il reste
           trois occurrences non exercées, les trois déclarées ci-dessus, et une
           indécidable : la ligne de la table, dont le gestionnaire entier est
           interpolé — l'instrument n'en lit aucun nom, et aucun clic ne peut donc
           la créditer, quoique le contrôle prouve qu'elle déplie et replie.

           Suites : SURV 181 → **203** contrôles, `execution` 135 → **137**.
           Contre-épreuves : les quatre défauts remis ensemble font rougir **six**
           contrôles — les quatre visés, et deux cascades prévues (le titre vide dans
           le formulaire rouvert, la version enregistrée sans entrée quand le retrait
           prend le mauvais rang). Rendues, tout reverdit.
       5.f.78 [x] **Un circuit dont on n'éprouvait que les acceptations** — fait le
           10 novembre 2026.
           `exec-pac.js`, 47 occurrences, **22 non exercées** : le premier gisement
           de SURV après l'écran des constatations. C'est le plan d'actions
           correctives — ce par quoi un organisme répond à un écart et l'Autorité
           en juge — et la ronde du cycle le parcourait **par son chemin heureux**
           seulement. Elle le disait elle-même : « on prend la branche des preuves :
           l'amendement exige un motif par champ divergent, et refuse sans — ce
           serait une autre ronde ». C'est celle-ci.

           ── Trois refus que rien n'exerçait ──

           Les trois décisions négatives de l'Autorité étaient toutes non
           couvertes, quand leurs trois pendants positifs l'étaient :

           | Geste | Ce qu'il fait | État |
           |---|---|---|
           | `execAccepterPAC` | le plan est accepté | exercé |
           | `execReturnPACtoPostulant` | le plan est **renvoyé** | **non exercé** |
           | `execAccepterPreuves` | les preuves sont acceptées | exercé |
           | `execPreuvesNonAcceptables` | les preuves sont **refusées** | **non exercé** |
           | `execCloseFNC` | la fiche est clôturée | exercé |
           | `execRenvoyerMiseEnOeuvre` | la clôture est **refusée** | **non exercé** |

           *Un circuit dont on n'éprouve que les acceptations n'est pas éprouvé :
           c'est le refus qui porte la décision.* Les trois sont désormais
           parcourus, chacun relu chez le serveur — le statut `pac_rejetee` et son
           renvoi signé, le verdict « NON » et son motif, l'acceptation des preuves
           retirée et la mise en œuvre rendue.

           ── Une cérémonie entière, jamais jouée ──

           Revenir sur un délai, une criticité ou l'énoncé d'une constatation
           **déjà notifiée** engage l'administration. L'écran en fait une
           cérémonie : réservée aux comptes SUPERADMIN et ADMIN sur leur portée,
           **confirmée par le mot de passe du demandeur**, bornée par trois portées
           (proroger, requalifier, reprendre l'énoncé), et tracée champ par champ
           dans un journal rabattable. Rien n'en était exercé — ni la cérémonie, ni
           ses refus.

           Ce sont ses refus qui lui donnent des dents, et ce sont eux qu'on éprouve
           d'abord : sans motif, « Le motif est obligatoire » ; sans mot de passe,
           « Le mot de passe est obligatoire » ; avec un mauvais, le serveur tranche
           — 403, « Mot de passe incorrect » — et **rien n'est appliqué**, mesuré en
           base. Puis la cérémonie aboutit : délai 30 → 60, échéance refaite au
           9 janvier 2027 par le serveur, et une trace qui nomme son auteur, sa
           portée, son motif et ses deux changements — « Délai de solde 30 → 60 »,
           « Date d'échéance 2026-12-10 → 2027-01-09 » — lisibles dans le journal.

           ── L'amendement, et le seul endroit du module où un champ doit se justifier ──

           Côté organisme, amender un plan **accepté** remet l'acceptation en jeu.
           Chaque champ qui diverge de la version acceptée lève un drapeau, réclame
           son motif, et la soumission ne part pas sans. Éprouvé : le champ touché
           se marque et son bloc paraît ; **rendu à sa valeur, les deux
           disparaissent** ; la soumission refuse en signalant le motif manquant ;
           « Autres » réclame sa précision et la refuse absente ; et le plan parti
           porte en base son motif, sa précision, sa pièce, et **une version
           archivée** — celle qui avait été acceptée.

           Les pièces, aussi, qui n'étaient pas exercées : l'intitulé est demandé
           **avant** l'envoi et refusé vide — le serveur enregistre la pièce sous
           cet intitulé, non sous le nom du fichier du poste —, il se reprend par
           son geste, et une pièce de trop se retire en renumérotant les autres.

           ── Un commentaire qui affirmait ce que son code ne faisait pas ──

           `PUT /rapports/:id/send` annonçait : « le rapport validé passe à
           "transmis" **et ouvre les constatations restées en brouillon** ». Il ne
           les ouvrait pas. Ses trois routes sœurs — `/transmit`, `/transmettre`, et
           la clôture du dossier — le font d'un seul geste, pour la raison que l'une
           d'elles écrit : « un rapport transmis dont les constatations ne le sont
           pas encore laisse le prestataire sans objet à traiter ». Celle-ci est la
           **seule que l'écran appelle**, et c'était la seule à ne pas le faire.

           La fenêtre est étroite — la validation du rapport ouvre déjà celles qui
           existent alors — mais réelle, et mesurée : une constatation relevée
           **entre** la validation et l'envoi restait `brouillon`, donc inopposable,
           le rapport étant parti chez l'organisme. Corrigée.

           ── Trois erreurs de ma main, que la mesure a dites ──

           La ronde a rougi trois fois avant de passer, et chaque fois le relevé
           nommait la cause mieux que mon raisonnement :

           · **Le volet ouvert couvre la barre du portail.** `basculer` clique un
             bouton de la barre ; le voile du volet le reçoit à sa place. La bascule
             ne se faisait pas. Le volet se referme désormais avant.
           · **Un rang n'est pas une identité.** La chaîne prenait
             `plan.activites[0]`, comme celle du cycle. À cet instant de la suite,
             l'ordre n'est plus le même : la constatation naissait sur un **autre
             organisme**, invisible en vue Prestataire — `403` sur sa lecture, dit
             par le diagnostic. Elle prend maintenant l'activité de l'organisme que
             cette vue sert, reconnu par la constatation du cycle.
           · **`plans-valides` n'offre pas ce qui est déjà déclenché.** L'activité
             de cet organisme avait été notifiée par la chaîne du cycle : la liste
             l'écartait. `plans-valides/:planId/activites` les rend toutes, et une
             activité déjà notifiée peut l'être à nouveau — 201, mesuré.
           · **Un ménage par l'API doit rendre au client l'état qu'il a changé.** La
             ronde effaçait sa chaîne par `fetch` sans rafraîchir : la page des
             rapports listait encore deux rapports morts, les cliquer rendait 404,
             et la ronde de l'aperçu — la suivante — ne recevait **aucun document**.

           ── Mesuré ──

           `exec-pac.js` : **25 occurrences exercées sur 47 avant, 47 après — le
           fichier entier**, 35 noms sur 35. SURV dans son ensemble : **212 gestes
           exercés sur 316 avant, 228 après** — 67 % à 72 %. Suites : SURV
           203 → **228** contrôles, `execution` 137 → **139**.

           Contre-épreuves : les quatre défauts remis ensemble font rougir **dix**
           contrôles — les quatre visés, chacun avec le détail qui nomme sa cause
           (`{"faux":"","base":{"delai":"60","traces":1}}` dit que l'ajustement est
           passé sur un mauvais mot de passe), et six cascades, toutes dues au
           contournement de la cérémonie, qui désynchronise la suite du parcours.

           ── Ce qui reste ouvert, et nommé ──

           Une occurrence de `exec-constatations.js` échappe encore : le **fond** de
           la fenêtre à motif (`_execCommentModal`), qui la referme quand on clique
           à côté. La fenêtre est désormais exercée — c'est par elle que passent
           deux des trois refus —, mais par son bouton, non par son fond. Elle
           tombera avec le prochain passage, d'un clic de plus.
       5.f.79 [x] **Sept suites sur un port, et un garde-fou qui ne se regardait
           pas** — fait le 10 novembre 2026.
           Une dette d'outillage, nommée depuis quatre tours et payée par celui-ci.
           Elle n'a rien corrigé dans l'application : elle a rendu les contrôles
           indépendants, et mis sous garde ce qui les tenait.

           ── Le port partagé ──

           Sept suites tenaient le port **4797** : `ramp` en HTTP et les six suites
           de navigateur. La campagne les joue l'une après l'autre, de sorte que
           cela marchait — et c'est ce qui rendait la dette invisible. Mais **deux
           ne pouvaient pas tourner ensemble** : impossible de rejouer une suite
           seule pendant qu'une campagne tourne, impossible de lancer une
           contre-épreuve sans attendre la fin de l'essai précédent.

           Le 10 novembre, cela a coûté **quatre lancements** sur une seule
           journée — chacun refusé par le harnais, qui annonçait un serveur
           « resté d'un passage interrompu » quand ce n'était que le passage en
           cours. La faute était la mienne, pour avoir relancé sans attendre ; mais
           c'est le partage qui la rendait possible, et le message qui la rendait
           illisible.

           Chaque suite a désormais son port. Les dix premières gardent celui
           qu'elles avaient — les notes et les documents qui les nomment restent
           vrais —, et les six suites de navigateur reçoivent 4800 à 4805.
           **Mesuré** : `droits-navigateur` et `mesures-navigateur`, qui
           partageaient 4797, tournent maintenant **ensemble**, 12 et 40 contrôles,
           vertes toutes deux.

           ── Le reproche qui n'était pas le sien ──

           J'avais annoncé, dans les étapes suivantes du tour précédent, « un
           `arreter()` qui tienne en cas d'échec » : le harnais laisserait son
           serveur derrière lui quand la suite rougit. **Mesuré, c'est faux.** Une
           sonde démarre un serveur, appelle `arreter()`, puis interroge le port à
           sept reprises sur cinq secondes : il ne répond plus **dès le premier
           relevé**, et `lsof` ne trouve personne à le tenir.

           Les « orphelins » que j'avais trouvés étaient mes propres lancements qui
           se chevauchaient — j'avais lu l'avancement dans le journal au lieu
           d'attendre la fin, et relancé sur un port encore pris. *Un diagnostic
           tiré d'un symptôme, et non d'une mesure, accuse le premier coupable
           plausible.* Le commentaire du harnais le dit désormais, pour que
           personne n'aille corriger ce qui n'est pas cassé.

           ── La table des suites, qu'aucun contrôle ne pouvait lire ──

           Elle vivait dans le lanceur, construite avec des `require` : la lire
           **chargeait les vingt suites**, puppeteer compris. Rien ne pouvait donc
           l'éprouver — un contrôle qui veut savoir si deux suites partagent un port
           n'a pas à monter un navigateur pour le dire.

           Elle est sortie dans `tests/smoke/suites.js`, où une suite est trois
           chaînes : son nom, son port, son fichier. Le lanceur en tire ses modules ;
           huit contrôles la lisent sans rien charger — la table en porte vingt,
           aucun port n'est partagé, les noms sont uniques, les six noms que le
           relevé des gestes lance ne sélectionnent chacun que leur propre suite,
           les ports tiennent hors du serveur de développement et de la passerelle,
           chaque fichier déclaré existe, et **aucun fichier de suite n'est absent
           de la table** — une suite écrite et jamais inscrite ne tournerait nulle
           part.

           Le quatrième de ces contrôles a d'abord été écrit faux : « aucun nom
           n'est contenu dans un autre ». Il a rougi sur cinq paires **voulues** —
           `ramp` dans `ramp-navigateur`, et quatre comme elle —, parce que
           `npm run smoke -- ramp` doit justement jouer les deux suites du module.
           La règle est plus étroite : ce sont les six noms que *le relevé* emploie
           qui doivent être sans équivoque. *Un contrôle écrit par analogie éprouve
           l'analogie, non la règle* — pour la troisième fois en trois tours.

           ── Et le garde-fou de taille, qui ne voyait pas les suites ──

           Tout ce qu'il garde porte sur `public/`, `src/` et `server.js`. Les
           suites n'avaient **aucun plafond** — alors que c'est l'argument de taille
           qui a justifié de leur donner un fichier par écran : « `parcours` porte
           3 200 lignes, y ajouter un second écran ferait un fichier que personne ne
           lirait, et le garde-fou de taille le refuserait à bon droit ». Il ne
           l'aurait pas refusé. Mesuré : `surv.smoke.js` **7 829 lignes**,
           `ramp.navigateur.smoke.js` 6 526 — trois et quatre fois le seuil des
           sources, sans que rien le dise.

           Il ne découpe rien aujourd'hui : un découpage de suite est un travail à
           part, et le faire au passage serait pire que la dette. Il **arrête la
           croissance silencieuse** — chaque suite au-delà de mille lignes déclare
           la taille qu'elle a, et la dépasser demande de relever le chiffre, c'est
           à dire de le voir. Deux contrôles l'encadrent de l'autre côté : un budget
           ne survit pas largement à ce qu'il décrivait — une suite découpée doit
           faire tomber le sien —, et aucun ne nomme un fichier absent.

           *Un seuil qu'on ne regarde pas n'est pas un seuil.*

           ── Mesuré ──

           Suites : `unitaires` 136 → **144** contrôles, `taille` 71 → **74**.
           Campagne : 1 612 → **1 623**. Aucun geste d'écran n'est concerné : la
           couverture de SURV reste à 228 sur 316.

           Contre-épreuves, sept pour sept contrôles : surv remis sur 4797
           (`4797 : ramp, surv`), une suite retirée de la table (`19 suites`, puis
           `mfa.smoke.js` absente), le relevé pointé sur un nom équivoque
           (`ramp → ramp+ramp-navigateur`), un budget rabaissé
           (`surv.smoke.js : 7829 lignes (toléré 1200)`), un budget pour un fichier
           qui n'existe pas, et un budget laissé loin au-dessus de sa suite
           (`ramp.smoke.js : 1447 lignes, toléré 4000`). Chacun rougit en nommant sa
           cause ; rendus, tout reverdit.
       5.f.80 [x] **La cinquième route destructrice, et deux portées sur un même
           objet** — fait le 11 novembre 2026.
           Le dernier défaut nommé que rien ne gardait. L'entrée n° 5.f.75 le
           consignait elle-même, sous « ce qui reste ouvert » : « `routes-
           notifications.js` laisse un gestionnaire **toutes portées confondues**
           modifier la notification d'un autre ». Il a attendu cinq tours.

           ── Ce que la mesure a corrigé dans l'énoncé ──

           La note disait « modifier ». **Mesuré, c'est faux** :
           `PUT /notifications/:id` refuse — 403 — un gestionnaire hors de sa
           portée. C'est `DELETE /notifications/:id` qui passait : 200, et le
           brouillon d'une activité du secteur AMO **détruit** par le
           gestionnaire du secteur CAMO. *Une route qui modifie gardait ce qu'une
           route qui détruit laissait passer.*

           C'était la **cinquième** route du patron `R.isAdmin` — « ce compte est
           gestionnaire quelque part », toutes portées confondues. Les quatre
           autres ont quitté ce patron le 8 novembre (n° 5.f.75) ; celle-ci est
           restée. La règle est désormais la leur — gestionnaire du module, dans
           la portée de l'objet — à quoi s'ajoute l'initiateur, qui garde son
           brouillon quel que soit son privilège : il l'a ouvert, il peut le
           refermer.

           Le refus nomme les deux qualités :
           `{ error: 'reserve', role: 'initiateur_ou_gestionnaire_portee' }`, et le
           socle le traduit dans les trois langues. La phrase qu'il remplace —
           « Seul l'initiateur peut supprimer ce brouillon » — est retirée de la
           table : le serveur ne l'émet plus, et une traduction qui survit à sa
           phrase ne garde rien (même geste qu'au n° 5.f.76).

           ── Et un second fait, de la même famille, qu'il a fallu arbitrer ──

           Une activité **hors plan** porte elle-même son année, son domaine et
           son secteur, faute d'activité planifiée pour les lui donner. Les gardes
           de portée ne regardaient que l'**organisme surveillé** : mesuré, une
           notification hors plan déclarant le secteur CAMO, posée sur un organisme
           rattaché au secteur AMO, s'écrivait sous la portée **AMO**. Le
           gestionnaire de CAMO, dont l'activité relève, ne pouvait rien ; celui
           d'AMO, qu'elle ne concerne pas, pouvait tout.

           La restriction par processus, elle, prenait **déjà** le secteur déclaré
           (`contexteActivite`, inchangé depuis l'origine) : le module se
           contredisait d'une garde à l'autre sur le même objet. Ce n'était pas un
           oubli d'un côté, c'était deux lectures qui coexistaient.

           **Arbitré par la maîtrise d'ouvrage le 11 novembre 2026 : le secteur et
           le domaine que la notification déclare font autorité**, l'organisme ne
           servant qu'à défaut. Une activité hors plan est rattachée au secteur
           qu'elle nomme. Les douze gardes de ce fichier lisent désormais la même
           portée, par une seule fonction — `porteeDe`.

           ── Les deux voisins qui ne sont pas du même défaut, et pourquoi ──

           `R.isAdmin` sert encore à deux endroits du module, et c'est juste :

           · `routes-etats.js` et `routes-parametres.js` le posent sur les délais
             du processus, les référentiels et les paramètres du module — **qui
             n'ont pas de portée**. C'est ce que le commentaire de `peutDetruire`
             dit déjà de lui.
           · `acteurs.js` l'emploie comme porte de sortie : le gestionnaire passe
             outre la désignation des intervenants d'un processus, « sans quoi un
             processus incomplet arrêterait le circuit sans recours applicatif ».
             Elle ne contourne pas la portée : dans chaque route, la garde de
             portée s'exécute **avant** `refusProcessus`. Ce qu'elle lève est la
             liste des acteurs, non le périmètre.

           ── Une protection sur laquelle un essai a buté, et qu'on n'a pas desserrée ──

           La ronde alterne nécessairement entre le compte qui **pose** la portée
           et celui qui l'**éprouve**. Chaque reconnexion est une tentative
           d'authentification, et le serveur en compte vingt par quart d'heure :
           douze bascules ont fait rendre **429** à la suite entière, sur un code
           sans défaut.

           Baisser le plafond pour les essais aurait été affaiblir une protection
           pour la commodité d'un test. Or il n'y avait rien à affaiblir : une
           session déjà ouverte n'a pas à être rouverte. Le harnais rend et repose
           son témoin (`srv.session`), deux connexions suffisent à toute une ronde,
           et le plafond du serveur n'a pas bougé d'un cran.

           *Un essai qui bute sur une protection n'est pas une raison de la
           desserrer.*

           ── Mesuré ──

           Suite `execution` : 139 → **155** contrôles, `unitaires` 144 → **149**.
           Campagne : 1 623 → **1 644**. Aucun geste d'écran n'est concerné ; la
           couverture de SURV reste à 228 sur 316.

           Contre-épreuves : le `DELETE` rendu scope-aveugle fait rougir deux
           contrôles — `{"statut":200,"present":false}`, le brouillon d'un autre
           secteur détruit, et la cascade en 404 sur le suivant ; la portée
           ramenée à celle du seul organisme en fait rougir deux, **exactement
           inversés** — le gestionnaire de l'organisme écrit (200), celui du
           secteur déclaré est refusé (403) ; et la clause de l'initiateur retirée
           en fait rougir un, qui nomme le refus reçu.

           Un de mes contrôles a d'abord été écrit sur une situation qui n'existe
           pas : il laissait le compte **sans portée du tout** pour isoler la
           clause de l'initiateur, et a rougi sur la *création* — `403`, puisque
           ouvrir une notification exige d'être contributeur de la portée. La
           clause s'isole autrement, et mieux : le compte ouvre son brouillon dans
           sa portée, puis sa portée **s'en va ailleurs**, et il le retire tout de
           même.

           ── Et le garde-fou posé la veille a mordu sur ce tour même ──

           La campagne a rougi une fois, sur le contrôle de taille des suites
           inscrit au n° 5.f.79 : « `execution.smoke.js` : 1 174 lignes (non
           déclaré) ». La ronde de portée l'avait menée de 995 à 1 174 lignes, et
           le garde l'a dit **au tour suivant sa pose**. C'est exactement son
           office : la croissance est déclarée, donc vue. Le budget est inscrit.

           ── Et une campagne qui refuse de doubler une autre ──

           Deux fois en deux jours, j'ai lancé une campagne par-dessus une
           campagne en cours — en lisant l'avancement dans le journal au lieu
           d'attendre la fin. La seconde rougit alors sur « le port 48xx répond
           déjà : un autre serveur le tient », message qui décrit un **orphelin
           d'un passage interrompu** là où il n'y a que le passage en cours. La
           première fois, j'ai cherché le défaut dans le code ; la seconde, dans
           trois suites de navigateur. Le port par suite (n° 5.f.79) protège deux
           suites l'une de l'autre, pas deux campagnes : elles jouent les mêmes
           seize ports, dans le même ordre.

           `tests/smoke/verrou-campagne.js` le dit en un mot. Il reprend la leçon
           de `src/verrou.js` — *un verrou qui bloque après un arrêt brutal est
           pire que pas de verrou du tout* : il demande au système si le tenant
           vit encore, et **reprend la place s'il est mort**, en le signalant. Le
           refus nomme le numéro du tenant et **trois** remèdes : attendre, le
           retrouver par `ps -p`, ou jouer une suite seule — qui a son propre port
           et n'est pas concernée.

           Cinq contrôles l'éprouvent (`unitaires`), sur un chemin à lui : la
           place libre se prend sans rien reprendre, un tenant vivant refuse la
           seconde en nommant son numéro et le remède, un tenant mort est repris
           et la reprise s'annonce, une campagne qui s'arrête n'emporte pas le
           verrou d'une autre repris entre-temps, et `OASIS_SMOKE_VERROU=0` le
           lève. Éprouvé en vrai aussi : une seconde campagne lancée trente
           secondes après la première a été refusée, et `npm run smoke -- taille`
           a passé pendant ce temps.

           La fonction prend `chemin` et `pid` en paramètres pour cela : le verrou
           de la campagne est tenu par la campagne qui joue le contrôle. *Une
           fonction qu'on ne peut pas appeler hors de son usage ne s'éprouve pas.*

           ── Une assertion qui gravait une date ──

           La campagne a rougi une fois de plus, le lendemain : « l'ajustement
           prononcé proroge le délai, refait l'échéance » attendait
           `2027-01-09`, et a reçu `2027-01-10`. La date d'ouverture d'une
           constatation est **celle du jour** où la ronde la crée ; l'échéance en
           découle, et se déplace donc chaque jour. Le contrôle calcule désormais
           ce qu'il attend, au lieu de le graver. *Une assertion qui grave une
           date éprouve le calendrier, non le calcul.*

       5.f.81 [x] **Huit dépôts de pièces pour une route, et le courriel qui
           annonçait des liens vers « localhost »** — fait le 11 novembre 2026.
           `exec-activites.js` portait **52 gestes exercés sur 70**, et les
           dix-huit restants couvraient les quatre dépôts de pièces du volet, les
           bornes de dates de la réalisation, l'intitulé du rapport, les gestes
           de la table des constatations, l'amendement et la transmission par
           courriel. Quatre défauts et une limite d'environnement ont été trouvés
           en les exerçant.

           ── 1. Toute pièce versée s'appelait « piece-jointe » ──

           `POST …/upload` nomme ce qu'elle reçoit d'après le champ `nom` du
           formulaire : c'est écrit dans la route — « le nom d'origine ne ressort
           pas : c'est l'intitulé qui nomme la pièce ». **Quatre des huit dépôts
           du module ne l'envoyaient pas.** La route repliait alors sur
           `piece-jointe`, et trois PDF versés dans les annexes d'un rapport
           donnaient trois `piece-jointe.pdf` — indiscernables dans le document
           produit, et dans le courriel qui les annonce à l'organisme.

           ── 2. Un type de fichier refusé ne disait rien ──

           Hors de ses huit extensions la route répond 400, « Type de fichier non
           autorisé ». La phrase est traduite dans le socle depuis des semaines :
           **elle n'arrivait nulle part.** Cinq des huit dépôts lisaient
           `data.status === 'ok'` et se taisaient sinon ; leur `catch` ne s'en
           mêlait pas, `fetch` ne levant pas sur un 400. Rien ne paraissait dans
           la liste, et rien n'était dit.

           Deux dépôts sur huit étaient justes sur les deux points. C'est d'eux
           qu'est tirée la fonction unique qui les remplace tous —
           `execDeposerPiece`, dans `exec-boot.js`, à côté d'`api()` qui relève
           le refus et le traduit. *Huit copies d'un même appel ne restent pas
           huit copies : elles divergent, et c'est de la divergence qu'on
           s'aperçoit, jamais de la copie.*

           Le contre-essai a dit plus que ce qu'on lui demandait. Les deux
           défauts reposés ensemble, **huit** contrôles rougissent au lieu des
           deux attendus : les six autres appartiennent à des rondes
           antérieures — la preuve d'un plan d'actions, l'acceptation des
           preuves, l'échéance recalculée, la pièce du courriel —, qui
           **asseyaient déjà** le nom réel de leur fichier et passaient parce que
           leurs appels étaient, eux, des copies correctes. Elles gardent
           maintenant la fonction commune. *Rassembler huit copies ne ferme pas
           seulement un défaut : cela met huit contrôles d'accord sur un seul
           point de passage.* Le second défaut, lui, se mesure à ce que la ronde
           entend : le refus avalé, la dernière annonce reçue reste celle du
           contrôle précédent.

           ── 3. Un onglet que rien ne pouvait afficher, et un envoi sans
              cérémonie ──

           `_buildDossierTabContent` portait une branche `tab === 'rapports'`
           **que `REDACTION_SUBTABS` ne déclare pas** : aucun appel du dépôt ne
           l'atteignait, et aucun écran n'ouvrait le volet sur cet onglet. La
           table morte qu'elle rendait portait un bouton « Envoyer au
           prestataire » appelant `execSendRapport` — **jumeau sans cérémonie**
           de `execSendRapportValidated` : même route, même méthode, ni
           confirmation ni message de résultat.

           C'est la raison de la retirer plutôt que de lui ouvrir un chemin.
           Remettre un rapport à l'organisme surveillé est un acte de
           surveillance ; l'offrir d'un clic sec n'est pas un manque de confort.
           La branche, la table et la fonction jumelle sont parties ; un garde de
           forme (`taille`) refuse qu'une branche d'onglet désigne une section
           que la table ne déclare pas. Éprouvé : la branche remise fait rougir
           le garde. *Du code mort ne vieillit pas — il attend qu'on le
           rebranche.*

           ── 4. « Constatation modifiée », et rien n'avait changé ──

           Huit champs engagent l'organisme dès la notification d'une
           constatation et ne se changent plus que par l'ajustement — motivé,
           confirmé par mot de passe, tracé. `PUT /constatations/:id` les
           **écarte**, à bon droit ; elle le faisait **sans un mot**, et
           répondait « ok ».

           L'écran, lui, offre le geste : la table du dossier remplace
           « Modifier » par « Consulter » dès qu'un rapport est validé — *sauf
           pour le compte qui gouverne le module*, seul à garder le crayon.
           Mesuré : cet administrateur change la description et la criticité,
           lit « Constatation modifiée », et rien n'a bougé. Les champs non
           opposables du formulaire suffisaient à éviter le 400 « aucun champ à
           mettre à jour », seul signe qui aurait pu alerter.

           La route rend désormais `non_ecrits`, et l'écran le dit. Elle
           **n'échoue pas** : le formulaire réémet tous ses champs, et refuser un
           envoi qui ne fait que renvoyer des valeurs inchangées empêcherait
           d'enregistrer ce qui a vraiment changé à côté. Seuls les champs dont
           la valeur **diverge** sont nommés, et un second contrôle — le plus
           important des deux — tient que l'avertissement ne se déclenche pas
           quand rien ne change. *Un écran qui dit « enregistré » pour ce qui n'a
           pas été écrit est pire qu'un refus : le refus, on le lit.*

           ── 5. Et les liens que l'organisme n'aurait pas pu suivre ──

           La transmission d'un rapport n'était mesurable que par son refus : le
           jeu d'essai pointe la messagerie sur le Mailpit d'un poste de
           développement, et rien n'y écoute. Un sas SMTP de cent cinquante
           lignes (`tests/smoke/messagerie-essai.js`) lève la limite — port donné
           par le système, `OASIS_SMTP_HOST`/`OASIS_SMTP_PORT` pour y diriger le
           serveur, le chemin déclaré pour désigner une messagerie.

           Ce qu'il a trouvé du premier coup. `src/email.js` compose le lien de
           connexion en lisant `APP_URL`, puis l'adresse que l'hébergeur pose
           (`RENDER_EXTERNAL_URL`), et son commentaire dit pourquoi : « sans quoi
           les destinataires recevraient un lien vers *localhost* ».
           `transmission.js` composait la **même adresse de son côté**, et sa
           règle ignorait l'hébergeur. Mesuré contre un serveur portant
           `RENDER_EXTERNAL_URL` et aucun `APP_URL` — l'état exact d'un service
           Render sans domaine propre : le courriel d'ouverture de compte portait
           la bonne adresse, et **le rapport transmis annonçait ses documents sur
           `http://localhost:4750`**. Dans l'acte même qui engage l'Autorité, et
           avec l'avis de notification qui renvoyait au même endroit.

           `.env.example` affirmait pourtant qu'« en hébergement Render,
           RENDER_EXTERNAL_URL suffit » : la documentation décrivait la règle de
           l'un des deux fichiers, appliquée aux deux. Une seule fonction
           désormais, `racinePublique()`, et `transmission.js` l'appelle. Six
           contrôles unitaires la tiennent, dont deux de forme : la transmission
           n'écrit pas de seconde règle, et **un seul fichier du socle** lit ces
           variables. Éprouvé : les deux rougissent quand la seconde règle
           revient.

           Et ce que le sas rend mesurable, qu'aucun contrôle ne tenait : le
           message **ne porte aucune pièce jointe** — `text/plain`, pas de
           `multipart`, pas de `Content-Disposition: attachment` — et annonce ses
           liens, ce que l'écran promet en toutes lettres. La copie cachée, elle,
           ne figure dans aucun en-tête et pourtant elle est servie : on la lit
           dans les `RCPT TO` du dialogue, nulle part ailleurs.

           ── Deux notes qui sont devenues fausses, et qu'il fallait reprendre ──

           Deux rondes portaient l'explication de leur propre limite : « la
           transmission n'est pas cliquée, sans serveur de messagerie la route
           refuse ». La raison n'existe plus. Celle du rapport est désormais
           cliquée de bout en bout ; celle de la constatation ne l'est pas
           encore, et sa note dit maintenant la vraie raison — cette ronde efface
           sa constatation en partant, et une constatation transmise ne s'efface
           plus du même geste. *Une justification qu'on ne relit pas devient un
           alibi.*

           ── Les deux derniers noms, et ce qu'ils disent de l'instrument ──

           `exec-activites.js` passe de **52 occurrences sur 70 à 65 sur 68**.
           Trois restent, et aucune n'est un geste oublié.

           Deux sont du **second angle mort du relevé**, et la mesure l'a établi
           plutôt que de le supposer. Le lien d'aperçu du courriel porte
           `onclick="event.preventDefault();${_escAttr(repli)}"`, et son contrôle
           est **vert** : le document est composé, la page n'est pas quittée. Mais
           le nom que le mouchard tire de l'attribut **tel qu'il existe à
           l'exécution** est `execDownloadRapport` — mesuré —, que
           `exec-rapports.js` déclare ; les deux noms que la source donne,
           `event.preventDefault` qui est une garde et `_escAttr` qui est une
           fonction de rendu, ne peuvent correspondre à aucun geste. C'est
           l'angle mort déjà nommé pour « exportPdf » (5.e.5), sous une troisième
           forme : *un gestionnaire composé au rendu se nomme ailleurs qu'où il
           est posé.* Il touche aussi `exec-etats.js`, dont `execEtatsOuvrir`
           compose `execOpenActiviteProcessus` — c'est donc une correction de
           l'instrument, et non de cet écran.

           Le troisième, `execViewFNC`, est hors de portée pour une raison nette :
           la table ne l'offre qu'au compte qui **ne gouverne pas** le module, et
           la suite se connecte en SUPERADMIN, qui garde le crayon. L'exercer
           demande une seconde session dans un autre contexte de navigateur.

           ── Ce que cette entrée laisse ouvert ──

           `surv.smoke.js` passe de 7 846 à 8 726 lignes, et le garde-fou posé le
           10 novembre l'a dit. Le découpage, nommé depuis deux tours, devient la
           **prochaine** étape et non une étape ultérieure : son obstacle est
           identifié — `scripts/relever-gestes.js` associe un écran à **une**
           suite, et un écran découpé en deux suites ne serait plus mesuré qu'à
           moitié. C'est cette table qui doit changer d'abord, et la même passe
           peut corriger le nommage d'un gestionnaire composé au rendu.

       5.f.82 [x] **Un fichier qu'on n'arrivait pas à couper n'était pas trop
           long : il était trop lié** — fait le 12 novembre 2026.
           `surv.smoke.js` portait 8 726 lignes. Son découpage était nommé dans
           l'ADR depuis trois tours, et son budget de taille avait été relevé
           **deux fois** — la seconde en écrivant que l'étape suivante serait
           celle-ci. Elle l'est.

           ── Les deux obstacles, et aucun n'était la longueur ──

           **1. Toute ronde a besoin de la même mise en place** : un sas de
           messagerie, un serveur, un navigateur au délai de protocole relevé, le
           mouchard des gestes, le relevé des incidents de console avec ses refus
           déclarés, et une session ouverte sur l'écran. Couper le fichier en
           deux sans extraire cela aurait fait **deux copies de cent dix
           lignes** — et ce dépôt venait justement de refermer, au tour
           précédent, le défaut de huit copies d'un même appel qui avaient
           divergé (n° 5.f.81). *On ne répare pas une divergence le lundi pour en
           fabriquer une le mardi.*

           La mise en place vit donc dans `surv-socle.js`, et chaque suite n'est
           plus que ses rondes et ses **déclarations** — les refus HTTP, les
           messages de console et les abandons de navigation que *ses* rondes
           provoquent exprès. Le socle les reçoit et vérifie qu'elles sont toutes
           venues : une déclaration portée pour le compte d'une autre suite
           deviendrait une déclaration muette, c'est-à-dire un filtre qui cache
           au lieu de dispenser.

           Les trois contrôles de fin — console propre, déclarations venues,
           abandons venus — appartiennent à **chaque** suite et non à la
           première : une suite qui salirait la console sans porter le contrôle
           qui la regarde ne serait pas éprouvée du tout. Et ils ne sont posés
           que s'il y a quelque chose à vérifier — un contrôle vrai sans rien
           regarder gonfle un compte sans rien garder.

           **2. Le relevé des gestes associait un écran à une seule suite.** Un
           écran coupé en deux n'aurait plus été mesuré qu'à **moitié** : sa
           couverture aurait chuté de 241 à une centaine sans qu'un seul geste
           cesse d'être exercé. *Un dénominateur qui baisse en silence* est le
           défaut que cet outil existe pour empêcher — il l'a commis deux fois
           sur le portail, et une fois à chaque conversion.

           Ce n'est pas une crainte : c'est mesuré. Une seule des deux suites
           déclarée, le relevé rend **25 gestes exercés sur 315 — 8 %** au lieu
           de 241 et 77 %. Et il le rend sans se plaindre : un rapport complet,
           cohérent, et faux de soixante-neuf points.

           `suite` accepte donc un nom **ou une liste**. Chaque suite reçoit son
           propre journal — un chemin partagé aurait fait écraser le premier par
           le second, et la couverture rendue aurait été celle de la dernière
           suite, plausible et fausse de moitié — et les journaux se réunissent.
           Le refus d'une suite rouge est, lui, **par suite** : une seule suffit
           à rendre l'ensemble partiel.

           ── Un troisième obstacle, trouvé en coupant ──

           Le lanceur choisit ses suites par **inclusion** du nom. Cela tenait
           tant qu'aucun nom n'était contenu dans un autre de façon gênante :
           `-- ramp` joue les deux suites du module, et c'est commode. Mais
           `surv` est contenu dans `surv-pieces`, et `npm run smoke -- surv` en
           aurait lancé **deux** — pour le relevé, le journal de la première
           écrasé par celui de la seconde.

           Un nom exact désigne désormais sa seule suite ; à défaut, l'inclusion
           reste, qui sert à lancer une famille. Et le garde-fou qui vérifie
           qu'un nom lancé par le relevé ne désigne qu'une suite **appelle la
           fonction du lanceur** au lieu de refaire la règle de son côté : il
           décidait par « le nom est contenu dans un seul », et il aurait rougi
           sur un lanceur juste. C'est la troisième fois que ce contrôle-là est
           corrigé, et toujours pour la même raison — *un contrôle qui réécrit la
           règle qu'il garde éprouve sa propre version de la règle.*

           Il lit aussi la table de l'outil plutôt que sa source : un motif
           cherchant `suite: '…'` n'aurait plus rien trouvé le jour où `suite`
           est devenu une liste, et le dénominateur se serait tu — précisément le
           mode de défaillance qu'on venait de corriger ailleurs.

           ── Ce qui a été coupé, et pourquoi celui-là ──

           `surv-pieces.smoke.js` : les pièces du dossier, l'intitulé du rapport
           et la transmission par courriel. Ce morceau a été choisi parce qu'il
           **bâtit sa propre chaîne** par l'API et l'efface en partant, sans lire
           aucun état qu'une autre ronde aurait laissé. Les rondes qui restent
           s'enchaînent — le dossier, son plan d'actions, son rapport —, et les
           séparer demandera de donner à chacune la sienne. *On ne coupe pas un
           fichier là où c'est commode, mais là où il n'est pas lié.*

           Ce que cela change pour qui travaille : la ronde des pièces se rejoue
           **seule en cinq minutes** là où il fallait seize, et les deux suites
           peuvent tourner ensemble, chacune ayant son port (4800 et 4806).

           ── La vérification, en trois temps ──

           Le socle a été extrait **d'abord**, et la suite rejouée sans rien
           déplacer d'autre : **248 contrôles sur 248**, identiques. C'était le
           seul moyen de savoir que la mise en place avait voyagé sans perdre un
           écouteur. La ronde n'a été détachée qu'ensuite — `surv` 228/228,
           `surv-pieces` 21/21 — et le relevé des gestes rejoué en dernier, pour
           que la couverture de l'écran soit relue après la coupe et non avant.

           Le budget de taille **baisse** pour la première fois depuis qu'il
           existe : 8 726 → 7 739. *Un budget qui ne fait que monter n'est pas un
           budget, c'est une chronique.*

       5.f.83 [x] **Nommer ce qui est posé, et non ce qui l'assemble** — fait le
           12 novembre 2026.
           Le relevé des gestes comptait quatre gestes de SURV « non exercés »
           qui n'existent pas. Mal nommer un gestionnaire ne fait pas tomber une
           campagne : cela déplace un chiffre, dans un rapport que personne ne
           recoupe. C'est le mode de défaillance le plus coûteux de cet outil, et
           c'est la quatrième fois qu'il se produit.

           ── Ce que la mesure avait établi la veille ──

           Le lien d'aperçu du courriel de transmission porte
           `onclick="event.preventDefault();${_escAttr(repli)}"`, et son contrôle
           est **vert** : le document est composé, la page n'est pas quittée. Le
           relevé comptait pourtant deux gestes non exercés — `preventDefault`,
           qui est une garde, et `_escAttr`, qui est une fonction de rendu.

           Le nom que le mouchard tire de l'attribut **tel qu'il existe dans le
           navigateur** est `execDownloadRapport` : mesuré, en rejouant la
           fonction de nommage sur les deux textes. Aucun des noms que la source
           donne ne peut donc correspondre à un geste.

           ── La règle, et ce qui la décide ──

           La différence n'est pas le ternaire — l'outil savait déjà qu'un
           `onclick="${actId ? `planUpdateActivity(…)` : `planCreateActivity(…)`}"`
           porte **deux** gestes, et les nommait tous deux à bon droit. La
           différence est **où le nom est écrit** :

             · dans un **littéral**, c'est le texte que l'attribut portera — le
               nom est posé sur l'élément ;
             · **à l'air libre** dans l'interpolation, c'est un appel qui
               *fabrique* ce texte — et le texte qu'il fabrique n'est pas ici.

           Le relevé ne retient donc que ce qui sera posé : le code hors
           interpolation, et les littéraux qu'une interpolation contient. *Nommer
           ce qui assemble un geste, c'est nommer le menuisier et non la porte.*

           Deux raffinements, l'un et l'autre trouvés en mesurant :

             · **un littéral seul tient la place de l'interpolation**, et le texte
               qui suit complète l'appel.
               `${ouvrir || 'rampOuvrirParam'}('${p.id}')` pose donc
               `rampOuvrirParam` — le geste par défaut que l'écran y met, écrit
               noir sur blanc. Sans ce raffinement il devenait indécidable, et
               l'on perdait un nom réel ; avec lui, RAMP garde son compte exact.
               Au passage, cette occurrence était nommée `event.stopPropagation`
               — une garde, créditée « exercée » par agrégation avec les dizaines
               d'autres gardes de l'écran. *Un faux vert, et le plus discret qui
               soit* ;
             · **plusieurs littéraux ne se collent pas**. `${c ? 'execA' :
               'execB'}('${id}')` donnerait `execAexecB`, un nom qui n'existe
               pas et qui compterait « non exercé » pour toujours. Chacun reste
               une alternative complète, et faute d'appel l'occurrence est
               indécidable. *Une mesure qui invente un nom est pire qu'une mesure
               qui se tait.*

           ── Et la faute que la première écriture a refaite ──

           Elle nommait encore `event.target.closest` sur les attributs gardés
           par `if(!event.target.closest('button'))…` : l'appel **de la garde**,
           que `sansCondition` existe depuis le 8 novembre pour ne plus nommer,
           et que son propre commentaire juge « plus trompeur que *if*, qui au
           moins s'avouait ». Les deux retraits — gardes de tête et condition —
           s'appliquent maintenant ici comme ailleurs.

           C'est la comparaison **entrée par entrée** des relevés, avant et
           après, qui l'a dit : les compteurs, eux, n'y voyaient rien. Elle a
           aussi montré que `gestes-profil_risque.json`, figé le 5 novembre,
           portait des lignes que `pr-parametres.js` avait déplacées le 7 — sans
           qu'aucun geste bouge. Le garde-fou de l'inventaire a raison de ne
           comparer que les noms et le nombre d'occurrences ; les numéros de
           ligne du relevé figé sont une **commodité de lecture**, non une
           mesure, et son commentaire le dit désormais. Les sept inventaires ont
           été refaits.

           ── La décision vit en un seul endroit ──

           Elle était écrite **dans** `relever`, et un garde-fou qui aurait voulu
           l'éprouver aurait dû la réécrire — c'est-à-dire éprouver sa propre
           version de la règle. Ce dépôt a payé cette faute trois fois sur le
           seul contrôle des noms de suites, dont une fois la veille. `classer`
           porte la règle ; `relever` l'appelle, et les sept contrôles
           d'`unitaires` aussi.

           ── Ce que cela change aux chiffres ──

           | Écran | noms | non exercés | exercés |
           |---|---|---|---|
           | SURV | 315 → **311** | 71 → **67** | 241 → **241** |
           | PLAN | 95 → **93** | 13 → **11** | 77 → **77** |
           | RAMP | 209 → 209 | 16 → 16 | 193 → 193 |

           Quatre noms quittent SURV — `preventDefault`, `_escAttr`,
           `event.target.closest`, `execEtatsOuvrir` —, deux quittent PLAN —
           `_escAttr` et `geste` —, et **tous étaient comptés non exercés**.
           Aucun exercé n'est gagné : *une correction du dénominateur ne doit
           rien ajouter au numérateur*, et celle-ci n'ajoute rien. Elle retire
           six fantômes.

           Il reste à SURV **un** geste hors de portée de ses suites,
           `execViewFNC` : la table ne l'offre qu'à un compte qui ne gouverne pas
           le module, et les suites se connectent en SUPERADMIN, qui garde le
           crayon. L'exercer demande une session dans un autre contexte de
           navigateur.

       5.f.84 [x] **Cinq téléchargements qui ne partaient pas, et une liste de
           dispositions toujours vide** — fait le 12 novembre 2026.
           `exec-parametres.js` était le plus gros gisement de gestes non
           exercés de SURV — **42 occurrences sur 61**, treize noms. Une ronde
           devait les couvrir. Elle a trouvé deux défauts avant qu'une seule
           assertion soit écrite, et ni l'un ni l'autre n'était dans le
           paramétrage.

           ── Le premier : `oasisTelecharger is not defined` ──

           Trois fichiers de SURV appellent `oasisTelecharger`, et l'écran ne
           chargeait pas `oasis-utils.js`, seul à le poser. **Cinq
           téléchargements du module levaient une exception** : l'export d'une
           checklist, celui de ses sous-thèmes, celui d'une checklist
           renseignée, et les deux pièces d'une constatation. Au-dessus de trois
           d'entre eux, un commentaire de vingt lignes explique par le menu
           pourquoi une navigation vaut mieux qu'une ancre fabriquée — *un
           patron juste, posé sur un appel qui ne pouvait pas s'exécuter*.

           Et c'est le n° 5.f.71 qui les y avait mis, le **5 novembre 2026** :
           l'entrée qui fermait « sept chemins de téléchargement qui échouaient
           sans bruit ». Elle a bien remplacé les sept ; elle n'a pas vérifié
           que le nom de remplacement existait sur la page. Quatre des sept
           n'ont donc **pas fonctionné une seule fois depuis**, et le registre
           les comptait faits. *Une correction qu'aucune suite n'exerce est une
           affirmation.*

           Rien ne pouvait le dire. Un nom absent ne se manifeste qu'au clic, et
           aucune suite ne cliquait ces boutons. La surface du socle était
           relevée, et son contrôle dit qu'aucun nom n'a disparu — il ne disait
           pas qu'une page qui s'en sert le charge. *Une surface publiée ne vaut
           que pour qui la charge.*

           Charger `oasis-utils.js` dans SURV aurait réglé le symptôme en y
           posant `api` et `_pesSearchInput`, que le module redéfinit : un nom
           global déclaré deux fois sur le même écran, que le garde-fou de
           taille refuse à bon droit. `oasisTelecharger` rejoint donc
           `oasis-commun`, que **les six écrans chargent déjà** — et son nom
           porte le préfixe du socle, quand les six qui restent dans
           `oasis-utils` sont la surface héritée de PESSCO. *Un outil du socle
           vit dans le fichier que ses appelants chargent, non dans celui où
           l'histoire l'avait laissé.*

           Un garde-fou neuf le tient : **un écran qui appelle un nom du socle
           charge le fichier qui le pose**. Il lit `surface-socle.json`, écarte
           ce que l'écran déclare lui-même — SURV a son propre `api`, qui
           traduit ses routes — et ne compte pas les commentaires, qui citent
           souvent le nom.

           Il le faut, car **trois des cinq restent sans contrôle qui les
           clique** : la ronde en exerce deux — l'export des items et celui des
           sous-thèmes —, et le relevé dit que `execExporterConstatationsXlsx`,
           `execChkFillExportXlsx` et le téléchargement d'une pièce de
           constatation ne sont atteints par aucune suite. Le garde tient la
           classe du défaut ; il ne remplace pas une ronde, et ces deux fichiers
           sont nommés plus bas comme gisements.

           ── Le second : une portée qui ne pouvait jamais correspondre ──

           Une exigence réglementaire nomme son domaine et son secteur par leur
           **code** — `OPS`, `OPS-TAC` ; les écrans les choisissent par leur
           **identifiant**. Trois endroits comparaient les deux chaînes telles
           quelles :

             · le sélecteur de dispositions d'un item de checklist : dès qu'une
               checklist avait une portée, il annonçait « 0 disposition
               disponible » sur un référentiel qui en porte — mesuré, et il
               n'avait jamais rien proposé d'autre ;
             · la liste des références réglementaires du formulaire de
               constatation, **à son ouverture** — le secteur y est pré-rempli
               depuis l'organisme du dossier, donc toujours renseigné ;
             · la même liste à chaque changement de secteur.

           C'est le cœur du module qui s'en trouvait vidé : un écart se rattache
           à un texte, et l'inspecteur n'avait plus qu'à le saisir de mémoire.

           L'écran savait pourtant que les deux formes circulent — une ligne,
           une seule, dans la fiche d'une constatation, cherche son domaine par
           `d.id === … || d.code === …`. *Une règle qui ne vit qu'à un endroit
           garde cet endroit, et rien d'autre.* `execClesDePortee` la porte
           désormais, dans `exec-boot.js`, à côté d'`api()` et du dépôt de
           pièce ; les trois lectures l'appellent, et les deux du formulaire
           n'en font plus qu'une.

           Normaliser le référentiel était l'autre voie : c'est une migration de
           données, et elle casserait l'import d'un classeur où une AAC écrit
           naturellement des codes. La tolérance à la comparaison est le plus
           petit changement qui ferme le défaut.

           **Ce que cela ne règle pas, et qu'il ne faut pas taire.** Sur le
           référentiel servi aujourd'hui, les deux exigences nomment les
           secteurs `OPS-TAC` et `AIR-OMA`, qui **n'existent plus** parmi les
           huit — `AMO, CAMO, CAT, STA, ATO, MED, ANP, ADM`. La liste du
           formulaire de constatation reste donc vide, pour une seconde raison,
           de données celle-là ; et le détecteur d'orphelins ne regarde que
           `secteurs`, `sous_activites` et `themes_supervision`, jamais
           `exigences`. Le contrôle relève le compte par secteur et le montre
           **sans l'affirmer nul** : un référentiel corrigé le fera monter sans
           rougir. C'est une question de maîtrise d'ouvrage, non de code.

           ── La ronde, et pourquoi une troisième suite ──

           `surv-parametres.smoke.js`, **30 contrôles**, détachée pour la raison
           du tour précédent : elle bâtit sa chaîne par l'API — une checklist,
           trois items, deux sous-thèmes — et l'efface en partant. Elle ne lit
           rien de ce que les autres laissent, et rien ne lit le sien. Le
           découpage ne coûte plus que ses déclarations, et c'était tout
           l'objet du n° 5.f.82.

           Ce qu'elle mesure, et qui ne tenait à rien :

             · la recherche ne redessine que le corps du tableau, **et le
               curseur reste dans le champ** — c'est la raison que son
               commentaire donne, et qu'aucun contrôle ne gardait ;
             · la portée se resserre de gauche à droite, une coche posée à la
               main survit au rafraîchissement du niveau, et des secteurs sans
               sous-activité **le disent** au lieu de proposer la liste
               entière ;
             · les six champs d'une ligne s'enregistrent d'eux-mêmes, le cache
               local suit, et changer de thème **écrit** la perte du sous-thème
               au lieu de seulement vider la liste ;
             · **« Ajouter » n'annule pas l'import : c'est l'autre mode.** Le
               bouton d'annulation de la question porte ce libellé, et les deux
               réponses écrivent. Qui croit annuler ajoute ;
             · ré-importer un sous-thème met son ordre à jour au lieu de le
               dupliquer — la propriété qui décide si un classeur se rejoue.

           ── Et deux fautes de ma propre écriture ──

           `Ctrl+A` n'a rien sélectionné sur ce poste : la frappe s'est
           **ajoutée** à la valeur en place — `IT-1IT-1b` —, et le contrôle l'a
           dit, parce qu'il comparait la valeur en base et non le fait d'avoir
           tapé. *Un contrôle qui regarde le geste au lieu de son effet ne voit
           pas ce genre de chose.*

           Le premier passage a rougi six contrôles, dont deux par ricochet : le
           sélecteur vide faisait lever la ligne qui cochait sa case. Un
           contrôle qui s'effondre sur l'absence de ce qu'il mesure reste utile
           ; ce sont ses voisins qu'il ne faut pas lire.

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | SURV, occurrences exercées | 241 / 311 (77 %) | **253 / 311 (81 %)** |
           | `exec-parametres.js` | 42 / 61, 13 noms non exercés | **60 / 61, aucun** |
           | Suites de SURV | 2 | **3** |
           | `taille` | 75 contrôles | **76** |
           | Campagne | 1 681 | **1 717** |

           Le seul geste qui reste au paramétrage est l'occurrence
           **indécidable** de la ligne 198 : un gestionnaire reçu en argument,
           `onclick="${onclick}"`, que la source ne nomme pas. Le relevé le dit
           plutôt que d'inventer — c'est la règle posée la veille (n° 5.f.83).

           Le gisement suivant de SURV est `exec-app.js` — 15 occurrences sur
           30, quatorze noms : le thème, la langue, la barre mobile et le
           panneau des notifications. Puis `exec-processus.js` (18 sur 32), et
           les deux fichiers qui portent les trois téléchargements encore sans
           ronde — `exec-checklists-saisie.js` (12 sur 16) et les deux gestes
           qui restent à `exec-constatations.js`.

       5.f.85 [x] **La coquille et sa barre de filtres — et une liste que
           personne n'avait regardée** — fait le 12 novembre 2026.
           `exec-app.js` était devenu à son tour le plus gros gisement de SURV —
           **15 occurrences sur 30**, quatorze noms. Ils se rangent en deux
           familles qui n'ont rien à voir avec un cycle de surveillance : la
           coquille — thème, langue, barre mobile, panneau des notifications — et
           la barre de filtres, dont huit listes sur dix restaient dehors.

           ── La quatrième suite de l'écran, et pourquoi ──

           `surv-coquille.smoke.js`, **15 contrôles**. C'était la ronde la plus
           indépendante du dépôt : elle ne voulait bâtir aucune chaîne. Elle en
           bâtit la plus courte possible — deux constatations directes —, et la
           raison est la mesure qui suit.

           ── Ce que la mesure a trouvé, et qui n'est pas de ce tour ──

           **`GET /constatations` rend une liste vide** à la session
           super-administrateur, quand le magasin du module en porte **quatre**,
           lu directement hors serveur. Trois causes plausibles sont écartées,
           mesurées une à une : la vue Prestataire (le compte est en vue AAC),
           le resserrement par instance (le choix enregistré est la vue
           régionale, qui laisse tout passer) et une route qui en masquerait une
           autre (il n'y en a qu'une). La cause demande d'instrumenter le
           serveur ; c'est un tour à part, et le nommer ici vaut mieux que de
           lui inventer une explication.

           Ce qui compte autant : **aucune suite ne l'avait jamais regardé.**
           Les trois rondes de SURV et la suite HTTP créent chacune leurs
           propres constatations — c'est la bonne pratique, et c'est elle qui
           avait rendu cette liste invisible. *Un jeu d'essai que rien ne lit
           n'est pas un jeu d'essai, c'est un décor.*

           ── Ce que la ronde mesure ──

             · **le thème** s'applique au document entier et se retient — non
               la seule pastille ;
             · **la langue** charge son volet *avant* de rendre : les deux
               volets non français pèsent 131 Ko et ne se chargent qu'à la
               demande, de sorte que rendre d'abord donnerait un écran resté en
               français, sans erreur ni trace. Les libellés de la barre changent
               tous, et reviennent un pour un ;
             · **le voile de la barre mobile porte le même geste que le bouton**
               — c'est lui qui rend la fermeture possible au doigt, hors de la
               barre ;
             · **le panneau des notifications** annonce le compte que l'écran a
               calculé, la cloche le bascule, un clic au dehors le referme et un
               clic dedans **ne** le referme pas. L'écouteur est posé sur le
               document, en différé, et se retire lui-même ;
             · **la barre de filtres** : les huit listes écrivent chacune son
               filtre ; la criticité **partitionne** la table — la somme des
               trois niveaux vaut le total, sans qu'aucun chiffre soit écrit
               dans le contrôle ; la liste des années n'offre que les années
               présentes ; et les deux règles que son commentaire énonce sont
               tenues — une sélection que rien ne porte **reste proposée**
               plutôt qu'orpheline, et la liste voisine **se vide sans retomber
               sur le référentiel**.

           Ces deux dernières ne se produisent pas en cliquant : l'instance ne
           porte que deux organismes, du même secteur. L'état est donc posé, et
           c'est la règle de rendu qui est lue — les gestes, eux, sont exercés
           juste au-dessus. *Mieux vaut mesurer la règle en le disant que ne pas
           la mesurer du tout.*

           ── Trois fautes de mon écriture, et ce que chacune enseigne ──

           1. **Un `<select>` posé sur une valeur qu'il n'offre pas** reste vide,
              sans lever. J'avais choisi l'année « 1970 » pour vider la table ;
              le filtre n'a jamais été écrit. *L'absence de l'option **est** la
              propriété* — la liste des années ne porte que celles qui existent,
              et c'est cela qu'il fallait vérifier.
           2. **Un compteur qui compte le message « aucune donnée ».** Les trois
              criticités rendaient « une ligne » chacune : deux fois le même
              rang d'absence. Le compteur écarte désormais les rangs à
              `colspan` et les rangs de détail. *Un compteur qui compte « rien à
              voir » ne mesure plus rien.*
           3. **Une assertion que le jeu d'essai ne peut pas montrer.** J'ai
              affirmé le resserrement d'une liste par une autre là où les plans
              ne couvrent qu'un domaine. Le contrôle avait raison de rougir ; la
              propriété a été reportée là où les données la portent.

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | SURV, occurrences exercées | 253 / 311 (81 %) | **266 / 311 (85 %)** |
           | `exec-app.js` | 15 / 30, quatorze noms | **29 / 30**, un seul |
           | `exec-plans.js` | 3 / 10 | **5 / 10** (la barre du plan) |
           | Suites de SURV | 3 | **4** |
           | Campagne | 1 717 | **1 732** |

           Il ne reste **deux** noms hors de portée des suites, et les deux pour
           la même raison : `execViewFNC` et `execAccuserReception` ne sont
           offerts qu'à un compte qui **ne gouverne pas** le module. La bascule
           « Vue Prestataire » les met à portée — en vue simulée, `req.user`
           *est* le prestataire —, et c'est la ronde suivante : une seule
           bascule pour les deux derniers gestes de l'écran.

           Le gisement qui vient ensuite est `exec-processus.js`, 18 sur 32.

       5.f.86 [x] **Le circuit guidé, retours compris — et une coupe faite
           d'abord au mauvais endroit** — fait le 13 novembre 2026.
           `exec-processus.js` était le dernier gros gisement de SURV — **18
           occurrences sur 32**, treize noms —, et tous se tiennent sur un même
           écran : le promeneur du circuit d'une activité.

           ── La ronde existait : elle était au mauvais endroit ──

           Elle vivait dans `surv.smoke.js`, au milieu d'un bloc de cinq mille
           lignes, et elle y **bâtissait déjà sa propre chaîne** — une activité
           hors plan, créée par le formulaire de l'écran, effacée en partant.
           Elle ne lisait rien de ce que les autres laissaient. Elle sort donc
           dans `surv-circuit.smoke.js`, et le budget de `surv.smoke.js` baisse
           une seconde fois : **7 739 → 7 513**.

           **La coupe a d'abord été faite au mauvais endroit.** La ronde se
           terminait par le ménage du dossier d'une **autre** chaîne — celle que
           `surv.smoke.js` bâtit plus haut —, et ce ménage lisait une variable
           du bloc englobant. L'extraction a rendu « chaine is not defined », et
           fait rougir un contrôle de `surv` qui comptait sur ce nettoyage.
           J'avais vérifié que le bloc ne **déclarait** rien d'extérieur ; je
           n'avais pas vérifié qu'il n'en **lisait** rien. *On ne coupe pas un
           fichier là où c'est commode, mais là où il n'est pas lié* — et la
           frontière était trois contrôles plus haut.

           Après correction, la somme est exacte : `surv` 223, `surv-circuit`
           6 — les 228 d'avant, plus le contrôle de console que chaque suite
           porte en propre.

           ── Le motif d'un renvoi passait par la boîte du navigateur ──

           `execProcRenvoyerSoumission` demandait son motif par `window.prompt` :
           ni traduit, ni aux couleurs de l'application, et **hors de portée
           d'une suite**, qui ne peut pas écrire dans une boîte que le navigateur
           ouvre hors de la page. C'était la seule du module — `exec-notifications.js`
           demande le motif d'un **rejet** par `oasisSaisir` depuis toujours, et
           c'est le même geste à une étape près.

           Elle passe par la boîte du socle, et c'est ce qui rend son contrôle
           possible. Deux autres subsistent dans le dépôt, hors de ce module : un
           `window.confirm` dans RAMP (`ramp-pac.js`) et un `window.prompt` au
           portail (`instances.ts`). Elles sont **nommées ici plutôt que
           corrigées au passage** : chacune appartient à l'écran qui la porte.

           **La contre-épreuve dit mieux que la correction.** Remise à
           `window.prompt`, la ronde ne rougit pas sur une assertion : elle
           **meurt** — « Runtime.callFunctionOn timed out », cinq minutes
           d'attente, aucun contrôle rendu. La boîte native ne fait pas échouer
           la mesure, elle l'empêche : le navigateur l'ouvre hors de la page, et
           le script qui l'a appelée reste suspendu là. *Un geste qui bloque la
           page ne se mesure pas « mal » — il ne se mesure pas.*

           ── Ce que la ronde mesure ──

           Le contrôle du parcours ne disait que la ligne droite — « soumise,
           validée, transmise ». Le circuit en a deux paliers de plus, et ce sont
           les **retours** : soumis → *rejet* → brouillon → soumis → valide →
           *renvoi* → brouillon → soumis → valide → envoyé → **acté**. Il les dit
           tous, dans l'ordre, et chaque palier est celui que le **serveur**
           porte, non celui que l'écran affiche.

           Et les contrats, un par geste :

             · `execProcDeclencher` pose la sous-étape et autorise l'édition,
               **et rien d'autre** — chercher un champ du formulaire mesurerait
               le formulaire, non le geste ;
             · la bascule d'édition n'existe qu'à la validation ; l'état **et**
               le libellé basculent, et se rendent ;
             · le rejet emporte le motif saisi dans les observations ;
             · **« Enregistrer » l'accord écrit les dates et le périmètre sans
               franchir l'étape** — la notification reste envoyée —, et
               « Confirmer » les écrit *et* franchit. La différence est la
               propriété, et elle est écrite dans la route elle-même ;
             · les deux cases de la portée hors plan se mesurent **l'une contre
               l'autre** : cocher une sous-activité entraîne tous ses thèmes, et
               un thème coché la tient tant qu'il en reste un — décocher le
               dernier la décoche ;
             · la ligne du lot hors plan rouvre le circuit **sur son activité** :
               c'est le seul chemin vers une activité qui n'est dans aucun plan ;
             · l'archivage range le lot **entier** d'un seul geste. La ronde le
               défait ensuite par la route, le geste inverse n'existant pas.

           ── Un fantôme retiré du dénominateur ──

           `voile.onclick = null` **retire** un gestionnaire : il n'en pose
           aucun. Le motif du relevé, qui cherche un identifiant, acceptait
           `null` comme un nom — et l'écran portait un geste **nommé « null »**,
           compté non exercé pour toujours, qu'aucune suite n'aurait jamais pu
           couvrir. Un seul dans tout le dépôt, mesuré avant d'écrire la
           correction. Même famille que le n° 5.f.83 : *retirer du dénominateur
           ce qui n'y a jamais eu sa place, sans rien ajouter au numérateur.*

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | SURV, occurrences exercées | 266 / 311 (85 %) | **276 / 310 (89 %)** |
           | `exec-processus.js` | 18 / 32 | **29 / 31** |
           | `surv.smoke.js` | 7 739 lignes | **7 513** |
           | Suites de SURV | 4 | **5** |
           | Campagne | 1 732 | **1 741** |

           Les deux occurrences qui restent à `exec-processus.js` sont
           **indécidables**, et l'outil le dit plutôt que de crier au loup : un
           gestionnaire composé au rendu, et un écouteur dont la cible est une
           variable locale. L'écran est donc couvert pour tout ce qui est
           décidable.

           Le gisement qui vient est `exec-dossier-actions.js`, 9 sur 18 : le
           **formulaire de constatation**, et parmi ses six noms
           `execFncOnSecteurChange` — le geste dont la liste des exigences a été
           corrigée la veille (n° 5.f.84) **sans qu'aucune ronde l'atteigne**.
           Une correction non exercée est une affirmation ; celle-là attend
           depuis un jour.

       5.f.87 [x] **Les quatre échanges du remplisseur, le classeur des
           constatations — et un défaut annoncé qui n'existait pas** — fait le
           13 novembre 2026.
           Il restait à SURV **cinq gestes de téléchargement ou de dépôt
           qu'aucune ronde n'atteignait**. Ils sont tous exercés, et plus aucun
           échange de fichier de cet écran n'est sans mesure.

           ── Les quatre du remplisseur de checklist ──

           `exec-checklists-saisie.js` portait seize occurrences, douze
           exercées, et **les quatre qui restaient étaient ses échanges avec le
           dehors** : le classeur qui sort, le document qui s'imprime, le
           classeur qui rentre, et la bascule qui retire un regroupement du
           décompte. Elles sont mesurées dans une **réouverture** du
           remplisseur, au sein de la ronde du volet, et non dans une suite à
           part : l'import se fabrique **hors du navigateur** — un `.xlsx` ne
           s'écrit pas dans la page —, et il faut donc sortir de l'évaluation
           pour le préparer, puis y revenir. *Rouvrir coûte un clic ; couper le
           bloc du dessus en deux coûterait sa chaîne.*

           Ce que chacun doit tenir :

             · le classeur **sort par une navigation** : la fenêtre est menée à
               l'adresse, le navigateur enregistre la pièce jointe et abandonne
               la navigation — un abandon déclaré de plus, et le remplisseur
               reste debout ;
             · le document d'impression est **composé dans le client**, comme
               celui de la fiche : `window.open` est enveloppée, et c'est le
               produit qui est mesuré — complet, en paysage, sept colonnes, son
               impression, et **les statuts que la ronde vient de poser**, lus
               au DOM et non au serveur ;
             · le classeur **rentre** et renseigne l'item que sa référence
               désigne ; l'écran rechargé rend ce que le serveur porte ;
             · la bascule d'un regroupement **le retire du dénominateur du
               taux** — le bandeau tombe de 141 à 140 —, marque ses lignes, le
               replie, et écrit le drapeau `disabled` **au serveur**. Et elle se
               défait : tout revient, drapeau compris.

           ── Trois pièges, et le troisième était un faux succès ──

           **Le signal d'enregistrement est la coche, non le mot.** L'écran
           écrit « … enregistrement » en *commençant* et « ✓ enregistré » en
           finissant : un motif sur `enregistr` rendait vrai au premier instant,
           et la ronde lisait la base au milieu de l'écriture — un contrôle qui
           mesure sa propre hâte.

           **Le plus petit regroupement, et non le premier.** Ils sont
           emboîtés — sous-domaine, thème, sous-thème —, et le premier dans
           l'ordre du document est le plus extérieur : ses lignes sont *toutes*
           celles de la checklist, cent quarante et une. Le drapeau s'écrivant
           item par item, à deux requêtes chacun, la bascule du plus grand
           demandait près de trois cents allers-retours pour mesurer la même
           propriété. La ronde prend le plus petit qui porte au moins une ligne.

           **`data-ref` n'est pas la référence.** Elle porte « référence +
           description » : c'est l'index de la recherche. La route, elle,
           retrouve les items par la **référence seule**. Un classeur bâti sur
           `data-ref` n'aurait rien trouvé — et un import qui n'importe rien
           rend « 0 » et un bandeau vert. *C'est la forme la plus dangereuse de
           l'échec : celle qui se présente comme un succès.* La référence se lit
           désormais dans la première cellule, et le contrôle dépose **deux**
           lignes dont une fictive, pour que le compte annoncé soit **un**, non
           deux.

           Un quatrième, du même genre : l'option d'un statut affiche
           `alias || libelle`, et le document d'impression écrit le `libelle`.
           Lire l'option aurait fait rougir le contrôle sur un alias — une
           mesure qui éprouve l'affichage là où elle croit éprouver la donnée.

           ── Le classeur des constatations, et ce qui ne part pas ──

           `execExporterConstatationsXlsx` exporte **la liste telle qu'elle est
           affichée** — les identifiants retenus par les filtres, le titre du
           sous-menu, les filtres en clair. Il n'y a nulle part ailleurs où
           l'éprouver : il faut une liste, et `surv-coquille` est la seule ronde
           qui en pose une. Elle y gagne sa première déclaration d'abandon.

           Deux propriétés, et la seconde est celle qu'on oublie : la liste part
           **dans l'adresse**, par une navigation qui ne quitte pas la page ; et
           **liste vide, rien ne part**.

           La contre-épreuve de la seconde est la plus parlante de ce tour. La
           garde retirée, l'adresse devient :

               …/constatations/export-xlsx?ids=&titre=…&filtres=Aucun+filtre

           Un classeur demandé **sans aucun identifiant**, deux abandons au lieu
           d'un, et deux contrôles rouges. Sans ce contrôle, l'écran aurait
           téléchargé un classeur vide en annonçant un succès.

           La seconde contre-épreuve discrimine ce qu'il faut : la persistance
           du drapeau retirée, la moitié **cliente** du geste reste parfaite —
           marque, libellé basculé, repli, décompte à 140 — et `enBase` rend
           `[]`. Deux contrôles tombent, 231 sur 233. *Un contrôle qui n'aurait
           regardé que l'écran aurait passé.*

           ── Un défaut annoncé qui n'existait pas ──

           Le n° 5.f.85 a laissé dans `surv-coquille.smoke.js` un commentaire
           annonçant un défaut : « `GET /constatations` rend une liste vide
           quand le magasin du module en porte quatre ». **La mesure portait sur
           le mauvais magasin.** Les quatre sont dans `data/execution.json`, le
           magasin de *développement* ; une suite n'y touche jamais — le harnais
           copie `tests/fixtures/` dans un bac neuf à chaque passage, et
           `tests/fixtures/execution.json` porte **zéro** constatation. La route
           rendait exactement ce que son bac contenait.

           *On ne lit pas l'état d'un serveur dans un fichier qu'il ne sert
           pas.* Le relevé est devenu un **contrôle** — « le bac n'en porte
           aucune, et la ronde pose les deux qu'il faut » —, de sorte que le
           jour où le jeu d'essai en portera, il le dira. L'entrée est
           **conservée** au registre, retirée mais non effacée : elle dit où la
           mesure a dérapé, et empêche de rouvrir la question.

           ── Un registre pour ce que le code ne peut pas trancher ──

           `docs/QUESTIONS-DE-MAITRISE-D-OUVRAGE.md` est ouvert, pour la même
           raison que le garde des pages sans chemin : **nommer sans décider**.
           Une question laissée dans un commentaire se perd ; une question qu'un
           agent tranche au passage est une décision prise par personne.

           Deux entrées ouvertes, et la première a de la suite :

             · **Q-01** — `RAB-OPS 1.037` nomme le secteur `OPS-TAC`,
               `RAB-145.A.30` nomme `AIR-OMA`, et les huit secteurs du
               référentiel sont `AMO, CAMO, CAT, STA, ATO, MED, ANP, ADM`.
               Vérifié dans les **deux** magasins. C'est la seconde raison —
               après le défaut de code corrigé en 5.f.84 — pour laquelle le
               sélecteur de dispositions et la liste d'exigences du formulaire
               de constatation restent vides. Et **aucun contrôle ne peut le
               dire** : le détecteur d'orphelins exclut les exigences,
               délibérément, pour ne pas les emporter quand on efface un
               secteur. L'exclusion est juste pour la suppression ; elle vaut
               aussi pour le comptage. *Ne pas supprimer et ne pas voir sont
               deux décisions ; une seule a été prise.*
             · **Q-02** — les deux dernières boîtes natives du dépôt, hors de ce
               module : un `window.confirm` dans RAMP, un `window.prompt` au
               portail. La contre-épreuve du n° 5.f.86 dit ce qu'elles coûtent :
               elles ne sont pas mal mesurables, elles sont **inéprouvables**.

           ── Le budget remonte, et à découvert ──

           `surv.smoke.js` : **7 513 → 7 890**. Le garde-fou de taille n'empêche
           pas de grandir, il empêche de grandir en silence — et ce bloc **est
           lié** : il lui faut un dossier, une checklist rattachée et le volet à
           l'étape « Réalisation », c'est-à-dire la chaîne que ce fichier bâtit
           déjà. La coupe qui vient est nommée dans le budget lui-même : le
           remplisseur est un éditeur plein écran de **seize** gestes, qui n'a
           besoin que d'un dossier et d'une checklist ; un
           `surv-checklist.smoke.js` les lui donnerait et emporterait du même
           coup les douze occurrences que la ronde du volet exerce aujourd'hui.

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | SURV, occurrences exercées | 276 / 310 (89 %) | **281 / 310 (91 %)** |
           | `exec-checklists-saisie.js` | 12 / 16 | **16 / 16** |
           | `exec-constatations.js` | 57 / 61 | **58 / 61** |
           | `surv.smoke.js` | 223 contrôles | **233** |
           | `surv-coquille.smoke.js` | 15 contrôles | **18** |
           | Campagne | 1 741 | **1 754** |

           Le gisement qui vient est `exec-dossier-actions.js`, **9 sur 18** :
           le formulaire de constatation, et parmi ses six noms
           `execFncOnSecteurChange` — le geste dont la liste des exigences a été
           corrigée en 5.f.84 **sans qu'aucune ronde l'atteigne**, et dont
           Q-01 dit maintenant qu'elle restera vide tant que la maîtrise
           d'ouvrage n'aura pas tranché. *Une correction non exercée est une
           affirmation.*

       5.f.88 [x] **Le tiroir de la constatation — et deux défauts qui se
           présentaient comme réglés** — fait le 13 novembre 2026.
           `exec-dossier-actions.js` portait **9 occurrences sur 18** sans
           ronde, et toutes les neuf vivent dans le même tiroir : le formulaire
           de constatation, ouvert par-dessus le rapport. Six noms : la
           fermeture par le bandeau et par le pied, la liste des exigences au
           changement de secteur, les deux façons d'ajouter une référence, le
           calcul de la date due, le garde de la date d'ouverture, le dépôt
           d'une preuve.

           Le tour prend place dans `surv-pieces.smoke.js`, seule suite qui
           ouvre ce tiroir, et dont la chaîne porte déjà ce dont le formulaire a
           besoin : un dossier, et une activité qui a une date de début. Il
           écrit une **seconde** constatation, la relit au serveur, puis
           **l'efface par la route** avant de rendre la main : la suite de la
           chaîne — rapport validé, constatation opposable, transmission —
           retrouve l'état qu'elle avait.

           ── Les deux défauts que la contre-épreuve a montrés ──

           **Le garde de la date disait déjà ce qu'il ne faisait plus.** Ôtée la
           ligne qui ramène la date d'ouverture à la borne, le bandeau paraît
           quand même — « La date d'ouverture ne peut pas être antérieure au
           début de l'activité (2026-09-01) » —, le champ garde le 15 juillet,
           et le serveur l'écrit. L'écran annonce un refus et enregistre la
           valeur refusée. *L'annonce n'est pas la correction* : un contrôle qui
           n'aurait lu que le bandeau aurait été vert sur un formulaire qui ne
           garde plus rien. Celui-ci lit la valeur du champ, celle de la date
           due, **et** ce que le serveur porte.

           **Une preuve peut être nommée sans être rattachée.** Ôté le
           `div.dataset.path = data.path`, le fichier part bien au serveur, la
           ligne paraît sous son nom, et la constatation enregistrée porte
           toujours « preuve-de-la-constatation.pdf » — parce qu'`execSaveFNC`
           se rabat sur le nom quand le chemin manque. Ce qui disparaît, c'est
           le **lien** vers le document déposé : la pièce existe sur le serveur,
           la constatation la nomme, et plus rien ne les joint. Une vérification
           faite au seul magasin aurait été verte. Le contrôle exige donc que la
           ligne affichée porte un chemin **non vide**.

           Les deux autres contre-épreuves ont dit ce qu'on leur demandait : la
           liste des exigences non rebâtie au changement de secteur, et le
           doublon de référence non refusé — « RAB-OPS 1.037, RAB-OPS 1.037,
           RAB-145.A.30 » jusque dans le magasin.

           ── Mesurer le chemin quand le contenu n'existe pas encore ──

           `execFncOnSecteurChange` est le geste dont la liste des exigences a
           été corrigée en 5.f.84 **sans qu'aucune ronde l'atteigne**. Elle est
           atteinte. Mais Q-01 dit que cette liste reste vide pour une raison de
           **données** : les deux exigences du référentiel nomment des secteurs
           qui n'existent plus parmi les huit. Un contrôle qui attendrait des
           exigences rougirait sur un produit sain.

           Le couple qui discrimine est ailleurs : **sans** secteur, la règle
           rend toutes les exigences actives — deux ; **avec** n'importe lequel
           des huit, elle en rend zéro. Le contrôle mesure donc que le geste
           rebâtit la liste et que la règle appliquée est bien celle de la
           portée. Le jour où la maîtrise d'ouvrage tranchera, c'est ce même
           contrôle qui dira que la liste s'est remplie — ou rougira si l'on
           croit avoir tranché sans que rien ne bouge. La note est portée au
           registre, sous Q-01.

           ── Un budget qui naît ──

           `surv-pieces.smoke.js` vivait sous le seuil des mille lignes : elle
           n'avait pas de budget, et n'en avait pas besoin. Le bloc l'a portée
           de 880 à **1 168** lignes, et le garde a dit « non déclaré ». C'est
           son autre office, celui qu'on voit moins : il ne surveille pas
           seulement les gros fichiers, **il remarque qu'un fichier est devenu
           gros**.

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | SURV, **noms** exercés | 281 / 310 (91 %) | **287 / 310 (93 %)** |
           | SURV, **occurrences** exercées | 462 / 505 (91 %) | **471 / 505 (93 %)** |
           | `exec-dossier-actions.js` | 9 / 18 occurrences | **18 / 18**, 11 noms sur 11 |
           | `surv-pieces.smoke.js` | 21 contrôles, 880 lignes | **27**, 1 168 |
           | Campagne | 1 754 | **1 760** |

           Le premier passage de cette campagne a perdu **deux** suites —
           `surv` et `profil-risque-navigateur` — sur « Target closed » : le
           navigateur est mort en cours de route, à deux endroits différents, et
           ni l'une ni l'autre n'est touchée par ce point. Aucun serveur
           orphelin, aucune mémoire à l'étroit. Repassée telle quelle, la
           campagne est entière. *Une suite qui meurt n'est pas une suite qui
           rougit, et l'on ne compte ni l'une ni l'autre comme un succès* : le
           chiffre ci-dessus est celui du passage complet, non du premier.

           ── Un libellé remis d'aplomb ──

           Ce tableau porte depuis plusieurs entrées « SURV, occurrences
           exercées : 276 / 310 », puis « 281 / 310 ». **Le chiffre comptait des
           noms**, non des occurrences : l'écran en porte 505, et le relevé dit
           les deux à côté l'une de l'autre. L'erreur est de libellé, non de
           mesure — le numérateur et le dénominateur venaient bien du même
           compte —, et elle a tenu parce que les deux ratios tombaient sur le
           même pourcentage. Ils y retombent ici, 93 % et 93 %. *Deux comptes
           qui donnent le même nombre ne sont pas le même compte.* Les deux
           lignes sont dites désormais, et le tableau du § 5.c avec elles.

           ── Ce que le relevé laisse derrière lui, et qui n'est plus un gisement ──

           Il ne reste plus un seul gros fichier : les vingt noms non exercés
           sont dispersés sur quatorze. Le plus chargé est `exec-etats.js`,
           **six occurrences** — et les six sont le **même geste**, posé six
           fois : `onclick="…${execEtatsOuvrir(l)}"`. Le relevé renonce à les
           nommer dès qu'il rencontre `${`, les appelle « ${} », et les comptera
           non exercées quoi qu'une ronde fasse. Le nom est pourtant lisible à
           l'endroit même où il est posé. C'est la famille du fantôme « null »
           du n° 5.f.86 : *six occurrences retirées du dénominateur, ou six
           occurrences rendues mesurables — mais pas six faux manquants de
           plus.*

           Le gisement qui vient, lui, est `exec-plans.js`, **6 sur 10** :
           quatre fonctions nommées, archiver un plan, exporter les plans en
           PDF, réinitialiser une activité et ouvrir son historique.


       5.f.89 [x] **« Indécidable » n'est pas « non exercé » — et j'ai lu le
           relevé comme on ne doit pas le lire** — fait le 13 novembre 2026.
           Le n° 5.f.88 se termine par une phrase fausse, écrite deux fois : au
           registre et dans le message de validation.

           ── Ce qui a été affirmé, et ce qui est ──

           J'ai écrit que `exec-etats.js` devait six occurrences à un défaut du
           relevé, que « les six sont le même geste, `execEtatsOuvrir` », et
           qu'il « les comptera non exercées quoi qu'une ronde fasse ». Les
           trois sont fausses.

             · Elles sont **indécidables** — `exerce: null`, `raison: composé au
               rendu` —, et non « non exercées ». C'est le verdict prudent que
               le relevé rend exprès, et son commentaire le dit depuis le
               8 novembre : *dire « non couvert » de ce qu'on ne sait pas
               rapprocher serait une fausse alarme.*
             · `execEtatsOuvrir` n'est **pas un geste**. C'est une aide d'une
               ligne qui **écrit** le gestionnaire :
               `const execEtatsOuvrir = (l) => \`execOpenActiviteProcessus(…)\`;`.
               La retenir serait exactement la faute que le relevé évite en ne
               retenant pas `_escAttr`, et un contrôle unitaire l'interdit
               nommément depuis le 11 novembre.
             · Le geste réel est `execOpenActiviteProcessus`, et il est **déjà
               exercé**, deux fois, depuis `exec-plans.js` et
               `exec-processus.js`.

           **Comment je m'y suis pris pour me tromper.** J'ai compté les
           occurrences en Python avec `exerce is not True` pour « reste à
           faire », ce qui met les indécidables au débit. C'est, mot pour mot,
           la faute contre laquelle le relevé est écrit — commise en le lisant.
           *Un outil qui distingue trois états ne protège pas celui qui n'en
           lit que deux.*

           La même lecture a produit un second chiffre faux dans la même entrée :
           « vingt noms non exercés dispersés sur **quatorze** fichiers ». Ils
           sont sur **dix** — les quatre autres ne portaient que des
           indécidables. Et en corrigeant le tableau du § 5.c, j'ai d'abord
           écrit « treize », de tête, avant de le mesurer. *Une erreur de
           lecture se reproduit tant qu'on corrige le chiffre sans changer la
           façon de compter.*

           ── Ce qui restait vrai, et qu'il a fallu corriger ──

           Le bilan du haut distingue les trois états depuis toujours. **La
           ligne par fichier, non** : elle disait `exec-etats.js — 28/34
           occurrences`, sans dire que six de ces trente-quatre ne sont pas
           mesurables. Un dénominateur dans lequel on ne peut pas progresser, et
           rien pour le signaler. Elle porte désormais « dont 6 indécidables ».

           C'est la suite directe du paragraphe que cette même ligne portait
           déjà — « une mesure qui ne nomme pas son unité laisse celui qui la
           lit en choisir une ». D'un cran plus loin : *il ne suffit pas qu'une
           mesure nomme son unité, il faut qu'elle dise ce qu'elle ne sait pas
           mesurer.*

           ── Et un cran de plus pour le nommeur ──

           La doctrine ne bouge pas : **on retient ce que l'interpolation
           écrit, non ce qui l'assemble.** Elle ne regardait que les littéraux
           écrits sur place ; elle regarde maintenant ceux qu'une aide du
           **même fichier** écrit à sa place. Une aide n'est reconnue que si son
           corps est un gabarit commençant par un appel, et **l'indirection ne
           se poursuit pas** : une aide qui appellerait une aide n'est plus
           quelque chose qu'on lit, c'est quelque chose qu'on exécute. *Une
           mesure qui se met à exécuter le code qu'elle mesure a changé de
           métier.*

           Une seule aide y répond dans tout le front. Une règle qui ne sert
           qu'une fois reste une règle : l'autre voie était de faire répéter six
           fois le même appel dans `exec-etats.js` pour plaire à l'outil, et
           *une mesure qui force le code à être moins bon est une mauvaise
           mesure.*

           Trois contrôles unitaires la tiennent, dont deux qui disent ce
           qu'elle **ne** fait **pas** : l'aide n'est jamais retenue à la place
           de ce qu'elle écrit, et deux crans d'indirection restent
           indécidables. Le contrôle du 11 novembre, qui exige l'indécidable
           sans carte des aides, est **conservé tel quel** — c'est lui qui
           garantit que l'indirection se lit dans le fichier et ne se devine
           pas.

           ── Et un garde né de la vérification faite à la main ──

           Pour m'assurer que le relevé figé décrivait encore ce que le script
           produit, j'ai comparé les deux à la main. **Rien ne le vérifiait.**
           Les `gestes-<écran>.json` servent de référence à la couverture
           déclarée et personne ne les recalcule à chaque campagne — le relevé
           de SURV demande cinq suites de navigateur et vingt minutes. Toucher
           au nommeur et oublier de refiger, c'est porter au dépôt un relevé qui
           décrit une règle qui n'existe plus.

           Le contrôle compare la **structure** — fichier, ligne, événement,
           nom, indécidabilité, raison —, jamais l'état d'exercice, qui vient
           des journaux. `relever` est pur : le contrôle coûte des
           millisecondes, là où refiger coûte vingt minutes.

           **Il a trouvé deux fichiers périmés à son premier passage** :
           `gestes-portail.json` et `gestes-mesures.json`, figés les 3 et
           4 novembre — donc **avant** que le champ `raison` n'existe. Refigés,
           leurs chiffres n'ont pas bougé d'une unité : la péremption était
           entière dans la structure, nulle dans les comptes. *Les nombres
           étaient justes ; la description ne l'était plus.* Le jour où un
           changement du nommeur déplacera un chiffre, ce garde le dira avant
           que le registre ne cite un nombre mort.

           ── Un navigateur qui meurt, deux fois sur trois campagnes ──

           Le premier passage de cette campagne a perdu `parcours` sur
           « Target closed », puis `frontend` — la suite suivante — sur un délai
           de navigation dépassé. Au n° 5.f.88, c'étaient `surv` et
           `profil-risque-navigateur`. **Deux campagnes sur les trois
           dernières** : ce n'est plus un accident, c'est une propriété de
           l'endroit où la campagne tourne.

           La mesure, cette fois, plutôt que la relance : aucun navigateur ni
           serveur de test laissé derrière — le harnais nettoie —, mais le swap
           à **4,75 Go sur 6**. La campagne partage la machine avec le travail de
           son propriétaire, traitement de texte, messagerie, synchronisation
           de fichiers, et c'est elle qui cède : un Chromium sans tête qui
           swappe meurt ou expire. Seules, les deux suites rendent 110 sur 110
           et 12 sur 12. Le passage suivant, relancé tel quel, est allé au bout :
           24 suites, 1 765 contrôles, aucun rouge — c'est lui que porte le
           tableau ci-dessous.

           La règle tenue est celle du n° 5.f.88 : *une suite qui meurt n'est
           ni un succès ni un échec du produit, et le chiffre porté est celui
           d'un passage complet.* Ce qui manque, et qui est nommé sans être
           fait : quand une suite meurt, le lanceur pourrait dire **dans quel
           état était la mémoire** à cet instant. Il a fallu le mesurer à la
           main, après coup — c'est-à-dire sur une machine qui n'était plus
           celle du moment.

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | SURV, occurrences exercées | 471 / 505 (93 %) | **477 / 505 (94 %)**, 6 indécidables |
           | `exec-etats.js` | 28 / 34, 6 indécidables | **34 / 34**, 25 noms sur 25 |
           | SURV, noms exercés | 287 / 310 (93 %) | **287 / 310 (93 %)** |
           | `unitaires.smoke.js` | 163 contrôles, 1 802 lignes | **168**, 1 997 |
           | Campagne | 1 760 | **1 765**, 24 suites, 0 rouge |

           Les noms ne bougent pas, et c'est la preuve que la correction ne
           gonfle rien : `execOpenActiviteProcessus` était déjà compté exercé.
           Ce qui change est la **lisibilité** — six occurrences cessent d'être
           muettes, et un fichier cesse d'annoncer un reste qu'il n'a pas.

           Le gisement qui vient est toujours `exec-plans.js`, **6 sur 10**.


       5.f.90 [x] **La page des plans : quatre commandes, une impression qui
           partait deux fois, et cent lignes que rien n'appelait** — fait le
           13 novembre 2026. `exec-plans.js` était le gisement annoncé par le
           n° 5.f.89, **6 occurrences sur 10** ; les quatre qui restaient sont
           les quatre commandes de la page : exporter les plans en PDF, ouvrir
           l'historique d'une activité, réinitialiser une activité déclenchée,
           archiver un plan entier.

           ── Où les loger ──

           `surv.smoke.js` est à son plafond. Une sixième suite, `surv-plans`
           (port 4810), qui bâtit sa propre chaîne — une notification posée sur
           une activité du plan validé de l'amorce, menée jusqu'au dossier, et
           une constatation dessus —, l'efface par le geste même qu'elle
           éprouve, et rend le plan désarchivé en partant. Elle ne lit rien de
           ce que les autres suites laissent. Le relevé réunit désormais
           **six** journaux.

           ── Ce que la suite tient : onze contrôles ──

           - **L'export** écrit les plans dépliés, sans la colonne des actions
             — autant de tables qu'à l'écran, une colonne de moins par table,
             aucun geste resté dans le document —, et sans plans à rendre il
             n'ouvre rien et le dit.
           - **L'historique** d'une activité du plan ouvre l'écran du circuit
             sur cette activité, et se referme.
           - **La réinitialisation** n'est offerte qu'à une activité
             déclenchée ; son refus ne retire rien ; une constatation qui en
             dépend la fait refuser par le serveur, et l'écran le dit ; la
             constatation retirée, elle emporte notification et dossier, et le
             bouton part. Le 400 est un refus **déclaré** : c'est la propriété
             mesurée.
           - **L'archivage** demande confirmation en nommant le plan et le
             nombre de ses activités ; son refus ne range rien ; accepté, il
             range le plan au serveur et le retire de la page.

           ── Une impression qui partait deux fois ──

           Le premier passage a rendu **dix sur onze**, et le rouge était un
           défaut du produit, non de la ronde : « Exporter PDF » appelait
           `print()` **deux fois**. Deux chemins y menaient — le chargement de
           la fenêtre, et un secours à 600 ms « au cas où le chargement serait
           déjà passé » —, et les deux passaient : le secours ne vérifiait que
           l'état du document, toujours `complete` à ce moment-là. Dans un vrai
           navigateur, la boîte d'impression s'ouvrait, et se rouvrait dès
           qu'on l'avait fermée.

           Personne ne l'avait vu parce qu'on ne regarde pas combien de fois une
           boîte s'ouvre : on la ferme, et on ferme la seconde en croyant
           fermer la première. La ronde **compte** les appels, dans la vraie
           fenêtre ouverte par l'écran. Le remède est une porte : le premier
           chemin arrivé imprime, l'autre trouve la porte fermée.

           ── Cent lignes que rien n'appelait ──

           `execShowActiviteHistorique` était défini **deux fois** : un écran
           hérité de PESSCO dans `exec-plans.js`, et un renvoi vers l'écran du
           circuit dans `exec-processus.js`, chargé après, qui l'écrasait. Le
           premier ne s'exécutait donc jamais. Le contrôle de l'historique le
           prouve en exigeant ce que seul l'écran du circuit produit — sa fin de
           fil, `.exec-histo-fin`. Les cent lignes sont retirées ; un
           commentaire dit où l'historique vit et pourquoi il n'est plus ici.
           C'est le danger ordinaire du code mort dans un espace global
           partagé : on l'aurait lu, corrigé, traduit, pour un effet nul.

           ── Contre-tests ──

           Six défauts réintroduits, un par un. Chacun rougit son contrôle ;
           deux en rougissent un second, par conséquence et non par
           recouvrement — le geste a eu lieu au « non », il n'y a plus rien à
           faire au « oui ».

           | Défaut réintroduit | Contrôle qui rougit |
           |---|---|
                      | A — la porte de l'impression ôtée | l'export, `impressions: 2` |
           | B — le renvoi de l'historique ôté | l'historique, et la console : `execShowActiviteHistorique is not defined` |
           | C — le « non » de la réinitialisation ignoré | son refus de confirmation (+ la réinitialisation acceptée) |
           | D — l'archivage sans rechargement | l'archivage accepté : le plan reste à la page |
           | E — la colonne des actions gardée à l'export | l'export |
           | F — le « non » de l'archivage ignoré | son refus de confirmation (+ l'archivage accepté) |

           C n'a pas rougi du premier coup, et c'était la ronde qui avait tort.
           Elle éprouvait le « non » pendant qu'une constatation retenait encore
           l'activité : un « non » ignoré partait au serveur, qui refusait pour
           une autre raison, et l'activité restait — le contrôle voyait ce qu'il
           attendait, sans que la garde y soit pour rien. Le « non » s'éprouve
           désormais quand plus rien ne retient l'activité. *Un refus ne se
           mesure que là où, sans lui, le geste passerait.*

           ── En passant ──

           Le titre du PDF est sorti « Activites de Supervision » : le
           dictionnaire français du module en porte des dizaines sans leurs
           accents — « Etats », « Delai », « Creer Constatation »,
           « Echeance »… Ce n'est pas l'objet de ce point ; c'est signalé à part,
           avec un contrôle à poser pour qu'ils ne reviennent pas.

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | `exec-plans.js` | 6 / 10 | **10 / 10** |
           | SURV, occurrences exercées | 477 / 505 (94 %) | **481 / 505 (95 %)** |
           | SURV, noms exercés | 287 / 310 (93 %) | **291 / 310 (94 %)** |
           | Campagne | 1 765, 24 suites | **1 776**, 25 suites, 0 rouge |

           Il reste dix-huit occurrences non exercées sur neuf fichiers, aucune
           au-delà de trois. Le gisement qui vient est `exec-processus-config.js`,
           **3 restes sur un même écran** : les deux filtres de la liste des
           processus, et le retrait d'un acteur dans l'éditeur.

       5.f.91 [x] **La configuration des processus sort de `surv.smoke.js`, et
           une suite seule cesse de se jeter sur la campagne d'un autre** —
           fait le 13 novembre 2026. `exec-processus-config.js` était le
           gisement annoncé par le n° 5.f.90 : trois restes sur un même écran,
           les deux filtres de la liste des processus et le retrait d'un acteur
           dans l'éditeur.

           ── Une coupe, pas un ajout ──

           La ronde qui parcourait cet écran vivait dans `surv.smoke.js`, à son
           plafond. Elle bâtissait déjà son propre processus, le dupliquait et
           retirait tout ce qu'elle avait posé ; elle n'était liée à rien
           d'autre. Elle en sort sans rien changer — 175 lignes —, dans une
           septième suite, `surv-processus` (port 4811), et y reçoit ce qui lui
           manquait. Le budget de `surv.smoke.js` **baisse une troisième fois**,
           7 890 → 7 736.

           ── Ce que la suite tient : neuf contrôles ──

           Les quatre de la ronde d'origine, et cinq de plus :

           - **les deux filtres** : filtrée sur l'autre type ou sur un autre
             secteur, la liste perd le processus de la ronde ; sur les siens,
             elle le rend ; filtres levés, elle se rend entière ; et le choix
             affiché tient à chaque pas ;
           - **le retrait d'un acteur** : deux acteurs à la première étape, le
             second marqué d'un rôle libre, le **premier** retiré. C'est bien
             lui qui part, et la saisie du second survit à la recomposition du
             formulaire ; enregistré, le serveur ne garde que lui ; le dernier
             retiré, l'étape redit qu'elle est vide, et refermer sans
             enregistrer ne change rien au serveur.

           ── Contre-tests : sept, et l'un mal visé ──

           | Défaut réintroduit | Contrôle qui rougit |
           |---|---|
           | G — le filtre de type ignoré au rendu | le filtre de type |
           | H — le filtre de secteur ignoré | le filtre de secteur |
           | I — le retrait sans relecture du formulaire | le retrait (+ ce que le serveur garde) |
           | J — le retrait ôte la dernière ligne, non celle du bouton | le retrait (+ ce que le serveur garde) |
           | K — le type choisi perd son « selected » | le filtre de type |
           | L — le secteur choisi perd son « selected » | le filtre de secteur |
           | M — une suite seule ne refuse jamais | le verrou consulté |

           K n'a pas rougi du premier coup. Le processus de la ronde est de
           type « constatation » ; le contrôle ne relisait le choix affiché
           qu'au pas où le filtre portait l'autre type, et le contre-test
           ôtait le « selected » de l'option que le contrôle ne regardait pas.
           Le choix se relit désormais aux deux pas, de type comme de secteur
           — d'où L, ajouté pour l'éprouver.

           ── Le relevé jeté sur la campagne d'un autre ──

           La tâche des accents — signalée au n° 5.f.90 et lancée depuis
           une autre session — jouait sa campagne dans son
           propre worktree pendant que je lançais le relevé. Le relevé a rendu
           « le port 4800 répond déjà : un autre serveur le tient » : le message
           même que le verrou de campagne existe pour remplacer (n° 5.f.80).

           Le verrou aurait pu le dire : il vit dans le répertoire temporaire du
           système, que les worktrees partagent, et la campagne de l'autre le
           tenait. Mais **une suite jouée seule ne le consultait pas** — le
           lanceur ne le prenait que pour une campagne entière — et le relevé
           lance ses suites par leur nom. Pire : le refus de la campagne
           conseillait précisément ce geste, « jouer une suite seule, qui a son
           propre port ». C'était faux. Une campagne joue **tous** les ports,
           celui de la suite seule compris, et les deux finissent par se
           croiser.

           Une suite seule qui démarre un serveur **consulte** désormais le
           verrou, sans le prendre — deux suites seules différentes tournent
           toujours ensemble —, et refuse si une campagne vivante le tient, en
           nommant son processus. Le conseil faux est retiré du refus de la
           campagne. Éprouvé en vrai, sur la campagne de l'autre session :
           `npm run smoke -- surv-plans` a refusé, code 2, en nommant le
           processus 75345. Un contrôle unitaire de plus, contre-testé (M).

           Ce qui reste nommé sans être fait : deux worktrees jouent toujours
           les mêmes ports. Le verrou les fait attendre l'un l'autre au lieu de
           se croiser ; il ne les fait pas tourner ensemble.

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | `exec-processus-config.js` | 14 / 17 | **17 / 17** |
           | SURV, occurrences exercées | 481 / 505 (95 %) | **484 / 505 (96 %)** |
           | SURV, noms exercés | 291 / 310 (94 %) | **294 / 310 (95 %)** |
           | `surv.smoke.js` | 7 890 lignes | **7 736** |
           | `unitaires.smoke.js` | 168 contrôles | **169** |
           | Campagne | 1 776, 25 suites | **1 782**, 26 suites, 0 rouge |

           Il reste treize noms non exercés sur huit fichiers, aucun au-delà de
           trois. Le gisement qui vient est celui des **documents
           imprimables** : la barre que portent la fiche de notification et le
           rapport dans leur fenêtre — imprimer, fermer, et, au rapport,
           écarter l'astuce d'impression —, cinq occurrences de même nature sur
           `exec-fiche.js` et `exec-rapports.js`.

       5.f.92 [x] **Les documents imprimables, dans leur vraie fenêtre — et un
           mouchard qui n'y entrait pas** — fait le 13 novembre 2026. C'était
           le gisement annoncé par le n° 5.f.91 : la barre que portent la fiche
           de notification et le rapport dans la fenêtre qu'ils ouvrent —
           « Télécharger PDF », « Fermer », et au rapport la croix qui écarte
           l'astuce d'impression. Cinq occurrences sur `exec-fiche.js` et
           `exec-rapports.js`.

           ── Présents dans un texte n'est pas faire ce qu'ils disent ──

           Ces boutons avaient un contrôle depuis le n° 5.f.74 : `surv.smoke.js`
           constate que le document produit les **porte**. Mais il le lit dans
           un relais — une fausse fenêtre qui recueille le texte écrit. Un
           bouton présent dans un texte n'est pas un bouton qui imprime.

           Une huitième suite, `surv-documents` (port 4812), ouvre la **vraie**
           fenêtre par le vrai geste — l'œil de la page des rapports, « Exporter
           PDF » du volet du dossier —, et y clique. L'impression est comptée
           (la boîte n'a pas à s'ouvrir) ; la fermeture est comptée **et
           exécutée** : la fenêtre doit être réellement fermée.

           ── Sa propre chaîne ──

           Une suite seule part de l'amorce, qui n'a ni dossier ni rapport
           transmis — seul statut que la page des rapports affiche. La ronde
           pose une notification sur une activité d'un plan validé, la mène au
           dossier, soumet le dossier, valide et transmet le rapport qui en
           naît. En partant elle supprime le dossier, ce qui emporte rapport et
           notification et rend l'activité « à notifier ».

           Le premier passage avait ajouté par-dessus une réinitialisation de
           l'activité : elle a rendu 404. La suppression du dossier avait déjà
           tout fait — la route le dit dans son code. Le geste redondant est
           retiré, et le 404 n'est pas déclaré : il n'y avait rien à refuser.

           ── Sept contrôles ──

           - la chaîne se bâtit, et la ronde ne laisse rien ;
           - au rapport, la croix écarte l'astuce **sans toucher à la barre** ;
             « Télécharger PDF » imprime une fois, la fenêtre reste ouverte ;
             « Fermer » la ferme ;
           - la fiche, ouverte avec impression automatique, s'imprime **une
             fois** d'elle-même au chargement — le défaut d'`exec-plans.js`
             (n° 5.f.90) ne s'y retrouve pas —, une de plus au bouton, et se
             ferme.

           ── Le mouchard n'entrait pas dans la fenêtre ──

           Le relevé a d'abord refusé la suite : rouge sous le mouchard, verte
           sans. Le mouchard est posé par le socle sur la page ; une fenêtre que
           l'écran ouvre lui-même ne le reçoit pas, et ses clics manqueraient au
           relevé **sans que rien ne le dise** — couverture nulle présentée comme
           mesurée. La suite l'y pose donc elle-même, et c'est là qu'elle
           cassait : par `eval`, que la politique de contenu de l'application
           refuse (`unsafe-eval`), et dont la fenêtre hérite.

           Il entre désormais par un élément de script, que la politique admet,
           et **après** que l'écran a écrit son document : `document.open()`
           efface les écouteurs du document qu'il remplace, et un mouchard posé
           avant serait présent sans rien voir. Sous le relevé, les contrôles
           exigent qu'il soit là dans chaque fenêtre. Mesuré : son registre
           porte les cinq gestes.

           ── Contre-tests ──

           | Défaut réintroduit | Contrôle qui rougit |
           |---|---|
           | N — la croix de l'astuce ne masque qu'elle-même | l'astuce du rapport |
           | O — « Fermer » de la fiche n'appelle plus `close` | la barre de la fiche |
           | P — la fiche s'imprime deux fois d'elle-même | l'impression automatique (+ la barre) |
           | Q — le mouchard non posé dans la fenêtre, sous le relevé | les deux barres ; et son registre tombe à **zéro** geste |

           O rougit parce que le bouton n'est plus trouvé par ce qu'il appelle,
           non parce que la fenêtre resterait ouverte : `close` est au
           navigateur, l'écran ne peut le casser qu'en ne l'appelant pas.

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | `exec-fiche.js` | 8 / 11 | **10 / 11** |
           | `exec-rapports.js` | 3 / 6 | **6 / 6** |
           | SURV, occurrences exercées | 484 / 505 (96 %) | **489 / 505 (97 %)** |
           | SURV, noms exercés | 294 / 310 (95 %) | **297 / 310 (96 %)** |
           | Campagne | 1 782, 26 suites | **1 789**, 27 suites, 0 rouge |

           Il reste dix noms non exercés sur sept fichiers, aucun au-delà de
           deux. Le reste de `exec-fiche.js` est « Soumettre pour validation »
           depuis l'aperçu de la fiche. Le gisement qui vient est
           `exec-prestataires.js` : **les deux tris** des tables de dossiers,
           en cours et archivés, sur un même écran.

       5.f.93 [x] **Les tris des dossiers, mesurés à deux lignes** — fait le
           14 novembre 2026. `exec-prestataires.js` était le gisement annoncé
           par le n° 5.f.92 : ses deux restes sont les tris des tables de
           dossiers en cours et de dossiers archivés, sur la page
           « Prestataires ». Celui des clôturés est exercé par `surv.smoke.js`.

           ── Un tri ne se mesure qu'à deux lignes ──

           Le contrôle des clôturés le dit lui-même : avec une seule ligne, la
           flèche est le seul témoin, et une flèche n'est qu'un état qui
           s'affiche. Une neuvième suite, `surv-dossiers` (port 4813), bâtit
           donc **deux** dossiers sur des activités dont les organismes
           partagent un domaine — ils tombent dans la même table —, et lit
           l'ordre des lignes : croissant au premier clic sur la référence,
           décroissant au second, l'ordre réellement inversé, et la flèche qui
           suit.

           Elle les mène ensuite à l'archive par les vraies routes — dossier
           soumis, rapport validé puis transmis, clôture, archivage — pour
           éprouver le second tri, puis les désarchive et les supprime. Six
           contrôles, chaîne et ménage compris.

           ── Contre-tests ──

           | Défaut réintroduit | Contrôle qui rougit |
           |---|---|
           | R — le second clic ne bascule plus le sens (dossiers en cours) | le tri des dossiers en cours |
           | S — la table des archivés ignore le tri | le tri des dossiers archivés |
           | T — le décroissant n'inverse plus l'ordre (dossiers en cours) | le tri des dossiers en cours |

           Ce que la mesure ne prouve pas, et que S a montré : aux dossiers en
           cours, l'ordre par défaut — par date — coïncide avec l'ordre
           croissant des références. Le premier clic y serait donc vert même
           sans effet ; c'est le retour décroissant qui prouve le tri, et R et T
           le gardent. Aux archivés, l'ordre non trié est l'inverse — 002 puis
           001 —, et le premier clic s'y mesure aussi.

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | `exec-prestataires.js` | 6 / 8 | **8 / 8** |
           | SURV, occurrences exercées | 489 / 505 (97 %) | **491 / 505 (97 %)** |
           | SURV, noms exercés | 297 / 310 (96 %) | **299 / 310 (96 %)** |
           | Campagne | 1 789, 27 suites | **1 795, 28 suites** |

           Il reste huit noms non exercés sur six fichiers, aucun au-delà de
           deux. Le gisement qui vient est `exec-adapters.js` : **le
           changement d'instance** et **le renvoi vers la gestion des droits**,
           les deux gestes que l'adaptateur pose sur la barre du socle.

       5.f.94 [x] **Soumettre depuis l'aperçu — et un dossier supprimé que
           l'écran redemandait** — fait le 14 novembre 2026. Le reste
           d'`exec-fiche.js` : « Soumettre pour validation », au pied de
           l'aperçu de la fiche qu'offre le formulaire d'une notification en
           brouillon.

           ── Trois issues au choix du validateur ──

           Soumettre ouvre le choix du validateur. La ronde, ajoutée à
           `surv-documents`, pose un brouillon par la route, l'ouvre par le
           formulaire, passe à l'aperçu, et y soumet :

           - le choix **refusé** se ferme, et la notification reste un
             brouillon ;
           - **confirmé sans validateur**, il reste ouvert, l'écran le dit
             (« selectionner_validateur »), et rien ne part ;
           - le validateur **choisi**, la notification est soumise **à lui** —
             le serveur garde son identifiant —, la saisie est gardée, le volet
             se ferme et l'écran passe aux soumises.

           Elle la rejette puis la supprime en partant.

           ── Ce que la ronde a trouvé en passant ──

           Le premier passage était vert sur les trois contrôles, et rouge sur
           la console : un 404 sur `GET /dossiers/:id`, le dossier que la ronde
           venait de supprimer. La cause est dans l'écran, non dans la ronde.

           `execOpenDossierSlider` retient le dossier vu
           (`EXEC_STATE.selectedDossier`), et rien ne l'oublie à la fermeture
           du volet. `execRefreshDynamic`, qu'appellent toutes les actions, le
           recharge **unitairement** dès qu'il est retenu. Un utilisateur qui
           regarde un dossier, ferme le volet, puis le supprime du tableau :
           le rafraîchissement de la suppression redemande au serveur ce qu'on
           vient de lui faire supprimer, et chaque action suivante le
           redemande encore. Mesuré par le vrai geste — la référence saisie,
           comme à l'écran : **deux 404 de suite**, et le dossier toujours
           retenu.

           Deux corrections, chacune à l'endroit qui sait :

           - `execDeleteDossier` sait ce qu'il supprime : il oublie le dossier
             retenu si c'est lui. **Aucune** demande ne part plus ;
           - `execRefreshDynamic` oublie un dossier dont le rechargement rend
             **404** et que la liste ne porte plus — supprimé par une autre
             main, ou par les États. **Une** demande, puis plus aucune. Pour le
             distinguer d'une panne passagère, `api()` attache désormais le
             code HTTP à l'erreur qu'elle lève (`e.statut`) : une panne ne fait
             rien oublier.

           Deux pistes plus larges ont été écartées, toutes deux mesurées
           fausses à la lecture :

           - oublier à la fermeture du volet : `execShowSlider` ferme le volet
             précédent **après** que `execOpenDossierSlider` a retenu le
             dossier — le volet du dossier aurait perdu le sien ;
           - oublier tout dossier absent de la liste : la liste d'un
             prestataire ne porte que les dossiers **clôturés**, alors qu'il
             ouvre le dossier d'une constatation avant la clôture
             (`exec-constatations.js`). Son volet aurait perdu son dossier.

           Le ménage de la ronde passe donc désormais par le geste de l'écran,
           et deux contrôles comptent les demandes faites pour le dossier :
           zéro au geste, une à l'autre main. Le 404 de l'autre main est
           déclaré ; c'est le compte qui garde ce que la déclaration dispense.

           Ce qui reste : `execEtatsSupprimer` ne connaît que la notification,
           et s'en remet au rafraîchissement — un 404 au plus, non mesuré par
           son propre geste.

           ── Contre-tests ──

           | Défaut réintroduit | Contrôle qui rougit |
           |---|---|
           | U — la suppression n'oublie plus le dossier retenu | le geste : une demande au lieu de zéro |
           | V — le rafraîchissement garde un dossier introuvable | l'autre main : deux demandes, non oublié |
           | W — `api()` ne porte plus le code HTTP | l'autre main : deux demandes, non oublié |
           | X — refuser le choix soumet quand même | le refus (+ sans validateur, par suite) |
           | Y — confirmer sans validateur est accepté | sans validateur (+ le choix) |
           | Z — le validateur choisi n'est pas transmis | le validateur choisi |

           U montre que le contrôle du geste ne se suffit pas de l'oubli : sans
           la première correction, la seconde oublie le dossier après un 404 —
           déclaré —, et seul le compte des demandes le voit.

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | `exec-fiche.js` | 10 / 11 | **11 / 11** |
           | SURV, occurrences exercées | 491 / 505 (97 %) | **492 / 505 (97 %)** |
           | SURV, noms exercés | 299 / 310 (96 %) | **300 / 310 (97 %)** |
           | `surv-documents` | 7 contrôles | **12** |
           | Campagne | 1 795, 28 suites | **1 800, 28 suites** |

           `exec-fiche.js` est complet. Le gisement qui vient est
           `exec-adapters.js` : l'instance regardée et le renvoi vers la
           gestion des droits, les deux gestes que l'adaptateur pose sur la
           barre du socle — deux gestes qui quittent la page, et qu'on mesure
           donc de part et d'autre du chargement.

       5.f.95 [x] **La barre du socle : l'instance, les droits — et un bouton
           qui manquait quand le compte arrivait le dernier** — fait le
           14 novembre 2026. Le reste d'`exec-adapters.js` : les deux gestes
           que l'adaptateur pose sur la barre supérieure, l'instance regardée
           et le renvoi vers la gestion des droits.

           ── Deux gestes qui quittent la page ──

           Changer d'instance écrit le choix chez le serveur, puis **recharge**
           le module ; la gestion des droits **navigue** vers un autre écran.
           On ne les mesure donc pas dans la page, mais de part et d'autre du
           chargement. La dixième suite SURV, `surv-barre`, le fait :

           - reprendre l'instance déjà regardée ne fait **rien** — ni écriture,
             ni rechargement (une marque posée dans la page y survit) ;
           - une autre instance choisie est retenue par le serveur, et la page
             rechargée la montre ; le même geste ramène l'origine. Le choix est
             persisté pour le compte : la ronde le rétablit par la route quoi
             qu'il arrive, et le contrôle exige que la route n'ait **pas** eu à
             servir ;
           - « Gestion des Droits » ouvre l'écran des droits réglé sur SURV, et
             « Retour au module » y ramène.

           ── Ce que la ronde a trouvé en passant ──

           Le premier passage était vert. Le passage témoin d'après, sur le même
           code, rougissait : **le bouton des droits manquait**.

           La barre se dessine à trois arrivées : `/vue`, `/instance`, et le
           compte. Le bouton tient au rôle, donc au compte. L'adaptateur
           attendait bien `EXEC_BOOT` pour redessiner — mais deux attentes
           pendaient à cette promesse, la sienne et celle de la page qui **pose**
           le compte, et la sienne, inscrite la première, était servie la
           première : elle redessinait sur un compte encore inconnu. Le bouton
           ne tenait donc qu'à ce que `/vue` ou `/instance` réponde **après**
           `/context`.

           C'est l'ordre ordinaire, à dix ou vingt millisecondes près : douze
           rechargements, douze boutons. Forcé — `/context` retardé —, le
           bouton manque, et rien ne le rend. Un administrateur pouvait ne pas
           trouver la gestion des droits, et la retrouver en rechargeant.

           La correction est à l'endroit qui sait : la page redessine la barre
           sitôt le compte posé (`index.html`). L'attente de l'adaptateur, qui
           ne servait à rien, est retirée, et son commentaire dit pourquoi.

           Un relevé ne verrait ce défaut qu'une fois sur cent. Le contrôle ne
           s'en remet donc pas au hasard : il **force** l'ordre perdant —
           `/context` retardé dans la page avant que rien n'y soit chargé —,
           vérifie qu'il l'a bien obtenu (le compte servi après les deux
           autres), puis exige le bouton.

           Deux autres choses apprises en route :

           - le contrôle « sans effet » rougissait, au défaut réintroduit, par
             une **exception** — le rechargement emportait le contexte de
             l'évaluation — et non par son nom. Il lit désormais ce
             rechargement comme le défaut qu'il est ;
           - au défaut C (plus de rechargement), le retour à l'origine échoue
             aussi : l'adaptateur garde l'instance d'avant, et juge le retour
             sans objet. La route rétablit, et le contrôle le voit.

           ── Contre-tests ──

           | Défaut réintroduit | Contrôle qui rougit |
           |---|---|
           | A — reprendre la même instance écrit et recharge | sans effet (rechargée) |
           | B — le choix n'est plus écrit chez le serveur | une autre instance retenue |
           | C — plus de rechargement après le choix | retenue, et le retour à l'origine |
           | D — le renvoi vise un autre module | les droits réglés sur SURV, et le retour |
           | E — le bouton des droits n'est plus posé | les droits, et le retour |
           | F — la page ne redessine plus le compte posé | le contexte arrivé le dernier |

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | `exec-adapters.js` | 2 / 4 | **4 / 4** |
           | SURV, occurrences exercées | 492 / 505 (97 %) | **494 / 505 (98 %)** |
           | SURV, noms exercés | 300 / 310 (97 %) | **302 / 310 (97 %)** |
           | Suites SURV | 9 | **10** |
           | Campagne | 1 800, 28 suites | **1 808, 29 suites** |

           La campagne a été coupée par une mise en veille de la machine
           (batterie à 1 %, quatre heures d'hibernation) : `ramp-navigateur`,
           qui tournait, a perdu son navigateur, et `droits-navigateur` a
           démarré au réveil. Les deux ont été rejouées — seules, puis dans le
           même processus derrière `surv-barre`, comme en campagne —, vertes.
           Leurs contrôles restés en vol avaient été comptés à la suite
           suivante (`PLAN`, 88 au lieu de 51) : le total ci-dessus est fait
           des comptes de chaque suite, non de ce relevé faussé.

           `exec-adapters.js` est complet. Restent, hors des deux noms qu'un
           compte gouvernant ne voit pas : la remise d'une constatation
           directe, l'œil des statistiques, et le fond de la fenêtre de
           commentaire.

       5.f.96 [x] **Remettre une constatation, l'ouvrir depuis les statistiques,
           refermer un commentaire par son fond** — fait le 14 novembre 2026.
           Trois gestes que rien n'exerçait, et qui se suivent dans la vie
           d'une constatation relevée hors activité. Onzième suite SURV,
           `surv-constatations`.

           ── La remise ──

           `surv.smoke.js` menait la constatation jusqu'au courriel de remise et
           s'y arrêtait : sa ronde l'efface en partant, et l'écran n'offre plus
           de l'effacer une fois remise. Celle-ci l'efface par la route. Elle
           passe par le sas de messagerie de la suite : rien ne sort de la
           machine.

           - **sans destinataire**, l'écran le dit et rien ne part — aucun
             appel à `/transmettre`, la constatation reste validée, le bouton
             reste libre ;
           - **le destinataire saisi**, la constatation est remise **à lui** —
             le serveur le garde —, ouverte, sa fiche servie en PDF, et le volet
             rouvert sur elle ;
           - le courriel arrive au sas, la référence en objet et **le lien** de
             la fiche dans le corps.

           Ce dernier contrôle a d'abord rougi sur un écran sans défaut : il
           cherchait la fiche **en pièce jointe**. Elle n'y est pas, et c'est
           voulu — `transmission.js` dépose le PDF et en met le lien dans le
           corps. Le contrôle suit désormais le chemin du destinataire : le lien
           dans le courriel, puis le document par ce lien, qui commence par
           `%PDF-`.

           ── L'œil des statistiques ──

           `execOuvrirConstatation` aiguille selon le statut, et arme le retour.
           Ouverte et majeure, la constatation est dans « émises — ouvertes » :
           l'œil la mène à son suivi PAC, et « Retour » ramène aux
           statistiques, le détail de l'indicateur toujours ouvert.

           ── Le fond de la fenêtre de commentaire ──

           Elle s'ouvre au refus des preuves, à l'étape de la mise en œuvre, que
           la constatation n'a pas atteinte : la ronde appelle donc ce que le
           bouton appelle. Le geste mesuré est le clic : dedans, la fenêtre
           tient ; sur le fond, elle se referme ; et rien ne part.

           ── Contre-tests ──

           | Défaut réintroduit | Contrôle qui rougit |
           |---|---|
           | G — plus de garde sans destinataire | sans destinataire (le serveur refuse : 400), la remise, la console |
           | H — le volet n'est plus rouvert après la remise | la remise |
           | I — le destinataire saisi n'est pas celui qui part | la remise, le courriel |
           | J — l'œil n'arme plus le retour | l'œil des statistiques |
           | K — l'œil n'aiguille plus une constatation ouverte vers son suivi | l'œil des statistiques |
           | L — le fond referme à tout clic, dedans compris | la fenêtre de commentaire |
           | M — le fond ne referme plus | la fenêtre de commentaire |

           G montre que la garde de l'écran n'est pas redondante : sans elle,
           le serveur refuse bien, mais l'agent lit « Destinataire manquant »
           après un appel qui a échoué, au lieu de la consigne de l'écran.

       5.f.97 [x] **Du côté de l'organisme : accuser réception, consulter une
           constatation — et une phrase fausse corrigée** — fait le 14 novembre
           2026. Les deux derniers noms de SURV. Douzième suite,
           `surv-prestataire`.

           ── Ce qui était écrit, et qui était faux ──

           La ligne de SURV ci-dessus disait ces deux noms **hors de portée des
           suites** : offerts au seul compte qui ne gouverne pas le module, ils
           auraient exigé une seconde session, quand la suite se connecte en
           super-administrateur. Un passage ancien de la note de couverture
           disait de même pour `execViewFNC`.

           La note avait pourtant vu le chemin dès le n° 5.f.85 : la bascule
           « Vue Prestataire » les met à portée, `req.user` y étant le compte
           simulé. Le serveur y sert un compte de rôle `PRESTATAIRE` —
           `M3_Prestataire` à l'écran —, borné à l'organisme choisi : il ne
           gouverne pas. La ronde annoncée n'avait pas été écrite ; la phrase
           fausse, elle, était restée. C'est la même faute que la phrase du
           n° 5.f.88, que le n° 5.f.89 a corrigée : *une limite écrite se relit
           comme un fait, longtemps après que ce qui la fondait a changé.*

           La ronde bascule par la route — la bascule par la barre est éprouvée
           dans `surv.smoke.js` — et rend la vue Autorité quoi qu'il arrive : la
           vue est persistée pour le compte.

           ── L'accusé de réception ──

           Une notification envoyée par les routes ; en vue Prestataire, l'écran
           raisonne en organisme et offre l'accusé. Refusé à la confirmation,
           rien ne part ; confirmé, le serveur le porte, avec son auteur, et le
           bouton se fige sur « accusé ».

           ── Consulter une constatation ──

           L'Autorité prend l'accord, qui ouvre le dossier, y pose une
           constatation, valide et transmet le rapport, clôture, et solde la
           constatation. L'organisme la consulte : l'œil « Consulter », et non
           le crayon ; la fiche sans rien de saisissable ; « Retour » aux
           constatations du dossier.

           Le chemin a été **cherché**, non supposé. La première ronde cherchait
           le dossier dans les pages de la vue, et ne l'y trouvait pas : aucune
           ne liste les dossiers, et la table des constatations mène une
           constatation en vigueur — **soldée comprise**
           (`EXEC_CONSTA_EN_VIGUEUR`) — à son plan d'actions, non à son
           dossier. Le seul chemin que l'écran offre à l'organisme passe par le
           tableau de bord, ses statistiques, « émises — clôturées », et l'œil
           d'une constatation soldée portée par un dossier
           (`execOuvrirConstatation`).

           C'est un constat, pas un défaut corrigé : un organisme ne rejoint
           le dossier d'une constatation, et sa fiche en lecture, que par les
           statistiques. Si l'on veut qu'il le puisse depuis la table de ses
           constatations, c'est une décision d'écran — à prendre, non à glisser
           dans une ronde.

           ── Contre-tests ──

           | Défaut réintroduit | Contrôle qui rougit |
           |---|---|
           | N — refuser la confirmation accuse quand même | le refus |
           | O — l'écran ne se rafraîchit plus après l'accusé | l'accusé donné (bouton non figé) |
           | P — un dossier clôturé offre le crayon | l'œil « Consulter », et la consultation |
           | Q — « Retour » mène à un autre onglet du dossier | la consultation |

           ── Le dernier « non exercé » n'en était pas un ──

           Le relevé, refait sur les douze suites, laissait **un** nom non
           exercé : `e`, au fond de la fenêtre de commentaire — le geste que
           `surv-constatations` presse, et que ses contre-tests L et M font
           rougir. Le geste joue ; c'est le relevé qui ne le voyait pas.

           `el.onclick = e => { … }` pose une fonction fléchée **anonyme**. Le
           motif statique lisait `e`, son **paramètre**, comme le nom du
           gestionnaire ; à l'exécution, une affectation sur un membre ne donne
           aucun nom à la fonction, et le rapprochement ne pouvait jamais se
           faire. La même chose entre parenthèses, `(e) => …`, n'entrait pas au
           relevé du tout : le motif exige un identifiant.

           Les deux formes sont désormais traitées pareil : un identifiant suivi
           de `=>` n'est pas un nom. Même famille que la correction de `null`
           (n° 5.f.83) — *retirer du dénominateur ce qui n'y avait pas sa place,
           sans rien ajouter au numérateur.* Le relevé figé est ajusté de cette
           seule entrée, et le contrôle des unitaires qui compare le figé au
           relevé frais le confirme.

           Ce qui reste est un **angle mort nommé** : sept fonctions fléchées
           posées en propriété, dans tout le dépôt, n'entrent pas au relevé.
           Les nommer par leur source, des deux côtés, les y ferait entrer ;
           c'est un chantier du relevé, non de SURV, et il toucherait aussi le
           portail.

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | SURV, noms exercés | 302 / 310 (97 %) | **306 / 309 (99 %)** — tous les décidables |
           | SURV, occurrences exercées | 494 / 505 (98 %) | **498 / 504** — toutes les décidables, 6 indécidables |
           | Suites SURV | 10 | **12** |
           | Campagne | 1 808, 29 suites | **1 823, 31 suites** |

           SURV est entier pour tout ce qu'un relevé sait décider. Restent deux
           choses, qui ne sont pas des rondes à écrire :

           - **l'angle mort du relevé** — nommer par leur source les sept
             fonctions fléchées posées en propriété, des deux côtés du
             rapprochement. C'est un chantier du relevé ; il touche le portail ;
           - **l'accès de l'organisme au dossier d'une constatation** — par les
             seules statistiques aujourd'hui. Une décision d'écran, à demander
             à la maîtrise d'ouvrage avant toute ligne de code.

       5.f.98 [x] **L'angle mort du relevé : les flèches posées en propriété,
           nommées par leur texte — et seize là où l'on en disait sept** —
           fait le 14 novembre 2026. Une suite SURV de plus, `surv-fenetres`,
           et une ronde de plus au `parcours`.

           ── Ce qui manquait au relevé ──

           `overlay.onclick = () => execCloseSlider()` pose une fonction sans
           nom : une affectation sur un membre n'en donne aucun. Le relevé
           nommait un gestionnaire en propriété par l'identifiant écrit après
           `=` ; une flèche n'en a pas, et elle restait dehors. Le n° 5.f.97
           l'avait dit — « sept fonctions fléchées » —, sans les avoir comptées
           toutes.

           Le compte a été refait sur **toutes** les affectations
           `.on<événement> =` des sources, contre ce que le relevé en retenait.
           Il en manquait **seize**, en trois familles :

           - neuf flèches derrière une cible simple — `el.onclick = (e) => …` ;
           - six derrière une cible qui est un **appel** —
             `el.querySelector('#exec_preuve_ok').onclick = () => …`. Le motif
             ne lisait qu'un identifiant pointé avant `.on…` : ces affectations
             n'entraient au relevé sous **aucune** forme, nommée ou non. Elles
             n'étaient pas dans les sept ;
           - une avec un type de retour TypeScript — `(e): void => …`
             (`instances.ts`).

           Quatorze dans SURV, deux dans le portail. La seule affectation encore
           hors du relevé est `voile.onclick = null`, qui retire un geste.

           ── Les nommer par leur texte, des deux côtés ──

           Le texte d'une flèche est ce que les deux côtés voient : la source
           l'écrit, le navigateur le rend par `String(fn)`. Mais pas sous la même
           forme — un écran TypeScript est réimprimé par esbuild, qui change les
           guillemets et réindente les blocs, et un commentaire est blanchi d'un
           côté, gardé de l'autre. Les deux côtés passent donc par **une seule**
           mise en forme, `formeDeFleche` : esbuild réimprime l'expression, et
           les blancs se réduisent. Le mouchard, quand une fonction n'a ni nom
           ni globale qui la porte, rend son texte au lieu de « (anonyme) » ; le
           côté Node le met en forme.

           Le texte **entier** est la clé, non le premier appel qu'il contient :
           `el.remove` ou `fermer` diraient trop peu, et confondraient les
           fenêtres. Le prix, dit : deux flèches identiques en deux endroits ne
           font qu'un geste, comme deux attributs qui appellent la même fonction.

           Quatre contrôles unitaires le gardent : une flèche écrite et la même
           servie par esbuild ont une clé ; un commentaire n'y change rien ; deux
           flèches qui appellent autre chose restent deux ; les deux côtés
           passent par la même fonction.

           Le deuxième a rougi au premier passage, sur un code sans faute
           apparente : esbuild **garde** certains commentaires, et `String(fn)`
           les rend tous, quand la source arrive aux motifs déjà blanchie. Une
           flèche commentée ne se serait jamais rapprochée. Aucune ne l'est
           aujourd'hui, et c'est pourquoi le relevé ne l'aurait pas dit :
           `formeDeFleche` blanchit désormais elle-même, des deux côtés.

           ── Ce que les suites pressaient déjà, et ce qu'elles ne pressaient pas ──

           Le premier relevé refait a rapproché **neuf** flèches sur seize —
           toutes dans SURV, aucune au portail. C'est la preuve que le
           rapprochement tient : ce sont celles que des rondes pressent, et le
           fond de la fenêtre de commentaire que `surv-constatations`
           contre-teste en est.

           Restaient cinq gestes SURV, tous des **renoncements** — le fond du
           volet, le fond du choix du validateur, et dans la fenêtre d'intitulé
           d'une preuve son fond, « Annuler », et la touche Entrée, qui vaut
           « Ajouter ». La treizième suite SURV, `surv-fenetres`, les joue par
           leurs vrais chemins — la soumission d'une notification, le sélecteur
           de fichiers d'une preuve — et compte les écritures pendant chaque
           geste : la fenêtre doit se fermer, et rien ne doit partir. L'Entrée
           est l'inverse : un seul dépôt, sous l'intitulé saisi ; une autre
           touche ne valide rien.

           Une attente bornée garde la ronde : une fenêtre qui ne se refermerait
           plus aurait laissé pendre la promesse qui l'ouvre, et la suite se
           serait **arrêtée** au lieu de rougir. Le contre-test T l'a confirmé :
           il rougit, et ne pend pas.

           ── Une phrase du portail, fausse sans que rien ne le dise ──

           La note de couverture du portail portait : *« Il ne reste aucun geste
           du portail qui soit à la fois couvrable et non couvert. »* Le choix de
           l'instance dans la barre l'était — couvrable, non couvert —, mais
           invisible : c'est la flèche de `instances.ts`. Le `parcours` le couvre
           au même pas : l'instance d'essai qu'il vient d'ouvrir est choisie
           dans la barre, le portail se recharge sur elle, puis le même geste
           ramène l'origine. Le choix étant persisté pour le compte, la route le
           rétablit quoi qu'il arrive, et le contrôle exige qu'elle n'ait pas eu
           à servir. *Un bloc vide ne prouve rien de plus que l'instrument qui
           l'a vidé.*

           La seconde flèche du portail, `(e) => e.preventDefault()` sur le
           `mousedown` du bouton de vidage, est la même précaution que
           l'attribut déjà déclaré « pas un geste » : elle est déclarée à côté.

           ── Contre-tests ──

           | Défaut réintroduit | Contrôle qui rougit |
           |---|---|
           | R — le fond du volet ne referme plus | le fond du volet |
           | S — le fond du validateur referme à tout clic, dedans compris | le choix du validateur |
           | T — le fond de la preuve ne referme plus | la preuve par son fond (sans pendre) |
           | U — « Annuler » valide au lieu de renoncer | « Annuler », et l'Entrée (un dépôt de trop) |
           | V — toute touche vaut Entrée | l'Entrée (une autre touche valide) |
           | W — le choix d'instance ne recharge plus le portail | l'instance choisie dans la barre |
           | X — le choix d'instance n'envoie pas la valeur choisie | l'instance choisie dans la barre |
           | Y — le mouchard ne met plus le texte en forme par `formeDeFleche` | les deux côtés, par la même fonction (unitaires) |
           | Z — la mise en forme ne blanchit plus les commentaires | un commentaire ne change pas la clé (unitaires) |

           Sous W et X, la route a rétabli l'instance : le reste du parcours
           n'en a pas hérité (110 sur 111).

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | SURV, noms exercés | 306 / 309 | **320 / 323** — tous les décidables ; 512 occurrences sur 518, 6 indécidables |
           | Portail, noms exercés | 67 / 84 | **68 / 86** — le plafond, 10 motivés, 8 indécidables |
           | Affectations `.on… =` hors du relevé | 16 | **0** (et `= null`) |
           | Suites SURV | 12 | **13** |
           | Campagne | 1 823, 31 suites | **1 834, 32 suites** |

           Le relevé n'a plus d'angle mort connu parmi les gestionnaires posés
           en propriété. Ce qu'il ne voit pas encore, il ne le sait pas — et
           c'est le compte de toutes les affectations, refait contre lui, qui
           l'a montré cette fois-ci : *mesurer l'instrument contre une liste
           qu'il n'a pas faite lui-même.*

           ── Une décision, prise le même jour ──

           Le n° 5.f.97 laissait ouverte une question d'écran : un organisme ne
           rejoint le dossier d'une constatation, et sa fiche en lecture, que
           par les statistiques — « émises — clôturées », puis l'œil. Faut-il
           l'y mener aussi depuis la table de ses constatations ?

           **Décidé par la maîtrise d'ouvrage, le 14 novembre 2026 : la
           situation actuelle est maintenue.** Le chemin par les statistiques
           est le chemin voulu, et `surv-prestataire` le garde. Ce n'est donc
           plus une question en attente, ni un défaut à corriger : une ronde
           qui ne trouverait pas le dossier depuis la table des constatations
           ne devra pas le « réparer ».

       5.f.99 [x] **PLAN, mesuré avant d'être réécrit : huit gestes de plus,
           un motif périmé, et un nom que rien ne pouvait rapprocher** — fait
           le 14 novembre 2026. PLAN est le prochain écran de la conversion
           (5.c) ; sa seconde suite, `plan-gestes`.

           ── Les onze qui restaient, relus contre l'écran ──

           Le relevé laissait onze gestes non exercés, et la note en disait
           quatre inatteignables. Relus un par un :

           - **trois le restent** — la barre de sous-onglets
             (`PLAN_STATE.currentSub`), qu'aucune entrée de `PLAN_NAV` ne
             déclare ; l'approbation du directeur et la transmission, dont les
             boutons exigent `valide` ou `approuve_dg` dans le seul rendu qui
             ne reçoit que des plans `soumis` ;
           - **le quatrième ne l'était plus** : `planAppliquerInstance` était
             dit hors d'atteinte faute de multi-instances, « Docker étant à
             l'arrêt ». L'environnement d'essai en offre — `surv-barre` change
             déjà l'instance de SURV par la même barre du socle. C'est la faute
             des n° 5.f.88 et 5.f.97, une troisième fois : *une limite écrite
             se relit comme un fait longtemps après que ce qui la fondait a
             changé* ;
           - **les sept autres** n'avaient jamais été dits inatteignables : ils
             n'étaient pas pressés.

           ── La seconde suite, et le socle qu'elle partage avec SURV ──

           `plan-gestes` avait besoin de la mise en place de `surv-socle.js` —
           sas, serveur, mouchard, console, session. La copier aurait fait deux
           socles qui divergent. Trois choses seules distinguent un module :
           son chemin, l'élément où il pose son contenu, la largeur de fenêtre
           de sa suite. Elles sont devenues des paramètres de
           `module-socle.js` ; `surv-socle.js` les fixe pour SURV, et ses
           treize suites n'ont pas bougé.

           Huit gestes, onze contrôles :

           - l'instance regardée — reprise sans effet ; une autre retenue, le
             module rechargé, et le même geste qui ramène l'origine sans que la
             route ait à servir ;
           - la croix du panneau des notifications ;
           - les flèches du calendrier, qui ne valent que si la piste déborde :
             la fenêtre rétrécie, l'écouteur `resize` doit les armer ; « › »
             défile, « ‹ » ramène ; la largeur rendue, elles suivent ;
           - l'étiquette d'une sous-activité — voir plus bas ;
           - « Activité pour ce prestataire » : le plan s'ouvre, et la nouvelle
             activité reprend le prestataire ;
           - le dépli des modifications d'un amendement, dans l'historique ;
           - « Tout sélectionner », à la synchronisation des risques.

           Le plan, son activité, sa validation et son amendement soumis sont
           bâtis par les routes, et retirés par elles ; un contrôle exige qu'il
           n'en reste rien.

           ── Deux fautes de ma ronde, une leçon de l'écran ──

           Le premier passage a rendu neuf sur onze. L'historique : j'avais
           appelé la page `history` ; elle s'appelle `historique`. L'étiquette :
           j'exigeais que cocher la case **ne bouge pas** le volet. L'écran les
           lie exprès — cocher ouvre, décocher referme (`pl-crud.js`) — et
           c'était mal lire l'écran. Le contrôle mesure désormais l'accord de
           la case et du volet, dans les deux sens, par un vrai clic de souris.

           ── Une garde qui ne garde rien ici ──

           L'étiquette porte `onclick="event.stopPropagation();"`, censé
           empêcher le clic de basculer le volet une seconde fois. Le
           contre-test qui la **retire** (AE) est resté vert : dans Chrome,
           un clic sur une étiquette placée dans un `<summary>` est activé par
           l'étiquette, et le volet ne bascule pas de lui-même. La garde n'a
           ici aucun effet mesurable, et le contrôle ne la prouve pas — il est
           dit tel, dans la suite. Elle reste, inoffensive : d'autres
           navigateurs ont traité autrement le contenu interactif d'un
           `<summary>`, et ce dépôt ne les éprouve pas. *Un contre-test vert
           n'est pas un échec de la méthode : c'est elle qui dit ce qu'un
           contrôle ne prouve pas.*

           ── Un nom que rien ne pouvait rapprocher ──

           Le relevé refait laissait un quatrième non exercé :
           `this.classList.toggle`, dans le dépli d'un amendement — le geste
           que la ronde presse, et que son contre-test (AG) fait rougir.

           Le gestionnaire commence par une **déclaration** :
           `const r=document.getElementById('${diffRowId}');…`. Aucune règle du
           nommeur ne s'y appliquait, et il se nommait par ses quarante-huit
           premiers caractères. Côté source, l'interpolation gardée dans ce
           fragment l'envoyait sur la voie des noms « posables », qui en tirait
           **deux** gestes ; côté mouchard, le fragment portait l'identifiant
           réel. Rien ne pouvait se rapprocher. `document.getElementById`
           passait pour exercé grâce à une **autre** occurrence — la croix des
           notifications —, et `this.classList.toggle` restait non exercé pour
           toujours. Le masquage par agrégation du n° 5.f.30, encore.

           Une déclaration en tête se saute désormais, et l'on nomme ce qui
           suit, par les mêmes règles — `r.style.display` ; s'il ne suit rien,
           l'appel qui initialise la variable. Mesuré sur les sept écrans avant
           de figer : **une seule occurrence** change, celle-ci. Deux cas
           s'ajoutent aux contrôles du nommeur.

           ── Contre-tests ──

           | Défaut réintroduit | Contrôle qui rougit |
           |---|---|
           | AA — reprendre la même instance écrit et recharge | reprendre sans effet |
           | AB — la croix vise un autre panneau | les notifications |
           | AC — plus d'écouteur `resize` | l'armement des flèches, et le défilement |
           | AD — les deux flèches défilent dans le même sens | le défilement |
           | AE — la garde de l'étiquette retirée | **aucun** — voir plus haut |
           | AF — le prestataire n'est plus gardé à l'ouverture | « Activité pour ce prestataire » |
           | AG — le chevron ne marque plus son dépli | l'historique |
           | AH — « Tout sélectionner » ne décoche plus | la synchronisation |
           | AI — la règle de la déclaration retirée | les deux cas du nommeur, et le relevé figé |

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | PLAN, noms exercés | 77 / 93 | **85 / 93** — les trois restants inatteignables, mesurés ; 5 indécidables |
           | PLAN, occurrences exercées | — | **127 / 137**, 7 indécidables |
           | Suites PLAN | 1 | **2** |
           | Campagne | 1 834, 32 suites | **1 847, 33 suites** |

           PLAN est désormais mesuré jusqu'à son plafond. Sa conversion peut
           commencer — à la manière de DROITS (suite n° 1) : les contrôles de
           ses deux suites sont la définition de « la réécriture marche ».

       5.f.100 [x] **L'approbation du directeur et la transmission, rendues à
           l'écran — et une lettre que le serveur jetait** — fait le
           14 novembre 2026, sur décision de la maîtrise d'ouvrage.

           ── La décision ──

           Le n° 5.f.99 laissait deux actes du circuit (Chap. 4 §4.2.3.e-f)
           qu'aucun écran n'offrait, quand le serveur les exécute : leurs
           boutons vivaient dans la page de validation, qui ne reçoit que des
           plans soumis, et ils exigent un plan validé. La question était de
           les rendre accessibles ou de les retirer. **Décidé : les rendre
           accessibles.**

           ── Où, et à qui ──

           Au **détail du plan**. Ce n'est pas un choix d'agencement : les deux
           gestes y ramènent déjà après succès (`planOpenDetail`). L'écran
           savait où il les attendait ; seul l'appel manquait.

           À l'intersection de deux règles : l'administrateur agit comme DG — la
           règle que l'écran portait —, et le serveur exige le privilège de
           validation sur le secteur du plan. *Un bouton que le serveur
           refuserait ne s'offre pas.* « Approuver (DG) » sur un plan validé,
           « Transmettre au prestataire » sur un plan approuvé, et plus rien
           sur un plan transmis.

           La branche de la page de validation, qui ne pouvait jamais
           s'afficher, est retirée, avec le statut `valide_directeur` qu'elle
           testait et qu'aucune transition ne produit.

           ── Ce que la ronde a trouvé en jouant l'acte ──

           Le contrôle de la suite d'origine **constatait** le manque. Il a été
           réécrit pour jouer les deux actes par leurs boutons — l'approbation
           et ses deux invites enchaînées, le commentaire puis la lettre de
           transmission ; la transmission refusée une fois à la confirmation,
           puis confirmée.

           Tout a tenu, sauf une chose, que le contrôle cherchait exprès : **la
           lettre de transmission se perdait.** L'écran la demande ; la
           confirmation de la transmission la dit « enregistrée » ; le
           gestionnaire générique des transitions ne retenait que le motif et
           le commentaire. Sur un acte d'autorité, c'est une donnée saisie et
           jetée sans un mot. Aucune suite ne pouvait le voir tant que le
           bouton n'existait pas : la route était éprouvée par la suite HTTP,
           mais avec un corps qui ne portait pas de lettre.

           Le serveur la garde désormais, sur le plan et dans son circuit, et
           refuse une lettre qui n'est pas un texte raisonnable plutôt que de la
           tronquer. Deux contrôles HTTP de plus.

           ── Une faiblesse vue, et non corrigée ici ──

           Les sept transitions du circuit passent par un seul gestionnaire,
           qui **ne vérifie pas le statut d'origine** : la route
           `transmettre` transmettrait un brouillon, `valider` validerait un
           plan jamais soumis. L'écran seul tient l'ordre du circuit. Le
           corriger change la règle de toutes les transitions, et la suite
           HTTP en exerce plusieurs hors de l'ordre de l'écran : c'est une
           décision à part, nommée ici plutôt que glissée dans celle-ci.

           ── Contre-tests ──

           | Défaut réintroduit | Contrôle qui rougit |
           |---|---|
           | AJ — le bouton d'approbation n'est plus rendu au détail | l'approbation, et la transmission qui la suit |
           | AK — « Transmettre » offert dès le plan validé | l'approbation (transmettre offert trop tôt) |
           | AL — le serveur ne garde plus la lettre | la lettre gardée (HTTP) |
           | AM — la transmission part sans confirmation | la transmission (le refus transmet) |

           ── Ce que cela change aux chiffres ──

           | | avant | après |
           |---|---|---|
           | PLAN, noms exercés | 85 / 93 | **87 / 93** — le seul reste, la barre de sous-onglets, est inatteignable |
           | Contrôles HTTP de PLAN | 71 | **73** |
           | Contrôles de navigateur de PLAN | 51 | **52** |
           | Campagne | 1 847, 33 suites | **1 850, 33 suites** |

       5.f.101 [x] **PLAN en TypeScript, premier fichier : les libellés et
           l'état — et un nom que le socle déclarait pour un autre** — fait le
           14 novembre 2026. La conversion de PLAN commence (5.c), par le seul
           de ses treize fichiers qui n'a pas d'interface, `pl-i18n.js`
           (1 032 lignes). C'est l'ordre du portail en 5.c.1 : ce qui n'a pas
           d'interface se prouve entièrement.

           ── Ce qui est converti ──

           | Source | Devient |
           |---|---|
           | la table `PLAN_TR`, trois volets de 330 clés | `traductions.fr.ts`, `.en.ts`, `.pt.ts` — un fichier par volet, sous le seuil de forme |
           | `tp`, `pt` | `traductions.ts` |
           | `PLAN_MODULE_API`, `PLAN_STATE` | `etat.ts` — l'état d'un écran n'avait rien à faire dans le fichier des libellés |
           | ce que la page lisait en globales | le sas `globales/pl-i18n.ts`, construit vers `modules/planification/app/pl-i18n.js` |

           Les volets ne sont pas recopiés : ils sont **générés** depuis la
           table elle-même, relus, et comparés entrée par entrée. Le français
           définit les clés, les deux autres sont typés par lui — une
           traduction oubliée ne construit plus.

           ── La surface, mesurée ──

           `PLAN_MODULE_API` et `PLAN_TR` étaient des `const` de premier
           niveau : des globales **lexicales**, lues en identifiant nu, et
           qu'un module ne peut pas créer. Le sas les pose sur `window`, où une
           lecture nue les retrouve — la leçon de `CURRENT_LANG` (5.c.1).
           Aucun autre fichier ne redéclare l'un des cinq noms, faute de quoi
           la pose serait masquée. Les deux contre-tests qui retirent une pose
           arrêtent l'écran au montage — `PLAN_STATE is not defined`,
           `PLAN_MODULE_API is not defined` : l'un arrête `plan-gestes` après
           trois contrôles rouges, l'autre en fait tomber huit sur onze.

           ── La preuve d'équivalence ──

           L'ancien fichier, pris dans `git`, et le paquet construit, chacun
           dans un contexte isolé : **6 077 comparaisons, aucun écart** —
           chaque clé dans six langues, dont une inconnue, une vide et une
           nulle ; chaque clé avec des arguments, `$&` compris ; `pt` avec et
           sans table du portail ; l'état initial selon quatre valeurs du
           stockage ; les lectures nues et sur `window`. La comparaison a été
           contre-essayée cinq fois — une pose retirée, `tp` qui remplace tout,
           `pt` qui préfère la langue du portail, une traduction altérée, une
           autre clé de stockage —, et chaque fois elle a mordu.

           Elle a aussi montré ce qu'elle préserve et qu'on ne choisirait pas :
           `tp('field_changed', 'A', 2, '$&')` rend `« {2} »`, l'argument `$&`
           étant lu par `replace` comme « le texte trouvé ». C'est l'ancien
           comportement, conservé : une conversion ne corrige rien, elle rend
           vérifiable.

           Une seule différence, dite : `tp` convertit ses arguments par
           `String()`, l'ancien les passait bruts. Une fonction passée en
           argument aurait été **appelée** par `replace` ; mesuré, aucun appel
           n'en passe — ce sont des nombres et des chaînes.

           ── Un nom que le socle déclarait pour un autre ──

           Le compilateur a refusé la première construction : `frontend/socle/
           chrome.ts` **déclarait** `window.PLAN_STATE`, qu'il lit pour déplier
           le volet latéral de PLAN. Il le faisait faute de définisseur — PLAN
           était en JavaScript. Il en a un maintenant, et la règle de 5.b veut
           que le module qui définit un nom soit le seul à le déclarer. La
           déclaration passe au sas de PLAN, **optionnelle**, parce que c'est la
           vérité : seule la page de PLAN le pose.

           ── Deux garde-fous qui ont demandé leur dû ──

           - **le typage ne se défait nulle part** : ma première écriture de
             `traductions.ts` lisait la table et `window` par
             `as unknown as`. Refusé, à bon droit. La table s'affecte sans
             transtypage à un type indexé par chaîne — le même objet, la même
             lecture —, et `PORTAL_TRANSLATIONS`, que **rien ne définit** dans
             le dépôt, est déclaré avec les autres noms sans propriétaire
             (`sans-proprietaire.d.ts`) plutôt que tu par un transtypage. `pt`
             rend donc toujours la clé : c'était vrai avant, c'est écrit
             maintenant ;
           - **les clés orphelines** : le garde lisait la table dans
             `public/…/js` seul. La table partie dans `frontend/`, il aurait
             déclaré orphelines les deux mille clés que les fichiers restés en
             JavaScript demandent. Il lit désormais les deux répertoires, et la
             forme convertie des volets (`export const FR = {`).

           Et un troisième, qui a mordu avant toute suite : la page laissée sur
           l'ancien chemin, **la construction s'arrête** — « un sas que rien
           n'atteint ». Le contrôle des ressources servies n'a pas eu à parler.

           ── Contre-tests ──

           | Défaut réintroduit | Ce qui rougit |
           |---|---|
           | AO — le sas ne pose plus `PLAN_STATE` | l'écran au montage — trois contrôles rouges, puis la suite s'arrête sur l'exception |
           | AP — le sas ne pose plus `PLAN_MODULE_API` | l'écran au montage ; 8 contrôles sur 11 |
           | AQ — la page demande encore l'ancien chemin | la construction elle-même |
           | 1 à 5 — sur la comparaison | la comparaison, chaque fois |

           ── Où en est PLAN ──

           | | |
           |---|---|
           | Fichiers convertis | **1 sur 13** — 1 032 lignes sur 5 958 |
           | Restent | `pl-namespace.js` (28), `pl-instances.js` (61), et les dix qui portent l'interface |
           | Contrôles qui définissent « la réécriture marche » | 52 + 11 de navigateur, 73 HTTP — inchangés, tous verts |
           | Campagne | **1 850, 33 suites** — inchangée : la conversion n’ajoute ni ne retire aucun contrôle |

       5.f.102 [x] **PLAN en TypeScript, deuxième pas : la façade et
           l'instance — une façade que personne ne lit, et un script qui ne
           publie plus rien** — fait le 15 novembre 2026. `pl-namespace.js`
           (28 lignes) et `pl-instances.js` (61) : les deux fichiers de PLAN
           qui portent le moins d'interface.

           ── Mesurer d'abord : une photographie de la page ──

           Ni l'un ni l'autre ne se prouve par une comparaison de valeurs : ce
           qu'ils font tient à la page entière — l'ordre de chargement, la
           barre du socle, l'enveloppe que la page pose sur `planNavigateTo`.
           La page de PLAN a donc été **photographiée** dans un navigateur
           avant la conversion, puis après : `window.PL` — ses clés, chacune
           de ses fonctions par son nom, son accesseur `state`, et le fait que
           `navigateTo` soit la fonction d'origine et non l'enveloppe —, les
           quatre noms de `pl-instances`, la liste d'instance de la barre, et
           les exceptions de la page.

           ── La façade : convertie telle quelle, et sans lecteur ──

           `window.PL` est le point d'entrée documenté du module — « c'est
           elle, et elle seule, que le portail, le chrome partagé ou un autre
           module doivent utiliser ». **Aucun fichier du dépôt ne la lit.**
           Elle est convertie à l'identique, en sas : retirer un nom n'est pas
           l'objet d'une conversion, et son absence de lecteur est écrite dans
           le sas, pour qu'on la pèse le jour où PLAN n'aura plus de
           JavaScript.

           Les fonctions qu'elle capture sont définies par des fichiers restés
           en JavaScript. Le TypeScript les **déclare**, en un seul endroit —
           `restant.d.ts`, la frontière de la cohabitation —, toutes
           optionnelles, parce que c'est la vérité pour un programme qui ne
           voit pas la page. Chaque ligne en partira avec le fichier qui
           définit son nom.

           ── L'instance : un script de page, et non un sas ──

           `pl-instances.js` posait quatre noms au premier niveau. **Aucun
           autre fichier ne les lit** : le geste passe par une fermeture remise
           à la barre du socle. Converti, le fichier ne publie donc rien — il
           est rangé dans `pages/` —, et les quatre noms quittent la portée
           globale. C'est la **seule** différence entre les deux photographies,
           et elle est déclarée.

           Un piège évité en l'écrivant : `pl-instances` n'a besoin que de
           l'adresse de l'API, qui vivait dans `etat.ts`. L'importer aurait
           emporté dans son paquet un **second** état de l'écran, distinct de
           celui que la page partage. L'adresse a son module, sans effet de
           bord, que `etat.ts` réexporte.

           ── Ce que le relevé a dit ──

           Refait sur les deux suites de PLAN, il rendait d'abord **138**
           occurrences pour 137 : j'avais oublié de retirer les deux anciens
           fichiers, qui n'étaient plus chargés et que le relevé lisait encore.
           Retirés, il rend 137, comme avant — et l'action de barre
           `planAppliquerInstance`, posée désormais depuis le paquet, est
           **reconnue au vol** : le mouchard lit le texte de la fermeture, que
           la construction n'a pas renommée.

           ── Contre-tests ──

           | Défaut réintroduit | Ce qui le voit |
           |---|---|
           | AR — la façade lit `planNavigateTo` à la demande | la photographie : elle rendrait l'enveloppe |
           | AS — la page ne charge plus le script de l'instance | la construction : « un sas que rien n'atteint » |
           | AT — le choix d'instance n'appelle plus rien | `plan-gestes` : l'instance retenue |

           ── Où en est PLAN ──

           **3 fichiers sur 13**, 1 121 lignes sur 5 958 — les trois qui n'ont
           pas d'interface. Restent les dix qui en portent, 4 837 lignes.

       5.f.103 [x] **Le circuit des plans, tenu par le serveur** — fait le
           15 novembre 2026, sur décision de la maîtrise d'ouvrage.

           Le n° 5.f.100 l'avait vu et nommé : les sept transitions d'un plan
           passent par un seul gestionnaire, qui ne vérifiait pas le statut
           d'origine. `transmettre` transmettait un brouillon, `valider`
           validait un plan jamais soumis ; l'écran seul tenait l'ordre. Sur
           des actes d'autorité, c'est l'écran qui protégeait le serveur — à
           l'envers.

           ── La règle ──

           Chaque transition déclare d'où elle part, et ces origines sont
           **celles que l'écran offre**, relevées dans ses gabarits :

           | Transition | Depuis |
           |---|---|
           | soumettre | brouillon, rejeté |
           | valider, rejeter, rejeter définitivement | soumis (et `en_revue`, que l'écran traite comme soumis) |
           | approuver (DG) | validé |
           | transmettre | approuvé DG |
           | archiver | tout statut, sauf archivé — l'écran l'offre ainsi |

           Hors de cet ordre, la route répond **409 `transition_invalide`**,
           avec le statut trouvé et ceux attendus, et le plan ne bouge pas —
           la convention que RAMP suit déjà pour ses fiches. Le statut est lu
           **dans** la transaction : deux décisions simultanées ne passent pas
           toutes deux sur la foi d'une lecture d'avant. Et la vérification
           vient **après** celle des droits : un lecteur reçoit toujours son
           403, et la suite HTTP l'éprouvait déjà.

           Ce qui n'a pas bougé le dit autant que ce qui a bougé : les 52 + 11
           contrôles de navigateur de PLAN passent sans changement — l'écran
           ne demandait jamais une transition hors d'ordre.

           ── Contre-tests ──

           | Défaut réintroduit | Contrôles qui rougissent |
           |---|---|
           | AU — plus aucune vérification | les trois contrôles d'ordre |
           | AV — un plan rejeté ne se resoumet plus (règle trop étroite) | **27** — tout le cycle qui suit la resoumission |
           | AW — l'approbation admise depuis un brouillon (règle trop large) | le contrôle du brouillon, et le cycle qui suit |

           AV est le plus instructif : une origine oubliée ne fait pas tomber
           un contrôle, elle fait tomber le cycle. C'est la raison de relever
           les origines dans l'écran plutôt que de les écrire de mémoire.

           | | avant | après |
           |---|---|---|
           | Contrôles HTTP de PLAN | 73 | **76** |
           | Campagne | 1 850, 33 suites | **1 853, 33 suites** |

       5.f.104 [x] **PLAN en TypeScript, les trois premières pages : « Mes
           activités », les profils de risque, le calendrier — et un second
           état que rien n'aurait vu** — fait le 15 novembre 2026.

           ── La manière, choisie sur mesure ──

           Les dix fichiers restants portent l'interface : 4 837 lignes de
           gabarits en chaînes, et leurs gestes en `onclick`. Deux voies
           s'offraient — des modules TypeScript publiés par sas, comme le
           portail, ou une réécriture en React, comme DROITS. **La première
           est retenue**, pour une raison mesurée : une réécriture en React
           change le balisage, donc ce que les 63 contrôles de navigateur et
           le relevé des gestes regardent, et l'équivalence ne se prouverait
           plus. Convertis à la lettre, les gabarits se comparent **caractère
           pour caractère**. React viendra, s'il vient, sur un écran déjà typé.

           L'ordre suit le couplage, relevé fichier par fichier : `pl-shell.js`
           et `pl-actions.js` sont lus par presque tous les autres et les
           lisent ; ils viendront en dernier. Les feuilles d'abord.

           ── Un second état, que rien n'aurait vu ──

           Chaque sas de PLAN est un **paquet séparé**, chargé à la position du
           fichier qu'il remplace — la cohabitation l'impose. En écrivant la
           première page, j'allais importer `tp` depuis `traductions.ts`. Le
           paquet aurait emporté sa propre copie d'`etat.ts` : un second
           `PLAN_STATE`, que rien ne relie à celui de la page.

           Le défaut a été **mesuré**, non supposé, par un contre-test (AX) :
           l'écran passé en anglais, la page convertie affichait « Mes
           Activités » au lieu de « My Activities ». Aucun des 63 contrôles de
           navigateur ne l'aurait vu : ils tournent en français.

           D'où deux choses. Les modules convertis lisent l'état, les libellés
           et les aides des fichiers restés en JavaScript **sur la page**, au
           moment de l'appel, par un seul module, `partage.ts` — comme les
           fichiers en JavaScript les lisaient par leur nom. Et un garde-fou,
           dans la suite `frontend`, suit les imports **exécutés** de chaque
           paquet de PLAN et refuse que l'un d'eux, hors `pl-i18n`, atteigne
           `etat.ts`. Il exige aussi que `pl-i18n` l'atteigne : sans cela, il
           serait vrai sans rien regarder. Écrit d'abord dans la suite `taille`,
           il l'a fait sortir de son propre budget de lignes ; il a rejoint la
           suite dont c'est le sujet plutôt que de relever le plafond.

           ── La preuve, page par page ──

           Chaque page est photographiée dans un navigateur avant et après :

           | Page | États photographiés | Écarts |
           |---|---|---|
           | « Mes activités » | 12 — le compte courant, chaque filtre, la période, la réinitialisation | **0** |
           | Profils de risque | 20 — les filtres, le volet d'un prestataire, la fenêtre d'ajout et ses lignes par secteur, le refus faute de champs | **0** |
           | Calendrier | 38 — les douze mois en deux vues, chaque filtre, le volet ouvert ; 490 000 caractères | **0** |

           Les écritures — la date d'un cycle, l'enregistrement d'un profil, la
           synchronisation — ne se photographient pas : les deux suites de PLAN
           les exercent, et passent sans changement.

           La seule différence, sur chaque page, est déclarée : les noms que
           personne d'autre ne lisait quittent la portée globale — six, un,
           sept. Chaque sas pose ceux qui sont lus, **y compris par les `onclick`
           du fichier lui-même**, qui s'évaluent dans la portée de la page.

           ── La frontière de la cohabitation ──

           Les aides que lisent les modules convertis sont définies par des
           fichiers restés en JavaScript — `_esc`, `planShowModal`,
           `_canValidate`, `PLAN_ICONS`… Elles sont déclarées en un seul
           endroit, `restant.d.ts`, optionnelles, et exigées à l'appel par
           `requis()`, qui dit laquelle manque. Une ligne part de ce fichier
           avec la conversion de celui qui définit son nom : les deux
           déclarations de `planRenderPrestataires` et `planRenderCalendar` en
           sont parties dès ce pas.

           ── Contre-tests ──

           | Défaut réintroduit | Ce qui le voit |
           |---|---|
           | AX — un module importe `tp` au lieu de le lire sur la page | le garde « un seul état » ; la page reste en français dans un écran anglais |
           | AY — le sas ne pose plus `planMaSetFiltre` | la suite PLAN : l'exception au premier filtre |
           | AZ — l'échappement est retiré | la photographie : la vue dont les données portent un caractère à échapper |
           | BA — le sas ne pose plus `planUpdateCycleDate` | la suite PLAN : le cycle réglé en ligne, et l'exception |
           | BB — le volet d'un prestataire dit son état à l'envers | la photographie : ouvert et fermé |
           | BC — le numéro de semaine décalé d'une semaine | la photographie : les douze vues semaine |

           ── Où en est PLAN ──

           | | |
           |---|---|
           | Fichiers convertis | **6 sur 13** — 2 095 lignes sur 5 958 |
           | Restent | `pl-dashboard.js`, `pl-validation.js`, `pl-calendrier-bord.js`, `pl-plans.js`, `pl-crud.js`, puis `pl-actions.js` et `pl-shell.js` — 3 863 lignes |
           | Relevé des gestes | inchangé — 93 noms, 87 exercés, 137 occurrences |
           | Campagne | **1 854, 33 suites** — un contrôle de plus, le garde « un seul état » |

       5.f.105 [x] **PLAN en TypeScript : le tableau de bord, son calendrier, la
           validation et l'historique — et une photographie qui ne voyait pas
           tout** — fait le 15 novembre 2026. `pl-dashboard.js` (273 lignes),
           `pl-calendrier-bord.js` (382) et `pl-validation.js` (473).

           ── Un seul scénario pour le lot ──

           Les trois fichiers se voient sur les mêmes pages. Une seule
           photographie les couvre : un plan validé puis amendé — une activité
           déplacée, une retirée, une ajoutée —, un plan soumis en version
           initiale ; puis le tableau de bord sous chacune de ses cartes et
           chacun de ses filtres, la carte calendrier et ses commandes — sur le
           tableau de bord comme dans le volet —, la page de validation et
           l'historique sous leurs filtres. **72 états.**

           ── Une comparaison éprouvée contre elle-même ──

           Le plan et ses activités sont créés à chaque photographie, avec des
           identifiants neufs. Comparer tel quel aurait vu des écarts partout ;
           remplacer les identifiants par leur rang d'apparition n'a pas suffi
           — deux prises **avant** du même code différaient encore, l'ordre de
           certains éléments dépendant des identifiants. Ils sont donc
           remplacés par **ce qu'ils désignent** — le titre d'un plan, l'objet
           d'une activité —, relevé dans la même photographie ; l'ordre des
           listes reste jugé tel quel. Ma première expression ne voyait pas un
           identifiant précédé d'un `_` — `validComment_…` —, le souligné étant
           un caractère de mot. Corrigée, deux prises avant donnent **0 écart
           sur 72** : la comparaison ne prend plus le bruit pour un changement.

           Avant et après la conversion : **0 écart**.

           ── Une photographie qui ne voyait pas tout ──

           Le contre-test BF fausse la comparaison des dates d'un amendement —
           elle ne regarderait plus que l'année et le mois. Il est resté
           **vert** : l'activité de mon scénario changeait de mois, et l'écart
           se voyait encore. Une date décalée **dans son mois** n'était pas
           protégée par la photographie.

           Le scénario a reçu une activité décalée de sept jours dans le même
           mois, et la photographie avant a été reprise sur le code d'origine,
           extrait de `git` dans un arbre de travail à part. Avant et après :
           0 écart. BF : **9 vues en écart**. *Un contre-test vert n'innocente
           pas le code : il dit ce que la mesure ne regarde pas.*

           ── Ce qui reste publié ──

           Treize noms sur les quarante-deux que ces fichiers posaient — ceux
           qu'un autre fichier, la façade `PL` ou un gabarit lit, dont
           `planCalInfo`, qu'appellent les `onmouseenter` des barres : le relevé
           des gestes n'inventorie pas cet événement, la page l'appelle quand
           même. `planCalBord` n'a aucun lecteur ; il était posé sur `window`, il
           l'est encore. Les vingt-neuf autres quittent la portée globale.

           L'écouteur `resize` de la carte calendrier, et le drapeau qui le garde
           de se poser deux fois, vivent dans le sas : c'est lui qui se charge à
           la position de l'ancien fichier, et le module qu'il publie n'a plus
           d'effet de bord. Un module qui en a ne s'importe pas d'un autre
           paquet — il y serait évalué une seconde fois — : le tableau de bord
           et le calendrier appellent le diagramme **sur la page**, et la page
           de validation fait de même pour les filtres du tableau de bord.

           ── Contre-tests ──

           | Défaut réintroduit | Ce qui le voit |
           |---|---|
           | BD — le tableau de bord ne publie plus `_applyPlanFilters` | la suite PLAN : les pages, les fenêtres, l'accordéon |
           | BE — le sas ne pose plus l'écouteur `resize` | `plan-gestes` : les flèches du calendrier |
           | BF — les dates d'un amendement comparées au mois près | la photographie renforcée : 9 vues |

           ── Où en est PLAN ──

           | | |
           |---|---|
           | Fichiers convertis | **9 sur 13** — 3 223 lignes sur 5 958 |
           | Restent | `pl-plans.js`, `pl-crud.js`, puis `pl-actions.js` et `pl-shell.js` — 2 735 lignes |
           | Relevé des gestes | inchangé — 93 noms, 87 exercés, 137 occurrences |
           | Campagne | **1 854, 33 suites** — inchangée |

       5.f.106 [x] **PLAN en TypeScript : la liste et le détail des plans — un
           contrôle devenu aveugle, et un minuteur qui lit trop tard** — fait
           le 15 novembre 2026. `pl-plans.js` (677 lignes).

           ── La photographie : un plan dans chacun de ses statuts ──

           Les boutons du détail dépendent du statut. Le scénario bâtit donc,
           par les routes, un plan de chaque sorte : brouillon, soumis, rejeté
           avec son commentaire, validé puis amendé et revalidé — sa lignée v1 →
           v2, l'ancêtre « remplacé » —, validé avec un amendement en cours,
           approuvé par le DG, transmis, et un plan « ponctuel / spécial », dont
           la synchronisation est désactivée. Puis la liste sous chacun de ses
           six tris dans les deux sens et sous ses filtres, l'accordéon à la
           souris et au clavier — la touche portée par un lien de l'en-tête
           comprise —, le détail de chaque plan et le pré-remplissage d'une
           activité. **50 états**, deux prises avant sans écart entre elles ;
           avant et après la conversion : **0 écart**.

           ── Un minuteur qui lit trop tard — dans `pl-shell.js` ──

           Les deux prises avant portaient deux exceptions. La pile les a
           rapportées à `pl-shell.js:382` : après chaque rendu du détail, un
           minuteur charge les commentaires du plan **cent millisecondes plus
           tard**, et lit `PLAN_STATE.selectedPlan.id` à ce moment-là, non au
           moment du rendu. Mon scénario ouvrait deux détails puis quittait la
           page aussitôt ; `planNavigateTo` vide alors le plan choisi, et les
           deux minuteurs lisent `null`. Ouvrir un autre plan dans l'intervalle
           chargerait, lui, les commentaires du mauvais plan.

           Le défaut est antérieur à la conversion, et il appartient à
           `pl-shell.js` : il sera corrigé avec la conversion de ce fichier,
           non glissé dans celle-ci, qui ne change aucun comportement. Les deux
           photographies portent la même exception, et c'est voulu.

           ── Un contrôle devenu aveugle ──

           La suite PLAN a rougi sur « toute page que l'aiguillage rend est
           atteignable — sans chemin : plan-detail ». L'écran n'avait rien : le
           contrôle lit les sources pour trouver ce qui ouvre chaque page, et ne
           lisait que `public/…/js`. L'affectation qui ouvre le détail était
           partie avec `pl-plans.js`. C'est le défaut que `traductions.smoke.js`
           avait prévu pour lui-même — *un contrôle qui lit les sources doit
           suivre la source où elle va* — : il lit désormais les deux
           répertoires de l'écran. Le contre-test qui retire l'affectation (BG)
           le fait rougir, avec trois contrôles de comportement.

           ── Un fichier coupé à sa frontière ──

           Converti d'un bloc, le module faisait 718 lignes ; le dépôt en accorde
           600 à un fichier de frontend, et le garde-fou l'a refusé. Le fichier
           d'origine portait déjà sa frontière — « PLANS LIST », « PLAN
           DETAIL » — : `liste-plans.ts` et `detail-plan.ts`, dans le même
           paquet, le second important du premier l'en-tête d'accordéon et les
           types. Le même paquet n'évalue qu'une copie de chacun.

           ── Ce qui reste publié ──

           Huit noms sur dix-neuf : les deux pages, `planOpenDetail` — lu par
           quatre fichiers et une dizaine de gabarits —, `_applyRoleFilter`,
           l'accordéon, le tri et son état, `_planTableSort`, qui vit sur
           `window` comme à l'origine et que le module relit à chaque usage. Les
           onze autres quittent la portée globale. Quatre variables calculées et
           jamais lues, et un paramètre inutilisé, sont retirés ; la
           photographie dit que rien n'en dépendait.

           ── Contre-tests ──

           | Défaut réintroduit | Ce qui le voit |
           |---|---|
           | BG — l'ouverture ne pose plus la page du détail | la suite PLAN : la page sans chemin, et trois contrôles de comportement |
           | BH — le sas n'initialise plus l'état du tri | `plan-gestes` : l'exception au rendu de la liste |
           | BI — le clavier de l'accordéon ne vérifie plus sa cible | la photographie : deux états |

           ── Où en est PLAN ──

           | | |
           |---|---|
           | Fichiers convertis | **10 sur 13** — 3 900 lignes sur 5 958 |
           | Restent | `pl-crud.js`, puis `pl-actions.js` et `pl-shell.js` — 2 058 lignes |
           | Relevé des gestes | inchangé — 93 noms, 87 exercés, 137 occurrences |
           | Campagne | **1 854, 33 suites** — inchangée |

       5.f.107 [x] **PLAN en TypeScript : les fenêtres de saisie — photographier
           ce qui part au serveur, et un relevé que mon écriture aveuglait** —
           fait le 15 novembre 2026. `pl-crud.js` (806 lignes).

           ── Photographier les écritures ──

           Jusqu'ici, la photographie regardait ce que l'écran dessine ; les
           écritures étaient laissées aux suites de PLAN. Ce fichier est fait
           d'écritures : créer, modifier, supprimer un plan ou une activité,
           archiver, synchroniser. La photographie enregistre donc **chaque
           appel au serveur, avec son corps**, chaque message de l'écran, et
           chaque confirmation demandée — répondue « non » puis « oui » par le
           scénario.

           **75 états** : les fenêtres de création et d'édition sous chaque type
           de plan, le volet des prestataires et ses tris, la fenêtre d'une
           activité — neuve, modifiée, en lecture, ouverte depuis « Mes
           activités », pré-remplie depuis un prestataire —, la liaison des
           dates et de la durée dans les quatre sens, les volets de
           sous-activités, deux refus de saisie — une année hors du plan, une
           fin avant le début —, les confirmations refusées et acceptées, et la
           synchronisation des risques jusqu'à l'amendement automatique d'un
           plan validé. Deux prises avant sans écart ; avant et après : **0
           écart**, corps des requêtes compris.

           Le contre-test BK — la suppression d'un plan ignore la confirmation
           — le montre : sur la confirmation refusée, la photographie voit
           partir un `DELETE`.

           ── Un relevé que mon écriture aveuglait ──

           Le relevé refait rendait 84 noms exercés au lieu de 87, et trois
           indécidables de plus : les écouteurs de la date de début, de la date
           de fin et de la durée. L'écran n'avait rien. Le relevé rapproche un
           écouteur de sa cible par l'identifiant qu'il lit sur la ligne qui
           déclare la variable — `const debut = document.getElementById(
           'actDebut')`. J'avais écrit `champ('actDebut')`, une aide plus
           courte, que le relevé ne sait pas lire. Les trois lignes ont repris
           la forme lisible, et un commentaire dit pourquoi. *Une conversion qui
           rend le code plus court peut rendre la mesure aveugle ; c'est la
           mesure refaite qui l'a dit.*

           ── Coupé en deux ──

           Comme `pl-plans.js`, le fichier passait les 600 lignes accordées à un
           fichier de frontend : `saisie-plan.ts` — les fenêtres d'un plan, son
           volet de prestataires, la synchronisation — et `saisie-activite.ts` —
           la fenêtre d'une activité —, dans le même paquet.

           Dix-huit noms sur vingt-deux restent publiés : onze lus par d'autres
           fichiers, et les gestes des boutons que ces fenêtres portent. Les
           quatre autres — la fin déduite d'une durée, la liaison des dates,
           l'année d'une activité, la lecture du formulaire — quittent la
           portée globale.

           ── Contre-tests ──

           | Défaut réintroduit | Ce qui le voit |
           |---|---|
           | BJ — le formulaire n'envoie plus le responsable | la photographie : le corps de la création et de la modification |
           | BK — la suppression d'un plan ignore la confirmation | la photographie : un `DELETE` sur un « non » |
           | BL — le sas ne publie plus `planUpdateActivity` | la suite PLAN : la modification d'une activité, et l'exception |
           | BM — la fin déduite d'une durée décalée d'un jour | la photographie : trois liaisons dates ↔ durée |

           ── Où en est PLAN ──

           | | |
           |---|---|
           | Fichiers convertis | **11 sur 13** — 4 706 lignes sur 5 958 |
           | Restent | `pl-actions.js` et `pl-shell.js` — 1 252 lignes |
           | Relevé des gestes | inchangé — 93 noms, 87 exercés, 137 occurrences |
           | Campagne | **1 854, 33 suites** — inchangée |

       5.f.108 [x] **PLAN en TypeScript : les actes du circuit et les pastilles
           — un cache qui doit rester unique, et ce que mon scénario lisait de
           trop** — fait le 15 novembre 2026. `pl-actions.js` (671 lignes),
           l'avant-dernier fichier.

           ── La photographie ──

           Ce fichier tient les actes du circuit — soumettre, valider, rejeter,
           rejeter définitivement, approuver au nom du directeur, transmettre,
           amender, annuler un amendement —, les discussions d'un plan,
           l'historique de son circuit, son export PDF, la cloche des
           notifications, et les petites aides que presque tous les modules
           convertis lisent : l'échappement, les pastilles, les couleurs.

           Comme pour les fenêtres de saisie, la photographie enregistre chaque
           appel au serveur avec son corps, chaque message, chaque confirmation
           et chaque invite — le scénario répond « non », puis rien, puis
           « oui ». Le commentaire par activité saisi dans la page de validation
           y est suivi jusqu'au corps de la décision. L'export ouvre une
           fenêtre : `window.open` est remplacé le temps de la photographie, et
           le document écrit est capturé, comme le refus d'une fenêtre bloquée.
           Les commentaires et l'historique affichent l'heure de leur
           création : la comparaison normalise les horodatages courts, et deux
           prises avant le vérifient. **52 états, 0 écart.**

           ── Ce que mon scénario lisait de trop ──

           La première photographie après conversion s'est arrêtée sur
           « `planLibelleType` is not defined ». La page n'avait rien : c'est
           **mon scénario** qui appelait ce nom, que plus aucun fichier ne lit
           et qui quitte la portée globale. Le libellé reste photographié dans
           la pastille du type qui l'affiche ; l'appel direct est retiré, et la
           photographie avant a été reprise sur le code d'origine, extrait de
           `git`. *Une mesure qui lit un détail interne mesure sa propre
           curiosité, non l'écran.*

           ── Un cache qui doit rester unique ──

           La couleur d'un organisme lui est attribuée au premier passage, dans
           l'ordre : c'est ce qui la rend stable d'une vue à l'autre. Le cache
           vit dans `affichage.ts`, qui n'est chargé que par ce paquet ; les
           autres appellent `_prestataireColor` sur la page. C'est la même règle
           que pour l'état de l'écran (n° 5.f.104), appliquée à un état plus
           petit : un second paquet qui l'importerait aurait son propre cache,
           et les mêmes organismes changeraient de couleur d'une page à
           l'autre. Le contre-test qui ne garde plus le cache (BN) fait
           diverger la séquence des couleurs.

           Le brouillon d'une décision reste sur `window._planDecisionDraft` :
           la suite PLAN le lit là, entre la confirmation et son application.

           ── Coupé en deux ──

           `decisions.ts` — les actes, les discussions, le circuit — et
           `affichage.ts` — l'échappement, les pastilles, l'export, la cloche —,
           dans le même paquet. Vingt-sept noms restent publiés sur
           trente-six ; les neuf autres quittent la portée globale. Les huit
           déclarations que `restant.d.ts` portait pour ce fichier en sont
           parties : il ne déclare plus que ce que `pl-shell.js` définit.

           ── Contre-tests ──

           | Défaut réintroduit | Ce qui le voit |
           |---|---|
           | BN — le cache des couleurs n'est plus gardé | la photographie : la séquence des couleurs |
           | BO — la décision n'envoie plus les commentaires par activité | la photographie : le corps de la validation d'un amendement |
           | BP — le sas ne publie plus `planDeleteComment` | la suite PLAN : le commentaire retiré, et l'exception |
           | BQ — l'annulation d'un amendement ignore une invite refusée | la photographie : un `POST` parti sur un refus |

           ── Où en est PLAN ──

           | | |
           |---|---|
           | Fichiers convertis | **12 sur 13** — 5 377 lignes sur 5 958 |
           | Reste | `pl-shell.js` — 581 lignes, et le minuteur des commentaires (n° 5.f.106) |
           | Relevé des gestes | inchangé — 93 noms, 87 exercés, 137 occurrences |
           | Campagne | **1 854, 33 suites** — inchangée |

       5.f.109 [x] **PLAN en TypeScript : la coquille, le dernier fichier — un
           minuteur corrigé, une phrase de ce registre démentie, et une page qui
           enveloppe sa navigation** — fait le 15 novembre 2026. `pl-shell.js`
           (581 lignes). PLAN n'a plus de fichier en JavaScript.

           ── La photographie ──

           La coquille porte ce que les autres pages supposent : le démarrage
           et le chargement des données, la barre latérale et la barre
           supérieure, le thème et la langue, l'aiguillage des pages, le volet
           du calendrier, la fenêtre modale, la barre de filtres et les droits
           du compte. Le scénario les joue par de vrais clics — chaque entrée de
           menu, chaque pastille de thème, les trois langues, la barre repliée
           et dépliée, le menu sur petit écran et son fond —, puis la barre de
           filtres sous six jeux d'options et six états des filtres, la cascade
           et la rangée des années, les droits sous huit accès et sept comptes,
           le volet ouvert, redessiné et refermé de quatre façons, la fenêtre
           modale sous ses trois tailles, le chargement des données réussi,
           privé des droits, en échec, et nourri par l'hôte, le démarrage
           hébergé. Elle enregistre aussi **les messages que la page envoie au
           portail** à chaque changement de page. **141 états**, deux prises
           avant sans écart.

           Avant et après : **un écart, et c'est le correctif** — ci-dessous.

           ── Le minuteur des discussions, et une phrase démentie ──

           Le n° 5.f.106 l'avait relevé : après le rendu du détail, un minuteur
           charge les commentaires du plan cent millisecondes plus tard, en
           lisant le plan choisi **à ce moment-là**. Quitter le détail dans
           l'intervalle lui faisait lire `null` et lever une exception — la
           page n'en disait rien, la console seule. Le plan est désormais lu au
           rendu, et le minuteur ne charge que si ce détail est encore celui
           qu'on regarde.

           Ce registre ajoutait : « ouvrir un autre plan dans l'intervalle
           chargerait, lui, les commentaires du mauvais plan ». **La mesure le
           dément.** Le minuteur lisant tard, il lit le plan qu'on regarde : il
           chargeait donc les commentaires du bon plan — **deux fois**, le sien
           et celui du rendu précédent. La photographie le montre : deux
           lectures avant, une après ; c'est l'écart, et le seul. *J'avais
           déduit un effet d'une lecture du code ; il fallait le mesurer avant
           de l'écrire.*

           Un contrôle de plus dans `plan-gestes` le tient : ouvrir le détail
           puis le quitter aussitôt ne lève rien et ne lit rien ; y rester lit
           une fois ; enchaîner deux plans lit le second, une fois. Le
           contre-test qui rétablit l'ancien minuteur (BR) le fait rougir sur
           l'exception et sur la double lecture.

           ── Une photographie qui ne voyait pas la cascade ──

           Le contre-test BV fausse la cascade : un domaine choisi ne restreint
           plus les organismes, les sous-activités ni les thèmes. Il est resté
           **vert**. Dans les données d'essai, tout ce que ces listes portent
           relève du domaine que mon scénario choisissait : le restreindre ne
           retirait rien. La photographie a reçu la barre sous chacun des
           domaines, et la photographie avant a été reprise — deux prises sans
           écart, 141 états. BV : **4 vues en écart**, une par domaine qui n'est
           pas celui de l'essai. C'est le cas du n° 5.f.105, revenu sous une
           autre forme : *une donnée d'essai trop uniforme rend une règle
           invisible à la mesure.*

           ── Une page qui enveloppe sa navigation ──

           `index.html` remplace `window.planNavigateTo` après le premier rendu,
           pour dire au portail quelle page est ouverte. Dans un script
           classique, une fonction de premier niveau est une propriété de la
           page : l'ancien fichier, en appelant `planNavigateTo` par son nom nu
           — au changement de langue, au démarrage hébergé —, appelait
           l'enveloppe. Un module appellerait sa propre fonction, et le portail
           ne saurait plus rien. Ces appels passent donc par la page. Le
           contre-test qui les rend directs (BS) fait diverger les messages au
           portail sur les quatre changements de langue et au démarrage hébergé.

           ── Quatre globales lexicales devenues des propriétés ──

           `PLAN_ICONS`, `PL_VALIDE` et les deux listes de statuts étaient des
           `const` de premier niveau : atteintes par leur nom nu, absentes de
           `window`. Un paquet ne peut pas poser de globale lexicale ; le sas
           les pose sur `window`, où le nom nu les atteint encore, et les autres
           paquets les lisent comme avant. Les importer en aurait fait une copie
           par paquet. Ma première photographie y a vu un écart : mon scénario
           les cherchait sur `window`, où elles n'étaient pas avant. Il les lit
           désormais par leur nom, et la photographie avant a été reprise.

           ── Coupé en quatre ──

           `coquille.ts` — le démarrage, la navigation, le rendu, le volet, la
           fenêtre —, `filtres.ts`, `droits.ts`, `icones.ts`, dans un même
           paquet. Vingt-sept noms sur trente-deux restent publiés ; la table de
           la barre latérale, le privilège de contribution, la lecture des
           droits, le libellé du rôle et le dessin du volet quittent la portée
           globale. Les pages de l'aiguillage sont rendues par des paquets
           chargés après celui-ci : il les lit sur la page au moment du rendu.

           La suite `planification-navigateur` lisait `PLAN_NAV` et
           l'aiguillage dans `pl-shell.js` ; elle les lit dans `coquille.ts`.

           ── `restant.d.ts` retiré ──

           Il déclarait ce que les fichiers restés en JavaScript définissaient ;
           il n'en reste plus. Chaque nom est déclaré par le sas qui le publie.
           L'état de l'hôte en mode hébergé, `window.PESSCO`, ne déclarait que
           sa langue ; il déclare aussi le compte, le thème et les référentiels
           que la coquille y lit.

           ── Un garde qui ne cherchait que du JavaScript ──

           La campagne a rougi sur un contrôle de `taille` que je n'avais pas
           vu venir : celui qui tient, sur les cinq écrans, l'ancre que le
           socle remplace par « Retour au portail », et l'absence de toute
           déconnexion propre à un module. Il lisait les sources de chaque
           écran dans `public/modules/<écran>/js` ; pour PLAN, ce répertoire
           est vide, et le garde concluait « pas de source ». Il lit
           désormais aussi les sources TypeScript de l'écran, et reconnaît
           une fonction exportée. Deux contre-tests : un gestionnaire posé
           sur l'ancre de la coquille (BW), l'ancre retirée (BX) — rouges
           l'un et l'autre, et nommant le fichier.

           ── Contre-tests ──

           | Défaut réintroduit | Ce qui le voit |
           |---|---|
           | BR — le minuteur lit le plan à son déclenchement | `plan-gestes` : l'exception, et la double lecture |
           | BS — la coquille navigue sans passer par la page | la photographie : les messages au portail, 5 vues |
           | BT — le sas ne publie plus `planResetFilters` | la suite PLAN : la remise à zéro, l'exception, et onze contrôles qui la suivent |
           | BU — le droit de contribuer confondu avec celui de valider | la photographie : les droits, secteur par secteur |
           | BV — la cascade des filtres ignore le domaine | la photographie renforcée : la barre sous chacun des cinq domaines |
           | BW — un gestionnaire sur l'ancre de déconnexion de la coquille | `taille` : le gestionnaire, et son fichier |
           | BX — l'ancre retirée de la coquille | `taille` : l'ancre absente sur PLAN |

           ── Où en est PLAN ──

           | | |
           |---|---|
           | Fichiers convertis | **13 sur 13** — 5 958 lignes ; `public/modules/planification/js` est vide |
           | Reste | resserrer le typage de l'état, et décider de la façade `window.PL`, qu'aucun fichier ne lit |
           | Relevé des gestes | inchangé — 93 noms, 87 exercés, 137 occurrences ; seuls les fichiers et les lignes ont changé |
           | Campagne | **1 855, 33 suites** — un contrôle de plus, le minuteur des discussions |

       5.f.110 [x] **PLAN : l'état déclaré en un seul endroit — sept vues
           locales retirées, et les gestes en ligne confrontés à la
           déclaration** — fait le 15 novembre 2026.

           `EtatPlan` portait une signature d'index du temps où des fichiers
           en JavaScript ajoutaient des champs à l'état à la volée. Il n'en
           reste plus, mais la signature restait, et elle en avait appelé
           d'autres : chaque page déclarait sa part de l'état — `EtatCal`,
           `EtatCalendrier`, `EtatBord`, `EtatSaisie`, `EtatPlans` — et la
           lisait par une conversion de type. Rien ne confrontait ces vues
           entre elles. Les retirer de `etat.ts` n'a fait rougir tsc que
           **huit fois**, sur deux champs : c'est la mesure de ce que les
           conversions cachaient.

           `etat.ts` déclare désormais **tous** les champs, avec le compte, les
           droits, et les clés des deux jeux de filtres. Les sept vues locales
           et les conversions sont retirées ; chaque page lit `etat()` tel
           quel.

           ── Ce que tsc ne lit pas ──

           Les gabarits écrivent l'état dans leurs gestes en ligne —
           `PLAN_STATE.calendarView='week'`, `PLAN_STATE.filters.theme=''` —,
           que tsc ne lit pas. Un contrôle de plus dans
           `planification-navigateur` confronte chacune de ces écritures à la
           déclaration : 47 écritures, et une remise à zéro dont il vérifie
           les clés.

           ── Rien ne change à l'exécution ──

           Les paquets construits avant et après ne diffèrent, hors
           commentaires, que de deux formes équivalentes : `() => etat()`
           devenu `etat`, et `(user || {}).username` devenu `user?.username`.

           ── Contre-tests ──

           | Défaut réintroduit | Avant | Après |
           |---|---|---|
           | BY — un geste en ligne écrit `calendarVue` | — | le contrôle des gestes, et son fichier |
           | BZ — un geste écrit `filters.sousActivites` | — | idem |
           | CA — la remise à zéro du calendrier perd une clé | — | idem |
           | CB — `etat().acces` au lieu de `access` | **tsc muet** | tsc refuse |
           | CC — deux pages en désaccord sur le type de `calendrierVolet` | **tsc muet** | tsc refuse |

           Un premier contre-test, `carteChoisi` pour `carteChoisie`, ne
           départageait rien : la vue locale du tableau de bord l'attrapait
           déjà. Je l'ai remplacé par deux cas qui distinguent avant et après.

       5.f.111 [x] **PLAN : la façade `window.PL` retirée — un point d'entrée
           sans lecteur, et qui aurait trompé le premier** — fait le
           15 novembre 2026.

           Le n° 5.f.102 l'avait convertie telle quelle, en écrivant qu'aucun
           fichier ne la lisait, « pour qu'on la pèse le jour où PLAN n'aura
           plus de JavaScript ». Ce jour est venu, et la mesure est la même :
           aucun lecteur — ni dans le dépôt, ni par l'iframe, ni par un nom
           calculé —, et cela depuis le commit d'origine.

           Elle se présentait comme le seul point d'entrée du module pour le
           portail. Or elle capturait `planNavigateTo` **avant** que la page ne
           l'enveloppe pour prévenir le portail (n° 5.f.102, 5.f.109) : qui
           l'aurait adoptée aurait navigué sans que le portail le sache. Le
           contrat réel du module est ailleurs — le message `pl:page` à
           chaque changement de page, et `initPlanificationModule` pour l'hôte.

           Retirée : le sas, sa balise dans `index.html`. La photographie de
           la coquille — 141 états, deux prises avant sans écart — n'en voit
           **aucun** après.

           `window.EXEC` et `window.PR` sont des façades du même modèle, sans
           lecteur non plus ; elles ne relèvent pas de PLAN et restent en
           place.

       5.f.112 [x] **PLAN : les discussions d'un plan — une course supposée,
           démentie, et une autre, réelle, corrigée** — fait le
           15 novembre 2026.

           Le n° 5.f.109 laissait une hypothèse : une réponse lente des
           commentaires écrirait dans le détail d'un autre plan. La lecture du
           code prédisait qu'elle était fausse — le conteneur est retenu avant
           l'attente, et le rendu suivant le détache —, et la mesure l'a
           confirmé : la réponse d'un plan quitté n'écrit nulle part où l'on
           regarde.

           La même mesure a trouvé l'autre course : **deux lectures du même
           fil** — le minuteur du rendu, puis un commentaire ajouté ou retiré
           aussitôt — revenaient dans le désordre, et la plus ancienne
           écrasait la plus récente. Le commentaire qu'on venait d'écrire
           disparaissait de la liste jusqu'à la lecture suivante. Seule la
           dernière lecture lancée écrit désormais.

           Un contrôle de plus dans `plan-gestes` retient chaque réponse et la
           relâche dans l'ordre choisi, sur les deux cas. Le contre-test qui
           retire la garde (CD) le fait rougir sur le second.

           ── Où en est PLAN ──

           | | |
           |---|---|
           | Fichiers convertis | **13 sur 13** ; l'état déclaré en un seul endroit, sans signature d'index |
           | Façade | retirée |
           | Relevé des gestes | inchangé — 93 noms, 87 exercés ; seules les lignes ont changé, `index.html` ayant perdu une balise |
           | Campagne | **1 857, 33 suites** — deux contrôles de plus : les gestes en ligne, et la réponse tardive des discussions |

       5.f.113 [x] **SURV et PR : les deux façades restantes retirées** — fait
           le 16 novembre 2026.

           `window.EXEC` et `window.PR` étaient du modèle de `window.PL`
           (n° 5.f.111) : posées au chargement, sans un lecteur — ni le
           portail, ni le chrome partagé, ni un autre module, ni une suite ;
           les seules mentions des deux noms sont des commentaires. Elles
           avaient le même défaut : chacune capturait la navigation **avant**
           que la page l'enveloppe pour prévenir le portail (`exec:page`,
           `pr:page`). Qui s'y serait fié aurait changé de page sans que le
           portail le sache.

           Retirées : `exec-namespace.js`, `pr-namespace.js`, et leur balise.
           Plus aucun écran ne publie de façade.

           | | |
           |---|---|
           | Relevé des gestes | SURV et PR inchangés ; seule la date du relevé a changé |
           | Campagne | **1 857, 33 suites**, 0 rouge |

       5.f.114 [x] **CARE : trois poches de gestes couvertes avant la
           conversion, dans une seconde suite** — fait le 16 novembre 2026.

           CARE est le prochain écran à convertir, et la règle est de le
           mesurer d'abord. Trois poches restaient non exercées :

           - **le type de mesure** : sa fenêtre refuse un type sans catégorie
             avant tout envoi, le rattache à la sienne, se rouvre garnie et se
             renomme sans que le code bouge ; retirer la catégorie **emporte
             ses types** en une écriture, et un type d'investigation que rien
             n'emploie part ;
           - **une carence saisie dans son volet** : sans objet, refusée sans
             envoi ; le délai et l'échéance se déduisent l'un de l'autre, et
             une ouverture déplacée repart du délai ; le serveur retient ce que
             le volet montrait ; l'historique d'une carence neuve s'ouvre sur
             un traitement en cours ; le retrait se confirme ;
           - **les mesures d'une carence** : le volet en montre autant que la
             liste en annonce, ouvre la table des Mesures sur elle seule,
             « Suivi » rouvre le traitement à l'étape du suivi, le volet suit
             la hauteur du bandeau tant qu'il est ouvert et plus après, et une
             mesure se retire.

           ── Une seconde suite, et non un budget relevé ──

           Ces rondes auraient porté `mesures.navigateur.smoke.js` de 2 652 à
           3 016 lignes ; le garde de taille l'a dit. Elles vivent dans
           `mesures-gestes.smoke.js`, sur le socle commun, comme
           `plan-gestes` pour PLAN (n° 5.f.99). Ce qu'elles empruntaient aux
           rondes d'origine est **bâti par les routes** : une catégorie et un
           type d'investigation, un dossier mené au suivi avec deux mesures au
           registre, une carence nue. Le relevé réunit les deux journaux : 78
           avant la coupe, 78 après — aucun geste perdu.

           ── Ce que les contre-essais ont appris ──

           | | Défaut réintroduit | Rouge |
           |---|---|---|
           | CE | l'échéance ne recalcule plus le délai | le délai et l'échéance |
           | CF | l'échéance n'est pas envoyée au serveur | la carence au serveur |
           | CG | retrait d'une carence sans confirmation | le retrait |
           | CH | la table des Mesures ne filtre plus sur la carence | la table filtrée — **seulement grâce à la carence nue** |
           | CI | « Suivi » n'ouvre pas l'étape du suivi | « Suivi » |
           | CJ | le redimensionnement mesure aussi volet fermé | la hauteur du bandeau |
           | CK | le serveur n'emporte plus les types d'une catégorie | le retrait d'une catégorie |
           | CL | la fenêtre d'un type se rouvre vide | le type de mesure |

           CE à CJ ont été joués avant la coupe, sur la suite d'origine ;
           CH l'a été de nouveau après, avec CK et CL, sur la nouvelle.

           CH est l'enseignement : un dossier qui porte **toutes** les mesures
           du jeu rend « toutes les siennes y sont » vrai d'une table qui ne
           filtre rien. *Des données trop uniformes cachent la règle* — seule
           une carence sans mesure, ouverte de la même façon, montre que le
           filtre écarte.

           | | |
           |---|---|
           | Relevé des gestes | CARE **63 → 78 sur 89** ; restent les pièces jointes (six noms), l'instance, le lien vers DROITS, et 3 indécidables |
           | Campagne | **1 875, 34 suites**, 0 rouge |

       5.f.115 [x] **CARE : les pièces jointes et la barre — le relevé à son
           plafond** — fait le 16 novembre 2026.

           Les huit gestes nommés qui restaient, dans `mesures-gestes` :

           - **les pièces jointes**, par le vrai sélecteur de fichiers du
             navigateur, sur un seul dossier mené dans l'ordre de l'écran : la
             pièce de décision en qualification, déposée puis retirée ; la
             pièce de suivi, qui parvient au serveur à l'enregistrement et n'y
             reste pas une fois retirée ; puis, après le recul par le geste du
             suivi, les deux genres de pièces du recours — celles du recours et
             celles de la décision de l'instance —, qui ne se mêlent pas ;
           - **la barre** : reprendre l'instance regardée ne fait rien, une
             autre est retenue et le module rechargé sur elle, le même geste
             ramène l'origine ; « Gestion des Droits » ouvre DROITS réglé sur
             CARE, qui ramène au module.

           Une faute de ronde au premier passage : la ronde précédente avait
           laissé la table des Mesures filtrée sur son propre dossier, et la
           mesure du nouveau n'y paraissait pas. La table s'ouvre désormais
           par le geste du volet, sur le bon dossier.

           | | Défaut réintroduit | Rouge |
           |---|---|---|
           | CM | la pièce de qualification n'est pas versée à l'état | la pièce de décision |
           | CN | retirer une pièce de suivi ne retire rien | la pièce de suivi |
           | CO | le recours dépose toujours dans le même genre | les deux genres |
           | CP | reprendre l'instance courante réécrit et recharge | l'instance reprise |
           | CQ | DROITS ouvert sur le mauvais module | le renvoi, et le retour par cascade |

           | | |
           |---|---|
           | Relevé des gestes | CARE **78 → 86 sur 89** — le plafond : les trois restants sont indécidables |
           | Campagne | **1 882, 34 suites**, 0 rouge |

       5.f.116 [x] **CARE en TypeScript, premier fichier : les libellés — un
           état qui reste où il est** — fait le 17 novembre 2026. La conversion
           de CARE commence (5.c) comme celle de PLAN (n° 5.f.101), par le
           fichier sans interface : `mes-i18n.js`, 1 720 lignes, la table
           `MES_TR` et sa lecture `mt`.

           ── Ce qui est converti ──

           | Source | Devient |
           |---|---|
           | la table `MES_TR`, trois volets de 515 clés | `traductions.fr.ts`, `.en.ts`, `.pt.ts` — le français définit les clés, les deux autres sont typés par lui |
           | `mt` | `traductions.ts` |
           | ce que la page lisait en globales | le sas `globales/mes-i18n.ts`, construit vers `modules/mesures/app/mes-i18n.js` |

           Les volets sont le bloc de la table **transporté**, commentaires de
           section compris, et non resérialisé : PLAN avait perdu les siens à
           la génération. L'égalité est établie par la comparaison, non par la
           recopie.

           ── Un état qui reste où il est ──

           PLAN portait son état dans le fichier des libellés, et la conversion
           l'en a sorti (`etat.ts`). CARE le porte dans `mes-app.js`, sa
           coquille : il n'a rien à faire dans cette étape. Mais `mt` en lit la
           langue, et l'ancien la lisait en identifiant nu sur une globale
           **lexicale** — qu'un module ne voit pas.

           Mesuré dans la page avant d'écrire : `mes-app.js` **pose lui-même**
           `MES_STATE` sur `window` (`Object.assign(window, { MES_STATE, … })`),
           et c'est le même objet. `mt` l'y lit ; le nom est déclaré, optionnel,
           à la frontière de la cohabitation (`restant.d.ts`), et en partira
           avec la coquille. Une seule fenêtre où les deux lectures diffèrent :
           le premier niveau de `mes-app.js`, entre la déclaration et la pose —
           l'état y vaut `lang: 'fr'`, et le repli est le français.

           ── La preuve d'équivalence ──

           L'ancien fichier, pris dans `git`, et le paquet construit, chacun
           dans un contexte isolé : **28 137 comparaisons, aucun écart** —
           chaque clé et six clés pièges (`constructor`, `__proto__`…), sous six
           jeux d'arguments, sans état puis sous huit langues dont une inconnue,
           une vide, `null` et `__proto__` ; les exceptions comparées comme des
           résultats (`mt('constructor', 'A')` lève, et lève encore).

           Le banc a d'abord rendu **6 089 faux écarts** : V8, après des
           milliers d'appels sans `MES_STATE`, optimise `typeof MES_STATE` et ne
           revient pas sur sa lecture quand la globale lexicale paraît ensuite.
           Un contexte neuf par scénario l'a levé. C'est un défaut du banc, et
           un argument de plus pour la lecture sur `window`.

           Contre-essayée cinq fois — `{0}` remplacé à sa première occurrence
           seulement (180 écarts), la langue ignorée (6 089), une traduction
           altérée (7), `MES_TR` non posé (l'exécution s'arrête), le repli sur
           la clé remplacé par une chaîne vide (54) —, la comparaison a mordu
           chaque fois.

           ── Contre-tests ──

           | | Défaut réintroduit | Ce qui rougit |
           |---|---|---|
           | CR | le sas ne pose plus `mt` | `mesures-navigateur` : l'écran ne se monte plus — 37 contrôles rouges, 4 verts |
           | CS | la page demande encore l'ancien chemin | la construction elle-même : « un sas que rien n'atteint » |
           | CT | `mt` ignore la langue de l'écran | `mesures-navigateur` : la langue change, les libellés de la barre ne suivent pas |

           ── Où en est CARE ──

           | | |
           |---|---|
           | Fichiers convertis | **1 sur 9** — 1 720 lignes sur 6 422 |
           | Restent | `mes-instances.js` (67), puis les sept qui portent l'interface |
           | Contrôles de CARE | 84 HTTP, 40 + 21 de navigateur — inchangés, tous verts |
           | Campagne | **1 882, 34 suites**, 0 rouge — inchangée : la conversion n’ajoute ni ne retire aucun contrôle |

       5.f.117 [x] **CARE en TypeScript, deuxième fichier : la barre — et un
           geste pressé que le relevé ne voyait plus** — fait le 17 novembre
           2026. `mes-instances.js` (67 lignes) : l'instance regardée et la
           gestion des droits, remises à la barre du socle.

           ── Mesurer d'abord : une photographie de la page ──

           Comme pour PLAN (n° 5.f.102), ce fichier ne se prouve pas par une
           comparaison de valeurs : ce qu'il fait tient à la page. Elle a été
           photographiée, connectée, avant puis après — les cinq noms du
           fichier, lus nus et sur `window` ; la barre entière, son balisage,
           la liste des instances et le bouton des droits ; la même chose en
           anglais, puis revenue en français ; les exceptions de la page.

           ── Un sas, et non un script de page ──

           `pl-instances` ne publiait rien qu'on lût ailleurs. Ici, **un** nom
           l'est : `mesDessinerActions`, appelé par `index.html` au démarrage
           et par `mes-app.js` au changement de langue. Le fichier devient donc
           un sas, qui pose ce seul nom ; les quatre autres —
           `mesAppliquerInstance`, `mesVueRegionale`, `MES_DROITS_ICON`,
           `mesPeutGererDroits` — quittent la portée globale, aucun fichier ne
           les lisant. C'est la **seule** différence entre les deux
           photographies, et elle est déclarée : la barre est identique au
           caractère près, dans les deux langues.

           Il lit l'état, `mt`, `mesApi` et `mesToast` **sur la page**, par
           `partage.ts` — le pendant de celui de PLAN (n° 5.f.104) : importer
           `traductions.ts` aurait emporté une seconde copie des trois volets,
           88 Ko, dans un paquet qui en pèse 2,7. Les trois noms de
           `mes-app.js` sont déclarés, optionnels, à la frontière de la
           cohabitation, avec la part de l'état que la barre lit.

           ── Ce que le relevé a dit, et ce qu'il fallait corriger ──

           Refait, il rendait **85** gestes exercés pour 86 : « Gestion des
           Droits » comptait pour non exercé, quand la ronde de la barre le
           presse et que DROITS s'ouvre. Le nom d'une action de barre est son
           corps tel qu'écrit, et esbuild le réimprime — `'…'` devient `"…"`, le
           bloc se réindente. Juste pour un fichier en JavaScript ; faux pour un
           sas. Le choix d'instance, lui, passait : `(v) =>
           mesAppliquerInstance(v)` n'a ni guillemet ni bloc.

           Le canal des propriétés avait connu la même faute (n° 5.f.98) et la
           même réponse : les deux côtés passent par `formeDeFleche`. Le
           rapprochement des actions de barre gagne cette seconde clé ; **le
           nom n'est pas changé**, de sorte que les relevés figés des autres
           écrans restent vrais. Deux contrôles unitaires la tiennent — la
           même action écrite et servie a une seule clé, et les deux côtés
           passent par la même fonction. Le relevé rend 86, et le fichier figé
           ne change que par l'adresse des deux gestes.

           ── Contre-tests ──

           | | Défaut réintroduit | Ce qui rougit |
           |---|---|---|
           | CU | le sas ne pose plus `mesDessinerActions` | `mesures-gestes` : l'écran ne démarre plus — `index.html` appelle le nom au montage ; 18 contrôles rouges |
           | CV | la page demande encore l'ancien chemin | la construction : « un sas que rien n'atteint » |
           | CW | le rôle lu de travers : personne ne gère les droits | `mesures-gestes` : le bouton des droits absent, et le retour par cascade |
           | CX | le relevé sans la seconde clé | le relevé : 85, « Gestion des Droits » non exercé — c'est le premier passage |

           ── Où en est CARE ──

           | | |
           |---|---|
           | Fichiers convertis | **2 sur 9** — 1 787 lignes sur 6 422 |
           | Restent | les sept qui portent l'interface, `mes-app.js` en dernier |
           | Relevé des gestes | 86 sur 89, inchangé |
           | Campagne | **1 884, 34 suites**, 0 rouge — deux contrôles unitaires de plus, ceux du nommeur ; le garde de taille a d'abord dit la suite unitaire hors budget (2 106 lignes pour 1 997 tolérées), budget relevé et motivé |

       5.f.118 [x] **CARE en TypeScript, troisième fichier : les Paramètres —
           et quatre aides qu'un module ne pouvait pas lire** — fait le 18
           novembre 2026. `mes-parametres.js` (399 lignes) : catégories et
           types de mesure, types d'investigation, comités, et leurs quatre
           fenêtres. Premier fichier de l'interface de CARE ; il devient un
           module, `parametres.ts`, et un sas qui le publie — la forme de PLAN
           (n° 5.f.104).

           ── La surface, mesurée ──

           Le fichier posait dix-sept fonctions sur `window`. Une est lue
           ailleurs — `mesRenderParametres`, par l'aiguillage de `mes-app.js` ;
           quinze le sont par les `onclick` de son propre balisage ; la
           dernière, `mesAfficherModal`, par personne. Le sas les pose toutes,
           une à une, pour que chaque pose soit typée.

           Il **lit** seize noms d'ailleurs. Onze étaient sur `window`
           (fonctions, ou l'`Object.assign` de `mes-app.js`) ; **cinq ne
           l'étaient pas** — des `const` du premier niveau, des globales
           lexicales, invisibles à un module. C'est l'obstacle de
           `CURRENT_LANG` (n° 5.c.1). Quatre sont les aides du paramétrage,
           `mesCategories`, `mesTypes`, `mesTypesDe`, `mesLibelleCategorie` :
           la réponse est la plus petite, `mes-app.js` les ajoute à son
           `Object.assign` — une seule définition, que la coquille, convertie
           en dernier, rendra importable. La cinquième, `_mesAttr`, n'était
           comme `_mesEsc` qu'un autre nom d'`oasisEsc` : le module lit celui
           du socle.

           ── Mesurer : une comparaison, puis la page ──

           | | |
           |---|---|
           | Scénarios comparés, ancien contre paquet | **536**, chacun dans un contexte neuf — **0 écart** |
           | Ce qu'ils couvrent | le rendu (droits × données × sous-menu × bande × langue), la navigation, les huit ouvertures, les fenêtres seules et **par paires** — l'ordre de priorité —, les refus, les enregistrements réussis et refusés, avec et sans message, les suppressions confirmées ou non |
           | Mutations du paquet | **8, toutes mordantes** — de 1 à 530 écarts |
           | Photographie de la page connectée | **42 vues**, français et anglais : les quatre sous-menus, la bande repliée, chaque fenêtre neuve et rouverte, le refus d'un libellé vide — **identiques** |
           | Différence entre les deux photographies | les quatre aides de `mes-app.js`, désormais **aussi** sur `window` — déclarée |

           La comparaison a d'abord laissé passer une mutation : inverser la
           priorité du comité et du type d'investigation ne changeait rien,
           aucun scénario n'ouvrant les deux à la fois. Les paires ont été
           ajoutées ; elle mord.

           La conversion ne corrige rien. Les trois « Enregistrer » écrits en
           français dans les fenêtres, la phrase du comité non traduite, les
           exemples « ex. Mesure administrative » et « ex. Avertissement » sont
           tels qu'ils étaient — un défaut de traduction se corrige par un
           commit qui le dit, non dans une conversion qui le tairait.

           ── Contre-tests ──

           | | Défaut réintroduit | Ce qui rougit |
           |---|---|---|
           | CY | le sas ne pose plus `mesRenderParametres` | `mesures-gestes` : les deux rondes des Paramètres, et l'exception « mesRenderParametres is not defined » — 3 rouges |
           | CZ | `mes-app.js` ne publie plus ses quatre aides | `mesures-gestes` : les mêmes, et l'erreur que `requis` nomme — « mesCategories manque » — 3 rouges |
           | DA | la page demande encore l'ancien chemin | la construction : « un sas que rien n'atteint » |

           ── Où en est CARE ──

           | | |
           |---|---|
           | Fichiers convertis | **3 sur 9** — 2 186 lignes sur 6 422 |
           | Restent | traitement, qualification, suivi, états, page des états — `mes-app.js` en dernier |
           | Relevé des gestes | **86 sur 89**, inchangé — seules les adresses des gestes changent |
           | Suites | `taille` 76, `unitaires` 181, `frontend` 13, `traductions` 24, `mesures` 84, `mesures-navigateur` 40, `mesures-gestes` 21 — toutes vertes |
           | Campagne | entière au terme des six conversions (n° 5.f.123) |

       5.f.119 [x] **CARE en TypeScript, quatrième fichier : le menu « États »**
           — fait le 18 novembre 2026. `mes-page-etats.js` (255 lignes) : les
           quatre sous-menus qui disent où en est chaque carence.

           ── La surface, mesurée ──

           Quinze noms au premier niveau ; **onze** sur `window`, dont
           `MES_ETATS`, l'état du menu, que le `ontoggle` de chaque volet
           d'étape écrit par son nom. Le module tient l'objet, le sas le pose
           une fois : c'est **le même objet** que le balisage écrit et que le
           rendu relit. Les quatre aides de gabarit — `mesEtatsCarte`,
           `mesEtatsActions`, `mesEtatsLigneCarence`, `mesEtatsReperes` —
           étaient des `const` que personne d'autre ne lisait : elles quittent
           la portée globale.

           Trois `const` de `mes-app.js` y étaient lus — `mesJour`, `mesDate`,
           `mesBadgeStatutCare` — et rejoignent son `Object.assign`, comme les
           quatre aides du paramétrage (n° 5.f.118).

           ── Mesurer ──

           | | |
           |---|---|
           | Scénarios comparés | **151**, contexte neuf chacun — **0 écart** : cinq jeux de carences × deux langues × six sous-menus × volets dépliés ou non, trois jours de référence dont un invalide, treize délais, les tables vides et pleines |
           | Mutations du paquet | **8, toutes mordantes** — de 3 à 151 écarts |
           | Photographie de la page connectée | **14 vues**, deux langues, par les vrais onglets et les vrais volets — **identiques**, une fois les identifiants des carences normalisés |

           Deux défauts de mes outils, trouvés en route et corrigés. Le
           comparateur sortait par `process.exit` : sa sortie, longue, était
           coupée dans un tube, et la mutation qui retire `MES_ETATS` de
           `window` semblait ne rien dire — elle disait 151 écarts.
           La première photographie ne montrait qu'une page **vide** : le jeu
           de démarrage n'a pas de carence. Quatre ont été créées dans le
           serveur isolé de la copie ; les lignes, les volets et les comptes
           ont alors été vus. Les échéances, elles, ne l'ont pas été — le champ
           du délai n'a pas pris —, et c'est la comparaison qui porte les
           délais.

           ── Où en est CARE ──

           | | |
           |---|---|
           | Fichiers convertis | **4 sur 9** — 2 441 lignes sur 6 422 |
           | Relevé des gestes | **86 sur 89**, inchangé — seules les adresses des gestes changent |
           | Suites | `taille` 76, `unitaires` 181, `frontend` 13, `traductions` 24, `mesures` 84, `mesures-navigateur` 40, `mesures-gestes` 21 — toutes vertes |
           | Campagne | entière au terme des six conversions (n° 5.f.123) |

       5.f.120 [x] **CARE en TypeScript, cinquième fichier : l'étape « Suivi
           des Mesures »** — fait le 18 novembre 2026. `mes-suivi.js` (329
           lignes) : le plan d'action mesure par mesure, les recours, les deux
           issues de l'étape.

           ── La surface, mesurée ──

           Vingt noms ; **dix-neuf** sur `window` — neuf fonctions, dix `const`
           que son `Object.assign` reposait. Le vingtième,
           `mesSuiviRedessiner`, part. Le fichier lit sept `const` d'ailleurs,
           invisibles à un module : quatre de `mes-app.js` (`mesPeutEcrire`,
           `mesPeutDecider`, `_mesChemin`, `mesLibelleType`), qui rejoignent son
           `Object.assign`, et un de `mes-traitement.js`, `mesSection`, que ce
           fichier pose à son tour en attendant sa propre conversion.

           ── Mesurer : un vrai navigateur ──

           Ce fichier relève la saisie dans le document, et un contexte `vm`
           n'a pas de document. Le comparateur devient une page : chaque
           scénario s'ouvre dans un onglet neuf de Chromium, avec les mêmes
           bouchons des deux côtés, puis le script, puis les gestes — taper
           dans les champs, cocher, déposer de vrais `File`. On relève le
           retour, le journal des bouchons, le **DOM entier**, l'état, la
           surface. C'est l'outil des quatre fichiers suivants.

           | | |
           |---|---|
           | Scénarios comparés | **51**, onglet neuf chacun — **0 écart** |
           | Mutations du paquet | **8, toutes mordantes** — de 1 à 40 écarts |
           | Différence de surface | `mesSuiviRedessiner`, seule, et déclarée |

           ── Où en est CARE ──

           | | |
           |---|---|
           | Fichiers convertis | **5 sur 9** — 2 770 lignes sur 6 422 |
           | Relevé des gestes | **86 sur 89**, inchangé — seules les adresses des gestes changent |
           | Suites | `taille` 76, `unitaires` 181, `frontend` 13, `traductions` 24, `mesures` 84, `mesures-navigateur` 40, `mesures-gestes` 21 — toutes vertes |
           | Campagne | entière au terme des six conversions (n° 5.f.123) |

       5.f.121 [x] **CARE en TypeScript, sixième fichier : les états
           exportables et l'historique — et le premier `any` refusé** — fait
           le 18 novembre 2026. `mes-etats.js` (356 lignes).

           ── La surface, mesurée ──

           Douze noms ; **onze** sur `window`. Deux d'entre eux y sont lus
           **par leur nom, sur `window`** : `mesUrlExport` y cherche les
           fabriques de paramètres, `window[MES_EXPORTS[base]]`. Elles
           doivent y rester, et la mutation qui en retire une le montre — cinq
           écarts. `MES_HISTO_ETAPES` part. `MES_ICONES_ETAT`, que trois
           fichiers lisent, quitte la frontière : c'est ce sas qui le déclare.
           `mesLigneFiche`, un `const` de `mes-traitement.js`, y est posé à son
           tour.

           ── Un type lâche, refusé ──

           Le premier jet typait le traitement `Record<string, any>`. Il n'y
           a **aucun `any`** dans `frontend/` — mesuré —, et celui-ci aurait
           été le premier. Le traitement a reçu ses interfaces, champ par
           champ. Le typage strict a alors levé dix erreurs, sur huit lectures : là où une
           garde par `&&` couvre un champ, `(inv.equipe || []).length &&
           … inv.equipe.length`, ce que TypeScript ne voit pas à travers `||`.
           Elles sont écrites en transtypages, sans rien changer au code
           exécuté — la comparaison le vérifie.

           Le garde de taille a refusé ce qui restait : la recherche de la
           fabrique passait par `window as unknown as Record<string, unknown>`,
           et `as unknown as` défait le typage autant qu'un `any` — le garde
           le dit, `frontend/mesures/etats.ts:71`. `MES_EXPORTS` n'admet plus
           que les deux noms de fabriques, que `window` déclare : la recherche
           est typée, la comparaison rejouée — 0 écart —, et la mutation qui
           l'annule mord.

           | | |
           |---|---|
           | Scénarios comparés | **49**, onglet neuf — **0 écart** : les exports sous trois jeux de filtres, l'historique de sept traitements, à l'écran et en données, les mesures d'une carence |
           | Mutations du paquet | **8, toutes mordantes** — l'une après qu'on eut ajouté une mesure de durée sans unité |

           ── Où en est CARE ──

           | | |
           |---|---|
           | Fichiers convertis | **6 sur 9** — 3 126 lignes sur 6 422 |
           | Relevé des gestes | **86 sur 89**, inchangé — seules les adresses des gestes changent |
           | Suites | `taille` 76, `unitaires` 181, `frontend` 13, `traductions` 24, `mesures` 84, `mesures-navigateur` 40, `mesures-gestes` 21 — toutes vertes |
           | Campagne | entière au terme des six conversions (n° 5.f.123) |

       5.f.122 [x] **CARE en TypeScript, septième fichier : le traitement —
           et cinq `const` qu'on lisait d'ailleurs par leur nom** — fait le
           18 novembre 2026. `mes-traitement.js` (836 lignes) : le fil
           d'avancement, l'étape « Suite à donner », l'étape « Investigations »,
           la fenêtre qui confirme un passage d'étape.

           ── La surface, et ce que la mesure a changé ──

           Cinquante-sept noms ; quarante-deux sur `window`. Quinze `const`
           n'y étaient pas, et **cinq sont lus ailleurs par leur nom nu** — ce
           qu'un script classique permet à un autre script classique, et qu'un
           module interdit : `mesRangAtteint` par la qualification,
           `mesEtapeCourante` et `mesMajTraitement` par le volet de
           `mes-app.js`, `mesSection` et `mesLigneFiche` par la
           qualification, le suivi et les états. Le sas les pose — la leçon de
           `CURRENT_LANG` (n° 5.c.1). Les deux poses provisoires des n° 5.f.120
           et 5.f.121 disparaissent avec le fichier qui les portait.

           Les dix autres partent, dont `MES_CONFIRMATION`, la promesse de la
           fenêtre en attente : un `let` du module, que seules ses deux
           fonctions lisent et écrivent.

           Les `typeof mesActionsQualification === 'function'` deviennent des
           lectures sur `window` : même réponse, puisque aucun `const` ne
           masque le nom.

           | | |
           |---|---|
           | Scénarios comparés | **74**, onglet neuf — **0 écart** : vingt états du traitement, la navigation dans le fil, onze gestes d'investigation, les dépôts, la fenêtre de confirmation ouverte, cochée, décochée, acceptée et refusée, les quatre décisions, les refus du serveur à chaque requête |
           | Mutations du paquet | **10, toutes mordantes** — dont le focus posé sur la case de la fenêtre, que la comparaison ne relevait d'abord qu'après sa fermeture |
           | Différence de surface | dix noms partis, cinq posés — déclarés |

           ── Trois fichiers, et non un ──

           Converti, le module faisait 879 lignes ; le garde de taille refuse un
           fichier du frontend au-delà de 600. Il est partagé en trois, **sans
           cycle** : `fil-commun.ts` (types, aides, étapes, section lettrée,
           clôture, fenêtre de confirmation — 220 lignes), que les deux autres
           importent ; `investigation.ts` (313), qui l'importe ;
           `traitement.ts` (381 — le fil, la suite à donner, la barre), qui
           importe les deux. Le code est déplacé, non réécrit : la comparaison
           rejouée sur le paquet recomposé rend **0 écart**, à la même surface.

           ── Où en est CARE ──

           | | |
           |---|---|
           | Fichiers convertis | **7 sur 9** — 3 962 lignes sur 6 422 |
           | Relevé des gestes | **86 sur 89**, inchangé — seules les adresses des gestes changent |
           | Suites | `taille` 76, `unitaires` 181, `frontend` 13, `traductions` 24, `mesures` 84, `mesures-navigateur` 40, `mesures-gestes` 21 — toutes vertes |
           | Campagne | entière au terme des six conversions (n° 5.f.123) |

       5.f.123 [x] **CARE en TypeScript, huitième fichier : la qualification —
           et un `const` que le balisage appelait** — fait le 18 novembre
           2026. `mes-qualification.js` (993 lignes) : l'instance, la
           qualification de l'infraction, les mesures arrêtées, les recours.

           ── Le nom que la recherche ne voyait pas ──

           `onchange="oasisDatesBorner(mesDatesSanction(${i}))"` : la date de
           sanction appelle un `const` **de son propre fichier**. Un
           gestionnaire en ligne s'exécute dans la portée globale, qui voit les
           `const` d'un script classique et ne voit pas ceux d'un module. Ma
           recherche des lecteurs excluait le fichier qui déclare le nom : elle
           ne pouvait pas le trouver. Le sas le pose, et la vérification a été
           refaite pour les cinq fichiers déjà convertis — tout nom appelé par
           un gestionnaire en ligne y est posé, aucun ne manquait.

           Cinquante-six noms ; quarante-neuf sur `window`, cinquante après la
           pose ; six partent. `mesActionsQualification` et `mesQualClose`
           quittent la frontière.

           | | |
           |---|---|
           | Scénarios comparés | **97**, onglet neuf — **0 écart** : dix-neuf états, les trois volets, la saisie relevée et conservée d'un volet à l'autre, vingt-cinq gestes, les dépôts, neuf durées dont le 31 janvier plus un mois et le 29 février plus un an, la durée vers le terme et le terme vers la durée, les quatre issues |
           | Mutations du paquet | **10, toutes mordantes** — l'exclusivité des trois cases après qu'on eut ajouté un état où deux étaient cochées |

           ── Quatre fichiers, et non un ──

           Comme le traitement (n° 5.f.122), le module passait les 600 lignes.
           Il est partagé en quatre, sans cycle : `qualification-commun.ts`
           (types, aides, état de l'étape, relevé de la saisie — 224 lignes),
           que les trois autres importent ; `recours.ts` (204) et
           `mesures-arretees.ts` (300), qui l'importent ; `qualification.ts`
           (356 — volets, sections B à D, bascules, issues), qui importe les
           trois. Le relevé des recours vit dans le commun : c'est lui que le
           relevé de l'étape appelle, et l'y laisser évite le seul cycle
           possible. La comparaison, rejouée sur le paquet recomposé : **0
           écart**, à la même surface.

           ── Où en est CARE ──

           | | |
           |---|---|
           | Fichiers convertis | **8 sur 9** — 4 955 lignes sur 6 422 |
           | Reste | `mes-app.js`, la coquille (1 467 lignes) — l'état de l'écran, l'aiguillage, les listes, le volet |
           | Relevé des gestes | **86 sur 89**, inchangé — seules les adresses des gestes changent |
           | Suites | `taille` 76, `unitaires` 181, `frontend` 13, `traductions` 24, `mesures` 84, `mesures-navigateur` 40, `mesures-gestes` 21 — toutes vertes |
           | Campagne | n° 39 sur l'arbre portant les huit fichiers : 1 884 contrôles, aucun rouge, sortie 0 — elle vaut pour les n° 5.f.118 à 5.f.123 |

       5.f.124 [x] **CARE en TypeScript, la coquille, le dernier fichier — et
           une déclaration du socle plus étroite que sa fonction** — fait le
           18 novembre 2026. `mes-app.js` (1 474 lignes) : l'état de l'écran,
           les données, la barre latérale et la barre supérieure,
           l'aiguillage des pages, le tableau de bord, les deux listes, le
           volet du dossier, la saisie des carences propres au module. CARE
           n'a plus de fichier en JavaScript.

           ── La surface, mesurée ──

           Quatre-vingt-dix noms au premier niveau. **Soixante-quinze** étaient
           sur `window` : les cinquante fonctions, et les vingt-cinq `const`
           que son `Object.assign` reposait — `mt` mis à part, que le sas des
           libellés pose déjà. Le sas les pose tous, un à un : la page les
           appelle au démarrage (`MES_STATE`, `mesLoadData`, `mesRenderApp`,
           `mesNavigateTo`), le balisage aussi, et les sept autres paquets de
           CARE les lisent sur `window`.

           **Quinze** n'y étaient pas : `_mesAttr`, `_mesNorm`, `mesNavLabel`,
           `MES_CLES_ORIGINE`, les trois tables de couleurs, `MES_STATUT_CARE`,
           `mesRole`, `mesEstAdmin`, `mesEstSuperAdmin`, `MES_CLOS`,
           `mesEnRetard`, `MES_LIBELLE_ETAPE`, `mesFiger`. La leçon du n°
           5.f.123 appliquée d'emblée : la recherche des lecteurs a porté sur
           le fichier lui-même, ses gestionnaires en ligne compris, et sur
           l'`index.html`. Aucun ne les nomme, et plus aucun script classique
           ne reste sur la page pour les lire par leur nom : ils quittent la
           portée globale. C'est la différence déclarée, et la comparaison la
           montre telle quelle — quinze noms, rien d'autre.

           ── Six fichiers, sans cycle ──

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `etat.ts` | 311 | les types de l'état, `MES_STATE`, l'API, l'échappement, les droits, le paramétrage, le chargement |
           | `libelles.ts` | 168 | les icônes, le menu, les statuts de la carence, de la mesure et du suivi |
           | `tableau-de-bord.ts` | 322 | le tableau de bord et ses répartitions |
           | `listes.ts` | 367 | les mesures et les carences, et les gestes qui en partent |
           | `constats.ts` | 192 | le volet de saisie d'une carence |
           | `coquille.ts` | 331 | la coquille, les filtres, l'aiguillage, le volet du dossier |

           Les deux premiers sont les feuilles. La coquille importe les trois
           pages ; les pages ne l'importent pas — redessiner, naviguer, ouvrir
           le volet, elles le lisent sur la page au moment de l'appel, comme
           l'ancien fichier lisait le nom nu. Le paquet reste sans cycle, et
           la sémantique est celle d'avant : un nom remplacé sur `window`
           serait celui qu'on appelle.

           `restant.d.ts`, la frontière de la cohabitation, disparaît : plus
           rien de CARE n'est en JavaScript. Ses types globaux passent dans
           `etat.ts`, ses déclarations de `window` dans le sas. Les autres
           paquets lisent toujours `EtatCare`, la forme lâche qu'ils
           connaissaient ; la coquille écrit `EtatCoquille`, qui l'étend et
           la nomme entière. Déclarer l'état en un seul endroit, comme PLAN au
           n° 5.f.110, est la suite — non ce pas-ci.

           ── Une déclaration du socle plus étroite que sa fonction ──

           `tsc` a refusé une ligne : `oasisSaisieDifferee(\`mes_${cle}\`, …)`.
           Le socle déclare `champ: HTMLInputElement | null` ; CARE lui passe
           une **chaîne**, et RAMP aussi (`'ramp_recherche'`). La fonction l'a
           toujours accueillie — `(champ && (champ.id || champ.name)) || champ`
           fait d'une chaîne la clé du minuteur, sans curseur à rendre —, la
           déclaration ne le disait pas. Elle le dit désormais
           (`HTMLInputElement | string | null`), et l'implémentation sépare
           l'élément de la clé sans rien changer à ce qu'elle fait. Ni
           `as unknown as`, ni une copie de la fonction : c'était la
           déclaration qui avait tort.

           ── La comparaison ──

           | | |
           |---|---|
           | Scénarios comparés | **191**, onglet neuf — **0 écart** : la coquille sous sept comptes et six pages, trois langues, repliée ; le chargement réussi, en échec, nul ; le tableau de bord sous neuf filtres et ses deux graphiques croisés ; les mesures sous dix filtres et cinq recherches, la recherche différée ; les carences sous huit filtres et cinq recherches ; les boutons du traitement sous trois comptes ; le volet du dossier à cinq étapes, redessiné, défilé, refermé, quitté par la navigation ; le suivi d'une mesure, ses quatre refus ; les suppressions, refusées, en échec ; la saisie d'une carence, gardée au redessin, enregistrée, refusée ; huit délais |
           | Côté ancien | aucune exception dans aucun scénario, journaux peuplés — la comparaison porte sur un écran qui tourne |
           | Mutations du paquet | **15, toutes mordantes** — de 1 à 163 scénarios en écart. Une seule ne mordait pas d'abord : le défilement du volet non repris (CJ). Mon scénario faisait défiler un corps que le redessin remplaçait par des sections trop courtes pour défiler — zéro des deux côtés. Un scénario aux sections hautes et au corps borné la fait mordre ; la comparaison rejouée reste à 0 écart |

           ── Un contrôle qui lisait le fichier parti ──

           `mesures-navigateur` lisait le menu et l'aiguillage dans le texte de
           `mes-app.js` : deux contrôles rouges, `ENOENT`. Ils lisent désormais
           `libelles.ts` et `coquille.ts`, et les chemins vers une page dans
           toute la source de CARE. L'expression de l'aiguillage accepte les
           deux formes d'un cas — une page importée, `mesRenderMesures()`, ou
           publiée par un autre paquet, `requis('mesRenderEtats')()` : sans
           cela elle n'aurait plus vu que deux cas sur quatre, et le contrôle
           serait resté vert en regardant moitié moins. Lu sur la source, il
           rend ce qu'il rendait : cinq pages déclarées, quatre aiguillées.

           ── Où en est CARE ──

           | | |
           |---|---|
           | Fichiers convertis | **9 sur 9** — CARE n'a plus de fichier en JavaScript |
           | Relevé des gestes | **86 sur 89**, inchangé — 144 occurrences, 3 indécidables ; seules les adresses changent |
           | Suites | `taille` 76, `unitaires` 181, `frontend` 13, `traductions` 24, `mesures` 84, `mesures-navigateur` 40, `mesures-gestes` 21 — toutes vertes |
           | Campagne | n° 40, sur l'arbre où CARE est entièrement en TypeScript : **1 884 contrôles, aucun rouge**, sortie 0 |

       5.f.125 [x] **CARE : la façade retirée — soixante-treize noms posés
           pour personne, et un module qui se relisait par la page** — fait
           le 18 novembre 2026.

           CARE n'avait pas de façade au sens de `window.PL` (n° 5.f.111) :
           aucun objet ne se présentait comme point d'entrée. Sa façade était
           diffuse : chaque fichier finissait par un `Object.assign(window,
           { … })`, et chaque sas, pour ne rien retirer pendant la
           conversion, en a reposé les noms un à un — **233** en tout. La
           conversion achevée, la question se pose nom par nom : qui le lit
           sur `window` ?

           ── Trois mesures, et la première trompait ──

           | Mesure | Ce qu'elle a rendu |
           |---|---|
           | Recherche par expressions sur la source | **85** noms sans lecteur — dont les deux fabriques des exports, que `mesUrlExport` cherche sur `window` par une chaîne. Une expression ne sépare pas un appel direct, qui n'a pas besoin de `window`, d'un nom écrit dans une chaîne, qui en a besoin |
           | Lecture des chaînes et des gabarits, un petit lexeur à l'appui | **71** sans lecteur. Est lecteur : un nom dans le texte d'une chaîne ou d'un gabarit — gestionnaire en ligne, `requis('…')`, geste passé en chaîne —, un accès `window.X`, une déstructuration de `window`, une mention dans `index.html`. Les 86 noms du relevé des gestes y sont tous, et aucun code hors de CARE ne nomme les 71 |
           | Un piège dans le navigateur | posé avant les scripts de la page, sur les 71 : un accesseur qui journalise toute lecture, en séparant celles de la page de celles d'un `page.evaluate` du test. `mesures-navigateur` et `mesures-gestes` rejouées dessus, l'écran chargé cinq fois : **aucune** lecture par la page ; deux par le test, de `mesQualModifiable` |

           Le piège a d'abord été muet — et un piège muet ne prouve rien.
           `puppeteer` est un module ESM : son espace de noms est figé, et
           l'enveloppe posée sur `launch` n'y prenait pas, sans erreur. Un
           essai sur une page à part, qui doit journaliser une lecture, a
           précédé la mesure.

           TypeScript 7 n'a plus d'API en JavaScript : le lexeur remplace
           l'arbre syntaxique. Il ne lit que ce qu'il faut — les chaînes, les
           gabarits et leurs `${…}` imbriqués, les commentaires à écarter.

           ── Un module qui se relisait par la page ──

           `MES_EXPORTS` nommait chaque fabrique de paramètres par une
           **chaîne**, et `mesUrlExport` la cherchait sur `window` : les deux
           fabriques n'y étaient posées que pour être relues par le module
           qui les définit. La table porte désormais les fonctions. Deux noms
           de plus quittent `window` : **73** retirés, **160** gardés.

           | Sas | Retirés | Gardés |
           |---|---|---|
           | `mes-app` | 25 | 50 |
           | `mes-qualification` | 18 | 32 |
           | `mes-page-etats` | 8 | 3 |
           | `mes-traitement` | 8 | 39 |
           | `mes-suivi` | 7 | 12 |
           | `mes-etats` | 5 | 6 |
           | `mes-i18n` | 1 (`MES_TR`) | 1 |
           | `mes-parametres` | 1 (`mesAfficherModal`) | 16 |
           | `mes-instances` | 0 | 1 |

           ── Ce qui change à l'exécution ──

           Les paquets construits avant et après, commentaires écartés, ne
           diffèrent que de **73 lignes `window.X = X`** — exactement la liste
           mesurée — et de la table des exports. Aucun code n'est devenu mort.

           La table, comparée dans un navigateur sur les 38 scénarios du
           n° 5.f.121 qui ne nomment aucun nom retiré : **0 écart**. Deux
           mutants la font mordre — les fabriques interverties (DA), la
           requête toujours vide (DB) : un écart chacun.

           ── Un test qui lisait l'intérieur ──

           `mesures-navigateur` attestait l'étape courante par
           `window.mesQualModifiable()`, avec un repli à `null` si la fonction
           manquait. Retirée, le contrôle aurait rougi — `modifiable === true`
           attendu —, non menti ; mais il lisait l'intérieur de l'écran. Il lit
           désormais ce que la fonction commande : la liste des instances,
           ouverte ou `disabled`. Contre-test : `mesQualModifiable` forcée à
           `false` — le contrôle rougit, en relevant `"modifiable":false` à
           l'écran.

           ── Où en est CARE ──

           | | |
           |---|---|
           | Fichiers convertis | **9 sur 9** |
           | Noms sur `window` | **160** — chacun avec un lecteur nommé |
           | Relevé des gestes | **86 sur 89**, inchangé — 144 occurrences, 3 indécidables ; seules les adresses de `etats.ts` changent |
           | Suites | `taille` 76, `unitaires` 181, `frontend` 13, `traductions` 24, `mesures` 84, `mesures-navigateur` 40, `mesures-gestes` 21 — toutes vertes |
           | Campagne | n° 41, sur l'arbre sans la façade : **1 884 contrôles, aucun rouge**, sortie 0 |

           Reste, pour CARE, l'état déclaré en un seul endroit (comme PLAN au
           n° 5.f.110) : `EtatCare`, lâche, que lisent les autres paquets, et
           `EtatCoquille`, qui l'étend.

       5.f.126 [x] **CARE : l'état déclaré en un seul endroit — et le
           traitement d'une carence, qui l'était cinq fois** — fait le
           18 novembre 2026.

           L'état de l'écran était déclaré deux fois. `EtatCare`, lâche et muni
           d'une signature d'index, pour les sept paquets qui le lisent sur la
           page ; `EtatCoquille`, qui l'étendait, pour la coquille qui l'écrit.
           Un champ que la coquille ne déclarait pas — le volet de la
           qualification, l'historique ouvert — passait par la signature, et
           chaque lecteur le convertissait au type qu'il supposait.

           La signature en avait appelé d'autres, comme chez PLAN (n° 5.f.110) :
           le champ `traitement` étant `unknown`, chaque paquet déclarait sa vue
           de ce que `/traitement` rend, et la lisait par une conversion.

           | Forme | Déclarée | Par |
           |---|---|---|
           | Le traitement d'une carence | **5 fois** | l'état (`unknown`), le fil du traitement, la qualification, le suivi, l'historique |
           | La carence | **4 fois**, et six conversions en ligne | l'état, le fil du traitement, la page des états, l'historique |
           | La mesure du registre | **3 fois** | l'état, le suivi (avec une signature d'index), l'historique |
           | La pièce jointe | **3 fois** | le fil du traitement, la qualification, le suivi |
           | L'état de l'écran | **2 fois** | `EtatCare`, `EtatCoquille` |

           Chacune l'est désormais **une fois**. Les formes que l'API rend
           vivent dans `formes.ts`, un fichier de types seuls qu'esbuild efface ;
           l'état, dans `etat.ts`, qui les porte. Les sept paquets en importent
           le **type** — non la valeur, qui fabriquerait un second état
           (n° 5.f.104) — et lisent `etat()` tel quel. Plus aucune signature
           d'index dans CARE : il y en avait **sept**.

           Trois champs étaient en désaccord d'une vue à l'autre — `classee`,
           `traitement_clos`, `recours_intente` : `unknown` ici, booléen là. Le
           serveur tranche : il les rend booléens (`routes-mesures.js`, `!!` et
           `=== true`). La forme unique dit booléen.

           ── Les conversions ──

           **Dix-neuf** conversions vers une vue locale sont retirées. Douze
           sont ajoutées, toutes au même endroit : là où la réponse de l'API
           entre dans l'état (`await api(…/traitement) as TraitementCare`,
           `as ConstatationCare[]`). Avant, la réponse y entrait sans type — le
           champ était `unknown` —, et c'était chaque lecteur qui affirmait
           une forme, chacun la sienne. L'affirmation est faite une fois, à
           l'entrée, comme `mesLoadData` le faisait déjà.

           ── Rien ne change à l'exécution ──

           Les neuf paquets construits avant et après sont **identiques à
           l'octet**. Le changement ne touche que des types : aucune
           comparaison dans un navigateur n'aurait rien à départager.

           Ce que `tsc` n'aurait pas lu, s'il y en avait : aucun geste en ligne
           de CARE n'écrit l'état, à la différence de PLAN — seule la page de
           démarrage y pose cinq champs, tous déclarés.

           ── Contre-tests ──

           Chacun appliqué à l'arbre d'avant et à celui d'après, `tsc` juge.

           | Défaut réintroduit | Avant | Après |
           |---|---|---|
           | CE — l'historique écrit `histoOuvet` | **tsc muet** | tsc refuse |
           | CF — le suivi écrit `suivi_statutt` sur une mesure | **tsc muet** | tsc refuse |
           | CG — l'investigation replie la saisie sous `investigaton` | **tsc muet** | tsc refuse |
           | CH — la qualification pose un nombre pour volet | **tsc muet** | tsc refuse |
           | CJ — le suivi écrit le traitement sous `mesure` | **tsc muet** | tsc refuse |
           | CI — la page des états lit `date_due_clotur` | tsc refuse | tsc refuse |

           CI est un témoin : la vue locale de la page des états l'attrapait
           déjà. Il ne départage rien, et il le dit — les cinq autres
           départagent.

           ── Où en est CARE ──

           | | |
           |---|---|
           | Fichiers convertis | **9 sur 9** ; l'état déclaré en un seul endroit, sans signature d'index |
           | Façade | retirée (n° 5.f.125) |
           | Relevé des gestes | **86 sur 89**, inchangé — 144 occurrences, 3 indécidables |
           | Suites | `taille` 76, `unitaires` 181, `frontend` 13, `traductions` 24, `mesures` 84, `mesures-navigateur` 40, `mesures-gestes` 21 — toutes vertes ; le relevé ne change que de lignes |
           | Campagne | n° 42, sur l'arbre où l'état est déclaré une fois : **1 884 contrôles, aucun rouge**, sortie 0 |

       5.f.127 [x] **PR : les dix gestes restants couverts avant la
           conversion — et un évaluateur désigné qui ne pouvait plus noter
           depuis deux mois** — fait le 19 novembre 2026.

           PR est le prochain écran à convertir, et la règle est de le mesurer
           d'abord, comme PLAN (n° 5.f.99) et CARE (n° 5.f.114). Sur 88 noms,
           sept restaient non exercés, et trois indécidables — des écouteurs
           posés sur une variable locale, que le relevé ne sait pas rapprocher.
           Les dix sont pressés par une seconde suite, `pr-gestes`, sur le socle
           commun des suites de module :

           - **une évaluation neuve** : sans organisme, refusée dans la
             fenêtre avant tout envoi ; le choix de l'organisme règle son
             secteur ; « Ajouter » fait au serveur un brouillon pour ce
             couple ; le retrait se confirme, et un refus ne retire rien ;
           - **les dates du cycle** d'une évaluation validée : le début
             recalcule la fin — début + CSRBO mois — au serveur ; une fin
             antérieure au début est refusée par la règle commune des dates,
             sans envoi ; une fin valide se pose seule ;
           - **le rapport**, en Word — le fichier reçu par le navigateur, et
             lu — et en PDF — la fenêtre d'impression, et son document ;
           - **les notes d'un évaluateur désigné** : incomplètes, refusées
             sans confirmation ni envoi ; complètes, confirmées, publiées, le
             brouillon vidé, la soumission plus offerte ;
           - **trois écouteurs** : la zone de texte qui grandit, dans une
             fenêtre et dans le volet ; le fond de la fenêtre et celui du
             volet, qui referment — un clic dedans ne ferme rien ;
           - **l'instance regardée**, avec la discipline de SURV, PLAN et
             CARE.

           Le compte de la suite est super-administrateur et gestionnaire ;
           la soumission n'est offerte qu'à un évaluateur désigné qui n'est
           pas validateur. Comme la ronde de la bibliothèque, la suite pose le
           privilège Contributeur **dans l'état que la page lit**, puis relit
           le vrai du serveur. Aucun compte n'est créé.

           ── Le défaut que la ronde des notes a trouvé ──

           La première exécution s'est arrêtée sur « La saisie n'est pas
           valide ». Les notes d'un évaluateur désigné sont rangées **sous son
           identifiant**, qui est son adresse électronique :
           `notes_per_evaluator.perf[<adresse>]`. Or la garde commune des
           corps de requête (`src/valider.js`, n° SEC/FONC-01) n'admettait
           dans un nom de champ que lettres, chiffres, `_`, `.` et `-` :
           « @ » refusé, `400 corps_invalide`.

           Reproduit par le vrai geste de l'écran — un évaluateur désigné note
           un indicateur et enregistre son brouillon —, et non par la route :
           refus, toast d'échec, rien d'enregistré. La garde date du
           10 septembre 2026 (`ed8a74d`) ; les notes publiées sous une adresse
           que portent les données lui sont antérieures. Depuis, aucun
           évaluateur désigné n'a pu enregistrer ni soumettre ses notes, et
           `saveEvalScores` renvoyant `notes_per_evaluator` à chaque fois,
           **une évaluation qui en portait ne s'enregistrait plus du tout**,
           pas même par son validateur. Aucune suite ne le voyait : le jeu de
           référence n'a pas de notes d'évaluateur sur une évaluation qu'on
           modifie.

           Décision de la maîtrise d'ouvrage : élargir la garde, plutôt que
           changer la clé des notes et reprendre les données. Un nom de champ
           admet désormais « @ » et « + », jusqu'à 254 caractères — la
           longueur d'une adresse ; espaces, chevrons, guillemets restent
           refusés. Les deux gardes, celle de la route et celle du préfixe de
           module, lisent la même règle. Un contrôle unitaire l'éprouve au
           caractère près, et `pr-gestes` porte la régression par l'écran.

           ── Contre-essais ──

           | | Défaut réintroduit | Rouge |
           |---|---|---|
           | DA | le choix de l'organisme ne règle plus le secteur | l'ajout, et le retrait qui en dépend |
           | DB | l'ajout sans organisme n'est plus refusé | le refus, l'ajout |
           | DC | le retrait sans confirmation | le retrait |
           | DD | la fin n'est plus recalculée sur le CSRBO | les deux contrôles du cycle |
           | DE | la règle commune des dates retirée | la fin antérieure |
           | DF | le rapport composé vide | le rapport |
           | DG | la complétude des notes non vérifiée | les notes incomplètes |
           | DH | le brouillon non vidé à la soumission | la soumission |
           | DI | le fond de la fenêtre ferme à tout clic | cinq contrôles — la fenêtre de création se ferme sous le geste |
           | DJ | le fond du volet n'écoute plus | le volet |
           | DK | reprendre l'instance regardée réécrit et recharge | l'instance reprise |
           | DL | la zone ne grandit plus | les deux zones |
           | DM | la garde rendue à son ancienne règle | le brouillon par l'écran, et ce qui suit |

           DM a d'abord paru muet à mon relevé des contre-essais, qui ne lisait
           que les contrôles rouges. La suite était rouge, mais par une
           exception : la ronde levait sur la première écriture refusée et
           s'arrêtait avant le contrôle qui nomme la régression. Elle relève
           désormais l'erreur, et c'est ce contrôle qui rougit.

           DI, DJ et DL disent aussi ce que le relevé ne peut pas dire : les
           trois écouteurs qu'il classe indécidables sont **exercés** — leur
           défaut fait rougir la suite.

           | | |
           |---|---|
           | Relevé des gestes | PR **78 → 85 sur 88** — le plafond : les trois restants sont les écouteurs indécidables, exercés par `pr-gestes` (DI, DJ, DL) ; relevé figé le 19 novembre 2026 |
           | Suites | `pr-gestes` 14, `unitaires` 182, `taille` 76 — vertes ; la table des suites en porte trente-cinq ; le registre des gestes non couverts déclare PR à 85 |
           | Campagne | n° 43 : **1 892 contrôles, trois rouges**. `taille` : le registre des gestes non couverts déclarait encore PR à 78 — oubli, corrigé, 76/76. `surv-barre` et `surv-constatations` : deux exceptions du protocole du navigateur sous la charge de la campagne — cadre détaché, délai dépassé —, rejouées seules **vertes** (8 et 6). La campagne suivante, n° 44, porte sur l'arbre qui contient ce pas |

       5.f.128 [x] **PR en TypeScript, premier fichier : les libellés et les
           indices — et un contrôle d'accents muet sur trois tables** — fait le
           19 novembre 2026. `pr-utils.js` (960 lignes) : la table des
           libellés en trois langues, `t`, et les huit fonctions de taux et
           d'indices qui font le profil de risque.

           Il est la seule feuille de PR : il ne lit aucun autre fichier de
           l'écran, et huit le lisent. C'est par lui que l'écran commence, comme
           CARE par ses libellés (n° 5.f.116).

           ── Cinq fichiers, un sas ──

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `traductions.fr.ts` | 271 | le volet français — il **définit** les clés |
           | `traductions.en.ts`, `traductions.pt.ts` | 249 et 248 | les deux autres, typés par lui |
           | `traductions.ts` | 43 | `TRANSLATIONS` et `t` |
           | `indices.ts` | 215 | les taux, les indices de sécurité et de risque, le badge, l'intensité |
           | `globales/pr-utils.ts` | 63 | le sas : il pose les dix noms sur `window` |

           Les trois volets sont transportés **tels quels**, texte et
           commentaires : 355 clés chacun, aucune en double — esbuild n'en
           signale aucune —, les mêmes dans les trois. `indices.ts` est la
           seconde moitié du fichier, seulement typée : pas un opérateur ne
           change.

           `t` garde ses deux règles, que la conversion ne corrige pas : une
           traduction **vide** compte pour absente (`||`) ; chaque `{n}` n'est
           remplacé qu'à sa **première** occurrence, par `replace`, où `$&` garde
           son sens. Celle de PLAN, l'inverse de celle de CARE — trois écrans,
           et chacun garde la sienne.

           `window.t` était déjà déclaré par le portail, sous la même forme :
           deux pages, deux définisseurs, une déclaration. Le sas ne la
           redéclare pas.

           ── La comparaison ──

           | | |
           |---|---|
           | Scénarios comparés | **52 540** — chaque clé dans dix états de langue (l'état de l'écran, le navigateur, aucun, une langue inconnue, `constructor`, l'état et le navigateur en désaccord) et sept jeux d'arguments piégés (`$&`, `{1}`, `null`, une fonction) ; les clés `''`, `constructor`, `__proto__` ; les tables valeur par valeur ; quatre cents tirages des taux et des indices, puis leurs cas limites — **0 écart**, ancien fichier et paquet construit, chacun dans son contexte |
           | Noms posés | les dix, du même type que l'ancien |
           | Mutations | **7, toutes mordantes** — de 10 à 7 630 écarts : remplacer tous les `{n}`, lire la langue du navigateur d'abord, ôter le repli français, changer un dénominateur, un coefficient du CSRBO, l'ordre des badges, un accent portugais. La deuxième ne mordait sur aucun état d'abord : il en manquait un où l'écran et le navigateur portent deux langues différentes |

           ── Un contrôle d'accents muet sur trois tables ──

           Le contrôle des formes portugaises privées de leur accent
           (`traductions`) choisit ses fichiers **par leur nom** : `i18n`,
           `pr-utils`, et ceux du socle. Une table convertie s'appelle
           `traductions.pt.ts`. Celles de PLAN et de CARE n'étaient donc lues
           par personne depuis leur conversion, et celle de PR aurait cessé de
           l'être aujourd'hui, sans un rouge. Trouvé en lisant le garde avant de
           retirer `pr-utils.js`, non par un contre-essai.

           Le filtre lit désormais `traductions`. Les trois tables passent :
           aucune faute ne s'y était glissée. Contre-essai : « Codigo » posé
           dans chacune — **vert** sous l'ancien filtre, **rouge** sous le
           nouveau, pour PLAN, CARE et PR.

           Troisième fois que ce contrôle se tait au changement de forme d'une
           table. *Un garde qui choisit ses fichiers par leur nom se tait le
           jour où le nom change — c'est-à-dire le jour de la conversion, qui
           est celui où on en a besoin.*

           ── Ce qui a suivi ──

           - `construire.mjs` construit l'ensemble `profil_risque` vers
             `public/modules/profil_risque/app/`, que `.gitignore` et
             `.dockerignore` écartent — `taille` a relevé le second ;
           - la page charge `app/pr-utils.js` à la place de `js/pr-utils.js`,
             au même rang, avant `pr-shell.js` ;
           - `taille` lit la table de PR dans `frontend/profil_risque` et ses
             appels dans `public/`, comme pour PLAN et CARE.

           | | |
           |---|---|
           | Fichiers convertis | **1 sur 9** |
           | Relevé des gestes | **85 sur 88**, inchangé — 167 occurrences, 3 indécidables ; rejoué sur le paquet converti |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `profil-risque` 33, et `profil-risque-navigateur` et `pr-gestes` par le relevé — toutes vertes |
           | Campagne | portée par le dernier des trois premiers fichiers de PR (voir plus bas) |

       5.f.129 [x] **PR en TypeScript, deuxième fichier : l'instance regardée
           — et un état du socle qu'un écran ne pouvait pas compléter** — fait
           le 19 novembre 2026. `pr-instances.js` (53 lignes) : la liste
           déroulante de la barre supérieure, et le changement d'instance.

           ── La frontière, ouverte pour PR ──

           Converti, le fichier lit ce que la coquille, encore en JavaScript,
           définit : `window.APP_STATE.instances`, et `MODULE_API` — un `const`
           de premier niveau, c'est-à-dire une globale **lexicale**, que l'on
           atteint par son nom et qui n'est pas sur `window`. Le paquet est un
           script classique : il la lit comme l'ancien, par son nom.
           `profil_risque/restant.d.ts` la déclare, comme PLAN déclarait les
           siennes (n° 5.f.102). `partage.ts` donne `t` et `requis` aux paquets
           qui suivront, sans emporter la table des libellés.

           `window.APP_STATE` était déclaré par le socle comme un type
           littéral, `{ lang?, sidebarCollapsed? }` : un écran ne pouvait pas
           y ajouter ce qu'il lit sans le redéclarer — ce qui ne compile pas.
           Il devient une interface, `EtatShellModule`, que PR complète de
           `instances`. Aucun paquet ne change pour cela : c'est un type.

           ── La comparaison ──

           L'ancien fichier et le paquet construit, chacun dans un contexte où
           `window` est l'objet global et `MODULE_API` une `const` posée avant,
           comme sur la page : neuf états de l'instance, huit mondes — barre,
           mention ou toast absents, trois refus du serveur dont un `null` —,
           six gestes, dont l'action de barre jouée par son `onChange`.

           | | |
           |---|---|
           | Scénarios | **432, 0 écart** |
           | Différence déclarée | `PR_VUE_REGIONALE` est posé sur `window` ; il n'y était pas — une `const` lexicale. Atteignable par son nom avant comme après |
           | Mutations | **6, toutes mordantes**. Une ne mordait pas d'abord : la mention de l'AAC posée même quand la liste la nomme (IC). Aucun état n'était à la fois disponible **et** porteur d'une locale — des données trop uniformes cachent la règle, comme au n° 5.f.114. L'état ajouté la fait mordre, 12 écarts |

           | | |
           |---|---|
           | Fichiers convertis | **2 sur 9** |
           | Relevé des gestes | **85 sur 88**, inchangé — `prAppliquerInstance`, action de barre du paquet, reste vu ; seules les adresses changent |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `profil-risque` 33, et les deux suites de navigateur par le relevé — toutes vertes |
           | Campagne | portée par le dernier des trois premiers fichiers de PR |

       5.f.130 [x] **PR en TypeScript, troisième fichier : la bibliothèque
           documentaire** — fait le 19 novembre 2026. `pr-bibliotheque.js`
           (170 lignes) : la page, le choix d'un fichier, son envoi, le retrait
           et le téléchargement d'un document.

           Converti, il lit huit noms de la coquille et de `pr-parametres.js`,
           encore en JavaScript — le privilège, la fenêtre, le rechargement, le
           rendu, l'encodage en base64 — et une globale lexicale,
           `PR_PRIV_CONTRIB`. La frontière (`restant.d.ts`) les déclare ; le
           paquet les lit sur la page au moment de l'appel, comme l'ancien les
           lisait par leur nom.

           Il garde son `fetch` brut vers `/api/documents` : la page le reçoit
           du socle, qui l'enveloppe, et le paquet l'appelle par le même nom,
           au même moment.

           ── La comparaison, dans un navigateur ──

           Le comparateur des conversions de CARE, repris pour PR : chaque
           scénario dans une page neuve, les mêmes bouchons des deux côtés — la
           coquille, le socle, `fetch` —, puis le retour, le journal, le DOM
           entier et l'état.

           | | |
           |---|---|
           | Scénarios | **41, 0 écart** — la page sous six privilèges, avec et sans documents, des noms à guillemets et chevrons ; le sélecteur présent ou non ; six fichiers choisis, dont un au-delà de la borne et un **à** la borne ; dix envois — nom vide, sans fichier, réussi, `413`, trop volumineux, refus normalisé, réponse illisible, lecture du fichier impossible, sans bouton ; trois retraits ; le téléchargement |
           | Côté ancien | aucune exception de page, journaux peuplés ; la seule levée est celle de l'état sans données, que l'ancien levait déjà |
           | Différence déclarée | `DOC_MAX_BYTES` posé sur `window` — une `const` lexicale |
           | Mutations | **8, toutes mordantes** — de 1 à 5 écarts : le retrait offert au contributeur, le nom du fichier non échappé, le `413` mal lu, la borne déplacée d'un octet, le fichier en attente gardé, le retrait sans confirmation, le bouton non rendu après un échec, le champ non vidé après un refus |

           | | |
           |---|---|
           | Fichiers convertis | **3 sur 9** |
           | Relevé des gestes | **85 sur 88**, inchangé — les cinq gestes en ligne de la page restent vus ; seules les adresses changent |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `profil-risque` 33, et les deux suites de navigateur par le relevé — dont le vrai dépôt d'un document par le sélecteur du navigateur — toutes vertes |
           | Campagne | portée par le quatrième fichier (n° 5.f.131) |

       5.f.131 [x] **PR en TypeScript, quatrième fichier : le tableau de bord
           — et les formes de l'API déclarées une fois dès le départ** — fait
           le 19 novembre 2026. `pr-dashboard.js` (304 lignes) : le niveau de
           risque d'un profil, la fin de son cycle, les échéances proches, les
           cartes d'indicateurs, la matrice et ses filtres.

           ── La leçon de CARE, appliquée d'emblée ──

           Le tableau de bord est le premier fichier converti qui lit les
           évaluations, les organismes, les secteurs et les domaines. Plutôt
           qu'une vue de plus — ce qui a fait cinq déclarations du traitement
           de CARE (n° 5.f.126) —, leurs formes vivent dans `formes.ts`, un
           fichier de types seuls ; la frontière les porte dans l'état de
           l'écran, et chaque fichier converti à venir **complétera** ces
           formes au lieu d'en écrire une à lui.

           ── Ce que la conversion écrit autrement, et qui est le même ──

           L'ancien comparait des dates par `>` et passait une date à `isNaN`.
           TypeScript refuse l'un et l'autre ; `getTime()` rend la valeur
           numérique que ces deux opérations lisaient, et c'est elle qui est
           comparée. `renderStatistiques`, de `pr-profils.js`, se lit sur la
           page au moment du rendu.

           ── La comparaison, dans un navigateur, l'horloge figée ──

           | | |
           |---|---|
           | Scénarios | **34, 0 écart** — quatre jeux de données (vide, sans évaluation, complet, sans référentiels) sous huit filtres ; les cinq fonctions sur vingt-trois évaluations et leurs cas limites — cases en minuscules, libellés en trois langues, dates invalides, fins de cycle à une heure près du moment figé ; les cartes sans contexte et avec ; les gestes en ligne des filtres joués tels qu'écrits |
           | Un relevé qui ne relevait rien | la première version comparait les fins de cycle **telles que la page les rend** : une `Date` se sérialise en `{}` des deux côtés, et toutes étaient égales. Relevées en ISO, elles se comparent |
           | Différence déclarée | `PR_NIVEAU_DE_CASE` posé sur `window` — une `const` lexicale |
           | Mutations | **9, toutes mordantes** — de 1 à 13 écarts : le CSRBO non ajouté, l'horizon des échéances, le dernier profil d'un organisme pris à l'envers, les brouillons ou le parc non filtrés, la casse de la case, le seuil de complexité, la date de l'échéance tronquée, une fin de cycle invalide gardée |

           ── Les quatre paquets, comparés une dernière fois ──

           Construits ensemble, chacun contre son ancien fichier : `pr-utils`
           52 540 scénarios, `pr-instances` 432, `pr-bibliotheque` 41,
           `pr-dashboard` 34 — **0 écart**.

           | | |
           |---|---|
           | Fichiers convertis | **4 sur 9** — restent `pr-shell.js`, `pr-profils.js`, `pr-evaluations.js`, `pr-evaluation-fiche.js`, `pr-parametres.js` |
           | Relevé des gestes | **85 sur 88**, inchangé — les quatre gestes en ligne des filtres restent vus ; seules les adresses changent |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `profil-risque` 33, et les deux suites de navigateur par le relevé — toutes vertes |
           | Campagne | n° 44, sur l'arbre qui porte la couverture de PR et ses quatre premiers fichiers convertis (n° 5.f.127 à 5.f.131) : **1 899 contrôles, aucun rouge**, sortie 0 |

       5.f.132 [x] **PR en TypeScript, cinquième fichier : les Paramètres, en
           trois parties** — fait le 19 novembre 2026. `pr-parametres.js` (822
           lignes) : la page et sa bande latérale, la capacité des
           inspecteurs, les archives, le barème des indicateurs et ses filtres,
           l'export et l'import du barème, la fenêtre de saisie d'un élément,
           les seuils des indices, et la cloche des notifications.

           ── Trois fichiers, un sas ──

           Converti en un seul, il dépassait les 600 lignes que le garde de
           taille accorde à un fichier du frontend. Il est partagé selon ce
           qu'il fait, sans cycle, et sous **un** sas — un seul paquet, comme
           l'ancien était un seul script :

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `parametres.ts` | 434 | la page, la bande, la capacité, les archives, le barème et ses filtres ; les trois filtres posés au chargement, dans l'ordre de l'ancien |
           | `parametres-saisie.ts` | 326 | l'export, l'encodage, l'import et son bandeau, la fenêtre de saisie, l'enregistrement, le retrait, les seuils |
           | `notifications.ts` | 125 | les alertes, la pastille, le panneau |

           La page importe la saisie — elle rend les seuils ; la saisie et la
           cloche n'importent rien d'elle. Les formes qu'ils lisent — comptes,
           sous-activités, indicateurs, seuils, plans, et l'élément de la
           fenêtre de saisie — **complètent** `formes.ts`. La frontière y
           gagne `NAV_CONFIG`, globale lexicale de la coquille ;
           `fileToBase64` la quitte : son définisseur est converti, c'est son
           sas qui le déclare.

           Ce qui s'écrit autrement et reste le même : les dates comparées et
           soustraites par `getTime` ; quatre `includes` d'un identifiant
           facultatif, qui rend faux pour un absent ; la collection de la
           fenêtre de saisie lue par son nom, sous ses deux graphies, comme
           avant.

           ── La comparaison, dans un navigateur, l'horloge figée ──

           | | |
           |---|---|
           | Scénarios | **125, 0 écart** — la page sous six sous-vues, repliée ou non, administrateur ou non ; douze jeux de filtres du barème ; les gestes en ligne joués tels qu'écrits ; l'encodage d'un vrai fichier ; sept imports — sans fichier, réussi, détaillé avec six erreurs, illisible, refus JSON, HTML, sans type ; la fenêtre de saisie pour les sept sortes et une inconnue, neuve et existante, lue par la route ou refusée ; l'enregistrement de chacune, réussi et refusé ; cinq dates de certification d'un organisme ; trois retraits ; les seuils ; la cloche sur quatre jeux, la pastille à 99 et à 100 alertes, le panneau ouvert, gardé par un clic dedans et sur la cloche, fermé par un clic ailleurs |
           | Côté ancien | aucune exception, journaux et rendus peuplés |
           | Surface | **aucune différence** : les vingt et un noms étaient des `function`, déjà sur `window` |
           | Mutations | **15, toutes mordantes** — de 1 à 7 écarts. Trois ne mordaient pas d'abord, et toutes pour la même raison : aucune donnée **à la borne**. Pas d'inspecteur à quatre ni à deux dossiers pour les deux seuils de charge, pas de cloche à 99 alertes pour la pastille. *Une borne qu'aucune donnée n'atteint n'est pas éprouvée* — la deuxième fois dans PR, après l'instance disponible et porteuse d'une locale (n° 5.f.129) |

       5.f.133 [x] **PR en TypeScript, sixième fichier : les évaluations, en
           quatre parties — et neuf `const` lexicales qui passent sur
           `window`** — fait le 19 novembre 2026. `pr-evaluations.js` (883
           lignes) : la dernière évaluation par organisme, la synthèse, le fil
           d'avancement du circuit, les droits du module, les deux listes, le
           rapport d'évaluation et ses exports, la fenêtre d'une nouvelle
           évaluation, les évaluateurs éligibles.

           ── Quatre fichiers, un sas ──

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `evaluations-commun.ts` | 311 | ce que les pages, le rapport et la fiche partagent : la dernière par organisme, la synthèse, les étapes, les icônes, les notes à montrer, les droits |
           | `evaluations.ts` | 303 | les évaluations en cours et les validées, avec le cycle et ses rappels |
           | `rapport.ts` | 199 | le rapport du profil de risque, et son export en Word ou en PDF |
           | `nouvelle-evaluation.ts` | 133 | la fenêtre d'une nouvelle évaluation, les évaluateurs éligibles et leur libellé |

           Sans cycle : les listes et la fenêtre importent le commun ; le
           rapport importe la fenêtre, pour le libellé d'un évaluateur.

           ── Des `const` lexicales que d'autres lisaient par leur nom ──

           Neuf noms étaient des `const` de premier niveau : des globales
           **lexicales**, atteignables par leur nom et absentes de `window`.
           Les icônes `ICON_EXPAND`, `ICON_COLLAPSE`, `ICON_SEND` et
           `ICON_SUBMIT` étaient lues ainsi par les profils et la fiche, encore
           en JavaScript, et par le paquet des Paramètres, déjà converti. Le
           sas les pose sur `window` : un nom qu'aucune déclaration lexicale ne
           porte se lit sur l'objet global, et les scripts restés en
           JavaScript les trouvent par leur nom comme avant. Le paquet des
           Paramètres les lit désormais par `requis`, et la frontière ne les
           déclare plus. La comparaison le montre tel quel : neuf noms passent
           de « atteignable, hors de `window` » à « sur `window` », rien d'autre.

           ── Un écouteur que le relevé doit pouvoir rattacher ──

           Le relevé des gestes lit la cible d'un écouteur dans le texte qui
           précède `.addEventListener`, et la rattache à son élément par son
           identifiant. Typé, `document.getElementById('evalPrestId')` aurait
           demandé une assertion — `!` ou `as` —, qui rend la cible illisible
           et le geste indécidable. L'élément est posé dans une `const`, que le
           relevé remonte jusqu'à son `getElementById` : le nom du geste
           change, son rattachement demeure.

           ── La comparaison, dans un navigateur, l'horloge figée ──

           | | |
           |---|---|
           | Scénarios | **70, 0 écart** — les deux listes sous cinq jeux de droits et trois filtres ; les filtres posés au chargement ; les fonctions du circuit et des droits sur quatorze évaluations, dont une réévaluation et son origine ; la synthèse ; le rapport de six évaluations, sans référentiels et sur les référentiels bruts ; les exports en Word, en PDF, la fenêtre bloquée, une évaluation inconnue ; la fenêtre d'une nouvelle évaluation sous deux droits et sans organisme, l'organisme qui règle le secteur, l'ajout réussi, refusé et incomplet ; les évaluateurs éligibles, leur cache, leurs trois réponses, et le libellé d'un évaluateur ; les gestes en ligne des listes |
           | Côté ancien | aucune exception, journaux et rendus peuplés |
           | Différence déclarée | les neuf `const` lexicales posées sur `window` |
           | Mutations | **14, toutes mordantes** — de 1 à 22 écarts. L'arrondi du CSRBO (EN) ne mordait pas d'abord : chaque évaluation portait un CSRBO, ou un produit déjà entier. Une évaluation sans CSRBO, 18 mois × 0,75, le fait mordre — la troisième borne de PR qu'aucune donnée n'atteignait |

           ── La campagne n° 45, interrompue ──

           Lancée sur les Paramètres seuls, elle a été interrompue avec la
           session, et son journal perdu avec le répertoire de travail — les
           outils de comparaison aussi, réécrits depuis. Ses gardes de source
           avaient passé, vertes, avant que les fichiers des évaluations
           n'existent. La n° 46 porte les deux fichiers ensemble.

           | | |
           |---|---|
           | Fichiers convertis | **6 sur 9** — restent la coquille, les profils et la fiche d'évaluation |
           | Relevé des gestes | **85 sur 88**, inchangé — l'écouteur du choix de l'organisme reste rattaché et exercé ; seules les adresses changent |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `profil-risque` 33, et les deux suites de navigateur par le relevé — toutes vertes |
           | Campagne | n° 46, sur l'arbre où les Paramètres et les évaluations sont convertis : **1 899 contrôles, aucun rouge**, sortie 0 |

       5.f.134 [x] **PR en TypeScript, septième fichier : les profils de
           risque et les statistiques, en six parties** — fait le 19 novembre
           2026. `pr-profils.js` (1 661 lignes) : les profils courants et
           archivés, l'aperçu par domaine, secteur ou organisme, le profil
           individuel, les volets d'un indicateur et d'un groupe comparés aux
           pairs, la jauge, l'écran des statistiques, et l'impression.

           ── Six fichiers, un sas ──

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `profils.ts` | 234 | la page, ses filtres, et les deux barres sélectionnables des statistiques |
           | `profils-indicateur.ts` | 401 | les volets d'un indicateur et d'un groupe, comparés aux pairs du secteur |
           | `profils-apercu.ts` | 429 | l'aperçu par domaine, secteur ou organisme, et le profil individuel |
           | `profils-jauges.ts` | 71 | la jauge demi-cercle et les seuils des trois axes |
           | `statistiques.ts` | 352 | la portée, les tendances, la répartition des risques, les sous-activités |
           | `statistiques-indicateurs.ts` | 283 | l'analyse par indicateur, le graphe des taux, l'assemblage de l'écran, l'impression |

           Sans cycle : la page importe l'aperçu et l'assemblage ; l'aperçu
           importe les jauges ; l'assemblage, les statistiques. Les
           statistiques et la page partagent avec le tableau de bord des états
           posés sur `window` — le graphe des taux, celui des tendances, la vue
           de l'aperçu — : ils sont déclarés une fois, dans `profils.ts`.
           `renderStatistiques`, que le tableau de bord lit, quitte la
           frontière : son définisseur le déclare.

           Ce qui s'écrit autrement et reste le même : les dates comparées et
           soustraites par `getTime` ; `parseInt` d'un nombre écrit
           `parseInt(String(…))`, ce qu'il faisait déjà ; un filtre dont le
           garde de type dit la même vérité que le test ; et, dans deux
           fonctions déclarées que TypeScript ne voit pas protégées par la
           vérification qui les précède, l'évaluation affirmée présente.

           ── La comparaison, dans un navigateur, l'horloge figée ──

           | | |
           |---|---|
           | Scénarios | **159, 0 écart** — la page sous cinq sous-vues et cinq filtres ; le profil individuel sous cinq vues et six filtres, dont un organisme inactif ; les vues et les retours ; les deux barres ; trente-deux volets d'indicateur, dix-huit de groupe ; les jauges sur huit taux ; les statistiques sous six états des tendances et sept du graphe des taux, puis quatre filtres du tableau de bord ; les fabriques une à une ; l'impression, et un départ absent |
           | Côté ancien | aucune exception, journaux et rendus peuplés |
           | Différence déclarée | `APERCU_VUES` et `APERCU_AXES` posés sur `window` — deux `const` lexicales |
           | Mutations | **14, toutes mordantes** — de 1 à 70 écarts. Deux ne mordaient pas d'abord, encore faute de données à la borne. Le seuil « stable » de la tendance d'un groupe (FG) : avec deux ou trois indicateurs, un point de note vaut plus de dix pour cent, et aucun écart ne tombe sous cinq — huit indicateurs de performance le ramènent à 4,17. La fin de période des tendances (FK) : aucune évaluation n'était validée le dernier jour, après minuit |

           | | |
           |---|---|
           | Fichiers convertis | **7 sur 9** — restent la coquille et la fiche d'évaluation |
           | Relevé des gestes | **85 sur 88**, inchangé — les gestes en ligne des profils et des statistiques restent vus ; seules les adresses changent |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `profil-risque` 33, et les deux suites de navigateur par le relevé — toutes vertes |
           | Campagne | n° 47 : **1 899 contrôles, aucun rouge**, sortie 0 |

       5.f.135 [x] **PR en TypeScript, huitième fichier : la fiche
           d'évaluation, en six parties** — fait le 21 novembre 2026.
           `pr-evaluation-fiche.js` (1 787 lignes), le plus gros fichier de
           PR : le contexte de la fiche, son rendu et ses onglets, les
           réunions des évaluateurs et la consolidation, la réunion
           prestataire, la notation et ses totaux vivants, l'enregistrement,
           les comptes rendus imprimés, le circuit de validation, le cycle,
           la réévaluation, le retrait et les classeurs.

           ── Six fichiers, un sas ──

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `fiche-contexte.ts` | 249 | l'évaluation, la portée du compte, les indicateurs, les totaux ; son type, `ContexteFiche`, est **tiré de la fonction** — une seule définition |
           | `fiche-rendu.ts` | 472 | le corps, l'entête, les onglets, la barre d'actions |
           | `fiche-reunions.ts` | 331 | l'ouverture, les réunions et la consolidation, la réunion prestataire, le changement d'onglet |
           | `fiche-notes.ts` | 310 | la notation, les totaux vivants, l'enregistrement et le calcul des résultats |
           | `fiche-comptes-rendus.ts` | 275 | les comptes rendus, leur impression, les commentaires en attente |
           | `fiche-circuit.ts` | 266 | la soumission, les décisions du directeur, le cycle, la réévaluation, le retrait, les classeurs |

           Sans cycle : les réunions importent le contexte et le rendu ; les
           notes, les comptes rendus et le circuit importent ce qu'ils
           appellent, et rien ne les importe en retour. Les formes des réunions
           et de la consolidation complètent `formes.ts`. `openEvalDetail` et
           `_genEsc`, que lisaient déjà les paquets convertis, quittent la
           frontière : leur définisseur les déclare.

           ── Ce qui s'écrit autrement et reste le même ──

           - `setScore` lit l'événement du clic par le nom nu `event`, qui
             est `window.event` : il l'écrit ainsi ;
           - le relais des totaux remet sa valeur telle quelle à
             `textContent`, sans `String()` — un nombre y est converti comme
             avant, un `null` y viderait comme avant ;
           - les fonctions déclarées dans le contexte ne voient pas la
             vérification qui les précède : une `const` non facultative leur
             porte l'évaluation trouvée ;
           - les champs de formulaire passent par un relais qui lève, comme
             l'ancien, si le champ manque.

           ── La comparaison, dans un navigateur, l'horloge figée ──

           | | |
           |---|---|
           | Scénarios | **331, 0 écart** — la fiche sous cinq comptes (validateur, validateur désigné, évaluateur désigné, évaluateur ayant publié, lecteur), sept évaluations et sept onglets ; en lecture seule par le domaine, en consultation, en consolidation active et verrouillée ; le changement d'onglet qui garde la saisie ; la notation par le **vrai clic** sur cinq onglets et par fonction ; les totaux vivants ; six enregistrements, dont une sous-activité incohérente sous un global cohérent ; les réunions, nouvelles, existantes, illisibles, enregistrées avec et sans tour ; la réunion prestataire ; les comptes rendus imprimés ; le circuit entier — douze décisions, huit saisies du cycle, trois réévaluations refusées, le retrait, cinq imports |
           | Côté ancien | aucune exception de page, journaux et rendus peuplés. Le stockage local, qu'une page vierge refuse, est remplacé par un magasin en mémoire **des deux côtés** — sans quoi la fiche aurait levé dès l'ouverture, et la comparaison n'aurait comparé que deux échecs |
           | Surface | **aucune différence** : les trente-sept noms étaient des `function` |
           | Mutations | **18, toutes mordantes** — de 1 à 32 écarts. Cinq ne mordaient pas d'abord, et c'est la leçon de ce fichier : **chacune attendait une donnée ou un geste que mes scénarios n'atteignaient pas**. Aucun compte n'était à la fois désigné et validateur, pour le brouillon privé (GB) ; aucun indicateur n'avait deux notes publiées voisines, pour « à discuter » (GC) ; le cycle tombait juste — 24 × 0,75 —, pour son arrondi (GF) ; l'incohérence globale masquait celle d'une sous-activité (GG) ; et les commentaires étaient derrière leur bouton « Ajouter », que la ronde ne pressait pas (GM). Une donnée chacun, un geste pour le dernier : les cinq mordent |

           ── Trois gardes qui rétrécissaient sans le dire ──

           La suite `profil-risque-navigateur` porte trois gardes de source :
           les comptes-rendus passés par la fenêtre ne reviennent pas et leur
           chemin en ligne demeure ; la page « Plans » ne revient par aucun
           côté ; toute page rendue a un chemin qui l'ouvre. Tous trois
           lisaient « les fichiers de l'écran » dans
           `public/modules/profil_risque/js/` **seul**. Chaque conversion de PR
           leur retirait un fichier, et aucun ne le disait. Mesuré avant cette
           livraison, la fiche convertie : le premier comptait **zéro** appel
           `reunionEvalEditInline(` au lieu de trois — il aurait rougi —, et sa
           moitié « les noms retirés n'apparaissent nulle part » ne regardait
           plus que la coquille ; la facette `_planFilters` et les pages
           ouvrables ne se cherchaient plus dans sept fichiers sur huit.

           Ils lisent désormais les deux côtés — le JavaScript qui reste, le
           TypeScript converti (`sourcesDeLEcran`). Éprouvés sur une copie de
           l'écran où l'on réintroduit chaque faute : un nom retiré qui
           revient, le chemin en ligne qui disparaît, un fichier `plans.ts`,
           un `case 'plans'`, la facette, une page ouvrable de plus — **les
           six mordent**.

           | | |
           |---|---|
           | Fichiers convertis | **8 sur 9** — reste la coquille `pr-shell.js` |
           | Relevé des gestes | **85 sur 88**, inchangé — refigé le 21 novembre : les mêmes noms, en même nombre ; seuls les fichiers et les lignes changent |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `profil-risque` 33, et les deux suites de navigateur par le relevé — toutes vertes |
           | Campagne | n° 48 : **1 899 contrôles, aucun rouge** — 1 670 en un passage ; `surv`, seule tombée, l'a été deux fois hors du code, un port tenu par une autre session puis un navigateur fermé faute de mémoire ; rejouée seule, 229 sur 229 |

       5.f.136 [x] **PR en TypeScript, neuvième et dernier fichier : la
           coquille — PR n'a plus de JavaScript** — fait le 22 novembre 2026.
           `pr-shell.js` (514 lignes) : l'état de l'écran, l'adresse de l'API,
           la table des pages, les privilèges, le chargement, l'aiguillage, le
           thème et la langue, la barre latérale, les fenêtres et les
           accordéons.

           ── Six fichiers, un sas ──

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `adresse.ts` | 10 | `MODULE_API` — que sept modules convertis lisaient par la frontière, et importent désormais |
           | `navigation.ts` | 38 | `NAV_CONFIG`, typée : une page, ses sous-vues, ses restrictions |
           | `droits.ts` | 51 | les deux privilèges, le meilleur privilège, le droit de valider, le rôle M1 |
           | `etat.ts` | 91 | les types de l'état — l'instance regardée, les données, le compte — et l'état initial |
           | `coquille.ts` | 299 | l'initialisation, le chargement, l'aiguillage, le thème, la langue, la barre, le rendu |
           | `fenetres.ts` | 176 | les fenêtres, le panneau latéral, les accordéons, leur défilement gardé |

           La frontière de la cohabitation, `restant.d.ts` (104 lignes),
           **disparaît** : plus rien de PR n'est en JavaScript, plus rien n'est
           déclaré sans être défini. Les modules qui lisaient `MODULE_API`,
           `NAV_CONFIG` ou `PR_PRIV_CONTRIB` par elle les importent.

           ── Ce qui s'écrit autrement et reste le même ──

           - **L'aiguillage appelle par la page, non par l'import.** La page
             enveloppe `window.navigateTo` (`index.html` : elle prévient le
             portail par message). Un appel interne direct contournerait
             l'enveloppe ; l'initialisation et le changement de langue passent
             donc par `requis('navigateTo')`, comme l'ancien passait par le nom
             nu, qui était `window.navigateTo`. De même, chaque page vient de
             son paquet : `content = requis('renderDashboard')();`.
           - **`toggleSidebar` n'est déclaré qu'une fois.** `Window` est une
             seule interface pour tout le projet ; le portail déclare déjà ce
             nom, de même forme. Le déclarer une seconde fois, avec un autre
             modificateur, ne compile pas : le sas le pose sans le redéclarer,
             et le dit.
           - `localStorage.setItem('pr_sidebar', String(…))` : l'ancien passait
             un booléen, que le stockage convertissait ; la chaîne est la même.
           - Sous `exactOptionalPropertyTypes`, l'AAC chargée est portée
             `NonNullable` après sa vérification, comme l'ancien la supposait.

           ── La comparaison, dans un navigateur ──

           | | |
           |---|---|
           | Scénarios | **84, 0 écart** — l'initialisation sous neuf comptes — consultation, évaluateur, contributeur avec et sans domaine, validateur avec et sans, sans compte, rôle M1 vide — et plusieurs accès, les privilèges, le chargement, l'aiguillage, le thème, la langue — y compris un bouton hors de `#app`, que le rendu ne redessine pas —, la barre repliée et mobile, les fenêtres, le panneau, les accordéons et leur défilement gardé |
           | Surface | **une différence, déclarée** : les quatre `const` lexicales — `MODULE_API`, `NAV_CONFIG`, `PR_PRIV_VALIDE`, `PR_PRIV_CONTRIB` — passent sur `window`, selon la règle de PR depuis `PR_VUE_REGIONALE` (n° 5.f.129) : on pose, on ne retire pas en convertissant |
           | Mutations | **29, toutes mordantes** — de 1 à 17 écarts. Cinq ne mordaient pas d'abord. Deux attendaient une donnée : aucun accès ne combinait un validateur et un secteur gestionnaire (D2), aucun objet d'accès n'était dépourvu de `hasAccess` (D3). Un attendait un lieu : tous les boutons de langue étaient dans `#app`, que le rendu redessine — l'oubli de leur mise à jour ne se voyait pas (C14). Deux attendaient une observation plus fine : la taille d'une fenêtre ne se lit que dans sa classe, que le texte ne porte pas (F1) ; la hauteur d'une zone de saisie, à un pixel près, que seule la valeur exacte de `style.height` montre (F8). Les cinq mordent |

           ── Deux gardes qui lisaient le fichier retiré ──

           La suite `profil-risque-navigateur` lit la table des pages et
           l'aiguillage dans les sources : « toute page rendue a un chemin qui
           l'ouvre ». Elle lisait `pr-shell.js`. Elle lit désormais
           `navigation.ts` pour la table, `coquille.ts` pour l'aiguillage, et
           reconnaît la page appelée par son paquet (`requis('renderX')()`) à
           côté de l'appel nu. Sans quoi elle aurait levé faute de fichier —
           ou, pire, trouvé zéro page et rien vérifié.

           | | |
           |---|---|
           | Fichiers convertis | **9 sur 9** — PR n'a plus de JavaScript |
           | Paquet | identique, au code près, au paquet comparé — seuls les chemins en commentaire et la carte des sources diffèrent |
           | Relevé des gestes | **85 sur 88**, inchangé — refigé : les mêmes noms, en même nombre ; les gestes de la coquille changent de fichier et de ligne |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `profil-risque` 33, et les deux suites de navigateur par le relevé — toutes vertes |
           | Campagne | n° 49 : **1 899 contrôles, aucun rouge**, sortie 0 |

       5.f.137 [x] **PR : la façade retirée — soixante-seize noms posés pour
           personne** — fait le 23 novembre 2026.

           Converti, PR posait sur `window` tout ce que ses fichiers y
           portaient : la règle de la conversion — on pose, on ne retire pas
           (n° 5.f.129). Les neuf sas posaient **172 noms**. Pour chacun, on a
           cherché qui le lit sur la page : un gestionnaire en ligne du
           balisage, un autre paquet par `requis('x')` ou `window.x`, le script
           de la page, le socle, le portail, une autre page, le serveur.

           | | |
           |---|---|
           | Posés | 172 |
           | Retirés | **76** — aucun lecteur. Par sas : la fiche 15, les évaluations 18, les profils 14, les Paramètres 10, la coquille 9, le tableau de bord 6, l'instance 2, la bibliothèque 1, les libellés 1 |
           | Gardés | **96** — 95 lus par la page, un, `MODULE_API`, lu par les épreuves sur la page, par son nom |

           ── Ce que la recherche a dû exclure ──

           - **Un nom calculé ne se trouve pas par son texte.** Aucun
             gestionnaire en ligne de PR ne compose son nom
             (`onclick="${…}"`), aucun n'est posé en propriété, et `requis` ne
             reçoit que des noms écrits : la recherche par le texte est
             complète.
           - **Une épreuve qui nomme n'est pas une épreuve qui lit.** Huit noms
             retirés paraissent dans les épreuves : `NAV_CONFIG` et
             `TRANSLATIONS` y sont lus dans les **sources**, les six autres en
             commentaire. Aucun sur la page.
           - **Un homonyme n'est pas un lecteur.** `TRANSLATIONS` paraît hors de
             PR, dans `exec-i18n.js` : c'est la table du module d'exécution,
             sur une autre page, à un autre `window`.
           - **`initProfilRisqueModule` n'a jamais servi.** La page démarre par
             son propre script ; personne ne l'appelle.

           Un défaut de mon outil, vu à la relecture : il gardait un import dès
           que le nom paraissait dans un **commentaire** d'en-tête du sas. Les
           commentaires écartés, les imports devenus inutiles partent.

           | | |
           |---|---|
           | Relevé des gestes | **85 sur 88**, inchangé — les mêmes noms, en même nombre : seule la date du relevé change |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `profil-risque` 33, et les deux suites de navigateur par le relevé — toutes vertes |
           | Campagne | n° 50 : **1 899 contrôles, aucun rouge**, sortie 0 |

       5.f.138 [x] **PR : l'état déclaré en un seul endroit — dix-neuf champs
           dans dix modules, et deux formes qui pouvaient diverger sans
           bruit** — fait le 23 novembre 2026.

           Les formes de l'API sont déclarées une fois depuis le tableau de
           bord (`formes.ts`, n° 5.f.131), et `APP_STATE` depuis la coquille
           (`etat.ts`, n° 5.f.136). Restait l'état des **vues**, que l'écran
           garde sur `window` à côté d'`APP_STATE` : les filtres — que les gestes
           en ligne écrivent, `window._dashFilters.domaine=this.value` —, les
           graphes, la fenêtre, les jetons des chargements.

           | Forme | Déclarée | Par |
           |---|---|---|
           | L'état des vues, 19 champs sur `window` | **dans 10 modules**, 6 par une forme écrite en ligne | la bibliothèque, les évaluations, les fenêtres, la fiche (trois parties), les Paramètres, la nouvelle évaluation, les profils, le tableau de bord |
           | Les filtres du tableau de bord | **2 fois** — complète au tableau de bord, `Partial` d'une **copie** aux statistiques | |
           | Le champ des notes d'un axe (`CleNotes`) | **2 fois** | la fiche, le volet d'un indicateur |
           | Une sous-vue de la navigation | **2 fois** — `SousVueNav`, et une vue réécrite dans une conversion des Paramètres | |
           | Une forme déjà déclarée, redite par une conversion | **6 fois** | les filtres des évaluations (2), des profils (2), des indicateurs, le cache des évaluateurs |

           Chacune l'est désormais **une fois**. L'état des vues vit dans
           `etat.ts`, avec ses neuf formes nommées ; `CleNotes` et
           `EvaluateurPr` — ce que la gestion des droits rend — dans
           `formes.ts`. `etat.ts` porte le **seul** `declare global` des modules
           de PR. Les champs eux-mêmes ne bougent pas : ancien et nouveau les
           lisent par ces noms, et les gestes en ligne les écrivent.

           ── Les conversions ──

           Les sept conversions qui redisaient une forme deviennent des
           assertions de présence (`window._evalFilters!`) : le champ est posé
           juste avant, comme il l'était ; mais l'assertion ne redit pas sa
           forme, et le lecteur suit la déclaration si elle change.

           ── Rien ne change à l'exécution ──

           Les neuf paquets construits avant et après sont **identiques à
           l'octet** : l'étape ne touche que des types.

           ── Contre-tests ──

           Chacun appliqué à l'arbre d'avant et à celui d'après, `tsc` juge.

           | Défaut réintroduit | Avant | Après |
           |---|---|---|
           | CK — le tableau de bord renomme son filtre « prestataire » ; les statistiques le lisent encore | **tsc muet** | tsc refuse |
           | CM — le cache des évaluateurs ne connaît plus « en cours » (`null`) ; le chargement l'y pose encore | **tsc muet** | tsc refuse |
           | CL — les sous-vues nomment leur libellé autrement ; les Paramètres lisent l'ancien nom | tsc refuse | tsc refuse |
           | CN — les filtres des évaluations reçoivent par mégarde la forme des profils | tsc refuse | tsc refuse |

           CK est le cas que l'étape existe pour fermer : la copie des
           statistiques était `Partial`, et un objet qui partage une seule clé
           avec une forme toute facultative s'y affecte sans bruit — le filtre
           renommé, les statistiques auraient cessé de filtrer par organisme,
           en silence. CM : la conversion redisait `null`, et couvrait le
           chargement contre la déclaration. CL et CN sont des **témoins** :
           l'ancienne conversion refusait déjà, `tsc` jugeant les deux formes
           sans rapport ; ils ne départagent rien, et ils le disent — les deux
           premiers départagent.

           ── Où en est PR ──

           | | |
           |---|---|
           | Fichiers convertis | **9 sur 9** ; l'état déclaré en un seul endroit |
           | Façade | retirée (n° 5.f.137) |
           | Relevé des gestes | **85 sur 88**, inchangé — refigé : les mêmes noms, en même nombre ; seules les lignes bougent, les déclarations retirées des modules |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `profil-risque` 33, et les deux suites de navigateur par le relevé — toutes vertes |
           | Campagne | n° 52 : **1 899 contrôles, aucun rouge**, sortie 0 — la n° 51 avait un rouge, le relevé figé resté en arrière quand `pr-gestes` avait cédé sous la pression mémoire pendant le relevé ; refigé seul, puis campagne entière refaite |

       5.f.139 [x] **RAMP : les seize gestes restants couverts avant la
           conversion — 209 sur 209** — fait le 23 novembre 2026.

           RAMP est le prochain écran à convertir, et la règle est de le
           mesurer d'abord, comme PLAN (n° 5.f.99), CARE (n° 5.f.114) et PR
           (n° 5.f.127). Sur 209 noms, seize restaient non exercés, aucun
           indécidable. Les seize sont pressés par une seconde suite,
           `ramp-gestes`, sur le socle commun des suites de module :

           - **les États membres** de la barre régionale : retenir un État le
             marque et filtre ; la remise vide le choix, et son bouton part
             avec lui ;
           - **le partage d'une transmission** validée, dont la lettre est
             partie : sans État, refusé dans la fenêtre avant tout appel ;
             vers deux États, un seul envoi ; rouvert, le formulaire rappelle
             les deux, et le rappel d'un État le lui retire ;
           - **la consultation** depuis « Communication » : l'œil ouvre le
             volet du partage, la lettre partie se déplie avec son texte
             figé et se replie au même geste ;
           - **l'instance regardée** et **la gestion des droits**, avec la
             discipline de SURV, PLAN, CARE et PR ;
           - **les comptes de l'organisme**, en vue Prestataire : la
             recherche, un courriel faux refusé, l'ouverture avec un seul
             droit, l'œil qui refuse un mauvais mot de passe et rend le
             temporaire avec le bon, l'édition, la désactivation, la
             réinitialisation confirmée ; puis le retour en vue AAC.

           La transmission est bâtie par l'API — fiche, soumission,
           validation, lettre à l'Autorité —, puis ouverte **par l'œil de sa
           ligne**, depuis « Traiter Inspections » : c'est le chemin de
           l'agent, et c'est lui qui charge le droit de saisie que le bouton
           de partage lit. La ronde rend ce qu'elle a pris : l'instance
           d'origine, les États rappelés, la vue AAC. Un seul refus est
           déclaré attendu : le 403 du mauvais mot de passe.

           ── Ce que les premières exécutions ont trouvé ──

           Aucun défaut de RAMP : les quatre étaient dans la suite.

           | Rouge | Cause |
           |---|---|
           | Les États membres absents | le harnais regarde le Bénin ; la vue régionale est l'instance **vide**. La ronde y passe, puis rend l'origine |
           | Le bouton de partage absent | la fiche ouverte par l'appel direct ne charge pas le droit de saisie : `peutSaisir` faux, le bouton non posé |
           | L'œil du mot de passe, l'onglet des partages | RAMP écrit l'argument de ses gestes en JSON (`_rArg`) : `rampComOnglet("partages")`, entre guillemets **doubles** ; mes motifs attendaient des simples |

           ── Contre-essais ──

           | | Défaut réintroduit dans RAMP | Rouge |
           |---|---|---|
           | M1 | le partage ne refuse plus un envoi sans État | le refus avant tout appel, et la requête échouée — `POST 400 …/partager` |
           | M2 | la remise des États membres ne vide plus rien | la remise |

           ── Où en est RAMP ──

           | | |
           |---|---|
           | Relevé des gestes | **209 sur 209**, 0 indécidable — 193 avant ; mesuré par **deux** suites, `ramp-navigateur` et `ramp-gestes` |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `profil-risque` 33, `ramp` 305, `ramp-navigateur` 144, `ramp-gestes` 18 — toutes vertes |
           | Campagne | n° 55 : **1 917 contrôles, aucun rouge**, sortie 0. La n° 53 avait deux rouges de tenue de compte, le nombre de suites (35 → 36) et la couverture déclarée de RAMP (193 → 209), corrigés puis `taille` et `unitaires` rejouées. La n° 54 a perdu dix suites de navigateur (« Target closed », délais de protocole), dont six de SURV que rien n'avait touchées, sous la pression mémoire de la machine : refaite sans rien changer |
           | Conversion | à venir : 13 fichiers, ceux sans interface d'abord |

       5.f.140 [x] **RAMP en TypeScript, premier fichier : les libellés** —
           fait le 23 novembre 2026. `ramp-i18n.js` (1 998 lignes) : la table
           des libellés en trois langues, `rt` et `rtn`.

           Il est la seule feuille de RAMP : il ne lit aucun autre fichier de
           l'écran, sauf la langue de son état, et douze le lisent. C'est par
           lui que l'écran commence, comme CARE (n° 5.f.116) et PR
           (n° 5.f.128).

           ── Sept fichiers, un sas ──

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `traductions.fr.ts` | 420 | le volet français : il **définit** les clés. La coquille, les listes, le tableau de bord, les messages, les paramètres |
           | `traductions-fiche.fr.ts` | 289 | sa seconde moitié : le rapport POI, la fiche et son plan d'actions, les statistiques, le générateur de tables |
           | `traductions.en.ts`, `traductions.pt.ts` | 389 chacun | les deux autres volets, typés par le français |
           | `traductions-fiche.en.ts`, `traductions-fiche.pt.ts` | 277 chacun | leurs secondes moitiés, typées par celle du français |
           | `traductions.ts` | 67 | `RAMP_TR`, `rt` et `rtn` |
           | `globales/ramp-i18n.ts` | 37 | le sas : il pose les trois noms sur `window` |

           Les trois volets sont transportés **tels quels**, texte et
           commentaires de section : 639 clés chacun, aucune en double, les
           mêmes dans les trois, aucune valeur vide.

           ── Un volet en deux fichiers ──

           En un seul fichier, chaque volet faisait de 658 à 684 lignes, et
           `taille` l'a refusé : aucun fichier de `frontend/` ne dépasse 600
           lignes, et la règle ne connaît pas d'exception. Ce n'était pas le cas
           de PLAN, de CARE ni de PR, dont les tables sont plus courtes.

           Chaque volet est donc coupé à une frontière de section, « Rapport
           POI ». La seconde moitié est **étalée à la fin** du volet
           (`...FICHE`), et l'ordre des clés reste celui de l'ancienne table :
           le comparateur le lit, et l'étalement mis en tête lui donne 700
           écarts. Elle porte le même nom que le volet entier (`FR`, `EN`,
           `PT`), et c'est voulu : `taille` et `traductions` reconnaissent un
           volet converti à sa constante nommée de la langue. Sous `FR_FICHE`,
           ses 267 clés n'auraient été lues par aucun des deux : le motif
           `\bconst PT\b` ne reconnaît pas `const PT_FICHE`, et le contrôle des
           accents l'aurait lu vide, le défaut qu'il a déjà eu trois fois (n° 5.f.128).

           Le typage tient d'une moitié à l'autre, et cinq contre-essais le
           montrent, tous refusés par `tsc` :

           | | Défaut | Refus |
           |---|---|---|
           | T1 | une clé ôtée de la première moitié anglaise | `TS2741`, propriété manquante |
           | T2 | une clé en trop dans la même | `TS2353`, propriété inconnue |
           | T3 | une clé de la seconde moitié redite dans la première, en portugais | `TS2783`, écrasée par l'étalement |
           | T4 | une clé ôtée de la seconde moitié portugaise | `TS2741` |
           | T5 | une clé en trop dans la seconde moitié anglaise | `TS2353` |

           Le contrôle des accents portugais lit les deux moitiés : « Codigo »
           glissé dans l'une ou l'autre donne un rouge qui la nomme.

           `rt` garde ses règles, que la conversion ne corrige pas :
           - une traduction **vide** compte pour absente (`||`) ;
           - une langue inconnue lit le français ;
           - chaque `{n}` est remplacé à **chaque** occurrence, par
             `split`/`join` : la règle de CARE, l'inverse de celles de PLAN et
             de PR ;
           - l'argument passe tel quel à `join`, et un `undefined` y devient
             donc une virgule, non « undefined ». `String(a)` l'aurait corrigé
             en silence : c'est le troisième mutant.

           ── La langue, lue sur une globale lexicale ──

           L'ancien lisait `RAMP_STATE`, une `const` du premier niveau de
           `ramp-app.js`, que ce fichier **ne pose pas** sur `window`
           (mesuré). CARE avait pu lire `window.MES_STATE`, RAMP ne le peut pas.
           `traductions.ts` déclare donc la globale pour lui seul
           (`declare const RAMP_STATE`) et la lit par son nom. esbuild laisse
           intact un identifiant qu'il ne déclare pas, et la page le résout
           dans la portée globale que partagent les scripts classiques, comme
           l'ancien. C'est la première lecture de ce genre dans `frontend/`.
           Elle disparaîtra quand `ramp-app.js` sera converti et que l'état
           s'importera.

           ── La surface ──

           | Nom | Sur `window` avant ? | Lu par |
           |---|---|---|
           | `rt` | oui | douze fichiers, en identifiant nu |
           | `RAMP_TR` | oui (`Object.assign`) | aucun autre fichier |
           | `rtn` | oui (`Object.assign`) | **personne**, pas même son fichier |

           Les trois sont posés : retirer un nom est l'affaire de la façade,
           à part et mesurée (n° 5.f.125, 5.f.137). `rtn` en sera le premier
           candidat.

           ── La comparaison ──

           | | |
           |---|---|
           | Scénarios comparés | **378 664**, l'ancien fichier contre le paquet construit par `construire.mjs`, en développement et en production (minifié), 189 332 chacun, chacun dans son contexte. Chaque clé, plus `''`, `constructor`, `__proto__`, `toString`, `valueOf`, `hasOwnProperty` et une inconnue, dans onze états (aucun état, `null`, sans langue, `fr`, `en`, `pt`, `''`, une langue inconnue, `constructor`, `__proto__`, `toString`) et quatorze jeux d'arguments piégés (`undefined`, `null`, `$&`, `$1$$`, `{1}` qui en introduit un autre, un objet, un tableau). Aussi : `rt` appelé par son nom nu, `rtn` sur onze nombres, la table valeur par valeur et dans son ordre, son prototype, la langue changée après le chargement, et des traductions **vidées à l'exécution**. **0 écart**, et l'ancien contre lui-même rend 0 aussi |
           | Mutations | **10, toutes détectées**, de 33 à 48 200 écarts : ne remplacer que la première occurrence, `??` au lieu de `||`, `String(a)`, l'anglais par défaut, un accent portugais, `>=` dans le pluriel, `rtn` non posé, deux clés permutées, l'anglais pour une langue inconnue, la seconde moitié étalée en tête. Et les cinq de typage ci-dessus |

           Le deuxième mutant **survivait d'abord** : aucune valeur de la table
           n'est vide, et rien ne distingue alors `||` de `??`. Le comparateur
           vide donc des traductions à l'exécution, dans les deux contextes. Il
           vérifie du même coup que `rt` lit bien la table posée sur `window`,
           et non une copie.

           Seul écart avant cela : le message d'une erreur que les deux
           lèvent, `texte.split is not a function`, devenu `r.split…` une fois
           le paquet minifié (`rt('constructor', x)`, où la table rend une
           fonction). Même erreur, même type : le comparateur en retire
           désormais l'identifiant local.

           ── Ce qui a suivi ──

           - `construire.mjs` construit l'ensemble `ramp` vers
             `public/modules/ramp/app/`, que `.gitignore` et `.dockerignore`
             écartent ;
           - la page charge `app/ramp-i18n.js` à la place de
             `js/ramp-i18n.js`, au même rang, avant `ramp-notif.js` ;
           - `taille` lit la table de RAMP dans `frontend/ramp`, et ses appels
             dans `public/`, comme pour PLAN, CARE et PR ;
           - `traductions` la lit dans `frontend/ramp`, ce que sa table de
             modules prévoyait déjà.

           ── Où en est RAMP ──

           | | |
           |---|---|
           | Fichiers convertis | **1 sur 13** |
           | Relevé des gestes | **209 sur 209**, inchangé : 366 occurrences, 0 indécidable, rejoué sur le paquet converti. `ramp-i18n.js` ne portait aucun geste |
           | Suites | `taille` 76, `unitaires` 182, `frontend` 13, `traductions` 24, `ramp` 305, et `ramp-navigateur` et `ramp-gestes` par le relevé — toutes vertes |
           | Campagne | n° 56 : **1 917 contrôles, aucun rouge**, sortie 0 |

       5.f.141 [x] **RAMP en TypeScript, deuxième fichier : le retour
           d'action — et une liste de réparation que personne ne lisait** —
           fait le 23 novembre 2026. `ramp-notif.js` (10 lignes) :
           `rampToast`, l'appel du panneau du socle.

           ── Deux fichiers ──

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `notification.ts` | 21 | `rampToast` |
           | `globales/ramp-notif.ts` | 28 | le sas : il pose `rampToast` sur `window` |

           `rampToast` est transcrite telle quelle :
           - sans le socle, un avertissement en console et `null`, sans
             exception ;
           - avec lui, exactement deux arguments transmis, jamais la durée ;
           - le socle est lu à l'appel, non au chargement.

           Lue par onze fichiers en identifiant nu, et par la page.

           ── La liste de réparation ──

           La page de RAMP répare une coquille servie depuis le cache du
           navigateur. Elle liste neuf paires (fonction, script), et recharge
           le script dont la fonction manque. Ces chemins ne sont pas des
           balises : ni la construction, qui lit les `<script src>`, ni aucun
           garde ne les lisait.

           L'une nommait `js/ramp-notif.js`. Convertir le fichier sans la
           toucher ne rougissait **rien**, et la page démarrait. Le défaut
           attendait le seul jour où la liste sert : celui où un script
           manque. Elle aurait alors demandé un fichier disparu, et le
           démarrage aurait échoué sur « script manquant », à l'endroit même
           qu'elle devait réparer.

           Trouvé en relisant la page avant de retirer le fichier, non par un
           rouge. Neuf fichiers de RAMP y figurent : chacune des conversions à
           venir l'aurait refait.

           `taille` porte désormais un garde : toute paire nomme un script
           présent sous `public/`, construit ou non, qui porte le nom attendu.

           | Contre-essai | Rouge |
           |---|---|
           | le fichier converti, la paire laissée sur `js/` | `→ /modules/ramp/js/ramp-notif.js : absent` |
           | la paire corrigée, le nom changé (`rampToastX`) | `→ /modules/ramp/app/ramp-notif.js : ne porte pas rampToastX` |

           Le garde coûte 34 lignes à `taille.smoke.js`, qui dépassait alors
           son budget. Relevé à découvert, de 2 473 à 2 602, la raison écrite
           à côté.

           ── La comparaison ──

           | | |
           |---|---|
           | Scénarios comparés | **350** : sept états du socle (absent, une fonction, une qui ne rend rien, une qui lève, un objet, une chaîne, `null`), onze jeux d'arguments, l'appel par le nom nu, l'arité, et le socle posé après le chargement. **0 écart**, paquets de développement et de production |
           | Mutations | **8, toutes détectées**, de 6 à 175 écarts : `undefined` au lieu de `null`, l'avertissement ôté, ses arguments permutés, la durée transmise, la garde par vérité au lieu du type, le socle lu au chargement, `rampToast` non posé, le rendu du socle ignoré. La septième faisait d'abord planter le comparateur, qui lisait l'arité d'un nom absent : il la lit désormais sans lever |

           ── Où en est RAMP ──

           | | |
           |---|---|
           | Fichiers convertis | **2 sur 13** |
           | Relevé des gestes | **209 sur 209**, inchangé, rejoué sur le paquet converti |
           | Suites | `taille` 77, `unitaires` 182, `frontend` 13, `traductions` 24, `ramp` 305, et `ramp-navigateur` et `ramp-gestes` par le relevé — toutes vertes |
           | Campagne | n° 57, menée sur cette étape et la suivante réunies : **1 918 contrôles, aucun rouge** |

       5.f.142 [x] **RAMP en TypeScript, troisième fichier : la barre
           supérieure — et ce que les paquets partagent** — fait le 23
           novembre 2026. `ramp-vues.js` (146 lignes) : la bascule Vue AAC /
           Vue Prestataire, l'instance regardée, l'accès à la Gestion des
           Droits, et la mention de la barre.

           Aucun fichier de RAMP ne le lit : seule la page appelle
           `rampDessinerActions`, à son démarrage et dans sa liste de
           réparation. C'est la feuille la plus nette qui restait.

           ── Trois fichiers ──

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `partage.ts` | 89 | ce que les paquets de RAMP lisent sur la page : l'état, `rt`, `rampToast`, `rampApi` |
           | `vues.ts` | 155 | les sept noms de la barre, transcrits à la lettre |
           | `globales/ramp-vues.ts` | 54 | le sas : cinq noms posés, et l'inscription au chargement du document |

           **`partage.ts`** est celui de PR (n° 5.f.129), pour la même raison.
           Un paquet qui importerait `traductions.ts` emporterait sa propre
           copie des 639 clés. Celui de la barre lit donc `rt` sur `window`,
           au moment de l'appel, comme l'ancien la lisait par son nom : 5,8 Ko,
           contre 91,8 Ko pour celui des libellés. Il y ajoute l'état, lu par
           son nom (n° 5.f.140), avec le type de ce que ces fichiers en lisent
           et rien de plus.

           ── La surface ──

           | Nom | Sur `window` avant ? | Lu par |
           |---|---|---|
           | `rampDessinerActions` | oui | la page |
           | `rampAppliquerVue`, `rampAppliquerInstance`, `rampNomPrestataireCourant`, `rampDessinerMention` | oui | personne hors du fichier |
           | `RAMP_VUES`, `RAMP_DROITS_ICON`, `rampPeutGererDroits` | **non** : `const` lexicales | personne |

           Les cinq fonctions sont posées. Les trois `const` quittent la portée
           globale, où personne ne les lisait : la recherche a porté sur
           `public/`, `frontend/`, `tests/`, `scripts/` et `src/`. C'est la
           différence déclarée.

           La page nomme le fichier **deux fois**, la balise et la liste de
           réparation ; les deux sont passées à `app/`. Le garde posé au
           numéro précédent le vérifie.

           Une seule réécriture que `tsc` impose : `(e && e.message)` rend `e`
           lui-même quand il est faux, ce que le typeur refuse comme message.
           La lecture rend `undefined` à la place. Devant le `||` qui suit,
           c'est le même repli : le comparateur passe des refus `null`, une
           chaîne, une erreur sans message.

           ── La comparaison ──

           | | |
           |---|---|
           | Scénarios comparés | **50 684**, 25 342 par paquet, développement et production. Treize états de vue (aucun, vide, Prestataire subie par son nom, ses exploitants ou sa liste, AAC avec droits, bascule disponible…), huit états d'instance, cinq issues de la requête (acceptée, refusée avec ou sans message, refusée par une chaîne, par `null`), la barre et sa mention présentes ou non, l'état absent ou `null`. Pour chacun : le dessin de la barre, chacune de ses actions pressée avec sept valeurs, chaque fonction appelée directement, et le chargement du document selon six formes de `RAMP_BOOT`. Sont comparés les requêtes, leurs corps, les retours d'action, les rechargements, les navigations, les minuteurs et les rejets non traités. **0 écart**, et l'ancien contre lui-même rend 0 aussi |
           | Mutations | **15, toutes détectées**, de 2 à 7 804 écarts : la même vue refusée même avec un prestataire, le même prestataire accepté, le corps toujours complet, le rechargement ôté, le message et son repli inversés, la locale avant la courante, l'accès aux droits ôté, le délai du minuteur, `rampDessinerActions` non posé, le libellé d'un prestataire, l'état actif inversé, l'instance vide comparée sans repli, le séparateur des exploitants, la mention d'un compte qui bascule, le `catch` du démarrage ôté |

           Deux mutants n'avaient d'abord rien dit, faute d'avoir été mesurés.
           Le cinquième était écrit pour le `sed` de GNU, que macOS ignore sans
           erreur. Le quinzième faisait planter le comparateur, son rejet non
           traité tuant le processus. Le comparateur compte désormais les
           rejets non traités comme des écarts : l'ancien n'en laisse aucun.

           ── Une épreuve qui lisait l'ancien fichier ──

           `unitaires` exécutait `js/ramp-vues.js` dans une portée de papier
           pour vérifier ce que la barre nomme, selon quatre profils. Retiré,
           le fichier l'a fait tomber en exception, `ENOENT`. Elle lit
           désormais le paquet construit, celui que la page charge. Un paquet
           pose ses noms sur `window` et y lit ceux des autres scripts : la
           portée de papier devient sa propre `window`, comme une page l'est.

           Contre-essai : la locale lue avant l'instance courante, et « un
           compte d'un autre État lit le sien » rougit.

           ── Où en est RAMP ──

           | | |
           |---|---|
           | Fichiers convertis | **3 sur 13** |
           | Relevé des gestes | **209 sur 209**, refigé : les quatre gestes de la barre passent de `js/ramp-vues.js` à `frontend/ramp/vues.ts`, mêmes noms, même nombre. L'un change de source, `rampAppliquerVue(k as string)` |
           | Suites | `taille` 77, `unitaires` 182, `frontend` 13, `traductions` 24, `ramp` 305, et `ramp-navigateur` et `ramp-gestes` par le relevé — toutes vertes |
           | Campagne | n° 57 : **1 918 contrôles, aucun rouge**, sur les n° 5.f.141 et 5.f.142 réunis |

       5.f.143 [x] **RAMP en TypeScript, quatrième fichier : le partage d'une
           transmission — et deux arguments de trop** — fait le 24 novembre
           2026. `ramp-poi-partage.js` (151 lignes) : le formulaire qui met
           une fiche transmise à la disposition d'autres États membres,
           rappelle ce qui est déjà parti, et permet de revenir sur un envoi.

           Seul `ramp-poi.js` le lit, par le bouton de la fiche ; la page le
           nomme dans sa liste de réparation, que le garde du n° 5.f.141
           vérifie.

           ── Trois fichiers ──

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `poi-partage.ts` | 165 | les quatre fonctions, transcrites à la lettre, le HTML au caractère près |
           | `globales/ramp-poi-partage.ts` | 34 | le sas : quatre noms posés |
           | `partage.ts` | 89 → 160 | ce que ce fichier lit d'autres scripts, ajouté |

           ── Ce qu'il lit ailleurs ──

           | Nom | Défini par | Lu |
           |---|---|---|
           | `_rEsc`, `rampAfficherModal`, `rampFermerModal` | `ramp-app.js`, `ramp-apercu.js` : des `function` | sur `window`, à l'appel |
           | `_rAttr`, `_rArg`, `RAMP_ICONS` | `ramp-app.js` : des `const` | par leur nom |
           | `rampPoiQuand` | `ramp-poi.js` : une `const` | par leur nom |
           | `RAMP_COM` | `ramp-communication.js` : une `const`, chargée **après** | par son nom, derrière le même `typeof` |

           Les quatre `const` sont aussi publiées sur `window`, mais à la fin
           de leur fichier, et `ramp-communication.js` se charge après celui-ci.
           Les lire par leur nom, comme l'ancien, est la seule lecture qui ne
           dépende pas de l'ordre des balises.

           ── Deux arguments de trop ──

           La première comparaison a rendu **32 972 écarts**, tous de la même
           forme : `rampApi('/requetes')` arrivait avec deux arguments, le
           second `undefined`. Le relais de `partage.ts` écrivait
           `requis('rampApi')(chemin, options)`, et transmettait donc toujours
           deux valeurs ; `rampToast` de même. Une fois corrigés, il en restait
           11 960, `rampPoiQuand` relayé de la même façon.

           Sans effet sur la page aujourd'hui : `rampApi` et le socle
           traitent un `undefined` comme une absence. Mais un relais qui
           change l'arité n'est plus transparent, et une fonction qui lit
           `arguments.length` le verrait. Les trois relais transmettent
           désormais les arguments reçus, et eux seuls.

           La barre (n° 5.f.142) emprunte les mêmes relais : son comparateur,
           rejoué sur les paquets reconstruits, rend toujours **0 écart sur
           50 684**. Ses appels passaient déjà deux arguments.

           ── La comparaison ──

           | | |
           |---|---|
           | Scénarios comparés | **71 602**, 35 801 par paquet, développement et production. La page est de papier : `document` répond à ce que le fichier lui demande, et sa modale contient ce que `rampAfficherModal` y a écrit — le redessin à l'arrivée des États se juge donc sur le HTML réel. Six fiches, six états des partages déjà faits, quatre états du menu Communication (absent compris), sept issues de la requête (acceptée, vide, `null`, refusée avec ou sans message, par une chaîne, par `null`), trois états de la modale, la zone d'erreur présente ou non ; pour l'envoi, six jeux de cases (cochées, grisées) et trois jeux d'États cochés ; l'état absent. Sont comparés les requêtes et leur arité, le HTML entier, les messages d'erreur, les retours d'action, l'état et `RAMP_COM` après coup. **0 écart**, et l'ancien contre lui-même rend 0 aussi |
           | Mutations | **18, toutes détectées**, de 168 à 16 416 écarts : la lettre non partie comptée, la longueur des États ignorée, le redessin sans modale, le cache des partages d'une autre fiche, la case inversée, les pièces à zéro, le séparateur, le bouton de rappel sur tout partage, le cache gardé après un rappel, le message du serveur ignoré, une case grisée comptée, l'État requis ôté, la modale restée ouverte, `rampPoiPartager` non posé, un refus `null` qui ne lève plus, l'auteur passé à la date, le `typeof` de `RAMP_COM` ôté, le texte échappé comme un attribut |

           Le comparateur avait d'abord rendu **rien du tout**, sans erreur :
           une requête bornée ne se résolvait jamais, la boucle d'événements
           de Node se vidait, et le processus sortait à 0. Il garde désormais
           la boucle ouverte jusqu'au compte. Le quinzième mutant tient la
           lettre de l'ancien : `e.message` sans garde, si bien qu'un refus
           `null` lève dans le `catch` — ici comme là.

           ── Où en est RAMP ──

           | | |
           |---|---|
           | Fichiers convertis | **4 sur 13** |
           | Relevé des gestes | **209 sur 209**, refigé : les six gestes de la modale passent de `js/ramp-poi-partage.js` à `frontend/ramp/poi-partage.ts`, mêmes noms, même nombre. L'un change de source, `_rArg` devenu `arg` |
           | Suites | `taille` 77, `unitaires` 182, `frontend` 13, `traductions` 24, `ramp` 305, et `ramp-navigateur` et `ramp-gestes` par le relevé — toutes vertes |
           | Campagne | n° 58 : **1 918 contrôles, aucun rouge** |

       5.f.144 [x] **RAMP en TypeScript, cinquième fichier : les comptes de
           l'organisme — et un treizième nom qu'aucune liste ne portait** —
           fait le 24 novembre 2026. `ramp-utilisateurs.js` (308 lignes) :
           l'écran « Mes Utilisateurs » de la vue Prestataire, où l'exploitant
           crée ses comptes, leur confie des droits, réinitialise un mot de
           passe, le révèle sur preuve d'identité, et désactive.

           `ramp-app.js` le lit par l'aiguillage et la barre
           (`rampRenderMesUtilisateurs`, `rampPeutGererComptes`) ; la page le
           nomme dans sa liste de réparation, que le garde du n° 5.f.141
           vérifie.

           ── Trois fichiers ──

           | Fichier | Lignes | Ce qu'il porte |
           |---|---|---|
           | `utilisateurs.ts` | 350 | les quatorze fonctions et l'état de l'écran, transcrits à la lettre, le HTML au caractère près |
           | `globales/ramp-utilisateurs.ts` | 53 | le sas : treize noms posés |
           | `partage.ts` | 160 → 183 | quatre relais de plus |

           ── Ce qu'il lit ailleurs, en plus ──

           | Nom | Défini par | Lu |
           |---|---|---|
           | `rampRenderPage` | `ramp-app.js` : une `function` | sur `window`, à l'appel |
           | `oasisConfirmer` | le socle (`oasis-toast`) | sur `window`, à l'appel, les arguments reçus et eux seuls |
           | `_rNorm`, `rampVuePrestataire` | `ramp-app.js` : des `const` | par leur nom |

           `EtatRamp` gagne les deux champs que l'écran lit du compte,
           `adminPrestataire` et `droitsPrestataire`.

           ── Un treizième nom ──

           L'`Object.assign` de l'ancien posait douze noms. La première
           comparaison en a trouvé un treizième sur `window` :
           `rampMesUtilisateursFiltres`, une `function` du premier niveau,
           donc posée par sa seule déclaration. Personne ne la lit ; le sas la
           pose quand même, comme l'ancien, et le retrait de la façade
           viendra après la conversion, comme pour PLAN, CARE et PR. Les deux
           `const` du fichier, `rampLibelleRole` et `rampLibelleDroit`,
           n'étaient pas sur `window`, et ne le sont pas.

           `rampPeutGererComptes` rend ce que rendait l'ancien, non un
           booléen : `adminPrestataire` lui-même quand il est vrai. Un `!!`
           posé par réflexe l'aurait changé ; le troisième mutant le tient.

           ── La comparaison ──

           | | |
           |---|---|
           | Scénarios comparés | **12 376**, 6 188 par paquet, développement et production. La page est de papier, et ses minuteries ne partent pas seules : elles s'inscrivent avec leur délai, le comparateur les fait partir, puis compare ce qu'elles ont laissé — le chargement à l'arrivée sur l'écran, le focus du champ de preuve, le mot de passe masqué au bout de dix secondes. Huit états du compte (vue AAC, Prestataire, administrateur vrai ou `'oui'`, droit confié ou non), sept états de l'écran (vide, garni, sans rôles ni droits, recherche, chargement en cours, déjà demandé, recherche à échapper), sept issues de la requête, le corps de la table présent ou non ; pour l'enregistrement, huit jeux de champs, trois de droits cochés, quatre identifiants ; cinq réponses de la confirmation, dont un refus ; trois mots de passe saisis et trois jeux d'éléments à démasquer ; l'état absent. Sont comparés le résultat, les requêtes et leur arité, chaque élément lu et chaque propriété posée, les retours d'action, les confirmations, les minuteries, l'état de l'écran et celui de la page après coup. **0 écart**, et l'ancien contre lui-même rend 0 aussi |
           | Mutations | **28, toutes détectées**, de 1 à 946 écarts : l'administrateur ignoré, la clé du droit, le `!!`, la demande répétée, le délai du chargement, sa garde, la liste gardée en erreur, le redessin oublié, le prénom hors de la recherche, « tous les droits » quand il n'y en a aucun, l'opacité d'un compte inactif, un `actif` à `0` lu faux, le rôle par défaut, les droits cochés d'un compte neuf, l'adresse validée plus lâchement, le nom non rogné, le statut lu à l'envers, la modale restée ouverte, l'identifiant non encodé, la confirmation ignorée, le délai du focus, le secret resté affiché, un mot de passe vide envoyé, le message du serveur gardé, le treizième nom non posé, la recherche normalisée sur place, l'arité de la confirmation, le secret jamais montré |

           Le quinzième mutant a d'abord **survécu** : aucune adresse du
           comparateur ne séparait les deux expressions — toutes les adresses
           refusées l'étaient aussi par la plus lâche. Deux ont été ajoutées,
           `a@b` et `a@b@c.d` ; il rend désormais 336 écarts, et la
           comparaison est restée à 0.

           ── Où en est RAMP ──

           | | |
           |---|---|
           | Fichiers convertis | **5 sur 13** |
           | Relevé des gestes | **209 sur 209**, refigé : les seize occurrences de l'écran passent de `js/ramp-utilisateurs.js` à `frontend/ramp/utilisateurs.ts`, mêmes noms, même nombre ; six changent de source, `_rArg` devenu `arg` |
           | Suites | `taille` 77, `unitaires` 182, `frontend` 13, `traductions` 24, `ramp` 305, et `ramp-navigateur` et `ramp-gestes` par le relevé — toutes vertes |
           | Campagne | n° 60 : **1 918 contrôles, aucun rouge**. La n° 59 avait rendu deux rouges hors de RAMP — `mesures-gestes` (« Target closed ») et `pr-gestes` (délai du protocole du navigateur) —, verts relancés seuls (21/21, 14/14) ; elle n'a pas compté |
