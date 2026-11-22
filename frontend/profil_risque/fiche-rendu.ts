// OASIS — « Profils de Risque » (PR) — la fiche d'une évaluation : son corps, son entête, ses onglets et sa barre d'actions
// (ADR-003, 5.c — n° 5.f.135).
//
// Une partie de `pr-evaluation-fiche.js`, convertie à la lettre : le balisage est
// rendu caractère pour caractère, chaque requête part avec le même corps. Le
// document imprimé reste en français seulement : la maîtrise d'ouvrage l'a
// tranché le 3 octobre 2026, ce n'est pas un oubli.
import type { ContexteFiche } from './fiche-contexte';
import type { GeneralitesPr, SousActivitePr } from './formes';
import type { EvaluateurPr } from './nouvelle-evaluation';
import { requis, t } from './partage';

declare global {
  interface Window {
    /** Le chargement différé d'un onglet de réunion, à lancer une fois la fiche posée. */
    _evalPendingLoader?: { kind: string; evalId: string; prestataireId?: string | undefined } | null;
  }
}

// Corps de la fiche : barre d'outils, rappel d'un renvoi, entête et onglets.
export function _prEvalCorpsHtml(c: ContexteFiche): string {
    const { ev, evalId } = c;
    let bodyHtml = _prEvalEnteteHtml(c);

    // Inner tabs: Généralités + 3 indicator types
    const activeTab = window._evalDetailTab || 'generalites';
    bodyHtml += _prEvalOngletsHtml(c, activeTab);

    bodyHtml += '<div id="evalModalBody">';

    // Render content based on active tab
    if (activeTab === 'generalites') {
        bodyHtml += _prEvalGeneralitesHtml(c);
    } else if (activeTab === 'conformite') {
        bodyHtml += _prEvalConformiteHtml(c);
    } else if (activeTab === 'performance') {
        bodyHtml += _prEvalPerformanceHtml(c);
    } else if (activeTab === 'complexite') {
        bodyHtml += _prEvalComplexiteHtml(c);
    } else if (activeTab === 'reunion_evaluateurs') {
        // Phase 3 — §4.2.2.e : placeholder, loader called after slicer rendered
        bodyHtml += `<div id="reunionEvalContent" style="padding:0.5rem 0.25rem;">
            <div style="color:var(--text-muted);font-size:0.85rem;">${t('loading_meetings')}</div>
        </div>`;
        window._evalPendingLoader = { kind: 'reunion_evaluateurs', evalId };
    } else if (activeTab === 'reunion_prestataire') {
        // Phase 5 — §4.2.2.g : placeholder, loader called after slicer rendered
        bodyHtml += `<div id="reunionPrestContent" style="padding:0.5rem 0.25rem;">
            <div style="color:var(--text-muted);font-size:0.85rem;">Chargement...</div>
        </div>`;
        window._evalPendingLoader = { kind: 'reunion_prestataire', evalId, prestataireId: ev.prestataire_id };
    } else {
        window._evalPendingLoader = null;
    }

    bodyHtml += '</div>';
    return bodyHtml;
}

