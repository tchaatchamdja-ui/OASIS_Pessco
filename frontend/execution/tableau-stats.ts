// OASIS — « Exécution de la Surveillance » (SURV) : le formulaire des
// statistiques — ses filtres, ses indicateurs de conformité, ses répartitions,
// le détail d'un indicateur, et l'ouverture d'une constatation (ADR-003, 5.c —
// n° 5.f.169).
//
// Portage, à la lettre, d'`exec-dashboard.js`.
import {
  badgeGravite, badgeStatut, dateLisible, esc, escAttrDe, estPrestataire, icones, ouvrirDossier, ouvrirPac, ouvrirVolet, te, toastDe,
} from './partage';
import { armerRetour, kpiCarteDe, kpiGroupeDe, ouvrirConstatationDirecte, porteePrestataire } from './partage-tableau';
import { EXEC_CONSTA_EN_VIGUEUR, _execSecteurDe, _execSituationGenerale, etat } from './tableau-situation';
import { _execTableauRepartition } from './tableau-table';
import { _execCyclePrestataire, _execStatsChronologie } from './tableau-chrono';
import type {
  BornesChrono, ConstaTableau, CycleRetenu, DetailIndicateur, FiltresStats, PeriodeStats, PrestaTableau, SegmentRepartition,
} from './tableau-types';

// Détail d'un indicateur de conformité : les constatations qu'il compte,
// présentées sous les cartes, là où le classement des prestataires figurait.
export function _execStatsDetailHtml(cle: string, detail: DetailIndicateur | null): string {
    if (!cle || !detail) {
        return `<p class="exec-stats-invite">${te('aucun_indicateur')}</p>`;
    }
    const lignes = detail.lignes || [];
    return `
    <div class="exec-stats-detail">
        <div class="exec-stats-entete">
            <h4>${te('detail_indicateur')} — ${esc(detail.titre)}
                <span class="exec-stats-compte">${lignes.length}</span></h4>
            <button class="btn btn-sm btn-outline" onclick="execStatsIndicateur('')">
                ${icones().x || ''} ${te('cancel')}
            </button>
        </div>
        <table class="exec-data-table exec-compact-table" style="width:100%;font-size:0.82rem;">
            <thead><tr>
                <th style="width:140px;">${te('reference')}</th>
                <th>${te('provider')}</th>
                <th style="width:100px;">${te('criticite')}</th>
                <th style="width:120px;">${te('statut')}</th>
                <th style="width:110px;">${te('date_ouverture')}</th>
                <th style="width:110px;">${te('date_due_label')}</th>
                <th style="width:110px;">${te('date_solde')}</th>
                <th style="width:70px;text-align:center;">${te('actions')}</th>
            </tr></thead>
            <tbody>
                ${lignes.length === 0
                    ? `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>`
                    : lignes.map(c => `<tr>
                        <td><strong>${esc(c.reference || '')}</strong></td>
                        <td>${esc(c.prestataire_nom || '')}</td>
                        <td>${badgeGravite(c.criticite || c.gravite)}</td>
                        <td>${badgeStatut(c.statut)}</td>
                        <td>${dateLisible(String(c.date_ouverture || c.date_creation || '').slice(0, 10))}</td>
                        <td>${dateLisible(String(c.date_due_cloture || '').slice(0, 10))}</td>
                        <td>${dateLisible(String(c.date_solde || '').slice(0, 10))}</td>
                        <td style="text-align:center;">
                            <button class="btn btn-sm btn-outline" onclick="execOuvrirConstatation('${c.id}')"
                                    title="${escAttrDe()(te('ouvrir_constatation'))}">${icones().eye || icones().openFolder || '→'}</button>
                        </td>
                    </tr>`).join('')}
            </tbody>
        </table>
    </div>`;
}

