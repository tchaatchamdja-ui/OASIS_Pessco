// Les PDF tiennent-ils dans la mémoire de l'hébergement ?
//
// Le guide disait « les 512 Mo ne suffisent pas » sans mesure, et l'offre payante
// au-dessus coûte trois fois et demie plus cher. Ce script ne borne rien
// lui-même : il se lance **sous** une borne posée par le système, qui comprend
// alors le serveur, Chromium et la sauvegarde (voir la CI, tâche `memoire`) :
//
//   sudo systemd-run --scope -p MemoryMax=512M -p MemorySwapMax=0 \
//     --uid=$(id -u) env PATH="$PATH" node tests/memoire/pdf-borne.js
//
// Sans borne (poste de travail), il dit seulement que les PDF se rendent.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { demarrer } = require('../smoke/harness');

const CARENCES = Number(process.env.CARENCES) || 400;
const M = '/api/m/mesures';

// Le groupe de contrôle (cgroup v2) où le processus vit : c'est lui qui compte.
function groupe() {
  try {
    const rel = fs.readFileSync('/proc/self/cgroup', 'utf8').trim().split('\n').pop().split('::')[1];
    const lire = (f) => fs.readFileSync(path.join('/sys/fs/cgroup', rel, f), 'utf8').trim();
    return {
      borne: lire('memory.max'),
      pic: () => Math.round(Number(lire('memory.peak')) / 1048576),
      navigateurs: () => lire('cgroup.procs').split('\n').filter((p) => {
        try { return /chrom/i.test(fs.readFileSync(`/proc/${p}/cmdline`, 'utf8')); } catch (e) { return false; }
      }).length,
      tues: () => Number((/^oom_kill (\d+)/m.exec(lire('memory.events')) || [])[1]),
    };
  } catch (e) { return null; }
}

(async () => {
  const g = groupe();
  console.log(g ? `borne du système : ${g.borne} octets` : 'aucune borne lisible : ce passage ne mesure pas la mémoire');
  if (process.env.BORNE_EXIGEE && (!g || g.borne !== process.env.BORNE_EXIGEE)) {
    throw new Error(`borne attendue ${process.env.BORNE_EXIGEE}, lue ${g && g.borne} — la mesure ne vaudrait rien`);
  }
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-mem-'));
  const srv = await demarrer({
    port: 4830,
    // La sauvegarde planifiée part une minute après le démarrage : elle tombe
    // pendant les rendus, Chromium ouvert.
    env: { OASIS_SAUVEGARDE_AUTO_H: '24', OASIS_SAUVEGARDES_DIR: dossier },
  });
  const rates = [];
  try {
    await srv.connexion();
    for (let i = 0; i < CARENCES; i += 1) {
      const r = await srv.appel(`${M}/constatations`, {
        method: 'POST',
        body: JSON.stringify({ titre: `Carence d'essai ${i}`, description: 'Écart relevé en inspection. '.repeat(12) }),
      });
      if (r.statut !== 201) throw new Error(`création ${i} : ${r.statut} ${JSON.stringify(r.corps).slice(0, 120)}`);
    }
    const rendre = async (quoi) => {
      const t = Date.now();
      const r = await srv.appel(`${M}/constatations/export.pdf`).catch((e) => ({ statut: 0, corps: e.message }));
      const corps = String(r.corps);
      const bon = r.statut === 200 && corps.startsWith('%PDF-');
      if (!bon) rates.push(`${quoi} : ${r.statut} ${corps.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 300)}`);
      console.log(`${bon ? '✓' : '✗'} ${quoi} — ${Date.now() - t} ms${g ? `, pic ${g.pic()} Mo, processus tués ${g.tues()}` : ''}`);
    };
    for (let i = 1; i <= 5; i += 1) await rendre(`rendu ${i}`);
    for (let i = 1; i <= 3; i += 1) await Promise.all([1, 2, 3].map((n) => rendre(`trois ensemble, salve ${i}, n° ${n}`)));
    // Jusqu'à ce que la sauvegarde soit passée, les rendus continuent.
    const fin = Date.now() + 120000;
    let k = 0;
    while (Date.now() < fin && !fs.readdirSync(dossier).some((f) => f.endsWith('.tgz'))) {
      k += 1;
      await rendre(`pendant la sauvegarde ${k}`);
      await new Promise((r) => setTimeout(r, 1000));
    }
    if (!fs.readdirSync(dossier).some((f) => f.endsWith('.tgz'))) rates.push('la sauvegarde planifiée n’a rien écrit');
    await rendre('après la sauvegarde');
    // Une minute sans demande : le moteur s'est refermé, et la suivante le rouvre.
    await new Promise((r) => setTimeout(r, 65000));
    if (g) {
      const restants = g.navigateurs();
      console.log(`après une minute de repos : ${restants} processus de Chromium`);
      if (restants) rates.push(`${restants} processus de Chromium encore là après le repos`);
    }
    await rendre('après le repos');
    const sante = await srv.appel('/api/health');
    if (sante.statut !== 200) rates.push(`le serveur ne répond plus : ${sante.statut}`);
    console.log(`sauvegardes : ${((sante.corps || {}).sauvegardes || {}).verdict}`);
    if (g && g.tues()) rates.push(`${g.tues()} processus tués faute de mémoire`);
  } finally {
    srv.arreter();
    fs.rmSync(dossier, { recursive: true, force: true });
  }
  console.log(rates.length ? `✗ ${rates.join('\n✗ ')}` : '✓ tous les PDF rendus, serveur debout');
  process.exit(rates.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
