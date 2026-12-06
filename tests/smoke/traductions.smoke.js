// Fumée — garde-fou des tables de traduction.
//
// Chaque module range ses libellés dans une table à trois volets — `fr`, `en`,
// `pt` — et sa fonction de traduction retombe sur le français, puis sur la clé
// elle-même. Une clé oubliée dans un volet ne fait donc rien échouer : l'écran
// s'affiche, en français au milieu du portugais. Une clé écrite dans le seul
// volet portugais ne s'affiche jamais, et personne ne le remarque.
//
// Les deux défauts se sont présentés ensemble dans Planification :
// `cal_avancar` n'existait qu'en portugais — le nom de la clé avait été traduit
// avec sa valeur. La suite refuse désormais que les trois volets divergent.
//
// Elle ne démarre pas de serveur : elle lit les sources.
const fs = require('fs');
const path = require('path');
const { verifier, bilan, cheminSocle } = require('./harness');

const RACINE = path.join(__dirname, '..', '..');

// Un module : le nom de sa table globale, et où vivent ses scripts.
//
// ── Le répertoire se déduit, il ne se recopie pas ──
//
// Un module converti en React (ADR-003, 5.c) porte ses tables dans
// `frontend/<nom>/`, et son `public/modules/<nom>/js/` disparaît. Le répertoire
// écrit à la main ici aurait cessé de voir le module **au moment même de sa
// conversion** : c'est le mode de défaillance qu'un détecteur d'écritures
// différables avait déjà eu en 5.b, où il rendait « 0 entrée(s) » pile quand la
// liste changeait de fichier.
//
// Celui-ci ne s'est pas tu — le contrôle de lisibilité a rendu
// « DROITS (fr:0 en:0 pt:0) » le 6 octobre 2026, et c'est ainsi qu'on l'a su.
// Mais il ne faut pas compter là-dessus six fois de suite : `repertoire()`
// prend le `frontend/` du module quand il existe, son `public/` sinon.
const TABLES = [
  { nom: 'portail', global: 'I18N', js: 'public/js', ts: 'frontend/portail' },
  { nom: 'SURV', global: 'EXEC_TR', js: 'public/modules/execution/js', ts: 'frontend/execution' },
  { nom: 'PLAN', global: 'PLAN_TR', js: 'public/modules/planification/js', ts: 'frontend/planification' },
  { nom: 'RAMP', global: 'RAMP_TR', js: 'public/modules/ramp/js', ts: 'frontend/ramp' },
  { nom: 'CARE', global: 'MES_TR', js: 'public/modules/mesures/js', ts: 'frontend/mesures' },
  { nom: 'PR', global: 'TRANSLATIONS', js: 'public/modules/profil_risque/js', ts: 'frontend/profil_risque' },
  { nom: 'DROITS', global: 'DR_TR', js: 'public/modules/droits/js', ts: 'frontend/droits' },
];

// Le répertoire réellement servi par un module. `ts` l'emporte dès qu'il
// existe : un module converti n'a plus de `js`.
const repertoire = (mod) => (mod.ts && fs.existsSync(path.join(RACINE, mod.ts)) ? mod.ts : mod.js);

const LANGUES = ['fr', 'en', 'pt'];

function scripts(dossier) {
  const liste = [];
  const parcourir = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { parcourir(p); return; }
    // `.ts` autant que `.js` : le socle est passé en TypeScript (ADR-003, 5.b),
    // et ses tables de libellés y vivent désormais.
    if (/\.(js|ts)$/.test(e.name)) liste.push(p);
  });
  // Un répertoire disparu n'est pas une erreur : `public/shared/js` s'est vidé
  // le 6 octobre 2026, le dernier de ses douze fichiers ayant été converti.
  const racine = path.join(RACINE, dossier);
  if (fs.existsSync(racine)) parcourir(racine);
  return liste.sort();
}