// Ouvre la constatation là où elle se travaille : son suivi PAC tant qu'elle
// est ouverte, le dossier de l'activité une fois soldée, et le processus
// « hors activité » pour celles qui n'ont pas de dossier. Même aiguillage que
// la table des Constatations, en un seul endroit.
export function execOuvrirConstatation(fncId: unknown): void {
    const c = (etat().data.constatations || []).find(x => x.id === fncId);
    if (!c) { toastDe()(te('no_data'), 'info'); return; }
    const st = c.statut || '';
    let ouvrir: () => unknown;
    if (st.startsWith('direct_')) ouvrir = () => ouvrirConstatationDirecte(fncId);
    else if (st !== 'soldee' && EXEC_CONSTA_EN_VIGUEUR.has(st)) ouvrir = () => ouvrirPac(fncId);
    else if (c.dossier_id) ouvrir = () => ouvrirDossier(c.dossier_id, 'constatations');
    else ouvrir = () => ouvrirConstatationDirecte(fncId);
    // On vient du formulaire de statistiques : son bouton Retour doit y
    // ramener, et non refermer le volet sur le tableau de bord.
    const revenir = etat().voletRejouer;
    // Le formulaire de statistiques occupe déjà le volet : on le referme
    // d'abord, les deux ne peuvent pas y tenir ensemble.
    if (typeof window.execCloseSlider === 'function') window.execCloseSlider();
    armerRetour(revenir);
    setTimeout(ouvrir, 80);
}

// Choix d'un indicateur : un second clic sur la même carte referme le détail.
export function execStatsIndicateur(cle: string): void {
    etat().statsIndicateur = (etat().statsIndicateur === cle) ? '' : cle;
    execShowStatistiquesAdvanced();
}

// Statistiques avancées — ouvre un slider plein, basé sur les données filtrées du tableau de bord.
export function execShowStatistiquesAdvanced(): void {
    // Filtres propres au formulaire (initialisés depuis ceux du tableau de bord à la 1re ouverture).
    // Le trimestre n'y est pas repris : le formulaire n'offre plus ce choix, et
    // un trimestre hérité du tableau de bord filtrerait sans que rien ne le dise.
    if (!etat().statsFilters) {
        const f = etat().filters || {};
        etat().statsFilters = { domaine: f.domaine || '', secteur: f.secteur || '',
            prestataire: f.prestataire || '', annee: f.annee || '', trimestre: '' };
    }
    const F = etat().statsFilters!;
    F.trimestre = '';
    const filtrees = _execStatsConstatations(F);
    const { consts, bornes, P, cycle } = _execStatsPeriode(F, filtrees.consts);
    const k = _execStatsCalculs(consts);
    const indicateur = etat().statsIndicateur || '';
    const detail = k.DETAILS[indicateur] || null;

    // Sous-menus du formulaire : les indicateurs, puis la situation générale.
    const onglet = etat().statsOnglet || 'indicateurs';
    const sousMenus = `<div class="exec-stats-onglets">
        ${[['indicateurs', te('indicateurs')], ['situation', te('situation_generale')]]
            .map(([cle, libelle]) => `<button class="exec-stats-onglet${onglet === cle ? ' actif' : ''}"
                onclick="EXEC_STATE.statsOnglet='${cle}';execShowStatistiquesAdvanced()">${esc(libelle)}</button>`).join('')}
    </div>`;

    const filterBar = _execStatsBarreFiltres(F, filtrees.prests);

    const body = `
    <div style="padding:1rem 1.25rem;">
        ${sousMenus}
        ${onglet === 'situation' ? `
        ${filterBar}
        <div class="card" id="execSituationGeneraleCard">
            <div class="exec-stats-entete">
                <h4>${te('situation_generale')}</h4>
                <div style="display:flex;gap:0.5rem;">
                    <button class="btn btn-primary btn-sm sg-export-btn" onclick="execExportSituationGenerale('xlsx')" title="Exporter Excel">
                        ${icones().download || icones().file || ''} ${te('export_excel')}
                    </button>
                    <button class="btn btn-primary btn-sm sg-export-btn" onclick="execExportSituationGenerale('pdf')" title="Exporter PDF">
                        ${icones().pdf || icones().download || ''} ${te('export_pdf')}
                    </button>
                </div>
            </div>
            <div id="execSituationGeneraleRoot">${_execSituationGenerale(F).tableHtml}</div>
        </div>` : _execStatsIndicateursHtml(k, filterBar, bornes, P, cycle, indicateur, detail)}
    </div>`;

    // Bandeau : sortie du formulaire à gauche, avant son intitulé ; la croix
    // de fermeture n'a plus lieu d'être.
    const titre = `<button class="btn btn-outline btn-sm exec-proc-retour" onclick="execCloseSlider()">
            ${icones().back || ''} ${te('back')}
        </button>${icones().dashboard || ''} ${te('statistiques')}`;
    ouvrirVolet(titre, body, '', 'max');
    // Onglet, indicateur, filtres et période vivent dans EXEC_STATE : rejouer
    // le formulaire suffit à le retrouver dans l'état où on l'a laissé.
    etat().voletRejouer = () => execShowStatistiquesAdvanced();
    // Le formulaire se rejoue à chaque onglet et à chaque indicateur : ni
    // glissement du volet, ni fondu du corps entre deux états.
    document.getElementById('execSlider')?.classList.add('exec-proc-instant');
    document.getElementById('execSliderOverlay')?.classList.add('exec-proc-instant');
    document.querySelector('#execSlider .exec-slider-close')?.remove();
}

