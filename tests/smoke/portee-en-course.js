// Scénario : la portée d'une évaluation change entre le contrôle du privilège et
// l'écriture (BPMN P3). Joué par `unitaires`, dans un processus à part : il
// pose son propre répertoire de données, copie des fixtures, et l'efface.
//
// La course est mise en scène, non attendue au hasard : l'autre geste — un
// déplacement de l'évaluation vers un domaine où l'agent n'est que lecteur —
// est glissé dans le premier appel à `db.transformer` de la route, c'est-à-dire
// exactement entre le contrôle d'avant et l'écriture. Jusqu'au 9 décembre
// 2026, les sept cas passaient (200, écriture faite) ; le témoin, lui, était
// déjà refusé. Sortie : un objet JSON, un cas par clé.
const fs = require('fs'); const path = require('path'); const os = require('os');
const RACINE = path.join(__dirname, '..', '..');
const bac = fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-portee-'));
fs.mkdirSync(path.join(bac, 'data'));
for (const f of fs.readdirSync(path.join(RACINE, 'tests/fixtures'))) fs.copyFileSync(path.join(RACINE, 'tests/fixtures', f), path.join(bac, 'data', f));
fs.cpSync(path.join(RACINE, 'config'), path.join(bac, 'config'), { recursive: true });
const AIR = 'ae5223684e59', OPS = '7c77872dd24a', QUI = 'm.ahoyo@anac.bj';
// L'agent : lecteur partout, gestionnaire sur AIR seulement.
const droits = JSON.parse(fs.readFileSync(path.join(bac, 'data/module_rights.json'), 'utf8'));
droits.PLAN[QUI] = { privilege: 'LECTEUR', scopes: [{ domaine_id: AIR, secteur_id: '', privilege: 'GESTIONNAIRE' }] };
fs.writeFileSync(path.join(bac, 'data/module_rights.json'), JSON.stringify(droits));
process.env.OASIS_DATA_DIR = path.join(bac, 'data'); process.env.OASIS_CONFIG_DIR = path.join(bac, 'config');
const db = require(path.join(RACINE, 'src/modules/profil_risque/store'));
const instantane = require(path.join(RACINE, 'src/instantane'));
const droitsDesModules = require(path.join(RACINE, 'src/module_rights'));
const DROITS_DE_DEPART = droits.PLAN[QUI];
const routes = {};
const prendre = (m) => (p, ...h) => { routes[`${m} ${p}`] = h[h.length - 1]; };
const app = { post: prendre('POST'), put: prendre('PUT'), delete: prendre('DELETE'), get() {}, use() {} };
const deps = { requireAuth: () => {}, audit: { log: async () => {} }, auth: {}, loadConfig: () => ({}) };
require(path.join(RACINE, 'src/modules/profil_risque/routes-workflow'))(app, deps, '/m');
require(path.join(RACINE, 'src/modules/profil_risque/routes-partage'))(app, deps, '/m');
require(path.join(RACINE, 'src/modules/profil_risque/routes-excel'))(app, deps, '/m');
// Un classeur d'une note : la feuille Conformité, une ligne notée.
const XLSX = require('xlsx');
const classeur = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(classeur, XLSX.utils.json_to_sheet([{ cle: 'essai-portee', note: 2 }]), 'Conformite');
const fichier = XLSX.write(classeur, { type: 'base64', bookType: 'xlsx' });
const CAS = [
  // [nom, route, statut de départ, corps, ce qui change en route : `true` déplace
  //  l'évaluation vers OPS, 'droits' retire à l'agent son privilège sur AIR]
  ['témoin : soumission directe hors portée', 'POST /m/evaluations/:id/soumettre-directeur', 'brouillon', {}, false, OPS],
  ['soumission', 'POST /m/evaluations/:id/soumettre-directeur', 'brouillon', {}, true],
  ['décision', 'POST /m/evaluations/:id/decision-directeur', 'soumis_directeur', { decision: 'accepter' }, true],
  ['réévaluation', 'POST /m/evaluations/:id/reevaluer', 'valide', {}, true],
  ['PUT', 'PUT /m/evaluations/:id', 'brouillon', { observations: 'x' }, true],
  ['PUT qui sort l’évaluation de la portée', 'PUT /m/evaluations/:id', 'brouillon', { domaine_id: OPS }, false],
  ['suppression', 'DELETE /m/evaluations/:id', 'brouillon', {}, true],
  ['import Excel', 'POST /m/evaluations/:id/import-excel', 'brouillon', { fileB64: fichier }, true],
  // Le retrait de droits est fait par ce processus, par le geste de l'écran
  // « Gestion des Droits » (`setRights`). L'instantané étant l'état du
  // processus, non une copie par requête, la transformation le voit.
  ['retrait de droits : soumission', 'POST /m/evaluations/:id/soumettre-directeur', 'brouillon', {}, 'droits'],
  ['retrait de droits : PUT', 'PUT /m/evaluations/:id', 'brouillon', { observations: 'x' }, 'droits'],
];
(async () => {
  const sortie = {};
  for (const [nom, route, statut, corps, deplacer, domaine = AIR] of CAS) {
    const id = `essai-${Object.keys(sortie).length}`;
    await db.transformer((d) => { d.evaluations = [...(d.evaluations || []), { id, statut, domaine_id: domaine, secteur_id: '' }]; return d; });
    await droitsDesModules.setRights('PLAN', QUI, DROITS_DE_DEPART);
    await instantane.rafraichir();
    const orig = db.transformer;
    if (deplacer) {
      db.transformer = async (fn) => {
        db.transformer = orig;
        if (deplacer === 'droits') await droitsDesModules.setRights('PLAN', QUI, { privilege: 'LECTEUR', scopes: [] });
        else await orig((d) => { d.evaluations.find((x) => x.id === id).domaine_id = OPS; return d; });
        return orig(fn);
      };
    }
    const res = { code: 200, status(c) { this.code = c; return this; }, json(b) { this.corps = b; return this; } };
    if (!routes[route]) { sortie[nom] = 'route absente'; continue; }
    await new Promise((ok) => {
      const r = routes[route]({ params: { id }, body: corps, valide: corps, user: { username: QUI, role: 'AAC' } }, res, ok);
      Promise.resolve(r).then(ok, ok);
    });
    db.transformer = orig;
    const evs = await db.getColl('evaluations');
    const apres = evs.find((x) => x.id === id) || { statut: '(ôtée)' };
    sortie[nom] = { code: res.code, statut: apres.statut, domaine: apres.domaine_id === OPS ? 'OPS' : 'AIR', clones: evs.filter((x) => x.parent_id === id).length, notes: Object.keys(apres.notes_conf || {}).length };
  }
  console.log(JSON.stringify(sortie));
  fs.rmSync(bac, { recursive: true, force: true });
  process.exit(0);
})().catch((e) => { console.log('ERREUR', e.stack); process.exit(1); });