// Entête de la fiche : barre d'outils, rappel d'un renvoi, métadonnées et
// bandeaux des trois familles d'indicateurs.
export function _prEvalEnteteHtml(c: ContexteFiche): string {
    const { renderEvalCriteria, renderEvalIndicator, _escapeHtml, compileIndicatorStatus } = c;
    const {
        D, ev, prest, sect, sas, indices,
        isReadonly, currentUserId, isValidator, isDraftMode, g, confInds,
        perfInds, confCount, perfCount, compCount, confTotal, perfTotal,
        compTotal, sumConf, sumPerf, sumComp, maxConf, maxPerf,
        maxComp, evalId,
    } = c;

    let toolbarHtml = `<div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:1rem;align-items:center;">
        ${requis('renderEvalProcessSteps')(ev)}
        <span style="margin-left:auto;"></span>
        <button class="btn btn-primary btn-sm" onclick="exportEvalExcel('${evalId}')" title="Exporter Excel">${window.ICONS['file_excel']} Exporter Excel</button>
        <button class="btn btn-primary btn-sm" onclick="exportEvalPDF('${evalId}')" title="Exporter PDF">${window.ICONS['download']} Exporter PDF</button>
        <button class="btn btn-primary btn-sm" onclick="document.getElementById('evalImportFile').click();" title="Importer">${window.ICONS['upload']} Importer</button>
        <input type="file" id="evalImportFile" accept=".xlsx,.xls" style="display:none" onchange="importEvalExcel(event,'${evalId}','conformite')">
        <button class="btn btn-primary btn-sm btn-icon-only" onclick="expandCollapseAll('evalModalBody',true)" title="${t('expand_all')}" aria-label="${t('expand_all')}">${requis('ICON_EXPAND')}</button>
        <button class="btn btn-primary btn-sm btn-icon-only" onclick="expandCollapseAll('evalModalBody',false)" title="${t('collapse_all')}" aria-label="${t('collapse_all')}">${requis('ICON_COLLAPSE')}</button>
    </div>`;

    // Renvoi comment block (Chap. 4 §4.2.2.f) — visible when statut='renvoyee'
    const renvoiHeader = (ev.statut === 'renvoyee' && (ev.commentaire_directeur || '').trim())
        ? `<div style="background:#fee2e2;border-left:4px solid #dc2626;border-radius:6px;padding:0.6rem 0.85rem;margin-bottom:0.6rem;">
            <div style="font-weight:700;color:#991b1b;font-size:0.88rem;">${t('eval_returned_banner')}</div>
            <div style="font-size:0.78rem;color:#7f1d1d;margin-top:0.15rem;">${ev.date_revue_directeur ? 'Le ' + window.formatDate(ev.date_revue_directeur) : ''}</div>
            <div style="font-size:0.88rem;margin-top:0.4rem;white-space:pre-wrap;color:#7f1d1d;"><strong>Motif :</strong> ${_escapeHtml(ev.commentaire_directeur)}</div>
          </div>`
        : '';

    // Statut = étape en cours du fil d'avancement ; seule la couleur dépend du
    // statut technique (Chap. 4 §4.2.2.f).
    const statusClsHdr: Record<string, string | undefined> = {
        brouillon: 'badge-draft', soumis_directeur: 'badge-warning', renvoyee: 'badge-danger',
        acceptee: 'badge-info', cloturee: 'badge-info', rejetee: 'badge-danger', valide: 'badge-validated',
    };
    const smHdr = { cls: statusClsHdr[ev.statut as string] || 'badge-draft', lbl: requis('evalStatutLabel')(ev) };
    const stepDate = requis('evalStepDate')(ev);

    // Toolbar at top, then compact metadata row, then KPI bandeaux
    let bodyHtml = `${toolbarHtml}
    ${renvoiHeader}
    <div class="eval-meta-row" style="display:flex;flex-wrap:wrap;gap:0.75rem 1.25rem;align-items:baseline;font-size:0.82rem;margin-bottom:0.5rem;">
        <div><span style="color:var(--text-muted);">${t('provider')}:</span> <strong>${prest?.nom || '-'}</strong></div>
        <div><span style="color:var(--text-muted);">${t('sector')}:</span> ${sect?.nom || '-'}</div>
        <div><span style="color:var(--text-muted);">${t('status')}:</span> <span class="badge ${smHdr.cls}" style="padding:1px 8px;">${smHdr.lbl}</span></div>
        <div><span style="color:var(--text-muted);">${t('date')}:</span> <span title="Date de lancement de l'étape « ${smHdr.lbl} »">${stepDate ? window.formatDate(stepDate) : '-'}</span></div>
    </div>
    <div style="display:${isValidator ? 'grid' : 'none'};grid-template-columns:repeat(3,1fr);gap:0.4rem;margin-bottom:0.4rem;">
        <div style="padding:0.3rem 0.55rem;background:var(--bg);border-radius:6px;border-left:3px solid #3182ce;font-size:0.78rem;line-height:1.35;">
            <strong style="color:#3182ce;">${t('conformity')}</strong>
            ${isValidator ? `&nbsp;·&nbsp; Taux: <strong id="evalTauxConf">${g.tauxConf !== undefined ? (g.tauxConf*100).toFixed(1)+'%' : '-'}</strong>
            &nbsp;·&nbsp; IDC: <span id="evalIdcG">${g.idc_g || '-'}</span>
            &nbsp;·&nbsp; Notes: <strong id="evalSumConf">${sumConf}</strong>/${maxConf}
            <span style="color:var(--text-muted);margin-left:0.35rem;">(<span id="evalCntConf">${confCount}</span>/${confTotal})</span>` : ''}
        </div>
        ${isValidator ? `<div style="padding:0.3rem 0.55rem;background:var(--bg);border-radius:6px;border-left:3px solid #059669;font-size:0.78rem;line-height:1.35;">
            <strong style="color:#059669;">${t('performance')}</strong>
            &nbsp;·&nbsp; Taux: <strong id="evalTauxPerf">${g.tauxPerf !== undefined ? (g.tauxPerf*100).toFixed(1)+'%' : '-'}</strong>
            &nbsp;·&nbsp; IDP: <span id="evalIdpG">${g.idp_g || '-'}</span>
            &nbsp;·&nbsp; Notes: <strong id="evalSumPerf">${sumPerf}</strong>/${maxPerf}
            <span style="color:var(--text-muted);margin-left:0.35rem;">(<span id="evalCntPerf">${perfCount}</span>/${perfTotal})</span>
        </div>
        <div style="padding:0.3rem 0.55rem;background:var(--bg);border-radius:6px;border-left:3px solid #d97706;font-size:0.78rem;line-height:1.35;">
            <strong style="color:#d97706;">${t('complexity')}</strong>
            &nbsp;·&nbsp; Taux: <strong id="evalTauxComp">${g.tauxComp !== undefined ? (g.tauxComp*100).toFixed(1)+'%' : '-'}</strong>
            &nbsp;·&nbsp; IDE: <span id="evalIdeG">${g.ide_g || '-'}</span>
            &nbsp;·&nbsp; Notes: <strong id="evalSumComp">${sumComp}</strong>/${maxComp}
            <span style="color:var(--text-muted);margin-left:0.35rem;">(<span id="evalCntComp">${compCount}</span>/${compTotal})</span>
        </div>` : ''}
    </div>
    <hr style="border:none;border-top:1px solid var(--border);margin:0.25rem 0 0.6rem;">`;
    return bodyHtml;
}

