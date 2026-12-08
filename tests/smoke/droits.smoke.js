// Fumée — module « Gestion des Droits » : contexte, privilèges, portées,
// évaluateurs éligibles et intégrité du journal d'audit du module.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { demarrer, verifier, horsPortee, bilan } = require('./harness');

module.exports = async function droitsSmoke(port) {
  console.log('\n── Module DROITS — Gestion des Droits ──');
  const srv = await demarrer({ port });
  try {
    await srv.connexion();

    const ctx = await srv.appel('/api/m/droits/context');
    verifier('contexte du module', ctx.statut === 200);

    const refs = await srv.appel('/api/m/droits/refs');
    verifier('référentiels de portée (domaines / secteurs)',
      refs.statut === 200 && Array.isArray(refs.corps.domaines) && Array.isArray(refs.corps.secteurs));

    const users = await srv.appel('/api/m/droits/PLAN/users');
    verifier('privilèges par utilisateur', users.statut === 200 && Array.isArray(users.corps));
    verifier('privilège par défaut Lecteur',
      (users.corps || []).every((u) => ['GESTIONNAIRE', 'VALIDATEUR', 'CONTRIBUTEUR', 'LECTEUR'].includes(u.privilege)));

    const evaluateurs = await srv.appel('/api/m/droits/PLAN/evaluateurs');
    verifier('évaluateurs éligibles listés', evaluateurs.statut === 200 && Array.isArray(evaluateurs.corps));
    verifier('les SUPERADMIN sont exclus des évaluateurs',
      (evaluateurs.corps || []).every((u) => u.role !== 'SUPERADMIN'));

    // L'espace PLAN ne concerne que les comptes de l'autorité.
    verifier('espace PLAN limité aux comptes de l’autorité',
      (users.corps || []).length > 0
      && (users.corps || []).every((u) => ['SUPERADMIN', 'ADMIN', 'AAC'].includes(u.role)),
      [...new Set((users.corps || []).map((u) => u.role))].join(', '));

    // L'espace SURV y ajoute les administrateurs de prestataire, seuls
    // susceptibles de recevoir le privilège « Prestataire ».
    const usersSurv = (await srv.appel('/api/m/droits/SURV/users')).corps || [];
    verifier('espace SURV ouvert aux administrateurs de prestataire',
      usersSurv.some((u) => u.role === 'ADMIN_PRESTATAIRE')
      && usersSurv.every((u) => ['SUPERADMIN', 'ADMIN', 'ADMIN_PRESTATAIRE', 'AAC'].includes(u.role)),
      [...new Set(usersSurv.map((u) => u.role))].join(', '));

    // Un administrateur de prestataire n'a pas de droits à régler sur PLAN,
    // même s'il dispose du module.
    const horsPlan = usersSurv.find((u) => u.role === 'ADMIN_PRESTATAIRE');
    if (horsPlan) {
      verifier('administrateur de prestataire absent de l’espace PLAN',
        !(users.corps || []).some((u) => u.username === horsPlan.username));
      verifier('droits PLAN refusés à un rôle hors périmètre',
        (await srv.appel(`/api/m/droits/PLAN/users/${encodeURIComponent(horsPlan.username)}`, {
          method: 'PUT', body: JSON.stringify({ privilege: 'CONTRIBUTEUR', scopes: [] }),
        })).statut === 400);
    }

    // ── Privilège « Prestataire », propre à l'espace SURV ──
    const ctxPlan = await srv.appel('/api/m/droits/context?module=PLAN');
    verifier('privilège Prestataire absent de l’espace PLAN',
      !(ctxPlan.corps.privileges || []).includes('PRESTATAIRE'));
    const ctxSurv = await srv.appel('/api/m/droits/context?module=SURV');
    verifier('privilège Prestataire offert dans l’espace SURV',
      (ctxSurv.corps.privileges || []).includes('PRESTATAIRE'));

    verifier('prestataires proposés comme portées', Array.isArray(refs.corps.prestataires)
      && refs.corps.prestataires.length > 0);

    const cible = (await srv.appel('/api/m/droits/SURV/users')).corps
      .find((u) => u.role === 'ADMIN_PRESTATAIRE');
    verifier('un administrateur de prestataire figure dans l’espace SURV', !!cible);
    if (cible) {
      const url = `/api/m/droits/SURV/users/${encodeURIComponent(cible.username)}`;
      const deux = refs.corps.prestataires.slice(0, 2).map((p) => ({ prestataire_id: p.id }));

      // La portée du privilège Prestataire désigne les prestataires accessibles.
      const pose = await srv.appel(url, {
        method: 'PUT', body: JSON.stringify({ privilege: 'PRESTATAIRE', scopes: deux }),
      });
      verifier('plusieurs prestataires attribuables en portée',
        pose.statut === 200 && pose.corps.privilege === 'PRESTATAIRE'
        && pose.corps.scopes.length === deux.length
        && pose.corps.scopes.every((s) => s.prestataire_id && !s.domaine_id));

      // Les portées domaine/secteur n'ont pas cours en mode prestataire.
      const melange = await srv.appel(url, {
        method: 'PUT',
        body: JSON.stringify({
          privilege: 'PRESTATAIRE',
          scopes: [...deux, { domaine_id: (refs.corps.domaines[0] || {}).id, privilege: 'GESTIONNAIRE' }],
        }),
      });
      verifier('portées domaine/secteur écartées en mode prestataire',
        melange.statut === 200 && melange.corps.scopes.length === deux.length);

      // Portée vide : le compte n'accède à aucune donnée du module.
      const vide = await srv.appel(url, {
        method: 'PUT', body: JSON.stringify({ privilege: 'PRESTATAIRE', scopes: [] }),
      });
      verifier('aucun prestataire retenu : privilège conservé sans portée',
        vide.statut === 200 && vide.corps.privilege === 'PRESTATAIRE' && vide.corps.scopes.length === 0);

      verifier('privilège Prestataire refusé dans l’espace PLAN',
        (await srv.appel(`/api/m/droits/PLAN/users/${encodeURIComponent(cible.username)}`, {
          method: 'PUT', body: JSON.stringify({ privilege: 'PRESTATAIRE', scopes: [] }),
        })).statut === 400);
    }

    await droitsHorsInstance(srv);
    await droitsDuSuperAdministrateur(srv);
    await porteesInvalides(srv, refs.corps);
    await droitsDansLaChaineDuModule(srv);
    await droitsSansJournal(srv);

    const journal = await srv.appel('/api/m/droits/PLAN/audit');
    verifier('journal d’audit du module', journal.statut === 200);

    const verif = await srv.appel('/api/m/droits/PLAN/audit/verify');
    verifier('chaîne d’audit intègre', verif.statut === 200 && verif.corps.valid === true,
      JSON.stringify(verif.corps).slice(0, 120));
  } finally {
    srv.arreter();
  }
  await installationNeuve(port);
  return bilan('Module DROITS');
};

