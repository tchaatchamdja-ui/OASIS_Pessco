// Fumée — garde-fou de taille du code.
//
// Un fichier de dix-sept mille lignes ne s'écrit pas d'un coup : il grossit de
// cent lignes à la fois, sans que rien ne le signale. Cette suite mesure et
// refuse la croissance : au-delà des seuils, un fichier ou une fonction doit
// figurer dans la liste des exceptions ci-dessous, avec sa taille constatée.
// Dépasser cette taille fait échouer la suite ; il faut alors découper, ou
// justifier en relevant la borne.
//
// Elle ne démarre pas de serveur : elle lit les sources.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
// `horsPortee` n'était **pas importé**, et cette suite l'appelle six fois.
// Chacun de ces six appels levait un `ReferenceError` — c'est-à-dire que la
// suite tombait en exception pile au moment où elle devait dire « hors de
// portée ». Aucune des six conditions n'étant jamais remplie ici, personne ne
// l'avait vu ; trouvé le 6 octobre 2026 en contre-essayant un septième appel,
// en ôtant le `main.tsx` dont il se déduit.
const { verifier, bilan, sourceSocle, horsPortee } = require('./harness');

const RACINE = path.join(__dirname, '..', '..');
const DOSSIERS = ['public', 'src'];
// `server.js` est à la racine : les garde-fous ne le voyaient pas. Il porte
// 1 200 lignes, la moitié des inscriptions au journal d'audit et la lecture du
// plafond d'écritures — c'est-à-dire précisément ce que ces contrôles gardent.
// L'angle mort s'est vu à la première contre-épreuve qui ne mordait pas.
const FICHIERS_RACINE = ['server.js'];

// Au-delà de ces seuils, l'exception doit être déclarée.
const SEUIL_FICHIER = 2000;
const SEUIL_FONCTION = 250;
// Marge tolérée sur une exception avant l'échec : un fichier peut respirer,
// pas doubler.
const MARGE = 1.05;
// Redéfinitions de sélecteurs CSS constatées à la mise en place du garde-fou.
// Une règle écrite deux fois dans la même feuille en annule silencieusement une
// autre : la suite refuse qu'il s'en ajoute, sans exiger de résoudre d'un coup
// les vingt-cinq héritées (portail, exécution, planification, profils, RAMP).
const DOUBLONS_CSS_TOLERES = 13;

// Aucun fichier ne franchit plus le seuil : les six qui le dépassaient ont été
// découpés en morceaux consécutifs, chargés dans le même ordre. Une exception
// se déclarerait ici, avec la taille constatée à ne pas dépasser.
const FICHIERS_TOLERES = {};

// Aucune fonction ne franchit plus le seuil : les dix qui le dépassaient ont
// été décomposées. Une exception se déclarerait ici, avec sa longueur.
const FONCTIONS_TOLEREES = {};

// ── Ce qui est écrit, et ce qui est construit ──
//
// Depuis ADR-003, `public/modules/<module>/app/` porte le paquet d'un écran en
// React + TypeScript : un fichier de vingt-cinq mille lignes que personne n'écrit
// ni ne lit. Tous les gardes de ce fichier portent sur la **source** — longueur
// lisible, noms globaux, dates, appels au magasin —, et aucun n'a de sens sur un
// paquet. La source, elle, vit dans `frontend/`, et c'est TypeScript qui la tient.
//
// Exclu par le chemin, et non par la taille : un paquet de deux cents lignes
// resterait un paquet, et un fichier écrit de vingt-cinq mille lignes resterait un
// défaut.
//
// ── Et les deux autres sorties, oubliées jusqu'au 13 octobre 2026 ──
//
// Cette expression ne nommait que les paquets des modules. `public/app/` et
// `public/shared/app/` — les sas du portail et du socle, construits par le même
// esbuild depuis le même `frontend/` — **passaient pour de la source**. Tous les
// gardes de ce fichier tournaient donc sur des paquets : longueur lisible, noms
// globaux, dates, appels au magasin.
//
// Personne ne l'a vu parce qu'aucun paquet n'atteignait les 2 000 lignes. Le
// portail en un seul paquet (ADR-003, 5.d.7) en fait **3 415**, et le garde a
// nommé un fichier que personne n'écrit. *Un garde qui ne mord qu'au-delà d'un
// seuil ne dit pas qu'il regarde la mauvaise chose.*
//
// Les sorties se **déduisent** désormais de la table de `construire.mjs`, comme le
// fait déjà le garde des fichiers ignorés plus bas — une liste tenue à la main ici
// est exactement ce qui a produit l'oubli.
function sortiesDeConstruction() {
  const dossiers = ['public/modules/[^/]+/app/'];
  const construire = path.join(RACINE, 'frontend', 'construire.mjs');
  if (fs.existsSync(construire)) {
    const bloc = /const SORTIE_SAS = \{([\s\S]*?)\n\};/.exec(fs.readFileSync(construire, 'utf8'));
    if (bloc) {
      for (const m of bloc[1].matchAll(/:\s*(?:join\(([^)]*)\)|'([^']+)')/g)) {
        const morceaux = m[1]
          ? m[1].split(',').map((x) => x.trim().replace(/^'|'$/g, ''))
          : [m[2]];
        dossiers.push(`public/${morceaux.join('/')}/`);
      }
    }
  }
  return dossiers;
}
const SORTIES_CONSTRUITES = sortiesDeConstruction();
const CONSTRUIT = new RegExp(`/(${SORTIES_CONSTRUITES.join('|')})`);

function sources() {
  const liste = [];
  const parcourir = (dossier) => {
    fs.readdirSync(dossier, { withFileTypes: true }).forEach((e) => {
      const p = path.join(dossier, e.name);
      if (e.isDirectory()) { if (!/node_modules|\.git/.test(p)) parcourir(p); return; }
      if (/\.(js|css)$/.test(e.name) && !CONSTRUIT.test(p.split(path.sep).join('/'))) liste.push(p);
    });
  };
  DOSSIERS.forEach((d) => parcourir(path.join(RACINE, d)));
  FICHIERS_RACINE.forEach((f) => liste.push(path.join(RACINE, f)));
  return liste;
}

const relatif = (f) => path.relative(RACINE, f).split(path.sep).join('/');

// Les pages de l'application. `sources()` ne retient que .js et .css ; deux
// gardes portent sur le balisage, et lisent donc cette liste-ci.
function pagesHtml() {
  const liste = [];
  const parcourir = (dossier) => {
    fs.readdirSync(dossier, { withFileTypes: true }).forEach((e) => {
      const p = path.join(dossier, e.name);
      if (e.isDirectory()) { if (!/node_modules|\.git/.test(p)) parcourir(p); return; }
      if (e.name.endsWith('.html')) liste.push(p);
    });
  };
  parcourir(path.join(RACINE, 'public'));
  return liste;
}

// Longueur d'une fonction déclarée en colonne 0 : de sa signature à l'accolade
// qui la referme. Les fabriques imbriquées comptent avec elle — c'est bien la
// taille du bloc que l'on veut mesurer.
function fonctionsDe(fichier) {
  const l = fs.readFileSync(fichier, 'utf8').split('\n');
  const res = [];
  for (let i = 0; i < l.length; i += 1) {
    const m = l[i].match(/^(?:async\s+)?function\s+([A-Za-z0-9_$]+)/);
    if (!m) continue;
    let solde = 0;
    let ouverte = false;
    let j = i;
    for (; j < l.length; j += 1) {
      for (const c of l[j]) {
        if (c === '{') { solde += 1; ouverte = true; } else if (c === '}') solde -= 1;
      }
      if (ouverte && solde <= 0) break;
    }
    res.push({ nom: m[1], lignes: j - i + 1 });
    i = j;
  }
  return res;
}

