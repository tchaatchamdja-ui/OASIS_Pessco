// OASIS — Le répertoire de données dit s'il a servi la base.
//
// Deux régimes pour un même code : les fichiers, ou PostgreSQL quand
// `DATABASE_URL` est donnée. Après la bascule, les anciens fichiers restent en
// place, témoins — et c'est ce qui rend l'oubli de la variable dangereux :
//
//   · le serveur relancé sans elle **démarre, répond, et sert les données du
//     jour de la bascule**. Les agents y écrivent, et ce qu'ils écrivent ne
//     rejoindra jamais la base ;
//   · la sauvegarde planifiée sans elle archive ces mêmes fichiers figés, et la
//     sonde la trouve fraîche et de bonne taille.
//
// Rien n'échoue dans aucun des deux cas. Le serveur laisse donc une marque dans
// le répertoire quand il sert la base ; trouvée sans `DATABASE_URL`, elle arrête
// le démarrage, et `scripts/sauvegarde.sh` de même. Revenir aux fichiers reste
// possible : c'est un geste, qui commence par effacer la marque.
const fs = require('fs');
const path = require('path');

// Lue aussi par `scripts/sauvegarde.sh`, sous ce nom.
const MARQUE = '.magasin-en-base';

function marquer(dossier) {
  if (!fs.existsSync(dossier)) fs.mkdirSync(dossier, { recursive: true });
  fs.writeFileSync(path.join(dossier, MARQUE),
    'Ce répertoire sert une instance dont les données vivent en PostgreSQL.\n');
}

// Sans `DATABASE_URL` : le répertoire a-t-il servi la base ?
function verifierFichiers(dossier) {
  const marque = path.join(dossier, MARQUE);
  if (!fs.existsSync(marque)) return;
  const e = new Error('les données de cette instance vivent en PostgreSQL, et DATABASE_URL est absente.\n'
    + '  Les fichiers de ce répertoire datent de la bascule : les servir montrerait des données périmées.\n'
    + `  Remède : poser DATABASE_URL ; ou, pour revenir aux fichiers en connaissance de cause, effacer ${marque}`);
  e.code = 'MAGASIN_EN_BASE';
  throw e;
}

/**
 * Avec `DATABASE_URL` : la reprise a-t-elle été faite ?
 *
 * Une base sans annuaire, à côté d'un `users.json` qui porte des comptes : on a
 * posé l'adresse sans reprendre les données. Le serveur amorcerait des comptes
 * neufs dans une application vide, et la reprise faite ensuite trouverait une
 * base déjà remplie. `annuaire` est ce que la base rend, `undefined` si rien.
 */
function verifierReprise(dossier, annuaire) {
  if (annuaire !== undefined) return;
  let comptes;
  try { comptes = JSON.parse(fs.readFileSync(path.join(dossier, 'users.json'), 'utf8')); } catch (e) {
    if (e.code === 'ENOENT') return;
    comptes = [null]; // illisible n'est pas vide : la reprise dira ce qu'il a
  }
  if (!comptes.length) return;
  const e = new Error('la base est vide, et le répertoire de données porte des comptes : la reprise n’a pas été faite');
  e.code = 'REPRISE_A_FAIRE';
  throw e;
}

module.exports = { marquer, verifierFichiers, verifierReprise, MARQUE };
