// OASIS — « Exécution de la Surveillance » (SURV) : deux sections de la
// rédaction — les checklists, les pièces et les autres documents ; les
// constatations et leurs fiches — et les dépôts de fichiers du dossier
// (ADR-003, 5.c — n° 5.f.168).
//
// Portage, à la lettre, d'`exec-activites.js`.
import {
  badgeGravite, badgeStatut, dateLisible, deposerPiece, esc, escAttr, escAttrDe, estAdmin, icones, lienPiece, messageDe, te, toastDe,
} from './partage';
import { etat } from './activites-etapes';
import { _execRealisationPjRow } from './activites-realisation';
import type { DossierActivite, FichierLu, PieceJointe } from './activites-types';

// Onglet « Checklists » : checklists et pièces jointes issues de l'étape Réalisation,
// puis les autres documents.
export function _dossierOngletChecklists(dossier: DossierActivite, dossierId: unknown, canEdit: boolean): string {
    // ── Section Checklists renseignées (issues de l'étape Réalisation) ──
    const _parse = (v: unknown): string[] => { try { return JSON.parse((v || '[]') as string); } catch { return []; } };
    const realChkIds = _parse(dossier.realisation_checklists);
    const validees = _parse(dossier.checklists_validees);
    const allChecklists = etat().data.checklists || [];
    const allItems = etat().data.checklistItems || [];
    const chkSectionHtml = realChkIds.length
        ? realChkIds.map(cid => {
            const c = allChecklists.find(x => x.id === cid);
            if (!c) return '';
            const nbItems = allItems.filter(i => i.checklist_id === cid).length;
            const isVal = validees.includes(cid);
            return `<div style="display:flex;align-items:center;gap:0.6rem;padding:0.5rem 0.7rem;border:1px solid var(--border);border-radius:6px;margin-bottom:0.4rem;background:#fff;">
                <span style="font-weight:600;font-size:0.85rem;flex:1;">${c.reference ? esc(c.reference) + ' — ' : ''}${esc(c.nom)}
                    <span style="color:var(--text-muted);font-weight:400;font-size:0.75rem;">(${nbItems} item${nbItems>1?'s':''})</span>
                </span>
                ${isVal
                    ? `<span style="background:#dcfce7;color:#166534;border:1px solid #86efac;border-radius:4px;padding:0.15rem 0.5rem;font-size:0.74rem;font-weight:700;">${te('validee_badge')}</span>`
                    : ''}
                <button class="btn btn-sm btn-outline" onclick="execOpenChecklistFiller('${dossierId}','${cid}')">${isVal ? '👁 Consulter' : '📝 Renseigner'}</button>
                ${canEdit ? (isVal
                    ? `<button class="btn btn-sm btn-ghost" onclick="execSetDossierChecklistValidee('${dossierId}','${cid}',false)" title="${te('annuler_validation')}">↩</button>`
                    : `<button class="btn btn-sm btn-primary" onclick="execSetDossierChecklistValidee('${dossierId}','${cid}',true)">${te('checklist_validee_btn')}</button>`) : ''}
            </div>`;
        }).filter(Boolean).join('')
        : `<p style="color:var(--text-muted);font-size:0.83rem;font-style:italic;">${te('aucune_checklist_realisation')}</p>`;

    // ── Section Pièces jointes de l'activité (issues de l'étape Réalisation) ──
    let realPjs: PieceJointe[] = [];
    try {
        realPjs = (typeof dossier.realisation_pieces_jointes === 'string'
            ? JSON.parse(dossier.realisation_pieces_jointes || '[]')
            : (dossier.realisation_pieces_jointes || [])) as PieceJointe[];
    } catch (e) { realPjs = []; }
    if (!Array.isArray(realPjs)) realPjs = [];
    const pjRowsHtml = realPjs.map(pj => _execRealisationPjRow(pj, canEdit)).join('');
    const pjSectionHtml = `<div id="realisation_pj_list">${pjRowsHtml}</div>
        ${canEdit ? `
        <div style="margin-top:0.5rem;display:flex;gap:0.5rem;">
            <button class="btn btn-sm btn-outline" onclick="document.getElementById('realisation_pj_input').click()">${icones().upload} Ajouter / remplacer</button>
            <button class="btn btn-sm btn-primary" onclick="execSaveRedactionPj('${dossierId}')">${icones().check} Enregistrer</button>
            <input type="file" id="realisation_pj_input" style="display:none;" multiple onchange="execUploadRealisationPj(this.files)">
        </div>`
        : (realPjs.length ? '' : `<p style="color:var(--text-muted);font-size:0.83rem;font-style:italic;">${te('aucune_pj_realisation')}</p>`)}`;

    return `
    <div style="margin-bottom:1.25rem;">
        <h4 style="margin:0 0 0.5rem;font-size:0.9rem;color:#1a365d;">${te('checklists_renseignees')}</h4>
        ${chkSectionHtml}
        ${canEdit ? `<button class="btn btn-sm btn-outline" style="margin-top:0.5rem;" onclick="execOpenChecklistsPicker('${dossierId}','checklists')">${icones().add} Ajouter des checklists</button>` : ''}
    </div>
    <div style="margin-bottom:1.25rem;">
        <h4 style="margin:0 0 0.5rem;font-size:0.9rem;color:#1a365d;">${te('real_section_pj')}</h4>
        ${pjSectionHtml}
    </div>
    <h4 style="margin:0 0 0.5rem;font-size:0.9rem;color:#1a365d;">Autres documents</h4>
    <div id="dossier_checklists_list">
        ${(dossier.checklists || []).map(cl => `
        <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.35rem;" data-path="${escAttr(cl.path || '')}">
            ${icones().file} <span style="flex:1;">${esc(cl.filename || cl)}</span>
            ${canEdit ? `<button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>` : ''}
        </div>`).join('')}
    </div>
    ${canEdit ? `
    <div class="exec-upload-zone" style="margin-top:0.75rem;padding:1.5rem;border:2px dashed var(--border);border-radius:8px;text-align:center;color:var(--text-muted);cursor:pointer;font-size:0.85rem;" onclick="document.getElementById('dossier_checklist_input').click()">
        ${icones().upload} ${te('upload_zone')}
        <input type="file" id="dossier_checklist_input" style="display:none;" multiple onchange="execUploadDossierFile(this.files, 'checklist')">
    </div>` : ''}`;
}

