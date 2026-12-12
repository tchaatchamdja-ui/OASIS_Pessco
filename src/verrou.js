// OASIS — Verrou du répertoire de données.
//
// Le magasin par fichiers n'a pas de verrou de base de données : deux processus
// servant le même répertoire relisent et réécrivent les mêmes fichiers, et la
// dernière écriture efface l'autre — sans erreur, sans trace, sans que personne
// ne le sache. C'est la raison pour laquelle ADR-001 accepte de rester sur des
// fichiers : une instance, un processus. Rien ne l'imposait ; ceci l'impose.
//
// ── Ce que le verrou sait faire, et ce qu'il ne sait pas ──
//
// Il retient le numéro du processus et le nom de la machine. Sur la même
// machine, il vérifie que le processus vit encore : un verrou laissé par un
// arrêt brutal ne bloque donc pas le redémarrage — c'est l'ennui le plus
// courant avec un verrou, et il se règle ici.
//
// D'une machine à l'autre, le numéro d'un processus n'a pas de sens. Le
// tenant **bat** donc : il rafraîchit la date de son verrou à intervalle
// régulier, et l'écrit dans le verrou. Un démarrage qui trouve le verrou d'une
// autre machine l'observe pendant trois battements : s'il bat, refus — c'est
// le cas où deux conteneurs partagent un volume, exactement celui qu'on veut
// interdire ; s'il ne bat plus, son tenant est mort — un conteneur recréé
// après un arrêt brutal — et il est repris, avec une alerte. L'observation
// compare des dates du même fichier entre elles, jamais à l'horloge locale :
// deux machines peuvent ne pas être à la même heure.
//
// Un verrou étranger sans battement — posé avant que le battement n'existe —
// reste refusé : rien ne dit qu'il est mort. Un opérateur qui sait ce qu'il
// fait le lève par OASIS_VERROU=0.
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const NOM = '.verrou';

// Le rythme du battement. L'observation dure trois battements du tenant, tels
// qu'il les a déclarés, bornés : un verrou ne fait pas attendre un démarrage
// plus de cinq minutes.
const BATTEMENT_MS = 20000;
const BATTEMENTS_OBSERVES = 3;
const OBSERVATION_MAX_MS = 5 * 60 * 1000;

const lire = (chemin) => {
  try { return JSON.parse(fs.readFileSync(chemin, 'utf-8')); } catch { return null; }
};

