// OASIS — « Exécution de la Surveillance » (SURV) : les checklists du
// paramétrage — leur liste et sa recherche, l'entête d'une checklist et sa
// portée en cascade, les statuts d'évaluation, et leur rechargement
// (ADR-003, 5.c — n° 5.f.166).
//
// Portage, à la lettre, d'`exec-parametres.js`.
import {
  annoncerDe, api, confirmerDe, dessinerPage, esc, escAttr, execEtat, fenetreDe, fermerFenetre, icones, messageDe,
  normaliserTexte, te,
} from './partage';
import type { CtxChecklistModal, RefPortee } from './parametres-types';
import type { ChecklistExec } from './types';

declare global {
  interface Window {
    // Posé par la fenêtre d'une checklist, relu par les listes en cascade, sur
    // `window` comme l'ancien.
    _clModalCtx?: CtxChecklistModal;
  }
}

// ══════════════════════════════════════
//  Paramètres M3 : Checklists
// ══════════════════════════════════════

export function _execCl_data() {
    return {
        checklists: execEtat().data.checklists || [],
        items: execEtat().data.checklistItems || [],
        statuts: execEtat().data.checklistStatuts || [],
        sousThemes: execEtat().data.checklistSousThemes || []
    };
}
/** Les checklists de l'état, telles que `_execCl_data` les rassemble. */
export type DonneesChecklists = ReturnType<typeof _execCl_data>;
/** Les référentiels du portail qui disent la portée d'une checklist. */
interface RefsPortee { domaines: RefPortee[]; secteurs: RefPortee[]; sousActivites: RefPortee[] }

// Filtre de recherche de la liste des checklists. Conservé hors du rendu pour
// survivre au re-rendu de la page (thème, langue, retour d'un sous-écran).
let EXEC_CL_RECHERCHE = '';

/** Les référentiels partagés du portail, sous les formes que lisent les paramètres. */
const partages = (): { domaines?: RefPortee[]; secteurs?: RefPortee[]; sousActivites?: RefPortee[] } =>
    (window.PESSCO?.sharedData || {}) as { domaines?: RefPortee[]; secteurs?: RefPortee[]; sousActivites?: RefPortee[] };

