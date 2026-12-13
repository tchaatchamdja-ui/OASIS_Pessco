// Fumée — socle : authentification, référentiels, catalogue de modules,
// bus de services et journal d'audit.
const { demarrer, verifier, horsPortee, bilan, cheminSocle } = require('./harness');
// La boîte d'essai lit le mot de passe temporaire d'un compte créé : sans elle,
// aucun compte neuf ne se connecte (voir `connexionDansUneInstanceEnSommeil`).
const messagerie = require('./messagerie-essai');

module.exports = async function socleSmoke(port) {
  console.log('\n── Socle ──');
  const boite = await messagerie.demarrer();
  const srv = await demarrer({ port, env: boite.env });
  try {
    const anonyme = await srv.appel('/api/modules');
    verifier('les routes protégées refusent l’anonyme', anonyme.statut === 401, `statut ${anonyme.statut}`);

    // ── Témoins de connexion ──
    // La page qui dit ce que l'application dépose se lit consultAvant de se
    // connecter, et la durée de session qu'elle annonce vient du paramétrage,
    // non d'un texte recopié.
    const politique = await srv.appel('/api/politique-session');
    verifier('politique de session lisible sans session',
      politique.statut === 200 && Number(politique.corps.sessionTimeoutMinutes) > 0,
      JSON.stringify(politique.corps));
    const pageCookies = await srv.appel('/cookies.html');
    verifier('page des témoins de connexion servie',
      pageCookies.statut === 200 && /oasis_session/.test(String(pageCookies.corps || '')));

    // Les en-têtes de sécurité accompagnent chaque réponse, y compris celle-ci.
    const entetes = politique.entetes || {};
    verifier('en-têtes de sécurité posés sur les réponses',
      /default-src 'self'/.test(entetes['content-security-policy'] || '')
      && entetes['x-content-type-options'] === 'nosniff'
      && entetes['x-frame-options'] === 'SAMEORIGIN',
      Object.keys(entetes).filter((k) => /policy|frame|content-type-opt/.test(k)).join(' '));

    const me = await srv.connexion();
    verifier('connexion superadmin', me && me.ok === true);

    // ── Le temps restant, et ce qui le repousse (BPMN P2) ──
    // Un relevé « de fond » — celui des notifications, celui du temps restant —
    // ne prolonge pas la session ; un geste, si.
    await new Promise((r) => { setTimeout(r, 1500); });
    await srv.appel('/api/notifications', { headers: { 'X-OASIS-Fond': '1' } });
    const restant = await srv.appel('/api/session');
    verifier('session : le relevé de fond ne prolonge pas',
      restant.statut === 200 && restant.corps.restant_s < restant.corps.duree_s && restant.corps.restant_s > 0,
      JSON.stringify(restant.corps));
    const prolongee = await srv.appel('/api/session/prolonger', { method: 'POST' });
    verifier('session : « Rester connecté » la prolonge',
      prolongee.statut === 200 && prolongee.corps.restant_s === prolongee.corps.duree_s,
      JSON.stringify(prolongee.corps));

    const modules = await srv.appel('/api/modules');
    verifier('catalogue des modules servi', modules.statut === 200 && Array.isArray(modules.corps));
    const installes = (modules.corps || []).filter((m) => m.installed).map((m) => m.code);
    verifier('cartes du portail marquées installées', installes.length >= 1, installes.join(', '));

    const supers = await srv.appel('/api/modules/super-menus');
    verifier('modules découverts et exposés au front', supers.statut === 200 && supers.corps.length >= 3,
      (supers.corps || []).map((m) => m.key).join(' → '));

    // La barre supérieure d'un module ne propose que ses voisins de carte.
    const supersPlan = await srv.appel('/api/modules/super-menus?module=plans');
    verifier('super-menus limités à la carte du module',
      supersPlan.statut === 200 && supersPlan.corps.length >= 2
      && supersPlan.corps.every((m) => m.portal === 'PLAN'),
      (supersPlan.corps || []).map((m) => `${m.key}:${m.portal}`).join(' → '));

    const supersSurv = await srv.appel('/api/modules/super-menus?module=execution');
    verifier('module seul sur sa carte : aucun voisin proposé',
      supersSurv.statut === 200 && supersSurv.corps.length === 1
      && supersSurv.corps[0].key === 'execution',
      (supersSurv.corps || []).map((m) => m.key).join(' → '));

    const cartes = await srv.appel('/api/modules/cartes');
    verifier('carte du portail associée à un module',
      cartes.statut === 200 && Object.keys(cartes.corps || {}).length >= 1, JSON.stringify(cartes.corps));

    const svc = await srv.appel('/api/services');
    verifier('inventaire des services inter-modules', svc.statut === 200 && svc.corps.some((s) => s.nom === 'PR.riskProfiles'));

    for (const ref of ['/api/domaines', '/api/secteurs', '/api/sous-activites', '/api/prestataires', '/api/inspecteurs']) {
      const r = await srv.appel(ref);
      verifier(`référentiel ${ref}`, r.statut === 200 && Array.isArray(r.corps));
    }

    const audit = await srv.appel('/api/audit');
    verifier('journal d’audit lisible', audit.statut === 200);

    // ── Consultations de données personnelles (fiche technique §5.2) ──
    // Le journal ne portait que des verbes d'écriture : on savait qui avait
    // changé un dossier, jamais qui l'avait ouvert. Cette trace-là ne se
    // reconstitue pas après coup — c'est pourquoi elle est gardée ici.
    // Deux précautions. La consultation entre au journal *après* l'envoi de la
    // réponse : lire dans la foulée peut le prendre de court, on attend donc le
    // compte voulu. Et `/api/audit` rend du plus récent au plus ancien : la
    // dernière consultation est en tête, non en queue.
    const consultations = async () => (await srv.appel('/api/audit')).corps
      .filter((e) => e.action === 'CONSULTATION');
    const derniere = (l) => l[0];
    const consultationsAu = async (n) => {
      for (let i = 0; i < 20; i += 1) {
        const l = await consultations();
        if (l.length >= n) return l;
        await new Promise((r) => { setTimeout(r, 25); });
      }
      return consultations();
    };

    const consultAvant = (await consultations()).length;
    await srv.appel('/api/referentiels/inspecteurs');
    const consultApres = await consultationsAu(consultAvant + 1);
    verifier('la consultation du personnel entre au journal',
      consultApres.length === consultAvant + 1
      && derniere(consultApres).details.nature === 'personnel',
      JSON.stringify(derniere(consultApres) || null).slice(0, 140));

    await srv.appel('/api/users');
    const consultComptes = derniere(await consultationsAu(consultApres.length + 1));
    verifier('la consultation de la liste des comptes entre au journal',
      consultComptes.details.nature === 'identite' && consultComptes.user === 'superadmin@anac.bj',
      JSON.stringify(consultComptes).slice(0, 140));

    // Une donnée qui ne porte personne n'encombre pas le journal : sans cette
    // borne, chaque lecture d'écran y écrirait une ligne.
    const consultN1 = (await consultations()).length;
    await srv.appel('/api/referentiels/domaines');
    await srv.appel('/api/health');
    verifier('un référentiel sans personne n’écrit rien au journal',
      (await consultations()).length === consultN1);

    // Un refus n'est pas une consultation : il ne montre rien.
    const consultN2 = (await consultations()).length;
    const consultRefus = await srv.appel('/api/users/inconnu@nulle-part.bj');
    verifier('une lecture refusée n’écrit rien au journal',
      consultRefus.statut >= 400 && (await consultations()).length === consultN2, `statut ${consultRefus.statut}`);

    // ── Horodatage vérifié (fiche technique §3.3) ──
    // Sans serveur de temps déclaré, l'état honnête est « non vérifiée » — et
    // il doit se voir, dans la sonde comme au journal.
    const santeHorloge = (await srv.appel('/api/health')).corps;
    verifier('la sonde de santé rend l’état de l’horloge',
      santeHorloge.horloge && santeHorloge.horloge.verifiee === false
      && !!santeHorloge.horloge.motif,
      JSON.stringify(santeHorloge.horloge));
    verifier('l’horodatage non vérifié est consigné au journal',
      audit.corps.some((e) => e.action === 'HORLOGE_NON_VERIFIEE'));

    // ── État des sauvegardes (ADR-001, suite n° 4) ──
    //
    // Même principe que l'horloge, et pour la même raison : ADR-001 a différé la
    // bascule vers PostgreSQL en assumant que les archives horodatées sont le
    // seul recours. Une planification se défait sans bruit, et l'application
    // continue de servir parfaitement — c'est le jour où l'on en a besoin qu'on
    // l'apprend. La sonde le dit, et **ne dit jamais « ok » quand elle ne voit
    // rien**.
    //
    // Sous le harnais, le répertoire est celui du bac et n'existe pas : le
    // verdict attendu est donc « non_configure », déterministe. Nommer ici le
    // vrai répertoire du dépôt aurait fait dire à ce contrôle une chose
    // différente selon la machine de celui qui le lance.
    const sante = (await srv.appel('/api/health')).corps;
    verifier('la sonde de santé rend l’état des sauvegardes',
      !!sante.sauvegardes && typeof sante.sauvegardes.verdict === 'string'
      && typeof sante.sauvegardes.seuil_h === 'number',
      JSON.stringify(sante.sauvegardes));
    verifier('la sonde ne déclare pas « ok » un répertoire qu’elle ne voit pas',
      sante.sauvegardes.verdict === 'non_configure',
      JSON.stringify(sante.sauvegardes));
    verifier('les entrées du journal portent une date ISO',
      audit.corps.every((e) => /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(e.ts)));

    // ── Durées de conservation et purge (fiche technique §5.2) ──
    // Rien n'expirait : le journal des envois gardait des messages d'août et
    // personne n'aurait su dire combien de temps l'application conserve quoi.
    const ret = await srv.appel('/api/retention');
    verifier('l’état de conservation est servi',
      ret.statut === 200 && Array.isArray(ret.corps.lignes) && ret.corps.lignes.length >= 10,
      `statut ${ret.statut}`);

    const parNom = Object.fromEntries((ret.corps.lignes || []).map((l) => [l.collection, l]));
    verifier('chaque durée porte son motif',
      (ret.corps.lignes || []).every((l) => typeof l.motif === 'string' && l.motif.length > 20));

    // Le point qui compte : un journal chaîné s'archive, il ne se purge pas.
    // Retirer une entrée romprait la chaîne SHA-256 du §F.3.
    verifier('les journaux d’audit sont en archivage, jamais en purge',
      parNom.audit.action === 'archive' && parNom.module_audit.action === 'archive',
      `${parNom.audit.action} / ${parNom.module_audit.action}`);
    verifier('les actes d’autorité ne sont pas purgés automatiquement',
      ['execution', 'mesures', 'planification', 'ramp']
        .every((c) => parNom[c] && parNom[c].action === 'conserver'));

    // L'exécution à blanc ne touche à rien. Se vérifie sur le fichier : aucune
    // route ne rend le journal des envois, et c'est heureux.
    if (srv.local) {
      const courriersAvant = (await srv.donnees('emails')).length;
      const blanc = await srv.appel('/api/retention/purger',
        { method: 'POST', body: JSON.stringify({}) });
      verifier('la purge à blanc ne retire rien',
        blanc.statut === 200 && blanc.corps.applique === false
        && (await srv.donnees('emails')).length === courriersAvant,
        `statut ${blanc.statut}`);
    } else {
      horsPortee('la purge à blanc ne retire rien', 'se lit sur le disque du serveur');
    }

    // Et la chaîne d'audit survit à tout : c'est la garantie du §F.3.
    const chaineApres = await srv.appel('/api/audit/verify');
    verifier('la chaîne d’audit reste vérifiable après la rétention',
      chaineApres.corps.valid === true, JSON.stringify(chaineApres.corps));

    // ── Pseudonymisation des tableaux de bord (fiche technique §5.2) ──
    //
    // « Pseudonymisation des données personnelles dans les tableaux de bord
    // statistiques et les exports d'analyse. » Aujourd'hui l'exigence est sans
    // objet : les agrégats se font par État, domaine, secteur et exploitant —
    // jamais par personne. Ce contrôle l'établit, et le tiendra : le jour où
    // un axe « par inspecteur » apparaîtra, il tombera, et c'est à ce
    // moment-là qu'il faudra pseudonymiser.
    //
    // Un nom d'organisme n'est pas un nom de personne : « Air Bénin Express »
    // doit passer. Ce qui trahit une personne physique, en revanche, ce sont un
    // courriel, un prénom, un identifiant de compte ou un téléphone.
    const COURRIEL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
    const PERSONNE = /"(prenom|username|user_id|telephone|(?:inspecteur|agent|responsable|signataire)_nom)"/g;
    const TABLEAUX = [
      '/api/m/execution/dashboard-stats',
      '/api/m/planification/stats',
      '/api/m/planification/prestataires-risques',
    ];
    const nominatifs = [];
    let exerces = 0;
    for (const point of TABLEAUX) {
      const r = await srv.appel(point);
      if (r.statut !== 200) continue;
      const texte = JSON.stringify(r.corps || '');
      // Un agrégat vide ne prouverait rien : on exige qu'il y ait de la matière.
      if (texte.length < 50) continue;
      exerces += 1;
      const trouve = [...new Set([...(texte.match(COURRIEL) || []), ...(texte.match(PERSONNE) || [])])];
      if (trouve.length) nominatifs.push(`${point} → ${trouve.slice(0, 3).join(', ')}`);
    }
    verifier('les tableaux de bord sont exercés sur des données réelles',
      exerces === TABLEAUX.length, `${exerces}/${TABLEAUX.length}`);
    verifier('aucun tableau de bord statistique ne nomme une personne',
      nominatifs.length === 0, nominatifs.join(' · '));

    // ── Effacement d'un compte (droit à l'effacement) ──
    // Un compte se désactivait, jamais ne s'effaçait : le droit n'avait aucun
    // moyen technique. Ces contrôles tiennent les deux bouts — que
    // l'effacement efface, et qu'il n'emporte pas ce qu'il ne doit pas.
    const MDP_ADMIN = 'Aerosup@2026!Uemoa';
    const effacer = (qui, mdp) => srv.appel(`/api/users/${encodeURIComponent(qui)}`,
      { method: 'DELETE', body: JSON.stringify({ adminPassword: mdp }) });

    const sansMdp = await effacer('m.ahoyo@anac.bj', 'mauvais');
    verifier('effacement : le mot de passe du demandeur est exigé',
      sansMdp.statut === 403 && sansMdp.corps.error === 'admin_password',
      `${sansMdp.statut} ${sansMdp.corps.error}`);

    const soiMeme = await effacer('superadmin@anac.bj', MDP_ADMIN);
    verifier('effacement : on n’efface pas son propre compte',
      soiMeme.statut === 400 && soiMeme.corps.error === 'self', soiMeme.corps.error);

    const avant = (await srv.appel('/api/users')).corps.length;
    const fait = await effacer('m.ahoyo@anac.bj', MDP_ADMIN);
    verifier('effacement : le compte part', fait.statut === 200 && fait.corps.ok,
      JSON.stringify(fait.corps));
    // Ce qu'aucune route ne montre : le reste d'un enregistrement effacé. Le
    // droit à l'effacement se prouve sur le fichier, non sur une liste.
    if (srv.local) {
      verifier('effacement : plus aucune trace dans le fichier des comptes',
        !/m\.ahoyo/.test(JSON.stringify(await srv.donnees('users'))));
      verifier('effacement : la fiche du répertoire du personnel part aussi',
        !/m\.ahoyo/i.test(JSON.stringify((await srv.donnees('referentiels')).inspecteurs || [])));
    } else {
      horsPortee('effacement : plus aucune trace dans le fichier des comptes',
        'se lit sur le disque du serveur');
      horsPortee('effacement : la fiche du répertoire du personnel part aussi',
        'se lit sur le disque du serveur');
    }
    verifier('effacement : la liste en compte un de moins',
      (await srv.appel('/api/users')).corps.length === avant - 1);

    const reconnexion = await srv.appel('/api/login',
      { method: 'POST', body: JSON.stringify({ username: 'm.ahoyo@anac.bj', password: MDP_ADMIN }) });
    verifier('effacement : le compte effacé ne se connecte plus',
      reconnexion.statut === 401, String(reconnexion.statut));

    // Ce que l'effacement ne doit pas emporter : la chaîne d'audit, et la
    // trace de l'acte lui-même — c'est ce qui le rend redevable.
    const chaine = await srv.appel('/api/audit/verify');
    verifier('effacement : la chaîne d’audit reste vérifiable',
      chaine.corps && chaine.corps.valid === true, JSON.stringify(chaine.corps));
    const journal = (await srv.appel('/api/audit')).corps;
    const acte = (Array.isArray(journal) ? journal : journal.entries || [])
      .find((e) => e.action === 'COMPTE_EFFACE');
    verifier('effacement : l’acte est inscrit au journal, avec sa cible',
      !!acte && acte.details.cible === 'm.ahoyo@anac.bj', acte ? acte.details.cible : '—');

    // ── Forme du corps des écritures de module (FONC-01) ──
    // Une garde commune est posée sur le préfixe d'API de chaque module, avant
    // la route. Elle ne dit pas ce qu'un champ doit contenir — chaque route le
    // sait mieux — mais refuse ce qui n'a pas la forme d'un enregistrement.
    // Ses bornes sont relevées sur les données réelles : les contrôles qui
    // suivent le rappellent, pour qu'un resserrement ne passe pas inaperçu.
    const poser = (corps) => srv.appel('/api/m/ramp/parametres',
      { method: 'POST', body: JSON.stringify({ type: 'exploitants', ...corps }) });

    const ordinaire = await poser({ label: 'Essai Forme', code: 'EFO' });
    verifier('un enregistrement ordinaire passe la garde de forme',
      ordinaire.statut < 400, `statut ${ordinaire.statut}`);

    // Cinq niveaux : la plus profonde imbrication relevée dans les données.
    const profond = await poser({ label: 'Essai Profond', code: 'EPR',
      a: { b: { c: { d: { e: 'cinq niveaux' } } } } });
    verifier('cinq niveaux d’imbrication passent', profond.statut < 400, `statut ${profond.statut}`);

    // Une pièce encodée occupe légitimement un seul champ : il n'est pas borné.
    const gros = await poser({ label: 'Essai Gros', code: 'EGR', contenu: 'x'.repeat(60000) });
    verifier('un champ de 60 000 caractères passe', gros.statut < 400, `statut ${gros.statut}`);

    let sansFond = 'fond';
    for (let i = 0; i < 12; i += 1) sansFond = { n: sansFond };
    const abyssal = await poser({ label: 'Essai', code: 'EAB', trop: sansFond });
    verifier('une imbrication sans fond est refusée',
      abyssal.statut === 400 && abyssal.corps.error === 'corps_invalide',
      `statut ${abyssal.statut} ${JSON.stringify(abyssal.corps)}`);

    const nomEtrange = await poser({ label: 'Essai', 'champ avec espaces & <script>': 1 });
    verifier('un nom de champ inattendu est refusé',
      nomEtrange.statut === 400, `statut ${nomEtrange.statut}`);

    await connexionDansUneInstanceEnSommeil(srv, boite);
    await regionalDansUneInstanceEnSommeil(srv);
    await instancesEtConfigurationAuMagasin(srv);
    await sessionSuitLEtatDuCompte(srv, boite);
    await refusDeNavigationEnPage(srv);
  } finally {
    srv.arreter();
    await boite.arreter();
  }
  await controlerDoubleEnvoi();
  controlerJourLocal();
  return bilan('Socle');
};

