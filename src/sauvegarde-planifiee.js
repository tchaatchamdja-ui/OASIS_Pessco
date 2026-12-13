// OASIS — La sauvegarde que le service lance lui-même.
//
// `scripts/sauvegarde.sh` se planifie d'ordinaire hors de l'application, par le
// `cron` du système : c'est le bon endroit, et rien ne change là où il existe.
// Mais chez certains hébergeurs — Render, retenu le 13 décembre 2026 — le disque
// du service n'est accessible **qu'au service** : aucune tâche planifiée ne peut
// lire les pièces déposées. La sauvegarde part donc d'ici, ou elle n'existe pas.
//
// Éteinte par défaut. `OASIS_SAUVEGARDE_AUTO_H=24` l'allume.
//
// L'échéance se lit du disque, non d'un minuteur : un service qui redémarre
// souvent n'atteindrait jamais la fin d'un délai de vingt-quatre heures, et un
// service qui redémarre ne doit pas archiver à chaque fois. On regarde donc
// toutes les quinze minutes l'âge de la dernière archive.
//
// La sonde (`src/sauvegardes.js`) reste seule juge : elle lit les archives sans
// savoir qui les écrit, et dénonce une planification arrêtée, celle-ci comprise.
const path = require('path');
const { spawn } = require('child_process');
const sauvegardes = require('./sauvegardes');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'sauvegarde.sh');
const PAS_MS = 15 * 60 * 1000;

function nombre(valeur, nom, defaut) {
  if (valeur === undefined || valeur === '') return defaut;
  const n = Number(valeur);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`${nom} doit être un nombre positif, et vaut « ${valeur} »`);
  }
  return n;
}

// Rend `null` quand rien n'est à planifier.
function creer({ heures, jours, dossier, trace, env = process.env }) {
  const intervalleH = nombre(heures, 'OASIS_SAUVEGARDE_AUTO_H', 0);
  const retention = Math.floor(nombre(jours, 'OASIS_SAUVEGARDE_JOURS', 30));
  if (!intervalleH) return null;
  let enCours = false;

  const lancer = () => new Promise((fini) => {
    let dit = '';
    const garder = (b) => { dit = (dit + b).slice(-2000); };
    const enfant = spawn('sh', [SCRIPT, dossier, String(retention)], {
      env, stdio: ['ignore', 'pipe', 'pipe'],
    });
    enfant.stdout.on('data', garder);
    enfant.stderr.on('data', garder);
    enfant.on('error', (e) => fini({ ok: false, dit: e.message }));
    enfant.on('close', (code, signal) => fini({ ok: code === 0, code, signal, dit: dit.trim() }));
  });

  async function tour() {
    if (enCours) return 'en_cours';
    if (sauvegardes.etat({ dossier, seuilHeures: intervalleH }).verdict === 'ok') return 'a_jour';
    enCours = true;
    try {
      const r = await lancer();
      if (r.ok) {
        trace.info('sauvegarde planifiée : archive écrite', { dossier, detail: r.dit });
        return 'faite';
      }
      trace.erreur('sauvegarde planifiée : échec — nouvel essai dans quinze minutes', {
        dossier, code: r.code, signal: r.signal || undefined, detail: r.dit,
      });
      return 'echec';
    } finally {
      enCours = false;
    }
  }

  return {
    tour,
    // `unref()` : ces minuteurs ne retiennent pas le processus à l'arrêt.
    demarrer() {
      setTimeout(tour, 60 * 1000).unref();
      setInterval(tour, PAS_MS).unref();
    },
  };
}

module.exports = { creer };