// Onglets de la fiche : Généralités, les trois familles d'indicateurs, puis les réunions.
export function _prEvalOngletsHtml(c: ContexteFiche, activeTab: string): string {
    const { renderEvalCriteria, renderEvalIndicator, _escapeHtml, compileIndicatorStatus } = c;
    const {
        D, ev, prest, sect, sas, indices,
        isReadonly, currentUserId, isValidator, isDraftMode, g, confInds,
        perfInds, confCount, perfCount, compCount, confTotal, perfTotal,
        compTotal, sumConf, sumPerf, sumComp, maxConf, maxPerf,
        maxComp, evalId,
    } = c;
    let bodyHtml = '';
    bodyHtml += `<div class="eval-inner-tabs" style="display:flex;gap:0;margin-bottom:1rem;border-bottom:2px solid var(--border);">
        <button class="eval-tab-btn ${activeTab === 'generalites' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','generalites')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'generalites' ? '700' : '400'};color:${activeTab === 'generalites' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'generalites' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            ${t('tab_generalites')}
        </button>
        <button class="eval-tab-btn ${activeTab === 'conformite' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','conformite')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'conformite' ? '700' : '400'};color:${activeTab === 'conformite' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'conformite' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            ${t('eval_tab_conf')} ${isValidator ? `<span style="font-size:0.75rem;opacity:0.7;">(${confCount}/${confTotal})</span>` : ''}
        </button>
        <button class="eval-tab-btn ${activeTab === 'performance' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','performance')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'performance' ? '700' : '400'};color:${activeTab === 'performance' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'performance' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            ${t('eval_tab_perf')} ${isValidator ? `<span style="font-size:0.75rem;opacity:0.7;">(${perfCount}/${perfTotal})</span>` : ''}
        </button>
        <button class="eval-tab-btn ${activeTab === 'complexite' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','complexite')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'complexite' ? '700' : '400'};color:${activeTab === 'complexite' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'complexite' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            ${t('eval_tab_comp')} ${isValidator ? `<span style="font-size:0.75rem;opacity:0.7;">(${compCount}/${compTotal})</span>` : ''}
        </button>
        ${isValidator ? `<button class="eval-tab-btn ${activeTab === 'reunion_evaluateurs' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','reunion_evaluateurs')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'reunion_evaluateurs' ? '700' : '400'};color:${activeTab === 'reunion_evaluateurs' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'reunion_evaluateurs' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            Consolidation
        </button>` : ''}
        ${(isValidator && ['acceptee', 'cloturee', 'valide'].includes(ev.statut as string)) ? `<button class="eval-tab-btn ${activeTab === 'reunion_prestataire' ? 'active' : ''}" onclick="switchEvalTab('${evalId}','reunion_prestataire')" style="padding:0.5rem 1.25rem;border:none;background:none;cursor:pointer;font-weight:${activeTab === 'reunion_prestataire' ? '700' : '400'};color:${activeTab === 'reunion_prestataire' ? 'var(--primary)' : 'var(--text-muted)'};border-bottom:2px solid ${activeTab === 'reunion_prestataire' ? 'var(--primary)' : 'transparent'};margin-bottom:-2px;font-size:0.9rem;">
            ${t('provider_meeting_tab')}
        </button>` : ''}
    </div>`;
    return bodyHtml;
}

