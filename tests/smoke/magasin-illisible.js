// Un fichier de collection illisible n'est pas une collection vide.
//
// `store.load` lisait un JSON abîmé comme la valeur par défaut, sans un mot ;
// l'écriture suivante l'écrasait. Mesuré le 7 décembre 2026 : un `users.json`
// abîmé de quinze comptes, et le serveur démarrait sur un annuaire « vide »,
// réamorçait ses trois comptes initiaux par-dessus — douze comptes perdus, rien
// au journal (modélisation BPMN, P3, 24 novembre 2026).
//
// Absent reste « vide » : c'est le premier démarrage. Présent et illisible est
// une panne, et elle se dit.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { verifier } = require('./harness');

const RACINE = path.join(__dirname, '..', '..');

function auMagasin() {
  const store = require(path.join(RACINE, 'src', 'store.js'));
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-illisible-'));
  const avant = process.env.OASIS_DATA_DIR;
  process.env.OASIS_DATA_DIR = dossier;
  const leve = (nom) => {
    try { store.load(nom, []); return null; } catch (e) { return e; }
  };
  try {
    verifier('magasin : une collection absente se lit comme la valeur par défaut',
      JSON.stringify(store.load('absente', ['defaut'])) === '["defaut"]');

    const abime = '[{"username":"a@b.c","role":"AAC"},{"usern';
    fs.writeFileSync(path.join(dossier, 'abimee.json'), abime);
    const e = leve('abimee');
    verifier('magasin : un JSON abîmé lève, au lieu de se lire vide',
      !!e && e.code === 'COLLECTION_ILLISIBLE' && e.message.includes('abimee.json'),
      e ? `${e.code} ${e.message.slice(0, 120)}` : 'aucune erreur');
    verifier('magasin : le fichier abîmé est laissé tel quel',
      fs.readFileSync(path.join(dossier, 'abimee.json'), 'utf8') === abime);
    // Une seconde lecture ne doit pas tenir l'échec pour une valeur en cache.
    const e2 = leve('abimee');
    verifier('magasin : la seconde lecture lève encore', !!e2 && e2.code === 'COLLECTION_ILLISIBLE');

    fs.writeFileSync(path.join(dossier, 'vide.json'), '');
    const e3 = leve('vide');
    verifier('magasin : un fichier vide est illisible, non une collection vide',
      !!e3 && e3.code === 'COLLECTION_ILLISIBLE');

    // Réparé sur le disque, il se relit.
    fs.writeFileSync(path.join(dossier, 'abimee.json'), '[1,2]');
    let relu = null;
    try { relu = store.load('abimee', []); } catch { /* le contrôle le dira */ }
    verifier('magasin : réparé, le fichier se relit', JSON.stringify(relu) === '[1,2]', JSON.stringify(relu));
  } finally {
    if (avant === undefined) delete process.env.OASIS_DATA_DIR;
    else process.env.OASIS_DATA_DIR = avant;
    fs.rmSync(dossier, { recursive: true, force: true });
  }
}

// Le cas mesuré, rejoué : un serveur sur un annuaire abîmé refuse de démarrer
// et laisse le fichier tel quel. Il ne réamorce rien.
function auDemarrage() {
  const bac = fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-illisible-srv-'));
  const donnees = path.join(bac, 'data');
  const config = path.join(bac, 'config');
  fs.mkdirSync(donnees);
  fs.mkdirSync(config);
  const fixtures = path.join(RACINE, 'tests', 'fixtures');
  fs.readdirSync(fixtures).forEach((f) => fs.copyFileSync(path.join(fixtures, f), path.join(donnees, f)));
  fs.readdirSync(path.join(RACINE, 'config'))
    .forEach((f) => fs.copyFileSync(path.join(RACINE, 'config', f), path.join(config, f)));
  const complet = fs.readFileSync(path.join(donnees, 'users.json'), 'utf8');
  const abime = complet.slice(0, Math.floor(complet.length / 2));
  fs.writeFileSync(path.join(donnees, 'users.json'), abime);
  try {
    const r = spawnSync(process.execPath, [path.join(RACINE, 'server.js')], {
      env: {
        ...process.env,
        PORT: '4893',
        OASIS_DATA_DIR: donnees,
        OASIS_CONFIG_DIR: config,
        OASIS_SAUVEGARDES_DIR: path.join(bac, 'sauvegardes'),
        OASIS_SEED_PASSWORD: 'Essai-Illisible-2026!',
        DATABASE_URL: '',
      },
      encoding: 'utf8',
      // Un serveur qui démarre ne rend pas la main : le délai le tue, et
      // c'est le défaut mesuré.
      timeout: 20000,
      killSignal: 'SIGKILL',
    });
    const sortie = `${r.stdout || ''}${r.stderr || ''}`;
    verifier('annuaire abîmé : le serveur refuse de démarrer, en nommant le fichier',
      r.status !== null && r.status !== 0 && sortie.includes('users.json'),
      `statut ${r.status} signal ${r.signal} — ${sortie.split('\n').filter(Boolean).slice(-2).join(' | ').slice(0, 200)}`);
    verifier('annuaire abîmé : le fichier est laissé tel quel, rien n’est réamorcé',
      fs.readFileSync(path.join(donnees, 'users.json'), 'utf8') === abime);
  } finally {
    fs.rmSync(bac, { recursive: true, force: true });
  }
}

module.exports = function magasinIllisible() {
  auMagasin();
  auDemarrage();
};