// Constatations du formulaire : portée du compte, puis ses filtres.
export function _execStatsConstatations(F: FiltresStats): { consts: ConstaTableau[]; prests: PrestaTableau[] } {
    const isPrest = estPrestataire();
    const scopedPid = (etat().user || {}).prestataire_id || '';
    const secteurs = etat().data.secteurs || [];
    const sec2dom: Record<string, string | undefined> = {}; secteurs.forEach(s => { sec2dom[s.id as string] = s.domaine_id; });
    const prests = etat().data.prestataires || [];
    const prestDom: Record<string, string> = {}; prests.forEach(p => {
        prestDom[p.id as string] = p.domaine_id || (secteurs.find(s => s.id === p.secteur_id) || {}).domaine_id || '';
    });
    let consts = etat().data.constatations || [];
    const mesPrestStats = porteePrestataire(F.prestataire);
    if (mesPrestStats) consts = consts.filter(c => mesPrestStats.includes(c.prestataire_id as string));
    // Filtres du tableau de bord
    if (F.prestataire) consts = consts.filter(c => c.prestataire_id === F.prestataire);
    if (F.domaine) consts = consts.filter(c => (prestDom[c.prestataire_id as string] || c.domaine_id) === F.domaine);
    if (F.secteur) consts = consts.filter(c => (c.secteur_id || _execSecteurDe(c.prestataire_id)) === F.secteur);
    if (F.annee) consts = consts.filter(c => String(c.date_creation || c.date_ouverture || '').slice(0, 4) === String(F.annee));
    if (F.trimestre) consts = consts.filter(c => {
        const d = String(c.date_creation || c.date_ouverture || '');
        return d.length >= 7 && String(Math.ceil(parseInt(d.slice(5, 7)) / 3)) === String(F.trimestre);
    });
    return { consts, prests };
}

