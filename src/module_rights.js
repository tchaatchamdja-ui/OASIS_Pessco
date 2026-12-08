// OASIS — Gestion des droits par module.
// Les personnes concernées sont les utilisateurs du portail dont le module
// figure dans « Accès aux modules » (champ user.modules).
// Privilège général : GESTIONNAIRE (le plus large) ou VALIDATEUR /
// CONTRIBUTEUR / LECTEUR. Défaut : LECTEUR.
// Portées particulières : par domaine (et secteur) le privilège peut être
// relevé, abaissé, ou mis à AUCUN — l'utilisateur n'accède alors pas aux
// données de ce domaine / secteur.
const store = require('./store');
const { asynchrone } = require('./route');
const referentiels = require('./referentiels');
const moduleAudit = require('./module_audit');
const instantane = require('./instantane');
const instances = require('./instances');
const auth = require('./auth');
const trace = require('./trace');

const PRIVILEGES = ['GESTIONNAIRE', 'VALIDATEUR', 'CONTRIBUTEUR', 'LECTEUR'];
const SCOPE_PRIVILEGES = ['GESTIONNAIRE', 'VALIDATEUR', 'CONTRIBUTEUR', 'LECTEUR', 'AUCUN'];
const DEFAULT_PRIVILEGE = 'LECTEUR';
const RANK = ['GESTIONNAIRE', 'VALIDATEUR', 'CONTRIBUTEUR', 'LECTEUR', 'AUCUN'];

// Privilèges supplémentaires propres à certains modules. « PRESTATAIRE » n'est
// pas un échelon de l'échelle AAC mais un mode d'accès distinct : l'utilisateur
// ne voit que les données du prestataire auquel son compte est rattaché. Il
// reste donc hors de RANK, si bien que les contrôles AAC (`can`) le refusent,
// et c'est le module qui lui ouvre son propre périmètre.
const PRIVILEGES_MODULE = {
  SURV: [...PRIVILEGES, 'PRESTATAIRE'],
  // RAMP sert les deux mêmes publics : l'autorité, et l'exploitant inspecté.
  RAMP: [...PRIVILEGES, 'PRESTATAIRE'],
};

// Rôles du portail concernés par la gestion des droits : les comptes humains
// de l'autorité. Un module qui ouvre le privilège « Prestataire » y ajoute les
// administrateurs de prestataire, seuls susceptibles de le recevoir ; les
// comptes prestataires simples tirent leurs accès de leur rattachement.
const ROLES_GERES = ['SUPERADMIN', 'ADMIN', 'AAC'];
const ROLES_GERES_MODULE = {
  SURV: [...ROLES_GERES, 'ADMIN_PRESTATAIRE'],
  RAMP: [...ROLES_GERES, 'ADMIN_PRESTATAIRE'],
};

// Les droits d'un super-administrateur ne se règlent que par un pair. Le rôle
// reste « géré » — il figure dans la liste, son privilège s'y lit — mais un
// ADMIN ne peut ni l'abaisser ni le relever. Jusqu'au 7 décembre 2026, il le
// pouvait (BPMN P5) ; la maîtrise d'ouvrage a tranché : bloquer.
const modifiablePar = (operateur, cible) => cible.role !== 'SUPERADMIN' || (operateur || {}).role === 'SUPERADMIN';

const privilegesDe = (moduleCode) => PRIVILEGES_MODULE[moduleCode] || PRIVILEGES;
const rolesGeresDe = (moduleCode) => ROLES_GERES_MODULE[moduleCode] || ROLES_GERES;

// ── Lire : synchrone, et pourquoi (ADR-002, étape B) ──
//
// `module_rights` vit en base, mais `getRights`, `can`, `effectivePrivilege` et
// `accesAuModule` restent synchrones : ce sont des prédicats, employés dans les
// chaînes de tableau des six modules. Ils lisent l'instantané que
// `src/instantane.js` tient en mémoire et que `requireAuth` rafraîchit une fois
// par requête.
const load = () => instantane.lire('module_rights');

// Privilège enregistré, tel qu'il est écrit. C'est ce que l'écran « Gestion
// des Droits » montre — il doit dire ce qui est posé, même sur un compte qui
// n'a pas accès au module. Les gardes de données passent par
// `effectivePrivilege` et `can`, qui tiennent compte de l'accès.
function getRights(moduleCode, username) {
  const rec = (load()[moduleCode] || {})[username];
  if (!rec) return { privilege: DEFAULT_PRIVILEGE, scopes: [], isDefault: true };
  return { privilege: rec.privilege, scopes: rec.scopes || [], isDefault: false, updatedAt: rec.updatedAt, updatedBy: rec.updatedBy };
}