// ── Un droit se journalise dans la chaîne du module qu'il règle ──
//
// Le manifeste de DROITS déclare `auditModule: "PLAN"` : jusqu'au 8 décembre
// 2026, toute écriture sous `/api/m/droits/…` s'inscrivait dans la chaîne de
// PLAN, quel que soit le module réglé (BPMN P5). Le journal de SURV, tel que
// l'écran des droits l'affiche, ne disait donc pas qui avait changé les droits
// de SURV. Les entrées passées restent où elles sont — une chaîne scellée ne se
// réécrit pas ; les nouvelles vont à la chaîne du module réglé.
async function droitsDansLaChaineDuModule(srv) {
  const cible = ((await srv.appel('/api/m/droits/SURV/users')).corps || [])
    .find((u) => u.role === 'AAC' && u.modifiable !== false);
  if (!cible) {
    verifier('chaîne du module : un compte AAC figure dans l’espace SURV', false);
    return;
  }
  const url = `/api/m/droits/SURV/users/${encodeURIComponent(cible.username)}`;
  const compter = async (code) => ((await srv.appel(`/api/m/droits/${code}/audit?limit=2000`)).corps.entries || [])
    .filter((e) => e.action === 'DROITS' && ((e.details || {}).url || '') === url).length;
  const survAvant = await compter('SURV');
  const planAvant = await compter('PLAN');
  const pose = await srv.appel(url, { method: 'PUT', body: JSON.stringify({ privilege: 'VALIDATEUR', scopes: [] }) });
  // L'inscription suit la réponse (`res.on('finish')`) : on lui laisse le temps.
  let survApres = survAvant;
  for (let i = 0; i < 20 && survApres === survAvant; i += 1) {
    await new Promise((r) => { setTimeout(r, 100); });
    survApres = await compter('SURV');
  }
  const planApres = await compter('PLAN');
  verifier('chaîne du module : un droit SURV s’inscrit dans la chaîne de SURV, non dans celle de PLAN',
    pose.statut === 200 && survApres === survAvant + 1 && planApres === planAvant,
    `PUT ${pose.statut} · SURV ${survAvant}→${survApres} · PLAN ${planAvant}→${planApres}`);
  const verif = await srv.appel('/api/m/droits/SURV/audit/verify');
  verifier('chaîne du module : la chaîne de SURV reste intègre', verif.statut === 200 && verif.corps.valid === true,
    JSON.stringify(verif.corps).slice(0, 120));
}