// Période retenue et bornes offertes au curseur de la chronologie.
export function _execStatsPeriode(F: FiltresStats, consts: ConstaTableau[]): { consts: ConstaTableau[]; bornes: BornesChrono; P: PeriodeStats; cycle: CycleRetenu | null } {
    // Période retenue : la chronologie sous les filtres borne les données sur
    // lesquelles les indicateurs sont calculés.
    if (!etat().statsPeriode) etat().statsPeriode = { debut: '', fin: '' };
    // Un prestataire retenu impose son cycle de surveillance : c'est la
    // période sur laquelle son suivi se juge. Changer de prestataire réarme
    // ce défaut ; un réglage manuel de la chronologie le remplace.
    const cycle = _execCyclePrestataire(F.prestataire);
    if (F.prestataire !== etat()._statsPrestataireCycle) {
        etat()._statsPrestataireCycle = F.prestataire;
        etat().statsPeriode = cycle
            ? { debut: cycle.debut.slice(0, 10), fin: cycle.fin.slice(0, 10) }
            : { debut: '', fin: '' };
    }
    const P = etat().statsPeriode!;
    const jourDe = (c: ConstaTableau) => String(c.date_creation || c.date_ouverture || '').slice(0, 10);
    // Étendue offerte au curseur : ce que couvrent les données, élargi au
    // cycle du prestataire quand il déborde.
    const jours = consts.map(jourDe).filter(Boolean).sort();
    // La piste couvre les données, le cycle du prestataire — et la période
    // retenue : une date saisie au clavier hors de ces bornes doit rester
    // atteignable par les poignées, sinon le curseur mentirait sur le filtre.
    const bornes: BornesChrono = {
        min: [jours[0], cycle && cycle.debut, P.debut].filter(Boolean).sort()[0] || '',
        max: [jours[jours.length - 1], cycle && cycle.fin, P.fin].filter(Boolean).sort().pop() || '',
    };
    if (P.debut) consts = consts.filter(c => jourDe(c) >= P.debut);
    if (P.fin) consts = consts.filter(c => jourDe(c) <= P.fin);
    return { consts, bornes, P, cycle };
}

