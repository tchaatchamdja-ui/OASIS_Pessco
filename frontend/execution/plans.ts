// OASIS — « Exécution de la Surveillance » (SURV) : l'écran des plans de
// surveillance reçus de la Planification (ADR-003, 5.c — n° 5.f.158).
//
// Converti de `public/modules/execution/js/exec-plans.js`, à la lettre : mêmes
// chaînes, mêmes replis, mêmes appels, dans le même ordre. Les noms des autres
// fichiers de l'écran sont lus par `partage.ts`, au moment de l'appel ; l'état,
// les icônes et la racine de l'API, là où l'ancien les lisait.
//
// Quatre noms étaient lus **sous garde** — `typeof X === 'function'` — parce
// que leur fichier pouvait manquer : `execProcGroupeHorsPlan`,
// `_execCanContribute` (dans l'accordéon), `execAvancementBadge`,
// `execProcStatutBadge`. Tous sont posés sur `window` par leur fichier : la
// garde lit `window`, comme le nom nu l'aurait trouvé.
import {
  administreParc, api, avancement, badgeStatut, barreFiltres, confirmerProcessus, dateLisible, dessinerPage,
  esc, escAttr, etapeDossier, execApiRacine, execEtat, fermerVolet, icones, messageDe, ouvrirDossier,
  ouvrirFormulaireNotification, peutContribuer, peutValider, racineActivite, rafraichir, te, toast,
  type ActivitePlan, type Domaine, type Dossier, type FiltresExec, type NotificationExec, type PlanExec,
  type Secteur,
} from './partage';

/** Une activité retenue, et le domaine qu'on lui rattache. */
type ActiviteRetenue = ActivitePlan & { _domaine_id: string };

// ══════════════════════════════════════
//  2. PLANS DE SURVEILLANCE (from M2)
// ══════════════════════════════════════

export function execRenderPlans(): string {
  // Source of truth for validated plans + their activities is the
  // Planification module (Module 2). We fetched it in execLoadData via
  // /api/planification/plans and /api/planification/all-activites, then
  // stored the merged structure under plansValidesPlanif.
  const plans = execEtat().data.plansValidesPlanif || [];
  const F = execEtat().filters;

  return `
    <div class="page-content">
        <div class="page-header" style="display:flex;justify-content:space-between;align-items:center;">
            <h2>${te('plan_surveillance')}</h2>
            <div style="display:flex;gap:0.5rem;">
                ${peutContribuer() ? `<button class="btn btn-accent btn-sm" onclick="execProcNouvelleActivite()" title="${te('declencher_hors_plan')}">
                    ${icones().plus || icones().send || ''} Nouvelles Activités
                </button>` : ''}
                <button class="btn btn-primary btn-sm" onclick="execExportPlansPdf()" title="Exporter PDF">
                    ${icones().pdf || icones().download || icones().folder} Exporter PDF
                </button>
            </div>
        </div>

        ${barreFiltres('execRenderPage()', {
          showDomaine: true, showSecteur: false, showPrestataire: true, showAnnee: false,
          showTypeSupervision: true, showModeSupervision: true,
          showAvancement: true,
        })}

        <div id="execPlansExportRoot">
            ${_renderPlansWithActivitesAccordion(plans, F)}
            ${typeof window.execProcGroupeHorsPlan === 'function' ? window.execProcGroupeHorsPlan(F) : ''}
        </div>
    </div>`;
}