// ── Sans MFA, une instance en sommeil refuse avant d'ouvrir ──
// Relevé par la modélisation BPMN (P1, 24 novembre 2026) : sans second facteur,
// `/api/login` créait la session et journalisait `LOGIN` **avant** de refuser
// pour instance désactivée. Le 403 partait sans cookie, mais la session restait
// dans la table, et le journal disait « connecté » pour une connexion refusée.
// La suite MFA ne le voit pas : chez elle, le mot de passe ne donne qu'un défi.
async function connexionDansUneInstanceEnSommeil(srv, boite) {
  if (!srv.local) {
    horsPortee('instance en sommeil : aucune session posée pour un compte refusé',
      'la table des sessions ne se lit que d’un serveur local');
    return;
  }
  const NOM = 'Essai-Sommeil';
  const AGENT = 'agent.sommeil@essai.bj';
  await srv.appel('/api/instances', { method: 'POST', body: JSON.stringify({ nom: NOM }) });
  const rang = boite.recus.length;
  const cree = await srv.appel('/api/users', {
    method: 'POST',
    body: JSON.stringify({ email: AGENT, nom: 'ESSAI', prenom: 'Sommeil', role: 'AAC', instance: NOM }),
  });
  let message = null;
  for (let i = 0; i < 50 && !message; i += 1) {
    message = boite.recus.slice(rang).filter((m) => m.pour.includes(AGENT)).pop() || null;
    if (!message) await new Promise((r) => { setTimeout(r, 100); });
  }
  const temporaire = (/Mot de passe temporaire\s*:\s*(\S+)/.exec((message && message.texte) || '') || [])[1] || '';
  const veille = await srv.appel(`/api/instances/${encodeURIComponent(NOM)}/activite`, { method: 'PUT', body: '{}' });
  verifier('instance en sommeil : compte ouvert, puis instance désactivée',
    cree.statut === 200 && !!temporaire && veille.statut === 200 && veille.corps.active === false,
    `${cree.statut} ${veille.statut} ${JSON.stringify(veille.corps).slice(0, 100)}`);

  // Le jeton du super-administrateur est mis de côté : une connexion qui
  // réussirait le remplacerait.
  const jeton = srv.session();
  const r = await srv.appel('/api/login', { method: 'POST', body: JSON.stringify({ username: AGENT, password: temporaire }) });
  srv.session(jeton);
  verifier('instance en sommeil : le mot de passe juste est refusé (403)',
    r.statut === 403 && r.corps.error === 'instance_desactivee', `${r.statut} ${JSON.stringify(r.corps).slice(0, 120)}`);

  const sessions = await srv.donnees('sessions') || {};
  const ouvertes = Object.values(sessions).filter((s) => s && s.username === AGENT).length;
  verifier('instance en sommeil : aucune session n’est posée pour le compte refusé', ouvertes === 0,
    `${ouvertes} session(s)`);

  const journal = (await srv.appel('/api/audit')).corps || [];
  const siennes = journal.filter((e) => e.user === AGENT);
  verifier('instance en sommeil : le journal dit l’échec, non une connexion',
    !siennes.some((e) => e.action === 'LOGIN')
    && siennes.some((e) => e.action === 'LOGIN_ECHEC' && (e.details || {}).motif === 'instance_desactivee'),
    siennes.map((e) => `${e.action}:${JSON.stringify(e.details || {})}`).join(' · ').slice(0, 160));
}

