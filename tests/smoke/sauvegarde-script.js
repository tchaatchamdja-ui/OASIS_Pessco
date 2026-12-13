// Le script de sauvegarde, exécuté pour de vrai dans un répertoire jetable.
//
// La sonde (`src/sauvegardes.js`) juge les archives qu'elle trouve ; rien ne
// vérifiait celles que `scripts/sauvegarde.sh` laisse. Or il écrivait sous le
// nom final : une archive interrompue restait, nommée comme une bonne, et la
// rétention par l'âge pouvait effacer la dernière bonne derrière des tronquées
// (modélisation BPMN, P9, 24 novembre 2026 ; corrigé le 6 décembre 2026).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { verifier, horsPortee } = require('./harness');

const SCRIPT = path.join(__dirname, '..', '..', 'scripts', 'sauvegarde.sh');
const JOUR = 24 * 3600 * 1000;

module.exports = function scriptDeSauvegarde() {
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-svs-'));
  const donnees = path.join(racine, 'data');
  const dest = path.join(racine, 'sauvegardes');
  fs.mkdirSync(donnees);
  fs.mkdirSync(dest);
  fs.writeFileSync(path.join(donnees, 'users.json'), '[]');
  fs.writeFileSync(path.join(donnees, '.verrou'), '{}');
  const lancer = () => spawnSync('sh', [SCRIPT, dest, '30'], {
    // Le régime des fichiers, quel que soit celui de la campagne : la base a sa
    // suite, `sauvegarde-base.js`.
    env: { ...process.env, OASIS_DATA_DIR: donnees, DATABASE_URL: '' }, encoding: 'utf8',
  });
  const archives = () => fs.readdirSync(dest).filter((f) => /^oasis-data-.*\.tgz$/.test(f)).sort();
  const partielles = () => fs.readdirSync(dest).filter((f) => f.endsWith('.partielle'));
  const vieillir = (nom, jours) => {
    const t = new Date(Date.now() - jours * JOUR);
    fs.utimesSync(path.join(dest, nom), t, t);
  };
  try {
    // ── Un passage normal ──
    const ok = lancer();
    const premiere = archives();
    const contenu = premiere.length === 1
      ? spawnSync('tar', ['tzf', path.join(dest, premiere[0])], { encoding: 'utf8' }).stdout : '';
    verifier('script de sauvegarde : une archive lisible, sans partielle ni verrou',
      ok.status === 0 && premiere.length === 1 && partielles().length === 0
      && /data\/users\.json/.test(contenu) && !/\.verrou/.test(contenu),
      `sortie ${ok.status} · ${premiere.join(',')} · ${ok.stderr.trim().slice(0, 120)}`);

    // ── La rétention efface l'ancien, et les partielles laissées d'un SIGKILL ──
    const vieille = 'oasis-data-20261001-020000.tgz';
    fs.copyFileSync(path.join(dest, premiere[0]), path.join(dest, vieille));
    vieillir(vieille, 40);
    fs.writeFileSync(path.join(dest, 'oasis-data-20261101-020000.tgz.partielle'), 'x');
    vieillir('oasis-data-20261101-020000.tgz.partielle', 2);
    // Le nom porte la seconde : on laisse passer celle de la première archive.
    spawnSync('sleep', ['1.1']);
    const second = lancer();
    verifier('script de sauvegarde : la rétention retire l’archive échue et la partielle orpheline',
      second.status === 0 && !archives().includes(vieille) && archives().length === 2 && partielles().length === 0,
      `sortie ${second.status} · ${archives().join(',')} · ${partielles().join(',')}`);

    // ── Une archive interrompue ne prend pas le nom d'une bonne ──
    const illisible = path.join(donnees, 'illisible.json');
    fs.writeFileSync(illisible, '{}');
    fs.chmodSync(illisible, 0o000);
    let lisible = true;
    try { fs.accessSync(illisible, fs.constants.R_OK); } catch { lisible = false; }
    if (lisible) {
      horsPortee('script de sauvegarde : une archive interrompue ne garde pas son nom',
        'un fichier sans droit de lecture reste lisible ici (administrateur) : tar n’échoue pas');
      return;
    }
    fs.copyFileSync(path.join(dest, archives()[0]), path.join(dest, vieille));
    vieillir(vieille, 40);
    const avant = archives();
    spawnSync('sleep', ['1.1']);
    const echec = lancer();
    verifier('script de sauvegarde : une archive interrompue ne laisse ni archive nommée ni partielle',
      echec.status !== 0 && JSON.stringify(archives()) === JSON.stringify(avant) && partielles().length === 0,
      `sortie ${echec.status} · avant ${avant.join(',')} · après ${archives().join(',')} · ${partielles().join(',')}`);
    verifier('script de sauvegarde : un échec ne déclenche pas la rétention',
      archives().includes(vieille), archives().join(','));
  } finally {
    try { fs.chmodSync(path.join(donnees, 'illisible.json'), 0o644); } catch { /* absent */ }
    fs.rmSync(racine, { recursive: true, force: true });
  }
};