// ══════════════════════════════════════
//  PDF EXPORT — "Activités de Supervision"
// ══════════════════════════════════════
// Export the currently-rendered plans/activities accordion as a PDF using
// the browser's print-to-PDF facility. Opens a temporary popup window with
// a print-friendly layout and triggers print(); the user chooses "Save as
// PDF" in the native dialog. No external library required.
export function execExportPlansPdf(): void {
  try {
    const root = document.getElementById('execPlansExportRoot');
    if (!root) { toast(te('rien_a_exporter'), 'warning'); return; }

    // Build a standalone HTML document containing a print-friendly copy.
    // We expand all accordions and hide action buttons.
    const clone = root.cloneNode(true) as HTMLElement;
    // Force every card to expanded so content prints
    clone.querySelectorAll('.card').forEach((c) => c.classList.add('expanded'));
    // Remove action buttons column contents (last td of each row) + Actions header
    clone.querySelectorAll('table.exec-data-table').forEach((tbl) => {
      const thead = tbl.querySelector('thead tr');
      if (thead) {
        const ths = thead.querySelectorAll('th');
        if (ths.length > 0) ths[ths.length - 1]?.remove();
      }
      tbl.querySelectorAll('tbody tr').forEach((tr) => {
        const tds = tr.querySelectorAll('td');
        if (tds.length > 0) tds[tds.length - 1]?.remove();
      });
    });

    const now = new Date();
    const ts = now.toLocaleString('fr-FR');
    const title = (te('plan_surveillance')) + ' — ' + ts;

    const style = `
            @page { size: A4 landscape; margin: 12mm; }
            * { box-sizing: border-box; }
            body { font-family: Arial, sans-serif; color:#0f172a; font-size:11px; margin:0; padding:0; }
            h1 { font-size: 14px; margin: 0 0 8px 0; }
            .meta { font-size: 10px; color:#475569; margin-bottom: 10px; }
            .card { border:1px solid #cbd5e1; border-radius:6px; margin-bottom:10px; padding:0; page-break-inside:avoid; }
            .exec-accordion-header { background:#e0f2fe !important; padding:5px 8px; font-weight:600; border-radius:5px 5px 0 0; font-size:11px; }
            .exec-accordion-header span { font-size:10px; }
            .exec-accordion-body { padding:6px 8px 8px 8px; }
            table { width:100%; border-collapse:collapse; font-size:10px; }
            th, td { border:1px solid #cbd5e1; padding:3px 5px; text-align:left; vertical-align:top; }
            th { background:#f1f5f9; }
            .exec-form-section-chevron, .btn-icon, button { display:none !important; }
            svg { display:none !important; }
        `;

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${style}</style></head>
        <body>
            <h1>${esc(title)}</h1>
            <div class="meta">${esc(te('generated_on'))} ${esc(ts)}</div>
            ${clone.innerHTML}
        </body></html>`;

    const w = window.open('', '_blank', 'width=1100,height=800');
    if (!w) { toast(te('popup_bloque'), 'error'); return; }
    w.document.open();
    w.document.write(html);
    w.document.close();
    // L'impression part une fois, et une seule. Deux chemins y mènent — le
    // chargement de la fenêtre, et un secours au cas où il serait déjà
    // passé —, et les deux passaient : la boîte d'impression s'ouvrait deux
    // fois de suite. Le premier arrivé ferme la porte à l'autre.
    let imprime = false;
    const imprimer = (): void => {
      if (imprime) return;
      imprime = true;
      try { w.focus(); w.print(); } catch (e) { console.error(e); }
    };
    w.onload = () => { setTimeout(imprimer, 200); };
    setTimeout(() => {
      try { if (w.document.readyState === 'complete') imprimer(); } catch (e) { /* noop */ }
    }, 600);
  } catch (e) {
    console.error('execExportPlansPdf error:', e);
    toast(te('err_export_pdf'), 'error');
  }
}

// Single unified view: one accordion per validated plan; body shows its
// ── Années couvertes par les plans ──
// Le choix de l'année tient dans une rangée de boutons posée devant les plans,
// plutôt que dans la barre de filtres : elle ne propose que les années qu'un
// plan couvre effectivement, et se lit d'un coup d'œil.
export function _execBoutonsAnnees(plans: PlanExec[] | null | undefined, F: FiltresExec | null | undefined): string {
  // Les années couvertes, plans et hors plan confondus : une activité hors
  // plan porte elle-même son année, et sans elle son bouton manquait — la
  // section restait inaccessible dès que son année n'était celle d'aucun plan.
  const horsPlan = (execEtat().data.notifications || [])
    .filter((n) => n.hors_plan && Number(n.archive) !== 1).map((n) => n.annee);
  const annees = [...new Set([...(plans || []).map((p) => p.annee), ...horsPlan]
    .filter(Boolean).map(String))]
    .sort((a, b) => Number(b) - Number(a));
  if (!annees.length) return '';
  const retenue = String((F && F.annee) || '');
  return `
    <div class="oasis-annees">
        <button type="button" class="oasis-annee${retenue ? '' : ' actif'}"
                onclick="EXEC_STATE.filters.annee='';execRenderPage();">${te('all_years')}</button>
        ${annees.map((a) => `<button type="button" class="oasis-annee${retenue === a ? ' actif' : ''}"
                onclick="EXEC_STATE.filters.annee='${a}';execRenderPage();">${a}</button>`).join('')}
    </div>`;
}

// Activités d'un plan que les filtres retiennent. La recherche porte sur les
// activités autant que sur les plans : un plan dont le titre répond garde
// toutes ses lignes, sinon seules celles qui répondent restent — elle ne
// retenait jusqu'ici que le plan, et l'écran montrait toutes ses activités
// quel que soit le mot saisi.
export function _execActivitesRetenues(
  plan: PlanExec,
  F: FiltresExec | null | undefined,
  notifDe: (a: ActivitePlan) => NotificationExec | null,
  secteurToDomaine: Record<string, string | undefined>,
): ActiviteRetenue[] {
  let acts: ActiviteRetenue[] = (plan.activites || []).map((a) => ({
    ...a,
    _domaine_id: a.domaine_id || secteurToDomaine[a.secteur_id as string] || '',
  }));
  if (!F) return acts;
  if (F.domaine) acts = acts.filter((a) => a._domaine_id === F.domaine);
  if (F.prestataire) acts = acts.filter((a) => a.prestataire_id === F.prestataire);
  if (F.type_supervision) acts = acts.filter((a) => a.type_supervision_id === F.type_supervision);
  if (F.mode_supervision) acts = acts.filter((a) => a.mode_supervision_id === F.mode_supervision);
  if (F.search) {
    const s = F.search.toLowerCase();
    const planRepond = (plan.titre || '').toLowerCase().includes(s)
      || String(plan.annee || '').includes(s);
    if (!planRepond) {
      acts = acts.filter((a) => `${a.objet || ''} ${a.description || ''} ${a.prestataire_nom || ''}`
        .toLowerCase().includes(s));
    }
  }
  if (F.avancement) {
    acts = acts.filter((a) => {
      const n = notifDe(a);
      const dos = n ? (execEtat().data.dossiers || []).find((d) => d.notification_id === n.id) : null;
      return avancement(n, dos) === F.avancement;
    });
  }
  return acts;
}

// activities with realization status + Processus/Historique icon actions.
export function _renderPlansWithActivitesAccordion(plans: PlanExec[], F: FiltresExec | null | undefined): string {
  const notifs = execEtat().data.notifications || [];
  // Index par lignée : une activité déclenchée sous une version précédente du
  // plan garde son processus dans la version qui la reprend.
  const notifByActId: Record<string, NotificationExec | undefined> = {};
  notifs.forEach((n) => {
    if (!n.activite_id) return;
    notifByActId[n.activite_id] = n;
    const racine = racineActivite(n.activite_id);
    if (racine && !notifByActId[racine]) notifByActId[racine] = n;
  });
  const notifDe = (a: ActivitePlan): NotificationExec | null =>
    notifByActId[a.id as string] || notifByActId[racineActivite(a)] || null;

  const boutonsAnnees = _execBoutonsAnnees(plans, F);

  // Apply top-level filters on plans (year + title search)
  let filteredPlans = plans;
  if (F && F.annee) filteredPlans = filteredPlans.filter((p) => String(p.annee) === String(F.annee));
  if (F && F.search) {
    const s = F.search.toLowerCase();
    filteredPlans = filteredPlans.filter((p) =>
      (p.titre || '').toLowerCase().includes(s) ||
      String(p.annee || '').includes(s) ||
      (p.activites || []).some((a) =>
        (a.objet || a.description || '').toLowerCase().includes(s) ||
        (a.prestataire_nom || '').toLowerCase().includes(s)));
  }
  // Apply activity-level filters (domaine / prestataire) by keeping only
  // activities that match, and then plans with at least one matching activity.
  const secteurs = execEtat().data.secteurs || [];
  const secteurToDomaine: Record<string, string | undefined> = {};
  secteurs.forEach((s) => { secteurToDomaine[s.id as string] = s.domaine_id; });

  const planActsFiltered = filteredPlans.map((p) => ({
    plan: p,
    acts: _execActivitesRetenues(p, F, notifDe, secteurToDomaine),
  }));
  // Keep all validated plans — if activity-level filters are set we still
  // show the plan accordion with zero activities so the user can see that
  // no activities match. Only hide plans when no activity-level filter is
  // set AND the plan genuinely has zero activities (edge case).
  const hasActFilter = !!(F && (F.domaine || F.prestataire || F.type_supervision || F.mode_supervision || F.avancement));
  const visiblePlans = hasActFilter
    ? planActsFiltered
    : planActsFiltered.filter((x) => x.acts.length > 0 || true);

  if (visiblePlans.length === 0) {
    return `${boutonsAnnees}<div class="card"><p style="color:var(--text-muted);text-align:center;padding:2rem;">${te('no_data')}</p></div>`;
  }

  // Build a map responsable_id -> "Prenom Nom" from the loaded inspecteurs.
  const inspecteurs = execEtat().data.inspecteurs || [];
  const respMap: Record<string, string | undefined> = {};
  inspecteurs.forEach((i) => {
    const full = ((i.prenom || '') + ' ' + (i.nom || '')).trim();
    respMap[i.id as string] = full || i.nom || i.id;
  });
  // Fallback for legacy entries where responsable might be a user id
  const users = execEtat().data.users || [];
  users.forEach((u) => {
    if (!respMap[u.id as string]) {
      const full = ((u.prenom || '') + ' ' + (u.nom || '')).trim();
      respMap[u.id as string] = full || u.nom || u.id;
    }
  });

  const canContribute = (typeof window._execCanContribute === 'function') ? window._execCanContribute() : true;

  // Lookups for Domaine / Secteur display in the plan header bar
  const allDomaines = execEtat().data.domaines || [];
  const allSecteurs = execEtat().data.secteurs || [];
  const domMap: Record<string, Domaine | undefined> = {}; allDomaines.forEach((d) => { domMap[d.id as string] = d; });
  const secMap: Record<string, Secteur | undefined> = {}; allSecteurs.forEach((s) => { secMap[s.id as string] = s; });

  // Dossiers indexed by notification_id for closure-rate computation
  const dossiers = execEtat().data.dossiers || [];
  const dossierByNotif: Record<string, Dossier | undefined> = {};
  dossiers.forEach((d) => { if (d.notification_id) dossierByNotif[d.notification_id] = d; });

  let html = boutonsAnnees;
  visiblePlans.forEach(({ plan, acts }) => {
    const nbPrest = [...new Set(acts.map((a) => a.prestataire_id))].length;
    // Taux de réalisation : part des activités dont le rapport a été
    // transmis — le dernier des quatre niveaux d'avancement. La notification
    // actée y comptait jusqu'ici : c'est pourtant la confirmation des dates,
    // au début de la réalisation, non sa fin.
    const closedCount = acts.reduce((n, a) => {
      const notif = notifDe(a);
      const dos = notif ? dossierByNotif[notif.id as string] : null;
      return avancement(notif, dos) === 'realisee' ? n + 1 : n;
    }, 0);
    const tauxCloture = acts.length > 0 ? Math.round((closedCount / acts.length) * 100) : 0;
    const dom = plan.domaine_id ? domMap[plan.domaine_id] : undefined;
    const sec = plan.secteur_id ? secMap[plan.secteur_id] : undefined;
    const domNom = plan.domaine_id && dom ? (dom.code || dom.sigle || dom.nom) : '-';
    const secNom = plan.secteur_id && sec ? (sec.code || sec.sigle || sec.nom) : '-';
    // Plans étendus par défaut.
    const expanded = ' expanded';
    // Largeurs de la table tenues pour qu'elle loge sans défilement, barre
    // latérale dépliée, dès 1280 px d'écran : l'Objet prend ce qui reste et
    // passe à la ligne ; les dates (87 px, en-tête 95 px) restent sur une ligne.
    html += `
        <div class="card${expanded}" style="margin-bottom:0.75rem;">
            <div class="exec-accordion-header exec-plan-entete" onclick="this.parentElement.classList.toggle('expanded')">
                <div class="exec-plan-entete-titre">
                    <span class="exec-form-section-chevron">${icones().chevronDown}</span>
                    ${icones().plans} <span>${esc(plan.titre || plan.reference || plan.id)}</span>
                    <span class="exec-plan-entete-actions" onclick="event.stopPropagation();">
                        ${peutValider() ? `<button class="btn btn-sm btn-outline"
                            onclick="execArchiverPlan('${plan.id}')"
                            title="${escAttr(te('archiver_plan'))}">${icones().folder || ''} ${te('archiver')}</button>` : ''}
                    </span>
                </div>
                <div class="exec-plan-entete-infos">
                    <span>${te('version')}: <strong>${esc(_execVersionPlan(plan))}</strong></span>
                    <span>${te('annee')}: <strong>${plan.annee || '-'}</strong></span>
                    <span>${te('domaine')}: <strong>${esc(domNom)}</strong></span>
                    <span>${te('secteur')}: <strong>${esc(secNom)}</strong></span>
                    <span>${te('nb_prestataires')}: <strong>${nbPrest}</strong></span>
                    <span>${te('nb_activites') || te('activites')}: <strong>${acts.length}</strong></span>
                    <span>${te('taux_realisation')}: <strong class="exec-plan-taux">${tauxCloture}%</strong></span>
                </div>
            </div>
            <div class="exec-accordion-body" style="padding:0 0.75rem 0.75rem;overflow-x:auto;">
                <table class="exec-data-table exec-compact-table" style="font-size:0.8rem;table-layout:fixed;min-width:920px;">
                    <thead><tr>
                        <th style="width:140px;">${te('provider')}</th>
                        <th>${te('objet')}</th>
                        <th style="width:100px;">${te('date_debut')}</th>
                        <th style="width:100px;">${te('date_fin')}</th>
                        <th style="width:130px;">${te('responsable')}</th>
                        <th style="width:110px;">${te('avancement')}</th>
                        <th style="width:115px;">${te('etape')}</th>
                        <th style="width:80px;text-align:center;">${te('actions')}</th>
                    </tr></thead>
                    <tbody>
                    ${acts.length === 0 ? `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:1rem;">${te('no_data')}</td></tr>` :
                    acts.map((a) => {
                      const notif = notifDe(a);
                      const statut = notif ? notif.statut : 'planifie';
                      const dos = notif ? dossierByNotif[notif.id as string] : null;
                      const isCloture = (dos && dos.statut === 'cloture') || statut === 'acte';
                      // Days until date_debut (negative = already past)
                      let daysUntil: number | null = null;
                      if (a.date_debut) {
                        const d = new Date(String(a.date_debut).substring(0, 10));
                        if (!isNaN(d.getTime())) {
                          const t0 = new Date(); t0.setHours(0, 0, 0, 0);
                          daysUntil = Math.ceil((+d - +t0) / (24 * 60 * 60 * 1000));
                        }
                      }
                      // Row color rules (priorité descendante)
                      //  1. Clôturée (dossier cloture OU notif acte) → vert
                      //  2. Déclenchée (notif existe) mais pas clôturée → bleu
                      //  3. Non déclenchée + date_debut passée → rouge gras
                      //  4. Non déclenchée + <=15 jours → rouge
                      //  5. Non déclenchée + <=30 jours → orange
                      // NB: !important requis car .exec-data-table td { color: var(--text); }
                      // a une spécificité supérieure à `color` hérité depuis <tr>.
                      let rowColor = '', rowWeight = '';
                      if (isCloture) {
                        rowColor = '#166534';                                   // vert foncé
                      } else if (notif) {
                        rowColor = '#1d4ed8';                                   // bleu
                      } else if (daysUntil !== null && daysUntil < 0) {
                        rowColor = '#b91c1c'; rowWeight = '700';                // rouge gras
                      } else if (daysUntil !== null && daysUntil <= 15) {
                        rowColor = '#dc2626';                                   // rouge
                      } else if (daysUntil !== null && daysUntil <= 30) {
                        rowColor = '#ea580c';                                   // orange
                      }
                      const tdColorStyle = rowColor ? `color:${rowColor} !important;${rowWeight ? `font-weight:${rowWeight} !important;` : ''}` : '';
                      // Responsable: prefer responsable_id (FK to inspecteurs/users),
                      // fallback to first entry of legacy inspecteurs array.
                      let resp = '-';
                      if (a.responsable_id && respMap[a.responsable_id]) {
                        resp = esc(respMap[a.responsable_id]);
                      } else {
                        let rawInsp: unknown = a.inspecteurs || [];
                        if (typeof rawInsp === 'string') { try { rawInsp = JSON.parse(rawInsp); } catch (e) { rawInsp = []; } }
                        if (Array.isArray(rawInsp) && rawInsp.length > 0) {
                          const first: unknown = rawInsp[0];
                          if (typeof first === 'string') {
                            resp = esc(respMap[first] || first);
                          } else if (first && typeof first === 'object') {
                            const o = first as { nom?: string; id?: string };
                            resp = esc(o.nom || respMap[o.id as string] || '-');
                          }
                        }
                      }
                      // Le déclenchement se fait depuis le processus de
                      // l'activité, ouvert au clic sur la ligne : la colonne
                      // Actions ne le double plus.
                      return `<tr class="exec-act-row" style="cursor:pointer;" onclick="if(!event.target.closest('button'))execOpenActiviteProcessus('${plan.id}','${a.id}')" title="${te('ouvrir_processus')}">
                            <td style="${tdColorStyle}">${esc(a.prestataire_nom || '-')}</td>
                            <td style="${tdColorStyle}">${esc(a.objet || a.description || '-')}</td>
                            <td style="${tdColorStyle}white-space:nowrap;">${dateLisible(a.date_debut)}</td>
                            <td style="${tdColorStyle}white-space:nowrap;">${dateLisible(a.date_fin)}</td>
                            <td style="${tdColorStyle}">${resp}</td>
                            <td>${typeof window.execAvancementBadge === 'function'
                              // Niveau d'avancement global : non initiée, initiée,
                              // en réalisation, réalisée.
                              ? window.execAvancementBadge(notif, dos) : ''}</td>
                            <td>${typeof window.execProcStatutBadge === 'function'
                              // Statut exprimé dans les termes du fil d'avancement du processus.
                              ? window.execProcStatutBadge(notif, dos)
                              : (dos
                                ? `<span class="status-badge" style="background:#3b82f615;color:#1d4ed8;border:1px solid #3b82f640;">${esc(etapeDossier(dos))}</span>`
                                : badgeStatut(statut))}</td>
                            <td style="white-space:nowrap;text-align:center;">
                                ${(notif && administreParc()) ? `<button class="btn-icon exec-act-reinit"
                                    onclick="execReinitialiserActivite('${a.id}')"
                                    title="${escAttr(te('reinitialiser_activite'))}"
                                    aria-label="${escAttr(te('reinitialiser_activite'))}">${icones().reset || icones().back || '↺'}</button>` : ''}
                                <button class="btn-icon" onclick="execShowActiviteHistorique('${a.id}','${plan.id}')" title="${te('historique')}" aria-label="${te('historique')}">${icones().clock}</button>
                            </td>
                        </tr>`;
                    }).join('')}
                    </tbody>
                </table>
            </div>
        </div>`;
  });
  void canContribute; // calculé, jamais lu — comme dans l'ancien
  return html;
}

// Version du plan, telle que la Planification l'a numérotée à la validation.
export function _execVersionPlan(plan: PlanExec | null | undefined): string {
  const v = plan && (plan.version !== undefined && plan.version !== null && plan.version !== ''
    ? plan.version : plan.version_plan);
  return (v === undefined || v === null || v === '') ? '—' : `V${v}`;
}

// Réinitialisation d'une activité déclenchée : elle redevient déclenchable.
// Réservé au gestionnaire du module ; le serveur refuse si des constatations
// ou un rapport en dépendent.
export async function execReinitialiserActivite(activiteId: unknown): Promise<void> {
  const ok = await confirmerProcessus({
    titre: te('reinitialiser_activite'),
    message: te('reinitialiser_activite_message'),
    libelle: te('reinitialiser'),
  });
  if (!ok) return;
  try {
    await api(`${execApiRacine()}/activites-en-cours/${activiteId}/reinitialiser`, { method: 'PUT' });
    await rafraichir();
    toast(te('reinitialiser_ok'), 'success');
    dessinerPage();
  } catch (e) {
    toast((e && messageDe(e)) || te('action_impossible'), 'error');
  }
}

export async function execStartNotification(planId: unknown, activiteId: unknown): Promise<void> {
  const plans = execEtat().data.plansValidesPlanif || execEtat().data.plansValides || [];
  const plan = plans.find((p) => p.id === planId);
  const act = plan ? (plan.activites || []).find((a) => a.id === activiteId) : null;
  if (!act) return;

  // Build perimetre from sous-activités + thèmes couverts
  const sousActs = execEtat().data.sousActivites || [];
  const allThemes = execEtat().data.themesSupervision || [];
  let sousActIds: unknown[] = [];
  try { sousActIds = JSON.parse(act.sous_activite_ids || '[]'); } catch (e) { /* repli : liste vide */ }
  if (!sousActIds.length && act.sous_activite_id) sousActIds = [act.sous_activite_id];
  let selectedThemeIds: unknown[] = [];
  try { selectedThemeIds = JSON.parse(act.themes_couverts || '[]'); } catch (e) { /* repli : liste vide */ }

  // Format: each sous-activité on its own line, with associated themes in parentheses
  const perimetreLines = sousActIds.map((saId) => {
    const sa = sousActs.find((x) => x.id === saId);
    const saName = sa ? sa.nom : saId;
    // Find themes linked to this sous-activité AND selected in the activity
    const saThemes = allThemes.filter((t) => t.sous_activite_id === saId && (selectedThemeIds.length === 0 || selectedThemeIds.includes(t.id)));
    const themeLabels = saThemes.map((t) => t.libelle || t.nom || t.id);
    return themeLabels.length > 0 ? `- ${saName} (${themeLabels.join(' ; ')})` : `- ${saName}`;
  });
  const perimetreVal = act.perimetre || perimetreLines.join('\n') || '';

  // ─── Inopiné : bypass notification workflow ───────────────────────────
  // Pour une activité de type « Inopiné », il n'y a pas de notification au
  // postulant. Le clic sur « Déclencher » saute les étapes du menu
  // Déclenchement et crée directement un dossier dans le menu Exécution.
  const typesSup = execEtat().data.typesSupervision || [];
  const tsEntry = typesSup.find((t) => t.id === act.type_supervision_id);
  const tsLabel = (act.type_supervision || (tsEntry && tsEntry.type_supervision) || '').toString().toLowerCase();
  const isInopine = tsLabel.indexOf('inopin') !== -1 || act.type_supervision_id === 'TCAT_INO';
  if (isInopine) {
    try {
      // 1. Crée la notification (le backend force statut='brouillon' à la création).
      const notifPayload = {
        activite_id: activiteId,
        plan_id: planId,
        prestataire_id: act.prestataire_id || '',
        secteur_id: act.secteur_id || '',
        objet: act.objet || act.description || '',
        objet_activite: act.objet || act.description || '',
        perimetre: perimetreVal,
        type_supervision: act.type_supervision || (tsEntry && tsEntry.type_supervision) || 'Inopiné',
        date_debut_prevue: act.date_debut || '',
        date_fin_prevue: act.date_fin || '',
        lieu: act.lieu_activite || '',
        programme: [],
        equipe: [],
        pieces_jointes: [],
      };
      const notif = await api(`${execApiRacine()}/notifications`, { method: 'POST', body: JSON.stringify(notifPayload) }) as { id?: string } | null;
      if (!notif || !notif.id) throw new Error('Notification id manquant');
      // 2. Force la notification au statut 'acte' (pré-requis pour créer
      //    un dossier). Pour une activité inopinée on saute les étapes
      //    soumission/validation/envoi qui n'ont pas lieu d'être.
      const nowIso = new Date().toISOString();
      // On renseigne aussi date_debut_effective / date_fin_effective : le
      // backend create_dossier lit ces champs en priorité pour remplir la
      // date de début d'exécution du dossier. Sans ça, le dossier se
      // crée avec une date_debut vide même si l'activité en a une.
      await api(`${execApiRacine()}/notifications/${notif.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          statut: 'acte',
          date_envoi: nowIso,
          date_validation: nowIso,
          date_accord: nowIso,
          date_debut_effective: act.date_debut || '',
          date_fin_effective: act.date_fin || '',
        }),
      });
      // 3. Crée immédiatement le dossier d'exécution lié.
      const dossier = await api(`${execApiRacine()}/dossiers`, {
        method: 'POST',
        body: JSON.stringify({ notification_id: notif.id }),
      }) as { id?: string } | null;
      await rafraichir();
      toast(te('dossier_inopine_cree'), 'success');
      dessinerPage();
      if (dossier && dossier.id) ouvrirDossier(dossier.id, 'realisation');
    } catch (e) {
      console.error('execStartNotification inopine error:', e);
      toast(te('err_declenchement_inopine', (e && messageDe(e)) || ''), 'error');
    }
    return;
  }

  fermerVolet();
  ouvrirFormulaireNotification({
    activite_id: activiteId,
    plan_id: planId,
    prestataire_id: act.prestataire_id || '',
    prestataire_nom: act.prestataire_nom || '',
    secteur_id: act.secteur_id || '',
    objet: act.objet || act.description || '',
    perimetre: perimetreVal,
    type_supervision: act.type_supervision || '',
    date_debut_prevue: act.date_debut || '',
    date_fin_prevue: act.date_fin || '',
    lieu: act.lieu_activite || '',
    programme: [],
    equipe: [],
    pieces_jointes: [],
  });
}

// L'historique d'une activité du plan s'ouvre dans l'écran du circuit
// (`execProcHistorique`, exec-processus.js), auquel `execShowActiviteHistorique`
// renvoie. L'écran hérité de PESSCO vivait ici : chargé avant exec-processus.js,
// il était écrasé par ce renvoi et ne s'exécutait jamais — cent lignes que rien
// n'appelait, et qu'on aurait corrigées pour rien (ADR-003, n° 5.f.90).
