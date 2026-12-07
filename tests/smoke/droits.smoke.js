// Fumée — module « Gestion des Droits » : contexte, privilèges, portées,
// évaluateurs éligibles et intégrité du journal d'audit du module.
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

    const journal = await srv.appel('/api/m/droits/PLAN/audit');
    verifier('journal d’audit du module', journal.statut === 200);

    const verif = await srv.appel('/api/m/droits/PLAN/audit/verify');
    verifier('chaîne d’audit intègre', verif.statut === 200 && verif.corps.ok !== false,
      JSON.stringify(verif.corps).slice(0, 120));
  } finally {
    srv.arreter();
  }
  return bilan('Module DROITS');
};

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
