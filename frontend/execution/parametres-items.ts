// OASIS — « Exécution de la Surveillance » (SURV) : l'éditeur des items d'une
// checklist — le volet plein écran et son édition en ligne, l'export et
// l'import du classeur, le choix des exigences du règlement, l'ajout, le
// retrait et l'enregistrement d'une ligne (ADR-003, 5.c — n° 5.f.166).
//
// Portage, à la lettre, d'`exec-parametres.js`.
import {
  annoncerDe, api, clesDePortee, confirmerDe, esc, escSocle, fenetreDe, fermerFenetre, icones, messageDe, messageErreur,
  te, telecharger, execEtat,
} from './partage';
import { _execCl_data, execRefreshChecklists } from './parametres-checklists';
import type { ExigenceParam, RefPortee, ThemeParam } from './parametres-types';
import type { ItemChecklist } from './types';

declare global {
  interface Window {
    // L'état de la barre du portail avant l'ouverture de l'éditeur, rendu à sa
    // fermeture, sur `window` comme l'ancien.
    _execCliEditorPrevCollapsed?: boolean;
  }
}

/** Les thèmes de supervision partagés par le portail. */
const themesPartages = (): ThemeParam[] => (window.PESSCO?.sharedData?.themesSupervision as ThemeParam[] | undefined) || [];