// Onglet « Généralités » : les champs libres du rapport et les évaluateurs désignés.
export function _prEvalGeneralitesHtml(c: ContexteFiche): string {
    const { renderEvalCriteria, renderEvalIndicator, _escapeHtml, compileIndicatorStatus } = c;
    const {
        D, ev, prest, sect, sas, indices,
        isReadonly, currentUserId, isValidator, isDraftMode, g, confInds,
        perfInds, confCount, perfCount, compCount, confTotal, perfTotal,
        compTotal, sumConf, sumPerf, sumComp, maxConf, maxPerf,
        maxComp, evalId,
    } = c;
    let bodyHtml = '';
    const gen = ev.generalites || {};
    // Chaque champ est une pièce du rapport : son libellé au-dessus, sa
    // saisie en dessous, la mise en forme dans la feuille du module.
    const fld = (id: string, key: keyof GeneralitesPr, labelKey: string, defaultValue?: string): string =>
        `<div class="pr-gen-champ">
            <label for="${id}">${t(labelKey)}</label>
            <textarea id="${id}" class="auto-grow eval-gen-field" rows="4" data-key="${key}"
                ${isReadonly ? 'readonly' : ''}>${gen[key] || defaultValue || ''}</textarea>
        </div>`;

    // Designated evaluators selector — editable only by Validateur/Administrateur.
    // Eligible roles: M1_Contributeur, M1_Validateur, M1_Administrateur
    // Restricted to the eval's domain (or users with no domain restriction).
    // Source : Gestion des Droits du module. Sont éligibles les utilisateurs
    // ayant le module dans leurs accès et un privilège Contributeur,
    // Validateur ou Administrateur couvrant le domaine ET le secteur du
    // prestataire évalué. Les SUPERADMIN du portail sont exclus (côté serveur).
    const evalDom = ev.domaine_id || '';
    const evalSec = ev.secteur_id || '';
    const eligibleUsers = (requis('evalEligibleEvaluators')(evalDom, evalSec) || [])
        .filter(u => u.id !== currentUserId);
    const eligibleLoading = requis('evalEligibleEvaluators')(evalDom, evalSec) === null;
    const designated = ev.evaluateurs_designes || [];
    const nbMin = (ev.nb_evaluateurs_min !== undefined && ev.nb_evaluateurs_min !== null) ? Number(ev.nb_evaluateurs_min) : 3;
    // Never expose raw user ids in the UI (§ requirement)
    // « NOM Prénom », jamais l'adresse e-mail
    const userName = (u: EvaluateurPr): string | undefined => {
        const full = `${(u.nom || '').trim()} ${(u.prenom || '').trim()}`.trim();
        if (full) return full;
        if (u.fullName) return u.fullName;
        if (u.nom_utilisateur) return u.nom_utilisateur;
        if (u.email) return u.email.split('@')[0];
        return '(sans nom)';
    };
    const nbCount = designated.length;
    const countBadge = (() => {
        if (nbMin <= 0) return '';
        const ok = nbCount >= nbMin;
        const color = ok ? '#059669' : '#d97706';
        const txt = ok ? `${nbCount}/${nbMin} évaluateurs désignés ✓` : `${nbCount}/${nbMin} évaluateurs désignés (minimum non atteint)`;
        return `<span style="display:inline-block;background:${color}20;color:${color};border:1px solid ${color}55;border-radius:4px;padding:0.1rem 0.5rem;font-size:0.75rem;font-weight:600;margin-left:0.5rem;">${txt}</span>`;
    })();
    let evalSelector = '';
    if (isValidator && !isReadonly) {
        evalSelector = `<div class="pr-gen-champ pr-gen-champ-court">
            <label for="evalNbMin">${t('min_assessors')}</label>
            <div class="pr-gen-nb">
                <input type="number" id="evalNbMin" min="0" max="20" value="${nbMin}">
                <span class="pr-gen-aide">${t('aucun_minimum')}</span>
            </div>
        </div>
        <div class="pr-gen-champ">
            <label>${t('designated_assessors')} <span class="pr-gen-aide">${t('perf_comp_hint')}</span> ${countBadge}</label>
            <ul id="evalDesignesBox" class="pr-gen-designes">
                ${eligibleUsers.length ? eligibleUsers.map(u => `
                    <li>
                        <input type="checkbox" class="eval-designe-cb" id="cb_eval_${u.id}" data-uid="${u.id}" ${designated.includes(u.id as string) ? 'checked' : ''}>
                        <label for="cb_eval_${u.id}" title="${_escapeHtml(u.privilege || '')}">${_escapeHtml(userName(u))}</label>
                    </li>`).join('')
                    : `<li class="pr-gen-vide">${t(eligibleLoading ? 'loading_eligible' : 'no_eligible_user')}</li>`}
            </ul>
        </div>`;
    } else if (designated.length) {
        const items = designated.map(uid => {
            const u = requis('evalUserById')(uid) || { id: uid };
            return `<span class="pr-gen-jeton">${_escapeHtml(userName(u))}</span>`;
        }).join('');
        evalSelector = `<div class="pr-gen-champ">
            <label>Évaluateurs désignés ${countBadge}</label>
            <div class="pr-gen-jetons">${items}</div>
        </div>`;
    }

    // Pre-fill "Liste des évaluateurs" with selected evaluator names (one per line, prefixed "- ")
    const designatedDefaultList = designated.map(uid => {
        const u = requis('evalUserById')(uid);
        return u ? ' - ' + userName(u) : '';
    }).filter(Boolean).join('\n');

    // Les sept champs libres du rapport se lisaient à la file, sans rien
    // qui dise à quoi chacun sert. Ils se rangent en trois temps : le cadre
    // posé, les personnes qui y prennent part, puis ce que l'évaluation en
    // conclut.
    const bloc = (titreKey: string, contenu: string): string => `<section class="pr-gen-bloc">
        <h4>${t(titreKey)}</h4>
        ${contenu}
    </section>`;

    bodyHtml += `<div class="pr-gen">
        ${bloc('gen_sec_cadre', `<div class="pr-gen-duo">
            ${fld('genIntroduction', 'introduction', 'gen_introduction')}
            ${fld('genSources', 'sources', 'gen_sources')}
        </div>`)}
        ${bloc('gen_sec_participants', `${evalSelector}
        <div class="pr-gen-duo">
            ${fld('genEvaluateurs', 'evaluateurs', 'gen_evaluateurs', designatedDefaultList)}
            ${fld('genParties', 'parties', 'gen_parties')}
        </div>`)}
        ${bloc('gen_sec_analyse', `${fld('genResume', 'resume', 'gen_resume')}
        ${fld('genActions', 'actions', 'gen_actions')}
        ${fld('genConclusion', 'conclusion', 'gen_conclusion')}`)}
    </div>`;
    return bodyHtml;
}

