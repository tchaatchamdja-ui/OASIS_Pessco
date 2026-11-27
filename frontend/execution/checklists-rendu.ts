// OASIS — « Exécution de la Surveillance » (SURV) : les checklists du dossier,
// ce qui les compose à l'écran — l'arbre des regroupements, la ligne d'un
// item, les regroupements repliables, la section « Activité », le volet plein
// écran — et le domaine et le secteur d'un dossier (ADR-003, 5.c — n° 5.f.162).
// Porté d'`exec-checklists-saisie.js` à la lettre ; l'ouverture est dans
// `checklists-saisie.ts`, les gestes dans `checklists-gestes.ts`.
//
// Les libellés écrits en dur le restent, comme dans l'ancien : une conversion
// ne traduit pas.
import { dateLisible, escSocle, execEtat, icones, te } from './partage';
import type {
  ChecklistExec, Dossier, Exigence, ItemChecklist, Prestataire, StatutChecklist,
} from './types';

/** Une réponse saisie pour un item, dans un dossier. */
export interface ReponseChecklist {
  id?: string; dossier_id?: string; checklist_id?: string; item_id?: string;
  statut_id?: string; observations?: string; disabled?: unknown;
}
/** Un thème de supervision, tel que le portail le partage. */
export interface ThemeChk { id?: string; libelle?: string; sous_activite_id?: string }
/** Une exigence, lue par son identifiant. */
export type ExigenceChk = Exigence & { id?: string };
/** Le dossier, tel que la saisie le lit. */
export interface DossierChk extends Dossier {
  secteur_id?: string; final_reference?: string; base_reference?: string;
  realisation_equipe?: unknown; notif_equipe?: unknown;
  realisation_date_debut?: string; notif_date_debut?: string;
  realisation_date_fin?: string; notif_date_fin?: string;
  realisation_lieu?: string; notif_lieu?: string; notif_fait_a?: string;
  realisation_nature?: string; notif_nature?: string;
  realisation_activite?: string; realisation_perimetre?: string;
  notif_perimetre_valide?: string; notif_perimetre?: string;
  domaine_id?: string; domaine?: string;
}
/** Ce que reçoit la composition d'une ligne. */
export interface LigneChk {
  respByItem: Record<string, ReponseChecklist>;
  defaultStatutId: string | undefined;
  statutColor: (id: unknown) => string;
  statuts: StatutChecklist[];
  nonSatIds: Set<string | undefined>;
  dossierId: unknown;
}
type FeuilleChk = { label: string; items: ItemChecklist[] };
type ThemeArbre = { label: string; sousThemes: Record<string, FeuilleChk> };
type ArbreChk = Record<string, { label: string; themes: Record<string, ThemeArbre> }>;

// ── Regroupement Sous-Domaine (sous-activité) › Thème › Sous-thème ──
export function _execChkArbre(items: ItemChecklist[], allThemes: ThemeChk[], themeLbl: (id: unknown) => string, sousThLbl: (id: unknown) => string): ArbreChk {
    const sousActs = (window.PESSCO?.sharedData?.sousActivites as { id?: string; code?: string; nom?: string }[] | undefined) || [];
    const saLbl = (id: string) => { const s = sousActs.find(x => x.id === id); return s ? (s.code || s.nom || '—') : ''; };
    const themeSaId = (themeId: unknown) => allThemes.find(t => t.id === themeId)?.sous_activite_id || '';

    // Construit l'arbre : { saKey: { label, themes: { thKey: { label, sousThemes: { stKey: { label, items[] } } } } } }
    const tree: ArbreChk = {};
    items.forEach(it => {
        const saId = themeSaId(it.theme_id) || '_';
        const thId = it.theme_id || '_';
        const stId = it.sous_theme_id || '_';
        if (!tree[saId]) tree[saId] = { label: saId === '_' ? '(Sans sous-domaine)' : (saLbl(saId) || '(Sous-domaine)'), themes: {} };
        const tn = tree[saId].themes;
        if (!tn[thId]) tn[thId] = { label: thId === '_' ? '(Sans thème)' : themeLbl(thId), sousThemes: {} };
        const sn = tn[thId].sousThemes;
        if (!sn[stId]) sn[stId] = { label: stId === '_' ? '(Sans sous-thème)' : sousThLbl(stId), items: [] };
        sn[stId].items.push(it);
    });
    return tree;
}

