// OASIS — « Exécution de la Surveillance » (SURV) : l'écran des constatations —
// ses trois sous-menus, le filtre commun et les lignes de la table
// (ADR-003, 5.c — n° 5.f.170).
//
// Portage, à la lettre, du début d'`exec-constatations.js`.
import {
  badgeGravite, badgeJours, badgeStatut, barreFiltres, dateLisible, esc, estAdmin, estPrestataire, icones, peutValider, te,
} from './partage';
import { constaEnVigueur, etatCd } from './partage-constatations';
import { _execBoutonsExport } from './constatations-export';
import { _execRenderConstaTerrain } from './constatations-terrain';
import type { ConstaCd } from './constatations-types';
import type { EvaluationPac } from './pac-types';

// Sub-nav for Constatations
export function execRenderConstatations(): string {
    const isPrest = estPrestataire();
    // Le prestataire n'a ni la liste « En Préparation » ni le « Suivi Terrain ».
    if (isPrest) etatCd().currentConstSub = 'suivi';
    const sub = etatCd().currentConstSub || 'suivi';
    const all = etatCd().data.constatations || [];
    const PRE_TRANSMIT  = new Set(['brouillon', 'direct_brouillon', 'direct_soumis', 'direct_valide', 'direct_rejete', 'direct_renvoye']);
    const POST_TRANSMIT = new Set(constaEnVigueur());
    const countList  = all.filter(c => PRE_TRANSMIT.has(c.statut  || '')).length;
    const countSuivi = all.filter(c => POST_TRANSMIT.has(c.statut || '')).length;
    const countTerrain = _execConstaTerrain(all).length;
    // Suivi d'abord, puis En Préparation, puis Suivi Terrain.
    const subNav = `
    <div class="exec-workflow-tabs" style="margin-bottom:1rem;">
        <button class="exec-tab ${sub==='suivi'?'active':''}" onclick="EXEC_STATE.currentConstSub='suivi';execRenderPage();">
            ${te('consta_sub_suivi')} <span class="exec-tab-badge">${countSuivi}</span>
        </button>
        ${isPrest ? '' : `<button class="exec-tab ${sub==='terrain'?'active':''}" onclick="EXEC_STATE.currentConstSub='terrain';execRenderPage();">
            ${te('consta_sub_terrain')} <span class="exec-tab-badge">${countTerrain}</span>
        </button>`}
        ${isPrest ? '' : `<button class="exec-tab ${sub==='list'?'active':''}" onclick="EXEC_STATE.currentConstSub='list';execRenderPage();">
            ${te('consta_sub_list')} <span class="exec-tab-badge">${countList}</span>
        </button>`}
    </div>`;
    if (sub === 'terrain') return _execRenderConstaTerrain(subNav);
    return sub === 'suivi' ? _execRenderConstaSuivi(subNav) : _execRenderConstaList(subNav);
}

// Constatations à l'étape Clôture dont la vérification sur le terrain a été
// demandée par l'AAC, et qui ne sont pas encore soldées.
export function _execConstaTerrain(liste: ConstaCd[] | null | undefined): ConstaCd[] {
    return (liste || []).filter((c) => {
        if ((c.statut || '') === 'soldee') return false;
        let ev: unknown = c.commentaire_evaluation;
        if (typeof ev === 'string') { try { ev = JSON.parse(ev); } catch { ev = {}; } }
        const anac = ((ev || {}) as EvaluationPac).evaluation_anac || {};
        const v = anac.verification || {};
        if (!v.verification_terrain) return false;
        // Étape Clôture : acceptation du plan et des preuves prononcées.
        const accepte = (anac.acceptation || {}).accepte === 'OUI' || c.statut === 'pac_valide';
        const preuves = v.preuves_acceptees === 'OUI'
            || (v.isolement_realise === 'OUI' && v.risques_traites === 'OUI')
            || (anac.cloture || {}).mise_en_oeuvre_effective === 'OUI';
        return accepte && preuves;
    });
}