// Indicateurs, répartitions, et la liste que chacun recouvre.
export function _execStatsCalculs(consts: ConstaTableau[]) {
    const POST = new Set(EXEC_CONSTA_EN_VIGUEUR);
    const transmitted = consts.filter(c => POST.has(c.statut || ''));
    const crit = (c: ConstaTableau) => (c.criticite || c.gravite || '').toLowerCase();

    // --- KPIs requis ---
    const criticals = transmitted.filter(c => crit(c) === 'critique');
    const nbCrit = criticals.length;
    const critResolvedInTime = criticals.filter(c => {
        if (c.statut !== 'soldee' || !c.date_solde || !c.date_due_cloture) return false;
        return new Date(c.date_solde) <= new Date(c.date_due_cloture);
    }).length;
    // Moyenne mensuelle Critique + Majeure
    const cm = transmitted.filter(c => ['critique', 'majeure'].includes(crit(c)));
    const monthSet = new Set(cm.map(c => String(c.date_creation || c.date_ouverture || '').slice(0, 7)).filter(Boolean));
    const moyMensCritMaj = monthSet.size > 0 ? (cm.length / monthSet.size).toFixed(1) : '-';
    // Taux clôture majeures
    const majeures = transmitted.filter(c => crit(c) === 'majeure');
    const majSolded = majeures.filter(c => c.statut === 'soldee').length;
    const tauxClotMaj = majeures.length > 0 ? Math.round((majSolded / majeures.length) * 100) + '%' : '-';
    // Récurrentes : clé prestataire + thème/description (50 prem. car.) — paquets avec count > 1
    const recurMap: Record<string, number> = {};
    transmitted.forEach(c => {
        const k = (c.prestataire_id || '') + '|' + ((c.theme || c.titre || c.description || '').toString().toLowerCase().slice(0, 50));
        recurMap[k] = (recurMap[k] || 0) + 1;
    });
    const nbRecur = Object.values(recurMap).filter(n => n > 1).reduce((a, b) => a + b, 0);

    const today = new Date(); today.setHours(0, 0, 0, 0);

    // Répartition par mois, pour la vignette de la moyenne mensuelle.
    const parMois: Record<string, number> = {};
    cm.forEach(c => {
        const m = String(c.date_creation || c.date_ouverture || '').slice(0, 7);
        if (m) parMois[m] = (parMois[m] || 0) + 1;
    });
    const repartitionMois = Object.keys(parMois).sort().slice(-5).map(k => parMois[k]);

    // Ce que chaque indicateur recouvre : la liste qu'il compte. Cliquer la
    // carte affiche cette liste, sous les indicateurs.
    const recurrentes = transmitted.filter(c => {
        const k = (c.prestataire_id || '') + '|'
            + ((c.theme || c.titre || c.description || '').toString().toLowerCase().slice(0, 50));
        return recurMap[k]! > 1;
    });
    // ── Répartitions ─────────────────────────────────────────────────
    // Trois lectures d'un même ensemble : par criticité, par avancement, puis
    // par état du plan d'actions. Elles portent sur les données du formulaire,
    // filtres et période compris — et chaque ligne renvoie à sa propre liste.
    const ouvertesStats = transmitted.filter(c => c.statut !== 'soldee');
    const soldeesStats = transmitted.filter(c => c.statut === 'soldee');
    const horsDelaiListe = ouvertesStats.filter(c => c.date_due_cloture
        && new Date(c.date_due_cloture) < today);
    const stConst = (c: ConstaTableau) => (c.statut || '').toLowerCase();
    const pacNonSoumisL = ouvertesStats.filter(c => ['ouvert', 'ouverte'].includes(stConst(c)));
    const pacAccepteL = ouvertesStats.filter(c => stConst(c) === 'pac_valide');
    const pacRejeteL = ouvertesStats.filter(c => stConst(c) === 'pac_rejetee');
    const parCriticite = (n: string) => transmitted.filter(c => crit(c) === n);

    const repCritSegments: SegmentRepartition[] = [
        { cle: 'rep_critique', label: te('critique'), value: parCriticite('critique').length, color: '#dc2626' },
        { cle: 'rep_majeure',  label: te('majeure'),  value: parCriticite('majeure').length,  color: '#f97316' },
        { cle: 'rep_mineure',  label: te('mineure'),  value: parCriticite('mineure').length,  color: '#f59e0b' },
    ];
    // « Hors délais » est un sous-ensemble des ouvertes : c'est l'alerte, pas
    // une troisième catégorie — la somme des lignes ne fait pas le total.
    const repEmisesSegments: SegmentRepartition[] = [
        { cle: 'emis_ouverte',     label: te('emises_ouverte'), value: ouvertesStats.length,   color: '#2563eb' },
        { cle: 'emis_hors_delais', label: te('hors_delais'),    value: horsDelaiListe.length,  color: '#dc2626' },
        { cle: 'emis_cloture',     label: te('emises_cloture'), value: soldeesStats.length,    color: '#16a34a' },
    ];
    const repPacSegments: SegmentRepartition[] = [
        { cle: 'pac_non_soumis', label: te('graph_pac_non_soumis'), value: pacNonSoumisL.length, color: '#dc2626' },
        { cle: 'pac_accepte',    label: te('graph_pac_accepte'),    value: pacAccepteL.length,   color: '#16a34a' },
        { cle: 'pac_rejete',     label: te('graph_pac_rejete'),     value: pacRejeteL.length,    color: '#f97316' },
    ];

    const DETAILS: Record<string, DetailIndicateur> = {
        critiques: { titre: te('stats_critiques'), lignes: criticals },
        rep_critique: { titre: `${te('graph_criticite')} — ${te('critique')}`, lignes: parCriticite('critique') },
        rep_majeure: { titre: `${te('graph_criticite')} — ${te('majeure')}`, lignes: parCriticite('majeure') },
        rep_mineure: { titre: `${te('graph_criticite')} — ${te('mineure')}`, lignes: parCriticite('mineure') },
        emis_ouverte: { titre: `${te('graph_emises')} — ${te('emises_ouverte')}`, lignes: ouvertesStats },
        emis_hors_delais: { titre: `${te('graph_emises')} — ${te('hors_delais')}`, lignes: horsDelaiListe },
        emis_cloture: { titre: `${te('graph_emises')} — ${te('emises_cloture')}`, lignes: soldeesStats },
        pac_non_soumis: { titre: `${te('graph_pac_titre')} — ${te('graph_pac_non_soumis')}`, lignes: pacNonSoumisL },
        pac_accepte: { titre: `${te('graph_pac_titre')} — ${te('graph_pac_accepte')}`, lignes: pacAccepteL },
        pac_rejete: { titre: `${te('graph_pac_titre')} — ${te('graph_pac_rejete')}`, lignes: pacRejeteL },
        critiques_delai: {
            titre: te('stats_critiques_delai'),
            lignes: criticals.filter(c => c.statut === 'soldee' && c.date_solde && c.date_due_cloture
                && new Date(c.date_solde) <= new Date(c.date_due_cloture)),
        },
        crit_maj: { titre: te('stats_moyenne_mensuelle'), lignes: cm },
        majeures: { titre: te('stats_cloture_majeures'), lignes: majeures },
        recurrentes: { titre: te('stats_recurrentes'), lignes: recurrentes },
    };
    return {
        transmitted, criticals, nbCrit, critResolvedInTime, cm, moyMensCritMaj, majeures, majSolded,
        tauxClotMaj, nbRecur, repartitionMois, recurrentes, ouvertesStats, soldeesStats, horsDelaiListe,
        repCritSegments, repEmisesSegments, repPacSegments, DETAILS,
    };
}