// ── Le régional et l'instance qu'il regarde, mise en sommeil ou supprimée ──
// Mesuré le 10 décembre 2026 : le super-administrateur régional qui désactive
// l'instance qu'il regarde y écrivait encore (200), puis ne pouvait plus se
// reconnecter (403 `instance_desactivee`) — seul régional, plus personne ne
// pouvait la réactiver. Une instance en sommeil, ou retirée, ne se regarde
// plus : le choix revient à l'instance locale, qui ne se désactive pas.
async function regionalDansUneInstanceEnSommeil(srv) {
  const NOM = 'Essai veille régionale';
  const TYPE = 'Niveau essai veille régionale';
  const vue = async () => (((await srv.appel('/api/me')).corps || {}).instance_vue || {});
  await srv.appel('/api/instances', { method: 'POST', body: JSON.stringify({ nom: NOM }) });
  const prise = await srv.appel('/api/instance', { method: 'PUT', body: JSON.stringify({ instance: NOM }) });
  const veille = await srv.appel(`/api/instances/${encodeURIComponent(NOM)}/activite`, { method: 'PUT', body: '{}' });
  const v = await vue();
  verifier('régional : l’instance qu’il regardait mise en sommeil, il regarde de nouveau l’instance locale',
    prise.statut === 200 && veille.statut === 200 && veille.corps.active === false
    && !!v.locale && v.courante === v.locale,
    JSON.stringify({ prise: prise.statut, veille: veille.statut, locale: v.locale, courante: v.courante }));

  // L'onglet qui la montrait encore la déclare : refusé, rien n'est écrit.
  const ecrit = await srv.appel('/api/referentiels/organisation_levels', {
    method: 'POST', body: JSON.stringify({ type: TYPE, ordre: 9 }),
    headers: { 'X-OASIS-Instance': encodeURIComponent(NOM) },
  });
  const niveaux = (((await srv.donnees('referentiels')) || {}).organisation_levels || [])
    .filter((n) => n && n.type === TYPE);
  verifier('régional : rien ne s’écrit plus dans l’instance en sommeil (409)',
    ecrit.statut === 409 && ecrit.corps.error === 'instance_changee' && niveaux.length === 0,
    JSON.stringify({ statut: ecrit.statut, corps: ecrit.corps, niveaux: niveaux.map((n) => n.instance) }).slice(0, 160));

  // Il se reconnecte : la porte ne se ferme pas sur le seul compte qui peut la
  // rouvrir. La nouvelle session remplace l'ancienne dans le harnais.
  const re = await srv.appel('/api/login', {
    method: 'POST', body: JSON.stringify({ username: 'superadmin@anac.bj', password: 'Aerosup@2026!Uemoa' }),
  });
  const reveil = await srv.appel(`/api/instances/${encodeURIComponent(NOM)}/activite`, { method: 'PUT', body: '{}' });
  verifier('régional : il se reconnecte, et peut réveiller l’instance',
    re.statut === 200 && reveil.statut === 200 && reveil.corps.active === true,
    JSON.stringify({ connexion: [re.statut, (re.corps || {}).error], reveil: reveil.statut }));

  // Retirée du dispositif, elle ne se regarde plus davantage : `supprimer`
  // rend au régional la vue régionale.
  const reprise = await srv.appel('/api/instance', { method: 'PUT', body: JSON.stringify({ instance: NOM }) });
  const retrait = await srv.appel(`/api/instances/${encodeURIComponent(NOM)}`, { method: 'DELETE' });
  const v2 = await vue();
  verifier('régional : l’instance qu’il regardait supprimée, il ne la regarde plus',
    reprise.statut === 200 && retrait.statut === 200 && v2.courante !== NOM,
    JSON.stringify({ reprise: reprise.statut, retrait: [retrait.statut, retrait.corps.error], courante: v2.courante }));
}

