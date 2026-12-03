// OASIS — « Exécution de la Surveillance » (SURV) : le démarrage du module, le
// chargement des données, la lignée des activités et l'assemblage des plans
// (ADR-003, 5.c — n° 5.f.172).
//
// `execNavigateTo` est **enveloppé** par la page une fois le module monté
// (`index.html`) : le démarrage le lit sur `window` au moment de l'appel,
// comme l'ancien le lisait par son nom nu.
import type { ActiviteApp, CompteApp, DossierApp, NotifApp, PlanApp, PrestataireApp } from './app-types';
import { EXEC_MODULE_API, EXEC_STATE } from './app-etat';
import { api, confirmerProcessusDe, rafraichirChecklists, requis, te } from './partage';
import { naviguer } from './partage-processus';
import { execRenderApp, execRenderPage } from './app-coquille';
import { execUpdateNotifBadge } from './app-cloche';
import { _execToast } from './app-volet';

// ══════════════════════════════════════
//  INITIALIZATION
// ══════════════════════════════════════

export const initExecutionModule = function (): void {
  EXEC_STATE.user = (window.PESSCO?.user || JSON.parse(localStorage.getItem('pr_user') || 'null')) as CompteApp | null;
  EXEC_STATE.lang = window.PESSCO?.lang || localStorage.getItem('pr_lang') || 'fr';
  const normaliser = requis('oasisThemeNormalise');
  EXEC_STATE.theme = normaliser(window.PESSCO?.theme || requis('oasisThemeEnregistre')());
  if (!EXEC_STATE.user) { window.location.href = '/login'; return; }
  document.documentElement.setAttribute('data-theme', EXEC_STATE.theme);
  // Hydrate any fields that may be missing from older cached login payloads
  // (notably prestataire_id for M3_Prestataire users).
  // Le volet de la langue est attendu avant le premier rendu : `te()`
  // retombe sur le français quand une table manque, et un écran rendu trop
  // tôt resterait français sans que rien ne le dise.
  Promise.all([_execHydrateUser().then(() => execLoadData()), requis('execVolet')(EXEC_STATE.lang)])
    .then(() => {
      execRenderApp();
      naviguer('dashboard');
      execUpdateNotifBadge();
    });
};

export async function _execHydrateUser(): Promise<void> {
  try {
    const u = EXEC_STATE.user || {};
    // Always refresh from /api/auth/me so prestataire_id and role_m3 are up to date.
    const me = await api('/api/auth/me').catch(() => null) as CompteApp | null;
    if (me && me.id) {
      EXEC_STATE.user = { ...u, ...me };
      try {
        const cached = JSON.parse(localStorage.getItem('pr_user') || 'null') || {};
        localStorage.setItem('pr_user', JSON.stringify({ ...cached, ...me }));
      } catch (_) { /* le cache du navigateur reste tel quel */ }
      if (window.PESSCO) window.PESSCO.user = { ...((window.PESSCO.user || {}) as object), ...me };
    }
  } catch (e) {
    console.warn('Could not hydrate user profile', e);
  }
}

// Le module ne se monte qu'une fois, depuis index.html, qui attend le contexte
// du serveur. Ce second démarrage montait l'écran sur le seul compte gardé en
// mémoire du navigateur : il s'ouvrait donc à un compte dont le contexte
// venait d'être refusé.

// ══════════════════════════════════════
//  DATA LOADING
// ══════════════════════════════════════