// ── Éditeur Items d'une checklist — SLICER plein largeur avec édition inline ──
export function execOpenChecklistEditor(clId: unknown): void {
    const D = _execCl_data();
    const cl = D.checklists.find(c => c.id === clId);
    if (!cl) { annoncerDe()('Checklist introuvable', 'error'); return; }
    // Ferme un éventuel slicer existant
    document.getElementById('execCliEditorWrap')?.remove();
    // Auto-rétracte la barre de menu (mémorise l'état pour le restaurer à la fermeture)
    try {
        const wrapper = document.querySelector('.portal-wrapper');
        const sidebar = document.querySelector('.portal-sidebar');
        window._execCliEditorPrevCollapsed = wrapper ? wrapper.classList.contains('sidebar-collapsed') : false;
        if (window.PESSCO) window.PESSCO.portalSidebarCollapsed = true;
        if (wrapper) wrapper.classList.add('sidebar-collapsed');
        if (sidebar) sidebar.classList.add('collapsed');
    } catch (e) {}
    const html = `
    <div id="execCliEditorWrap" class="exec-cli-slicer-wrap">
        <div class="exec-cli-slicer-overlay" onclick="execCloseChecklistEditor()"></div>
        <aside class="exec-cli-slicer" role="dialog" aria-modal="true">
            <header class="exec-cli-slicer-header">
                <div class="exec-cli-ident">
                    <button class="btn btn-sm btn-outline btn-icon-only" onclick="execCloseChecklistEditor()"
                            title="${te('close')}" aria-label="${te('close')}">${icones().back}</button>
                    <div>
                        <div class="exec-cli-surtitre">
                            Checklist${cl.reference ? ` · <span class="exec-cl-ref">${esc(cl.reference)}</span>` : ''}
                        </div>
                        <div class="exec-cli-titre">${esc(cl.nom || '')}</div>
                    </div>
                    <span class="exec-cl-compte" id="execCliCompte"
                          title="${te('items_checklist')}">${D.items.filter(i => i.checklist_id === clId).length}</span>
                </div>
                <div class="exec-cli-actions">
                    <span id="execCliSaveState" class="exec-cli-etat"></span>
                    <button class="btn btn-sm btn-outline btn-icon-only" onclick="execChecklistExportXlsx('${clId}')"
                            title="${te('exporter_checklist_excel')}" aria-label="${te('exporter_checklist_excel')}">${icones().download}</button>
                    <button class="btn btn-sm btn-outline btn-icon-only" title="${te('importer_items_excel')}" aria-label="${te('importer_items_excel')}"
                            onclick="document.getElementById('execCliImportFile').click()">${icones().upload}</button>
                    <input type="file" id="execCliImportFile" accept=".xlsx" style="display:none" onchange="execChecklistImportXlsx('${clId}', event)">
                    <button class="btn btn-sm btn-outline" onclick="execOpenSousThemesManager('${clId}')"
                            title="${te('gerer_sous_themes')}">${icones().layers} Sous-thèmes</button>
                    <button class="btn btn-sm btn-primary" onclick="execAddChecklistRow('${clId}')">
                        ${icones().add} Ajouter une ligne</button>
                </div>
            </header>
            <div class="exec-cli-slicer-body" style="padding:0.75rem 1rem;">
                <div style="overflow:auto;">
                    <table id="execCliItemsTable" class="exec-cli-inline-table">
                        <thead><tr>
                            <th style="width:55px;">Ordre</th>
                            <th style="width:85px;">${te('ref_item_col')}</th>
                            <th style="width:110px;">${te('theme_col')}</th>
                            <th style="width:130px;">${te('sous_theme_col')}</th>
                            <th style="width:170px;">${te('ref_reglement_col')}</th>
                            <th style="min-width:320px;">Description</th>
                            <th style="min-width:320px;">Directives</th>
                            <th style="width:44px;"></th>
                        </tr></thead>
                        <tbody id="execCliItemsBody"></tbody>
                    </table>
                </div>
            </div>
        </aside>
    </div>
    <style>
        .exec-cli-slicer-wrap { position:fixed; top:var(--topbar-height, 56px); left:var(--sidebar-width, 240px); right:0; bottom:0; z-index:1100; transition:left 0.3s ease; }
        body.app-sidebar-collapsed .exec-cli-slicer-wrap { left:var(--sidebar-collapsed, 60px); }
        .exec-cli-slicer-overlay { position:absolute; inset:0; background:rgba(15,23,42,0.35); }
        .exec-cli-slicer { position:absolute; top:0; right:0; bottom:0; left:0; width:auto; max-width:100%;
            background:var(--bg, #fff); box-shadow:-8px 0 30px rgba(0,0,0,0.18);
            display:flex; flex-direction:column; animation:execCliSlideIn 0.25s ease; }
        @media (max-width: 640px) { .exec-cli-slicer-wrap { left:0; } }
        @keyframes execCliSlideIn { from { transform:translateX(40px); opacity:0; } to { transform:translateX(0); opacity:1; } }
        .exec-cli-slicer-header { display:flex; align-items:center; justify-content:space-between; padding:0.7rem 1.25rem; border-bottom:1px solid var(--border); background:var(--bg-card); gap:0.5rem; flex-wrap:wrap; }
        .exec-cli-ident { display:flex; align-items:center; gap:0.6rem; min-width:0; }
        .exec-cli-surtitre { font-size:0.7rem; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.06em; }
        .exec-cli-titre { font-weight:700; font-size:1rem; line-height:1.25; }
        .exec-cli-actions { display:flex; align-items:center; gap:0.35rem; flex-wrap:wrap; }
        .exec-cli-etat { font-size:0.75rem; color:var(--text-muted); min-width:0; }
        .exec-cli-slicer-body { flex:1; overflow-y:auto; padding:1rem 1.25rem; }
        .exec-cli-inline-table { width:100%; border-collapse:collapse; font-size:0.78rem; }
        .exec-cli-inline-table tbody tr:nth-child(even) { background:rgba(100,116,139,0.045); }
        .exec-cli-inline-table thead th { background:#1a365d; color:#fff; text-align:left; padding:0.45rem 0.55rem; font-weight:600; font-size:0.72rem; text-transform:uppercase; letter-spacing:0.04em; position:sticky; top:0; z-index:1; }
        .exec-cli-inline-table tbody td { border-bottom:1px solid var(--border); padding:0.25rem 0.35rem; vertical-align:top; }
        .exec-cli-inline-table tbody tr:hover { background:rgba(59,130,246,0.04); }
        .exec-cli-inline-table input, .exec-cli-inline-table select, .exec-cli-inline-table textarea {
            width:100%; border:1px solid transparent; border-radius:4px; padding:0.25rem 0.35rem; font-size:0.76rem; background:transparent; resize:vertical; font-family:inherit;
        }
        .exec-cli-inline-table input:focus, .exec-cli-inline-table select:focus, .exec-cli-inline-table textarea:focus {
            outline:none; border-color:#3b82f6; background:#fff; box-shadow:0 0 0 2px rgba(59,130,246,0.15);
        }
        .exec-cli-inline-table textarea { min-height:32px; max-height:140px; line-height:1.3; }
        .exec-cli-inline-table .ord-input { width:50px; text-align:center; }
        .exec-cli-inline-table .ref-input { width:80px; }
        .exec-cli-inline-table .row-delete { background:transparent; border:none; cursor:pointer; color:#ef4444; line-height:0; padding:0.3rem; border-radius:4px; }
        .exec-cli-inline-table .row-delete:hover { background:#fee2e2; }
        .exec-cli-empty { text-align:center; color:var(--text-muted); font-style:italic; padding:1.2rem; }
    </style>`;
    document.body.insertAdjacentHTML('beforeend', html);
    _execCliRenderRows(clId);
}