// Onglet « Conformité » : une section par sous-activité.
export function _prEvalConformiteHtml(c: ContexteFiche): string {
    const { renderEvalCriteria, renderEvalIndicator, _escapeHtml, compileIndicatorStatus } = c;
    const {
        D, ev, prest, sect, sas, indices,
        isReadonly, currentUserId, isValidator, isDraftMode, g, confInds,
        perfInds, confCount, perfCount, compCount, confTotal, perfTotal,
        compTotal, sumConf, sumPerf, sumComp, maxConf, maxPerf,
        maxComp, evalId,
    } = c;
    let bodyHtml = '';
    const indicators = confInds;
    if (sas.length && indicators.length) {
        sas.forEach((sa, saIdx) => {
            const saRes = ev.resultats?.sousActivites?.[sa.id] || {};
            const saTaux = saRes.tauxConf !== undefined ? (saRes.tauxConf * 100).toFixed(1) + '%' : '-';
            const saIdc = saRes.idc_s || '-';
            const saAccId = `evalSa_conf_${saIdx}`;
            const saConfSum = indicators.reduce((s, ind) => s + (ev.notes_conf?.[`${sa.id}_${ind.id}`] || 0), 0);
            const saConfMax = indicators.length * 3;
            // Conformité is scored by the validator only — hide aggregate stats for non-validators
            // so designated evaluators don't see partial validator data.
            const _confStats = isValidator
                ? `Notes: <strong id="evalSaSum_conf_${sa.id}">${saConfSum}</strong>/${saConfMax} | Taux: <span id="evalSaTaux_conf_${sa.id}">${saTaux}</span> | idc: <span id="evalSaIdc_${sa.id}">${saIdc}</span>`
                : '';
            bodyHtml += `<div class="accordion-item" style="margin-bottom:0.5rem;">
                <div class="accordion-header" data-acc-id="${saAccId}" onclick="toggleAccordion('${saAccId}')" style="padding:0.5rem 0.75rem;">
                    <span class="chevron">${window.ICONS['chevron']}</span>
                    <span class="acc-title" style="font-weight:700;">${window.escapeHtml(`${sa.code} - ${sa.nom}`)}</span>
                    <span style="margin-left:auto;font-size:0.8rem;color:var(--text-muted);">${_confStats}</span>
                </div>
                <div class="accordion-body" id="acc-body-${saAccId}">`;
            indicators.forEach(ind => {
                const noteKey = `${sa.id}_${ind.id}`;
                bodyHtml += renderEvalIndicator(ind, 'notes_conf', noteKey, false);
            });
            bodyHtml += `</div></div>`;
        });
    } else {
        bodyHtml += `<div class="text-center">${t('no_data')}</div>`;
    }
    return bodyHtml;
}