// Shared: apply common filters to a constatation list
export function _execApplyConstaFilters(list: ConstaCd[]): ConstaCd[] {
    const F = etatCd().filters;
    let filtered = list;
    if (F.statut) filtered = filtered.filter(c => c.statut === F.statut);
    if (F.prestataire) filtered = filtered.filter(c => c.prestataire_id === F.prestataire || (etatCd().data.dossiers || []).find(d => d.id === c.dossier_id && d.prestataire_id === F.prestataire));
    if (F.domaine) filtered = filtered.filter(c => c.domaine_id === F.domaine || c.domaine === F.domaine);
    if (F.annee) filtered = filtered.filter(c => { const d = c.date_ouverture || c.date_creation || ''; return d.slice(0, 4) === String(F.annee); });
    if (F.trimestre) filtered = filtered.filter(c => { const d = c.date_ouverture || c.date_creation || ''; if (d.length < 7) return false; const m = parseInt(d.slice(5, 7)); return String(Math.ceil(m / 3)) === String(F.trimestre); });
    if (F.criticite) filtered = filtered.filter(c => (c.criticite || c.gravite || '').toLowerCase() === String(F.criticite).toLowerCase());
    if (F.search) { const s = F.search.toLowerCase(); filtered = filtered.filter(c => (c.reference || '').toLowerCase().includes(s) || (c.titre || '').toLowerCase().includes(s) || (c.description || '').toLowerCase().includes(s) || (c.prestataire_nom || '').toLowerCase().includes(s)); }
    return filtered;
}

