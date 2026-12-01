// OASIS — « Exécution de la Surveillance » (SURV) : l'écran « Tableau de bord »
// — ses cartes d'indicateurs, ses filtres, et le calendrier des activités
// (ADR-003, 5.c — n° 5.f.169).
//
// Portage, à la lettre, d'`exec-dashboard.js`.
import { barreFiltres, escAttrDe, estPrestataire, icones, te } from './partage';
import { boutonsAnnees, kpiCarteDe, kpiGroupeDe, porteePrestataire } from './partage-tableau';
import { EXEC_CONSTA_EN_VIGUEUR, _execSituationGenerale, etat } from './tableau-situation';
import { _execSuiviActivitesHtml } from './tableau-gantt';
import type { PrestaGantt } from './tableau-types';

export function execRenderDashboard(): string {
    const stats = etat().data.dashStats || {};
    const notifs = etat().data.notifications || [];
    const dossiers = etat().data.dossiers || [];
    let constatations = etat().data.constatations || [];
    // Source des activités planifiées : identique au menu "Activités de Supervision".
    const plansValides = etat().data.plansValidesPlanif || etat().data.plansValides || [];
    // Base commune aux cartes, aux graphiques et à la table : les
    // constatations en vigueur (voir _execConstaEnVigueur).
    const POST_TRANSMIT = EXEC_CONSTA_EN_VIGUEUR;
    const secteurs = etat().data.secteurs || [];
    const domaines = etat().data.domaines || [];
    const F = etat().filters;
    const isPrest = estPrestataire();
    const scopedPid = (etat().user || {}).prestataire_id || '';

    // For prestataires: narrow the data to their own prestataire before any filter logic
    if (isPrest) {
        constatations = constatations.filter(c => porteePrestataire(F.prestataire)!.includes(c.prestataire_id as string));
    }

    // Build secteur -> domaine lookup
    const secteurToDomaine: Record<string, string> = {};
    secteurs.forEach(s => { if (s.domaine_id) secteurToDomaine[s.id as string] = s.domaine_id; });

    const SG = _execSituationGenerale(etat().filters);
    const {
        domaineMap, domaineNameMap, secteurNameMap, criticites,
        computePrestStats, aggregate, closedDossiers, activiteRealisee, resolveDossierDomaine, resolveSecteur,
        allActivities, filteredConstatations, totalAct, closedAct, tauxClotureAct,
        totalConst, closedConst, tauxClotureConst,
        fncOuvertes, fncCritiques, horsActivite, horsActiviteOuvertes,
        fncHorsDelai, aDeclencher, actEnRetard, horizonMois,
    } = SG;

    // ── Données pour les graphiques (dérivées des mêmes variables filtrées) ──
    // Barres : activités planifiées vs clôturées par domaine (sigle).
    const chartDomaineRows = Object.keys(domaineMap).sort((a, b) =>
        (domaineNameMap[a] || a).localeCompare(domaineNameMap[b] || b)
    ).map(dId => {
        let planned = 0, closed = 0;
        Object.keys(domaineMap[dId]!).forEach(sId => {
            Object.keys(domaineMap[dId]![sId]!).forEach(pId => {
                planned += domaineMap[dId]![sId]![pId]!.activities.length;
                closed += domaineMap[dId]![sId]![pId]!.activities.filter(activiteRealisee).length;
            });
        });
        return { label: domaineNameMap[dId] || dId || '—', values: [planned, closed] };
    });

    // Agrégat des prestataires : les cartes du tableau de bord s'y adossent,
    // comme la section "Situation Générale".
    const _sgStats: ReturnType<typeof computePrestStats>[] = [];
    Object.keys(domaineMap).forEach(dId => Object.keys(domaineMap[dId]!).forEach(sId =>
        Object.keys(domaineMap[dId]![sId]!).forEach(pId => _sgStats.push(computePrestStats(dId, sId, pId)))));
    const sgAgg = aggregate(_sgStats);

    // Le Gantt part exactement des activités retenues par les filtres du
    // tableau de bord : on les lui dépose ici plutôt que de refaire le tri.
    // Le regroupement Domaine→Secteur→Prestataire fournit la liste complète
    // des prestataires du périmètre, y compris ceux sans activité planifiée.
    etat()._ganttActivites = allActivities;
    const ganttPrest: PrestaGantt[] = [];
    Object.keys(domaineMap).forEach(dId => Object.keys(domaineMap[dId]!).forEach(sId =>
        Object.keys(domaineMap[dId]![sId]!).forEach(pId => ganttPrest.push({
            id: pId, nom: domaineMap[dId]![sId]![pId]!.prestataire_nom || pId,
        }))));
    etat()._ganttPrestataires = ganttPrest;

    // Les activités hors plan — section « Autres Activités » du menu Activités
    // de Supervision — n'existent que sous forme de notification, sans ligne
    // dans un plan validé. Elles tiennent leur place au calendrier : ce sont
    // des activités de surveillance au même titre que les autres. Mêmes
    // filtres que le reste du tableau de bord, appliqués sur leurs champs.
    let ganttHorsPlan = (etat().data.notifications || []).filter(n => n.hors_plan);
    if (isPrest) { const mp = porteePrestataire(F.prestataire); ganttHorsPlan = ganttHorsPlan.filter(n => mp!.includes(n.prestataire_id as string)); }
    if (F.annee) {
        ganttHorsPlan = ganttHorsPlan.filter(n =>
            String(n.annee || String(n.date_activite || '').slice(0, 4)) === String(F.annee));
    }
    if (F.domaine) ganttHorsPlan = ganttHorsPlan.filter(n => n.domaine_id === F.domaine);
    if (F.prestataire) ganttHorsPlan = ganttHorsPlan.filter(n => n.prestataire_id === F.prestataire);
    if (F.trimestre) {
        ganttHorsPlan = ganttHorsPlan.filter(n => {
            const m = String(n.date_activite || '').slice(5, 7);
            return m && String(Math.ceil(parseInt(m, 10) / 3)) === String(F.trimestre);
        });
    }
    if (F.search) {
        const q = F.search.toLowerCase();
        ganttHorsPlan = ganttHorsPlan.filter(n =>
            `${n.objet_activite || ''} ${n.prestataire_nom || ''} ${n.nature_activite || ''}`
                .toLowerCase().includes(q));
    }
    etat()._ganttHorsPlan = ganttHorsPlan;
    const suiviHtml = _execSuiviActivitesHtml();

    return `
    <div class="page-content">
        <div class="page-header exec-dash-entete">
            <div>
                <h2>${te('dashboard')}</h2>
            </div>
            <button class="btn btn-primary btn-sm" onclick="execShowStatistiquesAdvanced()" title="${escAttrDe()(te('voir_statistiques'))}">
                ${icones().dashboard || ''} ${te('voir_statistiques')}
            </button>
        </div>

        <div class="oasis-kpi-groupes">
            ${kpiGroupeDe()(te('activites'), [
                kpiCarteDe()({
                    titre: te('taux_execution'), couleur: '#2563eb',
                    valeur: sgAgg.planned > 0 ? `${sgAgg.execRate}%` : '-',
                    precision: `${sgAgg.closed} ${te('sur')} ${sgAgg.planned} ${te('realisees_court')}`,
                    figure: { type: 'jauge', pct: sgAgg.execRate },
                }),
                kpiCarteDe()({
                    titre: te('act_en_retard'), couleur: '#dc2626', alerte: !!actEnRetard,
                    valeur: actEnRetard, precision: te('act_en_retard_aide'),
                    figure: { type: 'retard', pastille: te('depasse'), legende: te('debut') },
                }),
                kpiCarteDe()({
                    titre: te('a_planifier'), couleur: '#f59e0b',
                    valeur: aDeclencher.length,
                    precision: `${te('horizon_prochains')} ${horizonMois} ${te('mois')}`,
                    figure: { type: 'calendrier', mois: horizonMois },
                }),
            ])}
            ${kpiGroupeDe()(te('constatations'), [
                kpiCarteDe()({
                    titre: te('taux_cloture'), couleur: '#8b5cf6',
                    valeur: totalConst > 0 ? `${tauxClotureConst}%` : '-',
                    precision: `${closedConst}/${totalConst} ${te('cloturees_court')}`
                        + (horsActivite ? ` · ${horsActivite} ${te('hors_activite_court')}` : ''),
                    figure: { type: 'cloture', pct: tauxClotureConst },
                }),
                kpiCarteDe()({
                    titre: te('critiques'), couleur: '#f97316', alerte: !!fncCritiques,
                    valeur: fncCritiques, precision: te('action_immediate'),
                    figure: { type: 'echelle', position: 92, min: te('faible'), max: te('eleve') },
                }),
                kpiCarteDe()({
                    // « En attente de traitement » laissait croire que rien n'y
                    // avait bougé : la carte compte toutes les constatations
                    // notifiées et non soldées, plan d'actions correctives en
                    // cours d'examen ou déjà validé compris. Où en est chaque
                    // plan d'actions se lit au menu Constatations, non ici.
                    titre: te('ouvertes'), couleur: '#ef4444',
                    valeur: fncOuvertes,
                    precision: te('non_soldees')
                        + (horsActiviteOuvertes ? ` · ${horsActiviteOuvertes} ${te('hors_activite_court')}` : ''),
                }),
            ])}
        </div>

        ${barreFiltres('execRenderPage()', isPrest
            ? { showAnnee: false, showTrimestre: false, showDomaine: false, showSecteur: false, showPrestataire: true, showStatut: false, showSearch: true }
            : { showAnnee: false, showTrimestre: false, showDomaine: true, showSecteur: false, showPrestataire: true, showStatut: false, showSearch: true })}

        ${boutonsAnnees(etat().data.plansValidesPlanif || etat().data.plansValides || [], F)}

        ${suiviHtml}

    </div>`;
}