// Une ligne d'item : référence, règlement, description, directives, statut,
// observations, et le bouton qui génère une constatation.
export function _execChkLigneHtml(it: ItemChecklist, ligne: LigneChk): string {
    const { respByItem, defaultStatutId, statutColor, statuts, nonSatIds, dossierId } = ligne;
    const _esc2 = escSocle();
    const r: ReponseChecklist = respByItem[String(it.id)] || {};
    const effStatut = r.statut_id || defaultStatutId;
    const col = statutColor(effStatut);
    const rowBg = col ? `background:${col}22;` : '';
    const _esc3 = (s: unknown) => _esc2(s);
    // Réf. Règlement : peut être un tableau JSON d'ids d'exigences ou du texte libre
    const exigencesAll = (window.PESSCO?.sharedData?.exigences as ExigenceChk[] | undefined) || [];
    let regDisplay = '';
    const rawReg = String(it.ref_reglement || '').trim();
    if (rawReg.startsWith('[')) {
        try {
            const arr: unknown = JSON.parse(rawReg);
            if (Array.isArray(arr)) {
                regDisplay = arr.map(id => {
                    const e = exigencesAll.find(x => x.id === id);
                    return e ? (e.reference + (e.libelle ? ' — ' + e.libelle : '')) : '';
                }).filter(Boolean).join('\n');
            }
        } catch (e) { regDisplay = rawReg; }
    } else {
        regDisplay = rawReg;
    }
    return `<tr data-item-id="${it.id}" data-ref="${_esc3((it.ref_item||'')+' '+(it.description||''))}" style="${rowBg}">
        <td><strong>${_esc3(it.ref_item || '-')}</strong></td>
        <td style="white-space:pre-wrap;font-size:0.72rem;color:#555;">${_esc3(regDisplay)}</td>
        <td style="white-space:pre-wrap;">${_esc3(it.description || '')}</td>
        <td style="white-space:pre-wrap;font-size:0.72rem;color:#555;">${_esc3(it.directives || '')}</td>
        <td><select class="exec-chk-fill-statut" data-item="${it.id}">
            ${statuts.map(s => `<option value="${s.id}" ${effStatut===s.id?'selected':''}>${_esc3(s.alias || s.libelle)}</option>`).join('')}
        </select></td>
        <td><textarea class="exec-chk-fill-obs" data-item="${it.id}" rows="2" placeholder="Observations terrain…">${_esc3(r.observations || '')}</textarea></td>
        <td style="text-align:center;">
            <div class="exec-chk-row-state" data-item="${it.id}" style="font-size:0.7rem;color:var(--text-muted);"></div>
            <button class="btn btn-sm btn-danger exec-chk-gen-btn" data-item="${it.id}"
                title="${te('generer_constatation')}"
                style="${nonSatIds.has(effStatut) ? '' : 'display:none;'}margin-top:0.2rem;padding:0.2rem 0.4rem;font-size:0.8rem;line-height:1;"
                onclick="execChkFillGenConstatation('${dossierId}','${it.id}')">⚠</button>
        </td>
    </tr>`;
}