module.exports = async function tailleSmoke() {
  console.log('\n── Garde-fou : taille des fichiers et des fonctions ──');

  const fichiers = sources();
  const trop = [];
  fichiers.forEach((f) => {
    const n = fs.readFileSync(f, 'utf8').split('\n').length;
    if (n <= SEUIL_FICHIER) return;
    const budget = FICHIERS_TOLERES[relatif(f)];
    if (budget === undefined) trop.push(`${relatif(f)} : ${n} lignes (non déclaré)`);
    else if (n > Math.round(budget * MARGE)) trop.push(`${relatif(f)} : ${n} lignes (toléré ${budget})`);
  });
  // ── Ce que les gardes de source **ne** regardent pas, dit à voix haute ──
  //
  // L'exclusion des paquets construits est ce qui rend les gardes ci-dessus
  // justes ; c'est aussi ce qui peut les vider sans un mot. Le contrôle nomme donc
  // les sorties exclues et vérifie qu'elles sont **au moins trois** — les modules,
  // le socle, le portail. Une table de `construire.mjs` devenue illisible ferait
  // tomber celui-ci, et non les autres en silence.
  verifier('les sorties de construction sont exclues des gardes de source, et nommées',
    SORTIES_CONSTRUITES.length >= 3
    && CONSTRUIT.test('/public/app/portail.js')
    && CONSTRUIT.test('/public/shared/app/oasis-commun.js')
    && CONSTRUIT.test('/public/modules/droits/app/main.js')
    && !CONSTRUIT.test('/public/js/app.js'),
    `${SORTIES_CONSTRUITES.length} sortie(s) : ${SORTIES_CONSTRUITES.join(', ')}`);

  verifier(`aucun fichier au-delà de ${SEUIL_FICHIER} lignes hors exceptions déclarées`,
    trop.length === 0, trop.join(' · '));

  const longues = [];
  fichiers.filter((f) => f.endsWith('.js')).forEach((f) => {
    fonctionsDe(f).forEach(({ nom, lignes }) => {
      if (lignes <= SEUIL_FONCTION) return;
      const budget = FONCTIONS_TOLEREES[nom];
      if (budget === undefined) longues.push(`${nom} : ${lignes} lignes — ${relatif(f)}`);
      else if (lignes > Math.round(budget * MARGE)) longues.push(`${nom} : ${lignes} lignes (toléré ${budget})`);
    });
  });
  verifier(`aucune fonction au-delà de ${SEUIL_FONCTION} lignes hors exceptions déclarées`,
    longues.length === 0, longues.join(' · '));

  // ── Un écran de module ne se déconnecte pas lui-même ──
  //
  // Les cinq écrans portaient chacun un bouton de déconnexion, et chacun était
  // **mort par construction** : le socle **remplace** le nœud `.btn-logout` par
  // « Retour au portail » (`frontend/socle/chrome.ts`), et remplacer un nœud
  // détruit son gestionnaire en ligne. Les cinq fonctions ont donc été retirées
  // le 3 novembre 2026 — dont trois qui, de surcroît, ne déconnectaient pas :
  // elles effaçaient le stockage local et allaient à `/login` sans appeler
  // `/api/logout`, laissant la session **ouverte côté serveur**. On avait même
  // corrigé avec soin, sur les deux autres, un refus de serveur que personne ne
  // lisait — sur un bouton que personne ne pouvait cliquer. *Un geste mort n'est
  // mesuré par rien, et c'est pourquoi il peut être à la fois soigné et faux.*
  //
  // Ce garde tient les **deux** côtés, et il le faut :
  //
  //   · le nœud doit **rester** — c'est l'ancre du socle. Le retirer ôterait
  //     « Retour au portail » des cinq écrans, et c'est exactement ce que la
  //     lettre de la consigne aurait fait faire ;
  //   · le nœud ne doit porter **aucun gestionnaire**, et aucun écran de module
  //     ne doit redéclarer une fonction de déconnexion.
  {
    const ecrans = ['execution', 'planification', 'profil_risque', 'ramp', 'mesures'];
    const sansAncre = [];
    const avecGestionnaire = [];
    const avecFonction = [];
    // Les sources d'un écran : ses fichiers restés en JavaScript, et ceux
    // convertis en TypeScript (ADR-003) — PLAN n'a plus que les seconds.
    const sourcesDe = (e) => {
      const fichiers = [];
      const js = path.join(RACINE, 'public', 'modules', e, 'js');
      if (fs.existsSync(js)) {
        fs.readdirSync(js).filter((f) => f.endsWith('.js')).forEach((f) => fichiers.push(path.join(js, f)));
      }
      const parcourir = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((x) => {
        const c = path.join(d, x.name);
        if (x.isDirectory()) parcourir(c);
        else if (x.name.endsWith('.ts') && !x.name.endsWith('.d.ts')) fichiers.push(c);
      });
      const ts = path.join(RACINE, 'frontend', e);
      if (fs.existsSync(ts)) parcourir(ts);
      return fichiers;
    };
    ecrans.forEach((e) => {
      const sources = sourcesDe(e);
      if (!sources.length) { sansAncre.push(`${e} (pas de source)`); return; }
      let ancres = 0;
      sources.forEach((chemin) => {
        const f = path.relative(RACINE, chemin);
        const t = fs.readFileSync(chemin, 'utf8');
        // L'ancre : un nœud de classe `btn-logout`, et rien d'autre dessus.
        for (const m of t.matchAll(/<button[^>]*class="btn-logout"[^>]*>/g)) {
          ancres += 1;
          if (/\bon[a-z]+=/.test(m[0])) avecGestionnaire.push(`${f} : ${m[0].slice(0, 90)}`);
        }
        // Et la fonction : aucun écran de module n'en déclare plus.
        for (const m of t.matchAll(/^(?:export\s+)?(?:async\s+)?function\s+(\w*(?:[Ll]ogout|[Dd]econnexion)\w*)\s*\(/gm)) {
          avecFonction.push(`${f} : ${m[1]}`);
        }
      });
      if (!ancres) sansAncre.push(e);
    });
    verifier('les cinq écrans gardent l’ancre que le socle remplace, et aucun ne se déconnecte lui-même',
      sansAncre.length === 0 && avecGestionnaire.length === 0 && avecFonction.length === 0,
      `ancre absente : ${sansAncre.join(', ') || 'aucune'}`
      + ` · gestionnaire : ${avecGestionnaire.join(' ; ') || 'aucun'}`
      + ` · fonction : ${avecFonction.join(' ; ') || 'aucune'}`);
  }

  // ── Une déclaration qui en ombre une autre est toujours un défaut ──
  //
  // En script classique, deux `function X()` dans le même fichier ne sont pas
  // une erreur : la seconde **écrase** la première, en silence. Le code de la
  // première devient inatteignable, et qui le modifie ne voit rien changer.
  //
  // `pr-parametres.js` en portait un cas : deux `renderParamIndices`, dont la
  // morte appelait un `saveModuleIndices` qui rangeait son résultat dans
  // `window.PESSCO.sharedData.indices` — écrit une fois, lu nulle part. La
  // vivante le range dans `APP_STATE.data.indices`, que trois endroits
  // relisent. Quarante-et-une lignes retirées le 4 novembre 2026 (n° 5.f.67).
  //
  // C'était le **seul** cas du dépôt : ce garde part donc sans exception à
  // tolérer, et il refuse qu'il s'en ajoute. Un doublon de fonction n'est jamais
  // un choix — contrairement à un sélecteur CSS écrit deux fois, dont ce fichier
  // tolère vingt-cinq hérités.
  {
    const doublees = [];
    fichiers.filter((f) => f.endsWith('.js')).forEach((f) => {
      const compte = new Map();
      fs.readFileSync(f, 'utf8').split('\n').forEach((l) => {
        const m = /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(l);
        if (m) compte.set(m[1], (compte.get(m[1]) || 0) + 1);
      });
      [...compte].filter(([, n]) => n > 1)
        .forEach(([nom, n]) => doublees.push(`${relatif(f)} : ${nom} ×${n}`));
    });
    verifier('aucune fonction n’est déclarée deux fois dans un même fichier',
      doublees.length === 0, doublees.join(' · '));
  }

  // ── Un téléchargement fabriqué après une attente échoue sans bruit ──
  //
  // `fetch`, puis `blob`, puis une ancre qu'on clique : entre le clic de l'agent
  // et celui du script, l'attente du serveur épuise l'activation utilisateur qui
  // autorise l'enregistrement. Rien ne lève, rien ne s'écrit à la console, et
  // l'écran annonce « opération réussie ». Constaté le 4 septembre 2026 sur les
  // exports de CARE, où le rendu d'un PDF prend quelques secondes.
  //
  // ── Pourquoi ce garde est un garde de **forme**, et non un contrôle d'écran ──
  //
  // Parce qu'aucune ronde ne peut le voir. Contre-essayé le 5 novembre 2026 : un
  // document de 122 octets se télécharge parfaitement par le patron interdit,
  // l'activation n'ayant pas eu le temps d'expirer. *Le défaut ne se manifeste
  // qu'à la lenteur, et une suite éprouve des jeux d'essai rapides.* Il ne
  // reste donc que la forme à surveiller, et c'est ce que fait ce garde.
  //
  // La règle : une fonction qui fabrique un téléchargement — `createObjectURL`,
  // ou une ancre dont elle pose le `download` — ne doit porter **aucune
  // attente**. Six chemins la violaient le 5 novembre 2026 (n° 5.f.71) ; les
  // trois qui restent composent leur blob sur place, sans rien attendre, et ce
  // sont eux qui disent que le garde n'est pas vide de sens.
  {
    const fabriques = [];
    // Découpage en fonctions de premier niveau : le fichier est un script
    // classique, et chaque `function X()` en colonne 1 ouvre la suivante.
    const OUVRE = /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/;
    fichiers.filter((f) => /public\/modules\/.*\.js$/.test(f.replace(/\\/g, '/')))
      .forEach((f) => {
        const lignes = fs.readFileSync(f, 'utf8').split('\n');
        let nom = '';
        let corps = [];
        const juger = () => {
          if (!nom) return;
          const texte = corps.join('\n');
          const fabrique = /URL\.createObjectURL|\.download\s*=/.test(texte);
          if (fabrique && /\bawait\b/.test(texte)) fabriques.push(`${relatif(f)} : ${nom}`);
        };
        lignes.forEach((l) => {
          const m = OUVRE.exec(l);
          if (m) { juger(); nom = m[1]; corps = []; }
          corps.push(l);
        });
        juger();
      });
    verifier('aucun geste ne fabrique un téléchargement après une attente',
      fabriques.length === 0, fabriques.join(' · '));
  }

  // ── Un dossier archivé se marque sur `archive`, et jamais sur `statut` ──
  //
  // Deux conventions d'archivage coexistaient dans SURV, et une seule était
  // lue. `PUT /dossiers/:id/archiver` (`routes-etats.js`) pose `archive: 1`,
  // `date_archivage` et `archive_par`, en réservant le geste au
  // super-administrateur et en exigeant un dossier clôturé ; c'est ce champ
  // `archive` que les États, le tableau de bord et le serveur lisent.
  //
  // L'écran « Dossiers » avait la sienne : il écrivait `statut: 'archive'` par
  // le PUT générique — qui recopie tout ce qu'on lui donne sans rien vérifier —
  // et relisait `statut === 'archive'` en six endroits. Mesuré le 8 novembre
  // 2026 sur un dossier clôturé : le statut réel était **écrasé**, `archive`
  // restait absent, la date et l'auteur restaient vides, et les deux gardes du
  // serveur tombaient. Dans l'autre sens, un dossier archivé par la vraie route
  // s'affichait dans « Dossiers clôturés », et l'onglet des archives annonçait
  // zéro (n° 5.f.73).
  //
  // Le défaut était hors d'atteinte — la page n'était dans aucune barre. C'est
  // précisément pourquoi il faut un garde de **forme** : aucune ronde ne peut
  // cliquer un bouton que rien n'affiche, et l'écran sera rendu au menu le jour
  // où la maîtrise d'ouvrage le décidera. Le garde tient la correction d'ici là.
  //
  // Les plans de planification, eux, portent légitimement `statut === 'archive'`
  // (`exec-app.js`, la liste des plans archivés) : le garde ne regarde donc que
  // les porteurs dont le nom désigne un dossier.
  {
    const fautes = [];
    // Commentaires retirés : ce bloc-ci cite les deux formes qu'il interdit, et
    // un garde qui se prend lui-même pour un défaut ne garde rien.
    const sansCommentaires = (t) => t
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/(^|[^:])\/\/.*$/gm, '$1');
    const ECRIT = /statut\s*:\s*'archive'/g;
    const LIT = /\b(d|doss|dossier|dos)\.statut\s*[!=]==\s*'archive'/g;
    fichiers.filter((f) => /(public\/modules\/execution|src\/modules\/execution)\/.*\.js$/
      .test(f.replace(/\\/g, '/')))
      .forEach((f) => {
        const texte = sansCommentaires(fs.readFileSync(f, 'utf8'));
        for (const m of texte.matchAll(ECRIT)) {
          fautes.push(`${relatif(f)} : écrit ${m[0]}`);
        }
        for (const m of texte.matchAll(LIT)) {
          fautes.push(`${relatif(f)} : lit ${m[0]}`);
        }
      });
    verifier('aucun code de SURV ne prend « archivé » pour un statut de dossier',
      fautes.length === 0, fautes.join(' · '));
  }

  // Un sélecteur défini deux fois dans la même feuille, c'est une règle qui en
  // annule une autre — la source de plusieurs corrections déjà passées ici.
  const doublons = [];
  fichiers.filter((f) => f.endsWith('.css')).forEach((f) => {
    const texte = fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const vus = new Map();
    // Sélecteurs de premier niveau seulement : ceux d'une media query
    // redéfinissent volontairement les mêmes règles.
    let profondeur = 0;
    let debut = 0;
    for (let i = 0; i < texte.length; i += 1) {
      const c = texte[i];
      if (c === '{') {
        if (profondeur === 0) {
          const sel = texte.slice(debut, i).trim().replace(/\s+/g, ' ');
          if (sel && !sel.startsWith('@')) vus.set(sel, (vus.get(sel) || 0) + 1);
        }
        profondeur += 1;
      } else if (c === '}') {
        profondeur -= 1;
        if (profondeur === 0) debut = i + 1;
      }
    }
    [...vus.entries()].filter(([, n]) => n > 1)
      .forEach(([sel, n]) => doublons.push(`${relatif(f)} : « ${sel} » ×${n}`));
  });
  // Les redéfinitions existantes sont recensées : la suite refuse qu'il s'en
  // ajoute, sans exiger de toutes les résoudre d'un coup.
  verifier('pas de nouvelle redéfinition de sélecteur CSS',
    doublons.length <= DOUBLONS_CSS_TOLERES, `${doublons.length} redéfinition(s) — ${doublons.slice(0, 6).join(' · ')}`);

  // ── Cellules d'actions : elles restent des cellules ──
  // Passer un « td » en flex ou en grid le sort du modèle tabulaire : sa
  // hauteur ne suit plus celle de la ligne, et les traits de séparation ne
  // s'alignent plus sur les colonnes voisines. Le défaut s'est présenté trois
  // fois ; la suite le refuse désormais d'emblée. La disposition des boutons se
  // fait dans un élément intérieur, jamais sur la cellule.
  // Classes qui habillent une cellule de tableau sans le dire dans leur nom.
  // Chaque entrée est un « td » : la règle vaut donc pour elle aussi.
  const CLASSES_CELLULES = new Set(['.mes-actions', '.ramp-cell-actions', '.exec-actions-cell']);

  const cellulesEnFlex = [];
  fichiers.filter((f) => f.endsWith('.css')).forEach((fichier) => {
    const texte = fs.readFileSync(fichier, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const regles = texte.match(/[^{}]+\{[^{}]*\}/g) || [];
    regles.forEach((regle) => {
      const [selBrut, corps] = regle.split('{');
      const sel = selBrut.trim().replace(/\s+/g, ' ');
      if (sel.startsWith('@') || !sel) return;
      // C'est le dernier maillon du sélecteur qui dit ce que la règle habille :
      // « .actions-cell .btn » vise le bouton, « .actions-cell » la cellule.
      const cible = (bout) => bout.split(/[\s>+~]+/).filter(Boolean).pop() || '';
      const estCellule = sel.split(',').some((bout) => {
        const dernier = cible(bout.trim()).replace(/[:[].*$/, '');
        // « td », et toute classe qui nomme une cellule d'actions — quel que
        // soit l'ordre des mots : actions-cell, cell-actions, td-actions, ou
        // simplement « …-actions » comme .mes-actions, qui porte une cellule.
        return /^td([.#]|$)/.test(dernier)
          || /(^|-)(cell-actions|actions-cell|td-actions)$/.test(dernier)
          || CLASSES_CELLULES.has(dernier);
      });
      if (!estCellule) return;
      if (/display:\s*(flex|inline-flex|grid|inline-grid)/.test(corps)) {
        cellulesEnFlex.push(`${relatif(fichier)} : « ${sel} »`);
      }
    });
  });
  // Le même défaut s'écrit aussi dans les gabarits, en style en ligne :
  // « <td style="display:flex;…"> ». La lecture des seules feuilles l'avait
  // laissé passer neuf fois.
  fichiers.filter((f) => f.endsWith('.js')).forEach((fichier) => {
    const texte = fs.readFileSync(fichier, 'utf8');
    for (const m of texte.matchAll(/<t[dh]\b[^>]*\bstyle="[^"]*display:\s*(?:flex|inline-flex|grid|inline-grid)/g)) {
      cellulesEnFlex.push(`${relatif(fichier)}:${texte.slice(0, m.index).split('\n').length} (style en ligne)`);
    }
  });
  verifier('aucune cellule de tableau mise en flex ou en grille',
    cellulesEnFlex.length === 0, cellulesEnFlex.join(' · '));

  // ── Une frappe d'agent ne s'écrit jamais crue dans un attribut ──
  // Le terme de recherche est réinjecté dans « value » à chaque rendu. Sans
  // échappement, une valeur qui porte un guillemet referme l'attribut et ce
  // qui suit devient du balisage : cinq champs du Profil de Risque en sont
  // sortis ainsi. La règle vaut pour toute valeur de filtre — ce sont les
  // seules que l'utilisateur compose lui-même.
  const crues = [];
  const VALEUR_CRUE = /\bvalue="\$\{\s*(?!(?:[\w$.]*(?:[Ee]sc|Attr)\s*\())[\w$.]*\b(?:search|recherche|filtre|query)\b[\w$.]*\s*(?:\|\|[^}]*)?\}"/g;
  fichiers.filter((f) => f.endsWith('.js')).forEach((fichier) => {
    const texte = fs.readFileSync(fichier, 'utf8');
    for (const m of texte.matchAll(VALEUR_CRUE)) {
      crues.push(`${relatif(fichier)}:${texte.slice(0, m.index).split('\n').length}`);
    }
  });
  verifier("aucun terme de recherche rendu dans un attribut sans échappement",
    crues.length === 0, crues.join(' · '));

  // ── i18n.js ne se charge pas seul ──
  // Il pose le thème enregistré dès sa dernière ligne, en appelant
  // `oasisThemeEnregistre`. Une page qui l'oublie s'arrête là, sur une
  // référence absente, et les lignes suivantes ne s'exécutent jamais — c'est
  // arrivé à la page des témoins de connexion, sans que rien ne le dise.
  const orphelines = [];
  pagesHtml().forEach((fichier) => {
    const html = fs.readFileSync(fichier, 'utf8');
    const balises = html.match(/<script\s+src="[^"]+"/g) || [];
    const rang = (src) => balises.findIndex((b) => b.includes(src));
    const i18n = rang('/js/i18n.js');
    if (i18n < 0) return;
    // Le répertoire n'est pas fixé : le socle passe en TypeScript fichier par
    // fichier (ADR-003, 5.b), et le même fichier est servi depuis `shared/js/`
    // avant conversion, `shared/app/` après. Nommer un seul des deux ferait
    // **cesser ce garde-fou de couvrir la page le jour de la conversion**, sans
    // rien dire — c'est exactement ce qui est arrivé au garde-fou des magasins
    // de module quand la fabrique a pris des options.
    const theme = balises.findIndex((b) => /\/shared\/(js|app)\/oasis-theme\.js/.test(b));
    if (theme < 0 || theme > i18n) orphelines.push(relatif(fichier));
  });
  verifier('toute page qui charge i18n.js charge d’abord oasis-theme.js',
    orphelines.length === 0, orphelines.join(' · '));

  // ── Aucune page ne charge un fichier du socle depuis son ancien chemin ──
  //
  // Le socle passe en TypeScript fichier par fichier. Chaque conversion déplace
  // le fichier servi de `shared/js/` vers `shared/app/`, et il faut basculer la
  // balise des neuf pages. Une page oubliée demanderait un fichier qui n'existe
  // plus : le navigateur rend 404, la page continue de se charger, et les
  // globales manquent — un écran qui s'arrête sur `oasisNomTheme is not a
  // function`, ou pire, qui ne s'arrête pas.
  //
  // Les fichiers suivis par git, lus par les deux garde-fous d'anciens chemins
  // qui suivent — celui du socle et celui des répertoires de module. Calculés
  // une fois : deux appels à `git ls-files` auraient divergé le jour où l'un des
  // deux filtres change.
  // ── Les fichiers suivis **et ceux qui ne le sont pas encore** ──
  //
  // `git ls-files` seul ne voit pas un fichier nouveau : il est non suivi jusqu'à
  // son premier ajout. Les deux garde-fous d'anciens chemins passaient donc au
  // vert sur un fichier qui vient d'être écrit, et ne mordaient qu'**après** le
  // commit — c'est-à-dire au moment précis où l'on a cessé de regarder.
  //
  // Mesuré le 7 octobre 2026 : la conversion de deux pages du portail a été
  // déclarée verte, puis le contrôle a dénoncé six mentions à la campagne
  // suivante, les fichiers étant devenus suivis entre-temps.
  //
  // `--others --exclude-standard` ajoute les fichiers non suivis que `.gitignore`
  // n'exclut pas : les paquets construits restent donc dehors, et un fichier en
  // cours d'écriture est lu comme les autres.
  const fichiersSuivis = execSync('git ls-files -z --cached --others --exclude-standard',
    { cwd: RACINE, maxBuffer: 32 * 1024 * 1024 })
    .toString().split('\0').filter(Boolean)
    .filter((f) => /\.(js|mjs|ts|tsx|html|json|md|yml|sh)$/.test(f))
    // Ce fichier nomme les chemins pour les détecter : il ne se dénonce pas.
    .filter((f) => f !== 'tests/smoke/taille.smoke.js')
    // ── `docs/` tient le récit, non les gestes — et c'est un choix, pas un accident ──
    //
    // Un ADR doit pouvoir écrire le chemin qu'il raconte avoir supprimé. ADR-003
    // en nomme trois, et le garde-fou du socle **ne les voit pas** : non parce
    // qu'on l'a décidé, mais parce que l'indentation du Markdown place plus de
    // douze caractères entre `'js',` et le nom de fichier à la ligne suivante,
    // et que sa fenêtre s'arrête à douze. Il y échappe par chance.
    //
    // Le second garde-fou, écrit le 6 octobre, les a vus — et a dénoncé le texte
    // même qui l'annonçait. La règle est donc posée explicitement plutôt que
    // laissée à la largeur d'un retrait :
    //
    //   · `docs/` — les ADR, les plans, les comptes rendus : **hors de portée**.
    //     Ce qui s'y écrit est de l'histoire, et l'histoire a le droit de nommer
    //     ce qui n'existe plus ;
    //   · tout le reste — y compris `README.md` et `DEPLOYMENT.md` à la racine,
    //     qui donnent des **gestes** qu'on recopie : **en portée**. Un chemin
    //     mort dans une instruction est un chemin qu'un exploitant va taper.
    .filter((f) => !f.startsWith('docs/'));

  // Le détecteur ne tient pas de liste : il lit `frontend/socle/globales/`. Un
  // fichier converti y est, donc son ancien chemin ne doit plus être demandé.
  const sas = path.join(RACINE, 'frontend', 'socle', 'globales');
  if (!fs.existsSync(sas)) {
    horsPortee('aucune page ne charge un fichier du socle converti depuis son ancien chemin',
      'aucun fichier du socle converti');
  } else {
    const convertis = fs.readdirSync(sas).filter((f) => f.endsWith('.ts')).map((f) => f.replace(/\.ts$/, ''));
    const fautives = [];
    // ── Tout fichier suivi, et non les seules pages ──
    //
    // Première écriture : les pages HTML seulement. Insuffisant, et la
    // conversion d'`oasis-dates` l'a dit — une épreuve de la suite « socle »
    // chargeait le fichier par son ancien chemin dans une machine virtuelle, et
    // la campagne entière est tombée sur un `ENOENT`. La suite « traductions »
    // en nommait deux autres, qui auraient cédé aux conversions suivantes.
    //
    // Le chemin d'un fichier du socle se déduit désormais du sas
    // (`harness.cheminSocle`), et ce garde-fou vérifie que **plus personne** ne
    // l'écrit en dur : ni une page, ni une suite, ni un script.
    //
    // ── Et le détecteur voit les deux formes, parce que la première écriture
    // n'en voyait qu'une ──
    //
    // Il cherchait la chaîne littérale `shared/js/<nom>.js`. Or la ligne qui est
    // réellement tombée l'assemblait **par segments** :
    //
    //     path.join(__dirname, '..', '..', 'public', 'shared', 'js', 'oasis-dates.js')
    //
    // La chaîne littérale n'y figure nulle part. **Le garde-fou n'aurait pas
    // attrapé le défaut pour lequel il était écrit** — mesuré en le
    // réintroduisant. On cherche donc les trois morceaux dans l'ordre et à
    // courte distance, ce qui couvre le chemin écrit d'un trait comme le chemin
    // assemblé.
    const nommeEnDur = (texte, nom) => new RegExp(
      `shared['"\\s,/\\\\)(.]{0,12}js['"\\s,/\\\\)(.]{0,12}${nom.replace(/-/g, '\\-')}\\.js`,
    ).test(texte);
    fichiersSuivis.forEach((rel) => {
      const chemin = path.join(RACINE, rel);
      if (!fs.existsSync(chemin)) return;
      const texte = fs.readFileSync(chemin, 'utf8');
      convertis.forEach((nom) => {
        if (nommeEnDur(texte, nom)) fautives.push(`${rel} → ${nom}`);
      });
    });
    verifier('aucun fichier ne nomme un fichier du socle converti par son ancien chemin',
      fautives.length === 0,
      fautives.length ? fautives.join(' · ')
        : `${convertis.length} converti(s), ${fichiersSuivis.length} fichiers suivis lus`);
  }

  // ── Le même garde-fou, pour les répertoires de module (ADR-003, 5.c) ──
  //
  // Un module converti en React perd son `public/modules/<nom>/js/` : son code
  // est construit vers `public/modules/<nom>/app/`. DROITS a été le premier à le
  // perdre entièrement, le 6 octobre 2026.
  //
  // Le garde-fou du socle ne couvre que `shared/js` : il ne dirait rien d'une
  // page qui charge encore `/modules/droits/js/dr-i18n.js` — c'est-à-dire d'un
  // **404 sur un écran entier**. Celui-ci le dit, et il se déduit du même
  // signe : un module est converti quand il porte un `frontend/<nom>/main.tsx`,
  // non quand une liste le déclare.
  //
  // Les cinq modules qui suivront le perdront à leur tour ; ce garde-fou est
  // écrit maintenant pour qu'aucun n'ait à s'en souvenir.
  const convertisModules = fs.readdirSync(path.join(RACINE, 'frontend'), { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name !== 'socle'
      && fs.existsSync(path.join(RACINE, 'frontend', e.name, 'main.tsx')))
    .map((e) => e.name)
    // Un module dont le `js/` existe encore n'est pas converti : la cohabitation
    // est permise le temps d'une conversion, et l'interdire casserait l'étape
    // intermédiaire.
    .filter((nom) => !fs.existsSync(path.join(RACINE, 'public', 'modules', nom, 'js')));
  if (!convertisModules.length) {
    horsPortee('aucun fichier ne nomme le « js » d’un module converti',
      'aucun module n’a perdu son répertoire « js »');
  } else {
    // Mêmes séparateurs tolérés que pour le socle, et pour la même raison : le
    // chemin assemblé par `path.join` ne porte pas la chaîne littérale.
    const moduleEnDur = (texte, nom) => new RegExp(
      `modules['"\\s,/\\\\)(.]{0,12}${nom}['"\\s,/\\\\)(.]{0,12}js['"\\s,/\\\\)(.]{0,4}`,
    ).test(texte);
    const coupables = [];
    fichiersSuivis.filter((f) => f !== 'tests/smoke/traductions.smoke.js').forEach((rel) => {
      const chemin = path.join(RACINE, rel);
      if (!fs.existsSync(chemin)) return;
      const texte = fs.readFileSync(chemin, 'utf8');
      convertisModules.forEach((nom) => {
        if (moduleEnDur(texte, nom)) coupables.push(`${rel} → ${nom}`);
      });
    });
    verifier('aucun fichier ne nomme le « js » d’un module converti',
      coupables.length === 0,
      coupables.length ? coupables.join(' · ')
        : `${convertisModules.length} converti(s) : ${convertisModules.join(', ')}`);
  }

  // ── Aucun shell de module ne rend un bouton que le socle efface ──
  //
  // `module-chrome.js` **vide** `.sidebar-header` pour y poser la marque OASIS, et
  // son observateur le refait à chaque rendu du module. Tout ce qu'un shell met
  // dans ce conteneur est donc détruit avant qu'un œil le voie.
  //
  // MESURES et RAMP y rendaient chacun un bouton « Retour au portail ». Personne
  // n'a jamais pu en cliquer un (ADR-003, 5.e.8), et **aucune mesure ne pouvait le
  // dire** : le contrôle du navigateur, qui compte les boutons dans le DOM, reste
  // vert — le bouton n'est dans aucun DOM. Contre-essayé, et c'est ce vert qui a
  // fait écrire ce contrôle-ci.
  //
  // D'où un garde de **source** : le nom de classe ne doit pas figurer dans ce que
  // les écrans rendent. Les deux contrôles sont complémentaires et ni l'un ni
  // l'autre suffisant — celui du DOM voit un bouton rendu ailleurs et vivant,
  // celui-ci voit un balisage mort ; aucun des deux ne voit les deux.
  //
  // Le socle est hors de portée : c'est lui qui **définit** la classe effacée, et
  // sa feuille de style la met en forme pour les shells d'avant la reprise.
  {
    const MORT = 'btn-back-portal';
    const sources = [];
    const ajoute = (racine, saufApp) => {
      if (!fs.existsSync(racine)) return;
      (function parcourir(rep) {
        for (const e of fs.readdirSync(rep, { withFileTypes: true })) {
          const c = path.join(rep, e.name);
          if (e.isDirectory()) { if (!(saufApp && e.name === 'app')) parcourir(c); }
          else if (/\.(js|ts|tsx|html)$/.test(e.name)) sources.push(c);
        }
      }(racine));
    };
    ajoute(path.join(RACINE, 'public', 'modules'), true);
    ['droits', 'execution', 'mesures', 'planification', 'profil_risque', 'ramp']
      .forEach((m) => ajoute(path.join(RACINE, 'frontend', m), false));

    const coupables = sources
      .filter((f) => new RegExp(MORT).test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(RACINE, f));

    // La feuille de style du socle non plus ne doit plus l'habiller. Elle a
    // longtemps été hors de portée de ce garde, au motif qu'elle servait « les
    // shells d'avant la reprise » ; tous sont repris, et les règles sont
    // retirées (n° 5.f.12). Une mise en forme sans porteur est du code mort qui
    // se lit comme une intention.
    //
    // Les commentaires sont retirés avant la mesure, et ce n'est pas un détail :
    // la première version de ce contrôle a **rougi sur la note qui expliquait la
    // suppression**. Un garde qui interdit un nom jusque dans la prose qui en
    // raconte l'histoire empêche d'écrire cette histoire. Il porte sur les
    // **déclarations**, pas sur ce qui les commente — même leçon que le
    // blanchiment des commentaires du relevé des gestes.
    const feuilleModule = fs.readFileSync(
      path.join(RACINE, 'public', 'shared', 'css', 'oasis-module.css'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    verifier('la feuille de style des modules n’habille plus le bouton effacé',
      !/btn-back-portal/.test(feuilleModule));

    verifier('aucun shell de module ne rend un bouton que le socle efface',
      coupables.length === 0,
      coupables.length
        ? `${coupables.join(' · ')} → « ${MORT} » vit dans un conteneur que module-chrome.js vide`
        : `${sources.length} fichier(s) d’écran relevé(s), aucun « ${MORT} »`);
  }

  // ── Aucun module n'adresse au portail un message que rien n'écoute ──
  //
  // Un écran de module vit dans un cadre. Il ne partage **rien** avec le
  // portail : pas de globales, pas de scripts communs — les six pages de module
  // ne chargent aucun `/app/*.js`. La seule voie est `postMessage`, et un
  // `postMessage` dont le type ne correspond à aucun écouteur **ne lève pas** :
  // il part, et il tombe.
  //
  // C'est le mode de défaillance le plus coûteux de ce dépôt, sous une forme que
  // ni le compilateur ni aucune suite ne voyait. Mesuré le 13 octobre 2026
  // (ADR-003, 5.e.5) : **sept types envoyés sur douze n'avaient aucun écouteur.**
  //
  //   · `oasis:back-to-portal`, envoyé par MESURES et RAMP, quand l'hôte écoute
  //     `oasis:back-portal` — deux caractères d'écart, et un retour au portail
  //     qui ne part pas ;
  //   · cinq `<prefixe>:unauthenticated`, vestiges d'avant que l'enveloppe du
  //     socle ne reprenne le 401 à son compte.
  //
  // ── Ce contrôle dit l'un et pas l'autre, et il faut le savoir ──
  //
  // Il refuse un message **envoyé sans écouteur**. Il ne dit rien d'un écouteur
  // sans émetteur : c'est l'erreur bénigne des deux, et l'exiger interdirait
  // d'écrire l'hôte avant le module.
  //
  // Les types écoutés sont **lus dans le code de l'écouteur** — les égalités
  // `data.type === '…'` et les motifs `data.type.endsWith('…')` —, et non tenus
  // dans une liste ici : une liste aurait divergé, et c'est précisément la faute
  // qu'on garde. Si aucun écouteur ne se lit, le contrôle **refuse** au lieu de
  // passer : un dépôt sans écouteur et un relevé aveugle se ressemblent.
  {
    const dossiersEnvoi = [
      path.join(RACINE, 'public', 'modules'),
      path.join(RACINE, 'frontend'),
    ];
    const lisibles = (racine) => {
      const sortie = [];
      if (!fs.existsSync(racine)) return sortie;
      (function parcourir(rep) {
        for (const e of fs.readdirSync(rep, { withFileTypes: true })) {
          const c = path.join(rep, e.name);
          if (e.isDirectory()) { if (e.name !== 'app') parcourir(c); }
          else if (/\.(js|ts|tsx|html)$/.test(e.name)) sortie.push(c);
        }
      }(racine));
      return sortie;
    };
    const fichiersMessages = dossiersEnvoi.flatMap(lisibles);

    // Les écouteurs d'abord : sans eux, rien à comparer.
    const exacts = new Set();
    const motifs = [];
    let ecouteurs = 0;
    for (const f of fichiersMessages) {
      const texte = fs.readFileSync(f, 'utf8');
      if (!/addEventListener\(\s*['"]message['"]/.test(texte)) continue;
      ecouteurs += 1;
      for (const m of texte.matchAll(/\.type\s*===\s*['"]([^'"]+)['"]/g)) exacts.add(m[1]);
      for (const m of texte.matchAll(/\.type\.endsWith\(\s*['"]([^'"]+)['"]/g)) {
        motifs.push({ forme: `*${m[1]}`, teste: (t) => t.endsWith(m[1]) });
      }
      for (const m of texte.matchAll(/\.type\.startsWith\(\s*['"]([^'"]+)['"]/g)) {
        motifs.push({ forme: `${m[1]}*`, teste: (t) => t.startsWith(m[1]) });
      }
    }

    // Puis les envois : `postMessage({ type: '…' })` adressé à une autre fenêtre.
    const envois = [];
    for (const f of fichiersMessages) {
      const texte = fs.readFileSync(f, 'utf8');
      for (const m of texte.matchAll(/postMessage\(\s*\{[^}]*type:\s*['"]([^'"]+)['"]/g)) {
        envois.push({
          type: m[1],
          ou: `${path.relative(RACINE, f)}:${texte.slice(0, m.index).split('\n').length}`,
        });
      }
    }

    const ecoute = (t) => exacts.has(t) || motifs.some((p) => p.teste(t));
    const orphelins = envois.filter((e) => !ecoute(e.type));

    if (!ecouteurs || (!exacts.size && !motifs.length)) {
      verifier('aucun module n’adresse au portail un message que rien n’écoute',
        false,
        'refus : aucun type écouté relevé — le relevé ne lit plus les écouteurs,'
        + ' et un dépôt sans écouteur lui ressemblerait');
    } else {
      const relevees = [...exacts, ...motifs.map((p) => p.forme)].sort();
      verifier('aucun module n’adresse au portail un message que rien n’écoute',
        orphelins.length === 0,
        orphelins.length
          ? orphelins.map((e) => `${e.type} ← ${e.ou}`).join(' · ')
          : `${envois.length} envoi(s), ${relevees.length} type(s) écouté(s) : ${relevees.join(', ')}`);
    }
  }

  // ── Aucun attribut de gestionnaire n'a d'espace avant son « = » ──
  //
  // C'est l'**hypothèse** sur laquelle repose le relevé des gestes depuis le
  // 14 octobre 2026, et une hypothèse qui n'est pas gardée est une hypothèse qui
  // tombe un jour sans bruit.
  //
  // L'extracteur distinguait mal deux choses qui s'écrivent presque pareil :
  //
  //     <select onchange="orgTypeChanged()">        ← un attribut de balisage
  //     let onchange = ' onchange="…"';             ← du JavaScript
  //
  // Il lisait la seconde comme la première, et en tirait le nom de geste
  // `onchange="orgTypeChanged()"` — un nom qui n'existe pas. Relevé sur tout le
  // dépôt : **aucun attribut n'a d'espace avant son `=`**, et toutes les
  // occurrences de `on<événement> =` sont des affectations. L'extracteur exige
  // donc `on<événement>=`, collé.
  //
  // Le prix de cette exigence est ce contrôle : un attribut écrit
  // `onclick = "x()"` serait **ignoré du relevé**, donc absent du dénominateur,
  // donc jamais à couvrir — la défaillance silencieuse dans le sens flatteur.
  // Ici, il fait rougir la campagne.
  {
    const EVENEMENTS = ['click', 'change', 'submit', 'input', 'blur', 'mousedown',
      'dragstart', 'dragover', 'dragleave', 'drop'];
    // Un attribut, et non une affectation : il est **dans une balise**, donc
    // précédé d'un nom d'élément ou d'un autre attribut sur la même ligne.
    const motif = new RegExp(`<[a-zA-Z][^>\n]*\\son(${EVENEMENTS.join('|')})\\s+=`);
    const sources = [];
    const ajoute = (racine) => {
      if (!fs.existsSync(racine)) return;
      (function parcourir(rep) {
        for (const e of fs.readdirSync(rep, { withFileTypes: true })) {
          const c = path.join(rep, e.name);
          if (e.isDirectory()) { if (e.name !== 'app' && e.name !== 'node_modules') parcourir(c); }
          else if (/\.(js|ts|tsx|html)$/.test(e.name)) sources.push(c);
        }
      }(racine));
    };
    ajoute(path.join(RACINE, 'public'));
    ajoute(path.join(RACINE, 'frontend'));
    const coupables = sources
      .filter((f) => motif.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.relative(RACINE, f));
    verifier('aucun attribut de gestionnaire n’a d’espace avant son « = »',
      coupables.length === 0,
      coupables.length
        ? `${coupables.join(' · ')} — le relevé des gestes ne le verrait pas, et le geste manquerait au dénominateur`
        : `${sources.length} fichier(s) relevé(s), ${EVENEMENTS.length} événements`);
  }

  // ── L'inventaire des gestes d'un écran ne dérive pas en silence ──
  //
  // ADR-003, suite n° 5.c : chaque écran est mesuré avant d'être réécrit. La
  // mesure de couverture elle-même demande un navigateur et vit dans
  // `scripts/relever-gestes.js` ; ce contrôle-ci garde son **dénominateur**.
  //
  // Pourquoi il existe : le relevé du portail du 6 octobre 2026 annonçait
  // **quarante gestes**. Il y en a **cent vingt et un** — les quarante étaient
  // ceux d'`app.js`, et le portail porte neuf fichiers. Un relevé fait à la main
  // compte le fichier qu'on regarde, et une couverture dont le dénominateur est
  // faux est une couverture fausse, **dans le sens rassurant**.
  //
  // Le relevé est donc figé, et comparé à chaque campagne. Un geste ajouté sans
  // que le relevé soit refait fait tomber ce contrôle, et la conduite à tenir est
  // dans son message.
  //
  // ── Ce qu'il compare, et ce qu'il laisse passer **exprès** ──
  //
  // Les **noms** et le **nombre d'occurrences** : ce dont la couverture est
  // faite. Pas les numéros de ligne. Mesuré le 12 novembre 2026 en comparant les
  // relevés entrée par entrée : `gestes-profil_risque.json`, figé le 5 novembre,
  // porte des lignes que `pr-parametres.js` a déplacées le 7 — et ce contrôle
  // est resté vert, à juste titre, puisque aucun geste n'avait bougé.
  //
  // Les faire entrer dans la comparaison ferait rougir une campagne pour un
  // commentaire ajouté au-dessus d'un bouton, et coûterait un relevé de quinze
  // minutes à chaque fois. Les numéros de ligne du relevé figé sont donc une
  // **commodité de lecture**, non une mesure : qui s'y fie doit refaire le
  // relevé.
  const releves = fs.readdirSync(path.join(RACINE, 'tests', 'smoke'))
    .filter((f) => /^gestes-[a-z_]+\.json$/.test(f));
  if (!releves.length) {
    horsPortee('l’inventaire des gestes de chaque écran est à jour', 'aucun relevé figé');
  } else {
    const { relever, ECRANS } = require(path.join(RACINE, 'scripts', 'relever-gestes.js'));
    const derives = [];
    releves.forEach((f) => {
      const quoi = f.replace(/^gestes-|\.json$/g, '');
      const ecran = ECRANS[quoi];
      if (!ecran) { derives.push(`${quoi} : relevé figé sans écran déclaré`); return; }
      const fige = JSON.parse(fs.readFileSync(path.join(RACINE, 'tests', 'smoke', f), 'utf8'));
      const maintenant = relever(ecran.sources());
      const nomsFiges = new Set((fige.gestes || []).map((g) => g.nom));
      const nomsActuels = new Set(maintenant.map((g) => g.nom));
      const apparus = [...nomsActuels].filter((n) => !nomsFiges.has(n));
      const disparus = [...nomsFiges].filter((n) => !nomsActuels.has(n));
      if (apparus.length) derives.push(`${quoi} : ${apparus.length} geste(s) apparu(s) — ${apparus.slice(0, 4).join(', ')}`);
      if (disparus.length) derives.push(`${quoi} : ${disparus.length} geste(s) disparu(s) — ${disparus.slice(0, 4).join(', ')}`);
      if (maintenant.length !== fige.occurrences) {
        derives.push(`${quoi} : ${maintenant.length} occurrences contre ${fige.occurrences} figées`);
      }
    });
    // ── Le chiffre est **imprimé**, et non gardé pour les mauvais jours ──
    //
    // `verifier` n'écrit son détail qu'en cas d'échec. La dispense d'écran de
    // SURV se justifie précisément par le fait que « 0/310 » reste sous les yeux
    // à chaque campagne — et cette justification était **fausse** quand elle a
    // été écrite : le chiffre n'apparaissait nulle part sur une campagne verte.
    //
    // Trouvé en relisant la sortie de la campagne pour vérifier ce que je venais
    // d'affirmer. Une couverture qu'on ne voit que lorsqu'elle tombe n'est pas
    // une couverture suivie.
    releves.forEach((f) => {
      const quoi = f.replace(/^gestes-|\.json$/g, '');
      const d = JSON.parse(fs.readFileSync(path.join(RACINE, 'tests', 'smoke', f), 'utf8'));
      // ── « Non mesuré » ne se dit pas comme « 0 % » ──
      //
      // Cinq écrans n'ont pas encore de suite de navigateur. Imprimer
      // « 0/207 exercés » pour eux serait écrire un chiffre juste et une phrase
      // fausse : le zéro serait celui de la mesure, non de l'écran, et rien ne
      // permettrait de les distinguer à la lecture.
      if (d.sansSuite) {
        console.log(`    ◌ gestes de « ${quoi} » : ${d.gestesNommes} noms,`
          + ` ${d.occurrences} occurrences — couverture non mesurée, pas de suite de navigateur`);
        return;
      }
      console.log(`    ◌ gestes de « ${quoi} » : ${d.exerces}/${d.gestesNommes} exercés,`
        + ` ${d.occurrences} occurrences, ${d.indecidables} indécidable(s)`);
    });
    verifier('l’inventaire des gestes de chaque écran est à jour',
      derives.length === 0,
      derives.length ? `${derives.join(' · ')} — refaire : node scripts/relever-gestes.js <écran>`
        : releves.map((f) => {
          const d = JSON.parse(fs.readFileSync(path.join(RACINE, 'tests', 'smoke', f), 'utf8'));
          const n = f.replace(/^gestes-|\.json$/g, '');
          return d.sansSuite ? `${n} ${d.gestesNommes} noms, non mesuré`
            : `${n} ${d.exerces}/${d.gestesNommes} exercés`;
        }).join(', '));
  }

  // ── Tout geste non exercé est **déclaré**, avec sa raison ──
  //
  // Le relevé dit que 14 des 78 gestes du portail sont exercés. Les 64 autres ne
  // sont pas une zone d'ombre : chacun est inscrit dans
  // `tests/smoke/gestes-non-couverts.json` avec le motif qui le dispense — il
  // écrit des données, il quitte la session, il demande un régime que la suite
  // n'ouvre pas, ou il reste simplement à faire.
  //
  // **Ce contrôle est ce qui rend la décision durable.** Sans lui, « on verra
  // plus tard » s'écrit une fois et ne se relit jamais ; la liste grossit à
  // chaque geste ajouté, et le jour de la réécriture personne ne sait plus ce
  // qui était un choix et ce qui était un oubli.
  //
  // Il mord dans **les deux sens**, et le second compte autant que le premier :
  //
  //   · un geste non exercé **et non déclaré** le fait tomber — c'est l'oubli ;
  //   · un geste déclaré qui **est** exercé le fait tomber aussi. Une dispense
  //     périmée est une dispense qui ment, et c'est elle qu'on finit par croire.
  //
  // ── Une couverture **déclarée**, pour un écran qui n'en est qu'au début ──
  //
  // Le portail déclare ses gestes non exercés **un par un** : dix-huit motifs,
  // et c'est tenable parce qu'il en a 84 et qu'il en couvre 66.
  //
  // SURV en a **310** et sa suite de navigateur, écrite le 14 octobre 2026, en
  // couvre **1** — elle monte l'écran et parcourt ses sept pages, ce qui exerce
  // `execNavigateTo` et rien d'autre. Trois cent neuf motifs produiraient une
  // liste que personne ne relirait, c'est-à-dire l'inverse de ce que ce contrôle
  // cherche.
  //
  // Un écran peut donc déclarer `_couverture_declaree: <n>` au lieu de ses
  // motifs. Ce n'est pas un trou dans le garde-fou, et pour trois raisons :
  //
  //   · **le chiffre est imprimé** à chaque campagne par le contrôle ci-dessus —
  //     « gestes de « execution » : 1/310 exercés » est écrit noir sur blanc ;
  //   · **le nombre déclaré doit être le nombre mesuré.** C'est tout l'intérêt
  //     de la forme : la dispense n'est pas une phrase vague mais **une mesure
  //     figée**, et elle rougit dans les deux sens — un geste couvert de plus
  //     comme un geste perdu ;
  //   · elle est **transitoire par construction** : chaque suite n° 0.c la fera
  //     monter, et le jour où la couverture approchera son plafond, on passera
  //     aux motifs geste par geste comme pour le portail.
  //
  // La première écriture de ce mécanisme déclarait `_aucun_parcours` — une
  // phrase, sans chiffre. Elle est devenue fausse **le jour même**, dès que la
  // suite de SURV a couvert son premier geste, et elle n'aurait rien dit si la
  // couverture avait *baissé*. Une dispense sans chiffre ne se vérifie pas.
  const dispenses = path.join(RACINE, 'tests', 'smoke', 'gestes-non-couverts.json');
  if (!releves.length || !fs.existsSync(dispenses)) {
    horsPortee('tout geste non exercé est déclaré avec sa raison',
      releves.length ? 'gestes-non-couverts.json absent' : 'aucun relevé figé');
  } else {
    const declare = JSON.parse(fs.readFileSync(dispenses, 'utf8'));
    const ecarts = [];
    releves.forEach((f) => {
      const quoi = f.replace(/^gestes-|\.json$/g, '');
      const fige = JSON.parse(fs.readFileSync(path.join(RACINE, 'tests', 'smoke', f), 'utf8'));
      // Les motifs portent une clé par geste ; celles qui commencent par « _ »
      // sont les intertitres qui expliquent un bloc, non des gestes.
      const motifs = Object.keys(declare[quoi] || {}).filter((k) => !k.startsWith('_'));
      const couvertureDeclaree = (declare[quoi] || {})._couverture_declaree;
      // ── Un écran sans suite déclare qu'il n'est pas mesuré, et rien d'autre ──
      //
      // La tentation serait de lui faire déclarer `_couverture_declaree: 0` : le
      // garde-fou passerait, et le dépôt porterait l'écrit « couverture 0 » là
      // où la vérité est « couverture inconnue ». Un zéro déclaré se lit comme
      // une mesure, et celui-là n'en est pas une. On exige donc la forme qui dit
      // ce qui est — et l'on **refuse** un chiffre, qui dirait ce qui n'est pas.
      if (fige.sansSuite) {
        const dit = (declare[quoi] || {})._couverture_non_mesuree;
        if (dit !== true) {
          ecarts.push(`${quoi} : relevé sans suite de navigateur — déclarer`
            + ' `_couverture_non_mesuree: true`, et non un chiffre');
        } else if (typeof couvertureDeclaree === 'number') {
          ecarts.push(`${quoi} : sans suite de navigateur, mais déclare une couverture`
            + ` de ${couvertureDeclaree} — un zéro déclaré se lit comme une mesure`);
        }
        return;
      }
      const etat = new Map();
      (fige.gestes || []).forEach((g) => {
        const e = etat.get(g.nom) || { exerce: false, indecidable: true };
        if (g.exerce === true) e.exerce = true;
        if (g.exerce !== null) e.indecidable = false;
        etat.set(g.nom, e);
      });
      const nonExerces = [...etat.entries()]
        .filter(([, e]) => !e.exerce && !e.indecidable).map(([n]) => n);
      const exercesIci = [...etat.entries()].filter(([, e]) => e.exerce).map(([n]) => n);
      if (typeof couvertureDeclaree === 'number') {
        // La couverture déclarée **est** la dispense : elle doit valoir la
        // couverture mesurée, ni plus ni moins.
        if (exercesIci.length !== couvertureDeclaree) {
          ecarts.push(`${quoi} : couverture déclarée ${couvertureDeclaree},`
            + ` mesurée ${exercesIci.length}`
            + `${exercesIci.length ? ` (${exercesIci.slice(0, 6).join(', ')})` : ''}`);
        }
        return;
      }
      const sansMotif = nonExerces.filter((n) => !motifs.includes(n));
      // Une dispense périme de trois façons : le geste est exercé, le geste a
      // disparu — et, depuis que le relevé sait dire « indécidable », le geste
      // n'est plus rapprochable. Dispenser un geste indécidable, c'est affirmer
      // « non couvert » de ce qu'on ne sait pas : la dispense ne protège plus
      // rien, et elle laisse croire qu'une lacune est connue.
      const motifPerime = motifs.filter((n) => {
        const e = etat.get(n);
        return !e || e.exerce || e.indecidable;
      });
      if (sansMotif.length) {
        ecarts.push(`${quoi} : ${sansMotif.length} geste(s) non exercé(s) sans motif — ${sansMotif.slice(0, 5).join(', ')}`);
      }
      if (motifPerime.length) {
        ecarts.push(`${quoi} : ${motifPerime.length} motif(s) périmé(s) (geste désormais exercé, disparu ou indécidable) — ${motifPerime.slice(0, 5).join(', ')}`);
      }
    });
    verifier('tout geste non exercé est déclaré avec sa raison',
      ecarts.length === 0,
      ecarts.length ? `${ecarts.join(' · ')} — tenir tests/smoke/gestes-non-couverts.json à jour`
        : releves.map((f) => {
          const quoi = f.replace(/^gestes-|\.json$/g, '');
          const c = (declare[quoi] || {})._couverture_declaree;
          if (typeof c === 'number') return `${quoi} : couverture déclarée ${c}`;
          const n = Object.keys(declare[quoi] || {}).filter((k) => !k.startsWith('_')).length;
          return `${quoi} : ${n} dispense(s) motivée(s)`;
        }).join(', '));
  }

  // ── Aucune page ne charge deux définitions du même nom global ──
  //
  // `window.api` porte **deux fonctions différentes** : celle du socle
  // (`oasis-utils`) rend le JSON déjà lu et lève sur un refus ; celle du portail
  // (`app.js`) rend la réponse brute. Trouvé le 8 octobre 2026 **par le
  // compilateur**, en déclarant la seconde : aucun contrôle ne l'avait vu, et
  // aucune relecture non plus.
  //
  // La collision est **latente** : `oasis-utils` est chargé par trois écrans de
  // module, `app.js` par l'accueil seul. Une page qui chargerait les deux
  // prendrait celle que son dernier `<script>` pose — **sans erreur, sans
  // trace**, et le code appelant lirait le JSON d'un JSON ou la réponse brute
  // d'une réponse déjà lue.
  //
  // Ce garde-fou la garde latente. Il ne résout pas la collision — c'est la
  // conversion d'`app.js` qui le fera, en nommant les deux différemment — mais il
  // interdit qu'elle devienne active par inadvertance.
  const COLLISIONS = [
    { nom: 'api', fournisseurs: ['shared/app/oasis-utils.js', 'js/app.js'] },
  ];
  const pagesCollisionnees = [];
  pagesHtml().forEach((fichier) => {
    const texte = fs.readFileSync(fichier, 'utf8');
    COLLISIONS.forEach(({ nom, fournisseurs }) => {
      const presents = fournisseurs.filter((f) => texte.includes(f));
      if (presents.length > 1) {
        pagesCollisionnees.push(`${relatif(fichier)} → window.${nom} par ${presents.join(' et ')}`);
      }
    });
  });
  verifier('aucune page ne charge deux définitions du même nom global',
    pagesCollisionnees.length === 0,
    pagesCollisionnees.length ? pagesCollisionnees.join(' · ')
      : `${COLLISIONS.length} collision(s) connue(s) tenue(s) latente(s) : ${COLLISIONS.map((c) => c.nom).join(', ')}`);

  // ── Toute liste de réparation nomme un script servi, qui pose son nom ──
  //
  // La page de RAMP répare une coquille servie depuis le cache : elle liste des
  // paires `['rampToast', '/modules/ramp/js/ramp-notif.js']`, et recharge le
  // script dont la fonction manque. Ce chemin n'est pas une balise : ni la
  // construction ni aucun garde ne le lisait. Converti, un fichier quitte `js/`
  // pour `app/`, et la paire continue de nommer l'ancien. Rien ne rougit, la
  // page démarre, et le défaut attend le seul jour où la liste sert : celui où
  // un script manque. Elle demande alors un fichier disparu, et le démarrage
  // échoue sur « script manquant », à l'endroit même qu'elle devait réparer.
  //
  // Trouvé en convertissant `ramp-notif.js`, le premier des neuf fichiers
  // listés à partir (ADR-003, n° 5.f.141). Deux exigences : le fichier existe
  // sous `public/`, construit ou non, et il porte le nom qu'on y attend.
  const PAIRE_REPARATION = /\[\s*'([A-Za-z_$][\w$]*)'\s*,\s*'(\/[^'?]+\.js)'\s*\]/g;
  const reparations = [];
  const reparationsFausses = [];
  pagesHtml().forEach((fichier) => {
    const texte = fs.readFileSync(fichier, 'utf8');
    for (const m of texte.matchAll(PAIRE_REPARATION)) {
      reparations.push(m[2]);
      const servi = path.join(RACINE, 'public', m[2]);
      if (!fs.existsSync(servi)) {
        reparationsFausses.push(`${relatif(fichier)} → ${m[2]} : absent`);
      } else if (!new RegExp(`\\b${m[1].replace(/\$/g, '\\$')}\\b`).test(fs.readFileSync(servi, 'utf8'))) {
        reparationsFausses.push(`${relatif(fichier)} → ${m[2]} : ne porte pas ${m[1]}`);
      }
    }
  });
  verifier('toute liste de réparation nomme un script servi, qui pose son nom',
    reparations.length > 0 && reparationsFausses.length === 0,
    reparationsFausses.length ? reparationsFausses.join(' · ')
      : `${reparations.length} paire(s) lue(s)`);

  // ── Aucun fichier du portail ne redéclare l'état partagé ──
  //
  // Sept noms sont passés de `let` au premier niveau d'`app.js` à des propriétés
  // de `window` (ADR-003, 5.c.3). C'est ce qui permet de convertir les fichiers du
  // portail un par un : une globale lexicale est invisible à un module.
  //
  // **Un `let ME` réintroduit annulerait tout, et en silence.** La globale lexicale
  // masquerait la propriété : les fichiers en JavaScript écriraient dedans, un
  // module lirait `window.ME` resté à `null`, et l'écran afficherait un état vide
  // pour un état chargé. Ni erreur, ni trace.
  //
  // Les noms se **déduisent** du `declare global` de `frontend/portail/etat.ts` :
  // en ajouter un à l'état le met sous garde sans qu'on y pense.
  const etatPortail = path.join(RACINE, 'frontend', 'portail', 'etat.ts');
  if (!fs.existsSync(etatPortail)) {
    horsPortee('aucun fichier du portail ne redéclare l’état partagé', 'etat.ts absent');
  } else {
    const source = fs.readFileSync(etatPortail, 'utf8');
    const bloc = /interface Window\s*\{([\s\S]*?)\n {2}\}/.exec(source);
    const noms = bloc
      ? [...bloc[1].matchAll(/^\s{4}([A-Za-z_][A-Za-z0-9_]*)\??\s*:/gm)].map((m) => m[1])
      : [];
    // Une liste vide donnerait un contrôle vert sur rien : on le dit d'abord.
    verifier('les noms de l’état partagé du portail sont lisibles',
      noms.length >= 5, `${noms.length} nom(s) : ${noms.join(', ')}`);

    const redeclares = [];
    const dossierJs = path.join(RACINE, 'public', 'js');
    if (fs.existsSync(dossierJs)) {
      fs.readdirSync(dossierJs).filter((f) => f.endsWith('.js')).forEach((f) => {
        const texte = fs.readFileSync(path.join(dossierJs, f), 'utf8');
        noms.forEach((nom) => {
          // Au **premier niveau** seulement : une variable locale du même nom
          // dans une fonction est licite et ne masque rien au-dehors.
          if (new RegExp(`^(const|let|var) ${nom}\\b`, 'm').test(texte)) {
            redeclares.push(`public/js/${f} → ${nom}`);
          }
        });
      });
    }
    // ── Et il ne passe pas sur zéro nom ──
    //
    // Sans cette condition, une liste illisible rendait ce contrôle **vert** : il
    // ne trouvait aucune redéclaration parce qu'il ne cherchait rien. C'est la
    // même vacuité que celle du contrôle des sous-vues, corrigée la veille, et
    // elle s'est reproduite dans le contrôle écrit juste après — la connaître ne
    // suffit donc pas, il faut l'écrire chaque fois.
    verifier('aucun fichier du portail ne redéclare l’état partagé',
      noms.length >= 5 && redeclares.length === 0,
      redeclares.length ? `${redeclares.join(' · ')} — une globale lexicale masque la propriété de window`
        : `${noms.length} nom(s) sous garde`);
  }

  // ── Les anciens chemins du portail ne sont plus nommés ──
  //
  // Symétrique du garde-fou du socle. Le portail converti sert `/app/i18n.js` ;
  // `/js/i18n.js` n'existe plus, et une page qui le demanderait encore rendrait
  // **un 404 silencieux** — les trois pages du portail chargent ce fichier, et
  // sans lui aucun libellé ne s'affiche.
  //
  // Les noms se déduisent des sas du portail, non d'une liste : le prochain
  // fichier converti sera couvert sans qu'on y pense.
  const sasPortail = path.join(RACINE, 'frontend', 'portail', 'globales');
  if (!fs.existsSync(sasPortail)) {
    horsPortee('aucun fichier ne nomme un fichier du portail converti par son ancien chemin',
      'aucun sas de portail');
  } else {
    const convertisPortail = fs.readdirSync(sasPortail)
      .filter((f) => f.endsWith('.ts')).map((f) => f.replace(/\.ts$/, ''));
    // Mêmes séparateurs tolérés que pour le socle : le chemin assemblé par
    // `path.join` ne porte pas la chaîne littérale. C'est la forme qui avait
    // échappé au premier garde-fou.
    //
    // ── Et **sans** regard arrière, parce que le premier en portait un ──
    //
    // J'avais écrit `(?<![a-z/])js…`, pour écarter le `shared/js` du socle. Ce
    // regard arrière rejetait le `/` — donc `src="/js/i18n.js"`, c'est-à-dire
    // **exactement le cas pour lequel ce garde-fou existe**. Mesuré en remettant
    // la balise dans la page : le contrôle restait vert.
    //
    // Il n'y a rien à écarter : `i18n` et `icons` n'existent que dans le portail,
    // et le socle n'a aucun fichier de ces noms. Un garde-fou qui se protège d'une
    // collision qui n'existe pas se protège surtout de mordre.
    //
    // ── Il voit aussi les commentaires, et c'est assumé ──
    //
    // Sa première passe a dénoncé **deux commentaires** d'une autre suite, qui
    // écrivaient `public/js/i18n.js` pour expliquer d'où venait `window.t`. Ce
    // n'était pas une demande du fichier mort, mais une mention.
    //
    // Les commentaires ne sont pas filtrés pour autant : un filtre écarterait
    // aussi une balise mise en commentaire, qui est bien une demande endormie.
    // Les deux mentions ont donc été reformulées — écrire un chemin mort dans un
    // commentaire est gratuit, et `docs/` reste hors de portée pour les récits qui
    // en ont besoin.
    const nommeEnDurPortail = (texte, nom) => new RegExp(
      `js['"\\s,/\\\\)(.]{0,12}${nom.replace(/[-.]/g, '\\$&')}\\.js`,
    ).test(texte);
    // ── Une exemption, et une seule : l'outil de comparaison ──
    //
    // `scripts/comparer-*.js` **doit** charger l'ancien fichier : c'est tout son
    // objet, opposer l'ancien au converti. Il le nomme donc, et à juste titre.
    //
    // L'exemption n'est pas accordée au nom du fichier mais à une **propriété
    // vérifiable** : l'outil doit porter son propre refus — un test d'existence et
    // une sortie en erreur quand l'ancien a disparu. Sans cela il mesurerait une
    // page vide et rendrait un diff où tout diffère, c'est-à-dire un rouge
    // spectaculaire qui ne dit rien ; c'est arrivé une fois en 5.b, et c'est ce
    // refus qui l'a corrigé.
    //
    // Un comparateur qui perdrait ce refus perdrait donc aussi son exemption, et
    // ce garde-fou le dirait. C'est la différence entre une exception et une
    // condition.
    const exempte = (rel, texte) => /^scripts\/comparer-[\w-]+\.js$/.test(rel)
      && /existsSync/.test(texte) && /exit\(2\)/.test(texte);
    const coupables = [];
    const exemptes = [];
    fichiersSuivis.forEach((rel) => {
      const chemin = path.join(RACINE, rel);
      if (!fs.existsSync(chemin)) return;
      const texte = fs.readFileSync(chemin, 'utf8');
      const nomme = convertisPortail.filter((nom) => nommeEnDurPortail(texte, nom));
      if (!nomme.length) return;
      if (exempte(rel, texte)) { exemptes.push(rel); return; }
      nomme.forEach((nom) => coupables.push(`${rel} → ${nom}`));
    });
    verifier('aucun fichier ne nomme un fichier du portail converti par son ancien chemin',
      coupables.length === 0,
      coupables.length ? coupables.join(' · ')
        : `${convertisPortail.length} converti(s) : ${convertisPortail.join(', ')}`
          + (exemptes.length ? ` · exempté(s) car porteur(s) de leur refus : ${exemptes.join(', ')}` : ''));
  }

  // ── Toute sortie de construction est ignorée des DEUX côtés ──
  //
  // `frontend/construire.mjs` écrit dans `public/` ; rien de ce qu'il écrit ne
  // doit être versionné ni entrer dans l'image. Les deux raisons sont distinctes
  // et ont chacune coûté :
  //
  //   · versionné, un paquet obsolète est servi en production sans que rien ne
  //     le dise, et un fichier construit dans un diff masque ce qui a changé ;
  //   · dans l'image, le paquet construit sur le poste du développeur est **passé
  //     en fraude** par `COPY public`. L'image paraît alors correcte alors que
  //     rien dans sa chaîne ne l'a construite. C'est arrivé, et seul le contrôle
  //     qui `curl` chaque paquet dans l'image démarrée l'a dit.
  //
  // Les sorties se **déduisent** de la table de `construire.mjs`, non d'une liste
  // tenue ici : la conversion du portail a ajouté `public/app/`, et une liste
  // écrite à la main ne l'aurait pas su.
  const construire = path.join(RACINE, 'frontend', 'construire.mjs');
  if (!fs.existsSync(construire)) {
    horsPortee('toute sortie de construction est ignorée de git et de l’image', 'construire.mjs absent');
  } else {
    const texte = fs.readFileSync(construire, 'utf8');
    const bloc = /const SORTIE_SAS = \{([\s\S]*?)\n\};/.exec(texte);
    const sorties = new Set(['public/modules/*/app/']);
    if (bloc) {
      for (const m of bloc[1].matchAll(/:\s*(?:join\(([^)]*)\)|'([^']+)')/g)) {
        const morceaux = m[1]
          ? m[1].split(',').map((s) => s.trim().replace(/^'|'$/g, ''))
          : [m[2]];
        sorties.add(`public/${morceaux.join('/')}/`);
      }
    }
    // Une table illisible donnerait un contrôle vert sur une seule sortie : on le
    // dit avant de comparer quoi que ce soit.
    verifier('les sorties de construction sont lisibles',
      sorties.size >= 3, `${sorties.size} sortie(s) : ${[...sorties].join(', ')}`);

    const manques = [];
    ['.gitignore', '.dockerignore'].forEach((nom) => {
      const chemin = path.join(RACINE, nom);
      if (!fs.existsSync(chemin)) { manques.push(`${nom} absent`); return; }
      const lignes = fs.readFileSync(chemin, 'utf8').split('\n')
        .map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
      sorties.forEach((s) => {
        if (!lignes.includes(s) && !lignes.includes(s.replace(/\/$/, ''))) {
          manques.push(`${nom} n’ignore pas ${s}`);
        }
      });
    });
    verifier('toute sortie de construction est ignorée de git et de l’image',
      manques.length === 0,
      manques.length ? manques.join(' · ') : `${sorties.size} sortie(s) ignorée(s) des deux côtés`);
  }

  // ── La légende d'attente est une légende que le socle sait traduire ──
  //
  // `oasis-loader` ne prend pas une clé : il prend **le texte de l'élément**, le
  // cherche dans sa propre table et le remplace par le globe. Un texte absent de
  // la table est rendu **tel quel** — sans erreur, sans trace, dans la langue où
  // il a été écrit.
  //
  // C'est ce qui est arrivé à DROITS : la réécriture du 3 octobre y avait mis
  // `dt('chargement')`, une clé absente de sa table, qui rendait donc la chaîne
  // « chargement ». L'écran annonçait « chargement » en français comme en anglais
  // comme en portugais, et **aucun contrôle ne le disait** — la suite « parcours »
  // attend que l'attente s'en aille, non qu'elle se nomme.
  //
  // Les légendes sont lues de `loader.ts`, non recopiées ici : une liste tenue à
  // la main se serait désaccordée, et c'est le fichier qui traduit qui dit ce
  // qu'il sait traduire.
  const sourceLoader = path.join(RACINE, 'frontend', 'socle', 'loader.ts');
  if (!fs.existsSync(sourceLoader)) {
    horsPortee('chaque légende d’attente est traduisible par le socle', 'loader.ts absent');
  } else {
    const texteLoader = fs.readFileSync(sourceLoader, 'utf8');
    const bloc = /const LEGENDES[^=]*=\s*\{([\s\S]*?)\n\};/.exec(texteLoader);
    const legendes = bloc
      ? [...bloc[1].matchAll(/^\s*'((?:[^'\\]|\\.)*)'\s*:\s*\{/gm)].map((m) => m[1])
      : [];
    // Une table illisible donnerait un contrôle vert sur zéro légende connue :
    // on le dit avant de comparer quoi que ce soit.
    verifier('la table des légendes d’attente est lisible',
      legendes.length >= 2, `${legendes.length} légende(s) relevée(s)`);

    const inconnues = [];
    const porteurs = [...pagesHtml(),
      ...execSync('git ls-files -z frontend', { cwd: RACINE }).toString()
        .split('\0').filter((f) => /\.(ts|tsx)$/.test(f)).map((f) => path.join(RACINE, f))];
    porteurs.forEach((fichier) => {
      if (!fs.existsSync(fichier)) return;
      const texte = fs.readFileSync(fichier, 'utf8');
      for (const m of texte.matchAll(/data-oasis-loader[^>]*>([^<{]+)</g)) {
        const legende = m[1].trim();
        // Un élément vide est licite : le socle y pose le globe sans légende.
        if (!legende || legendes.includes(legende)) continue;
        inconnues.push(`${relatif(fichier)} → « ${legende} »`);
      }
    });
    verifier('chaque légende d’attente est traduisible par le socle',
      inconnues.length === 0,
      inconnues.length ? inconnues.join(' · ')
        : `${legendes.length} légende(s) connue(s), ${porteurs.length} fichiers lus`);
  }

  // ── Un bouton à icône porte son nom ──
  // Il n'a pas de texte : sans `aria-label`, un lecteur d'écran annonce
  // « bouton », et rien d'autre. `title` ne suffit pas — tous ne le lisent
  // pas. Cent cinq boutons étaient dans ce cas.
  const CLASSES_ICONE = /(btn-icone|btn-icon|shell-btn-icon|ramp-extension|cfg-sidebar-toggle)/;
  const muets = [];
  [...fichiers.filter((f) => f.endsWith('.js')), ...pagesHtml()].forEach((fichier) => {
    const texte = fs.readFileSync(fichier, 'utf8');
    for (const m of texte.matchAll(/<button\b[^>]*>/g)) {
      if (!CLASSES_ICONE.test(m[0]) || /aria-label=/.test(m[0])) continue;
      muets.push(`${relatif(fichier)}:${texte.slice(0, m.index).split('\n').length}`);
    }
  });
  verifier('chaque bouton à icône porte un nom accessible',
    muets.length === 0, `${muets.length} — ${muets.slice(0, 6).join(' · ')}`);

  // ── Feuilles partagées : chaque écran les charge ──
  // Filtres, retour d'action et attente sont réglés une fois pour toute
  // l'application. Une page qui les oublie repart avec ses propres couleurs.
  const PAGES = ['public/index.html', 'public/modules/ramp/index.html',
    'public/modules/execution/index.html', 'public/modules/planification/index.html',
    'public/modules/profil_risque/index.html', 'public/modules/mesures/index.html',
    'public/modules/droits/index.html'];
  const sansFiltres = PAGES.filter((rel) => {
    const chemin = path.join(RACINE, rel);
    if (!fs.existsSync(chemin)) return false;
    return !fs.readFileSync(chemin, 'utf8').includes('oasis-filtres.css');
  });
  verifier('chaque écran charge la feuille commune des filtres',
    sansFiltres.length === 0, sansFiltres.join(' · '));

  // ── Un nom du socle appelé sur une page qui ne charge pas son fichier ──
  //
  // Mesuré le 12 novembre 2026 : trois fichiers de SURV appelaient
  // `oasisTelecharger`, et l'écran ne chargeait pas `oasis-utils.js`, seul à le
  // poser alors. **Cinq téléchargements du module levaient « oasisTelecharger
  // is not defined »** — l'export d'une checklist, celui de ses sous-thèmes,
  // celui d'une checklist renseignée, et les deux pièces d'une constatation.
  //
  // Rien ne pouvait le dire. Un nom absent ne se manifeste qu'au **clic**, et
  // aucune suite ne cliquait ces boutons ; les trois commentaires qui les
  // surmontent décrivaient par le menu un patron qui ne pouvait pas s'exécuter.
  // La surface du socle était bien relevée (`surface-socle.json`), et son
  // contrôle dit qu'aucun nom n'a disparu — il ne disait pas qu'une page qui
  // s'en sert le charge. *Une surface publiée ne vaut que pour qui la charge.*
  //
  // La règle se lit dans les deux sens : un nom non chargé est un défaut, et un
  // fichier chargé pour rien est du poids. Seul le premier est gardé ici — le
  // second ne casse personne.
  //
  // Un écran qui **déclare lui-même** le nom est hors de cause : SURV définit
  // son propre `api`, qui traduit ses routes. Depuis sa conversion (ADR-003,
  // n° 5.f.173), c'est un sas de `frontend/<module>/globales/` qui le pose
  // sur `window` : ses sas comptent comme l'écran lui-même.
  //
  // Les appels se cherchent aussi dans le TypeScript du module (n° 5.f.174).
  // Le contrôle ne lisait que `js/`, et sautait l'écran qui n'en avait plus :
  // RAMP, PLAN, PR, CARE et DROITS en étaient sortis l'un après l'autre sans
  // bruit, et il ne lisait plus que le dernier fichier de SURV. Les appels des
  // fichiers convertis — `requis('…')`, `window.<nom>(…)` — n'avaient jamais
  // été lus ; lus, ils ne montrent aucun nom non chargé (mesuré).
  const SURFACE = JSON.parse(fs.readFileSync(path.join(__dirname, 'surface-socle.json'), 'utf8'));
  const poseParLeSocle = new Map();
  Object.entries(SURFACE).forEach(([fichier, noms]) => {
    noms.forEach((n) => poseParLeSocle.set(n.split(':')[0], fichier));
  });
  const nonCharges = [];
  PAGES.forEach((rel) => {
    const page = path.join(RACINE, rel);
    const dossierJs = path.join(path.dirname(page), 'js');
    const dossierTs = path.join(RACINE, 'frontend', path.basename(path.dirname(rel)));
    if (!fs.existsSync(page) || (!fs.existsSync(dossierJs) && !fs.existsSync(dossierTs))) return;
    const charges = new Set([...fs.readFileSync(page, 'utf8')
      .matchAll(/\/shared\/(?:app|js)\/([\w-]+)\.js/g)].map((m) => m[1]));
    const scripts = fs.existsSync(dossierJs)
      ? fs.readdirSync(dossierJs).filter((f) => f.endsWith('.js')).map((f) => path.join(dossierJs, f)) : [];
    (function parcourir(d) {
      if (!fs.existsSync(d)) return;
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const c = path.join(d, e.name);
        if (e.isDirectory()) parcourir(c);
        else if (/\.tsx?$/.test(e.name) && !e.name.endsWith('.d.ts')) scripts.push(c);
      }
    }(dossierTs));
    const sources = scripts.map((f) => fs.readFileSync(f, 'utf8'));
    const dossierSas = path.join(RACINE, 'frontend', path.basename(path.dirname(rel)), 'globales');
    const sas = fs.existsSync(dossierSas)
      ? fs.readdirSync(dossierSas).filter((f) => f.endsWith('.ts')).map((f) => fs.readFileSync(path.join(dossierSas, f), 'utf8'))
      : [];
    poseParLeSocle.forEach((fichier, nom) => {
      if (charges.has(fichier)) return;
      // Déclaré par l'écran lui-même : le nom lui appartient.
      const sien = new RegExp(`(?:function\\s+${nom}\\b|window\\.${nom}\\s*=(?!=)`
        + `|(?:const|let|var)\\s+${nom}\\b)`);
      if (sources.concat(sas).some((s) => sien.test(s))) return;
      // Les commentaires ne comptent pas : ils citent souvent le nom.
      // Et, dans le TypeScript, la lecture sur `window` ou par `requis`.
      const appel = new RegExp(`(?<![\\w$.])${nom}\\s*[([.]|window\\.${nom}\\b(?!\\s*=(?!=))|requis\\(\\s*'${nom}'`);
      const coupables = scripts.filter((f, i) => appel.test(sources[i]
        .replace(/\/\/[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '')));
      if (coupables.length) {
        nonCharges.push(`${path.basename(path.dirname(rel))} : ${nom} `
          + `(${fichier}.js) ← ${coupables.map((f) => path.basename(f)).join(', ')}`);
      }
    });
  });
  verifier('aucun écran n’appelle un nom du socle sans charger le fichier qui le pose',
    nonCharges.length === 0, nonCharges.join(' · '));

  // ── Le registre des traitements suit les modules ──
  // Un registre est un document du responsable de traitement, et un document
  // prend du retard en silence. Celui-ci ne le peut pas : un module monté qui
  // n'y figure pas fait échouer la suite. C'est la seule façon qu'un registre
  // reste vrai — l'y obliger, plutôt que l'espérer.
  const REGISTRE = path.join(RACINE, 'docs', 'REGISTRE-DES-TRAITEMENTS.md');
  const dossierModules = path.join(RACINE, 'src', 'modules');
  const codesModules = fs.existsSync(dossierModules)
    ? fs.readdirSync(dossierModules)
      .filter((d) => fs.existsSync(path.join(dossierModules, d, 'module.json')))
      .map((d) => JSON.parse(fs.readFileSync(path.join(dossierModules, d, 'module.json'), 'utf8')).code)
      .filter(Boolean)
    : [];
  const registre = fs.existsSync(REGISTRE) ? fs.readFileSync(REGISTRE, 'utf8') : '';
  const absentsDuRegistre = codesModules.filter((c) => !new RegExp(`\\b${c}\\b`).test(registre));
  verifier('chaque module monté figure au registre des traitements',
    !!registre && absentsDuRegistre.length === 0,
    registre ? absentsDuRegistre.join(' · ') : 'registre introuvable');

  // Les collections qui portent des personnes doivent être déclarées à
  // l'intercepteur de consultations : une lecture non tracée ne laisse rien,
  // et l'oubli ne se voit donc jamais de lui-même.
  const consultations = require('../../src/consultations');
  const NATURES_ATTENDUES = ['identite', 'personnel', 'contact'];
  verifier('l’intercepteur de consultations couvre les trois natures de données personnelles',
    NATURES_ATTENDUES.every((n) => consultations.NATURES.includes(n)),
    consultations.NATURES.join(', '));

  // ── La file du mode dégradé n'admet que de la saisie ──
  //
  // Différer une saisie de terrain est le but du mode dégradé. Différer une
  // validation, une transmission à l'exploitant ou une clôture serait autre
  // chose : ce sont des actes pris par quelqu'un qui décide, à un moment qui
  // compte. Les rejouer trois heures plus tard sur un dossier qui a bougé,
  // c'est signer à l'aveugle.
  //
  // Le jour où quelqu'un ajoutera `/valider` à la liste pour « que ça marche
  // aussi hors ligne », ce contrôle l'arrêtera. C'est le seul endroit du code
  // où une erreur de ce genre ne se verrait pas à l'exécution : elle ne se
  // manifesterait qu'au rejeu, sur une instance réelle, trop tard.
  const TRANSITIONS = /(valider|validate|soumettre|submit|transmettre|cloturer|close|renvoyer|reject|approuver|archiver|signer|decision|effacer|delete)/i;
  // La **source**, non le paquet servi : celui-ci est minifié en production, et
  // un détecteur sur du code minifié ne vaut rien. `sourceSocle` la trouve des
  // deux côtés de la conversion (ADR-003, 5.b) en la déduisant du sas.
  const fichierHL = sourceSocle('oasis-hors-ligne');
  const sourceHL = fs.existsSync(fichierHL) ? fs.readFileSync(fichierHL, 'utf8') : '';
  // On lit les lignes, non les littéraux : analyser une expression régulière
  // écrite à la main revient à en écrire une pour les lire toutes, et la
  // première tentative s'arrêtait au premier « \/ » — elle ne voyait donc que
  // « /^\/api » de chaque motif, et ne pouvait rien attraper. La ligne entière
  // porte le motif et son libellé ; c'est tout ce qu'il faut.
  // Le détecteur ne nomme pas la forme de la déclaration : `const DIFFERABLES =`
  // en JavaScript, `export const DIFFERABLES: readonly Differable[] =` en
  // TypeScript, et au premier niveau donc fermée sur `];` sans indentation.
  // L'écrire en dur a fait rendre « 0 entrée(s) » à la conversion — le garde-fou
  // aurait cessé de couvrir la liste d'autorisation le jour même où elle changeait
  // de fichier, et c'est le pire moment pour qu'il se taise.
  const bloc = sourceHL.match(/DIFFERABLES[^=\n]*= \[([\s\S]*?)\n *\];/);
  const motifs = bloc
    ? bloc[1].split('\n').map((l) => l.trim()).filter((l) => l.startsWith('{') && l.includes('motif:'))
    : [];
  verifier('la liste des écritures différables est lisible',
    motifs.length >= 3, `${motifs.length} entrée(s)`);
  const actes = motifs.filter((m) => TRANSITIONS.test(m));
  verifier('aucun acte d’autorité n’est différable hors ligne',
    actes.length === 0, actes.join(' · '));

  // ── Les sections du rapport : une branche, une section déclarée ──
  //
  // Le volet d'un dossier rend le rapport en sections, et `REDACTION_SUBTABS`
  // les déclare. `_buildDossierTabContent` les aiguille par une suite de
  // `if (tab === '…')`.
  //
  // Une de ces branches désignait un onglet **« rapports » que la table ne
  // déclare pas** : elle n'était atteinte par aucun appel du dépôt, et la table
  // des rapports qu'elle rendait — avec un « Envoyer au prestataire » sans
  // confirmation ni message — était invisible et le resta. *Du code mort ne
  // vieillit pas : il attend qu'on le rebranche.*
  //
  // Les deux listes se lisent dans la source, et doivent coïncider. Le contrôle
  // refuse si l'une des deux ne se lit plus : une liste vide et un écran sans
  // sections se ressemblent.
  //
  // Depuis le portage en TypeScript (ADR-003, n° 5.f.168), la table est dans
  // `activites-etapes.ts` et l'aiguillage dans `activites-redaction.ts` : le
  // contrôle lit les deux, et l'annotation de type de la table est admise.
  {
    const lire = (f) => fs.readFileSync(path.join(RACINE, 'frontend', 'execution', f), 'utf8');
    const bloc = /const REDACTION_SUBTABS(?::[^=\n]*)? = \[([\s\S]*?)\n\];/.exec(lire('activites-etapes.ts'));
    const declarees = bloc ? [...bloc[1].matchAll(/id: '(\w+)'/g)].map((m) => m[1]) : [];
    const corps = /function _buildDossierTabContent\(([\s\S]*?)\n\}/.exec(lire('activites-redaction.ts'));
    const aiguillees = corps ? [...corps[1].matchAll(/tab === '(\w+)'/g)].map((m) => m[1]) : [];
    const orphelines = aiguillees.filter((t) => !declarees.includes(t));
    const sansBranche = declarees.filter((t) => !aiguillees.includes(t));
    verifier('SURV : chaque branche d’onglet du volet désigne une section déclarée, et chacune a la sienne',
      declarees.length >= 5 && aiguillees.length >= 5
      && orphelines.length === 0 && sansBranche.length === 0,
      `déclarées ${declarees.length} · aiguillées ${aiguillees.length}`
      + `${orphelines.length ? ` · sans section : ${orphelines.join(', ')}` : ''}`
      + `${sansBranche.length ? ` · sans branche : ${sansBranche.join(', ')}` : ''}`);
  }

  // ── Un nom global, une définition ──
  // Les scripts d'un écran partagent une seule portée : deux fichiers qui
  // déclarent la même fonction ne se contredisent pas, le dernier chargé
  // efface l'autre — sans erreur, sans trace. Une version périmée peut ainsi
  // survivre des mois et revenir au premier changement d'ordre des balises.
  //
  //
  // ── Et pourquoi `window.X = …` ne compte que dans les sas du socle ──
  //
  // La conversion du socle en TypeScript (ADR-003, 5.b) rend un fichier converti
  // en IIFE construite qui pose `window.X`. Sa collision avec un `const X` d'un
  // autre fichier passerait d'une **erreur franche** — `Identifier 'X' has
  // already been declared`, qui arrête la page — à un **masquage silencieux**,
  // le `const` lexical couvrant la propriété de `window` pour tous les scripts
  // suivants. Mesuré : `oasis-utils.js` et `public/js/icons.js` déclarent tous
  // deux `const ICONS`, et aucune page ne charge les deux — c'est ce garde-fou
  // qui le tient, et il ne doit pas cesser de le tenir à la conversion.
  //
  // Mais détecter `window.X = …` **partout** ne vaut rien : essayé, il a rendu
  // treize collisions, et **les treize étaient délibérées** — un `const` exposé
  // à `window` par un fichier voisin, une décoration explicite
  // (`execProcPreserver(window.execSetTheme)`), une sauvegarde rendue dans un
  // `finally`, le chaînage de `fetch` par deux couches du socle, et des
  // `window.onload` qui n'étaient que du **texte dans un gabarit** fabriquant un
  // document imprimable. Cent pour cent de bruit : un garde-fou qu'on apprend à
  // ignorer ne garde rien.
  //
  // La détection est donc restreinte aux **sas** — `frontend/socle/globales/` —
  // où l'affectation à `window` *est* la déclaration de la surface publiée,
  // écrite à la main, et rien d'autre. C'est exactement le cas qu'il fallait
  // couvrir, et c'est le seul où cette forme ne soit pas ambiguë.
  // `async function` compte autant que `function` : une déclaration au premier
  // niveau d'un script classique pose le nom sur `window` dans les deux cas.
  // Le motif ne la voyait pas, et la contre-épreuve du 12 novembre 2026 l'a dit
  // — SURV chargé avec `oasis-utils.js` fait **deux** collisions, `api` et
  // `_pesSearchInput`, et ce contrôle n'en nommait qu'une. L'élargir ne rougit
  // sur rien aujourd'hui : mesuré avant de l'écrire.
  const DECLARATION = /^(?:(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=)/gm;
  const POSE_SUR_WINDOW = /^window\.([A-Za-z_$][\w$]*)\s*=[^=]/gm;
  const collisions = [];
  PAGES.forEach((rel) => {
    const page = path.join(RACINE, rel);
    if (!fs.existsSync(page)) return;
    const html = fs.readFileSync(page, 'utf8');
    const ou = new Map();
    (html.match(/<script\s+src="[^"]+"/g) || []).forEach((balise) => {
      const src = balise.match(/src="([^"]+)"/)[1];
      if (!src.startsWith('/')) return;
      // Un fichier du socle converti est **construit** : lu tel quel il serait
      // minifié en production, et un détecteur sur du code minifié ne vaut
      // rien. On lit son sas — `frontend/socle/globales/<nom>.ts` —, qui dit
      // exactement la surface qu'il publie et qui, lui, est une source.
      const sas = /^\/shared\/app\/(.+)\.js$/.exec(src);
      const source = sas
        ? path.join(RACINE, 'frontend', 'socle', 'globales', `${sas[1]}.ts`)
        : path.join(RACINE, 'public', src);
      if (!fs.existsSync(source)) return;
      const code = fs.readFileSync(source, 'utf8');
      const etiquette = sas ? `${sas[1]}.js` : path.basename(source);
      const noter = (nom) => {
        if (!ou.has(nom)) ou.set(nom, new Set());
        ou.get(nom).add(etiquette);
      };
      let m;
      DECLARATION.lastIndex = 0;
      while ((m = DECLARATION.exec(code)) !== null) noter(m[1] || m[2]);
      if (sas) {
        POSE_SUR_WINDOW.lastIndex = 0;
        while ((m = POSE_SUR_WINDOW.exec(code)) !== null) noter(m[1]);
      }
    });
    ou.forEach((fichiers, nom) => {
      if (fichiers.size > 1) collisions.push(`${path.basename(path.dirname(rel))}/${nom} : ${[...fichiers].join(', ')}`);
    });
  });
  verifier('aucun nom global déclaré dans deux fichiers du même écran',
    collisions.length === 0, collisions.join(' · '));

  // ── Pas de caractère de contrôle dans les sources ──
  // Un caractère nul posé en clair dans un fichier — comme séparateur, ou dans
  // une classe d'expression régulière — fonctionne, mais le fait passer pour un
  // binaire : les outils de recherche cessent d'en montrer la moindre ligne, et
  // le fichier devient invisible aux relectures. La valeur s'écrit échappée.
  const CONTROLE = /[\x00-\x08\x0e-\x1f\x7f]/;
  const salis = sources()
    .filter((f) => /\.(js|json|css|html|md)$/.test(f))
    .filter((f) => CONTROLE.test(fs.readFileSync(f, 'utf8')))
    .map(relatif);
  verifier('aucun caractère de contrôle dans les sources',
    salis.length === 0, salis.join(' · '));

  // ── Dates des écrans : le calendrier de l'agent, pas celui de Greenwich ──
  // `toISOString` rend la date en temps universel. À UTC+1 — Bénin, Niger —
  // la date du jour ainsi lue retardait d'un jour entre minuit et une heure,
  // et une date construite à minuit local sortait la veille, toujours. Les
  // écrans passent par `oasisJour` / `oasisHorodatage` (oasis-dates.js).
  const JOUR_UTC = /new Date\(\)\.toISOString\(\)\.(slice|substring)\(/;
  const MINUIT_LOCAL = /T00:00:00[`'"]\)[\s\S]{0,160}?\.toISOString\(\)\.(slice|substring)\(0, ?10\)/;
  const ecrans = sources().filter((f) => relatif(f).startsWith('public/modules/') && f.endsWith('.js'));
  const jourUtc = ecrans.filter((f) => JOUR_UTC.test(fs.readFileSync(f, 'utf8'))).map(relatif);
  verifier('date du jour des écrans lue dans le calendrier local',
    jourUtc.length === 0, jourUtc.join(' · '));
  const minuitLocal = ecrans.filter((f) => MINUIT_LOCAL.test(fs.readFileSync(f, 'utf8'))).map(relatif);
  verifier('aucune date construite à minuit local relue en temps universel',
    minuitLocal.length === 0, minuitLocal.join(' · '));

  // ── Une collection passée en base ne se lit plus par `store` ──
  //
  // La bascule se fait collection par collection (ADR-002, jalon n° 9). Une
  // seule qui vive en base laisse derrière elle un fichier `data/<nom>.json`
  // figé au dernier jour des fichiers. Un appel synchrone oublié le lirait
  // **sans erreur** : l'écran montrerait une liste plausible mais périmée, et
  // toute écriture qui passerait par là serait perdue au prochain démarrage.
  //
  // Rien dans le langage n'empêche cet oubli — `store.load` existe toujours, et
  // rend un tableau. Ce contrôle s'en charge : les noms de `magasin.MIGREES`
  // n'apparaissent plus dans un appel à `store`, hors de la façade elle-même et
  // du script de reprise, qui doit lire les deux.
  //
  // La liste se lit **dans la source**, et non par `require` : charger
  // `src/magasin.js` chargerait `src/store.js`, qui fige son répertoire de
  // données à l'import. Cette suite tourne avant « unitaires », qui en désigne
  // un autre — le sien serait ignoré, et les écritures d'essai partiraient dans
  // le vrai `data/`.
  const sourceMagasin = fs.readFileSync(path.join(RACINE, 'src', 'magasin.js'), 'utf8');
  const blocMigrees = sourceMagasin.match(/const MIGREES = new Set\(\[([\s\S]*?)\n\]\);/);
  verifier('la liste des collections migrées se lit dans src/magasin.js', !!blocMigrees);
  const MIGREES = (blocMigrees ? blocMigrees[1].match(/'([^']+)'/g) || [] : [])
    .map((s) => s.slice(1, -1));
  const EXEMPTS = ['src/magasin.js', 'src/store.js', 'scripts/migrer-pg.js'];
  const enDouble = [];
  sources()
    .filter((f) => f.endsWith('.js') && !relatif(f).startsWith('public/'))
    .filter((f) => !EXEMPTS.includes(relatif(f)))
    .forEach((f) => {
      const src = fs.readFileSync(f, 'utf8');
      MIGREES.forEach((nom) => {
        if (new RegExp(`store\\.(load|save)\\(\\s*['"]${nom}['"]`).test(src)) {
          enDouble.push(`${relatif(f)} → ${nom}`);
        }
      });
    });
  verifier('aucune collection passée en base n’est encore lue par « store »',
    enDouble.length === 0, enDouble.join(' · '));

  // Et le magasin de fichiers lui-même n'est requis que par la façade. Le
  // contrôle ci-dessus ne voit que les noms de la liste : une collection
  // nouvelle, lue et écrite en direct, n'y figure pas — c'est ainsi que
  // `configuration`, ajoutée le 5 décembre 2026, est restée sur le disque quand
  // tout le reste partait en base, sans que rien ne le dise.
  const enDirect = sources()
    .filter((f) => /^(server\.js|src\/[^/]+\.js)$/.test(relatif(f)) && relatif(f) !== 'src/magasin.js')
    .concat(sources().filter((f) => /^src\/modules\/.*\.js$/.test(relatif(f))))
    .filter((f) => (relatif(f).startsWith('src/modules/')
      ? /require\('\.\.\/\.\.\/store'\)/
      : /require\('\.\/(src\/)?store'\)/).test(fs.readFileSync(f, 'utf8')))
    .map(relatif);
  verifier('le magasin de fichiers n’est requis que par la façade', enDirect.length === 0, enDirect.join(' · '));

  // Les écritures d'`instances` et de la configuration s'attendent. Oubliée,
  // la réponse part avant que l'écriture soit faite, et son échec se perd.
  const ECRITURE = /(.{0,12})\b(instances\.(?:definir|ouvrir|basculerActivite|definirAac|supprimer)|saveConfig)\(/g;
  const nonAttendues = [];
  sources()
    .filter((f) => /^(server\.js|src\/.*\.js)$/.test(relatif(f)))
    .forEach((f) => fs.readFileSync(f, 'utf8').split('\n').forEach((ligne, i) => {
      if (/^\s*\/\//.test(ligne)) return;
      [...ligne.matchAll(ECRITURE)].forEach((m) => {
        if (!/\bawait\s+$/.test(m[1])) nonAttendues.push(`${relatif(f)}:${i + 1}`);
      });
    }));
  verifier('les écritures d’instances et de configuration sont attendues',
    nonAttendues.length === 0, nonAttendues.join(' · '));

  // ── Le magasin d'un module en base ne se lit pas sans l'attendre ──
  //
  // Le jalon n° 13 fait passer les magasins de module en base : `db.list`,
  // `db.get`, `db.getColl` rendent désormais une promesse. C'est **le défaut le
  // plus discret de toute la bascule**, parce que ces appels ne sont pas des
  // prédicats qu'on reconnaît : ils sont le corps même des gestionnaires.
  //
  // Un `await` oublié ne lève pas. `res.json(promesse)` sérialise `{}` : un
  // écran de notations vide, qu'aucune erreur n'accompagne et que personne ne
  // distingue d'une AAC qui n'a rien saisi. Pire sur un `.find(...)` — la
  // promesse n'a pas de `.find`, donc une 500 sans rapport apparent avec un
  // `await`.
  //
  // **Le critère porte sur ce qui rend les lectures asynchrones**, et non sur le
  // `require` de la façade : le magasin de RAMP la requiert depuis le jalon n° 9
  // pour la seule nomenclature des aéronefs, tandis que ses autres collections
  // restent sur fichiers et se lisent encore de façon synchrone. Clore sur le
  // `require` désignait 150 lignes parfaitement correctes.
  //
  // Deux formes sont reconnues, et aucune n'est une déclaration qu'on peut oublier
  // de poser : un magasin bâti sur `magasinDeModule('<nom>')`, si ce nom figure
  // dans la liste des migrées, ou un `const list = async` écrit à la main. Un
  // magasin converti est donc reconnu du seul fait de sa conversion. La source se
  // lit, et non le `require` — pour la même raison que plus haut.
  const ASYNCHRONES = ['load', 'save', 'transformer', 'list', 'get', 'getColl',
    'seed', 'insert', 'update', 'remove', 'removeWhere'];
  const converti = (source) => {
    if (/\bconst list = async\b/.test(source)) return true;
    // Le nom seul, quoi qui suive : la fabrique prend des options depuis
    // « Mesures d'Application », et une parenthèse exigée juste après le nom a
    // fait **cesser silencieusement** la couverture de ce module-là. Un
    // détecteur qui se tait est pire qu'une règle écrite.
    const m = /magasinDeModule\('([^']+)'/.exec(source);
    return !!m && MIGREES.includes(m[1]);
  };
  const magasinsDeModule = fs.readdirSync(path.join(RACINE, 'src', 'modules'))
    .map((m) => ({ module: m, chemin: path.join(RACINE, 'src', 'modules', m, 'store.js') }))
    .filter(({ chemin }) => fs.existsSync(chemin))
    .filter(({ chemin }) => converti(fs.readFileSync(chemin, 'utf8')));
  verifier('les magasins de module convertis sont reconnus',
    magasinsDeModule.length >= 2, magasinsDeModule.map((m) => m.module).join(' · '));

  // Le balayage se fait **par instruction**, non par ligne. Deux lectures lancées
  // ensemble — `await Promise.all([db.list('plans'), db.list('activites')])` —
  // n'en portent qu'un seul `await`, et tiennent parfois sur trois lignes : un
  // contrôle ligne à ligne les dénonçait toutes, et il a fallu le constater sur
  // huit appels parfaitement corrects avant de le corriger.
  //
  // Le revers est à dire : dans une instruction qui porte déjà un `await`, un
  // second appel qui en manquerait passerait. C'est le même compromis que pour le
  // bus, et il tient parce qu'ici une instruction est une ligne ou deux.
  const MAGASIN_NU = [];
  const APPEL = new RegExp(`(.{0,10})\\bdb\\.(${ASYNCHRONES.join('|')})\\(`);
  magasinsDeModule.forEach(({ module }) => {
    sources()
      .filter((f) => relatif(f).startsWith(`src/modules/${module}/`) && f.endsWith('.js'))
      .filter((f) => !relatif(f).endsWith('/store.js'))
      .forEach((f) => {
        const texte = fs.readFileSync(f, 'utf8');
        let curseur = 0;
        texte.split(';').forEach((instruction) => {
          const m = APPEL.exec(instruction);
          const depart = curseur;
          curseur += instruction.length + 1;
          if (!m) return;
          // Attendu dans l'instruction, ou transmis à un appelant qui l'attendra.
          if (/\bawait\b/.test(instruction)) return;
          if (/(return|=>)\s*$/.test(m[1])) return;
          const ligne = texte.slice(0, depart + m.index).split('\n').length;
          MAGASIN_NU.push(`${relatif(f)}:${ligne}`);
        });
      });
  });
  verifier('aucun magasin de module en base n’est lu sans « await »',
    MAGASIN_NU.length === 0, MAGASIN_NU.join(' · '));

  // ── La source React est tenue comme le reste ──
  //
  // Les gardes de ce fichier portent sur `src/` et `public/` : la source de
  // l'écran en React vit dans `frontend/`, et serait passée à côté de tout —
  // longueur, caractères de contrôle, noms globaux. La cohabitation (ADR-003)
  // doit être **tenue**, non subie, et c'est ce que ces trois contrôles font.
  const SOURCES_REACT = [];
  const parcourirFrontend = (dossier) => {
    if (!fs.existsSync(dossier)) return;
    fs.readdirSync(dossier, { withFileTypes: true }).forEach((e) => {
      const p = path.join(dossier, e.name);
      if (e.isDirectory()) { parcourirFrontend(p); return; }
      if (/\.(ts|tsx|mjs)$/.test(e.name)) SOURCES_REACT.push(p);
    });
  };
  parcourirFrontend(path.join(RACINE, 'frontend'));

  verifier('la source du frontend est trouvée', SOURCES_REACT.length > 0,
    `${SOURCES_REACT.length} fichier(s)`);

  const TROP_LONGS = SOURCES_REACT
    .filter((f) => fs.readFileSync(f, 'utf8').split('\n').length > 600)
    .map((f) => `${relatif(f)} : ${fs.readFileSync(f, 'utf8').split('\n').length} lignes`);
  verifier('aucun fichier de frontend au-delà de 600 lignes',
    TROP_LONGS.length === 0, TROP_LONGS.join(' · '));

  // `any` et `as unknown as` défont le typage sans le dire, et c'est tout ce que
  // la fiche technique attendait de TypeScript. Une seule exception est
  // légitime : `socle.ts`, la frontière avec le socle commun non typé — et elle
  // n'emploie ni l'un ni l'autre, elle **déclare**.
  //
  // Les lignes de commentaire sont écartées : la première version a dénoncé
  // `socle.ts`, où la phrase « on aurait écrit `(window as any)` partout » dit
  // précisément qu'on ne le fait pas. Un garde-fou qui ne distingue pas le code
  // de ce qui l'explique fait relire un commentaire juste.
  const TYPAGE_DEFAIT = [];
  SOURCES_REACT.forEach((f) => {
    fs.readFileSync(f, 'utf8').split('\n').forEach((ligne, n) => {
      const nue = ligne.trim();
      if (nue.startsWith('//') || nue.startsWith('*') || nue.startsWith('/*')) return;
      if (/\bas\s+unknown\s+as\b/.test(ligne) || /:\s*any\b/.test(ligne) || /\bas\s+any\b/.test(ligne)) {
        TYPAGE_DEFAIT.push(`${relatif(f)}:${n + 1}`);
      }
    });
  });
  verifier('le typage du frontend n’est défait nulle part',
    TYPAGE_DEFAIT.length === 0, TYPAGE_DEFAIT.join(' · '));

  // ── Ce qu'un autre module fonde ne se détruit pas ──
  //
  // Une constatation de la surveillance, un écart d'aire de trafic : les « Mesures
  // d'Application » y rattachent des mesures, et les détruire laisserait une
  // sanction sans son fondement. Le bus étant asynchrone, une mesure peut être
  // prononcée **entre la vérification et l'écriture** — fenêtre qui ne se ferme
  // pas, puisque la vérification lit un module et l'écriture en touche un autre.
  //
  // D'où la décision du 3 octobre 2026 : on marque au lieu d'effacer. La fenêtre
  // existe toujours, il ne s'y passe plus rien d'irréversible.
  //
  // Rien dans le langage n'empêche d'y remettre un `remove`. Un jour où l'on
  // voudra « faire le ménage », la suppression paraîtra légitime — et la sanction
  // perdra son écart, sans erreur ni trace. Ce contrôle est la seule chose qui
  // tienne la règle.
  const DESTRUCTION_INTERDITE = [
    ['src/modules/execution', 'constatations'],
    ['src/modules/ramp', 'ecarts'],
  ];
  const DETRUITS = [];
  DESTRUCTION_INTERDITE.forEach(([dossier, coll]) => {
    sources()
      .filter((f) => relatif(f).startsWith(`${dossier}/`) && f.endsWith('.js'))
      .forEach((f) => {
        fs.readFileSync(f, 'utf8').split('\n').forEach((ligne, n) => {
          // `remove` et `removeWhere` sur la collection, et le filtre qui l'ôte
          // d'un état en cours de transformation — les deux manières de détruire.
          const parAppel = new RegExp(`db\\.remove(Where)?\\(\\s*['"]${coll}['"]`).test(ligne);
          const parFiltre = new RegExp(`\\b${coll}\\s*=\\s*\\(?[a-zA-Z.\\[\\]']*\\s*\\|\\|\\s*\\[\\]\\)?\\s*\\.filter\\(`).test(ligne);
          if (parAppel || parFiltre) DETRUITS.push(`${relatif(f)}:${n + 1}`);
        });
      });
  });
  verifier('ce qu’un autre module fonde est retiré, jamais détruit',
    DETRUITS.length === 0, DETRUITS.join(' · '));

  // ── Une garde « lire, vérifier, écrire » se tient dans la transformation ──
  //
  // Trois gestes du module « Profils de Risque » vérifient un état avant
  // d'écrire : la réévaluation n'est pas déjà lancée, l'évaluation n'est pas
  // verrouillée. Vérifiée **avant** la transformation, la garde ne garde rien —
  // deux demandes simultanées la passent toutes deux. C'est le défaut mesuré au
  // jalon n° 13, et la suite « unitaires » en tient la preuve avec sa
  // contre-épreuve.
  //
  // Ici c'est la forme : le drapeau est relu à l'intérieur du `db.transformer`.
  // Une rafale HTTP ne saurait pas le dire — dix requêtes contre un gestionnaire
  // rapide se sérialisent, et la contre-épreuve passait. Ce contrôle-ci, lui,
  // tombe dès que la relecture sort de la transformation.
  const dansLaTransformation = (fichier, garde) => {
    const src = fs.readFileSync(path.join(RACINE, 'src', 'modules', 'profil_risque', fichier), 'utf8');
    const i = src.indexOf('db.transformer(');
    const j = i < 0 ? -1 : src.indexOf(garde, i);
    return i >= 0 && j > i;
  };
  // Le marqueur est **le refus lui-même**, et non le nom du champ : `reevalue_le`
  // apparaît aussi dans la mise à jour du parent, à l'intérieur de la même
  // transformation, et la contre-épreuve passait sur cette occurrence-là.
  verifier('PR : la réévaluation refuse depuis la transformation',
    dansLaTransformation('routes-workflow.js', "refus = 'reevaluation_deja_lancee'"));
  verifier('PR : l’import de notes refuse depuis la transformation',
    dansLaTransformation('routes-excel.js', "refus = 'evaluation_verrouillee'"));

  // ── Un gestionnaire asynchrone est enveloppé, ou la requête reste ouverte ──
  //
  // Express 4 ne regarde pas la promesse que rend un gestionnaire `async`. Si
  // elle est rejetée, **rien ne se passe** : pas d'erreur 500, pas de trace, et
  // la requête reste ouverte jusqu'à expiration. Côté écran, une roue qui tourne
  // sans fin ; côté serveur, rien à lire.
  //
  // Le langage ne le signale pas — `async (req, res) => …` est parfaitement
  // valide sans enveloppe, et le jour où il échoue est le seul où cela se voit.
  // Ce contrôle est donc la seule chose qui tienne la règle, et il compte
  // d'autant plus que la bascule du magasin rend ces gestionnaires nombreux.
  // Ce qui distingue un gestionnaire d'une aide : le gestionnaire est **passé
  // en argument** — `app.post(chemin, requireAuth, async (req, res) => …` —,
  // l'aide est **affectée** — `const carenceEnSuivi = async (req, res) => …`.
  // Seul le premier est appelé par Express, donc seul le premier a besoin de
  // l'enveloppe ; une aide est attendue par son appelant, qui est lui-même
  // dans un gestionnaire enveloppé.
  const NUS = [];
  sources()
    .filter((f) => f.endsWith('.js') && !relatif(f).startsWith('public/') && !relatif(f).startsWith('tests/'))
    .forEach((f) => {
      const src = fs.readFileSync(f, 'utf8');
      let i = src.indexOf('async (req, res');
      while (i >= 0) {
        const avant = src.slice(Math.max(0, i - 11), i);
        const passeEnArgument = /,\s*$/.test(avant);
        if (passeEnArgument && !avant.endsWith('asynchrone(')) {
          NUS.push(`${relatif(f)}:${src.slice(0, i).split('\n').length}`);
        }
        i = src.indexOf('async (req, res', i + 1);
      }
    });
  verifier('tout gestionnaire de route asynchrone passe par « asynchrone »',
    NUS.length === 0, NUS.join(' · '));

  // ── Le bus ne se consomme pas sans l'attendre ──
  //
  // `services.call` et `callOr` rendent une promesse par contrat (étape A
  // d'ADR-002). Une consommation qui ne l'attend pas reçoit l'objet promesse :
  // `.filter` lève, mais `res.json` sérialise `{}` — une liste vide, sans
  // erreur, que l'écran croit. C'est le défaut que cette étape existe pour
  // rendre impossible, et rien dans le langage ne l'empêche.
  const BUS = [];
  sources()
    .filter((f) => f.endsWith('.js') && !relatif(f).startsWith('public/') && !relatif(f).startsWith('tests/'))
    .filter((f) => relatif(f) !== 'src/services.js')
    .forEach((f) => {
      fs.readFileSync(f, 'utf8').split('\n').forEach((ligne, n) => {
        if (!/services\.(call|callOr)\(/.test(ligne)) return;
        // Attendue sur place : le cas ordinaire.
        if (/\bawait\b/.test(ligne)) return;
        // Ou **transmise** sans être consommée — `return` d'une fonction
        // asynchrone, corps d'une flèche : la promesse remonte à l'appelant,
        // qui l'attendra. L'attendre ici ne changerait rien.
        if (/(return|=>)\s+[\w.]*services\.(call|callOr)\(/.test(ligne)) return;
        BUS.push(`${relatif(f)}:${n + 1}`);
      });
    });
  verifier('aucun appel au bus de services n’est consommé sans « await »',
    BUS.length === 0, BUS.join(' · '));

  // ── Ce qui inscrit au journal doit être attendu ──
  //
  // `audit.log` et `moduleAudit.log` sont asynchrones depuis que les journaux
  // vivent en base (ADR-002, étape B). Appelés sans `await`, ils **écrivent
  // quand même** — mais après que la réponse est partie, et un échec d'écriture
  // ne mène nulle part. Sur un acte d'autorité, répondre « enregistré » avant
  // que le journal le dise n'est pas défendable.
  //
  // Deux endroits s'en dispensent, et le déclarent : les deux crochets
  // `res.on('finish')`, appelés après la réponse par construction. Ils prennent
  // le rejet en charge et l'inscrivent aux traces. Depuis le 9 décembre 2026,
  // celui de l'audit des modules ne sert plus qu'aux réponses hors JSON : une
  // réponse JSON attend l'inscription (`res.json` intercepté).
  const APRES_REPONSE = ['src/module_audit.js', 'src/consultations.js'];
  const JOURNAL_NU = [];
  sources()
    .filter((f) => f.endsWith('.js') && !relatif(f).startsWith('public/') && !relatif(f).startsWith('tests/'))
    .filter((f) => !APRES_REPONSE.includes(relatif(f)))
    .forEach((f) => {
      fs.readFileSync(f, 'utf8').split('\n').forEach((ligne, n) => {
        const m = /(.{0,8})\b(audit|moduleAudit)\.log\(/.exec(ligne);
        if (m && !/await\s*$/.test(m[1]) && !/(return|=>)\s*$/.test(m[1])) {
          JOURNAL_NU.push(`${relatif(f)}:${n + 1}`);
        }
      });
    });
  verifier('toute inscription au journal d’audit est attendue',
    JOURNAL_NU.length === 0, JOURNAL_NU.join(' · '));

  // ── Le plafond d'écritures ne se lit pas sans l'attendre ──
  //
  // `limiterEcritures` rend un booléen — « l'écriture est-elle permise ? ». Elle
  // est asynchrone depuis qu'un refus s'inscrit au journal. Appelée sans
  // `await`, elle rend une promesse, **toujours vraie** : le plafond ne se
  // déclencherait plus jamais, sans erreur ni trace. Le garde-fou serait
  // simplement parti, et rien ne l'aurait dit.
  const PLAFOND = [];
  sources()
    .filter((f) => f.endsWith('.js') && !relatif(f).startsWith('public/') && !relatif(f).startsWith('tests/'))
    .filter((f) => relatif(f) !== 'src/protections.js')
    .forEach((f) => {
      fs.readFileSync(f, 'utf8').split('\n').forEach((ligne, n) => {
        if (/\blimiterEcritures\(/.test(ligne) && !/\bawait\b/.test(ligne)) {
          PLAFOND.push(`${relatif(f)}:${n + 1}`);
        }
      });
    });
  verifier('le plafond d’écritures est lu avec « await »',
    PLAFOND.length === 0, PLAFOND.join(' · '));

  // ── L'annuaire est relu à chaque requête, ou il ne vaut rien ──
  //
  // `getUsers()` et `findUser()` sont restés synchrones : ils lisent l'instantané
  // que `src/annuaire.js` tient en mémoire. Tout tient donc à un seul geste —
  // `rafraichirAnnuaire()` dans `requireAuth`, et dans la connexion qui ne passe
  // pas par lui.
  //
  // Retiré, rien ne tombe : l'application servirait l'annuaire du dernier
  // démarrage. Un compte créé ne pourrait pas se connecter, un compte désactivé
  // le resterait pour tout le monde sauf lui, et un droit retiré continuerait
  // d'ouvrir. Aucune erreur, aucune trace.
  const serveur = fs.readFileSync(path.join(RACINE, 'server.js'), 'utf8');
  const extrait = (motif) => {
    const i = serveur.search(motif);
    return i < 0 ? '' : serveur.slice(i, i + 2600);
  };
  verifier('l’annuaire est relu dans requireAuth',
    /await auth\.rafraichirAnnuaire\(\)/.test(extrait(/function requireAuth\b/)));
  verifier('l’annuaire est relu à la connexion, qui ne passe pas par requireAuth',
    /await auth\.rafraichirAnnuaire\(\)/.test(extrait(/app\.post\('\/api\/login'/)));

  // ── Les deux socles doivent nommer les mêmes collections migrées ──
  //
  // La bascule se fait collection par collection, et pendant ce temps une partie
  // des données vit en base et le reste dans des fichiers. **Les deux socles
  // doivent être d'accord sur laquelle est laquelle.** Si la liste de Java
  // oublie une collection que Node a basculée, Java lit un fichier que personne
  // n'écrit plus : il rend une donnée périmée, ou vide, **sans aucune erreur**.
  //
  // Ce n'est pas une crainte abstraite. Les journaux d'audit sont passés en base
  // le 29 septembre 2026 et `Magasin.java` ne le savait pas : le fichier
  // `module_audit.jsonl` n'existe même plus en régime base, et la vérification
  // de chaîne rendait « valide, zéro entrée » — un satisfecit sur un journal
  // vide, le pire mode de défaillance pour un outil d'autorité. Rien ne l'a dit ;
  // il a fallu aller le chercher.
  const javaMagasin = path.join(RACINE, 'backend-java', 'src', 'main', 'java',
    'int_', 'uemoa', 'ursac', 'oasis', 'magasin', 'Magasin.java');
  if (!fs.existsSync(javaMagasin)) {
    horsPortee('les deux socles nomment les mêmes collections migrées',
      'backend-java absent de ce dépôt');
  } else {
    const java = fs.readFileSync(javaMagasin, 'utf8');
    const listeJava = (nom) => {
      const bloc = java.match(new RegExp(`Set<String> ${nom} = Set\\.of\\(([\\s\\S]*?)\\);`));
      return bloc ? (bloc[1].match(/"([^"]+)"/g) || []).map((x) => x.slice(1, -1)).sort() : null;
    };
    const listeNode = (nom) => {
      const bloc = sourceMagasin.match(new RegExp(`const ${nom} = new Set\\(\\[([\\s\\S]*?)\\n\\]\\);`));
      return bloc ? (bloc[1].match(/'([^']+)'/g) || []).map((x) => x.slice(1, -1)).sort() : null;
    };
    [['MIGREES', 'collections'], ['JOURNAUX_MIGRES', 'journaux']].forEach(([nom, quoi]) => {
      const n = listeNode(nom);
      const j = listeJava(nom);
      verifier(`les deux socles nomment les mêmes ${quoi} migré(e)s`,
        !!n && !!j && JSON.stringify(n) === JSON.stringify(j),
        `Node ${JSON.stringify(n)} · Java ${JSON.stringify(j)}`);
    });
  }

  // ── Tout chemin qui installe doit construire ──
  //
  // Les écrans portés en React + TypeScript (ADR-003) ne sont pas servis depuis
  // leurs sources : `npm run build` les assemble dans `public/modules/<m>/app/`,
  // et **ce paquet n'est pas versionné** — un paquet obsolète servi en production
  // est un défaut qui ne se voit pas.
  //
  // Il y a donc trois chemins de déploiement, et aucun ne garde les autres : le
  // `Dockerfile`, le `render.yaml`, la CI. Un chemin qui installe sans construire
  // met en ligne un service qui **démarre, répond 200 sur `/api/health`, répond
  // 200 sur la page de l'écran — et sert un écran blanc.**
  //
  // Mesuré le 3 octobre 2026, en retirant du `Dockerfile` la seule ligne qui
  // copie le paquet : l'image démarre, `/api/health` rend 200, la page rend 200,
  // et seul `/modules/droits/app/main.js` rend 404. Les trois vérifications
  // évidentes restent vertes. C'est pour ce défaut-là que ce garde-fou existe.
  const lire = (f) => {
    const c = path.join(RACINE, f);
    return fs.existsSync(c) ? fs.readFileSync(c, 'utf8') : null;
  };
  const sansCommentaires = (t, marque) =>
    t.split('\n').filter((l) => !l.trim().startsWith(marque)).join('\n');

  const render = lire('render.yaml');
  if (!render) horsPortee('Render construit les écrans', 'render.yaml absent');
  else {
    const build = (sansCommentaires(render, '#').match(/buildCommand:(.*)/) || [])[1] || '';
    verifier('Render construit les écrans', /npm run build/.test(build), build.trim());
    // `NODE_ENV=production` est posé pour le service : npm en tire la conclusion
    // qu'il peut écarter les dépendances de développement, et la construction
    // échoue en annonçant qu'esbuild est introuvable, loin de sa cause.
    verifier('Render installe de quoi construire', /--include=dev/.test(build), build.trim());
  }

  const dockerfile = lire('Dockerfile');
  if (!dockerfile) horsPortee('l’image construit les écrans', 'Dockerfile absent');
  else {
    const utile = sansCommentaires(dockerfile, '#');
    const etage = (utile.match(/FROM[^\n]*AS construction\n([\s\S]*?)(?=\nFROM )/) || [])[1] || '';
    verifier('l’image a un étage qui construit les écrans', /npm run build/.test(etage));
    verifier('cet étage installe de quoi construire', /--include=dev/.test(etage));
    // Sans cela, le paquet part non minifié, avec sa carte de source, et React en
    // régime de développement : 3,2 Mo au lieu de 244 Ko. Mesuré.
    verifier('cet étage construit en régime de production',
      /ENV NODE_ENV=production/.test(etage));
    // Le défaut mesuré ci-dessus est exactement l'absence de cette ligne.
    verifier('l’image finale emporte le paquet construit',
      /COPY --from=construction [^\n]*public/.test(utile));
  }

  // Le paquet local doit sortir du contexte de construction : présent sur la
  // machine du développeur, il serait emporté par `COPY public` et l'image
  // paraîtrait correcte alors que rien dans la chaîne ne l'aura construit. Un
  // faux vert dont la seule cause est l'état d'un disque.
  const dockerignore = lire('.dockerignore');
  verifier('le paquet local ne peut pas se glisser dans l’image',
    !!dockerignore && /public\/modules\/\*\/app\//.test(sansCommentaires(dockerignore, '#')));

  // Et le seul contrôle qui distingue une image qui se construit d'une image qui
  // sert : la démarrer et demander le paquet. « L'image se construit » ne dit
  // rien de ce qu'elle sert.
  const ci = lire('.github/workflows/ci.yml');
  if (!ci) horsPortee('la CI éprouve que l’image sert les écrans', 'ci.yml absent');
  else {
    // Le détecteur porte sur l'étape, non sur le fichier : trouver « docker run »
    // quelque part et « main.js » ailleurs ne dirait pas qu'on interroge l'image.
    // Et il ne cherche pas le chemin en littéral — la CI l'assemble dans une
    // variable, et un détecteur qui exigeait le littéral rendait faux sur une CI
    // correcte. Première écriture, premier défaut de la forme habituelle.
    const etape = (ci.match(/docker run -d[\s\S]*?\n      - name:|docker run -d[\s\S]*$/) || [''])[0];
    const lignes = etape.split('\n');
    // Le détecteur lie l'interrogation au paquet **sur la même ligne**. Chercher
    // « curl -sf » et « app/main.js » quelque part dans l'étape passait à vide :
    // l'attente de démarrage porte déjà un `curl -sf`, et le chemin du paquet
    // reste écrit dans son affectation. En remplaçant l'interrogation par `true`,
    // le garde-fou restait vert. Mesuré — c'est pour cela qu'il est ainsi.
    verifier('la CI demande le paquet à l’image qu’elle vient de construire',
      lignes.some((l) => /curl/.test(l) && /(\$paquet|app\/main\.js)/.test(l)));
    // Et ce qui transforme le constat en échec. Une étape qui interroge sans
    // propager rend toujours zéro : le contrôle existerait et ne garderait rien.
    verifier('et un paquet absent fait échouer la CI',
      /echec=1/.test(etape) && /exit \$echec/.test(etape));
  }

  // ── La campagne est rejouée contre un vrai PostgreSQL ──
  //
  // ADR-002 jalon n° 13 déclare la bascule du magasin complète, et ADR-001
  // suite n° 3 demandait de l'éprouver contre un vrai serveur. Ce fut fait **une
  // fois, à la main**, et rien ne le rejouait : la campagne par défaut rend 5
  // des 17 contrôles du magasin, et aucune des treize suites ne sert la base.
  //
  // Un jalon clos sur une épreuve que personne ne rejoue n'est pas clos. Ce
  // garde-fou tient la tâche qui la rejoue : retirée, elle emporterait avec elle
  // la seule preuve que l'application fonctionne dans le régime qu'elle annonce,
  // et aucune campagne ne le dirait.
  if (!ci) {
    horsPortee('la campagne est rejouée contre un vrai PostgreSQL', 'ci.yml absent');
  } else {
    // Le détecteur porte sur la tâche, et non sur le fichier : « postgres »
    // quelque part et « DATABASE_URL » ailleurs ne diraient pas qu'on éprouve
    // l'application contre un serveur. C'est la leçon du détecteur de l'image,
    // qui passait à vide en cherchant deux chaînes sans les lier.
    const tache = (ci.match(/\n {2}base:\n([\s\S]*?)(?=\n {2}[a-z_]+:\n)|\n {2}base:\n([\s\S]*)$/) || [''])[0];
    verifier('la CI déclare un service PostgreSQL',
      /services:[\s\S]*postgres:[\s\S]*image: postgres:/.test(tache));
    // Les douze contrôles du magasin, et la campagne entière : deux épreuves
    // distinctes, et les deux variables sont distinctes à dessein.
    verifier('la CI rejoue les contrôles du magasin contre un vrai serveur',
      /OASIS_PG_ESSAI: postgres:/.test(tache) && /smoke -- magasin-pg/.test(tache));
    verifier('la CI rejoue la campagne entière servie depuis la base',
      /DATABASE_URL: postgres:/.test(tache)
        && tache.split('DATABASE_URL: postgres:')[1]?.includes('npm run smoke'));
    // Et la campagne sur fichiers reste éprouvée pour elle-même : c'est le
    // régime de production d'aujourd'hui. Les deux régimes se vérifient, pas
    // l'un à la place de l'autre.
    const verifieSansBase = /\n {2}verifier:\n([\s\S]*?)(?=\n {2}[a-z_]+:\n)/.exec(ci);
    verifier('la campagne sur fichiers reste éprouvée sans aucune adresse de base',
      !!verifieSansBase && /npm run smoke/.test(verifieSansBase[1])
        && !/DATABASE_URL/.test(verifieSansBase[1]));
  }

  // ── Un nom de fonction déclaré deux fois sur une même page de module ──
  //
  // Deux `function` du même nom au premier niveau de scripts classiques ne font
  // pas une erreur : la **dernière déclaration l'emporte**, en silence. La
  // précédente devient du code mort que rien ne signale — et si les deux
  // versions diffèrent, c'est le comportement de l'une qui s'applique quand on
  // lit l'autre.
  //
  // Relevé le 15 octobre 2026 en couvrant les exports de SURV : deux cas sur
  // les six pages de module.
  //
  //   · `execPreviewRapport` — déclaré dans `exec-rapports.js` puis dans
  //     `exec-fiche.js`. 74 lignes mortes, supprimées (ADR-003 n° 5.f.11).
  //   · `renderParamIndices` — déclaré **deux fois dans le même fichier** de
  //     PR, et les deux versions ne font pas la même chose. Déclaré ci-dessous,
  //     car le réparer est un choix de maîtrise d'ouvrage, non de conversion.
  //
  // Le garde-fou refuse tout doublon **non déclaré**. La déclaration dit ce que
  // la mesure sait de lui ; elle n'excuse pas, elle empêche d'oublier.
  const DOUBLONS_DECLARES = {
    renderParamIndices: 'PR, pr-parametres.js, lignes 99 et 691 — la déclaration '
      + 'vivante est la **seconde**, et c’est l’ancienne : elle lit `APP_STATE.data.indices` '
      + 'et n’oppose **aucun contrôle de rôle**. La morte est la plus récente, reprise de '
      + 'PESSCO : elle lit `window.PESSCO.sharedData`, **désactive les champs** pour un '
      + 'compte qui n’est pas M1 Administrateur, et masque le bouton d’enregistrement. '
      + 'L’autorité, elle, est tenue par le serveur : `PUT /api/indices` exige le rôle '
      + 'Gestionnaire, et son refus est éprouvé (profil-risque, « barème des indices non '
      + 'réinscriptible », 403). L’ombrage ne fabrique donc pas une faille, mais une '
      + 'interface qui ment : un non-gestionnaire voit un formulaire ouvert et un bouton '
      + 'qui sera refusé. Laquelle des deux versions garder est une question posée à la '
      + 'maîtrise d’ouvrage — supprimer la plus récente pour « corriger le doublon » '
      + 'serait décider à sa place.',
  };

  const pagesDeModule = fs.readdirSync(path.join(RACINE, 'public', 'modules'))
    .filter((d) => fs.existsSync(path.join(RACINE, 'public', 'modules', d, 'index.html')));
  const nomsEnDouble = [];
  for (const m of pagesDeModule) {
    const html = fs.readFileSync(path.join(RACINE, 'public', 'modules', m, 'index.html'), 'utf8');
    const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((x) => x[1])
      .filter((u) => u.startsWith('/modules/'));
    const declares = new Map();
    for (const u of scripts) {
      const f = path.join(RACINE, 'public', u.replace(/^\//, ''));
      if (!fs.existsSync(f)) continue;
      // Les lignes de commentaire sont écartées — le filtre est par ligne, et il
      // suffit ici : une déclaration de fonction commentée l'est en tête de ligne.
      const code = sansCommentaires(fs.readFileSync(f, 'utf8'), '//');
      for (const d of code.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm)) {
        if (!declares.has(d[1])) declares.set(d[1], []);
        declares.get(d[1]).push(path.basename(f));
      }
    }
    for (const [nom, ou] of declares) {
      if (ou.length > 1 && !DOUBLONS_DECLARES[nom]) nomsEnDouble.push(`${m} : ${nom} (${ou.join(', ')})`);
    }
  }
  verifier('aucun nom de fonction n’est déclaré deux fois sur une page de module, hors déclaration',
    nomsEnDouble.length === 0, nomsEnDouble.join(' | ') || `${pagesDeModule.length} pages examinées`);

  // ══════════════════════════════════════════════════════════════════
  //  L'enveloppe qui marque les requêtes est chargée, et chargée d'abord
  // ══════════════════════════════════════════════════════════════════
  //
  // `src/protections.js` refuse toute écriture sous `/api/` qui ne porte pas
  // `X-OASIS-Request: 1` (SEC-06) : « une écriture forgée est refusée avant
  // qu'une route la voie ». Ce que le client y oppose n'est pas une discipline
  // d'appel : c'est **une enveloppe de `window.fetch`**, posée par
  // `frontend/socle/requete.ts` et publiée en globale par
  // `oasis-requete.js`. Elle marque toute requête de même origine — un `fetch`
  // brut de module est donc marqué comme un appel d'`api()`.
  //
  // ── Pourquoi cette garde existe, et ce qu'elle ne garde pas ──
  //
  // Une protection qui tient à un `window.fetch` réécrit tient à deux choses
  // que rien ne vérifiait : que la page **charge** ce fichier, et qu'elle le
  // charge **avant** ses propres scripts. Une page qui l'oublierait, ou qui le
  // placerait après, verrait toutes ses écritures refusées — et rien, dans la
  // campagne, ne l'aurait dit.
  //
  // Elle ne garde pas l'inverse : chercher un en-tête explicite dans chaque
  // appel n'aurait aucun sens, puisque l'enveloppe le pose pour tous. J'ai écrit
  // cette garde-là d'abord, sur un diagnostic faux — voir ADR-003 n° 5.f.29.
  const pagesClient = [];
  const chercherPages = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!/node_modules/.test(p)) chercherPages(p); }
      else if (e.name.endsWith('.html')) pagesClient.push(p);
    }
  };
  chercherPages(path.join(RACINE, 'public'));
  const sansEnveloppe = [];
  for (const p of pagesClient) {
    const html = fs.readFileSync(p, 'utf8');
    const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((x) => x[1]);
    // Une page sans script propre n'a rien à marquer.
    const propres = scripts.filter((u) => /^\/(modules|app)\//.test(u));
    if (!propres.length) continue;
    const rang = scripts.findIndex((u) => /oasis-requete\.js$/.test(u));
    const nom = path.relative(RACINE, p);
    if (rang < 0) { sansEnveloppe.push(`${nom} : ne charge pas oasis-requete.js`); continue; }
    const premierPropre = scripts.findIndex((u) => /^\/(modules|app)\//.test(u));
    if (rang > premierPropre) {
      sansEnveloppe.push(`${nom} : oasis-requete.js après ${scripts[premierPropre]}`);
    }
  }
  verifier('toute page portant du code client charge l’enveloppe qui marque les requêtes, avant ses propres scripts',
    sansEnveloppe.length === 0,
    sansEnveloppe.join(' | ') || `${pagesClient.length} pages examinées`);

  // ── Une clé demandée à une table qui ne la porte pas ──
  //
  // La fonction de traduction d'un module retombe sur la clé elle-même quand
  // elle ne la connaît pas. C'est une bonne propriété — un libellé oublié
  // n'empêche pas l'écran de se rendre —, mais c'est aussi un **silence** : le
  // dépôt n'avait aucun moyen de savoir qu'une clé demandée n'existait pas.
  //
  // La suite « traductions » garde que les trois volets d'une table portent les
  // mêmes clés. Elle ne regardait pas le sens inverse : les clés que le code
  // **demande**. Mesuré le 9 novembre 2026 : `exec-utilisateurs.js` demandait
  // sept libellés à `pt`, la table de quinze que le portage PESSCO avait laissée
  // à côté de celle du module — six n'y étaient pas, reprises de PR. L'écran
  // affichait donc « password », « confirm_admin_password », et un mot de passe
  // annoncé par « password_gen ». Rien n'exerçait cet écran, et rien ne le
  // disait (ADR-003 n° 5.f.76).
  //
  // Le garde part **sans aucune dispense**, et c'est la mesure qui le permet :
  // cinq écrans, 2 401 clés demandées, zéro absente. Deux conditions l'ont
  // rendu exact :
  //
  //   · les **commentaires** sont effacés d'abord. Deux fichiers portent
  //     « rt('cle') » et « mt('cle') » dans leur exemple d'usage, et un garde
  //     qui rougit sur la prose qui l'explique empêche d'écrire cette prose —
  //     même leçon que le garde du bouton effacé, et que le relevé des gestes ;
  //   · une clé **composée** — `te('avancement_' + x)` — n'est pas une clé : le
  //     littéral n'en est qu'un morceau. Le garde les écarte par le `+` qui
  //     suit, et non par une liste d'exceptions qui aurait vieilli.
  {
    const nu = (texte) => texte
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/(^|[^:])\/\/.*$/gm, '$1');
    // Clés de premier niveau de l'objet littéral ouvert à `debut`.
    const clesDuBloc = (texte, debut) => {
      const cles = [];
      let i = debut + 1;
      let profondeur = 0;
      let chaine = null;
      while (i < texte.length) {
        const c = texte[i];
        if (chaine) {
          if (c === '\\') { i += 2; continue; }
          if (c === chaine) chaine = null;
          i += 1;
          continue;
        }
        if (c === "'" || c === '"' || c === '`') { chaine = c; i += 1; continue; }
        if (c === '{' || c === '[' || c === '(') { profondeur += 1; i += 1; continue; }
        if (c === '}' || c === ']' || c === ')') {
          if (c === '}' && profondeur === 0) break;
          profondeur -= 1;
          i += 1;
          continue;
        }
        if (profondeur === 0 && /[\s,{]/.test(texte[i - 1] || '')) {
          const m = /^([A-Za-z_$][A-Za-z0-9_$]*|'[^']+'|"[^"]+")\s*:/.exec(texte.slice(i));
          if (m) { cles.push(m[1].replace(/^['"]|['"]$/g, '')); i += m[0].length; continue; }
        }
        i += 1;
      }
      return cles;
    };
    // Un écran : sa table, son répertoire, et les noms de sa fonction.
    const ECRANS = [
      // SURV de même depuis le 25 novembre 2026 (n° 5.f.153).
      { nom: 'SURV', table: 'EXEC_TR', dir: 'public/modules/execution/js', ts: 'frontend/execution', fn: ['te'] },
      // PLAN se convertit fichier par fichier : sa table vit dans `frontend/`
      // depuis le 14 novembre 2026, et ses appels encore dans `public/`. Les
      // deux répertoires sont lus — ne lire que l'un aurait déclaré orphelines
      // les 2 000 clés de l'autre, ou ne les aurait plus vues (n° 5.f.101).
      { nom: 'PLAN', table: 'PLAN_TR', dir: 'public/modules/planification/js', ts: 'frontend/planification', fn: ['pt', 'tp'] },
      // RAMP de même depuis le 23 novembre 2026 (n° 5.f.140).
      { nom: 'RAMP', table: 'RAMP_TR', dir: 'public/modules/ramp/js', ts: 'frontend/ramp', fn: ['tr', 'rt'] },
      // CARE de même depuis le 17 novembre 2026 (n° 5.f.116).
      { nom: 'CARE', table: 'MES_TR', dir: 'public/modules/mesures/js', ts: 'frontend/mesures', fn: ['tm', 'mt'] },
      // PR de même depuis le 19 novembre 2026 (n° 5.f.128).
      { nom: 'PR', table: 'TRANSLATIONS', dir: 'public/modules/profil_risque/js', ts: 'frontend/profil_risque', fn: ['pt', 't'] },
    ];
    const orphelines = [];
    let demandees = 0;
    let examines = 0;
    ECRANS.forEach((e) => {
      const d = path.join(RACINE, e.dir);
      const dts = e.ts ? path.join(RACINE, e.ts) : null;
      // Un écran converti en React n'a plus de `public/modules/<nom>/js` : son
      // absence n'est pas un défaut, c'est l'avancement de la reprise.
      if (!fs.existsSync(d) && !(dts && fs.existsSync(dts))) return;
      examines += 1;
      const fichiers = fs.existsSync(d)
        ? fs.readdirSync(d).filter((x) => x.endsWith('.js')).map((x) => path.join(d, x)) : [];
      // ── Et ses fichiers convertis, où la table a pu partir ──
      //
      // Un volet converti s'écrit `export const FR = {` : ni `PLAN_TR = {`, ni
      // `PLAN_TR.fr = {`. Sans ce motif, la table passée en TypeScript aurait
      // rendu **toutes** les clés orphelines — ou, pire, un garde réécrit à la
      // hâte les aurait tues.
      const parcourirTs = (r) => fs.readdirSync(r, { withFileTypes: true }).forEach((x) => {
        const p = path.join(r, x.name);
        if (x.isDirectory()) parcourirTs(p);
        else if (/\.tsx?$/.test(x.name)) fichiers.push(p);
      });
      if (dts && fs.existsSync(dts)) parcourirTs(dts);
      const cles = new Set();
      fichiers.forEach((x) => {
        // Les commentaires sont effacés **avant la lecture de la table**, et
        // c'est la correction d'un faux positif de ce garde même : une
        // apostrophe française dans un commentaire de la table ouvrait une
        // chaîne fantôme qui avalait le reste du bloc, et le garde annonçait
        // cinq clés absentes de CARE qui y étaient. La suite « traductions »
        // le savait et traversait les commentaires ; cette lecture-ci les
        // retire, ce qui revient au même et se lit mieux.
        const texte = nu(fs.readFileSync(x, 'utf8'));
        // La table elle-même : ses clés de premier niveau sont ses volets.
        for (const m of texte.matchAll(new RegExp(`${e.table}\\s*=\\s*\\{`, 'g'))) {
          const o = texte.indexOf('{', m.index + m[0].length - 1);
          clesDuBloc(texte, o).forEach((volet) => {
            const p = texte.indexOf('{', texte.indexOf(`${volet}:`, o));
            if (p > 0) clesDuBloc(texte, p).forEach((k) => cles.add(k));
          });
        }
        // Un volet posé depuis un autre fichier, ou complété.
        for (const m of texte.matchAll(new RegExp(`${e.table}\\.(fr|en|pt)\\s*=\\s*\\{`, 'g'))) {
          clesDuBloc(texte, texte.indexOf('{', m.index + m[0].length - 1)).forEach((k) => cles.add(k));
        }
        for (const m of texte.matchAll(new RegExp(`Object\\.assign\\(${e.table}\\.(fr|en|pt)\\s*,\\s*\\{`, 'g'))) {
          clesDuBloc(texte, texte.indexOf('{', m.index + m[0].length - 1)).forEach((k) => cles.add(k));
        }
        // Un volet converti : une constante nommée de la langue.
        for (const m of texte.matchAll(/\bconst (FR|EN|PT)\b[^=\n]*=\s*\{/g)) {
          clesDuBloc(texte, texte.indexOf('{', m.index + m[0].length - 1)).forEach((k) => cles.add(k));
        }
      });
      fichiers.forEach((x) => {
        const texte = nu(fs.readFileSync(x, 'utf8'));
        e.fn.forEach((nom) => {
          for (const m of texte.matchAll(new RegExp(`\\b${nom}\\('([^']+)'\\s*(\\+)?`, 'g'))) {
            if (m[2]) continue;      // clé composée : le littéral n'en est qu'un morceau
            demandees += 1;
            if (!cles.has(m[1])) {
              orphelines.push(`${e.nom} · ${path.basename(x)} : ${nom}('${m[1]}') — absente de ${e.table}`);
            }
          }
        });
      });
    });
    verifier('aucun écran ne demande à sa table une clé qu’elle ne porte pas',
      examines > 0 && orphelines.length === 0,
      orphelines.length ? orphelines.slice(0, 6).join(' · ')
        : `${examines} écran(s), ${demandees} clé(s) demandée(s), aucune orpheline`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  Les suites elles-mêmes, que ce garde-fou ne regardait pas
  // ══════════════════════════════════════════════════════════════════════════
  //
  // Tout ce qui précède porte sur `public/`, `src/` et `server.js` : les suites
  // n'avaient **aucun plafond**. Or c'est l'argument de taille qui a justifié de
  // leur donner un fichier par écran — « `parcours` porte 3 200 lignes, y ajouter
  // un second écran ferait un fichier que personne ne lirait, et le garde-fou de
  // taille le refuserait à bon droit ». Il ne l'aurait pas refusé : il ne les
  // voit pas.
  //
  // Mesuré le 10 novembre 2026 : `surv.smoke.js` porte **7 828 lignes**,
  // `ramp.navigateur.smoke.js` 6 525 — trois et quatre fois le seuil des
  // sources, sans que rien le dise.
  //
  // ── Ce que ce garde fait, et ce qu'il ne fait pas ──
  //
  // Il ne découpe rien aujourd'hui : un découpage de suite est un travail à
  // part, et le faire au passage serait pire que la dette. Il **arrête la
  // croissance silencieuse** : chaque suite déclare la taille qu'elle a, et la
  // dépasser demande de relever le chiffre — c'est-à-dire de le voir.
  //
  // `MARGE` donne la même tolérance de 5 % qu'aux sources : une ronde de plus
  // ne fait pas rougir une campagne, deux le font.
  //
  // *Un seuil qu'on ne regarde pas n'est pas un seuil.*
  const SUITES_TOLEREES = {
    // ── 8 726 → 7 739 → 7 513, et un budget qui baisse deux fois ──
    //
    // Deux tours de suite, ce budget a été relevé — et la seconde fois en
    // écrivant que « le découpage devient la prochaine étape ». Il l'a été :
    // la mise en place commune est partie dans surv-socle.js, la ronde des
    // pièces dans surv-pieces.smoke.js, et celle du circuit guidé dans
    // surv-circuit.smoke.js — chacune avec son port et son entrée dans la
    // table, et le relevé des gestes réunit leurs journaux.
    //
    // La seconde coupe a d'abord été faite **au mauvais endroit** : la ronde
    // du circuit se terminait par le ménage du dossier d'une autre chaîne, et
    // l'extraction a rendu « chaine is not defined ». On ne coupe pas un
    // fichier là où c'est commode, mais là où il n'est pas lié.
    //
    // Le chiffre baisse donc deux fois : *un budget qui ne fait que monter
    // n'est pas un budget, c'est une chronique.*
    //
    // ── 7 513 → 7 890, et pourquoi il remonte ──
    //
    // Les quatre échanges du remplisseur de checklist — le classeur qui sort,
    // le document qui s'imprime, le classeur qui rentre, la bascule qui retire
    // un regroupement du décompte — sont venus ici et non dans une suite à
    // part, et la raison est celle qui a présidé aux coupes précédentes : ce
    // bloc **est lié**. Il lui faut un dossier, une checklist rattachée et le
    // volet à l'étape « Réalisation », c'est-à-dire la chaîne que ce fichier
    // bâtit déjà. L'y poser coûte trois cents lignes ; l'extraire coûterait de
    // rebâtir la chaîne, et un second jeu d'essai à tenir d'accord avec
    // celui-ci.
    //
    // Il remonte donc, et **à découvert** : c'est l'office de ce garde, qui
    // n'empêche pas de grandir mais empêche de grandir en silence. La coupe
    // qui vient est nommée : le remplisseur est un éditeur plein écran de
    // seize gestes, qui n'a besoin que d'un dossier et d'une checklist — un
    // `surv-checklist.smoke.js` les lui donnerait, et emporterait du même coup
    // les douze occurrences que la ronde du volet exerce aujourd'hui.
    //
    // ── 7 890 → 7 736 : la configuration des processus s'en va ──
    //
    // Elle bâtissait déjà son propre processus et le retirait ; elle n'était
    // liée à rien d'autre ici. Partie dans surv-processus.smoke.js, elle y a
    // reçu les trois gestes qui lui manquaient (n° 5.f.91).
    'surv.smoke.js': 7736,
    'ramp.navigateur.smoke.js': 6526,
    'profil-risque.navigateur.smoke.js': 3432,
    // 3 211 → 3 430, le 8 décembre 2026 : deux écarts BPMN mesurés puis
    // corrigés. Le registre que le serveur n'a pas rendu (P7) a mangé la marge
    // sans la franchir ; la file hors ligne qu'une session expirée bloquait
    // (P2) l'a franchie. Les deux sont **liés** : ils ont besoin d'une session
    // ouverte par le formulaire et d'une page servie, la chaîne que ce fichier
    // bâtit déjà. La coupe qui vient est nommée : les blocs BPMN, qui ouvrent
    // chacun leur propre contexte, partiraient ensemble dans un
    // `parcours-bpmn.smoke.js` sans rien rebâtir.
    'parcours.smoke.js': 3430,
    'planification.navigateur.smoke.js': 2720,
    'mesures.navigateur.smoke.js': 2652,
    // 2 377 → 2 473 : le garde qui vérifie qu'un écran charge le fichier du
    // socle dont il appelle les noms. Il est né d'un défaut que rien d'autre
    // ne pouvait voir — cinq téléchargements de SURV levaient une exception.
    //
    // 2 473 → 2 602 : le garde des listes de réparation. Un chemin qu'aucune
    // balise ne porte, lu par aucune construction : converti, un fichier de
    // RAMP l'aurait laissé nommer un script disparu (n° 5.f.141).
    'taille.smoke.js': 2602,
    // 1 802 → 1 997 : cinq contrôles de plus, et les deux derniers tiennent le
    // relevé lui-même. Trois sur le nommage — l'aide de fichier qui écrit un
    // gestionnaire, le refus de poursuivre l'indirection d'un cran de plus, le
    // gabarit qui n'écrit pas un appel —, un sur la ligne par fichier qui
    // taisait ses indécidables, et un qui vérifie que chaque relevé **figé**
    // décrit encore ce que le nommeur produit. Ce dernier a trouvé deux
    // fichiers périmés à son premier passage. Cette suite grandit par contrôles
    // unitaires de règles : c'est son office, et elle n'a de chaîne à partager
    // avec personne.
    // 1 997 → 2 106 : les deux contrôles du nommeur qui reconnaît une action de
    // barre sous la forme que la construction réimprime (n° 5.f.117). Sans eux,
    // un geste pressé de CARE passait pour non exercé dès sa conversion.
    // 2 106 → 2 246, le 5 décembre 2026, en deux temps. La configuration livrée
    // en lecture seule (sept contrôles, `src/configuration.js`) a d'abord mangé
    // la marge **sans le dire** — 2 189 lignes, sous les 5 % ; le report du
    // correctif d'authentification (520665e : historique des mots de passe qui
    // retient, quatre contrôles) l'a franchie. Les deux sont des règles du
    // socle éprouvées sans serveur : c'est l'office de cette suite.
    // 2 246 → 2 360, les 9 et 10 décembre 2026 : deux courses du BPMN P3,
    // chacune jouée dans un processus à part — la portée qui change entre le
    // contrôle et l'écriture (dix contrôles, `portee-en-course.js`) et le
    // journal du socle en panne après une écriture (trois, `journal-en-panne.js`).
    // Les scénarios vivent dans leurs fichiers ; ici ne restent que les verdicts.
    'unitaires.smoke.js': 2360,
    'ramp.smoke.js': 1447,
    // Franchi le 11 novembre 2026, au tour suivant la pose de ce garde : la
    // ronde de portée des notifications l'a mené de 995 à 1 174 lignes, et le
    // contrôle l'a dit — « non déclaré ». C'est exactement son office. Le dépôt
    // d'une pièce et les champs écartés d'une constatation opposable l'ont porté
    // à 1 297.
    'execution.smoke.js': 1297,
    // ── Un budget qui naît, et c'est le garde qui l'a demandé ──
    //
    // Cette suite vivait sous le seuil des mille lignes : elle n'avait pas de
    // budget, et n'en avait pas besoin. La ronde du formulaire de constatation
    // l'a portée de 880 à 1 168 lignes, et le garde a dit « non déclaré » —
    // c'est son autre office, celui qu'on voit moins : il ne surveille pas
    // seulement les gros fichiers, il **remarque qu'un fichier est devenu
    // gros**.
    //
    // Le bloc ajouté est lié : le tiroir de la constatation ne s'ouvre que sur
    // un dossier, et sa date d'ouverture ne se mesure que si l'activité a une
    // date de début. La chaîne de cette suite les porte toutes les deux.
    'surv-pieces.smoke.js': 1168,
  };
  const SEUIL_SUITE = 1000;
  const DOSSIER_SUITES = path.join(RACINE, 'tests', 'smoke');
  const horsBudget = [];
  const budgetsMorts = [];
  const suitesLues = fs.readdirSync(DOSSIER_SUITES).filter((f) => /\.js$/.test(f));
  suitesLues.forEach((f) => {
    const n = fs.readFileSync(path.join(DOSSIER_SUITES, f), 'utf8').split('\n').length;
    const budget = SUITES_TOLEREES[f];
    if (budget === undefined) {
      if (n > SEUIL_SUITE) horsBudget.push(`${f} : ${n} lignes (non déclaré)`);
      return;
    }
    if (n > Math.round(budget * MARGE)) horsBudget.push(`${f} : ${n} lignes (toléré ${budget})`);
    // Une suite découpée doit faire tomber son budget, sinon la déclaration
    // survit à ce qu'elle décrivait et ne garde plus rien.
    if (n < Math.round(budget * 0.75)) budgetsMorts.push(`${f} : ${n} lignes, toléré ${budget} — budget à revoir`);
  });
  verifier(`aucune suite au-delà de ${SEUIL_SUITE} lignes hors budget déclaré`,
    horsBudget.length === 0, horsBudget.join(' · '));
  verifier('aucun budget de suite ne survit largement à ce qu’il décrivait',
    budgetsMorts.length === 0, budgetsMorts.join(' · '));
  // Un budget déclaré pour un fichier qui n'existe plus se tairait pour toujours.
  const budgetsSansFichier = Object.keys(SUITES_TOLEREES).filter((f) => !suitesLues.includes(f));
  verifier('aucun budget de suite ne nomme un fichier absent',
    budgetsSansFichier.length === 0, budgetsSansFichier.join(', '));

  return bilan('taille');
};
