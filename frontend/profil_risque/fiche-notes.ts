// OASIS — « Profils de Risque » (PR) — la fiche d'une évaluation : la notation, les totaux vivants et l'enregistrement des notes
// (ADR-003, 5.c — n° 5.f.135).
//
// Une partie de `pr-evaluation-fiche.js`, convertie à la lettre : le balisage est
// rendu caractère pour caractère, chaque requête part avec le même corps. Le
// document imprimé reste en français seulement : la maîtrise d'ouvrage l'a
// tranché le 3 octobre 2026, ce n'est pas un oubli.
import { requis, t } from './partage';
import { MODULE_API } from './adresse';
import { openEvalDetail } from './fiche-reunions';
import type { CleNotes } from './fiche-contexte';
import type { GeneralitesPr } from './formes';

// Reveal an inline comment textarea below an indicator (replaces the "Ajouter un commentaire" button)
export function _inlineCommentReveal(rowId: string, slot: string, key: string): void {
    const el = document.getElementById(rowId);
    if (!el) return;
    el.innerHTML = `<textarea class="eval-indicator-comment" data-slot="${slot}" data-key="${key}" rows="2" placeholder="Commentaire..."
        style="width:100%;padding:0.4rem;border:1px solid var(--border);border-radius:4px;background:var(--bg-card);font-size:0.85rem;font-family:inherit;line-height:1.4;min-height:2.8rem;resize:vertical;"></textarea>`;
    const ta = el.querySelector('textarea');
    if (ta) ta.focus();
}

export function setScore(evalId: string, field: CleNotes, key: string, value: number, writeMode: string): void {
    // L'ancien lisait la liste sans vérifier : `!` le dit, et la lecture lève de même.
    const ev = requis('APP_STATE').data!.evaluations!.find(e => e.id === evalId);
    if (!ev) return;
    const userId = requis('APP_STATE').user?.id || '';
    let target: Record<string, number>;
    if (writeMode === 'evaluator_draft') {
        // Per-evaluator PRIVATE draft (Brouillon) — not visible to validator/admin
        if (!ev.notes_per_evaluator_draft || typeof ev.notes_per_evaluator_draft !== 'object') ev.notes_per_evaluator_draft = {};
        const slot = (field === 'notes_perf') ? 'perf' : (field === 'notes_comp' ? 'comp' : null);
        if (!slot) return;
        if (!ev.notes_per_evaluator_draft[slot]) ev.notes_per_evaluator_draft[slot] = {};
        // Chaque niveau vient d'être posé s'il manquait : les `!` le disent.
        if (!ev.notes_per_evaluator_draft[slot]![userId]) ev.notes_per_evaluator_draft[slot]![userId] = {};
        target = ev.notes_per_evaluator_draft[slot]![userId]!;
    } else if (writeMode === 'evaluator') {
        // Per-evaluator published slot (Perf/Comp non-validator) — visible to validator
        if (!ev.notes_per_evaluator || typeof ev.notes_per_evaluator !== 'object') ev.notes_per_evaluator = {};
        const slot = (field === 'notes_perf') ? 'perf' : (field === 'notes_comp' ? 'comp' : null);
        if (!slot) return;
        if (!ev.notes_per_evaluator[slot]) ev.notes_per_evaluator[slot] = {};
        if (!ev.notes_per_evaluator[slot]![userId]) ev.notes_per_evaluator[slot]![userId] = {};
        target = ev.notes_per_evaluator[slot]![userId]!;
    } else {
        // Final notes (validator picks, or Conformity single-track)
        if (!ev[field]) ev[field] = {};
        target = ev[field]!;
    }
    const current = target[key] || 0;
    const newValue = (current === value) ? 0 : value;
    if (newValue === 0) delete target[key]; else target[key] = newValue;
    // Update the score buttons visually
    // L'événement en cours est celui du clic, que l'ancien lisait par le nom nu
    // `event` — c'est `window.event`. Les `as` disent ce qu'il porte.
    const cible = (window.event as Event).target as HTMLElement;
    const btnGroup = cible.parentElement as HTMLElement;
    btnGroup.querySelectorAll('.score-btn').forEach(b => { b.className = 'score-btn'; });
    if (newValue !== 0) cible.className = `score-btn active-${newValue}`;
    // Live update of totals + taux + indices (only meaningful when final notes change)
    refreshEvalTotals(evalId);
}

