// OASIS — « Exécution de la Surveillance » (SURV) : les sous-thèmes d'une
// checklist — leur liste, leur fenêtre, leur export et leur import
// (ADR-003, 5.c — n° 5.f.166).
//
// Portage, à la lettre, d'`exec-parametres.js`.
import {
  annoncerDe, api, confirmerDe, escSocle, execApiRacine, fenetreDe, icones, messageDe, messageErreur, te, telecharger,
} from './partage';
import { _execCl_data, execRefreshChecklists } from './parametres-checklists';
import type { ThemeParam } from './parametres-types';

/** Les thèmes de supervision partagés par le portail. */
const themesPartages = (): ThemeParam[] => (window.PESSCO?.sharedData?.themesSupervision as ThemeParam[] | undefined) || [];

// ── Manager des sous-thèmes pour une checklist ──
export function execOpenSousThemesManager(clId: unknown): void {
    const D = _execCl_data();
    const cl = D.checklists.find(c => c.id === clId);
    const _parse = (v: unknown): unknown[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    const saIds = _parse(cl?.sous_activites_ids);
    const allThemes = themesPartages();
    const themes = saIds.length
        ? allThemes.filter(t => !t.sous_activite_id || saIds.includes(t.sous_activite_id))
        : allThemes;
    const sousThemes = D.sousThemes.filter(s => s.checklist_id === clId).slice().sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const themeLabel = (id: unknown): string => themes.find(t => t.id === id)?.libelle || (allThemes.find(t => t.id === id)?.libelle || '-');
    const _esc2 = escSocle();

    const rowsHtml = sousThemes.length ? sousThemes.map(s => `<tr>
        <td>${_esc2(themeLabel(s.theme_id))}</td>
        <td>${_esc2(s.libelle)}</td>
        <td style="text-align:center;">${s.ordre || 0}</td>
        <td style="text-align:right;">
            <button class="btn btn-sm btn-ghost" onclick="execOpenSousThemeModal('${clId}','${s.id}')">${icones().edit}</button>
            <button class="btn btn-sm btn-ghost" onclick="execDeleteSousTheme('${s.id}','${clId}')" style="color:#ef4444;">${icones().delete}</button>
        </td>
    </tr>`).join('') : `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:0.8rem;">${te('aucun_sous_theme')}</td></tr>`;

    fenetreDe()('Sous-thèmes — ' + (cl?.nom || ''), `
        <div style="display:flex;gap:0.4rem;justify-content:flex-end;margin-bottom:0.5rem;flex-wrap:wrap;">
            <button class="btn btn-sm btn-primary" onclick="execSousThemesExportXlsx('${clId}')" title="Exporter Excel">${icones().download || ''} Exporter Excel</button>
            <button class="btn btn-sm btn-primary" onclick="document.getElementById('execSousThemesImportFile').click()" title="Importer">${icones().upload || ''} Importer</button>
            <input type="file" id="execSousThemesImportFile" accept=".xlsx" style="display:none" onchange="execSousThemesImportXlsx('${clId}',event)">
            <button class="btn btn-sm btn-primary" onclick="execOpenSousThemeModal('${clId}')">${icones().add} Ajouter</button>
        </div>
        <table class="exec-table" style="width:100%;font-size:0.78rem;">
            <thead><tr><th>${te('theme_col')}</th><th>${te('sous_theme_col')}</th><th style="text-align:center;width:60px;">Ordre</th><th></th></tr></thead>
            <tbody>${rowsHtml}</tbody>
        </table>
    `, `<button class="shell-btn shell-btn-outline" onclick="shellCloseModal();execOpenChecklistEditor('${clId}')">${te('retour_checklist')}</button>`);
}

// ── Export / Import xlsx des sous-thèmes d'une checklist ──
export function execSousThemesExportXlsx(clId: unknown): void {
    telecharger(`${execApiRacine()}/checklists/${clId}/sous-themes/export-xlsx`);
}

export async function execSousThemesImportXlsx(clId: unknown, ev: unknown): Promise<void> {
    const file = (ev as { target?: HTMLInputElement } | null | undefined)?.target?.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
        const res = await fetch(`${execApiRacine()}/checklists/${clId}/sous-themes/import-xlsx`, {
            method: 'POST', body: fd
        });
        const j = await res.json().catch(() => ({})) as { imported?: unknown };
        if (!res.ok) throw new Error(messageErreur(j as Parameters<typeof messageErreur>[0], res.status));
        annoncerDe()(te('import_ok_sous_themes', j.imported), 'success');
        await execRefreshChecklists();
        execOpenSousThemesManager(clId);
    } catch (e) {
        annoncerDe()(te('import_echoue', messageDe(e) || e), 'error');
    } finally {
        if ((ev as { target?: HTMLInputElement } | null | undefined)?.target) (ev as { target: HTMLInputElement }).target.value = '';
    }
}