// Barre de filtres propre au formulaire. L'année se choisit à la rangée de
// boutons du tableau de bord — les années couvertes se lisent d'un coup d'œil,
// là où une liste déroulante les cache. Elle se tient sous les listes.
export function _execStatsBarreFiltres(F: FiltresStats, prests: PrestaTableau[]): string {
    // Options du filtre propre. Le secteur ne propose que ceux du domaine
    // retenu, et le prestataire que ceux du secteur : un choix qui ne rendrait
    // aucune ligne n'a pas à être offert.
    const domaines = etat().data.domaines || [];
    const secteurs = (etat().data.secteurs || [])
        .filter(s => !F.domaine || s.domaine_id === F.domaine);
    const prestsRetenus = prests.filter(p => (!F.domaine || (p.domaine_id
        || (secteurs.find(s => s.id === p.secteur_id) || {}).domaine_id) === F.domaine)
        && (!F.secteur || p.secteur_id === F.secteur));
    const allConstYears = new Set((etat().data.constatations || [])
        .map(c => String(c.date_creation || c.date_ouverture || '').slice(0, 4)).filter(Boolean));
    const years = [...allConstYears].sort((a, b) => b.localeCompare(a));
    const retenue = String(F.annee || '');
    const annees = years.length ? `
    <div class="oasis-annees">
        <button type="button" class="oasis-annee${retenue ? '' : ' actif'}"
                onclick="EXEC_STATE.statsFilters.annee='';execShowStatistiquesAdvanced()">${te('all_years')}</button>
        ${years.map(y => `<button type="button" class="oasis-annee${retenue === y ? ' actif' : ''}"
                onclick="EXEC_STATE.statsFilters.annee='${y}';execShowStatistiquesAdvanced()">${y}</button>`).join('')}
    </div>` : '';
    // Barre au modèle du menu « Processus » : la classe `exec-filter-bar` suffit
    // à ce que la feuille commune des filtres borde les listes de la couleur du
    // thème. Elles ne s'étirent plus sur toute la largeur — un nom de domaine ou
    // de prestataire n'en demande pas tant.
    const filterBar = `
    <div class="exec-filter-bar" style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.5rem;align-items:center;">
        <select class="form-select" style="max-width:220px;" onchange="EXEC_STATE.statsFilters.domaine=this.value;EXEC_STATE.statsFilters.secteur='';execShowStatistiquesAdvanced()">
            <option value="">${te('all_domains')}</option>
            ${domaines.map(d => `<option value="${d.id}" ${F.domaine===d.id?'selected':''}>${esc(d.code || d.nom)}</option>`).join('')}
        </select>
        <select class="form-select" style="max-width:240px;" onchange="EXEC_STATE.statsFilters.secteur=this.value;execShowStatistiquesAdvanced()">
            <option value="">${te('all_sectors')}</option>
            ${secteurs.map(s => `<option value="${s.id}" ${F.secteur===s.id?'selected':''}>${esc(s.code ? `${s.code} - ${s.nom}` : s.nom)}</option>`).join('')}
        </select>
        <select class="form-select" style="max-width:280px;" onchange="EXEC_STATE.statsFilters.prestataire=this.value;execShowStatistiquesAdvanced()">
            <option value="">${te('all_providers')}</option>
            ${prestsRetenus.map(p => `<option value="${p.id}" ${F.prestataire===p.id?'selected':''}>${esc(p.nom)}</option>`).join('')}
        </select>
        <button class="btn btn-sm btn-outline" style="flex-shrink:0;" onclick="EXEC_STATE.statsFilters={domaine:'',secteur:'',prestataire:'',annee:'',trimestre:''};execShowStatistiquesAdvanced()" title="${te('reinitialiser')}">${icones().reset || '↺'}</button>
    </div>
    ${annees}`;
    return filterBar;
}

