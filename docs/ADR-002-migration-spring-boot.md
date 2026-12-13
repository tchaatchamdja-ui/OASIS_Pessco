# ADR-002 : Réécriture du socle en Java 21 / Spring Boot, puis bascule PostgreSQL

**Statut :** **Accepté** — 26 septembre 2026
**Décideurs :** maîtrise d'ouvrage OASIS (arbitrage n° 1 de [PLAN-CONFORMITE.md](PLAN-CONFORMITE.md))
**Remplace :** la question laissée ouverte par [ADR-001](ADR-001-magasin-de-donnees.md), rouvert le 26 septembre
**Fonde :** [fiche technique URSAC/GT2](CONFORMITE-FICHE-TECHNIQUE.md) du 2 août 2026, §3.2

---

## Contexte

La fiche technique prescrit un **backend API REST en Java 21 / Spring Boot** et **PostgreSQL 16**.
Le livré est en Node/Express sur un magasin de fichiers JSON. Sur les dix couches techniques du
§3.2, une seule est conforme ; ces deux lignes-là sont les plus visibles de l'écart.

ADR-001 avait différé PostgreSQL, au motif que la réplication n'était pas spécifiée. **Elle
l'était** — §3.3 de la fiche, sept semaines plus tôt. Cet ADR est donc caduc, et la question
revient entière.

### Le fait qui décide

**La question « Java » et la question « PostgreSQL » n'en font qu'une.**

ADR-001 mesure précisément ce qui bloque PostgreSQL : `store.load()` et `store.save()` sont
**synchrones**, aucun client PostgreSQL ne l'est, et **450 accès** en dépendent — dont 381 dans
les modules. Un `await` oublié y rend une promesse là où un tableau est attendu, sans erreur ni
trace, sur des actes de surveillance.

**En Java, ce problème n'existe pas.** JDBC et JPA sont bloquants par conception, sur un pool de
threads. La conversion asynchrone — le poste de risque le plus élevé du chemin Node —
**disparaît**.

| | Chemin A : PostgreSQL en Node | Chemin B : Spring Boot puis PostgreSQL |
|---|---|---|
| Durée | 3 à 6 semaines + stabilisation | 4 à 7 mois (1 dév.), 3 à 4 (2 dév.) |
| Risque | **Élevé** — 450 accès, échec silencieux | Maîtrisé — le compilateur et 621 contrôles |
| Ferme dans la fiche | 1 couche | **2 couches + les 5 atouts du §4** |
| Transactions | Non | Oui (`@Transactional`) |
| Typage | Non | Oui |
| Maintenance par les AAC | Node | **Java — ce qu'elles recrutent** |

Le coût marginal de B sur A est bien plus faible qu'il n'y paraît, **parce que A est de toute
façon dû**, et que A est le chemin risqué.

---

## Décision

**Réécrire le socle et les modules en Java 21 / Spring Boot, module par module, par
étranglement progressif — puis basculer sur PostgreSQL 16, ce que la réécriture rend presque
gratuit.**

Le front n'est pas touché : 62 979 lignes de JavaScript sans cadre parlent au serveur par
`/api/…` et ne verront rien, tant que le contrat REST est tenu. **React + TypeScript, que la
fiche prescrit au §3.2, n'entre pas dans cette décision** — c'est une réécriture de 63 000
lignes sans gain fonctionnel, et le mode dégradé livré en vague 3 ne l'exige pas.

---

## Ce qui rend cette migration praticable

**Le cahier de recette existe déjà.** Sur 734 contrôles, **621 passent par HTTP avec session**
et n'appellent aucune fonction interne : 604 des suites métier, 17 du parcours navigateur. Ils
se rejouent tels quels contre le backend Java et disent, route par route, si le contrat est
tenu. La plupart des migrations n'ont pas cela.

**Le schéma cible est écrit et éprouvé.** `src/store_pg.js` et `scripts/migrer-pg.js` ont repris
les données réelles — 14 collections, 3 203 entrées de journal, chaîne vérifiée après reprise.

**Les modules sont cloisonnés par préfixe d'API** (`/api/m/ramp/…`), ce qui permet de remplacer
un module sans toucher aux autres.

---

## Les cinq points durs, et leur parade

### 1. La chaîne SHA-256 du journal d'audit — le risque n° 1

Une sérialisation qui diffère d'un espace, d'un ordre de clés ou d'un échappement fait déclarer
**faux tout l'historique** par `verifyChain()`. La garantie du §F.3 tombe, et elle tombe sur les
données existantes.

Le piège n'est pas théorique. `JSON.stringify` de JavaScript place **les clés entières devant,
triées numériquement** : `{b, 10, a, 2, 1}` se sérialise `{"1","2","10","b","a"}`. Un
`LinkedHashMap` Java rendrait l'ordre d'insertion, et romprait la chaîne.

**Parade — sceller, ancrer, repartir.** À l'instant où le rédacteur d'un journal change, ce
journal est vérifié une dernière fois sous Node, son empreinte finale est consignée comme
**ancre**, et Java repart de cette ancre avec une forme canonique déclarée
(**RFC 8785 / JSON Canonicalization Scheme**, pour laquelle il existe des bibliothèques Java).
L'historique reste vérifiable par l'outil Node, archivé avec lui.

Cette règle s'applique **par journal**, à la date où son rédacteur change — jamais deux
rédacteurs sur une même chaîne.

*Pourquoi pas reproduire la sémantique JavaScript en Java ?* C'est faisable, et les vecteurs
ci-dessous le rendraient même testable. Mais ce serait une contrainte permanente sur un système
qui vivra des années : chaque nouvel objet de détail devrait se sérialiser comme le ferait
JavaScript. Le sceau coûte une ligne d'explication à un auditeur ; l'autre coûte une vigilance
sans fin.

### 2. scrypt — la panne qui ne dit rien

`crypto.scryptSync(password, salt, 64)`, paramètres par défaut de Node : **N=16384, r=8, p=1**.
Et le piège : Node reçoit le sel **en chaîne** et l'encode en UTF-8 — les octets salés sont les
**32 caractères ASCII de l'hexadécimal**, non les 16 octets qu'il représente. Une implémentation
qui décode l'hexadécimal produit un tout autre condensé, et **refuse tout le monde**, sans un
message d'erreur.

**Parade — les vecteurs de conformité**, décrits ci-dessous.

### 3. Puppeteer / Chromium pour le rendu PDF

Aucun équivalent Java. Deux voies : garder un micro-service Node pour le seul rendu, ou refaire
les gabarits sur un moteur Java. **Recommandé : garder le micro-service** — il est isolé
(`src/pdf.js`), il fonctionne, et le réécrire n'apporte rien à la conformité.

### 4. Les classeurs tableur

Apache POI est solide et couvre le besoin, mais les classeurs stylés (`xlsx-js-style`) sont à
réécrire. Six fichiers concernés. Sans difficulté, mais sans raccourci.

### 5. Manifestes de module et bus de services

`module_loader.js` découvre les modules à chaud. En Spring, ce sont des `@Configuration` et le
contexte d'application — plus rigide, plus solide. **À repenser, non à traduire.**

---

## Les vecteurs de conformité — la recette d'entrée du Java

Les deux premiers points durs sont désormais **figés en contrat vérifiable** :