// Shared: render constatation table rows
export function _execRenderConstaRows(filtered: ConstaCd[]): string {
    // Jamais lu, gardé de l'ancien.
    const DIRECT_STATUTS = new Set(['direct_brouillon', 'direct_soumis', 'direct_valide', 'direct_rejete', 'direct_renvoye']);
    const OPEN_STATUTS = new Set(constaEnVigueur());
    if (!filtered.length) return `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>`;
    return filtered.map(c => {
        const domNom = (etatCd().data.domaines || []).find(d => d.id === c.domaine_id || d.code === c.domaine_id)?.nom || c.domaine_id || c.domaine || '';
        let dueDate = c.date_due_cloture;
        if (!dueDate || dueDate.length < 8 || isNaN(new Date(dueDate).getTime())) {
            const delai = parseInt(c.delai_solde || c.delai_correction || '0');
            const dateOuv = c.date_ouverture || c.date_creation;
            if (delai > 0 && dateOuv) { const dt = new Date(dateOuv); dt.setDate(dt.getDate() + delai); dueDate = dt.toISOString().slice(0, 10); }
            else { dueDate = ''; }
        }
        const isSoldee = (c.statut || '') === 'soldee';
        const dateSolde = c.date_solde ? c.date_solde.slice(0, 10) : '';
        let delaiInfo = '';
        if (isSoldee && dateSolde && dueDate) {
            const diffDays = Math.round((new Date(dateSolde).getTime() - new Date(dueDate).getTime()) / 86400000);
            delaiInfo = diffDays <= 0
                ? `<span style="color:#16a34a;font-weight:600;">${te('cloturee_dans_delais')}</span>`
                : `<span style="color:#dc2626;font-weight:600;">${te('hors_delais')} (+${diffDays} ${te('jours')})</span>`;
        }
        const dateOuv = c.date_ouverture || (c.date_creation ? c.date_creation.slice(0, 10) : '');
        const rowId = `fnc_accordion_${c.id}`;
        // Sous-menu « Suivi » : la ligne ouvre directement le formulaire de
        // suivi ; ailleurs elle déplie le détail sous la ligne.
        const ouvrePac = (etatCd().currentConstSub === 'suivi') && OPEN_STATUTS.has(c.statut || '');
        const actionLigne = ouvrePac
            ? `execOpenPACSlider('${c.id}')`
            : `document.getElementById('${rowId}').style.display = document.getElementById('${rowId}').style.display === 'none' ? 'table-row' : 'none';`;
        return `<tr style="cursor:pointer;" onclick="${actionLigne}">
            <td style="white-space:nowrap;"><strong>${esc(c.reference || '')}</strong>${ouvrePac ? ''
                : ` <span style="font-size:0.7rem;color:var(--text-muted);">${icones().chevronDown}</span>`}</td>
            <td>${esc(c.prestataire_nom || '')}</td>
            <td>${esc(domNom)}</td>
            <td>${badgeGravite(c.criticite || c.gravite)}</td>
            <td style="white-space:nowrap;">${dueDate ? dateLisible(dueDate) : '-'}</td>
            <td>${dueDate ? badgeJours(dueDate) : '-'}</td>
            <td>${badgeStatut(c.statut)}</td>
            <td class="exec-etats-actions" onclick="event.stopPropagation();">
                ${(() => {
                    const st = c.statut || '';
                    const meId = (etatCd().user || {}).id || '';
                    const isVal = c.valideur_pac_id === meId || peutValider();
                    if (st === 'direct_brouillon' || st === 'direct_renvoye')
                        return `<button class="btn btn-sm btn-primary" onclick="execOpenConstatationDirecteFormById('${c.id}')" title="${te('modifier_fnc')}">${icones().edit||''}</button>`;
                    if (st === 'direct_soumis')
                        return isVal
                            ? `<button class="btn btn-sm btn-primary" onclick="execOpenConstatationDirecteSlider('${c.id}')" title="${te('valider')}">${icones().check||''}</button>`
                            : `<button class="btn btn-sm btn-outline" onclick="execOpenConstatationDirecteSlider('${c.id}')" title="Consulter">${icones().eye||''}</button>`;
                    if (st === 'direct_valide')
                        return `<button class="btn btn-sm btn-primary" onclick="execOpenConstatationDirecteSlider('${c.id}')" title="Transmettre">${icones().send||''}</button>`;
                    if (st === 'direct_rejete')
                        return `<button class="btn btn-sm btn-outline" onclick="execOpenConstatationDirecteSlider('${c.id}')" title="Consulter">${icones().eye||''}</button>`;
                    if (OPEN_STATUTS.has(st))
                        return ouvrePac ? ''
                            : `<button class="btn btn-sm btn-outline" onclick="execOpenPACSlider('${c.id}')" title="${te('suivi_pac')}">${icones().clipboard}</button>`;
                    return `<button class="btn btn-sm btn-outline" onclick="execOpenDossierSlider('${c.dossier_id}','constatations')" title="${te('dossier')}">${icones().file}</button>`;
                })()}
                ${estAdmin() ? `<button class="btn btn-sm btn-outline" style="color:#ef4444;border-color:#ef4444;padding:0.25rem 0.4rem;" onclick="execDeleteConstatation('${c.id}')" title="${te('delete')}">${icones().x}</button>` : ''}
            </td>
        </tr>
        <tr id="${rowId}" style="display:none;">
            <td colspan="8" style="padding:0.6rem 1rem;background:var(--bg);border-top:none;">
                <div style="display:grid;gap:0.5rem;font-size:0.8rem;">
                    <div><span style="font-weight:600;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;">${te('description_constatation')}</span>
                    <p style="margin:0.2rem 0 0;">${esc(c.description || c.titre || '-')}</p></div>
                    <div style="display:flex;gap:1.5rem;flex-wrap:wrap;align-items:center;">
                        <div><span style="font-weight:600;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;">${te('date_ouverture') || "Date d'ouverture"}</span><div>${dateOuv ? dateLisible(dateOuv) : '-'}</div></div>
                        <div><span style="font-weight:600;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;">${te('date_due_label')}</span><div style="color:#dc2626;font-weight:600;">${dueDate ? dateLisible(dueDate) : '-'}</div></div>
                        ${isSoldee ? `<div><span style="font-weight:600;color:var(--text-muted);font-size:0.72rem;text-transform:uppercase;">${te('date_solde')}</span><div style="color:#16a34a;font-weight:600;">${dateSolde ? dateLisible(dateSolde) : '-'}</div></div>` : ''}
                        ${delaiInfo ? `<div>${delaiInfo}</div>` : ''}
                    </div>
                    ${c.motif_rejet_pac && c.statut === 'direct_rejete' ? `<div style="margin-top:0.4rem;padding:0.4rem 0.6rem;background:#fef2f2;border-left:3px solid #dc2626;border-radius:3px;font-size:0.8rem;"><strong style="color:#dc2626;">${te('motif_rejet_label')}</strong> ${esc(c.motif_rejet_pac)}</div>` : ''}
                    ${c.motif_renvoi && c.statut === 'direct_renvoye' ? `<div style="margin-top:0.4rem;padding:0.4rem 0.6rem;background:#fff7ed;border-left:3px solid #f97316;border-radius:3px;font-size:0.8rem;"><strong style="color:#f97316;">${te('motif_renvoi_label')}</strong> ${esc(c.motif_renvoi)}</div>` : ''}
                </div>
            </td>
        </tr>`;
    }).join('');
}