export function execOpenSousThemeModal(clId: unknown, stId?: unknown): void {
    const D = _execCl_data();
    const item = stId ? D.sousThemes.find(s => s.id === stId) : null;
    const cl = D.checklists.find(c => c.id === clId);
    const _parse = (v: unknown): unknown[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    const saIds = _parse(cl?.sous_activites_ids);
    const allThemes = themesPartages();
    const themes = saIds.length
        ? allThemes.filter(t => !t.sous_activite_id || saIds.includes(t.sous_activite_id))
        : allThemes;
    const _esc2 = escSocle();
    fenetreDe()((item ? 'Modifier' : 'Ajouter') + ' — Sous-thème', `
        <div class="shell-form-group">
            <label>${te('theme_requis')}</label>
            <select id="stTheme" class="shell-input">
                ${themes.map(t => `<option value="${t.id}" ${item?.theme_id===t.id?'selected':''}>${_esc2(t.libelle)}</option>`).join('')}
            </select>
        </div>
        <div class="shell-form-group">
            <label>${te('libelle_sous_theme_requis')}</label>
            <input id="stLib2" class="shell-input" value="${_esc2(item?.libelle || '')}">
        </div>
        <div class="shell-form-group">
            <label>Ordre</label>
            <input id="stOrd2" type="number" class="shell-input" value="${item?.ordre ?? 0}" min="0">
        </div>
    `, `
        <button class="shell-btn shell-btn-outline" onclick="execOpenSousThemesManager('${clId}')">${te('retour_btn')}</button>
        <button class="shell-btn shell-btn-primary" onclick="execSaveSousTheme('${clId}','${stId || ''}')">${te('save')}</button>
    `);
}

/** La valeur d'un champ, telle que l'ancien la lisait : `?.value`, sans autre garde. */
const champ = (id: string): HTMLInputElement | null => document.getElementById(id) as HTMLInputElement | null;

export async function execSaveSousTheme(clId: unknown, stId: unknown): Promise<void> {
    const data = {
        checklist_id: clId,
        theme_id: champ('stTheme')?.value || '',
        libelle: champ('stLib2')?.value.trim() || '',
        ordre: parseInt(champ('stOrd2')?.value || '0', 10) || 0
    };
    if (!data.theme_id || !data.libelle) { annoncerDe()(te('theme_libelle_requis'), 'error'); return; }
    try {
        if (stId) await api('/api/exec-checklist-sous-themes/' + stId, { method: 'PUT', body: JSON.stringify(data) });
        else      await api('/api/exec-checklist-sous-themes',          { method: 'POST', body: JSON.stringify(data) });
        await execRefreshChecklists();
        execOpenSousThemesManager(clId);
    } catch (e) { annoncerDe()(messageDe(e) || te('erreur_generique'), 'error'); }
}

export async function execDeleteSousTheme(stId: unknown, clId: unknown): Promise<void> {
    if (!await confirmerDe()(te('confirmer_suppr_sous_theme'))) return;
    try {
        await api('/api/exec-checklist-sous-themes/' + stId, { method: 'DELETE' });
        await execRefreshChecklists();
        execOpenSousThemesManager(clId);
    } catch (e) { annoncerDe()(messageDe(e) || te('erreur_generique'), 'error'); }
}