- `scripts/vecteurs-conformite.js` — produit et vérifie les vecteurs
- `tests/conformite/vecteurs.json` — les paramètres, les règles de sérialisation, et des cas
  choisis pour ce qu'ils cassent : accents, barre oblique non échappée, caractère hors du plan
  multilingue de base, **ordre des clés entières**, guillemets et commandes

Trois contrôles de la suite « unitaires » les tiennent : que les vecteurs décrivent bien le
calcul, et que **le code en service** produise bien ce qu'ils annoncent. Contre-éprouvés — un
séparateur changé d'un caractère, un sel décodé au lieu d'être pris tel quel : les deux
tombent.

**Le jour où le Java existe, il doit satisfaire ces vecteurs avant d'écrire une seule ligne de
route.** Ils ont été écrits avant lui, et c'est leur raison d'être.

---

## Le séquencement

*Revu le 28 septembre 2026 par le jalon n° 7 : le magasin passe en tête. La séquence
ci-dessous supposait des modules indépendants ; le jalon n° 6 a montré qu'ils partagent un
noyau et un magasin sans verrou, et qu'un seul runtime peut donc écrire.*

Étranglement progressif, une passerelle en tête qui route par préfixe. **Du plus petit au plus
gros**, pour que les erreurs se paient sur les petits :

| Ordre | Module | Contrôles qui le gardent |
|---|---|---|
| **0** | **Le magasin — bascule sur PostgreSQL** | 12 (suite « magasin-pg ») |
| 1 | DROITS | 20 |
| 2 | PR — Profils de Risque | 23 |
| 3 | PLAN — Plans de Surveillance | 53 |
| 4 | CARE — Mesures d'Application | 62 |
| 5 | SURV — Exécution de la Surveillance | 103 |
| 6 | RAMP — Inspections sur aire de trafic | 299 |
| 7 | **Le socle** (authentification, comptes, référentiels, audit) | 59 + 17 |

À chaque étape, la suite du module doit passer **contre le Java** avant que la route ne bascule.
L'application reste servie sans interruption.

~~PostgreSQL entre au moment du socle, ou plus tôt si un module migré en a besoin : en Java,
c'est une dépendance, non un chantier.~~ — **faux, et corrigé par le jalon n° 7.** PostgreSQL
est une dépendance en Java ; il est un chantier en Node, où 450 appels synchrones deviennent
asynchrones et où le geste lire-modifier-réécrire perd la garantie que lui donnait justement
d'être synchrone. Le magasin passe donc en tête, et non au moment du socle.

---

## Conséquences

**Ce qui devient plus facile**
- Transactions sur plusieurs entités — aujourd'hui inexistantes, et c'est le manque que l'on
  défendrait le moins devant un auditeur.
- Vérification à la compilation sur 18 000 lignes qui n'en ont aucune.
- Row-Level Security, `pgcrypto`, réplication logique native : les cinq atouts du §4.
- **Maintenance par les équipes des AAC**, qui recrutent en Java. C'est probablement la vraie
  raison d'être de la prescription.

**Ce qui devient plus difficile**
- Deux runtimes cohabitent pendant plusieurs mois : deux déploiements, deux jeux de journaux,
  une passerelle à tenir.
- Le rendu PDF reste en Node — une dépendance de plus à exploiter.
- ~~Le front reste en JavaScript sans cadre : l'écart au §3.2 sur le frontend demeure, et doit
  être assumé par écrit auprès du GT2.~~ — **renversé par [ADR-003](ADR-003-cadre-du-frontend.md)
  le 3 octobre 2026**, qui a mesuré ce que la réécriture coûte au lieu de l'estimer, et décidé
  de la mener module par module. Le socle commun et DROITS sont convertis. Les deux phrases
  ci-dessus décrivent l'état du 26 septembre ; elles restent lisibles, barrées — un ADR
  enregistre une décision à une date, il ne se réécrit pas.

**Ce qu'il faudra revoir**
- ~~Si le GT2 exige aussi React + TypeScript : c'est un second chantier, de même ampleur, et il
  doit faire l'objet de son propre ADR.~~ **Fait** : exigé, et tranché par
  [ADR-003](ADR-003-cadre-du-frontend.md) le 3 octobre 2026 — React + TypeScript, module par
  module. Les deux chantiers restent séparés par le contrat REST et n'ont pas à se croiser.
- Si un module migré devait écrire dans un journal encore tenu par Node : **interdit** — voir la
  règle du sceau ci-dessus.

---

## Suites

1. [x] **Figer les contrats d'octets** — fait : `scripts/vecteurs-conformite.js`,
       `tests/conformite/vecteurs.json`, trois contrôles, contre-éprouvés.
2. [x] **Éprouver les vecteurs en Java** — **fait le 26 septembre 2026**
       ([`conformite-java/`](../conformite-java/README.md)). JDK 21, Bouncy Castle 1.78.1,
       Jackson pour la seule lecture ; quatre tests, zéro échec, contre-éprouvés tous les deux.

       > **Les deux contrats se reproduisent.** Conséquence directe pour le plan :
       > **aucune réinitialisation générale des mots de passe n'est nécessaire**, et la chaîne
       > d'audit existante reste reproductible — le sceau recommandé ci-dessus devient un
       > choix d'ingénierie, non une contrainte subie.

       Les deux moitiés — vecteurs à jour côté Node, contrats satisfaits côté Java — tournent
       en intégration continue.
3. [x] **Choisir l'outil de construction et la disposition du dépôt** — **acté le 6 octobre
       2026** : **Maven**, en monodépôt.

       Le jalon n° 2 avait tranché par l'usage, et la formalité restait due « avant d'engager
       le module DROITS ». Or le jalon n° 6 a migré DROITS le 26 septembre, et les jalons
       n° 10 à 13 tout le socle : la condition a été franchie sans que personne la relise, et
       l'on a bâti six mois sur un choix marqué « à confirmer ».

       Il n'y a donc rien à arbitrer — il y a à **enregistrer ce qui est en place**, et à dire
       ce qu'il coûterait d'en changer :

       | | |
       |---|---|
       | Outil | Maven. `conformite-java/pom.xml`, `backend-java/pom.xml` |
       | Disposition | Monodépôt : le Java à côté du Node, dans le même arbre |
       | Ce que la disposition rend possible | Les vecteurs de conformité et la passerelle lisent les **mêmes fichiers** que Node. Deux dépôts auraient exigé de les publier, donc de les figer, donc de les voir diverger entre deux publications |
       | Ce qu'elle coûte | Une construction Java à chaque clone, et un `.gitignore` qui doit connaître `target/` |

       Ce qui ferait rouvrir : un besoin de publier le socle Java comme artefact consommé
       ailleurs — c'est le seul cas où le monodépôt gêne.