export function execCloseChecklistEditor(): void {
    document.getElementById('execCliEditorWrap')?.remove();
    // Restaure l'état antérieur de la barre de menu
    try {
        const wrapper = document.querySelector('.portal-wrapper');
        const sidebar = document.querySelector('.portal-sidebar');
        const prev = !!window._execCliEditorPrevCollapsed;
        if (window.PESSCO) window.PESSCO.portalSidebarCollapsed = prev;
        if (wrapper) wrapper.classList.toggle('sidebar-collapsed', prev);
        if (sidebar) sidebar.classList.toggle('collapsed', prev);
    } catch (e) {}
}

// Rendu (ou re-rendu) du corps de la table d'items en mode édition inline
export function _execCliRenderRows(clId: unknown): void {
    const tbody = document.getElementById('execCliItemsBody');
    if (!tbody) return;
    const D = _execCl_data();
    const cl = D.checklists.find(c => c.id === clId);
    if (!cl) return;
    const items = D.items.filter(i => i.checklist_id === clId).slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const statuts = D.statuts.slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const _parse = (v: unknown): unknown[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    const saIds = _parse(cl.sous_activites_ids);
    const allThemes = themesPartages();
    const themes = saIds.length
        ? allThemes.filter(t => !t.sous_activite_id || saIds.includes(t.sous_activite_id))
        : allThemes;
    const sousThemes = D.sousThemes.filter(s => s.checklist_id === clId);
    const _esc2 = escSocle();

    // Le compteur de l'entête suit les ajouts et suppressions faits ici.
    const compteur = document.getElementById('execCliCompte');
    if (compteur) compteur.textContent = String(items.length);
    if (!items.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="exec-cli-empty">${te('aucun_item_ajouter')}</td></tr>`;
        return;
    }
    // Construit un sigle (initiales) à partir du libellé d'un thème, pour ne pas
    // élargir la colonne — le libellé complet reste accessible via le `title`.
    const _sigle = (lbl: unknown): string => {
        const s = String(lbl || '').trim();
        if (!s) return '—';
        const words = s.split(/\s+/).filter(w => w && !/^(de|des|du|le|la|les|et|à|au|aux|en|sur|d')$/i.test(w));
        if (words.length >= 2) return words.slice(0, 4).map(w => w.charAt(0).toUpperCase()).join('');
        return s.length > 6 ? s.substring(0, 6) : s;
    };
    // Statut + Observations sont volontairement omis ici : ils sont renseignés
    // uniquement lors de l'exécution de la checklist, pas au paramétrage.
    tbody.innerHTML = items.map(it => {
        const subOpts = sousThemes.filter(s => !it.theme_id || s.theme_id === it.theme_id);
        const themeCurrent = themes.find(t => t.id === it.theme_id);
        const themeTooltip = themeCurrent ? _esc2(themeCurrent.libelle) : '';
        return `<tr data-item-id="${it.id}">
            <td><input type="number" class="ord-input" value="${it.ordre || 0}" min="0" onchange="_execCliAutosave('${it.id}','ordre',parseInt(this.value)||0)"></td>
            <td><input class="ref-input" value="${_esc2(it.ref_item || '')}" onchange="_execCliAutosave('${it.id}','ref_item',this.value)"></td>
            <td><select title="${themeTooltip}" onchange="_execCliAutosave('${it.id}','theme_id',this.value);_execCliRowThemeChanged('${clId}','${it.id}')">
                <option value="" title="">—</option>
                ${themes.map(t => `<option value="${t.id}" ${it.theme_id===t.id?'selected':''} title="${_esc2(t.libelle)}">${_esc2(_sigle(t.libelle))}</option>`).join('')}
            </select></td>
            <td><select onchange="_execCliAutosave('${it.id}','sous_theme_id',this.value)">
                <option value="">—</option>
                ${subOpts.map(s => `<option value="${s.id}" ${it.sous_theme_id===s.id?'selected':''} title="${_esc2(s.libelle)}">${_esc2(s.libelle)}</option>`).join('')}
            </select></td>
            <td>${_execCliRefReglementCell(it, clId)}</td>
            <td><textarea rows="3" onchange="_execCliAutosave('${it.id}','description',this.value)">${_esc2(it.description || '')}</textarea></td>
            <td><textarea rows="3" onchange="_execCliAutosave('${it.id}','directives',this.value)">${_esc2(it.directives || '')}</textarea></td>
            <td><button class="row-delete" title="${te('supprimer_item')}"
                onclick="execDeleteChecklistItemInline('${it.id}','${clId}')">${icones().delete}</button></td>
        </tr>`;
    }).join('');
}

// ── Export / Import xlsx d'une checklist ──
// ── Un téléchargement passe par une navigation, jamais par un clic fabriqué ──
//
// `oasisTelecharger` mène la fenêtre à l'adresse ; le navigateur reçoit
// `Content-Disposition: attachment` et enregistre le fichier sans quitter la
// page. Le patron qu'elle remplace — `await fetch`, `await blob`, puis une ancre
// fabriquée qu'on clique — **échoue sans bruit**, l'attente du serveur épuisant
// l'activation utilisateur qui autorise l'enregistrement (socle,
// `frontend/socle/utils.ts`).
//
// Il n'y a donc **rien à attendre ici, et rien à lire** : pas de `async`, pas de
// `try`, pas de toast de réussite sur un fichier qu'on n'a pas vu arriver. Le
// nom de la pièce vient de l'en-tête, et un refus est affiché par le navigateur
// en page lisible (`src/telechargement.js`).
export function execChecklistExportXlsx(clId: unknown): void {
    telecharger(`/api/m/execution/checklists/${clId}/export-xlsx`);
}

/** Ce que rend l'import d'un classeur. */
interface ReponseImport { imported?: unknown; mode?: unknown }

export async function execChecklistImportXlsx(clId: unknown, ev: unknown): Promise<void> {
    const cible = (ev as { target?: HTMLInputElement } | null | undefined)?.target;
    const file = cible?.files?.[0];
    if (!file) return;
    const replace = await confirmerDe()(te('confirmer_import_remplacer'), { titre: te('import_items_titre'), libelle: 'Remplacer', libelleAnnuler: 'Ajouter', danger: true });
    const mode = replace ? 'replace' : 'append';
    const fd = new FormData();
    fd.append('file', file);
    fd.append('mode', mode);
    try {
        const res = await fetch(`/api/m/execution/checklists/${clId}/import-xlsx`, {
            method: 'POST', body: fd
        });
        const j = await res.json().catch(() => ({})) as ReponseImport;
        if (!res.ok) throw new Error(messageErreur(j as Parameters<typeof messageErreur>[0], res.status));
        annoncerDe()(te('import_ok_lignes', j.imported, j.mode), 'success');
        await execRefreshChecklists();
        _execCliRenderRows(clId);
    } catch (e) {
        annoncerDe()(te('import_echoue', messageDe(e) || e), 'error');
    } finally {
        // Réinitialise l'input pour permettre une nouvelle sélection du même fichier
        if ((ev as { target?: HTMLInputElement } | null | undefined)?.target) (ev as { target: HTMLInputElement }).target.value = '';
    }
}

// ── Réf. Règlement : sélecteur multi-exigences ──
// Le champ ref_reglement peut contenir soit :
//   - un texte libre (legacy), affiché tel quel ;
//   - un tableau JSON d'ids d'exigences (nouveau), résolu en libellés via la liste partagée.
export function _execCliParseReglement(raw: unknown): { isList: boolean; list: string[]; text: string } {
    if (!raw) return { isList: false, list: [], text: '' };
    const s = String(raw).trim();
    if (s.startsWith('[')) {
        try {
            const arr = JSON.parse(s);
            if (Array.isArray(arr)) return { isList: true, list: arr.map(String), text: '' };
        } catch (e) { /* fallthrough */ }
    }
    return { isList: false, list: [], text: s };
}

export function _execCliExigencesForChecklist(clId: unknown): ExigenceParam[] {
    const D = _execCl_data();
    const cl = D.checklists.find(c => c.id === clId);
    const _parse = (v: unknown): unknown[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    const saIds = _parse(cl?.sous_activites_ids);
    const secIds = _parse(cl?.secteurs_ids);
    const domIds = _parse(cl?.domaines_ids);
    const shared = (window.PESSCO?.sharedData || {}) as {
      exigences?: ExigenceParam[]; sousActivites?: RefPortee[]; secteurs?: RefPortee[]; domaines?: RefPortee[];
    };
    const allExigences = shared.exigences || [];
    // Une exigence s'applique si elle correspond à une SA, à défaut un secteur,
    // à défaut un domaine de la checklist. Elle nomme ce niveau par son code ou
    // par son identifiant, indifféremment : `execClesDePortee` porte la règle
    // (exec-boot.js), et sans elle cette liste était toujours vide.
    const clesSa = clesDePortee(saIds, shared.sousActivites);
    const clesSec = clesDePortee(secIds, shared.secteurs);
    const clesDom = clesDePortee(domIds, shared.domaines);
    return allExigences.filter(e => {
        if (saIds.length && e.sous_activite_id) return clesSa.has(String(e.sous_activite_id));
        if (secIds.length && e.secteur_id) return clesSec.has(String(e.secteur_id));
        if (domIds.length && e.domaine_id) return clesDom.has(String(e.domaine_id));
        return true; // pas de restriction
    });
}

export function _execCliRefReglementCell(it: ItemChecklist, clId: unknown): string {
    const _esc2 = escSocle();
    const parsed = _execCliParseReglement(it.ref_reglement);
    const exigencesAll = (window.PESSCO?.sharedData?.exigences as ExigenceParam[] | undefined) || [];
    const labels = parsed.isList
        ? parsed.list.map(id => {
              const e = exigencesAll.find(x => x.id === id);
              return e ? (e.reference + (e.libelle ? ' — ' + e.libelle : '')) : '(?)';
          })
        : parsed.text.split('\n').filter(Boolean);
    const preview = labels.length
        ? `<div style="display:flex;flex-direction:column;gap:0.1rem;font-size:0.72rem;line-height:1.25;max-height:60px;overflow:auto;">
              ${labels.map(l => `<span>• ${_esc2(l)}</span>`).join('')}
           </div>`
        : `<span style="color:var(--text-muted);font-style:italic;font-size:0.72rem;">${te('aucune_disposition')}</span>`;
    return `<div style="display:flex;flex-direction:column;gap:0.2rem;">
        ${preview}
        <button class="btn btn-sm btn-ghost" style="padding:0.15rem 0.4rem;font-size:0.7rem;align-self:flex-start;" onclick="execOpenRefReglementPicker('${it.id}','${clId}')">✎ Choisir</button>
    </div>`;
}

export function execOpenRefReglementPicker(itId: unknown, clId: unknown): void {
    const D = _execCl_data();
    const it = D.items.find(i => i.id === itId);
    if (!it) return;
    const parsed = _execCliParseReglement(it.ref_reglement);
    const selected = new Set<unknown>(parsed.list);
    const exigences = _execCliExigencesForChecklist(clId).slice().sort((a, b) =>
        (a.reference || '').localeCompare(b.reference || ''));
    const _esc2 = escSocle();
    const list = exigences.length
        ? exigences.map(e => `<label style="display:flex;align-items:flex-start;gap:0.4rem;padding:0.25rem 0.35rem;border-bottom:1px solid var(--border);font-size:0.78rem;cursor:pointer;">
              <input type="checkbox" class="exg-cb" value="${e.id}" ${selected.has(e.id) ? 'checked' : ''}>
              <span><strong>${_esc2(e.reference || '')}</strong>${e.libelle ? ' — ' + _esc2(e.libelle) : ''}${e.theme ? `<span style="color:var(--text-muted);font-size:0.72rem;"> [${_esc2(e.theme)}]</span>` : ''}</span>
          </label>`).join('')
        : `<div style="padding:1rem;text-align:center;color:var(--text-muted);font-style:italic;">${te('aucune_exigence')}</div>`;

    // Champ libre legacy proposé en complément si l'utilisateur souhaite saisir du texte libre.
    const legacyText = parsed.isList ? '' : parsed.text;

    fenetreDe()('Réf. Règlement — sélection des exigences', `
        <div style="display:flex;gap:0.4rem;align-items:center;margin-bottom:0.4rem;">
            <input id="exgSearch" class="shell-input" placeholder="Filtrer…" oninput="_execCliRefRegFilter()">
            <span style="color:var(--text-muted);font-size:0.75rem;">${exigences.length} disposition${exigences.length>1?'s':''} disponibles</span>
        </div>
        <div id="exgListWrap" style="max-height:46vh;overflow:auto;border:1px solid var(--border);border-radius:6px;">
            ${list}
        </div>
        <details style="margin-top:0.5rem;">
            <summary style="font-size:0.78rem;cursor:pointer;color:var(--text-muted);">${te('texte_libre_compat')}</summary>
            <textarea id="exgLegacy" class="shell-input" rows="2" placeholder="${te('texte_libre_aide')}">${_esc2(legacyText)}</textarea>
        </details>
    `, `
        <button class="shell-btn shell-btn-outline" onclick="shellCloseModal()">Annuler</button>
        <button class="shell-btn shell-btn-primary" onclick="_execCliRefRegSave('${itId}','${clId}')">${te('valider')}</button>
    `);
}

export function _execCliRefRegFilter(): void {
    const term = ((document.getElementById('exgSearch') as HTMLInputElement | null)?.value || '').toLowerCase();
    document.querySelectorAll<HTMLElement>('#exgListWrap label').forEach(l => {
        l.style.display = (l.textContent as string).toLowerCase().includes(term) ? '' : 'none';
    });
}

export async function _execCliRefRegSave(itId: unknown, clId: unknown): Promise<void> {
    const ids = Array.from(document.querySelectorAll<HTMLInputElement>('.exg-cb')).filter(c => c.checked).map(c => c.value);
    const legacy = ((document.getElementById('exgLegacy') as HTMLTextAreaElement | null)?.value || '').trim();
    // Priorité au multi-select ; fallback texte libre si rien de coché.
    const value = ids.length ? JSON.stringify(ids) : legacy;
    await _execCliAutosave(itId, 'ref_reglement', value);
    fermerFenetre();
    _execCliRenderRows(clId);
}

// Ajoute une nouvelle ligne vide (création immédiate côté serveur) et rend la table.
export async function execAddChecklistRow(clId: unknown): Promise<void> {
    const D = _execCl_data();
    const items = D.items.filter(i => i.checklist_id === clId);
    const nextOrdre = items.length ? Math.max(...items.map(i => i.ordre || 0)) + 1 : 1;
    try {
        await api('/api/exec-checklist-items', { method: 'POST', body: JSON.stringify({
            checklist_id: clId, ref_item: '', description: '', ordre: nextOrdre
        }) });
        await execRefreshChecklists();
        _execCliRenderRows(clId);
        // Focus la première cellule éditable de la dernière ligne
        setTimeout(() => {
            const rows = document.querySelectorAll('#execCliItemsBody tr');
            const last = rows[rows.length - 1];
            last?.querySelector<HTMLElement>('input, textarea')?.focus();
        }, 30);
    } catch (e) { annoncerDe()(messageDe(e) || te('erreur_generique'), 'error'); }
}

// Suppression d'une ligne depuis la table inline (re-rend la table en place)
export async function execDeleteChecklistItemInline(itId: unknown, clId: unknown): Promise<void> {
    if (!await confirmerDe()(te('confirmer_suppr_ligne'))) return;
    try {
        await api('/api/exec-checklist-items/' + itId, { method: 'DELETE' });
        await execRefreshChecklists();
        _execCliRenderRows(clId);
    } catch (e) { annoncerDe()(messageDe(e) || te('erreur_generique'), 'error'); }
}

// Quand le thème d'une ligne change, recalcule les sous-thèmes éligibles de la même ligne.
export function _execCliRowThemeChanged(clId: unknown, itId: unknown): void {
    const row = document.querySelector<HTMLTableRowElement>(`#execCliItemsBody tr[data-item-id="${itId}"]`);
    if (!row) return;
    // Nouvelle disposition : Thème = col 2, Sous-thème = col 3
    const themeSel = row.cells[2]?.querySelector('select');
    const subSel = row.cells[3]?.querySelector('select');
    if (!themeSel || !subSel) return;
    const tId = themeSel.value || '';
    const D = _execCl_data();
    const sousThemes = D.sousThemes.filter(s => s.checklist_id === clId && (!tId || s.theme_id === tId));
    const prev = subSel.value;
    subSel.innerHTML = '<option value="">—</option>' + sousThemes.map(s =>
        `<option value="${s.id}">${(s.libelle || '').replace(/[<>&]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;'} as Record<string, string>)[c] as string)}</option>`).join('');
    if (Array.from(subSel.options).some(o => o.value === prev)) {
        subSel.value = prev;
    } else if (prev) {
        subSel.value = '';
        _execCliAutosave(itId, 'sous_theme_id', '');
    }
}


// Sauvegarde immédiate d'un champ — appelé sur `onchange` de chaque input/select/textarea.
export async function _execCliAutosave(itId: unknown, field: unknown, value: unknown): Promise<void> {
    const stateEl = document.getElementById('execCliSaveState');
    if (stateEl) { stateEl.textContent = '… enregistrement'; stateEl.style.color = '#d97706'; }
    try {
        await api('/api/exec-checklist-items/' + itId, { method: 'PUT', body: JSON.stringify({ [field as string]: value }) });
        if (stateEl) { stateEl.textContent = '✓ enregistré'; stateEl.style.color = '#059669'; }
        // Met à jour le cache local
        const it = (execEtat().data.checklistItems || []).find(i => i.id === itId);
        if (it) (it as Record<string, unknown>)[field as string] = value;
    } catch (e) {
        if (stateEl) { stateEl.textContent = '⚠ erreur'; stateEl.style.color = '#ef4444'; }
        annoncerDe()(messageDe(e) || te('err_enregistrement_bref'), 'error');
    }
}
