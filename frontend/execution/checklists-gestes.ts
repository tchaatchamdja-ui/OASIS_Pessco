// OASIS — « Exécution de la Surveillance » (SURV) : les checklists du dossier,
// les gestes de la saisie — l'état désactivé, la validation, la constatation
// générée d'un item, les regroupements, le filtre, la synthèse, l'export PDF,
// la fermeture et l'enregistrement d'une réponse (ADR-003, 5.c — n° 5.f.162).
// Porté d'`exec-checklists-saisie.js` à la lettre.
import { _execResolveDossierDomSec } from './checklists-rendu';
import type { DossierChk, ExigenceChk, ReponseChecklist, ThemeChk } from './checklists-rendu';
import {
  api, confirmer, escSocle, execApiRacine, execEtat, horodatage, jour, messageDe, ouvrirDossier,
  rafraichir, te, toast,
} from './partage';

declare global {
  interface Window {
    // Posé par ce fichier quand une constatation naît de la saisie, lu à la
    // fermeture, sur `window` comme l'ancien.
    _execChkFillerConstatGenerated?: boolean;
  }
}

// Restaure, à l'ouverture, l'état désactivé des items / regroupements à partir des réponses.
export function _execChkApplyDisabledState(respByItem: Record<string, ReponseChecklist> | null | undefined): void {
    if (!respByItem) return;
    // 1) Marque les lignes d'items dont la réponse porte disabled=1
    document.querySelectorAll('#execChkFillerGroups tr[data-item-id]').forEach(tr => {
        const r = respByItem[String(tr.getAttribute('data-item-id'))];
        if (r && (r.disabled === 1 || r.disabled === '1' || r.disabled === true)) {
            tr.classList.add('exec-chk-row-off');
        }
    });
    // 2) Un regroupement dont TOUTES les lignes sont désactivées est marqué « off » et replié
    document.querySelectorAll<HTMLDetailsElement>('#execChkFillerGroups details.exec-chk-grp').forEach(grp => {
        const rows = grp.querySelectorAll('tr[data-item-id]');
        if (!rows.length) return;
        const allOff = Array.from(rows).every(tr => tr.classList.contains('exec-chk-row-off'));
        if (allOff) {
            grp.classList.add('exec-chk-grp-off');
            grp.open = false;
            const btn = grp.querySelector<HTMLElement>(':scope > summary .exec-chk-grp-toggle');
            if (btn) { btn.textContent = '◯'; btn.title = 'Réactiver ce regroupement'; }
        }
    });
}