// Onglet « Performance » : les indicateurs du secteur.
export function _prEvalPerformanceHtml(c: ContexteFiche): string {
    const { renderEvalCriteria, renderEvalIndicator, _escapeHtml, compileIndicatorStatus } = c;
    const {
        D, ev, prest, sect, sas, indices,
        isReadonly, currentUserId, isValidator, isDraftMode, g, confInds,
        perfInds, confCount, perfCount, compCount, confTotal, perfTotal,
        compTotal, sumConf, sumPerf, sumComp, maxConf, maxPerf,
        maxComp, evalId,
    } = c;
    let bodyHtml = '';
    const indicators = perfInds;
    if (indicators.length && sect) {
        // Performance indicators are scoped at the secteur level (not per sous-activité).
        // Source des notes selon le rôle : brouillon de l'évaluateur ou notes publiées.
        const _src = requis('evalNotesSource')(ev, 'perf');
        const saAccId = `evalSa_perf_${sect.id}`;
        const saPerfSum = indicators.reduce((s, ind) => s + (_src[ind.id] || 0), 0);
        const saPerfMax = indicators.length * 3;
        let saTauxPerf, saIdp;
        const _ind = D.indices || {};
        if (isDraftMode) {
            const _t = saPerfMax > 0 ? (saPerfSum / saPerfMax) : 0;
            saTauxPerf = saPerfSum > 0 ? (_t * 100).toFixed(1) + '%' : '-';
            saIdp = (typeof window.getIndice3Levels === 'function' && saPerfSum > 0)
                ? requis('getIndice3Levels')(_t, _ind.perf1 || 0.8, _ind.perf2 || 0.5) : '-';
        } else {
            const gRes = ev.resultats?.global || {};
            saTauxPerf = gRes.tauxPerf !== undefined ? (gRes.tauxPerf * 100).toFixed(1) + '%' : '-';
            saIdp = gRes.idp_g || '-';
        }
        bodyHtml += `<div class="accordion-item" style="margin-bottom:0.5rem;">
            <div class="accordion-header expanded" data-acc-id="${saAccId}" onclick="toggleAccordion('${saAccId}')" style="padding:0.5rem 0.75rem;">
                <span class="chevron expanded">${window.ICONS['chevron']}</span>
                <span class="acc-title" style="font-weight:700;">${sect.code || ''} - ${sect.nom || ''}</span>
                <span style="margin-left:auto;font-size:0.8rem;color:var(--text-muted);">Notes: <strong id="evalSaSum_perf_${sect.id}">${saPerfSum}</strong>/${saPerfMax} | Taux: <span id="evalSaTaux_perf_${sect.id}">${saTauxPerf}</span> | idp: <span id="evalSaIdp_${sect.id}">${saIdp}</span></span>
            </div>
            <div class="accordion-body expanded" id="acc-body-${saAccId}">`;
        indicators.forEach(ind => {
            bodyHtml += renderEvalIndicator(ind, 'notes_perf', ind.id, false);
        });
        bodyHtml += `</div></div>`;
    } else {
        bodyHtml += `<div class="text-center">${t('no_data')}</div>`;
    }
    return bodyHtml;
}