// Écrire : atomique. Deux privilèges posés en même temps sur le même module —
// ce que fait l'amorçage de chaque module sur chaque super-administrateur — se
// perdraient l'un l'autre si l'on réécrivait la table entière.
async function setRights(moduleCode, username, value) {
  await instantane.modifier('module_rights', (tout) => {
    const parModule = { ...(tout[moduleCode] || {}) };
    if (value === null) delete parModule[username];
    else parModule[username] = value;
    return { ...tout, [moduleCode]: parModule };
  });
  return value;
}

// Domaine parent d'un secteur (le contexte ne fournit pas toujours le domaine)
function domaineOfSecteur(secteurId) {
  if (!secteurId) return '';
  const s = (referentiels.getAll().secteurs || []).find((x) => x.id === secteurId);
  return s ? s.domaine_id || '' : '';
}

// ── « Accès aux modules » : la première porte ──
// Le champ `user.modules` du portail dit à quels modules un compte a accès.
// Il ne commandait que les cartes du portail : les routes, elles, ne
// regardaient que le privilège, et un privilège resté d'un ancien rôle
// rouvrait un module qu'on croyait fermé. Il borne désormais l'accès réel.
//
// Deux exceptions, l'une par convention, l'autre par nécessité : un compte
// dont la liste n'a jamais été renseignée les garde tous — c'était l'état de
// l'application avant que ce champ n'existe ; et le super-administrateur, qui
// coche ces cases, ne peut pas s'enfermer dehors.
//
// **Une seule règle, lue partout.** Jusqu'au 8 décembre 2026, `/me`,
// `/my-access`, la liste des comptes, les évaluateurs et l'écriture des droits
// lisaient une liste absente comme « aucun module » : sur une installation
// neuve — dont les comptes d'amorçage n'ont pas de liste —, l'administrateur
// ouvrait PLAN, la barre lui disait qu'il n'y avait pas accès, et ses droits ne
// se réglaient pas (BPMN P5). Tous passent désormais par `ouvertA`.
const ouvertA = (u, moduleCode) => !!u
  && (u.role === 'SUPERADMIN' || !Array.isArray(u.modules) || u.modules.includes(moduleCode));

function accesAuModule(moduleCode, username) {
  return ouvertA(auth.findUser(username), moduleCode);
}

// Privilège effectif : la portée la plus spécifique l'emporte
// (domaine + secteur > secteur seul > domaine seul > privilège général).
// Le domaine manquant est déduit du secteur, sinon une portée par domaine
// resterait sans effet quand l'appelant ne transmet que le secteur.
function effectivePrivilege(moduleCode, username, domaineId, secteurId) {
  if (!accesAuModule(moduleCode, username)) return 'AUCUN';
  const r = getRights(moduleCode, username);
  const dom = domaineId || domaineOfSecteur(secteurId);
  if (!dom && !secteurId) return r.privilege;
  const scopes = r.scopes || [];
  if (secteurId) {
    const exact = scopes.find((s) => s.secteur_id === secteurId && (!s.domaine_id || !dom || s.domaine_id === dom));
    if (exact) return exact.privilege;
  }
  if (dom) {
    const byDom = scopes.find((s) => s.domaine_id === dom && !s.secteur_id);
    if (byDom) return byDom.privilege;
  }
  return r.privilege;
}

function can(moduleCode, username, privilege, domaineId, secteurId) {
  if (!accesAuModule(moduleCode, username)) return false;
  const eff = effectivePrivilege(moduleCode, username, domaineId, secteurId);
  if (eff === 'AUCUN') return false;
  const need = RANK.indexOf(privilege);
  const have = RANK.indexOf(eff);
  return have >= 0 && need >= 0 && have <= need;
}