// Marque (ou annule) une checklist comme « Validée » au niveau du dossier.
export async function execSetDossierChecklistValidee(dossierId: unknown, checklistId: unknown, validee: unknown): Promise<void> {
    const dossier: DossierChk = (execEtat().data.dossiers || []).find(d => d.id === dossierId)
        || execEtat().selectedDossier || {};
    const _parse = (v: unknown): unknown[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    let ids = _parse(dossier.checklists_validees);
    if (validee) { if (!ids.includes(checklistId)) ids.push(checklistId); }
    else { ids = ids.filter(id => id !== checklistId); }
    if (validee && !await confirmer(te('confirmer_checklist_validee'))) return;
    try {
        await api(`${execApiRacine()}/dossiers/${dossierId}`, {
            method: 'PUT', body: JSON.stringify({ checklists_validees: JSON.stringify(ids) })
        });
        const st = execEtat();
        if (st.selectedDossier && st.selectedDossier.id === dossierId) {
            st.selectedDossier.checklists_validees = JSON.stringify(ids);
        }
        await rafraichir();
        // Re-rend l'onglet « Checklist et autres doc. » du dossier
        if (typeof window.execSwitchRedactionSubtab === 'function') {
            window.execSwitchRedactionSubtab(dossierId, 'checklists');
        } else {
            ouvrirDossier(dossierId);
        }
        toast(validee ? te('checklist_validee_ok') : te('validation_annulee'), 'success');
    } catch (e) {
        toast(te('erreur_x', messageDe(e) || e), 'error');
    }
}

// Génère une constatation brouillon à partir d'un item « non satisfaisant » de la checklist.
export async function execChkFillGenConstatation(dossierId: unknown, itemId: unknown): Promise<void> {
    const item = (execEtat().data.checklistItems || []).find(i => i.id === itemId);
    if (!item) { toast(te('item_introuvable'), 'error'); return; }
    const dossier: DossierChk = (execEtat().data.dossiers || []).find(d => d.id === dossierId)
        || execEtat().selectedDossier || {};
    // Réf. réglementaires : résout les ids d'exigences en texte lisible
    const exigencesAll = (window.PESSCO?.sharedData?.exigences as ExigenceChk[] | undefined) || [];
    let refReg = String(item.ref_reglement || '').trim();
    if (refReg.startsWith('[')) {
        try {
            const arr: unknown = JSON.parse(refReg);
            if (Array.isArray(arr)) refReg = arr.map(id => {
                const e = exigencesAll.find(x => x.id === id);
                return e ? (e.reference + (e.libelle ? ' — ' + e.libelle : '')) : '';
            }).filter(Boolean).join('\n');
        } catch (e) {}
    }
    // Observation terrain saisie pour cet item (état courant du DOM)
    const obsEl = document.querySelector<HTMLTextAreaElement>(`#execChkFillerGroups .exec-chk-fill-obs[data-item="${itemId}"]`);
    const observation = obsEl ? obsEl.value : '';
    if (!await confirmer(te('confirmer_generer_constat'))) return;
    try {
        const _ds = _execResolveDossierDomSec(dossier);
        const payload = {
            dossier_id: dossierId,
            domaine_id: _ds.domaineCode || dossier.domaine_id || dossier.domaine || 'GEN',
            prestataire_id: dossier.prestataire_id || '',
            source: 'audit',
            criticite: '',  // laissé vide — à renseigner manuellement dans la FNC
            cas_type: `Checklist — ${item.ref_item || 'item'}`,
            description: (item.description || '') + (observation ? '\n\nObservation terrain : ' + observation : ''),
            ref_reglementaires: refReg,
            recommandation: item.directives || ''
        };
        const res = (await api(`${execApiRacine()}/constatations`, { method: 'POST', body: JSON.stringify(payload) })) as { id?: string; reference?: string };
        // Lie la constatation à l'item de checklist (permet de désactiver le bouton)
        if (res.id) {
            try {
                await api(`${execApiRacine()}/constatations/${res.id}`, {
                    method: 'PUT', body: JSON.stringify({ checklist_item_id: itemId, checklist_id: item.checklist_id })
                });
            } catch (e) { /* non bloquant */ }
        }
        await rafraichir();
        // Désactive le bouton de génération pour cet item
        _execChkFillSyncGenButtons(dossierId);
        // Marque qu'une constatation a été générée → le dossier sera rafraîchi à la fermeture du filler
        window._execChkFillerConstatGenerated = true;
        toast(te('constat_brouillon_cree', res.reference || ''), 'success');
    } catch (e) {
        toast(te('constat_creation_echouee', messageDe(e) || e), 'error');
    }
}

// Synchronise l'état des boutons « Générer une constatation » : désactivés pour les
// items ayant déjà une constatation liée, réactivés sinon (constatation supprimée).
export function _execChkFillSyncGenButtons(dossierId: unknown): void {
    const constats = (execEtat().data.constatations || [])
        .filter(c => c.dossier_id === dossierId && c.checklist_item_id);
    const linkedItems = new Set<unknown>(constats.map(c => c.checklist_item_id));
    document.querySelectorAll<HTMLButtonElement>('#execChkFillerGroups .exec-chk-gen-btn').forEach(btn => {
        const itemId = btn.getAttribute('data-item');
        if (linkedItems.has(itemId)) {
            btn.disabled = true;
            btn.title = 'Constatation déjà générée pour cet item';
            btn.style.opacity = '0.45';
            btn.style.cursor = 'not-allowed';
        } else {
            btn.disabled = false;
            btn.title = 'Générer une constatation';
            btn.style.opacity = '';
            btn.style.cursor = '';
        }
    });
}

// Active / désactive un regroupement (sous-domaine, thème ou sous-thème).
// Les items d'un regroupement désactivé sont exclus des décomptes et du taux.
export function execChkToggleGroup(btn: HTMLElement): void {
    const grp = btn.closest<HTMLDetailsElement>('details.exec-chk-grp');
    if (!grp) return;
    const off = grp.classList.toggle('exec-chk-grp-off');
    btn.textContent = off ? '◯' : '◉';
    btn.title = off ? 'Réactiver ce regroupement' : 'Désactiver ce regroupement';
    // Applique l'état désactivé à toutes les lignes d'items du regroupement
    const itemIds: (string | null)[] = [];
    grp.querySelectorAll('tr[data-item-id]').forEach(tr => {
        tr.classList.toggle('exec-chk-row-off', off);
        itemIds.push(tr.getAttribute('data-item-id'));
    });
    // Repli automatique d'un regroupement désactivé
    if (off) grp.open = false;
    _execChkFillerUpdateSummary();
    execChkFillApplyFilter();
    // Persiste l'état (disabled) de chaque item du regroupement
    _execChkPersistGroupDisabled(itemIds, off);
}

// Persiste le drapeau « disabled » des réponses pour une liste d'items.
export async function _execChkPersistGroupDisabled(itemIds: (string | null)[], disabled: unknown): Promise<void> {
    const ctx = window._execChkFillerCtx;
    if (!ctx || !itemIds || !itemIds.length) return;
    const stateEl = document.getElementById('execChkFillerSaveState');
    if (stateEl) { stateEl.textContent = '… enregistrement'; stateEl.style.color = '#d97706'; }
    try {
        const all = (await api('/api/exec-checklist-responses')) as ReponseChecklist[] | null;
        const byItem: Record<string, ReponseChecklist> = {};
        (all || []).filter(r => r.dossier_id === ctx.dossierId && r.checklist_id === ctx.checklistId)
            .forEach(r => { byItem[String(r.item_id)] = r; });
        const now = horodatage();
        for (const itemId of itemIds) {
            const ex = byItem[String(itemId)];
            if (ex) {
                await api('/api/exec-checklist-responses/' + ex.id, {
                    method: 'PUT', body: JSON.stringify({ disabled: disabled ? 1 : 0, date_maj: now })
                });
            } else {
                await api('/api/exec-checklist-responses', {
                    method: 'POST', body: JSON.stringify({
                        dossier_id: ctx.dossierId, checklist_id: ctx.checklistId, item_id: itemId,
                        statut_resp: 'brouillon', disabled: disabled ? 1 : 0, date_maj: now
                    })
                });
            }
        }
        if (stateEl) { stateEl.textContent = '✓ enregistré'; stateEl.style.color = '#059669'; }
    } catch (e) {
        if (stateEl) { stateEl.textContent = '⚠ erreur'; stateEl.style.color = '#ef4444'; }
    }
}

// Plie / déplie tous les accordéons (Sous-domaine / Thème / Sous-thème).
export function execChkFillExpandAll(open: unknown): void {
    document.querySelectorAll<HTMLDetailsElement>('#execChkFillerGroups details.exec-chk-grp').forEach(d => { d.open = !!open; });
}

// Filtre les items par recherche texte + statut, puis masque les groupes vides.
export function execChkFillApplyFilter(): void {
    const term = ((document.getElementById('execChkFillSearch') as HTMLInputElement | null)?.value || '').toLowerCase().trim();
    const statutF = (document.getElementById('execChkFillStatutFilter') as HTMLSelectElement | null)?.value || '';
    document.querySelectorAll<HTMLElement>('#execChkFillerGroups tr[data-item-id]').forEach(tr => {
        let show = true;
        if (term) {
            const ref = (tr.getAttribute('data-ref') || '').toLowerCase();
            if (!ref.includes(term)) show = false;
        }
        if (show && statutF) {
            const sel = tr.querySelector<HTMLSelectElement>('.exec-chk-fill-statut');
            if (!sel || sel.value !== statutF) show = false;
        }
        tr.style.display = show ? '' : 'none';
    });
    // Masque les groupes (details) qui n'ont plus aucune ligne visible
    document.querySelectorAll('#execChkFillerGroups details.exec-chk-grp').forEach(d => {
        const visibleRows = d.querySelectorAll('tr[data-item-id]:not([style*="display: none"])');
        d.classList.toggle('exec-chk-hidden', visibleRows.length === 0);
    });
}

// Applique la couleur de fond d'une ligne selon le statut sélectionné.
export function _execChkFillerApplyRowColor(itemId: unknown, statutId: unknown): void {
    const ctx = window._execChkFillerCtx; if (!ctx) return;
    const row = document.querySelector<HTMLElement>(`#execChkFillerGroups tr[data-item-id="${itemId}"]`);
    if (!row) return;
    const st = ctx.statuts.find(s => s.id === statutId);
    row.style.background = (st && st.couleur) ? (st.couleur + '22') : '';
}

// Recalcule la synthèse : une carte par statut + une carte « Non Évalué » + taux de conformité.
export function _execChkFillerUpdateSummary(): void {
    const ctx = window._execChkFillerCtx; if (!ctx) return;
    const box = document.getElementById('execChkFillerSummary'); if (!box) return;
    // Exclut les lignes appartenant à un regroupement désactivé (exec-chk-row-off)
    const selects = Array.from(document.querySelectorAll<HTMLSelectElement>('#execChkFillerGroups .exec-chk-fill-statut'))
        .filter(sel => !sel.closest('tr.exec-chk-row-off'));
    const total = selects.length;
    const _norm = (s: unknown) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

    // Décompte par statut
    const countByStatut: Record<string, number> = {};
    ctx.statuts.forEach(s => { countByStatut[String(s.id)] = 0; });
    let nonEvalue = 0;
    selects.forEach(sel => {
        const id = sel.value;
        if (!id) { nonEvalue++; return; }
        if (countByStatut[id] === undefined) countByStatut[id] = 0;
        countByStatut[id]++;
    });

    // Identifie les statuts par libellé : Satisfaisant, Non Évalué, Non Applicable
    let nbSatisfaisant = 0, nbNonEvalue = 0, nbNonApplicable = 0;
    ctx.statuts.forEach(s => {
        const lbl = _norm(s.libelle);
        const n = countByStatut[String(s.id)] || 0;
        if (lbl.includes('non satisfaisant') || lbl.includes('non-satisfaisant')) {
            // non satisfaisant — ne compte ni au numérateur ni en exclusion
        } else if (lbl.includes('satisfaisant')) {
            nbSatisfaisant += n;
        }
        if (lbl.includes('non evalue') || lbl.includes('non evaluee')) nbNonEvalue += n;
        if (lbl.includes('non applicable') || lbl.includes('non-applicable')) nbNonApplicable += n;
    });

    // Taux de conformité = nbr Satisfaisant / (nbr items activés - Non Évalué - Non Applicable)
    const denom = total - nbNonEvalue - nbNonApplicable;
    const taux = denom > 0 ? (nbSatisfaisant / denom) * 100 : 0;
    const tauxStr = taux.toFixed(2);
    const tauxColor = taux >= 80 ? '#059669' : (taux >= 50 ? '#d97706' : '#ef4444');

    const card = (label: unknown, value: string, color: string, accent?: string) => `<div style="background:var(--bg-card);border:1px solid var(--border);border-left:4px solid ${accent || color};border-radius:8px;padding:0.4rem 0.7rem;min-width:120px;">
        <div style="font-size:0.66rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;">${label}</div>
        <div style="font-size:1.1rem;font-weight:800;color:${color};">${value}</div>
    </div>`;

    // Une carte par statut configuré + carte « Non Évalué » + carte Taux
    let html = '';
    ctx.statuts.forEach(s => {
        const c = s.couleur || '#475569';
        html += card(s.libelle, `${countByStatut[String(s.id)] || 0} <span style="font-size:0.7rem;font-weight:400;color:var(--text-muted);">/ ${total}</span>`, c, c);
    });
    html += card('Taux de conformité', tauxStr + ' %', tauxColor, tauxColor);
    box.innerHTML = html;
}

// Export PDF : fenêtre d'impression dédiée (l'utilisateur choisit « Enregistrer en PDF »).
export function execChkFillExportPdf(dossierId: unknown, checklistId: unknown): void {
    const cl = (execEtat().data.checklists || []).find(c => c.id === checklistId);
    if (!cl) { toast(te('checklist_introuvable'), 'error'); return; }
    const items = (execEtat().data.checklistItems || [])
        .filter(i => i.checklist_id === checklistId)
        .slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const statuts = (execEtat().data.checklistStatuts || []);
    const sousThemes = (execEtat().data.checklistSousThemes || []).filter(s => s.checklist_id === checklistId);
    const allThemes = (window.PESSCO?.sharedData?.themesSupervision as ThemeChk[] | undefined) || [];
    const themeLbl = (id: unknown) => allThemes.find(t => t.id === id)?.libelle || '-';
    const sousThLbl = (id: unknown) => sousThemes.find(s => s.id === id)?.libelle || '-';
    const stLbl = (id: unknown) => statuts.find(s => s.id === id)?.libelle || 'Non Évalué';
    const stCol = (id: unknown) => statuts.find(s => s.id === id)?.couleur || '#9ca3af';
    const _e = escSocle();
    // Lit les statuts/observations directement depuis le DOM du filler (état courant)
    const respByItem: Record<string, { statut_id: string; observations: string }> = {};
    document.querySelectorAll('#execChkFillerGroups tr[data-item-id]').forEach(tr => {
        const id = tr.getAttribute('data-item-id');
        respByItem[String(id)] = {
            statut_id: tr.querySelector<HTMLSelectElement>('.exec-chk-fill-statut')?.value || '',
            observations: tr.querySelector<HTMLTextAreaElement>('.exec-chk-fill-obs')?.value || ''
        };
    });
    const today = jour();
    const w = window.open('', '_blank');
    if (!w) { toast(te('autoriser_popups'), 'error'); return; }
    const exigencesAll = (window.PESSCO?.sharedData?.exigences as ExigenceChk[] | undefined) || [];
    const _regDisplay = (raw: unknown) => {
        const s = String(raw || '').trim();
        if (s.startsWith('[')) {
            try {
                const arr: unknown = JSON.parse(s);
                if (Array.isArray(arr)) return arr.map(id => {
                    const e = exigencesAll.find(x => x.id === id);
                    return e ? (e.reference + (e.libelle ? ' — ' + e.libelle : '')) : '';
                }).filter(Boolean).join('\n');
            } catch (e) {}
        }
        return s;
    };
    const rows = items.map(it => {
        const r: { statut_id?: string; observations?: string } = respByItem[String(it.id)] || {};
        const c = stCol(r.statut_id);
        return `<tr>
            <td>${_e(it.ref_item || '-')}</td>
            <td style="font-size:7.5pt;">${_e(_regDisplay(it.ref_reglement))}</td>
            <td>${_e(themeLbl(it.theme_id))}${it.sous_theme_id ? ' › ' + _e(sousThLbl(it.sous_theme_id)) : ''}</td>
            <td>${_e(it.description || '')}</td>
            <td>${_e(it.directives || '')}</td>
            <td style="background:${c}22;font-weight:600;">${_e(stLbl(r.statut_id))}</td>
            <td>${_e(r.observations || '')}</td>
        </tr>`;
    }).join('');
    w.document.write(`<!doctype html><html><head><meta charset="UTF-8"><title>Checklist — ${_e(cl.nom)}</title>
        <style>
            body { font-family:Arial,sans-serif; margin:1cm; color:#1f2937; }
            h1 { font-size:14pt; color:#1a365d; margin:0 0 0.2cm; }
            .meta { font-size:9pt; color:#6b7280; margin-bottom:0.4cm; }
            table { width:100%; border-collapse:collapse; font-size:8.5pt; }
            th { background:#1a365d; color:#fff; padding:5px 6px; text-align:left; border:1px solid #999; }
            td { padding:4px 6px; border:1px solid #ccc; vertical-align:top; white-space:pre-wrap; }
            @page { size:A4 landscape; margin:1cm; }
        </style></head><body>
        <h1>${cl.reference ? _e(cl.reference) + ' — ' : ''}${_e(cl.nom)}</h1>
        <div class="meta">Checklist renseignée (brouillon) — ${items.length} item(s) — Édité le ${today}</div>
        <table>
            <thead><tr><th>${te('ref_item_col')}</th><th>${te('ref_reglement_col')}</th><th>${te('theme_sous_theme')}</th><th>Description</th><th>Directives</th><th>${te('status')}</th><th>Observations</th></tr></thead>
            <tbody>${rows || `<tr><td colspan="7">${te('aucun_item')}</td></tr>`}</tbody>
        </table>
        <script>window.onload=function(){setTimeout(function(){window.print();},200);};</script>
    </body></html>`);
    w.document.close();
}

export function execCloseChecklistFiller(dossierId: unknown): void {
    document.getElementById('execChkFillerWrap')?.remove();
    // Restaure l'état antérieur de la barre de menu (déployé / replié)
    try {
        const wrapper = document.querySelector('.portal-wrapper');
        const sidebar = document.querySelector('.portal-sidebar');
        const prev = !!window._execChkFillerPrevCollapsed;
        if (window.PESSCO) window.PESSCO.portalSidebarCollapsed = prev;
        if (wrapper) wrapper.classList.toggle('sidebar-collapsed', prev);
        if (sidebar) sidebar.classList.toggle('collapsed', prev);
    } catch (e) {}
    // Si des constatations ont été générées depuis le filler, ré-affiche le dossier
    // pour que la section Constatations soit immédiatement à jour.
    if (dossierId && window._execChkFillerConstatGenerated) {
        window._execChkFillerConstatGenerated = false;
        rafraichir().then(() => ouvrirDossier(dossierId));
    }
}

// Autosave d'une réponse (création upsert) — toujours en brouillon à ce stade.
export async function _execChkFillAutosave(dossierId: unknown, checklistId: unknown, itemId: unknown, field: string, value: unknown): Promise<void> {
    const stateEl = document.getElementById('execChkFillerSaveState');
    const rowEl = document.querySelector<HTMLElement>(`.exec-chk-row-state[data-item="${itemId}"]`);
    if (stateEl) { stateEl.textContent = '… enregistrement'; stateEl.style.color = '#d97706'; }
    if (rowEl) { rowEl.textContent = '…'; rowEl.style.color = '#d97706'; }
    try {
        // Cherche une réponse existante pour ce (dossier, checklist, item)
        const all = (await api('/api/exec-checklist-responses')) as ReponseChecklist[] | null;
        const existing = (all || []).find(r => r.dossier_id === dossierId && r.checklist_id === checklistId && r.item_id === itemId);
        const payload = {
            dossier_id: dossierId,
            checklist_id: checklistId,
            item_id: itemId,
            statut_resp: 'brouillon',
            date_maj: horodatage(),
            [field]: value
        };
        if (existing) {
            await api('/api/exec-checklist-responses/' + existing.id, { method: 'PUT', body: JSON.stringify(payload) });
        } else {
            await api('/api/exec-checklist-responses', { method: 'POST', body: JSON.stringify(payload) });
        }
        if (stateEl) { stateEl.textContent = '✓ enregistré'; stateEl.style.color = '#059669'; }
        if (rowEl) { rowEl.textContent = '✓'; rowEl.style.color = '#059669'; }
    } catch (e) {
        if (stateEl) { stateEl.textContent = '⚠ erreur'; stateEl.style.color = '#ef4444'; }
        if (rowEl) { rowEl.textContent = '⚠'; rowEl.style.color = '#ef4444'; }
    }
}