// Une ligne par checklist. La description passe sous le nom : elle se lit en
// entier au lieu d'être tronquée à 80 caractères dans sa propre colonne, et la
// place ainsi libérée sert à montrer la portée réelle de la checklist.
export function _execClLigne(c: ChecklistExec, D: DonneesChecklists, refs: RefsPortee, isAdmin: boolean): string {
    const _parse = (v: unknown): unknown[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    const itemsCount = D.items.filter(i => i.checklist_id === c.id).length;
    // Portée : on nomme ce qui tient, on compte le reste. Une checklist sans
    // portée s'applique partout — le dire vaut mieux qu'un tiret.
    const puce = (ids: unknown[], source: RefPortee[], classe: string): string => {
        const noms = ids.map(id => {
            const x = source.find(s => s.id === id);
            return x ? (x.code || x.sigle || x.nom || x.libelle || '') : '';
        }).filter(Boolean);
        if (!noms.length) return '';
        const visibles = noms.slice(0, 3).map(n => `<span class="exec-cl-puce ${classe}">${escAttr(n)}</span>`).join('');
        const reste = noms.length - 3;
        return visibles + (reste > 0
            ? `<span class="exec-cl-puce ${classe}" title="${escAttr(noms.slice(3).join(', '))}">+${reste}</span>` : '');
    };
    const portee = [
        puce(_parse(c.domaines_ids), refs.domaines, 'dom'),
        puce(_parse(c.secteurs_ids), refs.secteurs, 'sec'),
        puce(_parse(c.sous_activites_ids), refs.sousActivites, 'sa'),
    ].filter(Boolean).join('');

    return `<tr>
        <td><span class="exec-cl-ref">${esc(c.reference || '—')}</span></td>
        <td>
            <div class="exec-cl-nom">${esc(c.nom)}</div>
            ${c.description ? `<div class="exec-cl-desc">${esc(c.description)}</div>` : ''}
        </td>
        <td>${portee || '<span class="exec-cl-partout">' + te('toutes_portees') + '</span>'}</td>
        <td style="text-align:center;">
            <span class="exec-cl-compte ${itemsCount ? '' : 'vide'}"
                  title="${itemsCount} item${itemsCount > 1 ? 's' : ''}">${itemsCount}</span>
        </td>
        <td class="exec-etats-actions" style="text-align:right;white-space:nowrap;">
            <button class="btn btn-sm btn-outline btn-icon-only" onclick="execOpenChecklistEditor('${c.id}')"
                    title="${te('items_checklist')}" aria-label="${te('items_checklist')}">${icones().list}</button>
            ${isAdmin ? `<button class="btn btn-sm btn-outline btn-icon-only" onclick="execOpenChecklistModal('${c.id}')"
                    title="${escAttr(te('modifier'))}" aria-label="${escAttr(te('modifier'))}">${icones().edit}</button>
            <button class="btn btn-sm btn-outline btn-icon-only" onclick="execDeleteChecklist('${c.id}')"
                    style="color:#dc2626;border-color:#dc2626;" title="${te('supprimer')}" aria-label="${te('supprimer')}">${icones().delete}</button>` : ''}
        </td>
    </tr>`;
}

export function execRenderChecklistsTab(): string {
    const isAdmin = (execEtat().user?.role_m3 === 'M3_Administrateur');
    const D = _execCl_data();
    const shared = partages();
    const refs = {
        domaines: shared.domaines || [],
        secteurs: shared.secteurs || [],
        sousActivites: shared.sousActivites || [],
    };
    const q = normaliserTexte(EXEC_CL_RECHERCHE);
    const toutes = D.checklists.slice().sort((a, b) => (a.nom || '').localeCompare(b.nom || ''));
    const checklists = q
        ? toutes.filter(c => normaliserTexte(`${c.reference || ''} ${c.nom || ''} ${c.description || ''}`).includes(q))
        : toutes;

    const rowsHtml = checklists.length
        ? checklists.map(c => _execClLigne(c, D, refs, isAdmin)).join('')
        : `<tr><td colspan="5" class="exec-cl-aucune">
             ${q ? te('aucune_checklist_recherche', esc(EXEC_CL_RECHERCHE))
                 : te('aucune_checklist_enregistree')}
           </td></tr>`;

    return `
        <div class="card exec-cl-card">
            <div class="exec-cl-entete">
                <div class="exec-cl-titre">
                    <h3>Checklists</h3>
                    <span class="exec-cl-total">${toutes.length}</span>
                </div>
                <div class="exec-cl-outils">
                    <div class="exec-cl-recherche">
                        ${icones().search}
                        <input type="text" id="clRecherche" placeholder="${te('rechercher_checklist')}"
                               value="${escAttr(EXEC_CL_RECHERCHE)}" oninput="execClRechercher(this.value)">
                    </div>
                    ${isAdmin ? `<button class="btn btn-sm btn-outline" onclick="execOpenStatutsManager()"
                            title="${te('statuts_evaluation_items')}">${icones().settings} Statuts</button>` : ''}
                    ${isAdmin ? `<button class="btn btn-sm btn-primary" onclick="execOpenChecklistModal()">
                            ${icones().add} Ajouter</button>` : ''}
                </div>
            </div>
            <div style="overflow-x:auto;">
                <table class="exec-table exec-cl-table">
                    <thead><tr>
                        <th style="width:118px;">${te('ref_court')}</th>
                        <th style="width:36%;">${te('checklist_col')}</th>
                        <th style="width:auto;">${te('portee_col')}</th>
                        <th style="text-align:center;width:66px;">Items</th>
                        <th style="text-align:right;width:126px;">Actions</th>
                    </tr></thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        </div>`;
}

// La recherche ne redessine que le corps du tableau : re-rendre la page
// entière ferait perdre le curseur à chaque frappe.
export function execClRechercher(valeur: unknown): void {
    EXEC_CL_RECHERCHE = (valeur || '') as string;
    const corps = document.querySelector('.exec-cl-table tbody');
    if (!corps) return;
    const isAdmin = (execEtat().user?.role_m3 === 'M3_Administrateur');
    const D = _execCl_data();
    const shared = partages();
    const refs = {
        domaines: shared.domaines || [],
        secteurs: shared.secteurs || [],
        sousActivites: shared.sousActivites || [],
    };
    const q = normaliserTexte(EXEC_CL_RECHERCHE);
    const liste = D.checklists.slice()
        .sort((a, b) => (a.nom || '').localeCompare(b.nom || ''))
        .filter(c => !q || normaliserTexte(`${c.reference || ''} ${c.nom || ''} ${c.description || ''}`).includes(q));
    corps.innerHTML = liste.length
        ? liste.map(c => _execClLigne(c, D, refs, isAdmin)).join('')
        : `<tr><td colspan="5" class="exec-cl-aucune">${te('aucune_checklist_recherche', esc(EXEC_CL_RECHERCHE))}</td></tr>`;
}

// « Tout / Aucun » d'une grille de cases : cocher un domaine à la fois pour
// dire « tout le domaine » est le geste le plus fréquent du paramétrage.
export function _clBoutonsPortee(classe: string, suite: string): string {
    return `<span class="exec-cl-portee-actions">
        <a href="#" onclick="_clCocherPortee('${classe}',true,'${suite}');return false;">${te('cocher_tout')}</a>
        <a href="#" onclick="_clCocherPortee('${classe}',false,'${suite}');return false;">${te('cocher_aucun')}</a>
    </span>`;
}

export function _clCocherPortee(classe: unknown, valeur: unknown, suite: unknown): void {
    // `checked` posé sur l'élément quel qu'il soit, comme l'ancien.
    document.querySelectorAll('.' + classe).forEach((c) => { Reflect.set(c, 'checked', valeur); });
    const f: unknown = suite ? Reflect.get(window, suite as string) : undefined;
    if (typeof f === 'function') f.call(window);
}

// ── Modal Checklist (entête) ──
export function execOpenChecklistModal(clId?: unknown): void {
    const D = _execCl_data();
    const item = clId ? D.checklists.find(c => c.id === clId) : null;
    const shared = partages();
    const domaines = shared.domaines || [];
    const secteurs = shared.secteurs || [];
    const sousActivites = shared.sousActivites || [];
    const _parse = (v: unknown): unknown[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    const selDom = _parse(item?.domaines_ids);
    const selSec = _parse(item?.secteurs_ids);
    const selSa  = _parse(item?.sous_activites_ids);
    // Une case par cellule de grille (5 colonnes), alignée à gauche, libellé = sigle/code.
    const checkbox = (id: unknown, arr: unknown[], lbl: string, cls: string): string => `<label style="display:flex;align-items:center;gap:0.35rem;font-size:0.78rem;text-align:left;white-space:nowrap;">
        <input type="checkbox" class="${cls}" value="${id}" ${arr.includes(id)?'checked':''}>
        <span>${lbl}</span>
    </label>`;
    // 5 colonnes auto-largeur, packées à gauche (justify-content:start) — chaque case juste assez large pour son sigle.
    const boxStyle = 'display:grid;grid-template-columns:repeat(5, max-content);justify-content:start;gap:0.25rem 1.4rem;max-height:160px;overflow:auto;border:1px solid var(--border);border-radius:4px;padding:0.45rem 0.6rem;';
    // Pré-stocke les listes pour les refresh dynamiques sans refaire de fetch.
    window._clModalCtx = { domaines, secteurs, sousActivites, item };
    fenetreDe()((item ? 'Modifier' : 'Ajouter') + ' — Checklist', `
        <div class="shell-form-row" style="display:grid;grid-template-columns:140px 1fr;gap:0.6rem;">
            <div class="shell-form-group">
                <label>${te('ref_court')}</label>
                <input id="clRef" class="shell-input" value="${escAttr(item?.reference || '')}" placeholder="ex. CHK-001">
            </div>
            <div class="shell-form-group">
                <label>${te('nom_requis')}</label>
                <input id="clNom" class="shell-input" value="${escAttr(item?.nom || '')}" placeholder="${te('nom_checklist')}">
            </div>
        </div>
        <div class="shell-form-group">
            <label>Description</label>
            <textarea id="clDesc" class="shell-input" rows="2">${esc(item?.description || '')}</textarea>
        </div>
        <p class="exec-proc-note" style="margin:.2rem 0 .6rem;">
            La portée se resserre de gauche à droite : les secteurs proposés découlent des
            domaines cochés, les sous-activités des secteurs. Ne rien cocher rend la
            checklist applicable partout.
        </p>
        <div class="shell-form-group">
            <label>Domaines applicables ${_clBoutonsPortee('cl-doms-cb', '_clRefreshSecteurs')}</label>
            <div id="clDomsBox" style="${boxStyle}" onchange="_clRefreshSecteurs()">
                ${domaines.map(d => checkbox(d.id, selDom, (d.code || d.sigle || d.nom || '?'), 'cl-doms-cb')).join('') || `<span style="color:var(--text-muted);font-size:0.75rem;">${te('aucun_domaine')}</span>`}
            </div>
        </div>
        <div class="shell-form-group">
            <label>Secteurs applicables <span id="clSecsHint" style="color:var(--text-muted);font-size:0.7rem;font-weight:400;"></span>
                ${_clBoutonsPortee('cl-secs-cb', '_clRefreshSousActivites')}</label>
            <div id="clSecsBox" style="${boxStyle}" onchange="_clRefreshSousActivites()"></div>
        </div>
        <div class="shell-form-group">
            <label>${te('sous_activites_applicables')} <span id="clSasHint" style="color:var(--text-muted);font-size:0.7rem;font-weight:400;"></span>
                ${_clBoutonsPortee('cl-sas-cb', '')}</label>
            <div id="clSasBox" style="${boxStyle}"></div>
        </div>
    `, `
        <button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">Annuler</button>
        <button class="shell-btn shell-btn-primary" onclick="execSaveChecklist('${clId || ''}')">${te('save')}</button>
    `);
    // Initialisation des deux listes dépendantes après l'ouverture du modal
    setTimeout(() => _clRefreshSecteurs(), 0);
}

/** Les cases cochées d'une classe, par leur valeur. */
const cochees = (cls: string): string[] => Array.from(document.querySelectorAll<HTMLInputElement>(cls)).filter(c => c.checked).map(c => c.value);

// Refresh dynamique des listes selon les sélections en cascade
//   Domaines  → Secteurs (filtre par domaine_id)
//   Secteurs  → Sous-activités (filtre par secteur_id)
export function _clRefreshSecteurs(): void {
    const ctx = window._clModalCtx; if (!ctx) return;
    const _parse = (v: unknown): unknown[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    const initSec = _parse(ctx.item?.secteurs_ids);
    const selDom: unknown[] = cochees('.cl-doms-cb');
    // Préserve les coches déjà visibles
    const prevChecked = new Set<unknown>(cochees('.cl-secs-cb'));
    const checkedSec = (prevChecked.size || document.querySelector('.cl-secs-cb')) ? prevChecked : new Set(initSec);
    const filtered = selDom.length
        ? ctx.secteurs.filter(s => selDom.includes(s.domaine_id))
        : ctx.secteurs;
    const box = document.getElementById('clSecsBox'); if (!box) return;
    box.innerHTML = filtered.length
        ? filtered.map(s => `<label style="display:flex;align-items:center;gap:0.35rem;font-size:0.78rem;white-space:nowrap;">
            <input type="checkbox" class="cl-secs-cb" value="${s.id}" ${checkedSec.has(s.id)?'checked':''}>
            <span>${s.code || s.sigle || s.nom || '?'}</span>
        </label>`).join('')
        : `<span style="color:var(--text-muted);font-size:0.75rem;grid-column:1/-1;">${te(selDom.length ? 'aucun_secteur_domaines' : 'selectionnez_domaine')}</span>`;
    const hint = document.getElementById('clSecsHint');
    if (hint) hint.textContent = selDom.length ? `(${filtered.length} disponible${filtered.length>1?'s':''})` : '';
    _clRefreshSousActivites();
}

export function _clRefreshSousActivites(): void {
    const ctx = window._clModalCtx; if (!ctx) return;
    const _parse = (v: unknown): unknown[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    const initSa = _parse(ctx.item?.sous_activites_ids);
    const selSec: unknown[] = cochees('.cl-secs-cb');
    const prevChecked = new Set<unknown>(cochees('.cl-sas-cb'));
    const checkedSa = (prevChecked.size || document.querySelector('.cl-sas-cb')) ? prevChecked : new Set(initSa);
    const filtered = selSec.length
        ? ctx.sousActivites.filter(sa => selSec.includes(sa.secteur_id))
        : ctx.sousActivites;
    const box = document.getElementById('clSasBox'); if (!box) return;
    box.innerHTML = filtered.length
        ? filtered.map(sa => `<label style="display:flex;align-items:center;gap:0.35rem;font-size:0.78rem;white-space:nowrap;">
            <input type="checkbox" class="cl-sas-cb" value="${sa.id}" ${checkedSa.has(sa.id)?'checked':''}>
            <span>${sa.code || sa.sigle || sa.nom || '?'}</span>
        </label>`).join('')
        : `<span style="color:var(--text-muted);font-size:0.75rem;grid-column:1/-1;">${te(selSec.length ? 'aucune_sa_secteurs' : 'selectionnez_secteur')}</span>`;
    const hint = document.getElementById('clSasHint');
    if (hint) hint.textContent = selSec.length ? `(${filtered.length} disponible${filtered.length>1?'s':''})` : '';
}

/** La valeur d'un champ, telle que l'ancien la lisait : `?.value`, sans autre garde. */
const champ = (id: string): HTMLInputElement | null => document.getElementById(id) as HTMLInputElement | null;

export async function execSaveChecklist(clId: unknown): Promise<void> {
    const collect = (cls: string): string[] => cochees('.' + cls);
    const data = {
        reference: champ('clRef')?.value.trim() || '',
        nom: champ('clNom')?.value.trim() || '',
        description: champ('clDesc')?.value.trim() || '',
        domaines_ids: JSON.stringify(collect('cl-doms-cb')),
        secteurs_ids: JSON.stringify(collect('cl-secs-cb')),
        sous_activites_ids: JSON.stringify(collect('cl-sas-cb'))
    };
    if (!data.nom) { annoncerDe()(te('msg_nom_requis'), 'error'); return; }
    try {
        if (clId) await api('/api/exec-checklists/' + clId, { method: 'PUT', body: JSON.stringify(data) });
        else      await api('/api/exec-checklists',          { method: 'POST', body: JSON.stringify(data) });
        fermerFenetre();
        await execRefreshChecklists();
        dessinerPage();
    } catch (e) { annoncerDe()(messageDe(e) || te('erreur_generique'), 'error'); }
}

export async function execDeleteChecklist(clId: unknown): Promise<void> {
    if (!await confirmerDe()(te('confirmer_suppr_checklist'))) return;
    try {
        // Cascade : supprime items + sous-thèmes liés
        const D = _execCl_data();
        await Promise.all(D.items.filter(i => i.checklist_id === clId)
            .map(i => api('/api/exec-checklist-items/' + i.id, { method: 'DELETE' }).catch(() => {})));
        await Promise.all(D.sousThemes.filter(s => s.checklist_id === clId)
            .map(s => api('/api/exec-checklist-sous-themes/' + s.id, { method: 'DELETE' }).catch(() => {})));
        await api('/api/exec-checklists/' + clId, { method: 'DELETE' });
        await execRefreshChecklists();
        dessinerPage();
    } catch (e) { annoncerDe()(messageDe(e) || te('erreur_generique'), 'error'); }
}

// ── Statuts d'évaluation manager ──
export function execOpenStatutsManager(): void {
    const D = _execCl_data();
    const rows = D.statuts.slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const rowsHtml = rows.length ? rows.map(s => `<tr>
        <td>${s.libelle}</td>
        <td>${s.alias ? s.alias : '<span style="color:var(--text-muted);">—</span>'}</td>
        <td style="text-align:center;"><span style="display:inline-block;width:14px;height:14px;border-radius:50%;background:${s.couleur || '#9ca3af'};"></span></td>
        <td style="text-align:center;">${s.ordre || 0}</td>
        <td style="text-align:right;">
            <button class="btn btn-sm btn-ghost" onclick="execOpenStatutModal('${s.id}')">${icones().edit}</button>
            <button class="btn btn-sm btn-ghost" onclick="execDeleteStatut('${s.id}')" style="color:#ef4444;">${icones().delete}</button>
        </td>
    </tr>`).join('') : `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:0.6rem;">${te('aucun_statut')}</td></tr>`;
    fenetreDe()("Statuts d'évaluation des questions", `
        <div style="margin-bottom:0.5rem;text-align:right;">
            <button class="btn btn-sm btn-primary" onclick="execOpenStatutModal()">${icones().add} Ajouter un statut</button>
        </div>
        <table class="exec-table" style="width:100%;font-size:0.8rem;">
            <thead><tr><th>${te('libelle_col')}</th><th>Alias</th><th style="text-align:center;width:60px;">Couleur</th><th style="text-align:center;width:60px;">Ordre</th><th></th></tr></thead>
            <tbody>${rowsHtml}</tbody>
        </table>
        <p style="font-size:0.74rem;color:var(--text-muted);margin-top:0.4rem;">L'alias (s'il est renseigné) est la valeur affichée dans les listes déroulantes des checklists à renseigner.</p>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">${te('close')}</button>`);
}

export function execOpenStatutModal(sId?: unknown): void {
    const D = _execCl_data();
    const s = sId ? D.statuts.find(x => x.id === sId) : null;
    const nextOrder = D.statuts.length ? Math.max(...D.statuts.map(x => x.ordre || 0)) + 1 : 1;
    fenetreDe()((s ? 'Modifier' : 'Ajouter') + " — Statut d'évaluation", `
        <div class="shell-form-group">
            <label>${te('libelle_requis')}</label>
            <input id="stLib" class="shell-input" value="${(s?.libelle || '').replace(/"/g, '&quot;')}" placeholder="ex. Satisfaisant / Non Satisfaisant / Non Applicable">
        </div>
        <div class="shell-form-group">
            <label>Alias</label>
            <input id="stAlias" class="shell-input" value="${(s?.alias || '').replace(/"/g, '&quot;')}" placeholder="${te('alias_statut_aide')}">
        </div>
        <div class="shell-form-row" style="display:grid;grid-template-columns:1fr 1fr;gap:0.6rem;">
            <div class="shell-form-group">
                <label>Couleur</label>
                <input id="stCol" type="color" class="shell-input" value="${s?.couleur || '#3b82f6'}">
            </div>
            <div class="shell-form-group">
                <label>Ordre</label>
                <input id="stOrd" type="number" class="shell-input" value="${s?.ordre ?? nextOrder}" min="0">
            </div>
        </div>
    `, `
        <button class="shell-btn shell-btn-outline" onclick="execOpenStatutsManager()">${te('retour_btn')}</button>
        <button class="shell-btn shell-btn-primary" onclick="execSaveStatut('${sId || ''}')">${te('save')}</button>
    `);
}

export async function execSaveStatut(sId: unknown): Promise<void> {
    const data = {
        libelle: champ('stLib')?.value.trim() || '',
        alias: champ('stAlias')?.value.trim() || '',
        couleur: champ('stCol')?.value || '',
        ordre: parseInt(champ('stOrd')?.value || '0', 10) || 0
    };
    if (!data.libelle) { annoncerDe()(te('msg_libelle_requis'), 'error'); return; }
    try {
        if (sId) await api('/api/exec-checklist-statuts/' + sId, { method: 'PUT', body: JSON.stringify(data) });
        else     await api('/api/exec-checklist-statuts',         { method: 'POST', body: JSON.stringify(data) });
        await execRefreshChecklists();
        execOpenStatutsManager();
    } catch (e) { annoncerDe()(messageDe(e) || te('erreur_generique'), 'error'); }
}

export async function execDeleteStatut(sId: unknown): Promise<void> {
    if (!await confirmerDe()(te('confirmer_suppr_statut'))) return;
    try {
        await api('/api/exec-checklist-statuts/' + sId, { method: 'DELETE' });
        await execRefreshChecklists();
        execOpenStatutsManager();
    } catch (e) { annoncerDe()(messageDe(e) || te('erreur_generique'), 'error'); }
}

// ── Chargement / refresh checklists ──
export async function execRefreshChecklists(): Promise<void> {
    try {
        const [checklists, items, statuts, sousThemes] = await Promise.all([
            api('/api/exec-checklists').catch(() => []),
            api('/api/exec-checklist-items').catch(() => []),
            api('/api/exec-checklist-statuts').catch(() => []),
            api('/api/exec-checklist-sous-themes').catch(() => [])
        ]);
        execEtat().data.checklists = checklists as DonneesChecklists['checklists'] || [];
        execEtat().data.checklistItems = items as DonneesChecklists['items'] || [];
        execEtat().data.checklistStatuts = statuts as DonneesChecklists['statuts'] || [];
        execEtat().data.checklistSousThemes = sousThemes as DonneesChecklists['sousThemes'] || [];
    } catch (e) { console.warn('Checklists refresh failed', e); }
}