// Les regroupements repliables et, au bout de chacun, la table de ses items.
export function _execChkGroupesHtml(items: ItemChecklist[], tree: ArbreChk, _itemRow: (it: ItemChecklist) => string): string {
    const _esc2 = escSocle();
    const _leafTable = (grpItems: ItemChecklist[]) => `<table class="exec-cli-inline-table" style="margin-top:0.3rem;">
        <thead><tr>
            <th style="width:90px;">${te('ref_item_col')}</th>
            <th style="min-width:170px;">${te('ref_reglement_col')}</th>
            <th style="min-width:280px;">Description</th>
            <th style="min-width:200px;">Directives</th>
            <th style="width:170px;">${te('status')}</th>
            <th style="min-width:220px;">Observations</th>
            <th style="width:60px;"></th>
        </tr></thead>
        <tbody>${grpItems.map(_itemRow).join('')}</tbody>
    </table>`;

    let groupsHtml = '';
    if (!items.length) {
        groupsHtml = `<div style="text-align:center;color:var(--text-muted);padding:1.5rem;font-style:italic;">${te('checklist_sans_item')}</div>`;
    } else {
        // Bouton d'activation/désactivation d'un regroupement
        const _grpToggleBtn = `<button type="button" class="exec-chk-grp-toggle" title="${te('basculer_regroupement')}"
            onclick="event.preventDefault();event.stopPropagation();execChkToggleGroup(this);">◉</button>`;
        groupsHtml = Object.keys(tree).map(saId => {
            const sa = tree[saId] as ArbreChk[string];
            const themesHtml = Object.keys(sa.themes).map(thId => {
                const th = sa.themes[thId] as ThemeArbre;
                const stsHtml = Object.keys(th.sousThemes).map(stId => {
                    const st = th.sousThemes[stId] as FeuilleChk;
                    // Masquer le bandeau « (Sans sous-thème) » : items affichés directement
                    if (stId === '_') {
                        return `<div class="exec-chk-grp-body" style="padding:0.3rem;">${_leafTable(st.items)}</div>`;
                    }
                    return `<details class="exec-chk-grp exec-chk-grp-st" open>
                        <summary>${_grpToggleBtn}<span class="exec-chk-grp-label">${_esc2(st.label)}</span> <span class="exec-chk-grp-count">${st.items.length}</span></summary>
                        <div class="exec-chk-grp-body">${_leafTable(st.items)}</div>
                    </details>`;
                }).join('');
                const thCount = Object.values(th.sousThemes).reduce((n, s) => n + s.items.length, 0);
                return `<details class="exec-chk-grp exec-chk-grp-th" open>
                    <summary>${_grpToggleBtn}<span class="exec-chk-grp-label">${_esc2(th.label)}</span> <span class="exec-chk-grp-count">${thCount}</span></summary>
                    <div class="exec-chk-grp-body">${stsHtml}</div>
                </details>`;
            }).join('');
            const saCount = Object.values(sa.themes).reduce((n, t) =>
                n + Object.values(t.sousThemes).reduce((m, s) => m + s.items.length, 0), 0);
            return `<details class="exec-chk-grp exec-chk-grp-sd" open>
                <summary>${_grpToggleBtn}<span class="exec-chk-grp-label">${_esc2(sa.label)}</span> <span class="exec-chk-grp-count">${saCount}</span></summary>
                <div class="exec-chk-grp-body">${themesHtml}</div>
            </details>`;
        }).join('');
    }
    return groupsHtml;
}

// ── Section rétractable « Activité » : renseignements du dossier courant ──
export function _execChkActiviteHtml(dossier: DossierChk): string {
    const _esc2 = escSocle();
    const _dval = (v: unknown) => (v === null || v === undefined || v === '') ? '—' : String(v);
    const refDossier = dossier.final_reference || dossier.base_reference || dossier.reference || dossier.id || '';
    const _prestObj: Prestataire & { ref_agrement?: string } = ((window.PESSCO?.sharedData?.prestataires as Prestataire[] | undefined) || execEtat().data.prestataires || [])
        .find(p => p.id === dossier.prestataire_id) || {};
    const prestNom = dossier.prestataire_nom || _prestObj.nom || '';
    const refAgrement = _prestObj.ref_agrement || '';
    let equipeStr = '';
    try {
        let eq: unknown = dossier.realisation_equipe;
        eq = typeof eq === 'string' ? JSON.parse(eq || '[]') : (eq || []);
        if (!Array.isArray(eq) || !eq.length) {
            let ne: unknown = dossier.notif_equipe;
            ne = typeof ne === 'string' ? JSON.parse(ne || '[]') : (ne || []);
            eq = Array.isArray(ne) ? ne : [];
        }
        equipeStr = (eq as unknown[]).map(m => {
            const nom = typeof m === 'string' ? m : ((m as { nom?: string }).nom || '');
            const role = typeof m === 'object' ? ((m as { role?: string }).role || '') : '';
            return nom ? (' - ' + nom + (role ? ` (${role})` : '')) : '';
        }).filter(Boolean).join('\n');
    } catch (e) {}
    // Domaine = domaine de rattachement du secteur ; Secteur = secteur de rattachement du prestataire
    const _domSec = _execResolveDossierDomSec(dossier);
    // Priorité aux données saisies à l'étape Réalisation, repli sur la Notification
    const dateDebut = dossier.realisation_date_debut || dossier.notif_date_debut || dossier.date_debut_execution || '';
    const dateFin = dossier.realisation_date_fin || dossier.notif_date_fin || dossier.date_fin_execution || '';
    const lieu = dossier.realisation_lieu || dossier.notif_lieu || dossier.notif_fait_a || '';
    let nature = dossier.realisation_nature || dossier.notif_nature || '';
    if (nature) nature = nature.charAt(0).toUpperCase() + nature.slice(1);
    const objet = dossier.realisation_activite || dossier.objet_activite || dossier.notification_objet || '';
    const perimetre = dossier.realisation_perimetre || dossier.notif_perimetre_valide || dossier.notif_perimetre || '';
    const _fld = (lbl: string, val: unknown, flex?: string) => `<div style="flex:${flex || '1 1 140px'};min-width:0;">
        <div style="font-size:0.62rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.03em;">${lbl}</div>
        <div style="font-size:0.8rem;font-weight:600;color:#1f2937;white-space:pre-wrap;word-break:break-word;">${_esc2(_dval(val))}</div>
    </div>`;
    const activiteHtml = `<details class="exec-chk-activite" open style="border:1px solid var(--border);border-radius:6px;margin-bottom:0.6rem;background:#fff;">
        <summary style="cursor:pointer;padding:0.4rem 0.7rem;font-weight:700;font-size:0.82rem;background:var(--primary, #1a365d);color:#fff;border-radius:6px 6px 0 0;list-style:none;">▸ Activité${_domSec.domaineNom ? ' - ' + _esc2(_domSec.domaineNom) : ''}</summary>
        <div style="padding:0.5rem 0.7rem;display:flex;flex-direction:column;gap:0.45rem;">
            <div style="display:flex;flex-wrap:wrap;gap:0.6rem 1rem;">
                ${_fld('Référence du dossier', refDossier)}
                ${_fld('Prestataire', prestNom)}
                ${_fld('Réf Agrément', refAgrement)}
                ${_fld('Secteur', _domSec.secteurNom)}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.6rem 1rem;">
                ${_fld("Nature de l'activité", nature)}
                ${_fld('Date Début', dateDebut ? dateLisible(dateDebut) : '')}
                ${_fld('Date Fin', dateFin ? dateLisible(dateFin) : '')}
                ${_fld('Lieu', lieu)}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.6rem 1rem;">
                ${_fld('Objet', objet, '1 1 0')}
                ${_fld('Périmètre', perimetre, '3 1 0')}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.6rem 1rem;">
                ${_fld("Équipe d'audit / inspection", equipeStr, '1 1 100%')}
            </div>
        </div>
    </details>`;
    return activiteHtml;
}