export async function execLoadData(): Promise<void> {
  try {
    const shared = (window.PESSCO?.sharedData || {}) as Record<string, unknown>;
    const cached = EXEC_STATE.data || {};

    // ── Parallel fetch: dynamic (always) + static reference (once per session)
    const needsStatic = !cached._staticLoaded;
    const fetches: Promise<unknown>[] = [
      api(`${EXEC_MODULE_API}/dashboard-stats`).catch(() => ({})), // 0
      api(`${EXEC_MODULE_API}/plans-valides`).catch(() => []), // 1
      api(`${EXEC_MODULE_API}/notifications`).catch(() => []), // 2
      api(`${EXEC_MODULE_API}/dossiers`).catch(() => []), // 3
      api(`${EXEC_MODULE_API}/constatations`).catch(() => []), // 4
      api(`${EXEC_MODULE_API}/rapports`).catch(() => []), // 5
      api('/api/m/planification/plans').catch(() => []), // 6
      api('/api/m/planification/all-activites').catch(() => []), // 7
    ];
    if (needsStatic) {
      fetches.push(
        api(`${EXEC_MODULE_API}/criticites`).catch(() => []), // 8
        api(`${EXEC_MODULE_API}/types-cas`).catch(() => []), // 9
        shared.domaines ? Promise.resolve(shared.domaines) : api('/api/domaines').catch(() => []),
        shared.secteurs ? Promise.resolve(shared.secteurs) : api('/api/secteurs').catch(() => []),
        shared.sousActivites ? Promise.resolve(shared.sousActivites) : api('/api/sous-activites').catch(() => []),
        shared.prestataires ? Promise.resolve(shared.prestataires) : api('/api/prestataires').catch(() => []),
        shared.inspecteurs ? Promise.resolve(shared.inspecteurs) : api('/api/inspecteurs').catch(() => []),
        shared.aac ? Promise.resolve(shared.aac) : api('/api/aac').catch(() => ({})),
        shared.typesSupervision ? Promise.resolve(shared.typesSupervision) : api('/api/types-supervision').catch(() => []),
        shared.modesSupervision ? Promise.resolve(shared.modesSupervision) : api('/api/modes-supervision').catch(() => []),
        shared.themesSupervision ? Promise.resolve(shared.themesSupervision) : api('/api/themes-supervision').catch(() => []),
        shared.exigences ? Promise.resolve(shared.exigences) : api('/api/exigences').catch(() => []),
      );
    }

    const results = await Promise.all(fetches);
    const [dashStats, plansValides, notifications, dossiers, constatations, rapports,
      planifPlans, planifActs] = results;

    EXEC_STATE.data = Object.assign(cached, {
      dashStats, plansValides, notifications, dossiers, constatations, rapports,
    });

    if (needsStatic) {
      const [criticites, typesCas, domaines, secteurs, sousActivites, prestataires,
        inspecteurs, aac, typesSupervision, modesSupervision, themesSupervision, exigences]
        = results.slice(8);
      Object.assign(EXEC_STATE.data, {
        criticites, typesCas, domaines, secteurs, sousActivites, prestataires,
        inspecteurs, aac, typesSupervision, modesSupervision, themesSupervision, exigences,
        _staticLoaded: true,
      });
    }

    EXEC_STATE.data.plansValidesPlanif = _buildPlansValidesFromPlanif(planifPlans, planifActs);
    EXEC_STATE.data.plansArchivesPlanif = _buildPlansArchivesFromPlanif(planifPlans, planifActs);
    // Lignée des activités : amender un plan recopie ses activités dans la
    // version suivante, la copie portant la racine de l'originale. Une
    // activité déjà déclenchée ne s'amende pas — sa copie est donc la même
    // activité, et le processus ouvert sur la version précédente lui
    // appartient. La table dit, pour chaque identifiant connu, la racine de
    // sa lignée ; les écrans y résolvent notification et dossier.
    EXEC_STATE.data.racineActivite = {};
    ((planifActs || []) as ActiviteApp[]).forEach((a) => {
      if (a && a.id) (EXEC_STATE.data.racineActivite as Record<string, string>)[a.id] = a.parent_activite_id || a.id;
    });
    // Cycles de surveillance : ils bornent la période d'analyse dès qu'un
    // prestataire est retenu. La source reste « Plans de Surveillance ».
    api('/api/m/planification/prestataires-risques')
      .then((liste) => { EXEC_STATE.data.cyclesPrestataires = liste || []; })
      .catch(() => { EXEC_STATE.data.cyclesPrestataires = []; });
    // Charge les checklists (mode minimal — chargement séparé, ignoré si tables vides)
    rafraichirChecklists().catch(() => {});
    // Rôles d'équipe : ils garnissent la composition de l'équipe à
    // l'étape Réalisation, donc dès le premier écran ouvert.
    requis('execChargerRolesEquipe')().catch(() => {});
  } catch (e) {
    console.error('Execution data load error:', e);
  }
}