// Onglet « Complexité » : une section par sous-activité qui en porte.
export function _prEvalComplexiteHtml(c: ContexteFiche): string {
    const { renderEvalCriteria, renderEvalIndicator, _escapeHtml, compileIndicatorStatus } = c;
    const {
        D, ev, prest, sect, sas, indices,
        isReadonly, currentUserId, isValidator, isDraftMode, g, confInds,
        perfInds, confCount, perfCount, compCount, confTotal, perfTotal,
        compTotal, sumConf, sumPerf, sumComp, maxConf, maxPerf,
        maxComp, evalId,
    } = c;
    let bodyHtml = '';
    sas.forEach((sa, saIdx) => {
        const indicators = (D.indComplex || []).filter(i => i.sous_activite_id === sa.id && i.actif !== false);
        if (!indicators.length) return;
        const saRes = ev.resultats?.sousActivites?.[sa.id] || {};
        // In draft mode (designated non-validator), the bandeau reflects the current
        // evaluator's own draft notes, not the published final notes.
        const _src = requis('evalNotesSource')(ev, 'comp');
        const saAccId = `evalSa_comp_${saIdx}`;
        const saCompSum = indicators.reduce((s, ind) => s + (_src[ind.id] || 0), 0);
        const saCompMax = indicators.length * 3;
        let saTaux, saIde;
        if (isDraftMode) {
            const _t = saCompMax > 0 ? (saCompSum / saCompMax) : 0;
            saTaux = saCompSum > 0 ? (_t * 100).toFixed(1) + '%' : '-';
            const _ind = D.indices || {};
            saIde = (typeof window.getIndice3Levels === 'function' && saCompSum > 0)
                ? requis('getIndice3Levels')(_t, _ind.expo1 || 0.8, _ind.expo2 || 0.5) : '-';
        } else {
            saTaux = saRes.tauxComp !== undefined ? (saRes.tauxComp * 100).toFixed(1) + '%' : '-';
            saIde = saRes.ide_s || '-';
        }
        bodyHtml += `<div class="accordion-item" style="margin-bottom:0.5rem;">
            <div class="accordion-header" data-acc-id="${saAccId}" onclick="toggleAccordion('${saAccId}')" style="padding:0.5rem 0.75rem;">
                <span class="chevron">${window.ICONS['chevron']}</span>
                <span class="acc-title" style="font-weight:700;">${window.escapeHtml(`${sa.code} - ${sa.nom}`)}</span>
                <span style="margin-left:auto;font-size:0.8rem;color:var(--text-muted);">Notes: <strong id="evalSaSum_comp_${sa.id}">${saCompSum}</strong>/${saCompMax} | Taux: <span id="evalSaTaux_comp_${sa.id}">${saTaux}</span> | ide: <span id="evalSaIde_${sa.id}">${saIde}</span></span>
            </div>
            <div class="accordion-body" id="acc-body-${saAccId}">`;
        indicators.forEach(ind => {
            bodyHtml += renderEvalIndicator(ind, 'notes_comp', ind.id, true);
        });
        bodyHtml += `</div></div>`;
    });
    return bodyHtml;
}

