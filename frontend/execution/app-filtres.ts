// OASIS — « Exécution de la Surveillance » (SURV) : la barre de filtres que
// partagent les listes du module, et la section repliable des formulaires
// (ADR-003, 5.c — n° 5.f.172).
//
// L'indentation est celle d'`exec-app.js` : les gabarits sur plusieurs lignes
// portent leurs blancs dans le HTML qu'ils rendent.
import type { PrestataireApp, RefApp } from './app-types';
import { EXEC_ICONS, EXEC_STATE } from './app-etat';
import { te } from './partage';
import { _esc, _escAttr, _execPrestatairesDuCompte } from './app-aides';

declare const EXEC_AVANCEMENTS: readonly string[];

/** Une combinaison disponible des quatre premiers filtres. */
interface Tuple {
    domaine: string;
    secteur: string;
    prestataire: string;
    annee: string;
}

// ══════════════════════════════════════
//  FILTER BAR (reusable)
// ══════════════════════════════════════

export function _execRenderFilterBar(onchangeFunc: string, opts?: Record<string, unknown>): string {
    opts = opts || {};
    const F = EXEC_STATE.filters;
    let domaines = EXEC_STATE.data.domaines || [];
    let secteurs = EXEC_STATE.data.secteurs || [];
    let prestataires = EXEC_STATE.data.prestataires || [];

    // Compte prestataire : la liste se borne aux prestataires auxquels il est
    // rattaché. « Tous les prestataires » ne vaut donc que pour les siens.
    const mesPrest = _execPrestatairesDuCompte();
    if (mesPrest) prestataires = prestataires.filter(p => mesPrest.includes(p.id as string));

    // Restrict domaines (and secteurs + prestataires) to those granted to the
    // user in the Portal "Gestion des accès". user.domaines is a JSON array of
    // domaine ids. An empty list means "no restriction" (admins see all).
    let userDomIds: unknown = (EXEC_STATE.user && EXEC_STATE.user.domaines) || [];
    if (typeof userDomIds === 'string') { try { userDomIds = JSON.parse(userDomIds); } catch(e) { userDomIds = []; } }
    if (Array.isArray(userDomIds) && userDomIds.length > 0) {
        const allowed = new Set(userDomIds);
        domaines = domaines.filter(d => allowed.has(d.id));
        secteurs = secteurs.filter(s => allowed.has(s.domaine_id));
        prestataires = prestataires.filter(p => allowed.has(p.domaine_id));
    }

    // ─── Dynamic cascading filters ─────────────────────────────────────────
    // Build a "tuples" dataset representing every available combination of
    // (domaine, secteur, prestataire, annee). For each filter dropdown, we
    // then narrow its options to values that still appear in tuples that
    // match the OTHER currently-selected filters (dynamic behaviour).
    const secToDom: Record<string, string | undefined> = {};
    secteurs.forEach(s => { secToDom[s.id as string] = s.domaine_id; });
    const prestById: Record<string, PrestataireApp> = {};
    prestataires.forEach(p => { prestById[p.id as string] = p; });
    const plansForFilters = EXEC_STATE.data.plansValidesPlanif || EXEC_STATE.data.plansValides || [];
    const rapports = EXEC_STATE.data.rapports || [];
    const constatations = EXEC_STATE.data.constatations || [];

    const tuples: Tuple[] = [];
    // From validated plans + their activities
    plansForFilters.forEach(pl => {
        (pl.activites || []).forEach(a => {
            const presta = prestById[a.prestataire_id as string];
            const dom = a.domaine_id || secToDom[a.secteur_id as string] || (presta && presta.domaine_id) || '';
            const sec = a.secteur_id || (presta && presta.secteur_id) || '';
            tuples.push({
                domaine: dom || '',
                secteur: sec || '',
                prestataire: a.prestataire_id || '',
                annee: pl.annee ? String(pl.annee) : ''
            });
        });
    });
    // From prestataires themselves (so they appear even without activities)
    prestataires.forEach(p => {
        tuples.push({
            domaine: p.domaine_id || '',
            secteur: p.secteur_id || '',
            prestataire: p.id as string,
            annee: ''
        });
    });
    // Years from rapports / constatations so showAnnee works outside "Plans"
    rapports.forEach(r => {
        const d = r.date_transmission || r.date_creation;
        if (d && String(d).length >= 4) {
            tuples.push({ domaine: '', secteur: '', prestataire: r.prestataire_id || '', annee: String(d).slice(0, 4) });
        }
    });
    constatations.forEach(c => {
        const d = c.date_ouverture || c.date_creation;
        if (d && String(d).length >= 4) {
            tuples.push({ domaine: '', secteur: '', prestataire: c.prestataire_id || '', annee: String(d).slice(0, 4) });
        }
    });

    const matches = (t: Tuple, excludeKey: string) => {
        if (excludeKey !== 'domaine'     && F.domaine     && t.domaine     !== F.domaine)                  return false;
        if (excludeKey !== 'secteur'     && F.secteur     && t.secteur     !== F.secteur)                  return false;
        if (excludeKey !== 'prestataire' && F.prestataire && t.prestataire !== F.prestataire)              return false;
        if (excludeKey !== 'annee'       && F.annee       && String(t.annee) !== String(F.annee))          return false;
        return true;
    };
    const availDom   = new Set<string>();
    const availSec   = new Set<string>();
    const availPrest = new Set<string>();
    const availAnnee = new Set<string>();
    tuples.forEach(t => {
        if (t.domaine     && matches(t, 'domaine'))     availDom.add(t.domaine);
        if (t.secteur     && matches(t, 'secteur'))     availSec.add(t.secteur);
        if (t.prestataire && matches(t, 'prestataire')) availPrest.add(t.prestataire);
        if (t.annee       && matches(t, 'annee'))       availAnnee.add(String(t.annee));
    });

    // Apply dynamic narrowing. Keep currently-selected value always visible
    // (so we don't orphan une sélection). Si aucune valeur ne correspond aux
    // autres filtres actifs, la liste est vide (option « Tous » uniquement) —
    // ne PAS retomber sur la liste complète, sinon des éléments hors filtre
    // (ex. un prestataire) réapparaissent quel que soit le filtre.
    const narrow = <T extends RefApp | PrestataireApp>(list: T[], idKey: 'id', availSet: Set<string>, currentVal: string): T[] => {
        return list.filter(x => availSet.has(x[idKey] as string) || x[idKey] === currentVal);
    };
    const filteredDomaines    = narrow(domaines, 'id', availDom,   F.domaine);
    let   filteredSecteurs    = narrow(secteurs, 'id', availSec,   F.secteur);
    // Keep legacy behaviour: if domaine is selected, secteurs stay limited to it.
    if (F.domaine) filteredSecteurs = filteredSecteurs.filter(s => s.domaine_id === F.domaine);
    const filteredPrestataires = narrow(prestataires, 'id', availPrest, F.prestataire);

    // Collect filter HTML so we can count them and place the reset button
    // appropriately (avoid leaving it alone on a new row).
    const filters: string[] = [];

    if (opts.showDomaine !== false) filters.push(`<select class="form-select" onchange="EXEC_STATE.filters.domaine=this.value;EXEC_STATE.filters.secteur='';${onchangeFunc}">
        <option value="">${te('all_domains')}</option>${filteredDomaines.map(d => `<option value="${d.id}" ${F.domaine===d.id?'selected':''}>${d.code} - ${_esc(d.nom)}</option>`).join('')}</select>`);

    if (opts.showSecteur !== false) filters.push(`<select class="form-select" onchange="EXEC_STATE.filters.secteur=this.value;${onchangeFunc}">
        <option value="">${te('all_sectors')}</option>${filteredSecteurs.map(s => `<option value="${s.id}" ${F.secteur===s.id?'selected':''}>${s.code} - ${_esc(s.nom)}</option>`).join('')}</select>`);

    if (opts.showPrestataire) filters.push(`<select class="form-select" onchange="EXEC_STATE.filters.prestataire=this.value;${onchangeFunc}">
        <option value="">${te('all_providers')}</option>${filteredPrestataires.map(p => `<option value="${p.id}" ${F.prestataire===p.id?'selected':''}>${_esc(p.nom)}</option>`).join('')}</select>`);

    if (opts.showAnnee) {
        // Use dynamically-narrowed set of years, with fallback to full list.
        let years: string[];
        if (availAnnee.size > 0) {
            years = [...availAnnee];
            if (F.annee && !availAnnee.has(String(F.annee))) years.push(String(F.annee));
        } else {
            const yearSet = new Set(plansForFilters.map(p => p.annee).filter(Boolean).map(String));
            rapports.forEach(r => {
                const d = r.date_transmission || r.date_creation;
                if (d && String(d).length >= 4) yearSet.add(String(d).slice(0, 4));
            });
            constatations.forEach(c => {
                const d = c.date_ouverture || c.date_creation;
                if (d && String(d).length >= 4) yearSet.add(String(d).slice(0, 4));
            });
            years = [...yearSet];
        }
        years = years.filter(Boolean).sort((a, b) => Number(b) - Number(a));
        filters.push(`<select class="form-select" onchange="EXEC_STATE.filters.annee=this.value;${onchangeFunc}">
            <option value="">${te('all_years')}</option>${years.map(y => `<option value="${y}" ${String(F.annee)===String(y)?'selected':''}>${y}</option>`).join('')}</select>`);
    }

    if (opts.showTrimestre && !opts.trimestreBoutons) {
        filters.push(`<select class="form-select" onchange="EXEC_STATE.filters.trimestre=this.value;${onchangeFunc}">
            <option value="">${te('all_trimestres')}</option>
            <option value="1" ${F.trimestre==='1'?'selected':''}>T1 (Jan-Mar)</option>
            <option value="2" ${F.trimestre==='2'?'selected':''}>T2 (Avr-Jun)</option>
            <option value="3" ${F.trimestre==='3'?'selected':''}>T3 (Jul-Sep)</option>
            <option value="4" ${F.trimestre==='4'?'selected':''}>T4 (Oct-Dec)</option>
        </select>`);
    }

    if (opts.showCriticite) {
        // Values must match what is stored in the DB (see FNC form): mineure/majeure/critique
        const crits = [
            { value: 'critique', label: te('critique') },
            { value: 'majeure',  label: te('majeur')  },
            { value: 'mineure',  label: te('mineur')  }
        ];
        filters.push(`<select class="form-select" onchange="EXEC_STATE.filters.criticite=this.value;${onchangeFunc}">
            <option value="">${te('all_criticalities')}</option>
            ${crits.map(c => `<option value="${c.value}" ${F.criticite===c.value?'selected':''}>${c.label}</option>`).join('')}
        </select>`);
    }

    if (opts.showTypeSupervision) {
        const typesSup = EXEC_STATE.data.typesSupervision || [];
        filters.push(`<select class="form-select" onchange="EXEC_STATE.filters.type_supervision=this.value;${onchangeFunc}">
            <option value="">${te('all_types_supervision')}</option>
            ${typesSup.map(t => `<option value="${t.id}" ${F.type_supervision===t.id?'selected':''}>${_esc(t.type_supervision || t.libelle || t.nom || t.id)}</option>`).join('')}
        </select>`);
    }

    if (opts.showModeSupervision) {
        const modesSup = EXEC_STATE.data.modesSupervision || [];
        filters.push(`<select class="form-select" onchange="EXEC_STATE.filters.mode_supervision=this.value;${onchangeFunc}">
            <option value="">${te('all_modes_supervision')}</option>
            ${modesSup.map(m => `<option value="${m.id}" ${F.mode_supervision===m.id?'selected':''}>${_esc(m.mode || m.libelle || m.nom || m.id)}</option>`).join('')}
        </select>`);
    }

    // Avancement : les quatre niveaux du module, là où le statut du circuit
    // demandait de connaître les étapes une à une.
    if (opts.showAvancement) {
        filters.push(`<select class="form-select" onchange="EXEC_STATE.filters.avancement=this.value;${onchangeFunc}">
            <option value="">${te('tous_avancements')}</option>
            ${EXEC_AVANCEMENTS.map(n => `<option value="${n}" ${F.avancement === n ? 'selected' : ''}>${te('avancement_' + n)}</option>`).join('')}
        </select>`);
    }

    if (opts.showStatut) {
        const statuts = (opts.statutOptions || ['brouillon','soumis','valide','rejete','envoye','acte']) as string[];
        filters.push(`<select class="form-select" onchange="EXEC_STATE.filters.statut=this.value;${onchangeFunc}">
            <option value="">${te('all_statuses')}</option>${statuts.map(s => `<option value="${s}" ${F.statut===s?'selected':''}>${te(s)}</option>`).join('')}</select>`);
    }

    if (opts.showSearch !== false) filters.push(`<input type="text" class="form-input" id="exec-filter-search" placeholder="${te('search')}" value="${_escAttr(F.search)}" oninput="_pesSearchInput(this, () => { EXEC_STATE.filters.search=document.getElementById('exec-filter-search').value; ${onchangeFunc} })">`);

    const barClass = (filters.length > 0 && filters.length % 6 === 0) ? 'filter-bar filter-bar--align-reset' : 'filter-bar';
    let html = `<div class="${barClass}">`;
    html += filters.join('');
    html += `<button class="btn-icon-reset" onclick="execResetFilters()" title="${te('reset_filters')}" aria-label="${te('reset_filters')}">${EXEC_ICONS.reset}</button>`;
    html += '</div>';
    // Trimestres en rangée de boutons, sous les listes, à la manière des
    // années du tableau de bord : les quatre se lisent d'un coup d'œil.
    if (opts.showTrimestre && opts.trimestreBoutons) {
        const retenu = String(F.trimestre || '');
        html += `
    <div class="oasis-annees">
        <button type="button" class="oasis-annee${retenu ? '' : ' actif'}"
                onclick="EXEC_STATE.filters.trimestre='';${onchangeFunc}">${te('all_trimestres')}</button>
        ${['1', '2', '3', '4'].map(q => `<button type="button" class="oasis-annee${retenu === q ? ' actif' : ''}"
                onclick="EXEC_STATE.filters.trimestre='${q}';${onchangeFunc}">${te('trimestre_n', q)}</button>`).join('')}
    </div>`;
    }
    return html;
}

// ══════════════════════════════════════
//  FORM SECTION ACCORDION
// ══════════════════════════════════════

// `badge` : compteur ou mention affichée à droite du titre ; `aide` : ligne
// d'explication sous l'en-tête de la section.
export function _execFormSection(letter: string, titleKey: string, bodyHtml: string, expanded?: unknown, badge?: unknown, aide?: unknown): string {
    const exp = expanded ? ' expanded' : '';
    return `
    <div class="exec-form-section${exp}" id="exec-section-${letter}">
        <div class="exec-form-section-header" onclick="this.parentElement.classList.toggle('expanded')">
            <span class="exec-form-section-letter">${letter}</span>
            <span class="exec-form-section-title">${te(titleKey)}</span>
            ${aide ? `<span class="exec-form-section-aide" title="${_escAttr(aide)}">${aide}</span>` : ''}
            ${badge ? `<span class="exec-form-section-badge">${badge}</span>` : ''}
            <span class="exec-form-section-chevron">${EXEC_ICONS.chevronDown}</span>
        </div>
        <div class="exec-form-section-body">${bodyHtml}</div>
    </div>`;
}