// Portées domaine/secteur. Jusqu'au 7 décembre 2026, une ligne fautive était
// ôtée sans un mot — ou, pour un domaine inexistant, enregistrée telle quelle —
// et la réponse disait 200 : l'administrateur croyait avoir posé ce qu'il
// n'avait pas posé (BPMN P5). Chaque ligne fautive est désormais nommée, avec
// son rang dans la liste reçue et son motif ; rien n'est écrit tant qu'il en
// reste une.
function normalizeScopes(raw) {
  if (!Array.isArray(raw)) return { scopes: [], details: [] };
  const refs = referentiels.getAll();
  const domaines = new Set((refs.domaines || []).map((d) => d.id));
  const secteurs = new Map((refs.secteurs || []).map((x) => [x.id, x.domaine_id]));
  const scopes = [];
  const details = [];
  raw.forEach((brut, index) => {
    const s = {
      domaine_id: String((brut && brut.domaine_id) || '').trim(),
      secteur_id: String((brut && brut.secteur_id) || '').trim(),
      privilege: String((brut && brut.privilege) || '').toUpperCase(),
    };
    let motif = null;
    if (!s.domaine_id) motif = 'domaine_manquant';
    else if (!domaines.has(s.domaine_id)) motif = 'domaine_inconnu';
    else if (s.secteur_id && secteurs.get(s.secteur_id) !== s.domaine_id) motif = 'secteur_inconnu';
    else if (!SCOPE_PRIVILEGES.includes(s.privilege)) motif = 'privilege_inconnu';
    else if (scopes.some((x) => x.domaine_id === s.domaine_id && x.secteur_id === s.secteur_id)) motif = 'portee_en_double';
    if (motif) details.push({ index, motif });
    else scopes.push(s);
  });
  return { scopes, details };
}

// Portées du privilège « Prestataire » : la liste des prestataires dont le
// compte voit les données. Elle remplace les portées domaine/secteur, sans
// objet ici : une ligne qui ne porte qu'un domaine ou un secteur est écartée,
// non refusée. Un prestataire absent, inconnu ou en double est nommé, comme
// ci-dessus. Liste vide = aucun accès aux données du module.
function normalizeScopesPrestataire(raw) {
  if (!Array.isArray(raw)) return { scopes: [], details: [] };
  const connus = new Set((referentiels.getAll().prestataires || []).map((p) => p.id));
  const scopes = [];
  const details = [];
  raw.forEach((brut, index) => {
    const objet = brut && typeof brut === 'object';
    const id = String((objet ? brut.prestataire_id : brut) || '').trim();
    if (!id && objet && (brut.domaine_id || brut.secteur_id)) return;
    let motif = null;
    if (!id) motif = 'prestataire_manquant';
    else if (!connus.has(id)) motif = 'prestataire_inconnu';
    else if (scopes.some((x) => x.prestataire_id === id)) motif = 'portee_en_double';
    if (motif) details.push({ index, motif });
    else scopes.push({ prestataire_id: id });
  });
  return { scopes, details };
}

// Prestataires accessibles à un compte au titre du privilège « Prestataire ».
function prestatairesDuScope(moduleCode, username) {
  const r = getRights(moduleCode, username);
  if (r.privilege !== 'PRESTATAIRE') return [];
  return (r.scopes || []).map((s) => s.prestataire_id).filter(Boolean);
}