// Barre d'actions : enregistrement, soumission et décisions du circuit.
export function _prEvalPiedHtml(c: ContexteFiche): string {
    const { _escapeHtml } = c;
    const {
        ev, prest, isReadonly, currentUserId, isValidator, isDraftMode,
        allThreeScored, evalId,
    } = c;

    // Smaller buttons in the footer (reduced ~1/4)
    const _bs = 'style="padding:0.28rem 0.85rem;font-size:0.82rem;"';
    let footerHtml = `<button class="btn btn-outline" ${_bs} onclick="closeSlicer()">${t('cancel')}</button>`;
    const canValidate = allThreeScored;
    // Acteur du circuit : privilège Validateur ou Gestionnaire sur le secteur
    const isWorkflowActor = isValidator;
    // Save button — when indicators are editable OR comments are editable (soumis_directeur)
    if (!isReadonly || ev.statut === 'soumis_directeur') {
        const _saveLabel = isDraftMode ? 'Brouillon' : t('save');
        footerHtml += `<button class="btn btn-primary" ${_bs} onclick="saveEvalScores('${evalId}')" title="${isDraftMode ? 'Enregistrer mes notes en brouillon (privées)' : ''}">${window.ICONS['check']} ${_saveLabel}</button>`;
        // Designated non-validator: also offer "Soumettre mes notes" → promotes private draft to published (visible to validator)
        if (isDraftMode && !['valide','cloturee','rejetee','soumis_directeur','acceptee'].includes(ev.statut as string)) {
            const _myPerfPub = ev.notes_per_evaluator?.perf?.[currentUserId] || {};
            const _myCompPub = ev.notes_per_evaluator?.comp?.[currentUserId] || {};
            const _alreadySubmitted = Object.keys(_myPerfPub).length > 0 || Object.keys(_myCompPub).length > 0;
            if (!_alreadySubmitted) {
                footerHtml += `<button class="btn btn-success" ${_bs} onclick="soumettreMesNotes('${evalId}')" title="${t('submit_my_scores')}">${requis('ICON_SEND')} Soumettre mes notes</button>`;
            } else {
                footerHtml += `<span ${_bs} style="padding:0.28rem 0.6rem;color:var(--text-muted);font-size:0.78rem;">${t('scores_already_submitted')}</span>`;
            }
        }
    }
    // Workflow buttons (Phase 4 — Chap. 4 §4.2.2.f) — multi-step validation
    if (isWorkflowActor) {
        if (ev.statut === 'brouillon' || ev.statut === 'renvoyee') {
            footerHtml += `<button class="btn btn-primary" ${_bs} onclick="soumettreDirecteur('${evalId}')" ${!canValidate ? 'disabled' : ''}>${requis('ICON_SUBMIT')} Soumettre à la Validation</button>`;
        } else if (ev.statut === 'soumis_directeur') {
            footerHtml += `<button class="btn btn-success" ${_bs} onclick="decisionDirecteur('${evalId}','accepter')">${window.ICONS['check']} Accepter</button>`;
            footerHtml += `<button class="btn btn-outline" ${_bs} onclick="decisionDirecteur('${evalId}','renvoyer')">↩ Renvoyer</button>`;
            footerHtml += `<button class="btn btn-danger" ${_bs} onclick="decisionDirecteur('${evalId}','rejeter')">✕ Rejeter</button>`;
        } else if (ev.statut === 'cloturee') {
            footerHtml += `<button class="btn btn-success" ${_bs} onclick="decisionDirecteur('${evalId}','valider')">${window.ICONS['check']} Valider</button>`;
        } else if (ev.statut === 'valide' && requis('prCanReevaluer')(ev)) {
            footerHtml += `<button class="btn btn-outline" ${_bs} onclick="reevaluerEval('${evalId}')">${t('reevaluer_btn')}</button>`;
        }
    }

    return footerHtml;
}
