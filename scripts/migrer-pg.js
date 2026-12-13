#!/usr/bin/env node
// OASIS — Reprise des données de fichiers vers PostgreSQL.
//
//   DATABASE_URL=postgres://… node scripts/migrer-pg.js [--verifier] [--ecraser]
//
// Copie chaque collection de `data/*.json` dans la table `collections`, et
// chaque journal de `data/*.jsonl` dans la table `journal`, entrée par entrée
// et dans l'ordre. Rien n'est transformé : une collection arrive telle qu'elle
// est, empreintes du journal d'audit comprises, de sorte que la chaîne reste
// vérifiable après la reprise comme avant.
//
// Elle ne touche pas aux fichiers : ils restent en place, témoins. Rejouée sans
// que rien n'ait bougé, elle n'écrit rien.
//
// ── Elle ne recouvre pas une base en service ──
//
// Jusqu'au 13 décembre 2026, la rejouer après la bascule remettait chaque
// collection dans l'état du fichier : des semaines de travail effacées d'une
// commande, sans un mot. Tout est donc comparé **avant** la première écriture :
// une collection déjà en base et différente, ou un journal dont les entrées ne
// sont pas le début du fichier, arrêtent la reprise et sont nommés. `--ecraser`
// remplace les collections en connaissance de cause ; les journaux, jamais —
// une entrée inscrite ne se réécrit pas.
//
// `--verifier` relit tout depuis la base et compare au fichier, octet à octet
// après normalisation JSON. Sans cette passe, une reprise n'est qu'une
// espérance.
const fs = require('fs');
const path = require('path');
const storePg = require('../src/store_pg');

const DATA_DIR = process.env.OASIS_DATA_DIR || path.join(__dirname, '..', 'data');

const memeContenu = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Ce que la reprise recouvrirait. Vide : elle peut écrire.
async function conflits(magasin, collections, journaux, ecraser) {
  const trouves = [];
  for (const { nom, valeur } of ecraser ? [] : collections) {
    const enBase = await magasin.load(nom, undefined);
    if (enBase !== undefined && !memeContenu(enBase, valeur)) trouves.push(`${nom} : déjà en base, et différente du fichier`);
  }
  for (const { nom, entrees } of journaux) {
    const enBase = await magasin.lire(nom);
    if (!memeContenu(enBase, entrees.slice(0, enBase.length))) {
      trouves.push(`journal ${nom} : ${enBase.length} entrées en base, qui ne sont pas le début du fichier (${entrees.length})`);
    }
  }
  return trouves;
}

async function migrer({ verifier = false, ecraser = false } = {}) {
  const magasin = storePg.ouvrir();
  if (!magasin) {
    console.error('DATABASE_URL absent : rien à faire.');
    process.exit(2);
  }
  await magasin.preparer();

  const fichiers = fs.readdirSync(DATA_DIR);
  const collections = fichiers.filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  const journaux = fichiers.filter((f) => f.endsWith('.jsonl')).map((f) => f.slice(0, -6));

  const bilan = { collections: 0, entrees: 0, ecarts: [] };

  const lues = [];
  for (const nom of collections) {
    // Un journal repris en lignes garde son ancien tableau à côté : c'est le
    // fichier en lignes qui fait foi, on ne reprend pas les deux.
    if (journaux.includes(nom)) continue;
    const brut = fs.readFileSync(path.join(DATA_DIR, `${nom}.json`), 'utf-8');
    try { lues.push({ nom, valeur: JSON.parse(brut) }); } catch (e) {
      bilan.ecarts.push(`${nom}.json illisible — ${e.message}`);
    }
  }
  const enLignes = journaux.map((nom) => ({
    nom,
    entrees: fs.readFileSync(path.join(DATA_DIR, `${nom}.jsonl`), 'utf-8')
      .split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)),
  }));

  bilan.conflits = await conflits(magasin, lues, enLignes, ecraser);
  if (bilan.conflits.length) {
    if (magasin.fermer) await magasin.fermer();
    return bilan;
  }

  for (const { nom, valeur } of lues) {
    const enBase = await magasin.load(nom, undefined);
    if (enBase === undefined || !memeContenu(enBase, valeur)) await magasin.save(nom, valeur);
    bilan.collections += 1;
    if (verifier && !memeContenu(await magasin.load(nom, null), valeur)) {
      bilan.ecarts.push(`${nom} : relu différent de l'écrit`);
    }
  }

  for (const { nom, entrees } of enLignes) {
    // Une reprise rejouée ne doit pas doubler les entrées : le journal est en
    // ajout seul, on ne reprend donc que ce qui manque à la fin.
    const deja = await magasin.compte(nom);
    for (const entree of entrees.slice(deja)) {
      // `cle` dit de quelle chaîne l'entrée fait partie — le `codeModule` pour
      // le journal des modules, rien pour celui du socle qui n'en a qu'une.
      // C'est une donnée de rangement : elle ne touche pas à l'entrée, dont
      // l'empreinte reste calculée sur les mêmes champs qu'avant.
      await magasin.ajouter(nom, entree, entree.codeModule || '');
      bilan.entrees += 1;
    }
    if (verifier) {
      const enBase = await magasin.lire(nom);
      if (!memeContenu(enBase, entrees)) {
        bilan.ecarts.push(`${nom} : ${enBase.length} entrées en base, ${entrees.length} sur le disque`);
      }
    }
  }

  if (magasin.fermer) await magasin.fermer();
  return bilan;
}

if (require.main === module) {
  migrer({ verifier: process.argv.includes('--verifier'), ecraser: process.argv.includes('--ecraser') })
    .then((b) => {
      if (b.conflits.length) {
        console.error('Rien n’a été écrit : cette base porte déjà des données.');
        b.conflits.forEach((c) => console.error(`  · ${c}`));
        console.error('Reprendre dans une base neuve ; ou --ecraser, pour remplacer les collections en connaissance de cause.');
        process.exit(1);
      }
      console.log(`Collections reprises : ${b.collections}`);
      console.log(`Entrées de journal ajoutées : ${b.entrees}`);
      if (b.ecarts.length) {
        console.error('\nÉcarts :');
        b.ecarts.forEach((e) => console.error(`  · ${e}`));
        process.exit(1);
      }
      console.log(process.argv.includes('--verifier')
        ? 'Vérifié : la base rend exactement ce que les fichiers portaient.'
        : 'Reprise faite. Relancer avec --verifier pour comparer.');
    })
    .catch((e) => { console.error(`Reprise interrompue — ${e.message}`); process.exit(1); });
}

module.exports = { migrer };