// Clés de premier niveau de l'objet littéral ouvert à `debut` (index de son « { »).
//
// Les tables ne s'exécutent pas hors navigateur : on les lit. Chaînes et
// commentaires sont traversés sans être interprétés — un commentaire français
// porte des apostrophes qui, lues comme du code, ouvriraient une chaîne
// fantôme avalant le reste du bloc.
function clesDuBloc(texte, debut) {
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
    if (c === '/' && texte[i + 1] === '/') {
      i = texte.indexOf('\n', i);
      if (i < 0) break;
      continue;
    }
    if (c === '/' && texte[i + 1] === '*') {
      i = texte.indexOf('*/', i);
      if (i < 0) break;
      i += 2;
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
      if (m) {
        cles.push(m[1].replace(/^['"]|['"]$/g, ''));
        i += m[0].length;
        continue;
      }
    }
    i += 1;
  }
  return cles;
}

// Un volet s'ouvre de quatre façons : dans la table elle-même (`pt: {`), par
// affectation depuis un fichier chargé ensuite (`EXEC_TR.pt = {`), par
// complément (`Object.assign(RAMP_TR.pt, {`), ou — pour un module converti en
// TypeScript — comme une constante nommée de la langue (`const PT: … = {`).
//
// La quatrième n'est pas une commodité : sans elle, un module converti rendrait
// trois volets vides, et le contrôle de lisibilité le dénoncerait sans dire que
// la cause est la **forme** de la table, non son contenu.
function clesDeLangue(fichiers, global, langue) {
  const cles = new Set();
  const motifs = [
    new RegExp(`(^|[^A-Za-z0-9_$.])${langue}\\s*:\\s*\\{`, 'g'),
    new RegExp(`${global}\\.${langue}\\s*=\\s*\\{`, 'g'),
    new RegExp(`Object\\.assign\\(\\s*${global}\\.${langue}\\s*,\\s*\\{`, 'g'),
    new RegExp(`\\bconst ${langue.toUpperCase()}\\b[^=\n]*=\\s*\\{`, 'g'),
  ];
  fichiers.forEach((f) => {
    const texte = fs.readFileSync(f, 'utf8');
    motifs.forEach((re) => {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(texte))) {
        const ouverture = texte.indexOf('{', m.index + m[0].length - 1);
        clesDuBloc(texte, ouverture).forEach((k) => cles.add(k));
      }
    });
  });
  return cles;
}

module.exports = async function () {
  console.log('\n── Garde-fou : tables de traduction ──');

  const ecarts = [];
  const vides = [];

  TABLES.forEach((mod) => {
    const fichiers = scripts(repertoire(mod));
    const par = {};
    LANGUES.forEach((lg) => { par[lg] = clesDeLangue(fichiers, mod.global, lg); });

    // Une table illisible passerait pour une table sans écart : on le dit.
    if (LANGUES.some((lg) => par[lg].size === 0)) {
      vides.push(`${mod.nom} (${LANGUES.map((lg) => `${lg}:${par[lg].size}`).join(' ')})`);
      return;
    }

    LANGUES.slice(1).forEach((lg) => {
      [...par.fr].filter((k) => !par[lg].has(k))
        .forEach((k) => ecarts.push(`${mod.nom} : « ${k} » sans ${lg}`));
      [...par[lg]].filter((k) => !par.fr.has(k))
        .forEach((k) => ecarts.push(`${mod.nom} : « ${k} » en ${lg} seulement`));
    });
  });

  verifier('chaque table de traduction est lisible',
    vides.length === 0, vides.join(' · '));
  verifier('les trois volets de chaque table portent les mêmes clés',
    ecarts.length === 0, `${ecarts.length} écart(s) — ${ecarts.slice(0, 6).join(' · ')}`);

  controlerPhrasesServeur();
  controlerAccentsPortugais();
  controlerAccentsFrancais();

  return bilan('traductions');
};

// ── Accents du français ──
// Le volet français de SURV portait soixante-douze valeurs privées de leurs
// accents — « Activites de Supervision » en titre de page, d'entrée de menu et
// d'export PDF, « Etats », « Annee », « deja declenchees ont ete exclues ».
// Aucune de ces formes n'est française : on les cherche dans les chaînes de
// chaque volet `fr` (ou `const FR`), des modules comme du socle converti.
//
// Les limites de mot ne sont pas `\b` : pour JavaScript, « é » n'est pas une
// lettre, et `\bete\b` mordrait dans « complète ». Les clés et les trous
// `{debut}` ne sont pas du texte : ils sont écartés.
const SANS_ACCENT_FR = ['activite', 'activites', 'etat', 'etats', 'ecart', 'ecarts', 'delai', 'delais',
  'creer', 'cree', 'creee', 'creees', 'annee', 'annees', 'echeance', 'echeances', 'equipe', 'equipes',
  'evaluation', 'evaluations', 'deja', 'ete', 'etes', 'declenche', 'declenchee', 'declenchees', 'declencher',
  'declenchement', 'cloture', 'cloturee', 'cloturees', 'cloturer', 'echange', 'echanges', 'telecharger',
  'selectionner', 'reinitialiser', 'deconnexion', 'generer', 'referentiel', 'referentiels', 'reference',
  'references', 'perimetre', 'synthese', 'apercu', 'repondre', 'prevue', 'prevues', 'criticite',
  'reglementaire', 'reglementaires', 'succes', 'egalement', 'evenement', 'evenements', 'categorie',
  'categories', 'donnee', 'donnees', 'parametre', 'parametres', 'periode', 'debut', 'detail', 'details',
  'etape', 'etapes', 'numero', 'precedent', 'precedente', 'planifiee', 'planifiees', 'soldee', 'envoyee',
  'envoyees', 'validee', 'rejetee', 'synchronises', 'designation', 'elaboration', 'emission'];