export function refreshEvalTotals(evalId: string): void {
    const ev = requis('APP_STATE').data!.evaluations!.find(e => e.id === evalId);
    if (!ev) return;
    const D = requis('APP_STATE').data!;
    const sas = ((D._rawSousActivites || D.sousActivites) || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const confInds = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id && i.actif !== false);
    const perfInds = (D.indPerf || []).filter(i => i.actif !== false);
    const allCompInds = (D.indComplex || []).filter(i => i.actif !== false && sas.some(sa => sa.id === i.sous_activite_id));
    const indices = D.indices || {};

    // ── Sums ──
    const _srcPerf = requis('evalNotesSource')(ev, 'perf');
    const _srcComp = requis('evalNotesSource')(ev, 'comp');
    const sumConf = sas.reduce((s, sa) => s + confInds.reduce((s2, ind) => s2 + (ev.notes_conf?.[`${sa.id}_${ind.id}`] || 0), 0), 0);
    const sumPerf = perfInds.reduce((s, ind) => s + (_srcPerf[ind.id] || 0), 0);
    const sumComp = allCompInds.reduce((s, ind) => s + (_srcComp[ind.id] || 0), 0);
    // Une clé n'est tirée que d'un relevé présent : les `as` le disent.
    const confCount = Object.keys(ev.notes_conf || {}).filter(k => ((ev.notes_conf as Record<string, number>)[k] as number) > 0).length;
    const perfCount = Object.keys(_srcPerf).filter(k => (_srcPerf[k] as number) > 0).length;
    const compCount = Object.keys(_srcComp).filter(k => (_srcComp[k] as number) > 0).length;

    // ── Taux & indices (live) ──
    const tauxConf = (typeof window.calculateTauxConfGlobal === 'function')
        ? requis('calculateTauxConfGlobal')(ev.notes_conf || {}, confInds, sas)
        : (sumConf / Math.max(1, confInds.length * sas.length * 3));
    const tauxPerf = (typeof window.calculateTaux === 'function')
        ? requis('calculateTaux')(ev.notes_perf || {}, perfInds)
        : (sumPerf / Math.max(1, perfInds.length * 3));
    const tauxComp = (typeof window.calculateTauxCompGlobal === 'function')
        ? requis('calculateTauxCompGlobal')(ev.notes_comp || {}, allCompInds)
        : (sumComp / Math.max(1, allCompInds.length * 3));
    const idcG = (typeof window.getIndice3Levels === 'function') ? requis('getIndice3Levels')(tauxConf, indices.conf1 || 0.8, indices.conf2 || 0.5) : '-';
    const idpG = (typeof window.getIndice3Levels === 'function') ? requis('getIndice3Levels')(tauxPerf, indices.perf1 || 0.8, indices.perf2 || 0.5) : '-';
    const ideG = (typeof window.getIndice3Levels === 'function') ? requis('getIndice3Levels')(tauxComp, indices.expo1 || 0.8, indices.expo2 || 0.5) : '-';
    const fmtPct = (v: number): string => (v ? (v * 100).toFixed(1) + '%' : '-');

    // La valeur va telle quelle à `textContent`, comme avant : le `as` ne convertit rien.
    const set = (id: string, val: unknown): void => { const e = document.getElementById(id); if (e) e.textContent = val as string; };
    // Global bandeaux
    set('evalSumConf', sumConf); set('evalSumPerf', sumPerf); set('evalSumComp', sumComp);
    set('evalCntConf', confCount); set('evalCntPerf', perfCount); set('evalCntComp', compCount);
    set('evalTauxConf', fmtPct(tauxConf)); set('evalTauxPerf', fmtPct(tauxPerf)); set('evalTauxComp', fmtPct(tauxComp));
    set('evalIdcG', idcG || '-'); set('evalIdpG', idpG || '-'); set('evalIdeG', ideG || '-');

    // Per-secteur Performance bandeau (single accordion per eval)
    {
        const _perfSrc = requis('evalNotesSource')(ev, 'perf');
        const saPerfSum = perfInds.reduce((s, ind) => s + (_perfSrc[ind.id] || 0), 0);
        const saTauxPerf = (typeof window.calculateTaux === 'function') ? requis('calculateTaux')(_perfSrc, perfInds) : (saPerfSum / Math.max(1, perfInds.length * 3));
        const saIdp = (typeof window.getIndice3Levels === 'function' && saPerfSum > 0) ? requis('getIndice3Levels')(saTauxPerf, indices.perf1 || 0.8, indices.perf2 || 0.5) : '-';
        const sectId = ev.secteur_id;
        set(`evalSaSum_perf_${sectId}`, saPerfSum);
        set(`evalSaTaux_perf_${sectId}`, fmtPct(saTauxPerf));
        set(`evalSaIdp_${sectId}`, saIdp || '-');
    }
    // Per-SA bandeaux
    sas.forEach(sa => {
        // Conformity
        const saConfSum = confInds.reduce((s, ind) => s + (ev.notes_conf?.[`${sa.id}_${ind.id}`] || 0), 0);
        const saTauxConf = (typeof window.calculateTaux === 'function') ? requis('calculateTaux')(ev.notes_conf || {}, confInds, sa.id) : (saConfSum / Math.max(1, confInds.length * 3));
        const saIdc = (typeof window.getIndice3Levels === 'function') ? requis('getIndice3Levels')(saTauxConf, indices.conf1 || 0.8, indices.conf2 || 0.5) : '-';
        set(`evalSaSum_conf_${sa.id}`, saConfSum);
        set(`evalSaTaux_conf_${sa.id}`, fmtPct(saTauxConf));
        set(`evalSaIdc_${sa.id}`, saIdc || '-');
        // Complexity — in draft mode, use the current evaluator's draft notes
        const saCompInds = allCompInds.filter(i => i.sous_activite_id === sa.id);
        const _compSrc = requis('evalNotesSource')(ev, 'comp');
        const saCompSum = saCompInds.reduce((s, ind) => s + (_compSrc[ind.id] || 0), 0);
        const saTauxComp = (typeof window.calculateTaux === 'function') ? requis('calculateTaux')(_compSrc, saCompInds) : (saCompSum / Math.max(1, saCompInds.length * 3));
        const saIde = (typeof window.getIndice3Levels === 'function' && saCompSum > 0) ? requis('getIndice3Levels')(saTauxComp, indices.expo1 || 0.8, indices.expo2 || 0.5) : '-';
        set(`evalSaSum_comp_${sa.id}`, saCompSum);
        set(`evalSaTaux_comp_${sa.id}`, fmtPct(saTauxComp));
        set(`evalSaIde_${sa.id}`, saIde || '-');
    });
}

