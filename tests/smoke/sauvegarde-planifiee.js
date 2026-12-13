// La sauvegarde que le service lance lui-même (`src/sauvegarde-planifiee.js`),
// avec le vrai script, dans un répertoire jetable.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { verifier } = require('./harness');

const HEURE = 3600 * 1000;

module.exports = async function sauvegardePlanifiee() {
  // eslint-disable-next-line global-require
  const { creer } = require('../../src/sauvegarde-planifiee');
  const racine = fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-svp-'));
  const donnees = path.join(racine, 'data');
  const dossier = path.join(racine, 'sauvegardes');
  fs.mkdirSync(donnees);
  // Assez de matière pour passer le plancher de la sonde : du hasard, qui ne se
  // compresse pas.
  fs.writeFileSync(path.join(donnees, 'users.json'),
    JSON.stringify([require('crypto').randomBytes(20000).toString('hex')]));
  const lignes = [];
  const trace = {
    info: (m, x) => lignes.push(['info', m, x]),
    alerte: (m, x) => lignes.push(['alerte', m, x]),
    erreur: (m, x) => lignes.push(['erreur', m, x]),
  };
  // Le régime des fichiers, quel que soit celui de la campagne.
  const env = { ...process.env, OASIS_DATA_DIR: donnees, DATABASE_URL: '' };
  const archives = () => (fs.existsSync(dossier)
    ? fs.readdirSync(dossier).filter((f) => /^oasis-data-.*\.tgz$/.test(f)) : []);
  try {
    verifier('sauvegarde planifiée : sans heures posées, rien ne se planifie',
      creer({ heures: undefined, dossier, trace, env }) === null
      && creer({ heures: '0', dossier, trace, env }) === null);

    let refus = '';
    try { creer({ heures: 'tous les jours', dossier, trace, env }); } catch (e) { refus = e.message; }
    verifier('sauvegarde planifiée : une valeur illisible est refusée, non ignorée',
      /OASIS_SAUVEGARDE_AUTO_H/.test(refus), refus);

    const p = creer({ heures: '24', jours: '7', dossier, trace, env });
    // Deux tours en même temps : le second ne doit pas lancer un second script.
    const [un, deux] = await Promise.all([p.tour(), p.tour()]);
    verifier('sauvegarde planifiée : le premier tour archive, et un tour en cours n’en lance pas un second',
      un === 'faite' && deux === 'en_cours' && archives().length === 1,
      `${un} · ${deux} · ${archives().join(',')} · ${JSON.stringify(lignes).slice(0, 200)}`);

    verifier('sauvegarde planifiée : une archive fraîche dispense — un redémarrage n’en refait pas une',
      await creer({ heures: '24', dossier, trace, env }).tour() === 'a_jour' && archives().length === 1);

    const t = new Date(Date.now() - 25 * HEURE);
    fs.utimesSync(path.join(dossier, archives()[0]), t, t);
    await new Promise((r) => setTimeout(r, 1100)); // le nom porte la seconde
    const apres = await p.tour();
    verifier('sauvegarde planifiée : une archive échue en appelle une neuve',
      apres === 'faite' && archives().length === 2, `${apres} · ${archives().join(',')}`);

    // Une archive tronquée est fraîche et ne vaut rien : elle ne dispense pas.
    archives().forEach((f) => fs.rmSync(path.join(dossier, f)));
    fs.writeFileSync(path.join(dossier, 'oasis-data-20261201-020000.tgz'), 'x');
    const tronquee = await p.tour();
    verifier('sauvegarde planifiée : une archive tronquée ne dispense pas',
      tronquee === 'faite' && archives().length === 2, tronquee);

    // Le script échoue : le service continue, et la trace le dit en erreur.
    lignes.length = 0;
    fs.rmSync(dossier, { recursive: true, force: true });
    const rate = await creer({
      heures: '24', dossier, trace, env: { ...env, OASIS_DATA_DIR: path.join(racine, 'absent') },
    }).tour();
    const erreur = lignes.find((l) => l[0] === 'erreur');
    verifier('sauvegarde planifiée : un échec se lit en erreur, avec ce que le script a dit',
      rate === 'echec' && !!erreur && /introuvable/.test(JSON.stringify(erreur[2])),
      `${rate} · ${JSON.stringify(lignes).slice(0, 200)}`);
  } finally {
    fs.rmSync(racine, { recursive: true, force: true });
  }
};