// ── Un droit dont le journal n'a pu s'inscrire n'est pas posé ──
//
// Le `PUT` des droits écrivait le privilège, **puis** l'inscrivait au journal du
// socle. Si l'inscription échouait (disque plein, fichier protégé, base
// injoignable), la réponse partait en 500, mais le privilège restait posé — et
// sans aucune trace : le journal du module, lui, ne s'inscrit que sur un
// succès (BPMN P3, P5). Un droit accordé sans que le registre le dise, c'est
// précisément ce que le registre doit rendre impossible.
//
// Mesuré en rendant le journal du socle non inscriptible le temps d'un `PUT`.
async function droitsSansJournal(srv) {
  if (!srv.local) {
    horsPortee('journal indisponible : le droit n’est pas posé', 'le journal ne se protège que sur un serveur local');
    return;
  }
  const cible = ((await srv.appel('/api/m/droits/SURV/users')).corps || [])
    .find((u) => u.role === 'AAC' && u.modifiable !== false);
  const fichier = srv.cheminDonnees('audit.jsonl');
  if (!cible || !fs.existsSync(fichier)) {
    verifier('journal indisponible : un compte AAC et un journal du socle à protéger', false,
      `cible ${!!cible} · journal ${fs.existsSync(fichier)}`);
    return;
  }
  const lire = async () => (((await srv.appel('/api/m/droits/SURV/users')).corps || [])
    .find((u) => u.username === cible.username) || {}).privilege;
  const avant = await lire();
  const nouveau = avant === 'GESTIONNAIRE' ? 'CONTRIBUTEUR' : 'GESTIONNAIRE';
  fs.chmodSync(fichier, 0o444);
  let pose;
  try {
    pose = await srv.appel(`/api/m/droits/SURV/users/${encodeURIComponent(cible.username)}`, {
      method: 'PUT', body: JSON.stringify({ privilege: nouveau, scopes: [] }),
    });
  } finally {
    fs.chmodSync(fichier, 0o644);
  }
  const apres = await lire();
  verifier('journal indisponible : le PUT échoue et le privilège reste celui d’avant',
    pose.statut >= 500 && apres === avant,
    `PUT ${pose.statut} ${JSON.stringify(pose.corps).slice(0, 60)} · ${avant} → ${apres}`);
  verifier('journal indisponible : la réponse dit pourquoi',
    (pose.corps || {}).error === 'journal_indisponible', JSON.stringify(pose.corps).slice(0, 80));
  // Le journal rendu, le même geste aboutit.
  const reprise = await srv.appel(`/api/m/droits/SURV/users/${encodeURIComponent(cible.username)}`, {
    method: 'PUT', body: JSON.stringify({ privilege: nouveau, scopes: [] }),
  });
  verifier('journal rendu : le même PUT aboutit', reprise.statut === 200 && (await lire()) === nouveau,
    `PUT ${reprise.statut}`);
}

