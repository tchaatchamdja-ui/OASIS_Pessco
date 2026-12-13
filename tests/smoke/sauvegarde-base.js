// La sauvegarde d'une instance servie par PostgreSQL, et sa restauration.
//
// Joué par `magasin-pg`, contre un vrai serveur. Jusqu'au 13 décembre 2026, le
// script n'archivait que le répertoire de données : après la bascule, il y
// prenait les fichiers **figés ce jour-là**, et la sonde disait « ok »
// (modélisation BPMN, P9). Le tour est joué en entier : sauver, extraire,
// reprendre dans une base neuve, comparer.
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { verifier } = require('./harness');
const storePg = require('../../src/store_pg');
const regime = require('../../src/regime');

const RACINE = path.join(__dirname, '..', '..');
const SOURCE = 'oasis_sauvegarde';
const CIBLE = 'oasis_restauration';

const sceau = (e) => crypto.createHash('sha256').update(JSON.stringify(e.details)).digest('hex');

module.exports = async function sauvegardeEnBase(url) {
  const { Pool } = require('pg');
  const sep = url.includes('?') ? '&' : '?';
  const adresse = (schema) => `${url}${sep}options=-c%20search_path%3D${schema}`;
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-svb-'));
  const donnees = path.join(racine, 'data');
  const dest = path.join(racine, 'sauvegardes');
  const bac = new Pool({ connectionString: url });
  const vider = async (s, creer) => {
    await bac.query(`DROP SCHEMA IF EXISTS ${s} CASCADE`);
    if (creer) await bac.query(`CREATE SCHEMA ${s}`);
  };
  const lancer = (commande, args, env) => spawnSync(commande, args,
    { cwd: RACINE, encoding: 'utf8', env: { ...process.env, DATABASE_URL: '', ...env } });
  const sauver = (env) => lancer('sh', ['scripts/sauvegarde.sh', dest, '30'], { OASIS_DATA_DIR: donnees, ...env });
  const reprendre = (dossier, schema, ...options) => lancer(process.execPath,
    ['scripts/migrer-pg.js', ...options], { OASIS_DATA_DIR: dossier, DATABASE_URL: adresse(schema) });
  const archives = () => (fs.existsSync(dest) ? fs.readdirSync(dest) : []);
  const dit = (r) => `sortie ${r.status} · ${(r.stderr || r.stdout).trim().slice(0, 200)}`;

  let source = null; let cible = null;
  try {
    await vider(SOURCE, true); await vider(CIBLE, true);
    source = storePg.ouvrir(adresse(SOURCE));
    await source.preparer();

    // Le répertoire d'après la bascule : des fichiers figés, une pièce déposée.
    fs.mkdirSync(path.join(donnees, 'uploads'), { recursive: true });
    fs.writeFileSync(path.join(donnees, 'users.json'), '[{"username":"fige"}]');
    fs.writeFileSync(path.join(donnees, 'audit.jsonl'), '{"id":1,"details":{"fige":true}}\n');
    fs.writeFileSync(path.join(donnees, 'uploads', 'piece.pdf'), 'pièce');
    fs.writeFileSync(path.join(donnees, '.verrou'), '{}');
    regime.marquer(donnees);

    // Une base sans comptes n'est pas celle d'une instance : rien n'est archivé.
    const vide = sauver({ DATABASE_URL: adresse(SOURCE) });
    verifier('sauvegarde en base : une base vide ne donne pas d’archive',
      vide.status !== 0 && archives().length === 0, dit(vide));

    // Ce que la base porte : plus récent, clés dans un ordre que `jsonb` romprait.
    await source.save('users', [{ username: 'vivant', zone: 1, a: 'é « ’ »' }]);
    await source.save('instances', { choix: {}, ajoutees: ['Essai'] });
    const entrees = [1, 2, 3].map((id) => {
      const e = { id, details: { zeta: id, a: [1, { y: 1, b: 2 }], 10: 'x', texte: 'ligne\nsuite' } };
      return { ...e, sceau: sceau(e) };
    });
    for (const e of entrees) await source.ajouter('audit', e);

    const sansAdresse = sauver({});
    verifier('sauvegarde en base : sans DATABASE_URL, les fichiers figés ne sont pas archivés',
      sansAdresse.status !== 0 && /DATABASE_URL/.test(sansAdresse.stderr) && archives().length === 0, dit(sansAdresse));
    const injoignable = sauver({ DATABASE_URL: 'postgres://x:x@127.0.0.1:1/rien' });
    verifier('sauvegarde en base : base injoignable, aucune archive ni partielle',
      injoignable.status !== 0 && archives().length === 0, dit(injoignable));

    const ok = sauver({ DATABASE_URL: adresse(SOURCE) });
    const extrait = path.join(racine, 'extrait');
    fs.mkdirSync(extrait);
    if (archives().length === 1) spawnSync('tar', ['xzf', path.join(dest, archives()[0]), '-C', extrait]);
    const rendu = path.join(extrait, 'data');
    const lire = (f) => { try { return fs.readFileSync(path.join(rendu, f), 'utf8'); } catch { return ''; } };
    verifier('sauvegarde en base : l’archive porte la base, non les fichiers figés',
      ok.status === 0 && /vivant/.test(lire('users.json')) && !/fige/.test(lire('users.json') + lire('audit.jsonl'))
        && /Essai/.test(lire('instances.json')), dit(ok));
    verifier('sauvegarde en base : les pièces y sont en entier, sans verrou ni marque',
      lire('uploads/piece.pdf') === 'pièce' && !fs.lstatSync(path.join(rendu, 'uploads')).isSymbolicLink()
        && !fs.existsSync(path.join(rendu, '.verrou')) && !fs.existsSync(path.join(rendu, regime.MARQUE)),
      fs.existsSync(rendu) ? fs.readdirSync(rendu).join(' ') : 'rien');
    verifier('sauvegarde en base : le répertoire de données n’est pas touché',
      fs.readFileSync(path.join(donnees, 'users.json'), 'utf8') === '[{"username":"fige"}]'
        && fs.existsSync(path.join(donnees, 'uploads', 'piece.pdf')));

    // ── La restauration, dans une base neuve ──
    const reprise = reprendre(rendu, CIBLE, '--verifier');
    cible = storePg.ouvrir(adresse(CIBLE));
    const relues = await cible.lire('audit').catch(() => []);
    verifier('restauration : la base neuve rend ce que l’ancienne portait, sceaux compris',
      reprise.status === 0 && JSON.stringify(await cible.load('users', null)) === JSON.stringify(await source.load('users', null))
        && JSON.stringify(relues) === JSON.stringify(entrees) && relues.every((e) => sceau(e) === e.sceau), dit(reprise));
    verifier('restauration : rejouée, la reprise n’ajoute rien',
      reprendre(rendu, CIBLE).status === 0 && await cible.compte('audit') === 3);

    // ── Une base en service ne se recouvre pas ──
    await cible.save('users', [{ username: 'travail du jour' }]);
    const recouvre = reprendre(rendu, CIBLE);
    verifier('reprise : une base qui a servi depuis n’est pas recouverte, et le refus nomme la collection',
      recouvre.status !== 0 && /users/.test(recouvre.stderr)
        && (await cible.load('users', []))[0].username === 'travail du jour', dit(recouvre));
    const voulue = reprendre(rendu, CIBLE, '--ecraser');
    verifier('reprise : --ecraser la remplace, en connaissance de cause',
      voulue.status === 0 && (await cible.load('users', []))[0].username === 'vivant', dit(voulue));
    const autreJournal = reprendre(donnees, CIBLE, '--ecraser');
    verifier('reprise : un journal qui diverge arrête tout, même avec --ecraser',
      autreJournal.status !== 0 && /journal audit/.test(autreJournal.stderr)
        && (await cible.load('users', []))[0].username === 'vivant', dit(autreJournal));

    // ── Le serveur non plus ne sert pas les fichiers figés ──
    const demarrage = spawnSync(process.execPath, ['server.js'], {
      cwd: RACINE, encoding: 'utf8', timeout: 15000,
      env: { ...process.env, DATABASE_URL: '', OASIS_DATA_DIR: donnees, PORT: '4849', OASIS_SONDE_SAUVEGARDES: '0' },
    });
    verifier('démarrage : sans DATABASE_URL, un répertoire passé en base est refusé',
      demarrage.status === 1 && /MAGASIN_EN_BASE/.test(demarrage.stdout + demarrage.stderr),
      `sortie ${demarrage.status} · ${(demarrage.stdout + demarrage.stderr).slice(0, 160)}`);

    // ── Ni une base où la reprise n'a pas été faite ──
    // Le serveur y amorcerait des comptes neufs, et les données de l'instance
    // resteraient à côté, dans des fichiers que plus rien ne lit.
    await vider(CIBLE, true);
    const avant = path.join(racine, 'avant-bascule');
    fs.mkdirSync(avant);
    fs.writeFileSync(path.join(avant, 'users.json'), '[{"username":"existant"}]');
    const oubli = spawnSync(process.execPath, ['server.js'], {
      cwd: RACINE, encoding: 'utf8', timeout: 15000,
      env: { ...process.env, DATABASE_URL: adresse(CIBLE), OASIS_DATA_DIR: avant, PORT: '4849', OASIS_SONDE_SAUVEGARDES: '0' },
    });
    const amorces = await bac.query(`SELECT count(*)::int AS n FROM ${CIBLE}.collections WHERE nom = 'users'`);
    verifier('démarrage : une base vide à côté de fichiers pleins est refusée, sans y amorcer de comptes',
      oubli.status === 1 && /migrer-pg/.test(oubli.stdout + oubli.stderr) && amorces.rows[0].n === 0
        && !fs.existsSync(path.join(avant, regime.MARQUE)),
      `sortie ${oubli.status} · ${amorces.rows[0].n} annuaire en base · ${(oubli.stdout + oubli.stderr).slice(0, 160)}`);
  } finally {
    if (source) await source.fermer();
    if (cible) await cible.fermer();
    await vider(SOURCE); await vider(CIBLE);
    await bac.end();
    fs.rmSync(racine, { recursive: true, force: true });
  }
};