// Un processus vit-il encore ? Le signal 0 ne fait rien : il demande seulement
// si l'on aurait le droit de lui envoyer quelque chose.
function vivant(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

function decrire(d) {
  if (!d) return 'un verrou illisible';
  const depuis = d.debut ? ` depuis ${d.debut}` : '';
  return `le processus ${d.pid} sur « ${d.machine} »${depuis}`;
}

// Le texte brut du verrou, ou `null` s'il n'y en a pas — la reprise compare
// des textes, non des objets : deux verrous du même processus diffèrent par
// leur date.
const texte = (chemin) => {
  try { return fs.readFileSync(chemin, 'utf-8'); } catch { return null; }
};

// La porte d'une reprise : créée en exclusivité, elle désigne le seul
// démarrage admis à écarter un verrou mort donné. Le geste qu'elle garde dure
// quelques millisecondes ; une porte plus vieille que ceci est le reste d'un
// arrêt brutal au milieu de ce geste, et s'efface.
const PORTE_PERIMEE_MS = 10000;
// Un démarrage qui trouve la porte tenue attend et recommence : assez d'essais
// pour couvrir la reprise d'un autre, sans boucler sans fin.
const ESSAIS = 60;

function ouvrirPorte(porte) {
  try {
    fs.writeFileSync(porte, String(process.pid), { flag: 'wx' });
    return true;
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    try {
      if (Date.now() - fs.statSync(porte).mtimeMs > PORTE_PERIMEE_MS) fs.unlinkSync(porte);
    } catch { /* partie entre-temps */ }
    return false;
  }
}

// `prendre` est synchrone — le serveur ne démarre pas sans son verrou —, d'où
// une attente qui bloque, brève.
function patienter(ms = 10) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

const dateDe = (chemin) => {
  try { return fs.statSync(chemin).mtimeMs; } catch { return null; }
};

// Le verrou d'une autre machine bat-il encore ? On le regarde pendant trois
// battements de son tenant. Il bat si sa date ou son contenu change ; il est
// rendu s'il disparaît. Sinon, son tenant est mort.
function observer(chemin, brut, tenant) {
  const rythme = Number(tenant.battement);
  const duree = Math.min(OBSERVATION_MAX_MS, BATTEMENTS_OBSERVES * rythme);
  const date0 = dateDe(chemin);
  const fin = Date.now() + duree;
  const pas = Math.max(10, Math.min(500, Math.floor(rythme / 4)));
  while (Date.now() < fin) {
    patienter(pas);
    const t = texte(chemin);
    if (t === null) return 'rendu';
    if (t !== brut || dateDe(chemin) !== date0) return 'bat';
  }
  return 'mort';
}


// Les verrous que ce processus tient, par chemin. Un verrou qui porte notre
// numéro sans figurer ici est le reste d'une vie précédente.
const tenus = new Map();

const unique = (chemin, quoi) => `${chemin}.${quoi}.${process.pid}.${crypto.randomBytes(4).toString('hex')}`;

// ── Deux courses, mesurées le 8 décembre 2026 (BPMN P6) ──
//
// Huit processus lancés au même instant sur un même répertoire : sur un verrou
// périmé, plusieurs se croyaient seuls dans 13 tours sur 20, jusqu'à quatre à
// la fois ; sur un répertoire neuf, 2 tours sur 20.
//
// · **Le verrou vide.** Il était créé (`wx`), puis rempli : entre les deux, un
//   second démarrage le lisait vide, le prenait pour un reste illisible, et le
//   reprenait. Il est désormais écrit complet dans un fichier à part, puis
//   **lié** sous son nom : `link` échoue si le nom existe, comme `wx`, et le
//   verrou n'est jamais visible à moitié écrit.
// · **La reprise.** Deux démarrages qui trouvaient le même verrou mort
//   l'effaçaient chacun et reposaient le leur — le second effaçant celui du
//   premier. Le verrou périmé est désormais **écarté** par un renommage, qui
//   n'a qu'un gagnant ; celui qui l'a écarté relit ce qu'il a pris, et s'il
//   n'a pas pris le verrou mort qu'il avait lu — un autre l'a repris entre-
//   temps — il le remet en place et recommence, ce qui le fait refuser.
//
// Reste une fenêtre : pendant qu'un verrou vivant pris par erreur est hors de
// son nom, un troisième démarrage pourrait poser le sien. Trois démarrages
// dans la même milliseconde sur le même répertoire ; le cas est écrit, non
// traité.
function prendre(dossier, { battementMs = BATTEMENT_MS } = {}) {
  if (process.env.OASIS_VERROU === '0') return { relacher() {}, leve: true };
  if (!fs.existsSync(dossier)) fs.mkdirSync(dossier, { recursive: true });
  const chemin = path.join(dossier, NOM);
  const moi = {
    pid: process.pid, machine: os.hostname(), debut: new Date().toISOString(), battement: battementMs,
  };
  let etranger = false;

  const poser = () => {
    const brouillon = unique(chemin, 'pose');
    fs.writeFileSync(brouillon, JSON.stringify(moi, null, 2));
    try {
      fs.linkSync(brouillon, chemin);
    } catch (e) {
      // Un système de fichiers sans liens physiques : repli sur `wx`, atomique
      // lui aussi, avec la fenêtre du verrou vide.
      if (!['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS'].includes(e.code)) throw e;
      const fd = fs.openSync(chemin, 'wx');
      fs.writeFileSync(fd, JSON.stringify(moi, null, 2));
      fs.closeSync(fd);
    } finally {
      try { fs.unlinkSync(brouillon); } catch { /* déjà parti */ }
    }
  };

  for (let essai = 0; essai < ESSAIS; essai += 1) {
    try {
      poser();
      tenus.set(chemin, moi);
      return { relacher: () => relacher(chemin, moi), moi, chemin };
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
    const brut = texte(chemin);
    if (brut === null) continue;            // rendu entre-temps : on repose
    const tenant = lire(chemin);
    const memeMachine = tenant && tenant.machine === os.hostname();

    // Un verrou qui porte notre propre numéro n'est pas celui d'un autre : c'est
    // le reste d'une vie précédente sous le même numéro — le conteneur recréé
    // sous le même nom, où Node tourne en PID 1. Mesuré le 11 décembre 2026 :
    // refusé comme « tenu », à chaque redémarrage.
    const restePrecedent = tenant && memeMachine && tenant.pid === process.pid && !tenus.has(chemin);
    if (tenant && memeMachine && !restePrecedent && vivant(tenant.pid)) {
      const err = new Error(
        `le répertoire de données est déjà servi par ${decrire(tenant)}.\n`
        + `  Deux processus sur le même répertoire s'effacent l'un l'autre en silence.\n`
        + `  Le retrouver : ps -p ${tenant.pid}\n`
        + `  L'arrêter, puis relancer ; ou servir un autre répertoire : OASIS_DATA_DIR=…`,
      );
      err.code = 'VERROU_TENU';
      throw err;
    }

    if (tenant && !memeMachine) {
      const bat = Number(tenant.battement) > 0;
      const vu = bat ? observer(chemin, brut, tenant) : 'inconnu';
      if (vu === 'rendu') continue;
      if (vu !== 'mort') {
        const err = new Error(
          `le répertoire de données porte un verrou posé par ${decrire(tenant)}.\n`
          + (bat
            ? `  Ce verrou bat encore : son processus vit, sur une autre machine.\n`
            : `  Ce verrou ne bat pas — posé avant le battement — : cette machine ne peut\n`
              + `  pas savoir si son processus vit encore.\n`)
          + `  Deux conteneurs sur un même volume s'effacent l'un l'autre en silence :\n`
          + `  n'en servir qu'un. Si le verrou est un reste, l'effacer — ${chemin} —\n`
          + `  ou passer outre en connaissance de cause : OASIS_VERROU=0`,
        );
        err.code = 'VERROU_ETRANGER';
        throw err;
      }
      // Il ne bat plus : son tenant est mort. Reprise comme d'un verrou
      // périmé, par la même porte.
      etranger = true;
    }

    // ── Verrou périmé : un seul l'écarte (BPMN P6, second correctif) ──
    //
    // La première reprise renommait le verrou pour l'écarter, puis vérifiait
    // que c'était bien le mort, et remettait sinon ce qu'elle avait pris. Mais
    // entre ce renommage et la remise, le fichier n'existait plus : un
    // troisième démarrage y posait le sien, la remise échouait, et le verrou
    // du premier — qui se croyait tenant — était effacé. Deux tenants. Mesuré
    // le 8 décembre 2026 : six tours sur quatre-vingts, à seize démarrages
    // simultanés ; un sur quarante environ à huit.
    //
    // Désormais, on ne touche plus au verrou d'un autre, pas même un instant.
    // Seul celui qui crée la **porte** liée à ce contenu-là — le verrou mort,
    // octet pour octet — peut l'écarter, et il le relit d'abord, porte tenue :
    // personne ne peut alors le changer, puisqu'on ne pose que sur un
    // répertoire libre et qu'on n'écarte qu'en tenant cette porte. Les autres
    // attendent un instant et recommencent : ils trouvent alors le nouveau
    // tenant, vivant, et sont refusés.
    const porte = `${chemin}.reprise-${crypto.createHash('sha256').update(brut).digest('hex').slice(0, 16)}`;
    if (!ouvrirPorte(porte)) { patienter(); continue; }
    try {
      if (texte(chemin) !== brut) continue;   // repris ou rendu entre-temps
      try { fs.unlinkSync(chemin); } catch (e) { if (e.code !== 'ENOENT') throw e; }
      try {
        poser();
      } catch (e) {
        if (e.code === 'EEXIST') continue;
        throw e;
      }
    } finally {
      try { fs.unlinkSync(porte); } catch { /* déjà partie */ }
    }
    tenus.set(chemin, moi);
    return { relacher: () => relacher(chemin, moi), moi, chemin, repris: tenant, etranger };
  }
  const err = new Error(`le verrou du répertoire de données n'a pu être pris : ${chemin} change sans cesse de tenant.`);
  err.code = 'VERROU_INSTABLE';
  throw err;
}

// On ne relâche que son propre verrou : un processus qui s'arrête ne doit pas
// emporter celui d'un autre, repris entre-temps.
const estLeMien = (tenant, moi) => !!tenant && tenant.pid === moi.pid
  && tenant.machine === moi.machine && tenant.debut === moi.debut;

function relacher(chemin, moi) {
  if (tenus.get(chemin) === moi) tenus.delete(chemin);
  if (estLeMien(lire(chemin), moi)) {
    try { fs.unlinkSync(chemin); } catch { /* déjà parti */ }
  }
}

// Le battement : la date du verrou rafraîchie, s'il est toujours le nôtre. Un
// verrou qui n'est plus le nôtre a été repris par un démarrage qui nous a crus
// morts — le battement a manqué trois fois, une boucle d'événements bloquée
// plus d'une minute, un disque gelé. Deux processus servent alors le même
// répertoire : `perdu` est appelé, et c'est au serveur de s'arrêter.
function battre(chemin, moi, perdu) {
  const tenant = lire(chemin);
  if (!estLeMien(tenant, moi)) { perdu(tenant); return false; }
  const maintenant = new Date();
  try { fs.utimesSync(chemin, maintenant, maintenant); } catch { /* relu au battement suivant */ }
  return true;
}

// Pose le verrou et le rend à la sortie, quelle qu'en soit la cause. Un arrêt
// brutal (kill -9, coupure) ne passe pas par là — d'où la reprise d'un verrou
// périmé au démarrage suivant.
function poserEtTenir(dossier, { battementMs = BATTEMENT_MS, perdu = () => {} } = {}) {
  const v = prendre(dossier, { battementMs });
  if (v.leve || v.relacher === undefined) return v;
  const minuterie = setInterval(() => {
    if (!battre(v.chemin, v.moi, perdu)) clearInterval(minuterie);
  }, battementMs);
  minuterie.unref();
  const rendre = () => { clearInterval(minuterie); v.relacher(); };
  process.once('exit', rendre);
  ['SIGINT', 'SIGTERM', 'SIGHUP'].forEach((signal) => {
    process.once(signal, () => { rendre(); process.exit(0); });
  });
  return v;
}

module.exports = { prendre, poserEtTenir, NOM, BATTEMENT_MS };
