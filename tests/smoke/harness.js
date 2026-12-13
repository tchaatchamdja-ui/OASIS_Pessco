// OASIS — Harnais des tests de fumée.
//
// Démarre le serveur sur un port libre, ouvre une session, puis met à
// disposition un client HTTP et quelques assertions. Aucune dépendance
// externe : `node --test` n'est pas requis, `npm run smoke` suffit.
//
// Les tests ne modifient jamais data/ : le harnais recopie le dossier dans un
// répertoire temporaire et fait pointer le serveur dessus (OASIS_DATA_DIR).
//
// ── Viser une adresse plutôt qu'un processus (ADR-002, jalon n° 5) ──
//
// La réécriture en Java se fera module par module, par étranglement progressif.
// Ces contrôles sont la recette de chaque bascule : ils passent par HTTP avec
// session et n'appellent aucune fonction interne. Encore faut-il pouvoir les
// diriger ailleurs que sur le `server.js` qu'ils lancent eux-mêmes.
//
//   OASIS_SMOKE_BASE=http://localhost:8080 npm run smoke -- socle
//
// Le harnais ne démarre alors rien : il s'adresse à ce qui écoute là. En
// contrepartie il perd ce qui lisait le disque du serveur — `donnees`,
// `fichierExiste`, `logs` — car ce disque est ailleurs, et peut-être sur une
// autre machine. `srv.local` dit lequel des deux régimes est en cours ; les
// contrôles concernés se déclarent **hors de portée**, et le bilan les compte.
// Un contrôle tu serait pire qu'un contrôle absent.
//
// **La cible doit repartir des fixtures à chaque exécution.** En local, chaque
// suite reçoit une copie neuve ; à distance, non — et « socle » efface un
// compte, « planification » supprime des plans, « RAMP » des inspections. Un
// second passage sur la même cible échoue, et l'on croit à une régression là
// où il n'y a qu'un jeu de données déjà consommé. `scripts/cible-essai.sh`
// rend la remise à zéro aussi courte que l'oubli serait coûteux.
//
// Pour la même raison, une cible sert **une suite à la fois** : à distance
// elles la partagent, alors qu'en local chacune a la sienne.
//
// Relevé du 26 septembre 2026, contre un serveur Node externe : **632 des 795
// contrôles passent**, 13 se déclarent hors de portée. Les 151 restants — les
// suites « taille », « traductions », « unitaires » et « magasin-pg » — lisent
// les sources ou visent une base, et n'ont pas de serveur d'application à
// atteindre.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RACINE = path.join(__dirname, '..', '..');
// La liste des collections migrées : `donnees()` doit savoir où chercher.
//
// Lue **dans la source**, et non par `require` : charger `src/magasin.js`
// chargerait `src/store.js`, qui fige son répertoire de données à l'import. Ce
// harnais est requis par toutes les suites avant qu'« unitaires » ne pose le
// sien, et les écritures d'essai partiraient alors dans le vrai `data/`. Le
// défaut est connu, et il a déjà été corrigé une fois dans la suite « taille » :
// il ne faut pas le réintroduire ici.
const COLLECTIONS_EN_BASE = new Set(
  ((fs.readFileSync(path.join(RACINE, 'src', 'magasin.js'), 'utf8')
    .match(/const MIGREES = new Set\(\[([\s\S]*?)\n\]\);/) || [])[1] || '')
    .match(/'([^']+)'/g)?.map((x) => x.slice(1, -1)) || [],
);

function copierDonnees() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-smoke-'));
  // Jeu de référence versionné : les tests ne dépendent pas de l'état de
  // data/, qui évolue au fil de l'exploitation. OASIS_SMOKE_DATA permet d'en
  // désigner un autre — par exemple les données réelles, pour un contrôle.
  const src = process.env.OASIS_SMOKE_DATA || path.join(RACINE, 'tests', 'fixtures');
  fs.mkdirSync(path.join(tmp, 'data'), { recursive: true });
  fs.readdirSync(src).forEach((f) => fs.copyFileSync(path.join(src, f), path.join(tmp, 'data', f)));
  // Config isolée : session unique désactivée pour ne pas évincer l'utilisateur
  const cfgDir = path.join(tmp, 'config');
  fs.mkdirSync(cfgDir, { recursive: true });
  fs.readdirSync(path.join(RACINE, 'config')).forEach((f) => {
    const contenu = fs.readFileSync(path.join(RACINE, 'config', f), 'utf-8');
    fs.writeFileSync(path.join(cfgDir, f), contenu.replace(/"singleSession":\s*true/g, '"singleSession": false'));
    fs.chmodSync(path.join(cfgDir, f), 0o444);
  });
  // En lecture seule, comme sous Docker : l'application ne réécrit jamais la
  // configuration livrée, et ce que l'administration change va au répertoire de
  // données (src/configuration.js). Une écriture en place lèverait, et la suite
  // qui l'aurait faite rougirait sur un 500.
  fs.chmodSync(cfgDir, 0o555);
  return tmp;
}