5. [x] **Rendre la suite de fumée exécutable contre une adresse** — **fait le 26 septembre
       2026**. `OASIS_SMOKE_BASE=http://… npm run smoke -- <suite>` : le harnais ne démarre
       alors rien et s'adresse à ce qui écoute là.

       | Suite | Contre une adresse | Hors de portée |
       |---|---|---|
       | socle | 56 | 3 |
       | droits | 20 | — |
       | profil-risque | 22 | 1 |
       | planification | 50 | 3 |
       | execution (SURV) | 103 | — |
       | mesures (CARE) | 62 | — |
       | ramp | 294 | 5 |
       | parcours (navigateur) | 25 | — |
       | **Total** | **632** | **12** |

       Les 12 hors de portée lisent le disque du serveur — le reste d'un enregistrement
       effacé, un fichier de preuve. Ils ne sont ni réussis ni échoués : ils sont **déclarés**,
       et le bilan les compte à part. Les passer silencieusement gonflerait le vert d'une
       assurance qu'on n'a pas.

       Deux contrôles ont même gagné à la manœuvre : les partages et les écarts se lisent
       désormais par leur route plutôt que par le fichier — ce qui éprouve la route au passage.

       **La cible doit repartir des fixtures à chaque exécution**, et ne sert qu'une suite à la
       fois : `scripts/cible-essai.sh`. Sans cela, le second passage échoue sur un jeu de
       données déjà consommé, et l'on croit à une régression.
4. [x] **Monter la passerelle** — faite : `scripts/passerelle.js`. Une liste d'autorisation,
       encore : elle nomme ce qui est migré, et tout le reste va au Node par défaut. L'en-tête
       `X-OASIS-Servi-Par` dit qui a répondu — sans lui, un vert ne prouverait rien.

6. [x] **Migrer DROITS et mesurer le coût réel** — **fait le 26 septembre 2026**
       ([`backend-java/`](../backend-java/README.md)). Huit routes de lecture, **14 réponses
       sur 14 identiques à l'octet** à celles de Node sur les données réelles, **1 582 maillons
       SHA-256 revérifiés**, et **20/20 contrôles** à travers la passerelle. ~700 lignes de
       Java pour ~180 lignes de Node.

       > **Quatre constats qui changent la suite de cet ADR.**
       >
       > **1. DROITS n'est pas un module, c'est le noyau.** Son manifeste déclare
       > `provides: []` / `requires: []`, mais **dix-sept fichiers** du socle l'interrogent
       > pour décider ce qu'un compte peut faire dans chacun des six modules. Le couplage
       > passe par le code, non par le bus de services.
       >
       > **2. L'écriture ne peut pas basculer avant le magasin partagé.** Lire depuis Java
       > est sans danger — `store.save` écrit par renommage atomique. Écrire ne l'est pas :
       > deux écrivains se perdent l'un l'autre, et le verrou ne voit même pas le second.
       > `PUT …/users/:username` rend donc un 501 explicite et reste routé vers Node.
       >
       > **3. La session ne se rafraîchit pas depuis Java**, pour la même raison. Sans
       > conséquence tant que le portail reste servi par Node ; bloquant dès qu'un écran
       > entier passera à Java.
       >
       > **4. Ces vecteurs étaient incomplets.** La chaîne des modules scelle **six** champs,
       > non quatre. Une réécriture fiée au seul contrat du socle aurait rompu 1 582 entrées
       > en croyant avoir tout éprouvé. Corrigé — mais c'est la deuxième fois que ce chantier
       > révèle un trou dans ses propres garde-fous.

7. [x] **Trancher le séquencement, à la lumière du jalon n° 6** — **tranché le 28 septembre
       2026 : le magasin d'abord.** La séquence retenue plus haut — modules du plus petit au
       plus gros, socle en dernier — supposait des modules indépendants. Ils ne le sont pas :
       ils partagent un noyau et un magasin sans verrou. Tant que ce magasin est un répertoire
       de fichiers, **un seul runtime peut écrire**, et la migration ne peut avancer qu'en
       lecture.

       Deux voies étaient ouvertes : **(a)** migrer le socle d'abord, les modules Node
       l'interrogeant par API ; **(b)** basculer le magasin sur PostgreSQL d'abord, puis
       reprendre module par module. **La voie (b) est retenue** : elle lève la contrainte à sa
       racine au lieu de la contourner, et elle acquitte en même temps le §3.2 de la fiche
       technique.

       **Une réserve levée par la mesure, et elle corrige cette ADR.** La voie (b) était
       présentée ici comme apportant « les verrous et les transactions qu'un répertoire n'a
       pas ». C'est vrai du moteur et **faux du portage** : `src/store_pg.js` rejouait le
       contrat des fichiers — une collection entière se lit, une collection entière s'écrit —
       et deux agents qui lisent, ajoutent chacun une ligne et réécrivent en perdaient une,
       *en base exactement comme sur fichier*. Mesuré contre PostgreSQL 16.15 le 28 septembre.

       Ce que la mesure a aussi montré : si le geste est sûr aujourd'hui sur fichiers, c'est
       pour une raison que personne n'avait écrite — **`load` et `save` sont synchrones, donc
       rien ne s'intercale entre les deux**. Rendre le magasin asynchrone détruit cette
       garantie *avant même qu'un second processus existe*. La conversion en asynchrone n'est
       donc pas seulement un coût : c'est une régression de correction, à traiter comme telle.

       D'où le geste ajouté au magasin : `modifier(nom, defaut, transformer)`, lire-modifier-
       réécrire atomique par `rev` comparé à l'écriture. Cinquante écritures concurrentes,
       aucune perdue. **C'est lui, et non `save`, que la conversion devra employer partout où
       un appel lit pour réécrire.**

