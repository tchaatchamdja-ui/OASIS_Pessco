// OASIS — « Profils de Risque » (PR) — la fiche d'une évaluation : son ouverture, les réunions des évaluateurs et la consolidation, la réunion prestataire, le changement d'onglet
// (ADR-003, 5.c — n° 5.f.135).
//
// Une partie de `pr-evaluation-fiche.js`, convertie à la lettre : le balisage est
// rendu caractère pour caractère, chaque requête part avec le même corps. Le
// document imprimé reste en français seulement : la maîtrise d'ouvrage l'a
// tranché le 3 octobre 2026, ce n'est pas un oubli.
import { requis, t } from './partage';
import { MODULE_API } from './adresse';
import { _prEvalContexte } from './fiche-contexte';
import { _prEvalCorpsHtml, _prEvalPiedHtml } from './fiche-rendu';
import type {
  ChangementNote, EvaluationPr, GeneralitesPr, InstantaneNotes, ReunionEvalPr, ReunionPrestPr,
} from './formes';

declare global {
  interface Window {
    /** Le jeton du dernier chargement des réunions : seul le plus récent écrit. */
    _reunionEvalGen?: number;
    _reunionPrestGen?: number;
  }
}

export function openEvalDetail(evalId: string): void {
    const c = _prEvalContexte(evalId);
    if (!c) return;
    requis('APP_STATE').currentEvalId = evalId;
    const bodyHtml = _prEvalCorpsHtml(c);
    const footerHtml = _prEvalPiedHtml(c);
    requis('openSlicer')(`${t('eval_indicators')} - ${c.prest?.nom || ''}`, bodyHtml, footerHtml, { retour: true });

    // Une fois le volet rendu, on lance le chargement d'onglet en attente.
    const pending = window._evalPendingLoader;
    if (pending) {
        setTimeout(() => {
            if (pending.kind === 'reunion_evaluateurs') _loadReunionEvalTab(pending.evalId);
            else if (pending.kind === 'reunion_prestataire') _loadReunionPrestTab(pending.evalId, pending.prestataireId);
            window._evalPendingLoader = null;
        }, 0);
    }
}