// ── Lignée d'une activité ──
// `racine` : l'identifiant partagé par toutes les copies d'une même activité au
// fil des versions du plan. Une notification ouverte sur une version archivée
// suit sa lignée : la version suivante retrouve son processus, déjà avancé,
// plutôt que de le rouvrir à zéro.
export function execRacineActivite(activite: unknown): string {
  const a = (activite || {}) as string | ActiviteApp;
  const id = typeof a === 'string' ? a : a.id;
  const table = (EXEC_STATE.data && EXEC_STATE.data.racineActivite) || {};
  return (typeof a === 'object' && a.parent_activite_id) || table[id as string] || id || '';
}

export function execNotifDeActivite(activite: unknown, notifications: unknown): NotifApp | null {
  const racine = execRacineActivite(activite);
  if (!racine) return null;
  const liste = (notifications || (EXEC_STATE.data && EXEC_STATE.data.notifications) || []) as NotifApp[];
  // La notification de la copie courante prime ; à défaut, celle qu'une
  // version précédente de la même activité a ouverte.
  const id = (typeof activite === 'object' ? (activite as ActiviteApp).id : activite) || '';
  return liste.find((n) => n.activite_id === id)
    || liste.find((n) => execRacineActivite(n.activite_id) === racine)
    || null;
}

/**
 * Lightweight post-mutation refresh: re-fetches only the 5 mutable collections
 * (dossiers, constatations, rapports, notifications, dashStats) without reloading
 * static reference data (domaines, secteurs, prestataires…).
 * Use this instead of execLoadData() after create/update/delete operations.
 */
export async function execRefreshDynamic(): Promise<void> {
  try {
    const [dashStats, notifications, dossiers, constatations, rapports] = await Promise.all([
      api(`${EXEC_MODULE_API}/dashboard-stats`).catch(() => EXEC_STATE.data.dashStats || {}),
      api(`${EXEC_MODULE_API}/notifications`).catch(() => EXEC_STATE.data.notifications || []),
      api(`${EXEC_MODULE_API}/dossiers`).catch(() => EXEC_STATE.data.dossiers || []),
      api(`${EXEC_MODULE_API}/constatations`).catch(() => EXEC_STATE.data.constatations || []),
      api(`${EXEC_MODULE_API}/rapports`).catch(() => EXEC_STATE.data.rapports || []),
    ]);
    Object.assign(EXEC_STATE.data, { dashStats, notifications, dossiers, constatations, rapports });
    // Les délais du processus (menu Paramètres) fondent l'horizon « à
    // déclencher » et les retards : ils se chargent avec le reste.
    if (typeof window.execEtatsChargerDelais === 'function') await requis('execEtatsChargerDelais')();
    // Keep selectedDossier in sync if open. On re-fetch le dossier *unitairement*
    // car l'endpoint /dossiers (liste) n'attache pas les sous-tableaux
    // (constatations, rapports) — sinon la section Constatations resterait obsolète.
    if (EXEC_STATE.selectedDossier?.id) {
      const did = EXEC_STATE.selectedDossier.id;
      try {
        const fullDossier = await api(`${EXEC_MODULE_API}/dossiers/${did}`) as DossierApp | null;
        if (fullDossier && fullDossier.id) EXEC_STATE.selectedDossier = fullDossier;
      } catch (e) {
        // Un 404 dit que le dossier n'existe plus — supprimé par un
        // autre, ou par les États. Le garder, c'était le redemander à
        // chaque rafraîchissement, un 404 de plus chaque fois. Une
        // panne passagère, elle, ne fait rien oublier.
        const fresh = (dossiers as DossierApp[]).find((d) => d.id === did);
        const err = e as { statut?: unknown } | null;
        if (fresh) EXEC_STATE.selectedDossier = fresh;
        else if (err && err.statut === 404) EXEC_STATE.selectedDossier = null;
      }
    }
  } catch (e) {
    console.error('execRefreshDynamic error:', e);
  }
}

/** Les prestataires, par identifiant : ceux du module, ou à défaut ceux du portail. */
const prestatairesConnus = (): PrestataireApp[] =>
  (EXEC_STATE.data?.prestataires || window.PESSCO?.sharedData?.prestataires || []) as PrestataireApp[];