// Le volet plein écran de saisie : ses styles, son entête, ses filtres et les regroupements.
export function _execChkFillerHtml(cl: ChecklistExec, dossierId: unknown, checklistId: unknown, statuts: StatutChecklist[], activiteHtml: string, groupsHtml: string): string {
    const _esc2 = escSocle();
    return `
    <div id="execChkFillerWrap" class="exec-cli-slicer-wrap">
        <style>
            #execChkFillerWrap { position:fixed; top:var(--topbar-height, 56px); left:var(--sidebar-width, 240px); right:0; bottom:0; z-index:1100; transition:left 0.3s ease; }
            body.app-sidebar-collapsed #execChkFillerWrap { left:var(--sidebar-collapsed, 60px); }
            #execChkFillerWrap .exec-cli-slicer-overlay { position:absolute; inset:0; background:rgba(15,23,42,0.35); }
            #execChkFillerWrap .exec-cli-slicer { position:absolute; top:0; right:0; bottom:0; left:0; width:auto; max-width:100%;
                background:var(--bg, #fff); box-shadow:-8px 0 30px rgba(0,0,0,0.18);
                display:flex; flex-direction:column; animation:execCliSlideIn 0.25s ease; }
            @media (max-width: 640px) {
                #execChkFillerWrap { left:0; }
            }
            @keyframes execCliSlideIn { from { transform:translateX(40px); opacity:0; } to { transform:translateX(0); opacity:1; } }
            #execChkFillerWrap .exec-cli-slicer-header { display:flex; align-items:center; justify-content:space-between; padding:0.75rem 1.25rem; border-bottom:1px solid var(--border); background:var(--bg-card); gap:0.5rem; flex-wrap:wrap; }
            #execChkFillerWrap .exec-cli-slicer-body { flex:1; overflow-y:auto; padding:1rem 1.25rem; }
            #execChkFillerWrap .exec-cli-inline-table { width:100%; border-collapse:collapse; font-size:0.78rem; }
            #execChkFillerWrap .exec-cli-inline-table thead th { background:var(--primary, #1a365d); color:#fff; text-align:left; padding:0.45rem 0.55rem; font-weight:600; font-size:0.72rem; text-transform:uppercase; letter-spacing:0.04em; position:sticky; top:0; z-index:1; }
            #execChkFillerWrap .exec-cli-inline-table tbody td { border-bottom:1px solid var(--border); padding:0.35rem 0.45rem; vertical-align:top; }
            #execChkFillerWrap .exec-cli-inline-table tbody tr:hover { background:rgba(59,130,246,0.04); }
            #execChkFillerWrap .exec-cli-inline-table select, #execChkFillerWrap .exec-cli-inline-table textarea {
                width:100%; border:1px solid var(--border); border-radius:4px; padding:0.3rem 0.4rem; font-size:0.78rem;
                background:#fff; font-family:inherit; resize:vertical;
            }
            #execChkFillerWrap .exec-cli-inline-table select:focus, #execChkFillerWrap .exec-cli-inline-table textarea:focus {
                outline:none; border-color:#3b82f6; box-shadow:0 0 0 2px rgba(59,130,246,0.15);
            }
            #execChkFillerWrap .exec-cli-inline-table textarea { min-height:36px; max-height:160px; line-height:1.3; }
            #execChkFillerWrap .exec-chk-grp { border:1px solid var(--border); border-radius:6px; margin-bottom:0.4rem; background:#fff; }
            #execChkFillerWrap .exec-chk-grp > summary { cursor:pointer; padding:0.4rem 0.7rem; font-weight:700; font-size:0.82rem; list-style:none; user-select:none; display:flex; align-items:center; gap:0.4rem; }
            #execChkFillerWrap .exec-chk-grp > summary::-webkit-details-marker { display:none; }
            #execChkFillerWrap .exec-chk-grp > summary::before { content:'▸'; font-size:0.7rem; transition:transform 0.15s; }
            #execChkFillerWrap .exec-chk-grp[open] > summary::before { transform:rotate(90deg); }
            #execChkFillerWrap .exec-chk-grp-sd > summary { background:var(--primary, #1a365d); color:#fff; border-radius:6px 6px 0 0; }
            #execChkFillerWrap .exec-chk-grp-th > summary { background:#e2e8f0; color:#1a365d; }
            #execChkFillerWrap .exec-chk-grp-st > summary { background:#f1f5f9; color:#334155; font-weight:600; }
            #execChkFillerWrap .exec-chk-grp-count { background:rgba(0,0,0,0.12); color:inherit; border-radius:10px; padding:0 0.45rem; font-size:0.7rem; font-weight:600; }
            #execChkFillerWrap .exec-chk-grp-sd > .exec-chk-grp-body { padding:0.4rem 0.4rem 0.4rem 0.8rem; }
            #execChkFillerWrap .exec-chk-grp-th > .exec-chk-grp-body { padding:0.35rem 0.35rem 0.35rem 0.7rem; }
            #execChkFillerWrap .exec-chk-grp-st > .exec-chk-grp-body { padding:0.3rem; }
            #execChkFillerWrap .exec-chk-grp.exec-chk-hidden { display:none; }
            #execChkFillerWrap .exec-chk-activite > summary::-webkit-details-marker { display:none; }
            #execChkFillerWrap .exec-chk-activite > summary { display:flex; align-items:center; gap:0.35rem; }
            #execChkFillerWrap .exec-chk-grp-toggle { background:none; border:none; cursor:pointer; font-size:0.9rem; color:inherit; padding:0 0.2rem; line-height:1; opacity:0.85; }
            #execChkFillerWrap .exec-chk-grp-toggle:hover { opacity:1; }
            #execChkFillerWrap .exec-chk-grp.exec-chk-grp-off > summary { opacity:0.5; }
            #execChkFillerWrap .exec-chk-grp.exec-chk-grp-off > summary .exec-chk-grp-label { text-decoration:line-through; }
            #execChkFillerWrap tr.exec-chk-row-off { opacity:0.4; }
            #execChkFillerWrap tr.exec-chk-row-off select, #execChkFillerWrap tr.exec-chk-row-off textarea,
            #execChkFillerWrap tr.exec-chk-row-off .exec-chk-gen-btn { pointer-events:none; }
        </style>
        <div class="exec-cli-slicer-overlay" onclick="execCloseChecklistFiller('${dossierId}')"></div>
        <aside class="exec-cli-slicer" role="dialog" aria-modal="true">
            <header class="exec-cli-slicer-header">
                <div>
                    <div style="font-size:0.72rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:0.05em;">${te('renseigner_checklist_titre')}</div>
                    <div style="font-weight:700;font-size:1rem;">${cl.reference ? _esc2(cl.reference) + ' — ' : ''}${_esc2(cl.nom)}</div>
                </div>
                <div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;">
                    <span id="execChkFillerSaveState" style="font-size:0.75rem;color:var(--text-muted);"></span>
                    <button class="btn btn-sm btn-primary" onclick="execChkFillExportPdf('${dossierId}','${checklistId}')" title="Exporter PDF">${icones().pdf || ''} Exporter PDF</button>
                    <button class="btn btn-sm btn-primary" onclick="execChkFillExportXlsx('${dossierId}','${checklistId}')" title="Exporter Excel">${icones().download || ''} Exporter Excel</button>
                    <button class="btn btn-sm btn-primary" onclick="document.getElementById('execChkFillImportFile').click()" title="Importer">${icones().upload || ''} Importer</button>
                    <input type="file" id="execChkFillImportFile" accept=".xlsx" style="display:none" onchange="execChkFillImportXlsx('${dossierId}','${checklistId}',event)">
                    <button class="btn btn-sm btn-ghost" onclick="execCloseChecklistFiller('${dossierId}')" title="${te('close')}">✕</button>
                </div>
            </header>
            <div class="exec-cli-slicer-body">
                ${activiteHtml}
                <div style="display:flex;align-items:flex-end;gap:0.7rem;margin-bottom:0.6rem;flex-wrap:wrap;">
                    <div id="execChkFillerSummary" style="display:flex;flex-wrap:wrap;gap:0.6rem;"></div>
                    <div style="display:flex;flex-direction:column;gap:0.4rem;flex:1 1 340px;min-width:240px;">
                        <div style="display:flex;gap:0.4rem;justify-content:flex-end;">
                            <button class="btn btn-sm btn-primary" onclick="execChkFillExpandAll(true)">${te('tout_deplier_btn')}</button>
                            <button class="btn btn-sm btn-primary" onclick="execChkFillExpandAll(false)">▲ Tout plier</button>
                        </div>
                        <div style="display:flex;gap:0.4rem;align-items:center;">
                            <input type="text" id="execChkFillSearch" placeholder="🔎 Rechercher…" oninput="execChkFillApplyFilter()"
                                style="padding:0.32rem 0.5rem;border:1px solid var(--border);border-radius:5px;font-size:0.78rem;flex:2 1 140px;min-width:110px;">
                            <select id="execChkFillStatutFilter" onchange="execChkFillApplyFilter()"
                                style="padding:0.32rem 0.5rem;border:1px solid var(--border);border-radius:5px;font-size:0.78rem;flex:1 1 110px;min-width:90px;">
                                <option value="">Tous statuts</option>
                                ${statuts.map(s => `<option value="${s.id}">${_esc2(s.alias || s.libelle)}</option>`).join('')}
                            </select>
                            <button class="btn btn-sm btn-ghost" title="${te('reinitialiser_filtres')}" style="flex:0 0 auto;"
                                onclick="document.getElementById('execChkFillSearch').value='';document.getElementById('execChkFillStatutFilter').value='';execChkFillApplyFilter();">↺</button>
                        </div>
                    </div>
                </div>
                <p style="font-size:0.78rem;color:var(--text-muted);margin:0 0 0.5rem;">${te('reponses_enregistrees_1')} <strong>brouillon</strong> ${te('reponses_enregistrees_2')}</p>
                <div id="execChkFillerGroups" style="overflow:auto;">${groupsHtml}</div>
            </div>
        </aside>
    </div>`;
}

// Résout le domaine et le secteur de rattachement d'un dossier.
// Secteur = secteur de rattachement du prestataire ; Domaine = domaine de rattachement du secteur.
export function _execResolveDossierDomSec(dossier: DossierChk | null | undefined) {
    const prest: Prestataire = ((window.PESSCO?.sharedData?.prestataires as Prestataire[] | undefined) || execEtat().data.prestataires || [])
        .find(p => p.id === (dossier || {}).prestataire_id) || {};
    const secId = prest.secteur_id || (dossier || {}).secteur_id || '';
    const secObj = (execEtat().data.secteurs || []).find(s => s.id === secId) || {};
    const domObj = (execEtat().data.domaines || []).find(d => d.id === secObj.domaine_id) || {};
    return {
        secteurId: secId,
        secteurNom: secObj.nom || secObj.code || '',
        domaineId: secObj.domaine_id || '',
        domaineNom: domObj.nom || domObj.code || '',
        domaineCode: domObj.code || ''
    };
}
