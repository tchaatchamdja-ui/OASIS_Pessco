// Scénario : le journal du socle échoue juste après une écriture de module
// (BPMN P3). Joué par `unitaires`, dans un processus à part, sur son propre
// répertoire de données. Les modules sont montés par le vrai `mount`, avec un
// journal qui lève : c'est le chemin du serveur, non une route isolée.
// Jusqu'au 10 décembre 2026 : 500, l'évaluation pourtant créée. Sortie : JSON.
const fs = require('fs'); const path = require('path'); const os = require('os');
const RACINE = path.join(__dirname, '..', '..');
const bac = fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-journal-'));
fs.mkdirSync(path.join(bac, 'data'));
for (const f of fs.readdirSync(path.join(RACINE, 'tests/fixtures'))) fs.copyFileSync(path.join(RACINE, 'tests/fixtures', f), path.join(bac, 'data', f));
fs.cpSync(path.join(RACINE, 'config'), path.join(bac, 'config'), { recursive: true });
process.env.OASIS_DATA_DIR = path.join(bac, 'data'); process.env.OASIS_CONFIG_DIR = path.join(bac, 'config');
const db = require(path.join(RACINE, 'src/modules/profil_risque/store'));
const instantane = require(path.join(RACINE, 'src/instantane'));
const moduleLoader = require(path.join(RACINE, 'src/module_loader'));
const routes = {};
const prendre = (m) => (p, ...h) => { if (typeof p === 'string') routes[`${m} ${p}`] = h[h.length - 1]; };
const app = { post: prendre('POST'), put: prendre('PUT'), delete: prendre('DELETE'), patch: prendre('PATCH'), get: prendre('GET'), use() {} };
const passe = (req, res, next) => (next ? next() : undefined);
const deps = {
  requireAuth: passe, requireRole: () => passe, auth: {}, loadConfig: () => ({}),
  audit: { log: async () => { throw new Error('disque plein'); } },
  referentiels: require(path.join(RACINE, 'src/referentiels')), services: require(path.join(RACINE, 'src/services')),
};
moduleLoader.mount(app, deps, null);
(async () => {
  await instantane.rafraichir();
  const avant = (await db.getColl('evaluations')).length;
  const corps = { prestataire_id: 'essai-journal', domaine_id: 'ae5223684e59', secteur_id: '' };
  const route = "POST /api/m/profil-risque/evaluations";
  const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.corps = b; return this; } };
  let erreur = null;
  await new Promise((ok) => {
    const r = routes[route]({ params: {}, body: corps, valide: corps, user: { username: 'superadmin@anac.bj', role: 'SUPERADMIN' } }, res, (e) => { erreur = e; ok(); });
    Promise.resolve(r).then(ok, (e) => { erreur = e; ok(); });
  });
  console.log(JSON.stringify({ route, code: erreur ? 500 : res.code, erreur: erreur ? erreur.message : null, id: (res.corps || {}).id || null, creees: (await db.getColl('evaluations')).length - avant }));
  fs.rmSync(bac, { recursive: true, force: true });
  process.exit(0);
})().catch((e) => { console.log('ERREUR', e.stack); process.exit(1); });