// ── Un administrateur d'AAC ne règle que les droits des comptes de son instance ──
//
// La liste filtrait déjà par instance ; l'écriture, non : jusqu'au 6 décembre
// 2026, un ADMIN qui connaissait l'identifiant d'un compte d'une autre AAC
// pouvait lui attribuer un privilège — relevé par la modélisation BPMN (P5).
async function droitsHorsInstance(srv) {
  const NOM = 'Essai-Droits';
  const AGENT = 'agent.droits@essai.bj';
  await srv.appel('/api/instances', { method: 'POST', body: JSON.stringify({ nom: NOM }) });
  const cree = await srv.appel('/api/users', {
    method: 'POST',
    body: JSON.stringify({ email: AGENT, nom: 'ESSAI', prenom: 'Droits', role: 'AAC', modules: ['PLAN'], instance: NOM }),
  });
  const url = `/api/m/droits/PLAN/users/${encodeURIComponent(AGENT)}`;
  const corps = JSON.stringify({ privilege: 'CONTRIBUTEUR', scopes: [] });

  // Témoin : le super-administrateur régional règle ce compte une fois
  // l'instance prise en barre supérieure — il n'agit, comme la liste le
  // montre, que sur l'instance qu'il tient.
  const avant = ((await srv.appel('/api/instance')).corps || {}).courante || '';
  const prise = await srv.appel('/api/instance', { method: 'PUT', body: JSON.stringify({ instance: NOM }) });
  const parLeRegional = await srv.appel(url, { method: 'PUT', body: corps });
  await srv.appel('/api/instance', { method: 'PUT', body: JSON.stringify({ instance: avant }) });
  verifier('droits hors instance : le super-administrateur régional règle le compte depuis son instance',
    cree.statut === 200 && prise.statut === 200 && parLeRegional.statut === 200,
    `${cree.statut} ${prise.statut} ${parLeRegional.statut} ${JSON.stringify(parLeRegional.corps).slice(0, 100)}`);

  const jeton = srv.session();
  try {
    await srv.connexion('admin@anac.bj');
    const liste = (await srv.appel('/api/m/droits/PLAN/users')).corps || [];
    verifier('droits hors instance : le compte d’une autre AAC est absent de la liste de l’ADMIN',
      Array.isArray(liste) && !liste.some((u) => u.username === AGENT));
    const r = await srv.appel(url, { method: 'PUT', body: JSON.stringify({ privilege: 'GESTIONNAIRE', scopes: [] }) });
    verifier('droits hors instance : l’ADMIN ne peut pas les régler (404, comme un compte inconnu)',
      r.statut === 404 && r.corps.error === 'unknown_user', `${r.statut} ${JSON.stringify(r.corps).slice(0, 120)}`);
  } finally {
    srv.session(jeton);
  }

  // Le régional ne voit la liste que de l'instance qu'il a choisie : on lit
  // le magasin lui-même.
  if (!srv.local) {
    horsPortee('droits hors instance : le privilège du compte est resté celui du régional',
      'le magasin des droits ne se lit que d’un serveur local');
    return;
  }
  const apres = ((await srv.donnees('module_rights') || {}).PLAN || {})[AGENT];
  verifier('droits hors instance : le privilège du compte est resté celui du régional',
    !!apres && apres.privilege === 'CONTRIBUTEUR', JSON.stringify(apres || {}).slice(0, 120));
}

// ── Les droits d'un super-administrateur ne se règlent que par un pair ──
//
// SUPERADMIN est un rôle « géré » : il figure dans la liste, et jusqu'au
// 7 décembre 2026 un ADMIN pouvait abaisser ou relever son privilège — relevé
// par la modélisation BPMN (P5), tranché par la maîtrise d'ouvrage : bloquer.
async function droitsDuSuperAdministrateur(srv) {
  const SA = 'superadmin@anac.bj';
  const url = `/api/m/droits/PLAN/users/${encodeURIComponent(SA)}`;
  const lirePrivilege = async () => ((await srv.appel('/api/m/droits/PLAN/users')).corps || [])
    .find((u) => u.username === SA);
  const avant = await lirePrivilege();
  verifier('droits du super-administrateur : il figure dans la liste, modifiable par un pair',
    !!avant && avant.modifiable === true, JSON.stringify(avant || {}).slice(0, 160));

  const jeton = srv.session();
  let vuParAdmin;
  let r;
  try {
    await srv.connexion('admin@anac.bj');
    vuParAdmin = await lirePrivilege();
    r = await srv.appel(url, { method: 'PUT', body: JSON.stringify({ privilege: 'LECTEUR', scopes: [] }) });
  } finally {
    srv.session(jeton);
  }
  verifier('droits du super-administrateur : l’ADMIN le voit, sans pouvoir le modifier',
    !!vuParAdmin && vuParAdmin.modifiable === false, JSON.stringify(vuParAdmin || {}).slice(0, 160));
  verifier('droits du super-administrateur : l’ADMIN est refusé (403 superadmin_reserve)',
    !!r && r.statut === 403 && r.corps.error === 'superadmin_reserve',
    `${r && r.statut} ${JSON.stringify((r || {}).corps).slice(0, 160)}`);

  const apres = await lirePrivilege();
  verifier('droits du super-administrateur : son privilège est inchangé',
    !!avant && !!apres && apres.privilege === avant.privilege
    && JSON.stringify(apres.scopes) === JSON.stringify(avant.scopes),
    `${(avant || {}).privilege} → ${(apres || {}).privilege}`);
}