// Build a [{...plan, activites: [...]}] list from Module 2 data, keeping only
// plans whose statut is 'valide'. Activities are enriched with prestataire_nom
// (looked up from the shared prestataires list) so the accordion view can
// display them without relying on the execution-side sync.
export function _buildPlansValidesFromPlanif(planifPlans: unknown, planifActs: unknown): PlanApp[] {
  const plans = ((planifPlans || []) as PlanApp[]).filter((p) => p.statut === 'valide');
  const prestMap: Record<string, PrestataireApp> = {};
  prestatairesConnus().forEach((pr) => {
    prestMap[pr.id as string] = pr;
  });
  const byPlanId: Record<string, ActiviteApp[]> = {};
  ((planifActs || []) as ActiviteApp[]).forEach((a) => {
    if (a.plan_statut !== 'valide') return;
    const pid = a.plan_id as string;
    if (!byPlanId[pid]) byPlanId[pid] = [];
    const pr = prestMap[a.prestataire_id as string];
    (byPlanId[pid] as ActiviteApp[]).push({
      ...a,
      prestataire_nom: a.prestataire_nom || (pr ? pr.nom : '') as string,
      prestataire_code: a.prestataire_code || (pr ? pr.trigramme : '') as string,
    });
  });
  const valides: PlanApp[] = plans.map((p) => ({
    ...p,
    activites: byPlanId[p.id as string] || [],
    nb_activites: (byPlanId[p.id as string] || []).length,
  }));

  // Activités sorties des archives une à une : leur plan reste archivé, mais
  // elles reviennent parmi les activités en cours. Le plan reparaît alors
  // réduit à ces seules lignes — sans quoi elles n'auraient nulle part où
  // s'afficher.
  //
  // Sauf si la version en vigueur porte déjà la même activité : une lignée
  // reprise par un amendement s'y trouve à jour, et la ressortir des archives
  // faisait paraître deux versions du même plan sur l'écran des activités,
  // avec deux fois la même ligne. L'activité reste alors aux archives, où
  // elle se consulte.
  const racinesEnVigueur = new Set<unknown>();
  valides.forEach((p) => (p.activites || []).forEach((a) => {
    racinesEnVigueur.add(a.parent_activite_id || a.id);
  }));
  const rendues: Record<string, ActiviteApp[]> = {};
  ((planifActs || []) as ActiviteApp[]).forEach((a) => {
    if (Number(a.desarchivee) !== 1 || a.plan_statut === 'valide') return;
    if (racinesEnVigueur.has(a.parent_activite_id || a.id)) return;
    const pr = prestMap[a.prestataire_id as string];
    (rendues[a.plan_id as string] = rendues[a.plan_id as string] || []).push({
      ...a,
      prestataire_nom: a.prestataire_nom || (pr ? pr.nom : '') as string,
      prestataire_code: a.prestataire_code || (pr ? pr.trigramme : '') as string,
    });
  });
  Object.keys(rendues).forEach((pid) => {
    const p = ((planifPlans || []) as PlanApp[]).find((x) => x.id === pid);
    if (!p) return;
    valides.push({
      ...p, _planArchive: true,
      activites: rendues[pid] as ActiviteApp[], nb_activites: (rendues[pid] as ActiviteApp[]).length,
    });
  });
  return valides;
}

// Racine d'un plan : le premier de sa lignée de versions. Toutes les versions
// d'un même plan la partagent, quelle qu'ait été leur fin.
export function _execRacinePlan(plan: unknown, parId: unknown, vus?: unknown): string {
  const seen = (vus || new Set()) as Set<unknown>;
  const table = parId as Record<string, PlanApp>;
  const depart = plan as PlanApp | undefined;
  let courant = depart;
  while (courant && courant.parent_plan_id && !seen.has(courant.id)) {
    seen.add(courant.id);
    const parent = table[courant.parent_plan_id];
    if (!parent) break;
    courant = parent;
  }
  return courant ? courant.id as string : (depart && depart.id) || '';
}