// Onglet « Constatations » : la table du dossier et les fiches de chaque constatation.
export function _dossierOngletConstatations(dossier: DossierActivite, dossierId: unknown, canEdit: boolean): string {
    const constatations = dossier.constatations || [];
    // Determine rapport validation status for the Modifier button
    const rapports = dossier.rapports || [];
    const hasRapportValide = rapports.some(r => r.statut === 'valide');
    const hasRapportTransmis = rapports.some(r => r.statut === 'transmis');
    const isAdmin = estAdmin();
    return `
    <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.75rem;flex-wrap:wrap;">
        ${canEdit ? `
        <button class="btn btn-sm btn-danger" onclick="execOpenFNCForm('${dossierId}')">
            ${icones().add} ${te('ajouter_constatation')}
        </button>` : ''}
        ${constatations.length > 0 ? `
        <button class="btn btn-primary btn-sm" onclick="execExportConstatations('${dossierId}','xlsx')" title="Exporter Excel">
            ${icones().download || icones().file} Exporter Excel
        </button>
        <button class="btn btn-primary btn-sm" onclick="execFichesConstatDossier('${dossierId}')" title="Exporter PDF">
            ${icones().pdf || icones().download || icones().file} Exporter PDF
        </button>` : ''}
    </div>
    ${constatations.length === 0 ? `<p style="color:var(--text-muted);font-size:0.85rem;">${te('no_data')}</p>` : `
    <div style="overflow-x:auto;">
    <table class="exec-data-table" id="exec_constatations_table">
        <thead><tr>
            <th>${te('reference')}</th>
            <th>${te('criticite')}</th>
            <th style="min-width:180px;">${te('description_constatation')}</th>
            <th>${te('date_ouv_col')}</th>
            <th>${te('delai_col_court')}</th>
            <th>${te('date_due')}</th>
            <th>${te('preuves')}</th>
            <th>${te('status')}</th>
            <th style="width:1%;white-space:nowrap;text-align:center;">${te('actions')}</th>
        </tr></thead>
        <tbody>
            ${constatations.map(c => {
                const preuves = (c.preuves_constatation || []) as (FichierLu | string)[];
                const preuvesHtml = preuves.length > 0 ? preuves.map(p => {
                    const fname = typeof p === 'object' ? (p.filename || p.name || '') : p;
                    const fpath = typeof p === 'object' ? (p.path || '') : '';
                    return fpath ? `<a href="${escAttrDe()(lienPiece(fpath))}" download="${escAttr(fname)}" style="display:inline-flex;align-items:center;gap:0.2rem;font-size:0.8rem;color:var(--primary);">${icones().file} ${esc(fname)}</a>` : `<span style="font-size:0.8rem;">${esc(fname)}</span>`;
                }).join('<br>') : '-';
                // Read-only when rapport validé/transmis or dossier clôturé (admin bypass)
                const isConstReadOnly = (hasRapportValide || hasRapportTransmis || dossier.statut === 'cloture') && !isAdmin;
                let modifierBtn = '';
                if (isConstReadOnly) {
                    modifierBtn = `<button class="btn btn-sm btn-outline" style="padding:0.2rem 0.4rem;" onclick="execViewFNC('${dossierId}','${c.id}')" title="${te('consulter')}">${icones().eye||'👁'}</button>`;
                } else {
                    modifierBtn = `<button class="btn btn-sm btn-outline" style="padding:0.2rem 0.4rem;" onclick="execEditFNC('${dossierId}','${c.id}')" title="${te('modifier_fnc')}">${icones().edit}</button>`;
                }
                const autoGenFlag = c.checklist_item_id
                    ? ` <span title="Cette constatation a été générée automatiquement à partir d'une checklist. Une revue de la constatation est nécessaire ainsi que sa validation." style="cursor:help;color:#f59e0b;font-size:0.95rem;">&#9888;</span>`
                    : '';
                return `<tr>
                <td><strong>${esc(c.reference || '')}</strong>${autoGenFlag}</td>
                <td>${badgeGravite(c.criticite || c.gravite)}</td>
                <td style="white-space:normal;word-break:break-word;">${esc(c.description || c.titre || '')}</td>
                <td>${dateLisible(c.date_ouverture || '')}</td>
                <td>${esc(c.delai_solde || c.delai_correction || '-')}</td>
                <td>${dateLisible(c.date_due_cloture || c.date_due || '')}</td>
                <td>${preuvesHtml}</td>
                <td>${badgeStatut(c.statut)}</td>
                <td style="text-align:center;white-space:nowrap;"><div class="exec-cellule-boutons serre">
                    ${modifierBtn}
                    <button class="btn btn-sm btn-outline" id="fiches_btn_${c.id}" style="padding:0.2rem 0.4rem;" onclick="_execToggleFiches('${c.id}')" title="Fiches">
                        ${icones().file}<span class="caret" style="display:inline-block;transition:transform 0.15s;">▸</span>
                    </button>
                    ${(!isConstReadOnly || isAdmin) ? `<button class="btn btn-sm btn-outline" style="color:#ef4444;border-color:#ef4444;padding:0.2rem 0.4rem;" onclick="execDeleteConstatation('${c.id}')" title="${te('delete')}">${icones().x || '✕'}</button>` : ''}
                </div></td>
            </tr>
            <tr id="fiches_row_${c.id}" style="display:none;">
                <td colspan="9" style="background:var(--bg);padding:0.6rem 0.8rem;border-top:none;">
                    <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
                        <span style="font-size:0.78rem;color:var(--text-muted);font-weight:600;margin-right:0.4rem;">Fiches :</span>
                        <button class="btn btn-sm btn-outline" onclick="execExportFicheConstat('${c.id}','pdf')">
                            ${icones().pdf||icones().file} ${te('fiche_constat')} (PDF)
                        </button>
                        <button class="btn btn-sm btn-outline" onclick="execExportFicheConstat('${c.id}','word')">
                            ${icones().file} ${te('fiche_constat')} (Word)
                        </button>
                        <button class="btn btn-sm btn-outline" onclick="execExportFicheSuivi('${c.id}','pdf')">
                            ${icones().pdf||icones().clipboard} ${te('fiche_suivi')} (PDF)
                        </button>
                        <button class="btn btn-sm btn-outline" onclick="execExportFicheSuivi('${c.id}','word')">
                            ${icones().clipboard} ${te('fiche_suivi')} (Word)
                        </button>
                    </div>
                </td>
            </tr>`}).join('')}
        </tbody>
    </table>
    </div>`}`;
}