// ── Une portée invalide est refusée, et la réponse dit laquelle ──
//
// Jusqu'au 7 décembre 2026, le serveur ôtait sans un mot une portée sur un
// domaine ou un secteur inconnu, un secteur hors de son domaine, un privilège
// inconnu ou un doublon, et répondait 200 — l'administrateur croyait avoir
// posé ce qu'il n'avait pas posé (BPMN P5). Seules les portées domaine/secteur
// envoyées avec le privilège Prestataire restent écartées : elles n'y ont pas
// de sens, et le contrôle plus haut le garde.
async function porteesInvalides(srv, refs) {
  const domaines = refs.domaines || [];
  const secteurs = refs.secteurs || [];
  const d0 = (domaines[0] || {}).id;
  const s0 = secteurs.find((s) => s.domaine_id === d0);
  const ailleurs = secteurs.find((s) => s.domaine_id !== d0);
  const d1 = (domaines.find((d) => d.id !== d0) || {}).id;
  const cible = ((await srv.appel('/api/m/droits/PLAN/users')).corps || [])
    .find((u) => u.role === 'AAC' && u.modifiable !== false);
  if (!d0 || !s0 || !ailleurs || !d1 || !cible) {
    verifier('portées invalides : référentiels et compte d’essai disponibles', false,
      `${d0} ${!!s0} ${!!ailleurs} ${d1} ${!!cible}`);
    return;
  }
  const url = `/api/m/droits/PLAN/users/${encodeURIComponent(cible.username)}`;
  const poser = (scopes, privilege = 'CONTRIBUTEUR') => srv.appel(url, {
    method: 'PUT', body: JSON.stringify({ privilege, scopes }),
  });

  const temoin = await poser([{ domaine_id: d0, secteur_id: s0.id, privilege: 'GESTIONNAIRE' }]);
  verifier('portées invalides : témoin — une portée valide est posée',
    temoin.statut === 200 && (temoin.corps.scopes || []).length === 1,
    `${temoin.statut} ${JSON.stringify(temoin.corps).slice(0, 120)}`);

  const r = await poser([
    { domaine_id: d0, privilege: 'GESTIONNAIRE' },
    { domaine_id: 'domaine-inexistant', privilege: 'LECTEUR' },
    { domaine_id: d0, secteur_id: ailleurs.id, privilege: 'LECTEUR' },
    { domaine_id: d1, privilege: 'MAITRE' },
    { secteur_id: s0.id, privilege: 'LECTEUR' },
    { domaine_id: d0, privilege: 'LECTEUR' },
  ]);
  const attendu = [
    { index: 1, motif: 'domaine_inconnu' },
    { index: 2, motif: 'secteur_inconnu' },
    { index: 3, motif: 'privilege_inconnu' },
    { index: 4, motif: 'domaine_manquant' },
    { index: 5, motif: 'portee_en_double' },
  ];
  verifier('portées invalides : refus 400 portee_invalide, chaque ligne fautive nommée avec son motif',
    r.statut === 400 && r.corps.error === 'portee_invalide'
    && JSON.stringify(r.corps.details) === JSON.stringify(attendu),
    `${r.statut} ${JSON.stringify(r.corps).slice(0, 200)}`);

  const apres = ((await srv.appel('/api/m/droits/PLAN/users')).corps || [])
    .find((u) => u.username === cible.username);
  verifier('portées invalides : rien n’est écrit, les portées du témoin restent',
    !!apres && apres.privilege === 'CONTRIBUTEUR'
    && JSON.stringify(apres.scopes) === JSON.stringify(temoin.corps.scopes),
    JSON.stringify(apres || {}).slice(0, 160));

  // Mode prestataire : un prestataire inconnu, absent ou en double.
  const presta = ((await srv.appel('/api/m/droits/SURV/users')).corps || [])
    .find((u) => u.role === 'ADMIN_PRESTATAIRE');
  const connu = ((refs.prestataires || [])[0] || {}).id;
  if (!presta || !connu) {
    verifier('portées invalides : compte de prestataire et prestataire d’essai disponibles', false);
    return;
  }
  const rp = await srv.appel(`/api/m/droits/SURV/users/${encodeURIComponent(presta.username)}`, {
    method: 'PUT',
    body: JSON.stringify({
      privilege: 'PRESTATAIRE',
      scopes: [{ prestataire_id: connu }, { prestataire_id: 'prestataire-inexistant' }, { prestataire_id: connu }, {}],
    }),
  });
  verifier('portées invalides : en mode prestataire, inconnu, en double et manquant sont nommés',
    rp.statut === 400 && rp.corps.error === 'portee_invalide'
    && JSON.stringify(rp.corps.details) === JSON.stringify([
      { index: 1, motif: 'prestataire_inconnu' },
      { index: 2, motif: 'portee_en_double' },
      { index: 3, motif: 'prestataire_manquant' },
    ]),
    `${rp.statut} ${JSON.stringify(rp.corps).slice(0, 200)}`);
}