9. [~] **Convertir les appels du magasin, collection par collection.** 69 appels directs, 381
       par les magasins de module, 5 gestionnaires de route asynchrones sur 386. Chaque appel
       qui lit pour réécrire devient un `modifier` ; chaque suite garde sa bascule.

       **Étape A — le bus rendu asynchrone par contrat, faite le 28 septembre 2026.**

       Le graphe du bus a été relevé avant de choisir : **il n'a qu'une seule composante**.
       PLAN et SURV forment un cycle (`PLAN.plansValides` ↔ `SURV.activitesDeclenchees`), et
       `src/instances.js` consomme `volumeParInstance` de **chacun** des six modules.
       « Avancer par grappes de bus » n'est donc pas une voie intermédiaire : c'est le grand
       soir — 15 collections et 386 gestionnaires d'un coup.

       D'où cette étape, qui n'est ni l'une ni l'autre : `services.call` et `callOr` rendent
       désormais une promesse **quoi que fasse le producteur**. Faite pendant que tous les
       producteurs sont encore synchrones, elle se vérifie sous les contrôles existants —
       `await` sur une valeur qui n'est pas une promesse la rend telle quelle. Le jour de
       chaque bascule, il n'y aura plus rien à reprendre chez les consommateurs.

       | | |
       |---|---|
       | Consommations du bus converties | **7**, dans 6 fichiers |
       | Gestionnaires de route enveloppés | **57** au total |
       | Fichiers touchés | **14** |
       | Lignes | **+367 / −190** |
       | Contrôles | **757, verts — et 757 avec `OASIS_BUS_DIFFERE=1`** |

       `OASIS_BUS_DIFFERE=1` rend tout producteur asynchrone : c'est la mise en situation de
       la bascule, et **la recette de chacune des suivantes**. Deux contrôles de forme s'y
       ajoutent — aucun appel au bus consommé sans `await`, tout gestionnaire asynchrone
       enveloppé — et trois contrôles de comportement sur le contrat du bus.

       **Ce que l'étape a ouvert — fermé le 3 octobre 2026.** Les cinq suppressions gardées
       par `src/suites_care.js` — trois dans SURV, une dans RAMP, une sur les constatations —
       **vérifiaient auprès de CARE puis effaçaient**. Tant que le bus était synchrone, rien
       ne s'intercalait entre les deux gestes. Ce n'est plus vrai : entre la vérification et
       l'effacement, CARE peut avoir prononcé une mesure sur la constatation qu'on supprime.
       La vérification lit les données d'un module et l'effacement écrit celles d'un autre :
       **aucun `modifier` ne couvre les deux**, et une transaction entre modules ferait
       divergir les deux régimes — les fichiers n'ont pas d'équivalent.

       > **La fenêtre n'a pas été fermée. Ce qui s'y passe a changé.** Sur décision de la
       > maîtrise d'ouvrage, les constatations et les écarts ne sont plus détruits : ils sont
       > **retirés**. L'enregistrement porte `retire_le`, disparaît de toutes les listes, et
       > subsiste. Une mesure prononcée dans la fenêtre garde donc l'écart qui la fonde.
       >
       > Trois choses rendent le geste complet, et la troisième est la moins évidente :
       >
       > · **les lectures ignorent ce qui est retiré** — une seule règle, dans
       >   `src/magasin_module.js`, et rien à déclarer collection par collection. Un
       >   enregistrement sans marque n'est pas concerné, donc rien ne change ailleurs ;
       > · **les contrats du bus continuent de le servir**, avec sa marque. Cacher à CARE le
       >   fondement de sa propre décision serait le pire des deux maux : la mesure
       >   s'afficherait sans objet, et personne ne saurait pourquoi ;
       > · **les preuves restent sur le disque.** Elles partaient avec les écarts ; garder le
       >   fondement en vidant sa substance ne vaudrait rien.
       >
       > Le refus que ces cinq routes opposent reste — pour l'agent, à qui l'on dit pourquoi
       > son geste n'aboutit pas, plutôt que de retirer en silence ce qu'une sanction fonde.
       > Mais ce n'est plus lui qui tient l'intégrité.
       >
       > Ce que cela coûte, et qu'il faut dire : rien ne purge les enregistrements retirés.
       > C'est voulu — `src/retention.js` range déjà ces collections sous « conserver », au
       > motif qu'« un logiciel qui effacerait de lui-même un acte de surveillance serait une
       > faute ». Le volume en jeu est celui de quelques suppressions d'administrateur par an.
       >
       > **Un garde-fou de forme l'interdit de revenir** : aucun `remove` ni filtre
       > destructeur sur ces deux collections. Rien dans le langage ne l'empêcherait, et le
       > jour où l'on voudra « faire le ménage », la suppression paraîtra légitime.

       **Étape B — les collections, par ordre croissant de propagation** : `mfa_challenges`
       (1 fichier) → les journaux (3, 2) → `emails` (5) → `users`/`sessions` (8) →
       `module_rights` (16) → `instances` (18) → `referentiels` (24) → les cinq collections
       de module.

       **`emails` passée le 29 septembre 2026.** Prise avant `mfa_challenges`, qui la
       précède par la propagation mais qu'**aucun contrôle n'exerce** — la MFA est
       désactivée dans la configuration d'essai. Convertir sans filet n'apprend rien.

       `queue()` rendant déjà une promesse, la propagation s'arrête à ses cinq appelants et
       une seule route du socle a été reprise. 5 fichiers, +98/−37 lignes. Son écriture
       dérive l'identifiant de la longueur du registre : trois envois simultanés donnent
       **trois entrées et trois identifiants distincts** avec `modifier`, **une seule** avec
       `load` puis `save`.

       Deux enseignements de plus :

       > **Le garde-fou « plus rien par `store` » a trouvé ce que rien d'autre n'aurait
       > signalé** : `src/migration_ramp.js` reprend l'origine des courriels au démarrage,
       > en lisant le fichier — qui serait resté figé au dernier jour des fichiers, sans
       > erreur. La reprise passe par la façade, et le serveur l'attend avant d'écouter.
       >
       > **Un de mes contrôles passait pour la mauvaise raison.** Les trois envois
       > concurrents passaient *avant* que `modifier` existe : un Mailpit écoutait sur le
       > port 1025 du poste, `sendMail` était joignable, et les trois envois s'espaçaient sur
       > le réseau. L'épreuve force désormais une configuration sans hôte SMTP. Troisième
       > vert vide de ce chantier — base de papier, journal vide, messagerie joignable.

       **Les journaux d'audit passés le 29 septembre 2026** — `audit` et `module_audit`, la
       plus grosse conversion du chantier et la plus haute en enjeu. 64 inscriptions dans 12
       fichiers, 21 fichiers touchés, +874/−366 lignes. Le retour de `log` n'était utilisé
       nulle part, ce qui a rendu la conversion mécanique.

       > **Le risque n'était pas l'ajout, c'était le chaînage.** Cent insertions concurrentes
       > donnent cent lignes. Mais inscrire une entrée chaînée, c'est lire la dernière, en
       > dériver l'empreinte, puis ajouter : deux inscriptions concurrentes en posent deux
       > prétendant le même prédécesseur, et **une chaîne forchée ne se répare pas**.
       >
       > **La garantie est dans le schéma, non dans un protocole.** Le premier essai posait
       > la condition dans le `WHERE` de l'insertion ; il ne protégeait rien, et vingt
       > inscriptions concurrentes l'ont montré du premier coup — un `UPDATE` verrouille la
       > ligne qu'il change, une insertion n'a **aucune ligne à verrouiller**. C'est donc un
       > index unique `(nom, cle, rang)` qui tient la chaîne. Un protocole se contourne, une
       > contrainte non : **la base refuse une chaîne forchée quel que soit le code qui
       > l'écrit, y compris le socle Java.**
       >
       > **Les garde-fous de forme ne regardaient pas `server.js`** — 1 200 lignes, la moitié
       > des inscriptions au journal, la lecture du plafond d'écritures. L'angle mort s'est vu
       > parce qu'une contre-épreuve refusait de mordre. Le contrôle élargi a aussitôt trouvé
       > un gestionnaire asynchrone sans enveloppe qui dormait là.
       >
       > **La vérification d'horloge écrivait au journal hors de la chaîne de démarrage**,
       > avant que les tables existent, et son `catch` avalait l'échec. Un contrôle de la
       > suite « socle » l'a dit — pas moi.

       Deux garde-fous de plus : toute inscription au journal est attendue, et le plafond
       d'écritures est lu avec `await` — sans quoi il rendrait une promesse toujours vraie et
       **ne se déclencherait plus jamais**, sans erreur ni trace.

       **`notifications` et `mfa_challenges` passées le 30 septembre 2026.** Les deux plus
       petites du socle — et la seconde est la plus sensible de la bascule. `verifyChallenge`
       lit le défi, incrémente son compteur d'essais, réécrit : dix codes faux lancés
       ensemble liraient tous `attempts: 0`, et **le plafond de cinq essais ne se
       déclencherait jamais**. Mesuré en processus : restes annoncés `4, 3, 2, 1, 0` avec le
       verdict arrêté dans la transformation, `4, 4, 4, 4, 4, 4, 4, 4, 4, 4` avec le compteur
       lu au-dehors.

       > **Le filet manquait, et il a été écrit d'abord.** `mfa_challenges` était la plus
       > isolée du socle depuis le début, et écartée deux fois pour cela : **aucun des
       > contrôles ne traversait l'authentification à deux facteurs**, éteinte dans la
       > configuration d'essai. Une suite lui est consacrée — 11 contrôles, son propre
       > serveur, `OASIS_MFA=1` — écrite avant la conversion.
       >
       > **Une concurrence que le réseau ne reproduit pas.** Le premier contrôle du compteur
       > passait par dix requêtes HTTP simultanées ; il passait, et ne prouvait rien. Deux
       > requêtes ne se chevauchent côté serveur que si chaque traitement dure assez
       > longtemps : mesuré, dix requêtes vers un gestionnaire retardé de 30 ms se chevauchent
       > à dix, vers celui-ci elles s'enchaînent. La preuve est passée en processus.
       > Cinquième vert vide de ce chantier.

       **Première collection passée le 28 septembre 2026** : `ramp_aeronefs`, la nomenclature
       des aéronefs — la plus isolée qui soit encore gardée. 8 fonctions de magasin, 7 routes,
       9 fichiers touchés, +213/−109 lignes, **299 contrôles verts dans les deux régimes**.
       `src/magasin.js` porte la liste d'autorisation des collections migrées et sert les deux
       régimes ; sans `DATABASE_URL`, tout reste sur fichiers.

       Trois enseignements qui portent sur les quatorze collections suivantes :

       > **1. L'unité de conversion n'est pas le module, c'est la grappe.** `profil_risque`
       > semblait plus isolée — un seul fichier de magasin, 23 contrôles. Mais le module
       > publie `PR.riskProfiles`, que PLAN appelle de façon synchrone : **le bus de services
       > propage l'asynchronisme**, et la conversion aurait entraîné deux modules.
       >
       > **2. L'amorçage remonte jusqu'au démarrage.** `seed()` du module, `seedAll` du
       > chargeur, puis le démarrage : le serveur attend désormais l'amorçage avant d'écouter.
       > Servir une route dont la collection n'est pas posée rendrait une liste vide, que
       > l'écran croirait.
       >
       > **3. « Vérifier puis écrire » cesse d'être sûr**, et rien ne le signale. Trois routes
       > le faisaient ; elles passent leur vérification dans la transformation de `modifier`.
       > Une traduction mécanique en `await` compile, répond juste, et perd une écriture de
       > temps à autre.

       Deux contrôles de forme ferment les portes : aucune collection migrée n'est plus lue
       par `store` — un appel oublié lirait le fichier figé, sans erreur —, et tout
       gestionnaire de route asynchrone passe par `asynchrone` — sans quoi un rejet laisse la
       requête ouverte, sans trace, Express 4 ne regardant pas la promesse.