function attendre(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// `env` ajoute des variables à celles du serveur d'essai. Une suite qui éprouve
// un réglage — l'authentification à deux facteurs, par exemple — a besoin de le
// poser sans toucher au paramétrage des autres.
// ── L'isolement, quand une partie des données vit en base ──
//
// Chaque suite reçoit une copie neuve de `data/` : c'est ce qui la rend
// indépendante des autres. **Depuis que des collections vivent en base, cette
// copie ne suffit plus** — la base, elle, est partagée. La suite « socle »
// efface un compte, et les suivantes le cherchent en vain ; l'amorçage ne
// repose pas les comptes des fixtures, puisqu'il en trouve déjà.
//
// Chaque suite reçoit donc **son propre schéma PostgreSQL**, créé avant le
// démarrage et détruit à l'arrêt. L'isolement est rendu, et il l'est de la même
// façon des deux côtés : un répertoire à elle, un schéma à elle.
async function schemaIsole(port, dossierDonnees) {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  const nom = `oasis_smoke_${port}_${Math.random().toString(36).slice(2, 8)}`;
  // eslint-disable-next-line global-require
  const { Pool } = require('pg');
  const p = new Pool({ connectionString: url });
  await p.query(`DROP SCHEMA IF EXISTS ${nom} CASCADE`);
  await p.query(`CREATE SCHEMA ${nom}`);
  await p.end();
  const sep = url.includes('?') ? '&' : '?';
  const schema = { nom, url: `${url}${sep}options=-c%20search_path%3D${nom}` };

  // ── Les fixtures doivent entrer dans la base, et pas seulement sur le disque ──
  //
  // Sans cette reprise, le régime base n'a que ce que l'amorçage y pose : trois
  // comptes au lieu des quinze du jeu d'essai, et aucun privilège. Les contrôles
  // de droits rendaient alors des listes vides — et c'est ainsi que le manque
  // s'est vu. Le fichier, lui, restait là, complet et ignoré.
  //
  // La reprise se fait dans un processus à part : `scripts/migrer-pg.js` fige son
  // répertoire de données à l'import, et l'appeler ici le pointerait sur le
  // mauvais.
  // eslint-disable-next-line global-require
  const { execFileSync } = require('child_process');
  execFileSync(process.execPath, [path.join(RACINE, 'scripts', 'migrer-pg.js')], {
    env: { ...process.env, DATABASE_URL: schema.url, OASIS_DATA_DIR: dossierDonnees },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  return schema;
}

async function effacerSchema(schema) {
  if (!schema) return;
  // eslint-disable-next-line global-require
  const { Pool } = require('pg');
  const p = new Pool({ connectionString: process.env.DATABASE_URL });
  await p.query(`DROP SCHEMA IF EXISTS ${schema.nom} CASCADE`);
  await p.end();
}

// ── Le port doit être libre, sinon la campagne parle à un inconnu ──
//
// Le harnais lance son serveur, puis **attend qu'une adresse réponde**. Si un
// serveur étranger tient déjà le port, les deux gestes se contredisent sans que
// rien ne le dise : le `spawn` échoue à prendre le port — l'erreur part dans la
// sortie capturée, que personne ne lit tant que l'attente réussit — et
// l'attente, elle, réussit **immédiatement**, puisque l'étranger répond. La
// suite s'adresse alors à lui, avec ses données.
//
// Ce qu'il a coûté, le 20 octobre 2026 : un serveur orphelin de 7 h 51, resté
// d'un passage interrompu, sur le port 4797 de la suite SURV. Il portait un
// dossier et une constatation d'un passage précédent, et **sept contrôles
// rougissaient** sur un code que la veille avait vu vert. Un tour entier à
// chercher dans le code ce qui était dans l'environnement.
//
// Et le pire n'est pas le faux rouge : un serveur resté d'un passage **vert**
// aurait rendu un **faux vert**, et rien ne l'aurait dit.
//
// Le harnais refuse donc de démarrer sur un port qui répond déjà, et son message
// dit quoi faire. `OASIS_SMOKE_BASE` reste le chemin déclaré pour s'adresser à
// un serveur qu'on a choisi.
//
// ── Ce refus a longtemps mordu pour une autre raison : le port partagé ──
//
// Sept suites tenaient 4797 — `ramp` en HTTP et les six de navigateur. Jouées
// l'une après l'autre, elles s'en arrangeaient ; mais **deux ne pouvaient pas
// tourner ensemble**, et le refus ci-dessus s'énonçait alors comme un serveur
// « resté d'un passage interrompu » quand ce n'était que le passage en cours.
// Le 10 novembre 2026, quatre lancements ont été perdus ainsi.
//
// Depuis, chaque suite a son port (`suites.js`), et un contrôle refuse qu'il
// s'en partage à nouveau (`unitaires`, « la table des suites »). Mesuré le même
// jour : `arreter()` **relâche** le port — immédiatement, et sans qu'il reste
// personne à le tenir. Le reproche qu'on lui faisait n'était pas le sien.
async function portOccupe(port) {
  try {
    const r = await fetch(`http://localhost:${port}/login.html`, {
      signal: AbortSignal.timeout(1500),
    });
    return r.ok;
  } catch { return false; }
}

async function demarrer({ port = 4788, env: envSup = {} } = {}) {
  // Une adresse est donnée : on ne démarre rien, on s'y adresse.
  const externe = String(process.env.OASIS_SMOKE_BASE || '').replace(/\/$/, '');
  if (!externe && await portOccupe(port)) {
    throw new Error(
      `le port ${port} répond déjà : un autre serveur le tient.\n`
      + '  Le harnais ne peut pas démarrer le sien, et il parlerait à cet inconnu —'
      + ' avec les données de **son** passage, non celles des fixtures.\n'
      + `  Remède : le retrouver par \`lsof -nP -iTCP:${port} -sTCP:LISTEN\`, et`
      + ' l\'arrêter s\'il est resté d\'un passage interrompu.\n'
      + '  Pour s\'adresser délibérément à un serveur déjà lancé :'
      + ' OASIS_SMOKE_BASE=http://localhost:' + port,
    );
  }
  const tmp = externe ? null : copierDonnees();
  const schema = externe ? null : await schemaIsole(port, path.join(tmp, 'data'));
  const proc = externe ? null : spawn(process.execPath, [path.join(RACINE, 'server.js')], {
    env: {
      ...process.env,
      PORT: String(port),
      OASIS_DATA_DIR: path.join(tmp, 'data'),
      OASIS_CONFIG_DIR: path.join(tmp, 'config'),
      // La sonde des sauvegardes regarde un répertoire à elle, dans le bac.
      // Sans cela elle lirait les archives du dépôt — donc une suite dirait une
      // chose et la même suite une autre selon la machine, et chaque serveur
      // d'essai journaliserait une erreur sur un répertoire qui n'est pas en
      // cause. Un contrôle qui dépend de l'état du disque de celui qui le lance
      // ne contrôle rien.
      OASIS_SAUVEGARDES_DIR: path.join(tmp, 'sauvegardes'),
      // Les comptes d'amorçage tirent un mot de passe au hasard : les tests
      // en imposent un connu, pour rester exécutables sur un jeu vierge.
      OASIS_SEED_PASSWORD: 'Aerosup@2026!Uemoa',
      ...(schema ? { DATABASE_URL: schema.url } : {}),
      ...envSup,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let sortie = '';
  if (proc) {
    proc.stdout.on('data', (d) => { sortie += d; });
    proc.stderr.on('data', (d) => { sortie += d; });
  }

  const base = externe || `http://localhost:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`${base}/login.html`);
      if (r.ok) break;
    } catch (e) { /* pas encore prêt */ }
    await attendre(100);
  }

  let cookie = '';
  const appel = async (chemin, options = {}) => {
    const r = await fetch(base + chemin, {
      ...options,
      headers: {
        'content-type': 'application/json',
        // Même marquage que les pages : les écritures sans cet en-tête sont refusées.
        'X-OASIS-Request': '1',
        ...(cookie ? { cookie } : {}),
        ...(options.headers || {}),
      },
    });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const texte = await r.text();
    let corps = null;
    try { corps = JSON.parse(texte); } catch (e) { corps = texte; }
    // Les en-têtes sont rendus avec la réponse : certains contrôles portent sur
    // eux — politique de contenu, cadrage, type deviné.
    const entetes = {};
    r.headers.forEach((v, k) => { entetes[k.toLowerCase()] = v; });
    return { statut: r.status, corps, entetes };
  };

  const connexion = async (username = 'superadmin@anac.bj', password = 'Aerosup@2026!Uemoa') => {
    const r = await appel('/api/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    if (r.statut !== 200) throw new Error(`connexion impossible (${r.statut}) — ${JSON.stringify(r.corps).slice(0, 120)}`);
    return r.corps;
  };

  // ── Tenir deux sessions au lieu de se reconnecter ──
  //
  // `connexion()` réauthentifie, et le serveur **compte les tentatives** :
  // vingt par quart d'heure et par adresse (SEC, plafond d'authentification).
  // Une ronde qui éprouve une portée alterne nécessairement entre le compte qui
  // la pose et celui qui l'éprouve — mesuré le 11 novembre 2026, douze bascules
  // ont fait rendre **429** à la suite `execution`, sur un code sans défaut.
  //
  // Baisser le plafond du serveur pour les essais aurait été affaiblir une
  // protection pour la commodité d'un test. Or il n'y a rien à affaiblir : une
  // session déjà ouverte n'a pas à être rouverte. `session()` rend le témoin
  // courant, `session(valeur)` le repose — deux connexions suffisent alors pour
  // toute une ronde, quel que soit le nombre de bascules.
  //
  // La configuration du bac désactive `singleSession` (voir `copierDonnees`) :
  // les deux sessions coexistent, ce qui n'est pas le cas en production.
  //
  // *Un essai qui bute sur une protection n'est pas une raison de la desserrer.*
  const session = (valeur) => {
    if (valeur !== undefined) cookie = valeur;
    return cookie;
  };

  const arreter = () => {
    // Rien à arrêter ni à effacer quand le serveur n'est pas de nous.
    if (!proc) return;
    proc.kill();
    // Le répertoire de configuration est en lecture seule : on lui rend
    // l'écriture, sans quoi ses fichiers ne s'effacent pas.
    try { fs.chmodSync(path.join(tmp, 'config'), 0o755); } catch (e) { /* déjà parti */ }
    // `maxRetries` : le serveur qu'on vient d'arrêter peut encore écrire une
    // pièce, et l'effacement levait `ENOTEMPTY` (CI, 8 et 9 décembre 2026).
    fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
    // Le schéma part avec la suite. L'effacement n'est pas attendu : la suite
    // est finie, et un schéma oublié ne gêne que l'espace disque — le prochain
    // passage en crée un autre. L'échec part aux traces plutôt que de faire
    // tomber une campagne qui vient de réussir.
    effacerSchema(schema).catch((e) => console.log(`  ◌ schéma ${schema && schema.nom} non effacé — ${e.message}`));
  };

  // Ce qui n'a de sens qu'en local : le disque du serveur est ici, ou bien il
  // est ailleurs. Le refus nomme la cause plutôt que de rendre une donnée vide
  // — un contrôle qui compare à du vide passerait, et ne prouverait rien.
  const seulementEnLocal = (quoi) => {
    throw new Error(
      `${quoi} lit le disque du serveur : impossible contre OASIS_SMOKE_BASE (${base}). `
      + 'Encadrer ce contrôle par `srv.local`, et le déclarer hors de portée sinon.',
    );
  };

  // Lecture directe d'une collection du serveur d'essai : ce qu'aucune route
  // ne sert plus — les restes d'un enregistrement supprimé — se vérifie ici.
  //
  // **Elle doit lire là où la donnée vit.** Une collection passée en base n'est
  // plus dans le fichier, qui reste figé sur la copie des fixtures : un contrôle
  // qui y chercherait les restes d'un compte effacé les y trouverait toujours, et
  // conclurait que l'effacement n'a pas eu lieu. C'est exactement ce qui s'est
  // produit le jour où `users` a basculé.
  //
  // Asynchrone pour cette raison, et pour elle seule.
  const donnees = async (nom) => {
    if (!tmp) return seulementEnLocal('donnees()');
    if (schema && COLLECTIONS_EN_BASE.has(nom)) {
      // eslint-disable-next-line global-require
      const { Pool } = require('pg');
      const p = new Pool({ connectionString: schema.url });
      try {
        const r = await p.query('SELECT valeur FROM collections WHERE nom = $1', [nom]);
        return r.rows.length ? r.rows[0].valeur : null;
      } finally { await p.end(); }
    }
    return JSON.parse(fs.readFileSync(path.join(tmp, 'data', `${nom}.json`), 'utf-8'));
  };

  // Présence d'un fichier sous le dossier de données du serveur d'essai
  // (pièces déposées, preuves).
  const fichierExiste = (relatif) => (tmp
    ? fs.existsSync(path.join(tmp, 'data', relatif))
    : seulementEnLocal('fichierExiste()'));

  // Met un journal en panne d'écriture, **là où il vit**, et rend de quoi le
  // rétablir. Sur fichiers, le fichier passe en lecture seule ; en base, un
  // déclencheur refuse l'insertion. Le contrôle qui cherchait le fichier dans les
  // deux régimes a tenu la CI rouge du 8 au 13 décembre 2026, en mode base.
  const pannerJournal = async (nom) => {
    if (!tmp) return seulementEnLocal('pannerJournal()');
    if (!schema) {
      const fichier = path.join(tmp, 'data', `${nom}.jsonl`);
      fs.chmodSync(fichier, 0o444);
      return async () => fs.chmodSync(fichier, 0o644);
    }
    const requete = async (sql) => {
      // eslint-disable-next-line global-require
      const { Pool } = require('pg');
      const p = new Pool({ connectionString: schema.url });
      try { await p.query(sql); } finally { await p.end(); }
    };
    await requete(`CREATE OR REPLACE FUNCTION panne_journal() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN IF NEW.nom = '${nom}' THEN RAISE EXCEPTION 'journal en panne (essai)'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER panne_journal BEFORE INSERT ON journal FOR EACH ROW EXECUTE FUNCTION panne_journal()`);
    return () => requete('DROP TRIGGER panne_journal ON journal');
  };

  return {
    base,
    // Vrai quand le serveur est de nous, et que son disque est donc à portée.
    local: !externe,
    appel,
    connexion,
    session,
    arreter,
    donnees,
    fichierExiste,
    pannerJournal,
    logs: () => (proc ? sortie : seulementEnLocal('logs()')),
  };
}

// ── Mini-assertions ──
const etat = { total: 0, echecs: [], horsPortee: [] };

function verifier(libelle, condition, detail) {
  etat.total += 1;
  if (condition) {
    console.log(`  ✓ ${libelle}`);
  } else {
    etat.echecs.push(libelle + (detail ? ` — ${detail}` : ''));
    console.log(`  ✗ ${libelle}${detail ? ` — ${detail}` : ''}`);
  }
}

// Un contrôle qu'on ne peut pas mener ici. Il n'est ni réussi ni échoué : il
// est **déclaré**, et le bilan le compte à part.
//
// C'est le seul traitement honnête. Le passer silencieusement gonflerait le
// vert d'une assurance qu'on n'a pas ; le faire échouer confondrait « pas
// éprouvé » et « défectueux », et l'on apprendrait à ignorer des rouges.
function horsPortee(libelle, motif) {
  etat.horsPortee.push(libelle + (motif ? ` — ${motif}` : ''));
  console.log(`  ◌ ${libelle}${motif ? ` — ${motif}` : ''}`);
}

function bilan(titre) {
  const ok = etat.echecs.length === 0;
  const hors = etat.horsPortee.length
    ? ` · ${etat.horsPortee.length} hors de portée à distance`
    : '';
  console.log(`\n${ok ? '✓' : '✗'} ${titre} : ${etat.total - etat.echecs.length}/${etat.total} contrôles${hors}`);
  if (!ok) etat.echecs.forEach((e) => console.log(`   · ${e}`));
  etat.horsPortee.forEach((e) => console.log(`   ◌ ${e}`));
  remettreAZero();         // compteurs propres à chaque suite
  return ok;
}

// ── Les compteurs d'une suite qui n'arrive pas au bilan ──
//
// `bilan()` remettait seul les compteurs à zéro. Une suite qui lève avant de
// l'appeler — « Target closed » sur un navigateur, par exemple — laissait donc
// ses contrôles à la suivante : le 25 novembre 2026, `ramp-navigateur` (14),
// `droits-navigateur` (6) et `planification-navigateur` (10) ont levé, et
// `CARE (navigateur)` a affiché 70/70 pour ses 40 contrôles.
//
// Le lanceur appelle donc `nouvelleSuite()` **avant** chaque suite, et lit
// `releve()` quand une suite lève, pour dire ce qu'elle avait passé plutôt que
// de le perdre ou de le reporter. Une suite qui va à son terme n'y voit rien :
// son `bilan()` remet déjà les compteurs à zéro.
function remettreAZero() {
  etat.total = 0;
  etat.echecs = [];
  etat.horsPortee = [];
}

function releve() {
  return {
    total: etat.total,
    reussis: etat.total - etat.echecs.length,
    echecs: [...etat.echecs],
    horsPortee: [...etat.horsPortee],
  };
}

function nouvelleSuite() {
  const reste = releve();
  remettreAZero();
  return reste;
}

// ── Un refus que la ronde attend, déclaré et vérifié ──
//
// Toute suite de navigateur collecte les réponses 4xx et 5xx comme des défauts,
// et il le faut : un 403 passé inaperçu est une règle qu'on croit tenue. Mais
// une règle qui **refuse** ne se mesure qu'en la provoquant, et la provoquer
// fait rougir le collecteur — de sorte qu'aucune règle de refus n'était
// éprouvable, dans aucune suite.
//
// Une ronde déclare donc, dans une fenêtre qu'elle ouvre avant le geste et
// referme après, le refus qu'elle attend : son code et un fragment de son
// adresse. Le refus déclaré n'entre pas aux incidents ; il est marqué
// **rencontré**, et `verifierRefus()` exige qu'il l'ait été. Une déclaration qui
// cesse de correspondre fait donc rougir elle aussi, au lieu de masquer — c'est
// cette symétrie qui distingue un mécanisme d'une échappatoire.
//
// Le navigateur dit le même fait deux fois : la réponse, et une ligne de console
// pour la ressource. Dans la fenêtre, la seconde ne compte pas.
//
// Écrit pour la suite PR (ADR-003, 5.f.60), il vit ici parce qu'il sert à
// plusieurs : une copie par suite aurait divergé, et ce dépôt a déjà payé cette
// leçon deux fois.
function refusAttendus() {
  const liste = [];
  let fenetre = false;
  return {
    // À poser avant le geste qui provoque le refus.
    declarer(statut, url) {
      const a = { statut, url, rencontre: false };
      liste.push(a);
      fenetre = true;
      return a;
    },
    // Et à refermer juste après : hors de la fenêtre, un 4xx reste un défaut.
    clore() { fenetre = false; },
    // Vrai si cette réponse est celle qu'on attendait — et elle est alors
    // marquée, pour qu'un second passage ne la consomme pas deux fois.
    attendu(statut, url) {
      if (!fenetre) return false;
      const a = liste.find((x) => x.statut === statut && url.includes(x.url) && !x.rencontre);
      if (!a) return false;
      a.rencontre = true;
      return true;
    },
    // La ligne que le navigateur écrit pour la même requête.
    bruit(texte) { return fenetre && /Failed to load resource/.test(texte); },
    // Le contrôle : chaque refus déclaré doit être venu.
    verifier(ecran) {
      verifier(`chaque refus que la ronde de ${ecran} a déclaré attendre est bien venu`,
        liste.length > 0 && liste.every((a) => a.rencontre), JSON.stringify(liste));
    },
    liste,
  };
}

// ── Les refus qu'une suite déclare pour toute sa durée, et leur trace en console ──
//
// Trois suites de navigateur — le socle des modules, RAMP, PLAN — déclarent
// leurs refus par code, méthode et chemin, et le navigateur dit chacun deux
// fois : la **réponse**, et la ligne de console « Failed to load resource : …
// status of 400 ». Les trois tenaient la même règle, copiée : la réponse
// déclarée versait son code dans un ensemble, et la ligne de console était
// dispensée si son code y était déjà.
//
// **Déjà** : c'est là qu'était le défaut. Puppeteer ne rend pas la réponse dès
// que Chrome l'annonce — il attend `Network.responseReceivedExtraInfo`, qui
// vient du processus réseau, tandis que la ligne de console vient du rendu.
// Les deux chemins ne s'attendent pas — CDP dit lui-même que l'ExtraInfo peut
// venir avant ou après `responseReceived`. Mesuré le 15 novembre 2026 sur
// `surv-parametres`, au niveau du protocole : ExtraInfo, `responseReceived`,
// puis `Log.entryAdded`, le tout en une milliseconde. Qu'ExtraInfo glisse d'une
// milliseconde et la console passe la première ; le premier refus déclaré
// d'une suite — l'ensemble encore vide — devient alors un incident. C'est
// arrivé une fois en vingt-sept campagnes, jamais sur un tir seul, et quatre
// tirs sous une charge processeur délibérée ne l'ont pas reproduit : ce n'est
// pas la charge du processeur seule qui le décide.
//
// La ligne de console porte pourtant l'adresse de la ressource (`location`).
// On la confronte donc **aux déclarations elles-mêmes**, code et chemin, et
// l'ordre d'arrivée cesse de compter. La méthode, que la console ne dit pas,
// reste éprouvée sur la réponse : toute réponse passe par `reponse()`, et un
// refus non déclaré y devient un incident quoi que la console en ait dit.
//
// Sans adresse — un navigateur qui ne la donnerait pas —, on retombe sur
// l'ancienne règle, la seule disponible.
const sansOrigine = (url) => String(url || '').replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, '');

function refusDeclares(declarations) {
  const codesVus = new Set();
  return {
    // Vrai si cette réponse est l'un des refus déclarés.
    reponse(statut, methode, chemin) {
      const attendu = declarations.some((x) => x.code === statut
        && x.methode === methode && x.chemin.test(chemin));
      if (attendu) codesVus.add(statut);
      return attendu;
    },
    // Vrai si cette ligne de console est la trace d'un refus déclaré.
    console(texte, url) {
      const code = Number((/status of (\d{3})/.exec(String(texte || '')) || [])[1]);
      if (!code) return false;
      const chemin = sansOrigine(url);
      if (!chemin) return codesVus.has(code);
      return declarations.some((x) => x.code === code && x.chemin.test(chemin));
    },
  };
}

// L'adresse que porte une ligne de console, quand le navigateur la donne.
const adresseDeConsole = (m) => {
  try { return ((m.location && m.location()) || {}).url || ''; } catch { return ''; }
};

// ── Les abandons de navigation qu'une ronde provoque exprès ──
//
// Un refus se déclare par son code ; un **abandon** n'en a pas. Un
// téléchargement servi en pièce jointe se présente à un moniteur de requêtes
// comme un `net::ERR_ABORTED` : le navigateur mène la fenêtre à l'adresse,
// reçoit `Content-Disposition: attachment`, enregistre le fichier et
// **abandonne la navigation**. Ce n'est pas une panne, c'est la signature du
// geste réussi.
//
// Et c'est la signature du **bon** patron : depuis que les téléchargements
// passent par une navigation plutôt que par une ancre fabriquée
// (n° 5.f.71), toute ronde qui en exerce un voit cet abandon. RAMP l'avait
// rencontré le premier, pour son générateur de tables ; PR le rencontre pour
// ses trois exports. Le mécanisme vit donc ici, et non deux fois.
//
// Déclarer n'est pas taire : l'abandon déclaré est relevé, et un contrôle à part
// exige qu'il ait bien eu lieu. Si le navigateur cessait d'abandonner — parce
// qu'une route aurait perdu son `attachment`, et afficherait le fichier au lieu
// de l'enregistrer —, la déclaration deviendrait un filtre muet. Ce contrôle
// l'en empêche.
// ── Le motif et le chemin se relèvent séparés, et c'est une correction ──
//
// La première version rangeait l'abandon vu comme une seule chaîne,
// « <motif> <chemin> », puis éprouvait les déclarations **contre cette
// chaîne**. Un champ nommé `chemin` était donc confronté au motif collé
// devant : une déclaration ancrée au début du chemin — `/^mailto:/` — ne
// pouvait jamais correspondre, alors que l'abandon avait bien eu lieu.
//
// Mesuré le 9 novembre 2026 : l'abandon figurait en clair dans `vus`, et le
// contrôle le déclarait manquant. Les deux rondes qui s'en servaient déjà ne
// l'avaient pas rencontré, leurs chemins commençant par un `/` au milieu de la
// chaîne — leur motif n'était pas ancré, par chance et non par dessein.
//
// Les deux faces se relèvent désormais séparées, et chaque éprouve porte sur
// celle qu'elle nomme. *Un garde qui rend impossible la forme la plus naturelle
// de sa propre déclaration est un garde qui ment sur ce qu'il mesure.*
function abandonsAttendus(declarations) {
  const vus = [];
  return {
    // Vrai si cet abandon est l'un de ceux déclarés ; il est alors relevé.
    attendu(motif, chemin) {
      if (!declarations.some((x) => x.motif.test(motif) && x.chemin.test(chemin))) return false;
      vus.push({ motif: String(motif), chemin });
      return true;
    },
    // Combien de fois un chemin déclaré a été abandonné.
    compte(chemin) { return vus.filter((x) => chemin.test(x.chemin)).length; },
    // Le contrôle : chaque abandon déclaré doit être venu au moins une fois.
    verifier(ecran) {
      const manquants = declarations.filter((x) => !vus.some((v) => x.chemin.test(v.chemin)));
      verifier(`chaque abandon de navigation que la ronde de ${ecran} a déclaré attendre est bien venu`,
        declarations.length > 0 && manquants.length === 0,
        `attendus ${declarations.length}, manquants ${manquants.length} : `
        + `${manquants.map((x) => String(x.chemin)).join(', ') || 'aucun'}`
        + ` · vus ${JSON.stringify(vus.map((v) => `${v.motif} ${v.chemin}`.slice(0, 90)))}`);
    },
    vus,
  };
}

// ── Où vit un fichier du socle, pendant la conversion ──
//
// Le socle passe en TypeScript un fichier à la fois (ADR-003, 5.b). Chaque
// conversion déplace le fichier servi de `public/shared/js/` vers
// `public/shared/app/`, où il est **construit**. Un chemin écrit en dur cesse
// donc d'exister le jour de la conversion.
//
// Ce n'est pas une crainte : la conversion d'`oasis-dates` a fait tomber une
// épreuve de la suite « socle » sur un `ENOENT`, parce qu'elle chargeait le
// fichier par son ancien chemin dans une machine virtuelle. Le garde-fou qui
// devait l'empêcher ne regardait que les pages HTML, pas le code des suites.
//
// Un seul endroit sait donc où vit un fichier du socle, et il le **déduit** de
// l'existence du sas. Rien à tenir d'accord.
function cheminSocle(nom) {
  const sas = path.join(RACINE, 'frontend', 'socle', 'globales', `${nom}.ts`);
  const repertoire = fs.existsSync(sas) ? 'app' : 'js';
  return path.join(RACINE, 'public', 'shared', repertoire, `${nom}.js`);
}

// La **source** d'un fichier du socle : le TypeScript s'il est converti, le
// JavaScript d'origine sinon.
//
// Un garde-fou qui lit le contenu écrit — la liste des écritures différables, par
// exemple — doit viser la source, non le paquet : celui-ci est minifié en
// production, et un détecteur sur du code minifié ne vaut rien.
//
// La correspondance se **déduit** du sas, qui importe son module : `oasis-hors-ligne`
// donne `hors-ligne.ts`, et le préfixe tombe sans qu'aucune table ne le dise.
function sourceSocle(nom) {
  const sas = path.join(RACINE, 'frontend', 'socle', 'globales', `${nom}.ts`);
  if (!fs.existsSync(sas)) return path.join(RACINE, 'public', 'shared', 'js', `${nom}.js`);
  const m = /from '\.\.\/([^']+)'/.exec(fs.readFileSync(sas, 'utf8'));
  if (!m) throw new Error(`le sas ${nom}.ts n'importe aucun module : source introuvable`);
  return path.join(RACINE, 'frontend', 'socle', `${m[1]}.ts`);
}

// La même chose, en URL servie.
const urlSocle = (nom) => `/shared/${fs.existsSync(path.join(RACINE, 'frontend', 'socle', 'globales', `${nom}.ts`)) ? 'app' : 'js'}/${nom}.js`;

module.exports = {
  demarrer, verifier, horsPortee, bilan, etat, nouvelleSuite, releve, cheminSocle, sourceSocle, urlSocle,
  refusAttendus,
  refusDeclares,
  adresseDeConsole,
  abandonsAttendus,
};