export async function saveEvalScores(evalId: string): Promise<void> {
    const ev = requis('APP_STATE').data!.evaluations!.find(e => e.id === evalId);
    if (!ev) return;
    const D = requis('APP_STATE').data!;
    const sect = ((D._rawSecteurs || D.secteurs) || []).find(s => s.id === ev.secteur_id);
    const sas = ((D._rawSousActivites || D.sousActivites) || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const indices = D.indices || {};
    // `parseInt` lit la chaîne d'un nombre : `String` le dit, sans rien changer.
    const csn = parseInt(String(sect?.csn || 24));

    const resultats: { global: Record<string, unknown>; sousActivites: Record<string, unknown> } = { global: {}, sousActivites: {} };
    const confInds = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id && i.actif !== false);
    const perfInds = (D.indPerf || []).filter(i => i.actif !== false);

    // §4.2.2.d — for non-validator designated evaluators, all Perf+Comp indicators must be scored before save.
    // Skip this check during soumis_directeur (form is in comments-only mode at that stage).
    const _isVal = requis('prCanValidate')(ev.secteur_id);
    // Brouillon mode: designated non-validator saves their private draft — no completeness requirement.
    // (Validator/Administrateur still goes through its own publication flow elsewhere.)

    // ── Per Sub-Activity calculations ──
    // Performance taux is global (same for all SA)
    const tauxPerf = requis('calculateTaux')(ev.notes_perf || {}, perfInds);
    const idp_g_temp = requis('getIndice3Levels')(tauxPerf, indices.perf1 || 0.8, indices.perf2 || 0.5);

    let hasIncoherent = false;

    sas.forEach(sa => {
        // 1. IDC_s: conformity index per SA
        const tauxConf = requis('calculateTaux')(ev.notes_conf || {}, confInds, sa.id);
        const idc_s = requis('getIndice3Levels')(tauxConf, indices.conf1 || 0.8, indices.conf2 || 0.5);

        // Note: IDP is global only, but we use it at SA level for security index
        const idp_s = idp_g_temp;

        // 4. IDE_s: complexity index per SA
        const compInds = (D.indComplex || []).filter(i => i.sous_activite_id === sa.id && i.actif !== false);
        const tauxComp = requis('calculateTaux')(ev.notes_comp || {}, compInds);
        const ide_s = requis('getIndice3Levels')(tauxComp, indices.expo1 || 0.8, indices.expo2 || 0.5);

        // 6a. IDS_s: security index per SA (lowercase a,b,c,d)
        const ids_s = requis('getSecurityIndex')(idc_s, idp_s, false);
        if (ids_s.isIncoherent) hasIncoherent = true;

        // 7a. SA risk index (lowercase): ide_s + ids_s → e.g. "2b"
        const saRisk = requis('getRiskIndex')(ide_s, ids_s.val, false);

        // 9. Frequency: based on SA risk index
        const freq = saRisk.freq || 1;

        resultats.sousActivites[sa.id] = {
            idc_s, idp_s: idp_s, ide_s,
            ids_s: ids_s.val,  // lowercase: a,b,c,d or Incohérant
            ids_desc: ids_s.desc,
            risk: saRisk.label,   // e.g. "2b"
            risk_desc: saRisk.risk,
            freq,
            tauxConf, tauxPerf, tauxComp
        };
    });

    // ── Global calculations ──

    // 2. IDC_g: global conformity = sum ALL conf notes / (nb_conf_inds * nb_SA * 3)
    const globalConfTaux = requis('calculateTauxConfGlobal')(ev.notes_conf || {}, confInds, sas);
    const idc_g = requis('getIndice3Levels')(globalConfTaux, indices.conf1 || 0.8, indices.conf2 || 0.5);

    // 3. IDP_g: global performance
    const idp_g = idp_g_temp;

    // 5. IDE_g: global complexity = sum ALL comp notes / (nb_total_comp_inds * 3)
    const allCompInds = (D.indComplex || []).filter(i => i.actif !== false &&
        sas.some(sa => sa.id === i.sous_activite_id));
    const globalCompTaux = requis('calculateTauxCompGlobal')(ev.notes_comp || {}, allCompInds);
    const ide_g = requis('getIndice3Levels')(globalCompTaux, indices.expo1 || 0.8, indices.expo2 || 0.5);

    // 6b. IDS_g: global security index (uppercase A,B,C,D)
    const ids_g = requis('getSecurityIndex')(idc_g, idp_g, true);
    if (ids_g.isIncoherent) hasIncoherent = true;

    // 7b. Global risk index (uppercase): ide_g + ids_g → e.g. "2B"
    const globalRisk = requis('getRiskIndex')(ide_g, ids_g.val, true);

    // 8. Surveillance cycle CSRBO = CSn * csnMod
    const csrbo = Math.round(csn * (globalRisk.csnMod || 1));

    resultats.global = {
        idc_g, idp_g, ide_g,
        ids_g: ids_g.val,     // uppercase: A,B,C,D or Incohérant
        ids_desc: ids_g.desc,
        tauxConf: globalConfTaux,
        tauxPerf,
        tauxComp: globalCompTaux,
        globalRisk: {
            risk: globalRisk.risk,
            label: globalRisk.label,    // e.g. "2B"
            csnMod: globalRisk.csnMod,
            freq: globalRisk.freq,
            intensity: globalRisk.intensity
        },
        csrbo,  // Cycle de surveillance en mois
        csn
    };

    // Capture Généralités fields if the tab is currently rendered
    const generalites: GeneralitesPr = ev.generalites && typeof ev.generalites === 'object' ? { ...ev.generalites } : {};
    document.querySelectorAll<HTMLTextAreaElement>('textarea.eval-gen-field').forEach(ta => {
        const key = ta.dataset['key'] as keyof GeneralitesPr | undefined;
        if (key) generalites[key] = ta.value;
    });
    ev.generalites = generalites;

    // Capture designated-evaluators selection if the validator UI is rendered
    const cbs = document.querySelectorAll<HTMLInputElement>('input.eval-designe-cb');
    if (cbs.length) {
        ev.evaluateurs_designes = Array.from(cbs).filter(c => c.checked).map(c => c.dataset['uid'] as string);
    }
    // Capture minimum-evaluators-required field if the validator UI is rendered
    const nbMinInput = document.getElementById('evalNbMin') as HTMLInputElement | null;
    if (nbMinInput) {
        const v = parseInt(nbMinInput.value, 10);
        ev.nb_evaluateurs_min = Number.isFinite(v) && v >= 0 ? v : 0;
    }

    // Capture per-indicator comments from any open Conformité/Performance/Complexité tab
    if (!ev.commentaires_indicateurs || typeof ev.commentaires_indicateurs !== 'object') ev.commentaires_indicateurs = {};
    // Les commentaires viennent d'être posés s'ils manquaient : les `!` le disent ; un
    // attribut absent donne la clé `undefined`, comme avant.
    const commentaires = ev.commentaires_indicateurs!;
    document.querySelectorAll<HTMLTextAreaElement>('textarea.eval-indicator-comment').forEach(ta => {
        const slot = ta.dataset['slot'] as string;
        const key = ta.dataset['key'] as string;
        const val = (ta.value || '').trim();
        if (!commentaires[slot]) commentaires[slot] = {};
        if (val) commentaires[slot]![key] = val;
        else delete commentaires[slot]![key];
    });

    try {
        await window.api(`${MODULE_API}/evaluations/${evalId}`, {
            method: 'PUT',
            body: JSON.stringify({
                notes_conf: ev.notes_conf, notes_perf: ev.notes_perf,
                notes_comp: ev.notes_comp, resultats, generalites,
                evaluateurs_designes: ev.evaluateurs_designes || [],
                notes_per_evaluator: ev.notes_per_evaluator || {},
                notes_per_evaluator_draft: ev.notes_per_evaluator_draft || {},
                nb_evaluateurs_min: ev.nb_evaluateurs_min !== undefined ? ev.nb_evaluateurs_min : 3,
                commentaires_indicateurs: ev.commentaires_indicateurs || {}
            })
        });
        // Reload data in the background but keep the slicer open. Preserve the
        // current scroll inside the slicer body across the re-render.
        const slicerBody = document.querySelector('.pr-slicer-body');
        const savedScroll = slicerBody ? slicerBody.scrollTop : 0;
        await requis('loadAllData')();
        requis('renderPage')();
        // Re-open the eval detail (refreshes synthesis/indices) without closing.
        openEvalDetail(evalId);
        const newSlicerBody = document.querySelector('.pr-slicer-body');
        if (newSlicerBody) newSlicerBody.scrollTop = savedScroll;
        window.showToast(t('draft_saved'));
        if (hasIncoherent) {
            window.showToast(t('incoherent_msg'), 'error');
        }
    } catch (e) { window.showToast((e as Error).message, 'error'); }
}


// ── Phase 3 — Réunions des évaluateurs (Chap. 4 §4.2.2.e) ──