const LETTRE = 'A-Za-zÀ-ÖØ-öø-ÿŒœ';
const MOTIF_FR = new RegExp(`(?<![${LETTRE}])(${SANS_ACCENT_FR.join('|')})(?![${LETTRE}])`, 'i');

// Les chaînes du bloc ouvert à `debut`, sous-objets compris, hors clés.
function chainesDuBloc(texte, debut) {
  const chaines = [];
  let profondeur = 0;
  for (let i = debut; i < texte.length; i += 1) {
    const c = texte[i];
    if (c === '/' && texte[i + 1] === '/') { i = texte.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && texte[i + 1] === '*') { i = texte.indexOf('*/', i) + 1; if (i <= 0) break; continue; }
    if (c === "'" || c === '"' || c === '`') {
      let j = i + 1;
      while (j < texte.length && texte[j] !== c) j += texte[j] === '\\' ? 2 : 1;
      if (!/^\s*:/.test(texte.slice(j + 1, j + 40))) chaines.push(texte.slice(i + 1, j));
      i = j;
      continue;
    }
    if (c === '{' || c === '[' || c === '(') profondeur += 1;
    if (c === '}' || c === ']' || c === ')') { profondeur -= 1; if (profondeur === 0) break; }
  }
  return chaines;
}

function controlerAccentsFrancais() {
  const fichiers = [...TABLES.map(repertoire), 'frontend/socle'].flatMap((d) => scripts(d));
  const ouvertures = /(?:^|[^A-Za-z0-9_$.])fr\s*:\s*\{|\bconst FR\b[^=\n]*=\s*\{/g;
  const fautes = [];
  let lues = 0;
  fichiers.forEach((f) => {
    const texte = fs.readFileSync(f, 'utf8');
    for (const m of texte.matchAll(ouvertures)) {
      // Un commentaire peut citer l'ouverture — « (`const FR = {`) » en tête de
      // frontend/ramp/traductions-fiche.fr.ts — : ce n'est pas un volet.
      if (texte.slice(texte.lastIndexOf('\n', m.index) + 1, m.index).includes('//')) continue;
      chainesDuBloc(texte, m.index + m[0].length - 1).forEach((s) => {
        lues += 1;
        const faute = MOTIF_FR.exec(s.replace(/\$?\{[^}]*\}/g, ''));
        if (faute) fautes.push(`${path.relative(RACINE, f)} : « ${faute[1]} » dans « ${s.slice(0, 60)} »`);
      });
    }
  });
  // Un volet illisible passerait pour un volet sans faute : on exige d'en lire.
  verifier(`volets français : aucune forme privée de son accent (${lues} chaînes lues)`,
    lues > 1000 && fautes.length === 0, fautes.length ? fautes.slice(0, 6).join(' · ') : `${lues} chaînes lues`);
}

// ── Accents du portugais ──
// Des formes sans accent déjà corrigées une fois — « constituida »,
// « decisoria », « Avancar » — ne doivent pas revenir. Aucune n'existe en
// français ni en anglais : on les cherche dans les chaînes des volets
// portugais, du marqueur `pt` à la fin de chaque table.
const SANS_ACCENT_PT = ['constituida', 'constituidas', 'constituido', 'constituidos', 'decisoria', 'decisorio',
  'incluida', 'incluidas', 'incluido', 'incluidos', 'excluida', 'excluidas', 'excluido', 'excluidos',
  'substituida', 'substituido', 'especifico', 'especifica', 'avancar', 'tambem', 'ultimo', 'ultima',
  'codigo', 'periodo', 'analise', 'pagina', 'inicio', 'obrigatorio', 'obrigatoria', 'relatorio', 'nao',
  'mantem', 'enderecado', 'enderecada'];

function controlerAccentsPortugais() {
  // Le socle converti est lu **en entier** : ses fichiers ont perdu le préfixe
  // `oasis-` en passant dans `frontend/socle/`, et un filtre par nom aurait
  // cessé de les voir au moment même de la conversion. Ils portent tous des
  // libellés — l'attente, le bandeau, les refus, les gabarits accordés —, donc
  // les prendre tous est plus juste que de deviner lesquels.
  const tables = [
    ...TABLES.map(repertoire),
    'public/shared/js',
  // ── Et `traductions`, le nom des tables converties ──
  //
  // Le filtre lisait les fichiers par leur nom d'origine — `i18n`, `pr-utils`.
  // Une table convertie s'appelle `traductions.pt.ts` : celles de PLAN et de
  // CARE n'étaient lues par personne depuis leur conversion, et celle de PR
  // aurait cessé de l'être le jour de la sienne. Troisième fois que ce contrôle
  // se tait au changement de forme d'une table ; trouvé en convertissant PR,
  // non par un rouge (ADR-003, n° 5.f.128).
  ].flatMap((d) => scripts(d)).filter((f) => /i18n|traductions|pr-utils|oasis-messages-serveur|oasis-dates|oasis-commun/.test(f))
    .concat(scripts('frontend/socle'));
  const fautes = [];
  const motif = new RegExp(`\\b(${SANS_ACCENT_PT.join('|')})\\b`, 'i');
  tables.forEach((f) => {
    const texte = fs.readFileSync(f, 'utf8');
    // ── Le marqueur du volet portugais, et sa troisième forme ──
    //
    // `pt: {` pour les tables en JavaScript, `EXEC_TR.pt` pour celle que SURV
    // complète depuis un second fichier, et `const PT … = {` pour un module
    // converti en TypeScript (ADR-003, 5.c).
    //
    // **La troisième manquait, et ce contrôle était donc muet sur DROITS
    // converti.** Trouvé en contre-essayant : « Gestao » sans son tilde et
    // « Codigo » sans son accent passaient tous deux au vert. Faute de
    // marqueur, le fichier tombait dans la branche des paires et des triplets,
    // qui ne trouve rien dans une table à volets — c'est-à-dire qu'il était lu
    // **et vide**. Deuxième fois que ce contrôle se tait au changement de forme
    // d'une table ; la première avait coûté 84 traductions non vérifiées.
    const i = texte.search(/\bpt\s*[:=]\s*\{|EXEC_TR\.pt\b|\bconst PT\b[^=\n]*=\s*\{/);
    // Tables à un seul volet par ligne (messages, dates, erreurs) : on lit le
    // troisième élément de chaque triplet, qui est le portugais.
    //
    // ── Et le **second** élément des paires, qui ne l'était pas ──
    //
    // La table des phrases du serveur est faite de paires `[en, pt]` : le
    // français y est la **clé**, non un élément. L'extracteur ne lisant que les
    // triplets, ses 84 traductions portugaises n'étaient pas contrôlées —
    // lacune antérieure à la conversion du socle, et trouvée en contre-essayant
    // son branchement. On lit donc aussi le dernier élément des paires.
    const portugais = i >= 0 ? texte.slice(i)
      : [...texte.matchAll(/\[\s*(['"`])(?:\\.|(?!\1).)*\1\s*,\s*(['"`])(?:\\.|(?!\2).)*\2\s*(?:,\s*(['"`])((?:\\.|(?!\3).)*)\3)?/g)]
        .map((m) => m[4] || '').join('\n')
        + [...texte.matchAll(/\bpt\s*:\s*(['"`])((?:\\.|(?!\1).)*)\1/g)].map((m) => m[2]).join('\n')
        // Les paires `['en', 'pt']` fermées juste après leur second élément :
        // c'est le `]` qui les distingue d'un triplet, dont le second est suivi
        // d'une virgule.
        + [...texte.matchAll(/\[\s*(['"`])(?:\\.|(?!\1).)*\1\s*,\s*(['"`])((?:\\.|(?!\2).)*)\2\s*\]/g)]
          .map((m) => m[3]).join('\n');
    for (const s of portugais.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)) {
      const m = motif.exec(s[2]);
      if (m) fautes.push(`${path.relative(RACINE, f)} : « ${m[1]} »`);
    }
    if (i < 0) {
      const m = motif.exec(portugais);
      if (m) fautes.push(`${path.relative(RACINE, f)} : « ${m[1]} »`);
    }
  });
  const uniques = [...new Set(fautes)];
  verifier('volets portugais : aucune forme privée de son accent', uniques.length === 0, uniques.slice(0, 6).join(' · '));
}

// ── Phrases d'erreur du serveur ──
// Le serveur répond souvent par une phrase française ; l'écran la traduit par
// la table oasis-messages-serveur.js. Chaque phrase émise doit y figurer, avec
// ses deux traductions et les mêmes trous.
function sourcesServeur() {
  const liste = [path.join(RACINE, 'server.js')];
  const parcourir = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) { parcourir(p); return; }
    if (e.name.endsWith('.js')) liste.push(p);
  });
  parcourir(path.join(RACINE, 'src'));
  return liste;
}

// La phrase qui suit `error:` ou `refuser(res,` : une ou plusieurs chaînes
// jointes par « + ». Les interpolations deviennent des trous {0}, {1}…
function phrasesServeur() {
  const phrases = new Map();
  const LITTERAL = /^\s*(['"`])((?:\\.|(?!\1)[\s\S])*)\1/;
  sourcesServeur().forEach((f) => {
    const texte = fs.readFileSync(f, 'utf8');
    for (const m of texte.matchAll(/(?:\berror\s*:|\brefuser\(\s*res\s*,)/g)) {
      let reste = texte.slice(m.index + m[0].length);
      let phrase = '';
      let lu = LITTERAL.exec(reste);
      if (!lu) continue;
      while (lu) {
        phrase += lu[2];
        reste = reste.slice(lu[0].length);
        const suite = /^\s*\+/.exec(reste);
        if (!suite) break;
        reste = reste.slice(suite[0].length);
        lu = LITTERAL.exec(reste);
      }
      if (/^[a-z0-9_]*$/.test(phrase)) continue; // un code, non une phrase
      let n = 0;
      const gabarit = phrase.replace(/\$\{[^}]*\}/g, () => `{${n++}}`).replace(/\\(['"`])/g, '$1');
      const ou = `${path.relative(RACINE, f)}:${texte.slice(0, m.index).split('\n').length}`;
      if (!phrases.has(gabarit)) phrases.set(gabarit, ou);
    }
  });
  return phrases;
}

function controlerPhrasesServeur() {
  const fenetre = {};
  const vm = require('vm');
  vm.runInContext(fs.readFileSync(cheminSocle('oasis-messages-serveur'), 'utf8'),
    vm.createContext({ window: fenetre }));
  const table = fenetre.OASIS_MESSAGES_SERVEUR || {};
  const trous = (s) => (String(s).match(/\{\d\}/g) || []).sort().join('');

  const phrases = phrasesServeur();
  const absentes = [...phrases].filter(([p]) => !table[p]);
  verifier(`chaque phrase d'erreur du serveur est traduite (${phrases.size})`,
    absentes.length === 0, absentes.slice(0, 5).map(([p, ou]) => `« ${p} » (${ou})`).join(' · '));

  const bancales = Object.entries(table).filter(([fr, t]) => !Array.isArray(t) || t.length !== 2
    || t.some((x) => !x || trous(x) !== trous(fr)));
  verifier('chaque entrée a ses deux traductions, avec les mêmes trous',
    bancales.length === 0, bancales.slice(0, 5).map(([fr]) => fr).join(' · '));

  // Toute page qui traduit les erreurs doit charger la table.
  const pages = ['public/index.html', ...fs.readdirSync(path.join(RACINE, 'public/modules'))
    .map((m) => `public/modules/${m}/index.html`)]
    .filter((p) => fs.existsSync(path.join(RACINE, p)));
  const sansTable = pages.filter((p) => {
    const h = fs.readFileSync(path.join(RACINE, p), 'utf8');
    return h.includes('oasis-commun.js') && !h.includes('oasis-messages-serveur.js');
  });
  verifier('chaque écran qui traduit les erreurs charge la table des phrases',
    sansTable.length === 0, sansTable.join(' · '));

  const mortes = Object.keys(table).filter((fr) => !phrases.has(fr));
  verifier('aucune traduction pour une phrase que le serveur n’émet plus',
    mortes.length === 0, mortes.slice(0, 5).join(' · '));

  // La traduction elle-même, telle que l'écran l'applique.
  const bac = { window: fenetre, localStorage: { getItem: () => 'fr' } };
  bac.window.PESSCO = { lang: 'fr' };
  const ctx = vm.createContext(bac);
  vm.runInContext(fs.readFileSync(cheminSocle('oasis-commun'), 'utf8'), ctx);
  const dire = (langue, corps) => { fenetre.PESSCO.lang = langue; return fenetre.oasisMessageErreur(corps, 400); };
  const r = {
    fr: dire('fr', { error: 'Classeur illisible' }),
    en: dire('en', { error: 'Classeur illisible' }),
    pt: dire('pt', { error: 'Classeur illisible' }),
    normFr: dire('fr', { error: 'introuvable', objet: 'carence' }),
    normEn: dire('en', { error: 'introuvable', objet: 'carence' }),
    normPt: dire('pt', { error: 'introuvable', objet: 'carence' }),
    normPtM: dire('pt', { error: 'introuvable', objet: 'rapport' }),
    normInconnu: dire('en', { error: 'introuvable', objet: 'objet_que_la_table_ignore' }),
    requisFrF: dire('fr', { error: 'requis', objet: 'designation' }),
    requisFrM: dire('fr', { error: 'requis', objet: 'motif' }),
    requisEn: dire('en', { error: 'requis', objet: 'mot_de_passe' }),
    requisPt: dire('pt', { error: 'requis', objet: 'mot_de_passe' }),
    inconnuFr: dire('fr', { error: 'inconnu', objet: 'vue', attendu: ['a'] }),
    inconnuEn: dire('en', { error: 'inconnu', objet: 'type_processus' }),
    inconnuPt: dire('pt', { error: 'inconnu', objet: 'portee' }),
    existantFr: dire('fr', { error: 'existant', objet: 'categorie' }),
    existantEn: dire('en', { error: 'existant', objet: 'utilisateur' }),
    lourdFr: dire('fr', { error: 'fichier_trop_volumineux', maxMo: 3.5 }),
    lourdEn: dire('en', { error: 'fichier_trop_volumineux', maxMo: 25 }),
    lourdSansMax: dire('pt', { error: 'fichier_trop_volumineux' }),
    reserveFr: dire('fr', { error: 'reserve', role: 'administrateurs' }),
    reserveEn: dire('en', { error: 'reserve', role: 'validateur' }),
    reservePt: dire('pt', { error: 'reserve', role: 'gestionnaire' }),
    reserveInconnu: dire('en', { error: 'reserve', role: 'role_que_la_table_ignore' }),
    refus: dire('fr', { error: 'forbidden' }),
    statutFr: dire('fr', { error: 'statut_requis', objet: 'notification', etats: ['soumis'] }),
    statutFrDeux: dire('fr', { error: 'statut_requis', objet: 'activite', etats: ['arrete', 'cloture'] }),
    statutEn: dire('en', { error: 'statut_requis', objet: 'rapport', etats: ['valide'] }),
    statutPt: dire('pt', { error: 'statut_requis', objet: 'formulaire', etats: ['brouillon'] }),
    statutSigle: dire('fr', { error: 'statut_requis', objet: 'pac', etats: ['accepte'] }),
    dejaFr: dire('fr', { error: 'deja', objet: 'dossier', etats: ['cloture'] }),
    figeEn: dire('en', { error: 'fige', objet: 'formulaire', etats: ['transmis'] }),
    figePt: dire('pt', { error: 'fige', objet: 'discussion', etats: ['clos'] }),
    usageFr: dire('fr', { error: 'en_usage', objet: 'categorie', n: 3 }),
    usageFrDesactivable: dire('fr', { error: 'en_usage', objet: 'parametre', n: 2, desactivable: true }),
    usagePt: dire('pt', { error: 'en_usage', objet: 'aeronef', n: 1, desactivable: true }),
    ecran: (() => { fenetre.PESSCO.lang = 'pt'; return fenetre.oasisChampRequis('intitule'); })(),
    gabarit: dire('pt', { error: 'Import refusé pour : Togo, Mali — hors de votre périmètre' }),
    horsPt: dire('pt', { error: 'hors_perimetre', objet: 'ecart', precision: 'Togo' }),
    horsEn: dire('en', { error: 'hors_perimetre', objet: 'contact' }),
    deuxTrous: dire('en', { error: 'Activité non réinitialisable : 2 constatation(s) et 1 rapport(s) en dépendent' }),
    message: dire('en', { message: 'Aucune donnée à exporter' }),
    inconnue: dire('en', { error: 'Une phrase que la table ignore' }),
    code: dire('pt', { error: 'plan_amende' }),
  };
  verifier('phrase du serveur rendue dans la langue de l’agent',
    r.fr === 'Classeur illisible' && r.en === 'Unreadable workbook' && r.pt === 'Livro de cálculo ilegível',
    JSON.stringify([r.fr, r.en, r.pt]));
  verifier('phrase à trous : la valeur passe dans la traduction',
    r.gabarit === 'Importação recusada para: Togo, Mali — fora do seu âmbito'
    && r.deuxTrous === 'Activity cannot be reset: 2 finding(s) and 1 report(s) depend on it',
    JSON.stringify([r.gabarit, r.deuxTrous]));
  verifier('phrase inconnue rendue telle quelle, code toujours traduit',
    r.message === 'No data to export' && r.inconnue === 'Une phrase que la table ignore'
    && /^Este plano foi emendado/.test(r.code), JSON.stringify([r.message, r.inconnue, r.code]));
  verifier('erreur normalisée composée dans la langue de l’agent, accordée',
    r.normFr === 'Carence introuvable' && r.normEn === 'Deficiency not found'
    && r.normPt === 'Deficiência não encontrada' && r.normPtM === 'Relatório não encontrado'
    && r.normInconnu === 'Item not found',
    JSON.stringify([r.normFr, r.normEn, r.normPt, r.normPtM, r.normInconnu]));

  verifier('champ requis accordé, au serveur comme à l’écran',
    r.requisFrF === 'Désignation requise' && r.requisFrM === 'Motif requis'
    && r.requisEn === 'Password required' && r.requisPt === 'Palavra-passe obrigatória'
    && r.ecran === 'Título obrigatório',
    JSON.stringify([r.requisFrF, r.requisFrM, r.requisEn, r.requisPt, r.ecran]));

  verifier('valeur inconnue et doublon composés, le nom à sa place',
    r.inconnuFr === 'Vue inconnue' && r.inconnuEn === 'Unknown process type'
    && r.inconnuPt === 'Âmbito desconhecido' && r.existantFr === 'Catégorie déjà existante'
    && r.existantEn === 'User already exists',
    JSON.stringify([r.inconnuFr, r.inconnuEn, r.inconnuPt, r.existantFr, r.existantEn]));

  verifier('hors périmètre composé, la précision entre parenthèses',
    r.horsPt === 'Constatação fora do seu âmbito (Togo)' && r.horsEn === 'Contact outside your scope',
    JSON.stringify([r.horsPt, r.horsEn]));

  verifier('fichier trop volumineux : la limite dite dans la langue de l’agent',
    r.lourdFr === 'Fichier trop volumineux (3,5 Mo maximum)' && r.lourdEn === 'File too large (25 MB maximum)'
    && r.lourdSansMax === 'Ficheiro demasiado grande.',
    JSON.stringify([r.lourdFr, r.lourdEn, r.lourdSansMax]));

  verifier('action réservée : le rôle dit dans la langue de l’agent',
    r.reserveFr === 'Action réservée aux administrateurs.' && r.reserveEn === 'Action restricted to the approver.'
    && r.reservePt === 'Ação reservada ao gestor do módulo.' && r.reserveInconnu === 'Action not allowed for your account.'
    && r.refus === 'Action non autorisée pour votre compte.',
    JSON.stringify([r.reserveFr, r.reserveEn, r.reservePt, r.reserveInconnu, r.refus]));

  // Chaque rôle cité par le serveur a sa phrase dans les trois langues, et la
  // table ne garde aucun rôle que le serveur ne cite plus.
  const roles = fenetre.OASIS_ROLES_SERVEUR || {};
  const rolesCites = new Map();
  sourcesServeur().forEach((f) => {
    const texte = fs.readFileSync(f, 'utf8');
    for (const m of texte.matchAll(/\breserve\(\s*res\s*,\s*'([a-z_]+)'\s*\)/g)) {
      if (!rolesCites.has(m[1])) rolesCites.set(m[1], `${path.relative(RACINE, f)}:${texte.slice(0, m.index).split('\n').length}`);
    }
  });
  const rolesSansNom = [...rolesCites].filter(([k]) => !(roles[k] || []).every(Boolean) || (roles[k] || []).length !== 3);
  verifier(`chaque rôle des actions réservées est nommé (${rolesCites.size})`,
    rolesSansNom.length === 0, rolesSansNom.map(([k, ou]) => `« ${k} » (${ou})`).join(' · '));
  const rolesOrphelins = Object.keys(roles).filter((k) => !rolesCites.has(k));
  verifier('aucun rôle que le serveur ne cite plus', rolesOrphelins.length === 0, rolesOrphelins.join(' · '));

  verifier('règle d’état composée, l’état accordé au nom',
    r.statutFr === 'Action possible seulement sur une notification soumise'
    && r.statutFrDeux === 'Action possible seulement sur une activité arrêtée ou clôturée'
    && r.statutEn === 'Only possible when the report is validated'
    && r.statutPt === 'Ação possível apenas quando o formulário está em rascunho'
    && r.statutSigle === 'Action possible seulement sur un PAC accepté'
    && r.dejaFr === 'Dossier déjà clôturé'
    && r.figeEn === 'Form transmitted: no further changes'
    && r.figePt === 'Discussão encerrada: alteração impossível',
    JSON.stringify([r.statutFr, r.statutFrDeux, r.statutEn, r.statutPt, r.statutSigle, r.dejaFr, r.figeEn, r.figePt]));
  verifier('élément encore utilisé : le compte et, s’il se désactive, le conseil',
    r.usageFr === 'Catégorie utilisée 3 fois : suppression impossible'
    && r.usageFrDesactivable === 'Paramètre utilisé 2 fois : suppression impossible — désactivez-le plutôt'
    && r.usagePt === 'Aeronave utilizada 1 vez(es): eliminação impossível — desative-a em vez disso',
    JSON.stringify([r.usageFr, r.usageFrDesactivable, r.usagePt]));

  // Chaque état cité par une règle d'état a ses formes dans les trois langues.
  const etatsTable = fenetre.OASIS_ETATS_SERVEUR || {};
  const etatsCites = new Map();
  sourcesServeur().forEach((f) => {
    const texte = fs.readFileSync(f, 'utf8');
    for (const m of texte.matchAll(/(?:statutRequis|dejaFait|fige)\(\s*res\s*,\s*'[a-z_]+'\s*,\s*(\[[^\]]*\]|'[a-z_]+')/g)) {
      for (const e of m[1].matchAll(/'([a-z_]+)'/g)) {
        if (!etatsCites.has(e[1])) etatsCites.set(e[1], `${path.relative(RACINE, f)}:${texte.slice(0, m.index).split('\n').length}`);
      }
    }
  });
  const etatsSansForme = [...etatsCites].filter(([k]) => {
    const e = etatsTable[k];
    return !e || e.length !== 3 || !e[0][0] || !e[0][1] || !e[1][0] || !e[2][0] || !e[2][1];
  });
  verifier(`chaque état des règles d’état est nommé (${etatsCites.size})`,
    etatsSansForme.length === 0, etatsSansForme.map(([k, ou]) => `« ${k} » (${ou})`).join(' · '));
  const etatsOrphelins = Object.keys(etatsTable).filter((k) => !etatsCites.has(k));
  verifier('aucun état que le serveur ne cite plus', etatsOrphelins.length === 0, etatsOrphelins.join(' · '));

  // Chaque objet cité par une erreur normalisée a son nom dans les trois
  // langues, et son genre là où la phrase s'accorde.
  const objets = fenetre.OASIS_OBJETS_SERVEUR || {};
  const cites = new Map();
  // Côté serveur, la réponse ; côté écran, le même message constaté avant l’envoi.
  const ecrans = [];
  const parcourirEcrans = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) parcourirEcrans(p);
    else if (e.name.endsWith('.js')) ecrans.push(p);
  });
  parcourirEcrans(path.join(RACINE, 'public'));
  [...sourcesServeur(), ...ecrans].forEach((f) => {
    const texte = fs.readFileSync(f, 'utf8');
    for (const m of texte.matchAll(/\b(?:(?:introuvable|requis|inconnu|existant|horsPerimetre|statutRequis|dejaFait|fige|enUsage)\(\s*res\s*,|oasisChampRequis\()\s*'([a-z_]+)'\s*[,)]/g)) {
      if (!cites.has(m[1])) cites.set(m[1], `${path.relative(RACINE, f)}:${texte.slice(0, m.index).split('\n').length}`);
    }
  });
  const sansNom = [...cites].filter(([k]) => {
    const o = objets[k];
    return !o || o.length !== 3 || !o[0][0] || !o[1][0] || !o[2][0] || !['m', 'f'].includes(o[0][1]) || !['m', 'f'].includes(o[2][1]);
  });
  verifier(`chaque objet des erreurs normalisées est nommé (${cites.size})`,
    sansNom.length === 0, sansNom.map(([k, ou]) => `« ${k} » (${ou})`).join(' · '));
  const orphelins = Object.keys(objets).filter((k) => k !== 'element' && !cites.has(k));
  verifier('aucun nom d’objet que le serveur ne cite plus', orphelins.length === 0, orphelins.join(' · '));
}