// Plans archivés : ceux qu'on a rangés délibérément, et dont aucune version
// suivante n'est en vigueur. Une version plus ancienne d'un plan en cours n'a
// rien à faire ici : le suivi des versions appartient à « Planification », et
// le processus d'une activité déjà déclenchée se retrouve sur la version en
// vigueur, qui l'a reprise. Sont donc écartées les versions retirées — statut
// « remplace », ou `remplace_par` pour les données antérieures — et toute
// version archivée dont la lignée compte un plan en vigueur.
export function _buildPlansArchivesFromPlanif(planifPlans: unknown, planifActs: unknown): PlanApp[] {
  const parId: Record<string, PlanApp> = {};
  ((planifPlans || []) as PlanApp[]).forEach((p) => { parId[p.id as string] = p; });
  const racinesEnVigueur = new Set<unknown>();
  ((planifPlans || []) as PlanApp[]).forEach((p) => {
    if (p.statut === 'valide') racinesEnVigueur.add(_execRacinePlan(p, parId));
  });
  const plans = ((planifPlans || []) as PlanApp[]).filter((p) => p.statut === 'archive' && !p.remplace_par
    && !racinesEnVigueur.has(_execRacinePlan(p, parId)));
  if (!plans.length) return [];
  const ids = new Set(plans.map((p) => p.id));
  const prestMap: Record<string, PrestataireApp> = {};
  prestatairesConnus().forEach((pr) => {
    prestMap[pr.id as string] = pr;
  });
  // Lignées d'activités portées par une version en vigueur : une activité
  // sortie des archives dont la lignée y figure déjà reste rangée ici, faute
  // de quoi elle ne se consulterait plus nulle part.
  const racinesActivitesEnVigueur = new Set<unknown>();
  ((planifActs || []) as ActiviteApp[]).forEach((a) => {
    if (a.plan_statut === 'valide') racinesActivitesEnVigueur.add(a.parent_activite_id || a.id);
  });
  const byPlanId: Record<string, ActiviteApp[]> = {};
  ((planifActs || []) as ActiviteApp[]).forEach((a) => {
    if (!ids.has(a.plan_id)) return;
    // Une activité sortie des archives isolément ne figure plus ici :
    // elle a rejoint les activités en cours — à moins que la version en
    // vigueur ne porte déjà sa lignée, auquel cas elle n'en est jamais
    // ressortie.
    if (Number(a.desarchivee) === 1 && !racinesActivitesEnVigueur.has(a.parent_activite_id || a.id)) return;
    const pr = prestMap[a.prestataire_id as string];
    (byPlanId[a.plan_id as string] = byPlanId[a.plan_id as string] || []).push({
      ...a,
      prestataire_nom: a.prestataire_nom || (pr ? pr.nom : '') as string,
      prestataire_code: a.prestataire_code || (pr ? pr.trigramme : '') as string,
    });
  });
  return plans
    .map((p) => ({
      ...p,
      activites: byPlanId[p.id as string] || [],
      nb_activites: (byPlanId[p.id as string] || []).length,
    }))
    .filter((p) => p.activites.length);
}

// Archivage d'un plan entier : il quitte « Activités de Supervision » avec
// toutes ses activités, et se retrouve dans les activités archivées du menu
// États. Les constatations issues de ces activités poursuivent leur suivi —
// une non-conformité ne se range pas en même temps que le plan qui l'a
// révélée.
export const execArchiverPlan = async function (planId: unknown): Promise<void> {
  const plan = (EXEC_STATE.data.plansValidesPlanif || []).find((p) => p.id === planId);
  if (!plan) return;
  const nb = (plan.activites || []).length;
  const ok = await confirmerProcessusDe()({
    titre: te('archiver_plan'),
    message: `${te('archiver_plan_message')
      .replace('{plan}', plan.titre || plan.reference || planId as string)
      .replace('{n}', String(nb))}`,
    libelle: te('archiver'),
  });
  if (!ok) return;
  try {
    await api(`/api/m/planification/plans/${planId}/archiver`, {
      method: 'POST', body: JSON.stringify({}),
    });
    await execLoadData();
    _execToast(te('plan_archive_ok'), 'success');
    execRenderPage();
  } catch (e) {
    const err = e as { message?: unknown } | null;
    _execToast((err && err.message) || te('action_impossible'), 'error');
  }
};