// ── Date du calendrier local ──
// `oasisJour` et `oasisHorodatage` exécutés sous le fuseau de Porto-Novo
// (UTC+1), le 18 septembre à 00 h 30 — encore le 17 en temps universel.
function controlerJourLocal() {
  const { execFileSync } = require('child_process');
  const path = require('path');
  const script = `
    const fs = require('fs'), vm = require('vm');
    const fenetre = {};
    vm.runInContext(fs.readFileSync(${JSON.stringify(cheminSocle('oasis-dates'))}, 'utf8'),
      vm.createContext({ window: fenetre, Date, Number, String, localStorage: { getItem: () => 'fr' } }));
    const d = new Date(Date.UTC(2026, 8, 17, 23, 30, 0));
    const local = new Date(2026, 0, 1);
    console.log(JSON.stringify({
      jour: fenetre.oasisJour(d), horodatage: fenetre.oasisHorodatage(d), utc: d.toISOString().slice(0, 10),
      minuit: fenetre.oasisJour(local), invalide: fenetre.oasisJour(new Date('x')),
    }));`;
  const r = JSON.parse(execFileSync(process.execPath, ['-e', script], {
    env: { ...process.env, TZ: 'Africa/Porto-Novo' }, encoding: 'utf8',
  }));
  verifier('à UTC+1, 00 h 30 le 18 : le jour est le 18 (le temps universel dit le 17)',
    r.jour === '2026-09-18' && r.utc === '2026-09-17', JSON.stringify(r));
  verifier('horodatage à l’heure de l’agent', r.horodatage === '2026-09-18 00:30:00', r.horodatage);
  verifier('minuit local du 1er janvier reste le 1er janvier', r.minuit === '2026-01-01', r.minuit);
  verifier('date invalide : chaîne vide', r.invalide === '', r.invalide);
}