// Onglet « Indicateurs » : filtres, chronologie, cartes, répartitions et détail.
export function _execStatsIndicateursHtml(k: ReturnType<typeof _execStatsCalculs>, filterBar: string, bornes: BornesChrono, P: PeriodeStats, cycle: CycleRetenu | null, indicateur: string, detail: DetailIndicateur | null): string {
    const {
        nbCrit, critResolvedInTime, moyMensCritMaj, repartitionMois, tauxClotMaj, majSolded, majeures, nbRecur,
        repCritSegments, repEmisesSegments, repPacSegments, transmitted, ouvertesStats,
    } = k;
    return `
        ${filterBar}
        ${_execStatsChronologie(bornes, P, cycle)}
        <div class="oasis-kpi-groupes pleine cinq">
            ${kpiGroupeDe()(te('indicateurs_conformite'), [
                kpiCarteDe()({
                    titre: te('stats_critiques'), couleur: '#dc2626', alerte: !!nbCrit,
                    valeur: nbCrit, precision: te('stats_critiques_aide'),
                    figure: { type: 'echelle', position: 92, min: te('faible'), max: te('eleve') },
                    onClick: "execStatsIndicateur('critiques')", actif: indicateur === 'critiques',
                }),
                kpiCarteDe()({
                    titre: te('stats_critiques_delai'), couleur: '#16a34a',
                    valeur: critResolvedInTime,
                    precision: `${te('sur')} ${nbCrit} ${te('critiques').toLowerCase()}`,
                    figure: { type: 'jauge', pct: nbCrit ? Math.round((critResolvedInTime / nbCrit) * 100) : 0 },
                    onClick: "execStatsIndicateur('critiques_delai')", actif: indicateur === 'critiques_delai',
                }),
                kpiCarteDe()({
                    titre: te('stats_moyenne_mensuelle'), couleur: '#f97316',
                    valeur: moyMensCritMaj, precision: te('stats_moyenne_aide'),
                    figure: { type: 'barres', valeurs: repartitionMois },
                    onClick: "execStatsIndicateur('crit_maj')", actif: indicateur === 'crit_maj',
                }),
                kpiCarteDe()({
                    titre: te('stats_cloture_majeures'), couleur: '#059669',
                    valeur: tauxClotMaj,
                    precision: `${majSolded}/${majeures.length} ${te('cloturees_court')}`,
                    figure: { type: 'cloture', pct: majeures.length ? Math.round((majSolded / majeures.length) * 100) : 0 },
                    onClick: "execStatsIndicateur('majeures')", actif: indicateur === 'majeures',
                }),
                kpiCarteDe()({
                    titre: te('stats_recurrentes'), couleur: '#7c3aed',
                    valeur: nbRecur, precision: te('stats_recurrentes_aide'),
                    figure: { type: 'etapes', liste: [te('stats_repetition'), te('stats_isolee')], actif: nbRecur ? 0 : 1 },
                    onClick: "execStatsIndicateur('recurrentes')", actif: indicateur === 'recurrentes',
                }),
            ])}
        </div>
        <div class="exec-crit-grille" id="execCritGrille">
            ${_execTableauRepartition(te('graph_criticite'), repCritSegments, transmitted.length)}
            ${_execTableauRepartition(te('graph_emises'), repEmisesSegments, transmitted.length)}
            ${_execTableauRepartition(te('graph_pac_titre'), repPacSegments, ouvertesStats.length)}
        </div>
        ${_execStatsDetailHtml(indicateur, detail)}`;
}