10. [x] **Le socle Java lit PostgreSQL** — fait le 1ᵉʳ octobre 2026, et il était temps.
       *(Clos le 6 octobre : sa seule réserve — la session — était levée par le jalon n° 11 le
       jour même, sans que la ligne suive. Voir l'encadré en fin de jalon.)*

       **Le jalon n° 9 l'avait cassé sans que rien ne le dise.** Les journaux d'audit sont
       passés en base le 29 septembre ; `Magasin.java` lisait toujours les fichiers, et en
       régime base `module_audit.jsonl` n'existe même plus. La vérification de chaîne
       annonçait **`{valid: true, total: 0}`** — un satisfecit sur un journal vide, le pire
       mode de défaillance pour un outil d'autorité. Aucun contrôle ne l'a dit.

       `Magasin` route désormais collection par collection, et ses deux listes recopient
       celles de `src/magasin.js`. **Un contrôle de la suite « taille » compare les deux** :
       leur divergence ferait lire à Java un fichier que personne n'écrit plus.

       `DATABASE_URL` est la même variable pour les deux socles — deux adresses à tenir
       divergeraient, et chacun servirait une base différente en ayant raison de son côté. La
       traduction vers JDBC est explicite et éprouvée par 10 contrôles ; une adresse donnée
       mais incomprise **arrête le démarrage** plutôt que de servir en silence le mauvais
       régime, et le mot de passe n'apparaît dans aucun message ni aucune trace.

       | | |
       |---|---|
       | Réponses identiques à l'octet, en régime base | **14 / 14** |
       | Maillons SHA-256 revérifiés **depuis PostgreSQL** | **1 582** |
       | Suite « droits » à travers la passerelle | **20 / 20** — Java 11, Node 7 |

       **La première comparaison donnait 14/14 et ne prouvait rien** : les fixtures portent un
       `module_audit` vide, et les deux socles répondaient `total: 0`. Deuxième fois que ce jeu
       vide produit un vert creux ici.

       Ce que cela **ferme** : le point n° 2 du jalon n° 6 — « l'écriture ne peut pas basculer
       avant le magasin partagé » — n'a plus de raison d'être pour les collections migrées,
       une base ayant les verrous qu'un répertoire n'a pas.

       > ~~Ce qui **reste ouvert** : le point n° 3, la session, `sessions` n'étant pas encore
       > migrée.~~ — **périmé le jour même.** Le jalon n° 11 a migré `sessions` quelques heures
       > plus tard et levé ce point ; cette ligne ne l'a pas suivi, et elle est restée fausse
       > cinq jours. Relevée le 6 octobre 2026 en relisant les jalons pour en dresser l'état.
       >
       > Elle est barrée plutôt qu'effacée : c'est le mode de défaillance que ce dépôt traque
       > partout ailleurs — une affirmation que plus rien ne vérifie —, appliqué cette fois à
       > sa propre documentation. Aucun contrôle ne lit les ADR, et il n'y en aura pas : ce
       > qu'on peut faire, c'est ne pas prétendre qu'il y en a.

11. [x] **`users` et `sessions` migrées** — faites le 1ᵉʳ octobre 2026, et par une autre voie
       que les précédentes.

       **Une conversion mécanique aurait été une faute, et c'est mesuré.** `getUsers()` et
       `findUser()` sont appelés depuis des prédicats de rôle **synchrones** employés dans
       **101 appels et 545 chaînes de tableau** à travers les six modules : chaque
       `liste.filter(canRead)` aurait dû devenir `await Promise.all(liste.map(…))`. Plus un
       portage, une réécriture de la couche module — pour une donnée lue constamment et écrite
       une fois par semaine.

       L'annuaire est donc tenu en mémoire (`src/annuaire.js`) et **rafraîchi une fois par
       requête**, dans `requireAuth`. Garantie **plus forte** que l'ancienne : toutes les
       lectures d'une requête voient le même annuaire. Deux contrôles de forme imposent ce
       rafraîchissement — retiré, rien ne tombe et l'application servirait l'annuaire du
       dernier démarrage.

       Les douze écritures ne reportent que **les champs réellement changés**. Réécrire
       l'enregistrement entier aurait effacé le décompte de tentatives infructueuses qu'une
       connexion incrémente — et le compte aurait cessé de se bloquer. Mesuré en séquence :
       `failedAttempts` à **3** en réécrivant tout, à **4** en reportant les champs changés.

       **Ce que le régime base a révélé du harnais.** Chaque suite recevait une copie neuve de
       `data/`, mais **la base était partagée** : la suite « socle » efface un compte, les
       suivantes le cherchaient. Et **les fixtures n'entraient jamais dans la base** — trois
       comptes au lieu de quinze, aucun privilège, et les contrôles de droits rendaient des
       listes vides. Chaque suite reçoit désormais son propre schéma, garni des fixtures et
       détruit à l'arrêt ; `srv.donnees()` lit là où la donnée vit.

       | | |
       |---|---|
       | Contrôles, quatre régimes | **795** sur fichiers · **793** en base (2 hors de portée) |
       | Réponses identiques à l'octet, Node contre Java | **14 / 14** |
       | Maillons SHA-256 revérifiés depuis la base | **1 582** |
       | Suite « droits » à travers la passerelle | **20 / 20** |

       **Le point n° 3 du jalon n° 6 est levé** : une session ouverte par Node dans la base
       est reconnue par Java à travers elle. Le rafraîchissement de `lastActivity` par Java
       n'est pas écrit — mais rien ne l'empêche plus.

12. [x] **`referentiels` et `module_rights` migrées** — faites le 2 octobre 2026. Même cas que
       `users` — lues depuis des prédicats synchrones, 45 appels pour la première, quatre
       prédicats pour la seconde — donc même traitement.

       Trois mécaniques pour une seule idée auraient fait trois choses à tenir d'accord :
       celle de l'annuaire vit désormais dans **`src/instantane.js`**, qui sert les trois et
       dit en un seul endroit le compromis et ce qu'il ne garantit pas. Les trois sont relues
       **ensemble et en parallèle** — trois allers-retours enchaînés tripleraient la latence
       de chaque requête.

       > **Un `forEach` qui aurait rendu un compte faux.** L'import de référentiel par
       > classeur écrivait dans deux `forEach` imbriqués. Les écritures devenues asynchrones,
       > il les aurait **lancées sans les attendre** : feuilles parent et enfant croisées,
       > codes parents non résolvables, et un compte rendu — « 12 ajouts » — rendu avant que
       > rien ne soit écrit. Ce piège ne lève rien : il rend un chiffre faux.
       >
       > **Les lectures rendent l'instantané, non une copie** — 45 copies d'un objet de 25 Ko
       > par requête seraient coûteuses pour rien. Vérifié avant de le décider : aucun
       > appelant extérieur ne le mute. Les deux écritures internes qui mutaient leur argument
       > travaillent désormais sur une copie.

       | | |
       |---|---|
       | Contrôles, quatre régimes | **795** sur fichiers · **793** en base |
       | Node contre Java, **huit** collections en base | **14 / 14** à l'octet |
       | Maillons SHA-256 revérifiés de part et d'autre | **1 582** |
       | Suite « droits » par la passerelle | **20 / 20** |

13. [x] **Les cinq collections de module** — `planification`, `execution`, `mesures`,
       `profil_risque`, `ramp`. C'est là que se trouvent les **381 appels** mesurés au départ,
       par les magasins de module (`db.list`, `db.get`, `db.save`). Propagation d'une autre
       nature : ces appels ne sont pas des prédicats mais le corps même des gestionnaires,
       déjà asynchrones depuis la bascule des journaux. L'instantané ne conviendrait donc pas —
       une évaluation est un acte d'autorité, en écriture permanente, où lire un état vieux de
       quelques millisecondes n'est pas acceptable. **Conversion asynchrone franche**, module
       par module, chacun derrière sa suite.

       **`profil_risque` faite le 2 octobre 2026** — le plus petit des cinq (12 appels,
       5 fichiers, 23 contrôles), choisi pour mesurer le coût réel avant d'engager les quatre
       autres. Le coût est celui qu'on attendait ; ce que la conversion a trouvé ne l'était pas.

       > **Trois gestes en faisaient plusieurs, et c'est ce qui coûtait.** Poser une décision
       > puis horodater l'étape ; supprimer une évaluation, libérer son parent, puis ses
       > réunions — **quatre écritures** ; ouvrir un cycle puis le rattacher. Entre elles,
       > l'application montrait une évaluation disparue dont le parent se disait encore
       > « réévaluation en cours », et des comptes rendus rattachés à rien. Un échec au milieu
       > l'y laissait pour de bon. `db.transformer` les rend d'un seul coup.
       >
       > **Une garde hors de l'écriture ne garde rien.** Deux réévaluations parties ensemble
       > passaient toutes deux le contrôle « pas déjà lancée » et créaient deux clones, dont un
       > qu'aucun écran n'atteint plus. Même forme pour le verrou d'une évaluation validée : un
       > classeur de notes parti au moment de la validation se posait après elle, et le profil
       > servi à la Planification n'était plus celui qui avait été arrêté. Les deux gardes se
       > relisent désormais **dans** la transformation.
       >
       > **Le transformateur recevait l'objet du cache.** Trouvé par un contrôle que je venais
       > d'écrire, pas prévu : sur fichiers, `store.load` rend l'objet partagé par tout le
       > processus. Un transformateur qui le mute — `arr.splice`, la façon naturelle d'écrire —
       > le mutait pour tout le monde **avant toute écriture**. Refusée ou échouée, l'écriture
       > laissait la valeur en mémoire fausse, et durablement : le cache est indexé sur la date
       > du fichier, que rien n'avait changée. La base n'a jamais eu ce défaut — elle relit le
       > JSON à chaque essai. Une copie met les deux régimes au même comportement, ce qui est
       > tout l'objet de la façade.
       >
       > **`INCHANGE`, et pourquoi pas `undefined`.** Réécrire une collection entière pour
       > répondre `404` coûte un aller-retour sur plusieurs mégaoctets — la bibliothèque
       > documentaire porte ses pièces en base64. D'où un refus explicite. Un symbole, et non
       > `undefined` : un `return` oublié rend `undefined`, et le prendre pour « ne rien
       > écrire » ferait disparaître une écriture sans erreur ni trace. `undefined` lève donc,
       > et nomme l'oubli.
       >
       > **Un vert creux, retiré.** Une rafale de dix réévaluations simultanées passait — et la
       > contre-épreuve, l'ancienne logique en trois temps, la passait aussi. Dix requêtes HTTP
       > contre un gestionnaire rapide se sérialisent. Le contrôle est remplacé par deux :
       > l'atomicité en processus sur `modifier`, avec sa contre-épreuve ; et la forme, qui
       > vérifie que la garde est dans la transformation. C'est la deuxième fois qu'une rafale
       > HTTP se révèle creuse ici — la première était le compteur du second facteur.

       | | |
       |---|---|
       | Contrôles, quatre régimes | **813** sur fichiers et bus différé · **823** en base |
       | Dont nouveaux | **16** — dont 6 sur des routes de classeur qu'aucun contrôle n'exerçait |
       | Node contre Java, **neuf** collections en base | **38 / 38** à l'octet |
       | Maillons SHA-256 revérifiés de part et d'autre | **1 582** |
       | Suite « droits » par la passerelle | **20 / 20** — Java arrêté, 3 tombent aussitôt |

       **`planification` faite le 2 octobre 2026** — 68 appels, 6 fichiers. C'est le module
       où la **composition** compte, et il a fallu une pièce de plus pour la tenir.

       > **Jusqu'à une dizaine d'écritures pour un seul geste.** Valider un plan posait son
       > statut, reportait les avis saisis activité par activité, retirait les versions
       > remplacées — deux écritures par ancêtre — et inscrivait la décision au circuit. Entre
       > elles, un plan était validé et son circuit ne le disait pas : **un acte d'autorité
       > sans sa justification**. Un échec au milieu l'y laissait. Même chose pour
       > `apply-sync`, qui ouvrait un amendement, y recopiait chaque activité, puis appliquait
       > les écarts : une écriture par activité, plus deux.
       >
       > `D.inscrireWf` pose désormais l'entrée de circuit **dans** l'état qu'on écrit, et
       > `retirerAncetres` comme `cibleDeSynchro` travaillent sur cet état sans rien écrire
       > eux-mêmes. Sept gestes du module sont devenus sept transformations.
       >
       > **Deux gardes de route étaient des prédicats synchrones.** `lecturePlan` et
       > `ecriturePlan` lisent le plan pour décider. Devenues asynchrones, elles passent par
       > `asynchrone` comme un gestionnaire — Express 4 ne traite pas mieux un middleware
       > `async` qu'un gestionnaire : sans l'enveloppe, un échec laisse la requête ouverte.
       >
       > **Le vocabulaire des magasins de module est extrait** dans `src/magasin_module.js`.
       > Écrit cinq fois, il aurait fallu tenir d'accord cinq copies de la même subtilité ;
       > trois défauts du premier module l'ont montré.
       >
       > **Un garde-fou qui dénonçait 150 lignes correctes, puis 8.** Le critère « le magasin
       > requiert la façade » désignait RAMP, dont le magasin la requiert depuis le jalon n° 9
       > pour la seule nomenclature des aéronefs. Corrigé, il dénonçait les lectures lancées
       > ensemble — `await Promise.all([db.list('plans'), db.list('activites')])` n'en porte
       > qu'un seul `await`, et tient parfois sur trois lignes. Il balaie maintenant **par
       > instruction**, non par ligne.
       >
       > **Six routes converties qu'aucun contrôle n'exerçait** : `apply-sync`, `transmettre`,
       > `approuver-dg`, les archives du plan, et les deux exceptions d'archive posées
       > activité par activité. C'est la deuxième fois que la conversion révèle ce trou —
       > les six routes de classeur de `profil_risque` étaient dans le même cas. Dix contrôles
       > les couvrent, tous contre-éprouvés.
       >
       > **Et trois contre-épreuves qui n'ont pas mordu.** Un `await` retiré sur la lecture du
       > plan dans `apply-sync` ne change rien — la transformation relit l'état elle-même. Une
       > écriture non attendue passe aussi : la réponse part avant l'écriture, mais la requête
       > suivante arrive après. C'est le **garde-fou de forme** qui attrape celle-là, et il
       > fallait le vérifier plutôt que le supposer. La troisième a trouvé une assertion trop
       > faible de ma part : « la cible porte des activités » passait sans la copie, puisque la
       > synchronisation en créait de neuves. Elle porte maintenant sur `parent_activite_id`,
       > qui n'appartient qu'à une copie.

       | | |
       |---|---|
       | Contrôles, quatre régimes | **825** sur fichiers et bus différé · **835** en base |
       | Dont nouveaux | **12** |
       | Node contre Java, **dix** collections en base | **38 / 38** à l'octet |
       | Maillons SHA-256 revérifiés de part et d'autre | **1 582** |
       | Suites « droits » et « PLAN » par la passerelle | **20 / 20** et **62 / 62** |

       **`mesures` faite le 2 octobre 2026** — 118 appels, 3 fichiers. Le module des actes
       de sanction, et celui qui porte le geste le plus sensible de toute la bascule.

       > **Un numéro qui ne se partage pas.** `prochaineReference` lisait le dernier numéro,
       > l'incrémentait et réécrivait. Deux mesures prononcées ensemble auraient porté la même
       > référence `MES-0042` — notifiée au prestataire, et qui désigne un acte d'autorité.
       > L'allocateur est devenu **pur** : il avance le compteur dans l'état qu'on écrit, de
       > sorte que plusieurs mesures d'un même geste en tirent chacune la leur sans
       > aller-retour. La contre-épreuve a montré que la distinction est tenue **deux fois** —
       > par le compteur et par le plancher calculé sur les références présentes.
       >
       > **Deux gardes que leur propre commentaire dénonçait.** « Sans cette garde, un double
       > clic notifierait deux fois » — et la garde était hors de l'écriture qu'elle gardait.
       > Onze refus du module se relisent désormais dans la transformation.
       >
       > **Le dossier de traitement s'ouvrait deux fois.** Deux routes faisaient « chercher,
       > créer si absent » : deux requêtes simultanées ouvraient deux dossiers pour une même
       > carence, et `traitementDe` n'en rend qu'un — le travail consigné dans l'autre devenait
       > inatteignable sans qu'aucune erreur le dise.
       >
       > **Le circuit complet n'était exercé par aucun contrôle** — investigation,
       > qualification, suivi, soit le cœur du module. Vingt-trois contrôles le traversent
       > maintenant. Troisième fois que la conversion révèle ce trou ; c'est devenu une étape
       > de la recette plutôt qu'une surprise.
       >
       > **Le garde-fou a cessé de couvrir ce module sans le dire.** La fabrique prend des
       > options depuis celui-ci — il tire ses identifiants lui-même et porte ses propres
       > dates —, et ma regex exigeait une parenthèse juste après le nom de la collection. La
       > couverture est tombée en silence : le défaut que ce garde-fou existe pour empêcher,
       > dans le garde-fou lui-même.
       >
       > **Et une phrase rendue invisible à qui doit la traduire** : portée dans une variable
       > de refus, elle sortait de l'endroit où le garde-fou des traductions la lit. Il l'a
       > dit. Le refus porte un code, la phrase reste où la réponse se forme.

       | | |
       |---|---|
       | Contrôles, quatre régimes | **849** sur fichiers et bus différé · **859** en base |
       | Dont nouveaux | **24** |
       | Node contre Java, **onze** collections en base | **38 / 38** à l'octet |
       | Maillons SHA-256 revérifiés de part et d'autre | **1 582** |
       | Suite « droits » par la passerelle | **20 / 20** |

       **`ramp` faite le 2 octobre 2026** — 155 appels, 7 fichiers, et **86 gestionnaires
       de route encore synchrones**.

       > **Il entraîne `src/vues_prestataire.js`**, le socle de la bascule AAC / Prestataire,
       > alors partagé avec « Exécution de la Surveillance » qui restait sur fichiers. Le socle
       > est donc asynchrone et a servi les deux régimes à la fois — ce que la façade existe
       > pour permettre. `execution` a reçu `transformer` à cette occasion.
       >
       > **Les références `POI-xxxx` s'allouent par lots** — un classeur porte le mois entier.
       > L'allocation se fait dans la transformation qui écrit les inspections, et l'import
       > entier, qui faisait une écriture par ligne, est une transformation.
       >
       > **Trois `forEach` auraient effacé les pièces d'autrui** : le retrait d'un partage
       > demande au magasin, pièce par pièce, si le fichier est encore désigné ailleurs.
       >
       > **Un contrôle qui existait et ne gardait rien** : « les écarts partent avec leur
       > inspection » passait avec la cascade supprimée. Et l'allocation groupée n'était
       > exercée par rien — la suite n'importait jamais qu'une inspection neuve à la fois.
       >
       > **Un passage outillé défait** : un script a enveloppé les 86 gestionnaires, un second
       > devait poser les `await` et a rendu asynchrones des aides pures. Refait à la main.

       **`execution` faite le 2 octobre 2026** — 237 appels, 8 fichiers. Le dernier, et le plus
       gros. **Le jalon est clos : les quinze collections vivent en base.**

       > **Des références sans compteur.** `references.js` compose les références du circuit
       > selon un modèle paramétrable, et le numéro d'ordre se déduit des références
       > existantes. La référence se calculait, puis l'enregistrement s'écrivait séparément :
       > deux actes ouverts ensemble auraient porté la même. `suivanteDans` est pure, et
       > `insererAvec` écrit l'enregistrement avec sa référence d'un seul geste. Le cas le plus
       > dense — la soumission d'un rapport — tirait **deux numéros par deux lectures** avant
       > trois écritures.
       >
       > **Ce qu'une clôture rend opposable.** Clôturer un dossier pose son statut *et* rend
       > opposables au prestataire les constatations en brouillon. Entre les deux écritures, un
       > dossier clos dont les constatations ne l'étaient pas — et un échec au milieu les y
       > laissait **inopposables pour toujours**. Six gestes de ce genre sont devenus six
       > transformations.
       >
       > **Le défaut que seul un contrôle de comportement pouvait voir** : `res.json(rows.map(
       > enrichirFnc))`. L'enrichissement touche la base, `.map` rend un tableau de promesses,
       > et `res.json` les sérialise en objets **vides** — une liste pleine d'enregistrements
       > sans aucun champ. Le garde-fou de forme ne peut pas le voir : ce n'est pas un appel au
       > magasin, c'est un `map`. Trois contrôles de la suite SURV l'ont dit, sur quatre listes
       > dans ce cas. **C'est la limite de ce que la forme garde.**
       >
       > **Un contrôle qui tombait pour une bonne raison** : « une collection non migrée ne
       > l'est dans aucun régime » prenait son témoin par le complément d'une liste de
       > collections réelles. Les quinze étant migrées, il n'en restait aucun. Il porte
       > désormais sur un nom qui n'existe pas.

       | | |
       |---|---|
       | Contrôles, quatre régimes | **854** sur fichiers et bus différé · **864** en base |
       | Node contre Java, **treize** collections en base | **38 / 38** à l'octet |
       | Maillons SHA-256 revérifiés de part et d'autre | **1 582** |
       | Suites « droits » et « SURV » par la passerelle | **20 / 20** et **103 / 103** |

       **Jalon n° 13 clos.** ~~La bascule du magasin est complète :~~ treize collections
       nommées et les deux journaux chaînés vivent en PostgreSQL, et le même code sert les
       fichiers quand aucune adresse n'est donnée.

       > « Complète » était faux, et relevé le 6 octobre 2026 : `data/` porte **quatorze**
       > collections hors journaux, et `instances` n'était pas du nombre. Le jalon n° 13 portait
       > sur les cinq collections de module, et il les a toutes ; c'est la phrase de clôture qui
       > a étendu la portée du jalon à tout le magasin. Elle est barrée, et `instances` a
       > désormais son jalon — le n° 14, ci-dessous.
       >
       > Troisième affirmation périmée trouvée dans ce registre le même jour, et la troisième de
       > la même espèce : elles sont toutes **du côté rassurant**. Personne n'écrit par
       > inadvertance qu'un chantier est moins avancé qu'il ne l'est.

14. [x] **`instances`, la dernière** — mesurée le 6 octobre 2026, **faite le 13 décembre 2026**.

       **Décision de la maîtrise d'ouvrage, 13 décembre 2026 : le backend reste en Node.**
       La réécriture en Java, le passage des autres écrans en React et les autres briques de
       la fiche sont suspendus ; la base PostgreSQL, elle, se finit. Le magasin étant
       désormais asynchrone en Node, l'argument principal de cette ADR — éviter cette
       conversion — est éteint ; reste la conformité au §3.2 de la fiche.

       **Le coût annoncé ci-dessous n'a pas eu à être payé.** Les 135 appels sont des
       lectures. `instances` est tenue par l'instantané, comme `users` : elles sont restées
       synchrones, donc aucun filtre entre États ne pouvait se mettre à rendre une
       promesse. Seules cinq écritures ont été converties, et un contrôle les garde.

       **Une quinzième collection manquait au compte** : `configuration`, ajoutée le
       5 décembre sur fichiers, sans que rien ne le dise. Elle a suivi la même voie, et
       un contrôle refuse désormais tout accès au magasin de fichiers hors de la façade.

       Trouvés en chemin : une instance supprimée ne se rouvrait pas (« ok », et elle ne
       paraissait nulle part) ; une relecture lente de l'instantané pouvait recouvrir une
       écriture plus récente, un droit retiré redevenant posé pour les requêtes en cours.

       *Ce qui suit est la mesure du 6 octobre, gardée telle quelle.*

       Treize collections et les deux journaux sont en base. Il reste `instances`, et le
       chiffre « (18) » que l'étape B lui donnait était un **rang de propagation**, non un
       coût. Le voici mesuré :

       | | |
       |---|---|
       | Appels au magasin pour `instances` | **15**, et tous dans `src/instances.js` |
       | Fichiers qui requièrent `src/instances.js` | **18** |
       | Appels `instances.*()` à convertir | **135** |
       | Fonctions exposées devenant asynchrones | **19** |
       | Dont `server.js` | 45 appels |

       **La bonne nouvelle d'abord** : les quinze accès au magasin sont dans un seul fichier.
       La mauvaise est tout le reste : `instances.courante()`, `instances.visibles()`,
       `instances.aac()` sont appelées au milieu de gardes de route et de filtres de données,
       dans les six modules. Ce n'est pas une collection de plus — c'est le dernier tiers du
       « grand soir » décrit à l'étape A, concentré sur un fichier que tout le monde lit.

       **Pourquoi ce n'est pas engagé, et c'est une raison et non une préférence.** La
       discipline de chacune des treize migrations précédentes a été la même : la campagne
       entière, dans les **deux** régimes, avant de commettre. Le régime base demande un
       PostgreSQL ; il n'était pas démarré le 6 octobre. Migrer une collection vers une base
       sans pouvoir l'éprouver contre cette base serait exactement la « vérification qui ne se
       rejoue pas » que la suite n° 3 d'ADR-001 condamne, et qu'elle a coûté cher à lever.

       **Et le risque propre à celle-ci est nommé** : `instances.visibles()` et
       `instances.filtrer()` décident **ce qu'un agent voit des autres États**. Un `await`
       oublié n'y rend pas une erreur : il rend une promesse là où un tableau est attendu, donc
       un filtre qui ne filtre pas. C'est la seule collection où une conversion ratée ouvre des
       données d'un État à un autre, et cela mérite sa propre séance — avec la base en face.


8. [x] ~~**Acter par écrit auprès du GT2** que le frontend reste en JavaScript sans cadre.~~
       **Caduc, et contredit.** La maîtrise d'ouvrage a tranché l'inverse le
       3 octobre 2026 : *« je veux un java script avec cadre comme dans les
       specifications »*. Le frontend passe en **React + TypeScript**, module par
       module, en cohabitation — voir
       [ADR-003](ADR-003-cadre-du-frontend.md), qui remplace ce point.

       Ce qu'il y avait à acter était donc l'inverse de ce qui est écrit ici, et
       ce point serait resté à cocher indéfiniment : relevé le 3 octobre en
       passant en revue les suites ouvertes, non par un contrôle. Un registre de
       décision ne se garde pas tout seul.