// ── Double envoi ──
// L'enveloppe de fetch du socle (oasis-requete.js) ne renvoie pas une écriture
// identique déjà en route. Elle s'exécute ici hors navigateur, sur un faux
// fetch qui compte les envois : Node fournit Response, Headers et URL.
async function controlerDoubleEnvoi() {
  const fs = require('fs');
  const path = require('path');
  const vm = require('vm');
  const envois = [];
  let panne = false;
  const faux = (entree, o) => {
    envois.push({ methode: (o && o.method) || 'GET', marque: o && o.headers ? o.headers.get('X-OASIS-Request') : null });
    const n = envois.length;
    return new Promise((ok, ko) => setTimeout(() => (panne
      ? ko(new TypeError('réseau coupé'))
      : ok(new Response(JSON.stringify({ envoi: n }), { status: 201 }))), 20));
  };
  const fenetre = {
    fetch: faux, location: { href: 'http://oasis.test/modules/x/index.html', origin: 'http://oasis.test' },
    localStorage: { removeItem() {} },
  };
  fenetre.window = fenetre;
  const ctx = vm.createContext({ ...fenetre, window: fenetre, URL, Headers, Request, Response, FormData, setTimeout });
  vm.runInContext(fs.readFileSync(cheminSocle('oasis-requete'), 'utf8'), ctx);
  const f = fenetre.fetch;
  const corps = JSON.stringify({ titre: 'Plan' });
  const creer = () => f('/api/m/planification/plans', { method: 'POST', body: corps }).then((r) => r.json(), () => 'rejet');
  const compter = async (action) => { envois.length = 0; const r = await action(); return { n: envois.length, r }; };

  const doubleClic = await compter(() => Promise.all([creer(), creer()]));
  verifier('double clic : une seule création envoyée, marquée',
    doubleClic.n === 1 && envois[0].marque === '1', `${doubleClic.n} envoi(s)`);
  verifier('double clic : la réponse est lisible par les deux appelants',
    doubleClic.r[0].envoi === 1 && doubleClic.r[1].envoi === 1, JSON.stringify(doubleClic.r));
  verifier('une création part de nouveau une fois la première revenue',
    (await compter(() => creer())).n === 1);
  verifier('deux corps différents : deux envois',
    (await compter(() => Promise.all([creer(),
      f('/api/m/planification/plans', { method: 'POST', body: '{"titre":"Autre"}' })]))).n === 2);
  verifier('suppression cliquée deux fois : un seul envoi',
    (await compter(() => Promise.all([1, 2].map(() => f('/api/x/1', { method: 'DELETE' }))))).n === 1);
  verifier('modifications et lectures non dédoublonnées',
    (await compter(() => Promise.all([
      f('/api/x/1', { method: 'PUT', body: corps }), f('/api/x/1', { method: 'PUT', body: corps }),
      f('/api/x'), f('/api/x'),
    ]))).n === 4);
  panne = true;
  const coupure = await compter(() => Promise.all([creer(), creer()]));
  panne = false;
  verifier('réseau coupé : un seul essai, l’échec rendu aux deux appelants',
    coupure.n === 1 && coupure.r.every((x) => x === 'rejet'), JSON.stringify(coupure));
  verifier('après la coupure, la création repart',
    (await compter(() => creer())).r.envoi === 1);
}