export async function execUploadDossierFile(files: FileList | File[] | null | undefined, type: string): Promise<void> {
    if (!files || files.length === 0) return;
    for (const file of files) {
        try {
            const data = await deposerPiece(file);
            const listId = type === 'checklist' ? 'dossier_checklists_list' : 'dossier_annexes_list';
            const container = document.getElementById(listId);
            if (container) {
                const div = document.createElement('div');
                div.style.cssText = 'display:flex;align-items:center;gap:0.5rem;margin-bottom:0.35rem;';
                div.innerHTML = `${icones().file} <span style="flex:1;">${esc(data.filename)}</span>
                    <button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>`;
                div.dataset.path = data.path;
                container.appendChild(div);
            }
        } catch (e) {
            console.error('Upload error:', e);
            toastDe()(`${file.name} : ${(e && messageDe(e)) || te('televersement_impossible')}`, 'error');
        }
    }
}

export function execAddAnnexeBlock(): void {
    const container = document.getElementById('dossier_annexes_list');
    if (!container) return;
    const div = document.createElement('div');
    div.className = 'dossier-annexe-item';
    div.style.cssText = 'border:1px solid var(--border);border-radius:8px;padding:0.75rem;margin-bottom:0.75rem;';
    div.innerHTML = `
        <div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:0.5rem;">
            <input type="text" class="form-input annexe-intitule" value="" placeholder="${te('intitule_annexe')}" style="flex:1;">
            <button class="btn btn-sm btn-danger" onclick="this.closest('.dossier-annexe-item').remove()">${icones().x}</button>
        </div>
        <textarea class="form-input annexe-contenu" rows="3" style="resize:vertical;margin-bottom:0.5rem;" placeholder="Contenu..."></textarea>
        <div class="annexe-files" style="display:flex;gap:0.5rem;flex-wrap:wrap;"></div>
        <div style="margin-top:0.5rem;">
            <button class="btn btn-sm btn-outline" onclick="this.nextElementSibling.click();">${icones().upload} Pièces jointes</button>
            <input type="file" style="display:none;" multiple onchange="execUploadAnnexeFile(this)">
        </div>`;
    container.appendChild(div);
}

export async function execUploadAnnexeFile(input: HTMLInputElement): Promise<void> {
    if (!input.files || input.files.length === 0) return;
    const annexeItem = input.closest('.dossier-annexe-item');
    const filesContainer = annexeItem?.querySelector('.annexe-files');
    if (!filesContainer) return;
    for (const file of input.files) {
        try {
            const data = await deposerPiece(file);
            const span = document.createElement('span');
            span.style.cssText = 'display:inline-flex;align-items:center;gap:0.25rem;padding:0.2rem 0.5rem;background:var(--bg);border-radius:4px;font-size:0.8rem;';
            span.dataset.path = data.path;
            span.dataset.filename = data.filename;
            span.innerHTML = `${icones().file} ${esc(data.filename)} <button class="btn btn-sm" style="padding:0;color:#ef4444;" onclick="this.parentElement.remove()">${icones().x}</button>`;
            filesContainer.appendChild(span);
        } catch (e) {
            console.error('Annexe upload error:', e);
            toastDe()(`${file.name} : ${(e && messageDe(e)) || te('televersement_impossible')}`, 'error');
        }
    }
    input.value = '';
}