async function register(app, deps) {
  const { requireAuth, requireRole, auth, loadConfig, audit } = deps;
  const R = '/api/m/droits';
  const canManage = requireRole('SUPERADMIN', 'ADMIN');

  // La gestion des droits est l'affaire de l'Autorité : régler qui peut quoi
  // dans un module n'appartient pas à l'organisme surveillé. Le contexte
  // lui-même le lui refuse, faute de quoi l'écran s'ouvrirait sur une page
  // vide plutôt que sur un refus clair.
  const ROLES_ORGANISME = ['PRESTATAIRE', 'ADMIN_PRESTATAIRE'];
  const refuserOrganisme = (req, res, next) => (ROLES_ORGANISME.includes((req.user || {}).role)
    ? res.status(403).json({ error: 'reserve_autorite' }) : next());

  // `module` permet d'obtenir la liste de privilèges propre au module géré.
  app.get(`${R}/context`, requireAuth, refuserOrganisme, (req, res) => {
    const cfg = loadConfig();
    res.json({
      user: auth.publicUser(req.user),
      aac: instances.aac(req.user, loadConfig),
      instance: cfg.instance,
      privileges: privilegesDe(String(req.query.module || '').toUpperCase()),
      scopePrivileges: SCOPE_PRIVILEGES,
      defaultPrivilege: DEFAULT_PRIVILEGE,
      auditActions: moduleAudit.ACTIONS,
    });
  });

  // ── Journal d'audit du module (inaltérable) ──
  app.get(`${R}/:module/audit`, requireAuth, canManage, asynchrone(async (req, res) => {
    const code = req.params.module.toUpperCase();
    const { user, action, from, to, q, limit } = req.query;
    const ql = (q || '').toLowerCase();
    let rows = (await moduleAudit.list(code)).slice().reverse();
    if (user) rows = rows.filter((e) => e.user === user);
    if (action) rows = rows.filter((e) => e.action === action);
    if (from) rows = rows.filter((e) => e.ts >= from);
    if (to) rows = rows.filter((e) => e.ts <= to + 'T23:59:59.999Z');
    if (ql) {
      rows = rows.filter((e) =>
        [e.user, e.actionLabel, e.objet, e.ref, JSON.stringify(e.details)].join(' ').toLowerCase().includes(ql)
      );
    }
    const total = rows.length;
    const n = Math.min(parseInt(limit, 10) || 500, 2000);
    res.json({ total, entries: rows.slice(0, n), integrity: await moduleAudit.verifyChain(code) });
  }));

  app.get(`${R}/:module/audit/verify`, requireAuth, canManage, asynchrone(async (req, res) => {
    res.json(await moduleAudit.verifyChain(req.params.module.toUpperCase()));
  }));

  // Privilège de l'utilisateur courant (lisible par tous : affiché en barre supérieure)
  app.get(`${R}/:module/me`, requireAuth, (req, res) => {
    const code = req.params.module.toUpperCase();
    const hasModule = ouvertA(req.user, code);
    if (!hasModule) return res.json({ module: code, hasAccess: false, privilege: '', scopes: [] });
    const r = getRights(code, req.user.username);
    res.json({ module: code, hasAccess: true, ...r });
  });

  // Évaluateurs éligibles : utilisateurs du module dont le privilège effectif
  // sur le domaine/secteur visé est Contributeur, Validateur ou Gestionnaire.
  // Les SuperAdmin du portail sont exclus (compte technique, pas évaluateur).
  app.get(`${R}/:module/evaluateurs`, requireAuth, (req, res) => {
    const code = req.params.module.toUpperCase();
    const { domaine_id: dom, secteur_id: sec } = req.query;
    const list = auth
      .getUsers()
      .filter((u) => u.active !== false)
      .filter((u) => u.role !== 'SUPERADMIN')
      .filter((u) => ouvertA(u, code))
      .map((u) => ({ u, priv: effectivePrivilege(code, u.username, dom || '', sec || '') }))
      .filter(({ priv }) => ['GESTIONNAIRE', 'VALIDATEUR', 'CONTRIBUTEUR'].includes(priv))
      .map(({ u, priv }) => ({
        id: u.username,
        username: u.username,
        nom: u.nom || '',
        prenom: u.prenom || '',
        fullName: u.fullName || u.username,
        email: u.email || u.username,
        role: u.role,
        privilege: priv,
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
    res.json(list);
  });

  // Accès de l'utilisateur courant, secteur par secteur : base des règles
  // d'affichage et de création côté module.
  app.get(`${R}/:module/my-access`, requireAuth, (req, res) => {
    const code = req.params.module.toUpperCase();
    const hasModule = ouvertA(req.user, code);
    if (!hasModule) return res.json({ hasAccess: false, privilege: '', secteurs: {} });
    const base = getRights(code, req.user.username);
    const secteurs = {};
    for (const s of referentiels.getAll().secteurs || []) {
      secteurs[s.id] = effectivePrivilege(code, req.user.username, s.domaine_id || '', s.id);
    }
    res.json({ hasAccess: true, privilege: base.privilege, isDefault: base.isDefault, secteurs });
  });

  app.get(`${R}/refs`, requireAuth, canManage, (req, res) => {
    const refs = referentiels.getAll();
    res.json({
      domaines: refs.domaines || [],
      secteurs: refs.secteurs || [],
      // Portées du privilège « Prestataire »
      prestataires: (refs.prestataires || [])
        .map((p) => ({ id: p.id, nom: p.nom, trigramme: p.trigramme, secteur_id: p.secteur_id || '' }))
        .sort((a, b) => String(a.nom).localeCompare(String(b.nom))),
    });
  });

  // Utilisateurs ayant le module dans « Accès aux modules »
  app.get(`${R}/:module/users`, requireAuth, canManage, (req, res) => {
    const code = req.params.module.toUpperCase();
    // Une AAC règle les droits de ses propres comptes : la liste suit
    // l'instance regardée, comme celle du portail.
    const users = instances
      .filtrer(auth.getUsers(), instances.courante(req.user, loadConfig), loadConfig)
      .filter((u) => rolesGeresDe(code).includes(u.role))
      .filter((u) => ouvertA(u, code))
      .map((u) => {
        const r = getRights(code, u.username);
        return {
          username: u.username,
          nom: u.nom || '',
          prenom: u.prenom || '',
          fullName: u.fullName || u.username,
          email: u.email || u.username,
          role: u.role,
          active: u.active !== false,
          prestataire_id: u.prestataire_id || '',
          privilege: r.privilege,
          scopes: r.scopes,
          isDefault: r.isDefault,
          updatedAt: r.updatedAt || null,
          updatedBy: r.updatedBy || null,
          // L'écran n'offre pas ce que le serveur refuserait.
          modifiable: modifiablePar(req.user, u),
        };
      });
    res.json(users);
  });

  app.put(`${R}/:module/users/:username`, requireAuth, canManage, asynchrone(async (req, res) => {
    const code = req.params.module.toUpperCase();
    const username = req.params.username;
    // Même filtre d'instance que la liste : un compte d'une autre AAC n'existe
    // pas pour celui qui règle les droits. Jusqu'au 6 décembre 2026, l'écriture
    // ne filtrait pas — un ADMIN qui connaissait l'identifiant d'un compte d'une
    // autre instance pouvait lui poser un privilège (BPMN P5). La réponse est
    // celle d'un compte inconnu : elle ne dit pas que le compte existe ailleurs.
    const target = instances
      .filtrer(auth.getUsers(), instances.courante(req.user, loadConfig), loadConfig)
      .find((u) => u.username === username);
    if (!target) return res.status(404).json({ error: 'unknown_user' });
    if (!modifiablePar(req.user, target)) return res.status(403).json({ error: 'superadmin_reserve' });
    if (!ouvertA(target, code)) {
      return res.status(400).json({ error: 'no_module_access' });
    }
    // Même population que la liste : on ne règle pas les droits d'un compte
    // qui n'y figure pas.
    if (!rolesGeresDe(code).includes(target.role)) {
      return res.status(400).json({ error: 'role_hors_perimetre' });
    }

    const privilege = String((req.body || {}).privilege || DEFAULT_PRIVILEGE).toUpperCase();
    if (!privilegesDe(code).includes(privilege)) return res.status(400).json({ error: 'unknown_privilege' });

    // En mode prestataire, la portée désigne les prestataires accessibles ;
    // les portées domaine/secteur n'ont pas de sens et sont écartées.
    const { scopes, details } = privilege === 'PRESTATAIRE'
      ? normalizeScopesPrestataire((req.body || {}).scopes)
      : normalizeScopes((req.body || {}).scopes);
    if (details.length) return res.status(400).json({ error: 'portee_invalide', details });

    // Un droit ne vaut que journalisé. L'écriture précède l'inscription au
    // journal du socle ; si l'inscription échoue (disque plein, fichier protégé,
    // base injoignable), l'enregistrement d'avant est rétabli et la réponse le
    // dit. Jusqu'au 8 décembre 2026, la réponse partait en 500 mais le droit
    // restait posé, sans aucune trace — le journal du module ne s'inscrit, lui,
    // que sur un succès (BPMN P3, P5).
    //
    // Compensation, non transaction : une autre écriture du même compte, dans
    // le même module et dans le même instant, serait recouverte par le
    // rétablissement. Le cas suppose deux administrateurs sur le même compte au
    // moment précis où le journal tombe ; il est accepté, et écrit ici.
    const avant = (load()[code] || {})[username] || null;
    const poserJournalise = async (valeur, action, details) => {
      await setRights(code, username, valeur);
      try {
        await audit.log(req.user.username, action, details);
        return true;
      } catch (e) {
        await setRights(code, username, avant);
        trace.erreur('droits rétablis : journal du socle non inscrit', {
          module: code, cible: username, utilisateur: req.user.username, detail: e.message,
        });
        res.status(503).json({ error: 'journal_indisponible' });
        return false;
      }
    };

    // Défaut (Lecteur sans portée particulière) : aucun enregistrement à conserver
    if (privilege === DEFAULT_PRIVILEGE && !scopes.length) {
      if (!await poserJournalise(null, 'DROITS_MODULE_DEFAUT', { module: code, cible: username })) return undefined;
      return res.json({ ok: true, privilege: DEFAULT_PRIVILEGE, scopes: [], isDefault: true });
    }

    const value = { privilege, scopes, updatedAt: new Date().toISOString(), updatedBy: req.user.username };
    if (!await poserJournalise(value, 'DROITS_MODULE_MODIFIES', { module: code, cible: username, privilege, scopes })) {
      return undefined;
    }
    return res.json({ ok: true, ...value, isDefault: false });
  }));

  return { can, getRights, effectivePrivilege };
}

module.exports = {
  accesAuModule,
  register, can, getRights, setRights, effectivePrivilege, prestatairesDuScope
  };