// ── Instances et configuration vivent où vit le magasin ──
//
// Les deux dernières collections restées sur fichiers quand le serveur sert la
// base (13 décembre 2026) : les instances ouvertes, le choix de chacun, les
// réglages de l'administration restaient sur le disque, que la base ne sauve pas.
async function instancesEtConfigurationAuMagasin(srv) {
  const envoyer = (methode, url, corps) => srv.appel(url, { method: methode, body: JSON.stringify(corps || {}) });
  const noms = Array.from({ length: 8 }, (_, i) => `Essai-Magasin-${i}`);
  const ouvertes = await Promise.all(noms.map((nom) => envoyer('POST', '/api/instances', { nom })));
  const liste = (await srv.appel('/api/instances')).corps.map((x) => x.nom);
  verifier('instances : huit ouvertures parties ensemble, aucune perdue',
    ouvertes.every((r) => r.statut === 200) && noms.every((n) => liste.includes(n)),
    `${noms.filter((n) => liste.includes(n)).length}/8`);
  const jumelles = await Promise.all([1, 2, 3].map(() => envoyer('POST', '/api/instances', { nom: 'Essai-Jumelle' })));
  verifier('instances : le même nom demandé trois fois ensemble ne s’ouvre qu’une fois',
    jumelles.filter((r) => r.statut === 200).length === 1, jumelles.map((r) => r.statut).join(' '));

  await envoyer('DELETE', `/api/instances/${noms[0]}`);
  const rouverte = await envoyer('POST', '/api/instances', { nom: noms[0] });
  verifier('instances : une instance supprimée se rouvre',
    rouverte.statut === 200 && rouverte.corps.instances.includes(noms[0]), JSON.stringify(rouverte.corps).slice(0, 120));

  // L'identité d'une autre instance, et un réglage, posés depuis l'écran.
  await envoyer('PUT', '/api/instance', { instance: noms[1] });
  await envoyer('PUT', '/api/config', { aac: { sigle: 'ESSAI', ville: 'Ici' } });
  const identite = ((await srv.appel('/api/config')).corps || {}).aac || {};
  const locale = ((await srv.appel('/api/instance')).corps || {}).locale;
  await envoyer('PUT', '/api/instance', { instance: locale });
  const seuil = ((await srv.appel('/api/config')).corps.security || {}).passwordMaxAgeDays;
  await envoyer('PUT', '/api/config', { security: { passwordMaxAgeDays: seuil + 1 } });
  const regle = (await srv.appel('/api/config')).corps;
  verifier('configuration : l’identité d’une autre instance et un réglage se relisent, chacun à sa place',
    identite.sigle === 'ESSAI' && regle.security.passwordMaxAgeDays === seuil + 1 && regle.aac.sigle !== 'ESSAI',
    JSON.stringify({ identite: identite.sigle, seuil: regle.security.passwordMaxAgeDays, ici: regle.aac.sigle }));

  if (!srv.local) {
    horsPortee('instances et configuration au magasin, et non sur le disque', 'se lit là où la donnée vit');
  } else {
    const enBase = !!process.env.DATABASE_URL;
    const surDisque = ['instances', 'configuration'].filter((n) => srv.fichierExiste(`${n}.json`));
    verifier(`instances et configuration : ${enBase ? 'en base, rien sur le disque' : 'dans leurs fichiers'}`,
      surDisque.length === (enBase ? 0 : 2), surDisque.join(' '));
    const lues = surDisque.length && enBase ? [null, null]
      : [await srv.donnees('instances'), await srv.donnees('configuration')];
    verifier('instances et configuration : le magasin porte ce qui a été réglé',
      !!lues[0] && lues[0].aac[noms[1]].sigle === 'ESSAI'
        && lues[1].security.passwordMaxAgeDays === seuil + 1, JSON.stringify(lues).slice(0, 160));
  }

  await envoyer('PUT', '/api/config', { security: { passwordMaxAgeDays: seuil } });
  for (const nom of [...noms, 'Essai-Jumelle']) await envoyer('DELETE', `/api/instances/${nom}`);
}