// Les options de la barre de filtres, communes aux trois sous-menus.
export function _execOptionsFiltres(isPrest: boolean): Record<string, unknown> {
    return isPrest
        ? { showDomaine: false, showSecteur: false, showPrestataire: false, showStatut: false, showAnnee: true, showTrimestre: true, trimestreBoutons: true, showCriticite: true, showSearch: true }
        : { showDomaine: true, showSecteur: false, showPrestataire: true, showStatut: false, showAnnee: true, showTrimestre: true, trimestreBoutons: true, showCriticite: true, showSearch: true };
}

// La table des sous-menus « Suivi » et « En Préparation ».
function _execTableConsta(filtered: ConstaCd[]): string {
    return `<div class="card">
          <div class="exec-etats-corps" style="padding:0 0.75rem 0.75rem;overflow-x:auto;">
            <table class="exec-data-table exec-compact-table exec-etats-table"
                style="font-size:0.8rem;table-layout:fixed;min-width:920px;">
              <thead><tr>
                <th style="width:205px;">${te('ref_consta')}</th><th style="width:140px;">${te('provider')}</th>
                <th>${te('domaine')}</th><th style="width:85px;">${te('criticite')}</th>
                <th style="width:100px;">${te('date_due')}</th><th style="width:90px;">${te('echeance')}</th>
                <th style="width:100px;">${te('statut_pac')}</th>
                <th style="width:105px;text-align:center;">${te('actions')}</th>
              </tr></thead>
              <tbody>${_execRenderConstaRows(filtered)}</tbody>
            </table>
          </div>
        </div>`;
}

// Sub-menu 1 : Constatations — brouillons (avant transmission)
export function _execRenderConstaList(subNav: string): string {
    const allConstatations = etatCd().data.constatations || [];
    const isPrest = estPrestataire();
    // Statuts pré-transmission : brouillon normal + workflow direct avant transmit
    const PRE_TRANSMIT = new Set(['brouillon', 'direct_brouillon', 'direct_soumis', 'direct_valide', 'direct_rejete', 'direct_renvoye']);
    const base = allConstatations.filter(c => PRE_TRANSMIT.has(c.statut || ''));
    const filtered = _execApplyConstaFilters(base);
    const filterOpts = _execOptionsFiltres(isPrest);
    const canCreateDirect = !isPrest && (typeof window._execCanContribute === 'function' ? window._execCanContribute() : true);
    etatCd().constaExport = filtered.map((c) => c.id);
    return `<div class="page-content">
        <div class="page-header" style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap;">
            <h2 style="margin:0;">${te('consta_sub_list')}</h2>
            <div style="display:flex;gap:0.4rem;align-items:center;flex-wrap:wrap;">
            ${_execBoutonsExport()}
            ${canCreateDirect ? `<button class="btn btn-primary exec-btn-27" onclick="execOpenConstatationDirecteForm()">${icones().plus || '+'} Nouvelle Constatation</button>` : ''}
        </div>
        </div>
        ${subNav}
        ${barreFiltres('execRenderPage()', filterOpts)}
        ${_execTableConsta(filtered)}
    </div>`;
}

// Sub-menu 2 : Suivi — constatations ouvertes (post-transmission) + PAC workflow
export function _execRenderConstaSuivi(subNav: string): string {
    const allConstatations = etatCd().data.constatations || [];
    const isPrest = estPrestataire();
    // Statuts post-transmission : ouvert/ouverte (compat) + PAC + soldée
    const POST_TRANSMIT = new Set(constaEnVigueur());
    const base = allConstatations.filter(c => POST_TRANSMIT.has(c.statut || ''));
    const filtered = _execApplyConstaFilters(base);
    const filterOpts = _execOptionsFiltres(isPrest);
    etatCd().constaExport = filtered.map((c) => c.id);
    return `<div class="page-content">
        <div class="page-header" style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;flex-wrap:wrap;">
            <h2 style="margin:0;">${te('consta_sub_suivi')}</h2>
            ${_execBoutonsExport()}
        </div>
        ${subNav}
        ${barreFiltres('execRenderPage()', filterOpts)}
        ${_execTableConsta(filtered)}
    </div>`;
}