// ── Sur une installation neuve, les lectures de l'accès disent la même chose ──
//
// Les comptes créés par l'amorçage n'ont **pas** de liste de modules : seuls les
// comptes ouverts ensuite en reçoivent une. Le jeu d'essai, lui, en donne une à
// chacun — d'où un écart que rien ne montrait (BPMN P5) : `can()` et l'accueil
// du portail lisent une liste absente comme « tous les modules », tandis que
// `/me`, `/my-access` et la gestion des droits la lisaient comme « aucun ».
// Mesuré le 8 décembre 2026 : sur une installation neuve, l'administrateur
// ouvrait PLAN, et la barre du module lui disait qu'il n'y avait pas accès ;
// la gestion des droits ne le listait pas et refusait de régler ses droits.
//
// Une seule règle désormais, `accesAuModule` : une liste jamais renseignée
// ouvre tout, et le super-administrateur, qui coche ces cases, a toujours accès.
async function installationNeuve(port) {
  const vide = fs.mkdtempSync(path.join(os.tmpdir(), 'oasis-neuve-'));
  const avant = process.env.OASIS_SMOKE_DATA;
  process.env.OASIS_SMOKE_DATA = vide;
  let srv;
  try {
    srv = await demarrer({ port });
  } finally {
    if (avant === undefined) delete process.env.OASIS_SMOKE_DATA;
    else process.env.OASIS_SMOKE_DATA = avant;
    fs.rmSync(vide, { recursive: true, force: true });
  }
  if (!srv.local) {
    horsPortee('installation neuve : les lectures de l’accès concordent', 'un jeu vierge ne se monte que localement');
    srv.arreter();
    return;
  }
  const ADMIN = 'admin@anac.bj';
  const NOUVEAU = 'Essai-Neuve-2026!Adm';
  try {
    // L'administrateur d'amorçage doit changer son mot de passe d'abord.
    await srv.connexion(ADMIN);
    const change = await srv.appel('/api/change-password', {
      method: 'POST', body: JSON.stringify({ oldPassword: 'Aerosup@2026!Uemoa', newPassword: NOUVEAU }),
    });
    const sansListe = !Array.isArray(((await srv.appel('/api/me')).corps.user || {}).modules);
    verifier('installation neuve : l’administrateur d’amorçage n’a pas de liste de modules',
      change.statut === 200 && sansListe, `${change.statut} sans liste ${sansListe}`);

    const ouvre = await srv.appel('/api/m/planification/context');
    const me = await srv.appel('/api/m/droits/PLAN/me');
    const acces = await srv.appel('/api/m/droits/PLAN/my-access');
    verifier('installation neuve : PLAN s’ouvre, et /me et /my-access disent qu’il y a accès',
      ouvre.statut === 200 && me.corps.hasAccess === true && acces.corps.hasAccess === true,
      `context ${ouvre.statut} · me ${JSON.stringify(me.corps).slice(0, 60)} · my-access ${JSON.stringify(acces.corps).slice(0, 40)}`);

    // Le super-administrateur règle les droits de l'administrateur.
    await srv.connexion();
    const liste = (await srv.appel('/api/m/droits/PLAN/users')).corps || [];
    const regle = await srv.appel(`/api/m/droits/PLAN/users/${encodeURIComponent(ADMIN)}`, {
      method: 'PUT', body: JSON.stringify({ privilege: 'CONTRIBUTEUR', scopes: [] }),
    });
    verifier('installation neuve : la gestion des droits liste l’administrateur et règle ses droits',
      Array.isArray(liste) && liste.some((u) => u.username === ADMIN) && regle.statut === 200,
      `listé ${Array.isArray(liste) && liste.some((u) => u.username === ADMIN)} · PUT ${regle.statut} ${JSON.stringify(regle.corps).slice(0, 80)}`);
  } finally {
    srv.arreter();
  }
}