// ── Une session ouverte suit l'état du compte ──
//
// `requireAuth` ne vérifiait que l'existence et l'activité du compte. Relevé
// par la modélisation BPMN (S2, 24 novembre 2026), mesuré le 7 décembre 2026 :
//   · un compte qui doit changer son mot de passe temporaire se servait de
//     toute l'API — seule la fenêtre de l'écran le lui demandait ;
//   · un compte bloqué après cinq mots de passe faux gardait la session qu'il
//     avait ouverte avant, jusqu'à son expiration.
// Le premier n'a plus que trois routes : `/api/me`, le changement de mot de
// passe et la déconnexion. Le second est refusé à la requête suivante — au
// prix connu qu'un tiers qui force le mot de passe coupe la session du
// titulaire : c'est le blocage qui le décide, non la session.
async function sessionSuitLEtatDuCompte(srv, boite) {
  const AGENT = 'agent.change@anac.bj';
  const NOUVEAU = 'Essai-Change-2026!Api';
  const rang = boite.recus.length;
  const cree = await srv.appel('/api/users', {
    method: 'POST',
    body: JSON.stringify({ email: AGENT, nom: 'ESSAI', prenom: 'Change', role: 'AAC', modules: ['PLAN'] }),
  });
  let message = null;
  for (let i = 0; i < 50 && !message; i += 1) {
    message = boite.recus.slice(rang).filter((m) => m.pour.includes(AGENT)).pop() || null;
    if (!message) await new Promise((r) => { setTimeout(r, 100); });
  }
  const temporaire = (/Mot de passe temporaire\s*:\s*(\S+)/.exec((message && message.texte) || '') || [])[1] || '';

  const jeton = srv.session();
  try {
    const entree = await srv.appel('/api/login', { method: 'POST', body: JSON.stringify({ username: AGENT, password: temporaire }) });
    const moi = await srv.appel('/api/me');
    verifier('mot de passe à changer : la session s’ouvre, et /api/me le dit',
      cree.statut === 200 && entree.statut === 200 && moi.statut === 200 && (moi.corps.user || {}).mustChange === true,
      `${cree.statut} ${entree.statut} ${moi.statut} ${JSON.stringify(moi.corps).slice(0, 100)}`);

    const lecture = await srv.appel('/api/modules');
    const module = await srv.appel('/api/m/droits/context');
    verifier('mot de passe à changer : toute autre route est refusée (403 mot_de_passe_a_changer)',
      [lecture, module].every((r) => r.statut === 403 && r.corps.error === 'mot_de_passe_a_changer'),
      `${lecture.statut} ${module.statut} ${JSON.stringify(lecture.corps).slice(0, 80)}`);

    const change = await srv.appel('/api/change-password', {
      method: 'POST', body: JSON.stringify({ oldPassword: temporaire, newPassword: NOUVEAU }),
    });
    const ensuite = await srv.appel('/api/modules');
    verifier('mot de passe à changer : une fois changé, la même session sert les autres routes',
      change.statut === 200 && ensuite.statut === 200,
      `${change.statut} ${JSON.stringify(change.corps).slice(0, 80)} ${ensuite.statut}`);

    // Le compte est forcé jusqu'au blocage, sa session restant ouverte.
    let bloque = false;
    for (let i = 0; i < 8 && !bloque; i += 1) {
      const r = await srv.appel('/api/login', { method: 'POST', body: JSON.stringify({ username: AGENT, password: 'Faux-mot-de-passe-1!' }) });
      bloque = r.corps.error === 'locked';
    }
    const coupee = await srv.appel('/api/modules');
    verifier('compte bloqué : la session ouverte avant le blocage est refusée (401 locked)',
      bloque && coupee.statut === 401 && coupee.corps.error === 'locked',
      `bloqué ${bloque} — ${coupee.statut} ${JSON.stringify(coupee.corps).slice(0, 80)}`);
  } finally {
    srv.session(jeton);
  }
}