export async function _loadReunionEvalTab(evalId: string): Promise<void> {
    const target = document.getElementById('reunionEvalContent');
    if (!target) return;
    // Cancellation token: only the LATEST loader writes to the DOM
    const myGen = (window._reunionEvalGen = (window._reunionEvalGen || 0) + 1);
    try {
        // L'ancien lisait la liste sans vérifier : `!` le dit, et la lecture lève de même.
        const ev = requis('APP_STATE').data!.evaluations!.find(e => e.id === evalId);
        // When eval is locked (cloturee / rejetee / valide), all editing is disabled in this tab
        const isLocked = !!ev && ['valide', 'cloturee', 'rejetee'].includes(ev.statut as string);
        const rows = await window.api(`${MODULE_API}/eval-reunions?eval_id=${evalId}`) as ReunionEvalPr[] | null;
        const allMeetings = rows || [];
        const today = window.oasisJour();
        const escVal = (s: unknown): string => String(s || '').replace(/"/g, '&quot;');
        const escTxt = window.oasisEsc;

        // 1 consolidation per meeting record (no cross-meeting aggregation)
        // Used by the consolidation section header to know if at least 1 meeting exists (for re-submit button)
        const cur = { id: allMeetings.length ? '_multi_' : '', __anyMeeting: allMeetings.length > 0 };

        // ── Active consolidation snapshot (in localStorage) ──
        const snapKey = 'pr_consol_' + evalId;
        let snap: InstantaneNotes | null = null;
        try { snap = JSON.parse(localStorage.getItem(snapKey) || 'null'); } catch (e) {}
        // Un instantané n'existe que pour une évaluation ouverte : le `as` le dit.
        const currentChanges = snap ? _computeConsolidationChanges(ev as EvaluationPr, snap) : [];

        // ── Section "Consolidation des évaluations" — round actif uniquement (attaché au prochain compte-rendu) ──
        const consolHtml = `<details open style="border:1px solid var(--border);border-radius:6px;margin-bottom:1rem;background:var(--bg-card);">
            <summary style="cursor:pointer;padding:0.6rem 0.75rem;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;list-style:none;">
                <strong style="font-size:0.95rem;">Consolidation des évaluations${isLocked ? ' — lecture seule' : ''}</strong>
                ${isLocked
                    ? ''
                    : (snap
                        ? `<span class="badge badge-warning" style="padding:2px 10px;">${t('consolidation_active')}</span>`
                        : `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation();event.preventDefault();startConsolidation('${evalId}')">${t('refresh_consolidation')}</button>`)}
            </summary>
            <div style="padding:0 0.75rem 0.75rem;">
                ${snap
                    ? (currentChanges.length
                        ? _renderConsolidationTable([], currentChanges, 0)
                        : `<div style="color:var(--text-muted);font-size:0.8rem;font-style:italic;">${t('no_change_since_start')}</div>`)
                    : '<div style="color:var(--text-muted);font-size:0.8rem;">Cliquez pour permettre la modification des notes. Une consolidation indépendante est rattachée à chaque compte-rendu de réunion enregistré.</div>'}
            </div>
        </details>`;

        // ── Section "Comptes-rendus de la consolidation" — chaque carte = 1 réunion + sa consolidation + export PDF ──
        const meetingsListHtml = allMeetings.length ? allMeetings.map(m => {
            const nb = Array.isArray(m.participants) ? m.participants.length : 0;
            const mChanges = (m.consolidation_data && Array.isArray(m.consolidation_data.cumulative_changes))
                ? m.consolidation_data.cumulative_changes : [];
            // Bandeau compact : date + compteurs ; le détail (compte-rendu,
            // ordre du jour, consolidation) est replié par défaut.
            return `<details class="cr-item">
                <summary class="cr-summary">
                    <span class="cr-chevron">${window.ICONS['chevron']}</span>
                    <span class="cr-date">${escTxt(m.date || '(sans date)')}</span>
                    <span class="cr-tags">
                        <span class="cr-tag">${nb} participant${nb > 1 ? 's' : ''}</span>
                        ${mChanges.length ? `<span class="cr-tag cr-tag-accent">${mChanges.length} changement${mChanges.length > 1 ? 's' : ''}</span>` : ''}
                    </span>
                    <span class="cr-actions">
                        ${isLocked ? '' : `<button class="btn btn-outline btn-sm" onclick="event.stopPropagation();event.preventDefault();reunionEvalEditInline('${evalId}','${m.id}')">${t('edit')}</button>`}
                        <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();event.preventDefault();exportReunionPdf('${m.id}','${evalId}')">${window.ICONS['download']} Exporter PDF</button>
                    </span>
                </summary>
                <div class="cr-body">
                    ${m.ordre_du_jour ? `<div class="cr-block"><span class="cr-label">${t('agenda')}</span><div class="cr-text">${escTxt(m.ordre_du_jour)}</div></div>` : ''}
                    ${Array.isArray(m.participants) && m.participants.length ? `<div class="cr-block"><span class="cr-label">Participants</span><div class="cr-text">${escTxt(m.participants.join(', '))}</div></div>` : ''}
                    <div class="cr-block"><span class="cr-label">Compte rendu</span><div class="cr-text">${m.compte_rendu ? escTxt(m.compte_rendu) : `<em style="color:var(--text-muted);">${t('no_minutes')}</em>`}</div></div>
                    ${mChanges.length ? `<div class="cr-block"><span class="cr-label">${t('linked_consolidation')}</span>${_renderConsolidationTable(mChanges, [], 0)}</div>` : ''}
                </div>
            </details>`;
        }).join('') : `<div style="color:var(--text-muted);font-size:0.85rem;padding:0.5rem;">${t('no_meeting')}</div>`;

        const showResubmit = (cur.__anyMeeting && ev && ev.statut !== 'valide' && ev.statut !== 'rejetee' && !isLocked);
        const formHtml = `<details open style="border:1px solid var(--border);border-radius:6px;margin-bottom:0.75rem;background:var(--bg-card);">
            <summary style="cursor:pointer;padding:0.6rem 0.75rem;font-weight:700;font-size:0.95rem;list-style:none;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
                <span>Comptes-rendus de la consolidation${allMeetings.length ? ' (' + allMeetings.length + ')' : ''}${isLocked ? ' — lecture seule' : ''}</span>
                <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                    ${isLocked ? '' : `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation();event.preventDefault();reunionEvalEditInline('${evalId}','')">${t('new_meeting_btn')}</button>`}
                    ${showResubmit ? `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation();event.preventDefault();soumettreDirecteur('${evalId}')">${requis('ICON_SUBMIT')} Soumettre à la Validation</button>` : ''}
                </div>
            </summary>
            <div id="reunionEvalListInner" style="padding:0 1rem 0.75rem;">
                ${meetingsListHtml}
            </div>
        </details>`;

        // Stale loader guard: only the latest call writes
        if (myGen !== window._reunionEvalGen) return;
        const liveTarget = document.getElementById('reunionEvalContent');
        if (!liveTarget) return;
        // Order requested: Compte-rendu first, then Consolidation des évaluations
        liveTarget.innerHTML = formHtml + consolHtml;
    } catch (e) {
        if (myGen !== window._reunionEvalGen) return;
        const liveTarget = document.getElementById('reunionEvalContent');
        if (liveTarget) liveTarget.innerHTML = `<div style="color:#dc2626;">Erreur : ${(e as Error).message}</div>`;
    }
}

// Compute changes between snapshot and current notes (Phase 5 consolidation, §4.2.2.e)
export function _computeConsolidationChanges(ev: EvaluationPr, snap: InstantaneNotes): ChangementNote[] {
    const D = requis('APP_STATE').data!;
    const sas = (D.sousActivites || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const confInds = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id && i.actif !== false);
    const perfInds = (D.indPerf || []).filter(i => i.actif !== false);
    const allCompInds = (D.indComplex || []).filter(i => i.actif !== false && sas.some(sa => sa.id === i.sous_activite_id));
    const changes: ChangementNote[] = [];
    sas.forEach(sa => {
        confInds.forEach(ind => {
            const key = `${sa.id}_${ind.id}`;
            const oldN = snap.notes_conf?.[key] || 0;
            const newN = ev.notes_conf?.[key] || 0;
            if (oldN !== newN) changes.push({ sa_code: sa.code, sa_nom: sa.nom, type: 'Conformité', ind_code: ind.code, ind_label: ind.label, old: oldN, new: newN });
        });
    });
    perfInds.forEach(ind => {
        const oldN = snap.notes_perf?.[ind.id] || 0;
        const newN = ev.notes_perf?.[ind.id] || 0;
        if (oldN !== newN) changes.push({ sa_code: '—', sa_nom: '(global)', type: 'Performance', ind_code: ind.code, ind_label: ind.label, old: oldN, new: newN });
    });
    sas.forEach(sa => {
        const compInds = allCompInds.filter(i => i.sous_activite_id === sa.id);
        compInds.forEach(ind => {
            const oldN = snap.notes_comp?.[ind.id] || 0;
            const newN = ev.notes_comp?.[ind.id] || 0;
            if (oldN !== newN) changes.push({ sa_code: sa.code, sa_nom: sa.nom, type: 'Complexité', ind_code: ind.code, ind_label: ind.label, old: oldN, new: newN });
        });
    });
    return changes;
}

export function _renderConsolidationTable(cumulative: ChangementNote[], currentChanges: ChangementNote[], roundsCount: number): string {
    cumulative = Array.isArray(cumulative) ? cumulative : [];
    currentChanges = Array.isArray(currentChanges) ? currentChanges : [];
    if (!cumulative.length && !currentChanges.length) {
        return `<div style="color:var(--text-muted);font-size:0.8rem;font-style:italic;">${t('no_score_change')}</div>`;
    }
    const esc = window.oasisEsc;
    // Tag the current (in-progress) changes with the next round index
    const nextRound = (roundsCount || 0) + 1;
    const inProgress = currentChanges.map(c => ({ ...c, round: nextRound, in_progress: true }));
    const all = [...cumulative, ...inProgress];
    // Group by SA + type
    const groups: Record<string, { sa_code: string | undefined; sa_nom: string | undefined; type: string; items: ChangementNote[] }> = {};
    all.forEach(c => {
        const k = (c.sa_code || '—') + ' :: ' + c.type;
        if (!groups[k]) groups[k] = { sa_code: c.sa_code, sa_nom: c.sa_nom, type: c.type, items: [] };
        (groups[k] as { items: ChangementNote[] }).items.push(c);
    });
    const rowsHtml = Object.values(groups).map(g => {
        const head = `<tr style="background:var(--bg);"><td colspan="5" style="font-weight:700;padding:4px 8px;font-size:0.82rem;">${esc(g.sa_code)} — ${esc(g.sa_nom)} · ${esc(g.type)}</td></tr>`;
        const rows = g.items.map(c => {
            const roundBadge = c.in_progress
                ? `<span style="background:#fef3c7;color:#92400e;border-radius:3px;padding:0 5px;font-size:0.7rem;">R${c.round || '?'} en cours</span>`
                : `<span style="background:var(--bg);color:var(--text-muted);border-radius:3px;padding:0 5px;font-size:0.7rem;">R${c.round || '?'}</span>`;
            return `<tr><td style="padding:4px 8px;">${roundBadge}</td>
                 <td style="padding:4px 8px;font-family:monospace;font-size:0.78rem;">${esc(c.ind_code)}</td>
                 <td style="padding:4px 8px;font-size:0.82rem;">${esc(c.ind_label)}</td>
                 <td style="padding:4px 8px;text-align:center;color:var(--text-muted);">${c.old || '-'}</td>
                 <td style="padding:4px 8px;text-align:center;font-weight:700;color:#059669;">${c.new || '-'}</td></tr>`;
        }).join('');
        return head + rows;
    }).join('');
    return `<div style="margin-top:0.5rem;">
        <table style="width:100%;border-collapse:collapse;font-size:0.85rem;border:1px solid var(--border);">
            <thead><tr style="background:var(--bg);">
                <th style="padding:5px 8px;text-align:left;font-size:0.78rem;">Round</th>
                <th style="padding:5px 8px;text-align:left;font-size:0.78rem;">${t('ref_short')}</th>
                <th style="padding:5px 8px;text-align:left;font-size:0.78rem;">${t('label')}</th>
                <th style="padding:5px 8px;text-align:center;font-size:0.78rem;">Ancienne</th>
                <th style="padding:5px 8px;text-align:center;font-size:0.78rem;">${t('new_f')}</th>
            </tr></thead>
            <tbody>${rowsHtml}</tbody>
        </table>
        <div style="margin-top:0.4rem;font-size:0.75rem;color:var(--text-muted);">
            Total : ${cumulative.length} changement(s) consolidé(s)${inProgress.length ? ` + ${inProgress.length} en cours (round ${nextRound})` : ''}.
            Les changements précédents sont conservés à chaque round.
        </div>
    </div>`;
}

export async function startConsolidation(evalId: string): Promise<void> {
    const ev = requis('APP_STATE').data!.evaluations!.find(e => e.id === evalId);
    if (!ev) return;
    if (!await requis('oasisConfirmer')(t('confirmer_consolidation'))) return;
    const snap = {
        notes_conf: { ...(ev.notes_conf || {}) },
        notes_perf: { ...(ev.notes_perf || {}) },
        notes_comp: { ...(ev.notes_comp || {}) },
        started_at: new Date().toISOString()
    };
    try {
        localStorage.setItem('pr_consol_' + evalId, JSON.stringify(snap));
        // Release any previous post-save lock so indicators can be edited during this round
        localStorage.removeItem('pr_consol_locked_' + evalId);
    } catch (e) {}
    // Re-render the slicer so isReadonly is recomputed (indicators become editable)
    openEvalDetail(evalId);
    window.showToast(t('consolidation_on'));
}

// Phase 5 — réunion prestataire : single record, form intégré directement (§4.2.2.g)
export async function _loadReunionPrestTab(evalId: string, prestId: string | undefined): Promise<void> {
    const target = document.getElementById('reunionPrestContent');
    if (!target) return;
    // Cancellation token: only the LATEST loader writes to the DOM
    const myGen = (window._reunionPrestGen = (window._reunionPrestGen || 0) + 1);
    try {
        const rows = await window.api(`${MODULE_API}/eval-reunions-prest?eval_id=${evalId}`) as ReunionPrestPr[] | null;
        if (myGen !== window._reunionPrestGen) return;
        const cur: ReunionPrestPr = (rows && rows[0]) || { eval_id: evalId, prestataire_id: prestId as string };
        const today = window.oasisJour();
        const escVal = (s: unknown): string => String(s || '').replace(/"/g, '&quot;');
        const escTxt = window.oasisEsc;
        const evNow = requis('APP_STATE').data!.evaluations!.find(e => e.id === evalId);
        // Lock all form fields and hide write buttons when eval reached a terminal/locked state
        const isLocked = !!evNow && ['valide', 'cloturee', 'rejetee'].includes(evNow.statut as string);
        const ro = isLocked ? 'readonly' : '';
        const dis = isLocked ? 'disabled' : '';
        const liveTarget = document.getElementById('reunionPrestContent');
        if (!liveTarget) return;
        liveTarget.innerHTML = `
            <div style="border:1px solid var(--border);border-radius:6px;padding:0.6rem 1rem 0.75rem;background:var(--bg-card);">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.6rem;">
                    <span style="font-weight:700;font-size:0.95rem;">Compte-rendu de la réunion prestataire${cur.id ? ' (existant)' : ' (nouveau)'}${isLocked ? ' — lecture seule' : ''}</span>
                    <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                        ${isLocked ? '' : `<button class="btn btn-primary" onclick="reunionPrestSaveFromTab('${evalId}','${prestId}')" style="padding:0.28rem 0.85rem;font-size:0.82rem;">${window.ICONS['check']} ${cur.id ? 'Mettre à jour' : 'Enregistrer'}</button>`}
                        ${cur.id ? `<button class="btn btn-outline btn-sm" onclick="exportReunionPrestPdf('${cur.id}','${evalId}')">${window.ICONS['download']} Exporter PDF</button>` : ''}
                        ${(evNow?.statut === 'acceptee') ? `<button class="btn btn-success" onclick="decisionDirecteur('${evalId}','cloturer')" style="padding:0.28rem 0.85rem;font-size:0.82rem;">${t('close_meeting_btn')}</button>` : ''}
                    </div>
                </div>
                <input type="hidden" id="rpId" value="${escVal(cur.id || '')}">
                <!-- Row 1: Date 1/5 width -->
                <div class="form-group" style="max-width:20%;min-width:160px;"><label>${t('meeting_date')}</label>
                    <input type="date" id="rpDate" value="${escVal(cur.date || today)}" style="width:100%;" ${ro}></div>
                <!-- Row 2: Participants AAC + Participants prestataire (2 columns) -->
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
                    <div class="form-group"><label>${t('participants_caa')}</label>
                        <textarea id="rpAac" rows="3" style="width:100%;" ${ro}>${escTxt((cur.participants_aac || []).join('\n'))}</textarea></div>
                    <div class="form-group"><label>${t('participants_provider')}</label>
                        <textarea id="rpPrest" rows="3" style="width:100%;" ${ro}>${escTxt((cur.participants_prestataire || []).join('\n'))}</textarea></div>
                </div>
                <!-- Row 3: Résumé des échanges (full width) -->
                <div class="form-group"><label>${t('exchanges_summary')}</label>
                    <textarea id="rpResume" rows="4" style="width:100%;" ${ro}>${escTxt(cur.resume_echanges || '')}</textarea></div>
                <!-- Row 4: Recommandations (full width) -->
                <div class="form-group"><label>Recommandations</label>
                    <textarea id="rpReco" rows="3" style="width:100%;" ${ro}>${escTxt(cur.recommandations || '')}</textarea></div>
                <!-- Row 5: Signature prestataire + Signature AAC -->
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;">
                    <div class="form-group"><label>${t('signature_provider')}</label>
                        <input id="rpSigPrest" value="${escVal(cur.signature_prestataire || '')}" ${ro}></div>
                    <div class="form-group"><label>${t('signature_caa')}</label>
                        <input id="rpSigAac" value="${escVal(cur.signature_aac || '')}" ${ro}></div>
                </div>
            </div>`;
    } catch (e) {
        if (myGen !== window._reunionPrestGen) return;
        const liveTarget = document.getElementById('reunionPrestContent');
        if (liveTarget) liveTarget.innerHTML = `<div style="color:#dc2626;">Erreur : ${(e as Error).message}</div>`;
    }
}

// Switch between inner tabs in eval detail slicer
export function switchEvalTab(evalId: string, tab: string): void {
    // Preserve any unsaved Généralités field values + designated evaluators into local state before re-render
    const ev = requis('APP_STATE').data!.evaluations!.find(e => e.id === evalId);
    if (ev) {
        if (!ev.generalites || typeof ev.generalites !== 'object') ev.generalites = {};
        document.querySelectorAll<HTMLTextAreaElement>('textarea.eval-gen-field').forEach(ta => {
            const key = ta.dataset['key'] as keyof GeneralitesPr | undefined;
            // Posées juste au-dessus si elles manquaient : le `!` le dit.
            if (key) ev.generalites![key] = ta.value;
        });
        const cbs = document.querySelectorAll<HTMLInputElement>('input.eval-designe-cb');
        if (cbs.length) {
            ev.evaluateurs_designes = Array.from(cbs).filter(c => c.checked).map(c => c.dataset['uid'] as string);
        }
        const nbMinInput = document.getElementById('evalNbMin') as HTMLInputElement | null;
        if (nbMinInput) {
            const v = parseInt(nbMinInput.value, 10);
            ev.nb_evaluateurs_min = Number.isFinite(v) && v >= 0 ? v : 0;
        }
    }
    window._evalDetailTab = tab;
    openEvalDetail(evalId);
}