// ── Une session expirée, au bout d'une ancre de téléchargement, reçoit une page ──
//
// `pageDeRefus` met en page tout refus d'une navigation — mais seulement ceux
// qui passent par lui. Sur chaque route de téléchargement, `requireAuth` le
// précédait : le 401 d'une session expirée partait avant que la réponse soit
// enveloppée, et l'agent lisait `{"error":"unauthenticated"}` dans un onglet nu
// (BPMN P8). Le contrôle unitaire éprouvait le middleware isolé, et ne pouvait
// pas le voir.
const TELECHARGEMENTS = [
  '/api/documents/x/download',
  '/api/m/execution/checklists/x/export-xlsx',
  '/api/m/execution/checklist-fill/x/y/export-xlsx',
  '/api/m/execution/checklists/x/sous-themes/export-xlsx',
  '/api/m/execution/constatations/export-xlsx',
  '/api/m/execution/constatations/fichier/x',
  '/api/m/profil-risque/indicateurs/export',
  '/api/m/profil-risque/indicateurs/template',
  '/api/m/profil-risque/evaluations/x/export-excel',
];
async function refusDeNavigationEnPage(srv) {
  const fs = require('fs');
  const path = require('path');
  const enPage = [];
  const brutes = [];
  for (const url of TELECHARGEMENTS) {
    // Une navigation : ni cookie de session, ni en-tête du socle.
    const r = await fetch(srv.base + url, { redirect: 'manual' });
    const corps = await r.text();
    const page = r.status === 401 && /text\/html/.test(r.headers.get('content-type') || '')
      && corps.includes('Votre session a expiré');
    (page ? enPage : brutes).push(`${url} ${r.status} ${corps.slice(0, 30)}`);
  }
  verifier('navigation sans session : chaque téléchargement rend la page « session expirée »',
    brutes.length === 0, brutes.slice(0, 3).join(' | '));

  // Un appel de l'application garde son JSON : l'écran le traduit.
  const api = await fetch(srv.base + TELECHARGEMENTS[0], { headers: { 'X-OASIS-Request': '1' } });
  const json = /application\/json/.test(api.headers.get('content-type') || '');
  verifier('appel d’API sans session : le refus reste en JSON',
    api.status === 401 && json, `${api.status} ${api.headers.get('content-type')}`);

  // Et la règle tient pour les routes à venir : aucune ne pose le garde avant.
  const racine = path.join(__dirname, '..', '..', 'src');
  const fautifs = [];
  const parcourir = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) parcourir(p);
    else if (e.name.endsWith('.js') && /requireAuth,\s*telechargement\.pageDeRefus/.test(fs.readFileSync(p, 'utf-8'))) {
      fautifs.push(path.relative(racine, p));
    }
  });
  parcourir(racine);
  verifier('aucune route ne pose requireAuth avant pageDeRefus', fautifs.length === 0, fautifs.join(', '));
}
