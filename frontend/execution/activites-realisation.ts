// OASIS — « Exécution de la Surveillance » (SURV) : l'étape Réalisation du
// volet d'un dossier — le cadre, l'équipe, le programme, les checklists et
// les pièces jointes de l'activité ; leur saisie, leur enregistrement et la
// clôture du terrain (ADR-003, 5.c — n° 5.f.168).
//
// Portage, à la lettre, d'`exec-activites.js`.
import {
  api, confirmerDe, datesValider, deposerPiece, esc, escAttr, escAttrDe, execApiRacine, icones, lienPiece, messageDe, ouvrirDossier, rafraichir,
  rolesEquipe, sectionDe, te, toastDe,
} from './partage';
import { etat, etatEtape } from './activites-etapes';
import type { DossierActivite, LigneProgramme, MembreEquipe, PieceJointe } from './activites-types';

export function _buildStepRealisation(dossier: DossierActivite, dossierId: unknown): string {
    const st = etatEtape()(dossier, 'realisation');
    const canEdit = st.editable;
    const ro = canEdit ? '' : ' readonly';
    const dis = canEdit ? '' : ' disabled';
    const bg = canEdit ? '' : 'background:var(--bg);';

    // Parse equipe (JSON array or fallback to string)
    let equipe: MembreEquipe[] = [];
    try {
        equipe = (typeof dossier.realisation_equipe === 'string'
            ? JSON.parse(dossier.realisation_equipe || '[]')
            : (dossier.realisation_equipe || [])) as MembreEquipe[];
    } catch(e) {
        // Legacy: plain text - convert to single entry
        if (dossier.realisation_equipe) equipe = [{ nom: dossier.realisation_equipe as string, role: '' }];
    }
    if (!Array.isArray(equipe)) equipe = [];

    // Parse programme (JSON array or fallback to string)
    let programme: LigneProgramme[] = [];
    try {
        programme = (typeof dossier.realisation_programme === 'string'
            ? JSON.parse(dossier.realisation_programme || '[]')
            : (dossier.realisation_programme || [])) as LigneProgramme[];
    } catch(e) {
        programme = [];
    }
    if (!Array.isArray(programme)) programme = [];

    const inspList = typeof window._getFilteredInspecteurs === 'function' ? window._getFilteredInspecteurs() : [];
    const roles = rolesEquipe();

    const equipeHtml = canEdit ? `
        <div id="realisation_equipe_container">
            ${equipe.length === 0 ? `<p style="color:var(--text-muted);font-size:0.83rem;">${te('no_data')}</p>` :
            equipe.map(m => {
                const nom = typeof m === 'string' ? m : (m.nom || '');
                const role = typeof m === 'object' ? (m.role || '') : '';
                return `<div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:0.35rem;">
                <select class="form-select real-equipe-nom" style="flex:1;">
                    <option value="">-- Inspecteur --</option>
                    ${inspList.map(ins => `<option value="${escAttr(ins.prenom + ' ' + ins.nom)}" ${nom === (ins.prenom + ' ' + ins.nom) ? 'selected' : ''}>${esc(ins.prenom)} ${esc(ins.nom)}</option>`).join('')}
                    ${nom && !inspList.some(ins => (ins.prenom + ' ' + ins.nom) === nom) ? `<option value="${escAttr(nom)}" selected>${esc(nom)}</option>` : ''}
                </select>
                <select class="form-select real-equipe-role" style="flex:1;">
                    <option value="">${te('select_option')}</option>
                    ${roles.map(r => `<option value="${escAttr(r)}" ${role===r?'selected':''}>${esc(r)}</option>`).join('')}
                </select>
                <button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>
            </div>`;
            }).join('')}
        </div>
        <button class="btn btn-sm btn-outline" onclick="execAddRealisationEquipeMember()" style="margin-top:0.35rem;">
            ${icones().add} ${te('ajouter_membre')}
        </button>` : `
        <table class="exec-data-table" style="font-size:0.83rem;">
            <thead><tr><th>${te('col_nom')}</th><th>${te('col_role')}</th></tr></thead>
            <tbody>${equipe.length === 0 ? `<tr><td colspan="2" style="text-align:center;color:var(--text-muted);">-</td></tr>` :
            equipe.map(m => {
                const nom = typeof m === 'string' ? m : (m.nom || '');
                const role = typeof m === 'object' ? (m.role || '') : '';
                return `<tr><td>${esc(nom)}</td><td>${esc(role)}</td></tr>`;
            }).join('')}</tbody>
        </table>`;

    const programmeHtml = `
        <table class="exec-data-table exec-prog-table" id="realisation_programme_table" style="width:100%;">
            <thead><tr>
                <th style="width:130px;">${te('date')}</th>
                <th style="width:90px;">${te('horaire')}</th>
                <th>${te('actions_prevues')}</th>
                <th style="width:170px;">${te('correspondant')}</th>
                ${canEdit ? '<th style="width:44px;"></th>' : ''}
            </tr></thead>
            <tbody>
                ${programme.length === 0 ? `<tr id="real_prog_empty"><td colspan="${canEdit ? 5 : 4}" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>` :
                programme.map((p, i) => `<tr data-prog-idx="${i}">
                    <td><input type="date" class="form-input" value="${p.date || ''}" data-field="date"${ro}></td>
                    <td><input type="text" class="form-input" value="${escAttr(p.horaire || '')}" data-field="horaire" placeholder="09:00-12:00"${ro}></td>
                    <td><textarea class="form-input" rows="2" data-field="actions" style="resize:vertical;"${ro}>${esc(p.actions || '')}</textarea></td>
                    <td><input type="text" class="form-input" value="${escAttr(p.correspondant || '')}" data-field="correspondant"${ro}></td>
                    ${canEdit ? `<td><button class="btn btn-sm btn-danger" onclick="this.closest('tr').remove()">${icones().x}</button></td>` : ''}
                </tr>`).join('')}
            </tbody>
        </table>
        ${canEdit ? `<button class="btn btn-sm btn-outline" onclick="execAddRealisationProgrammeLine()" style="margin-top:0.4rem;">
            ${icones().add} ${te('ajouter_programme')}
        </button>` : ''}
        <style>
            .exec-prog-table th, .exec-prog-table td { padding:0.2rem 0.35rem; }
            .exec-prog-table .form-input { padding:0.25rem 0.35rem; font-size:0.8rem; }
            .exec-prog-table textarea.form-input { min-height:34px; line-height:1.25; }
        </style>`;

    // ── Section Checklists — sélection via modal + boutons « Renseigner » ──
    const allChecklists = etat().data.checklists || [];
    let selectedChIds: string[] = [];
    try {
        selectedChIds = (typeof dossier.realisation_checklists === 'string'
            ? JSON.parse(dossier.realisation_checklists || '[]')
            : (Array.isArray(dossier.realisation_checklists) ? dossier.realisation_checklists : [])) as string[];
    } catch (e) { selectedChIds = []; }
    if (!Array.isArray(selectedChIds)) selectedChIds = [];

    const selectedHtml = selectedChIds.length === 0
        ? `<p style="color:var(--text-muted);font-size:0.83rem;margin:0;">${te('aucune_checklist_selectionnee')}</p>`
        : selectedChIds.map(id => {
            const c = allChecklists.find(x => x.id === id);
            if (!c) return '';
            return `<div style="display:flex;align-items:center;gap:0.5rem;padding:0.4rem 0.6rem;border:1px solid var(--border);border-radius:6px;background:#fff;">
                <strong style="font-size:0.83rem;flex:1;">${c.reference ? esc(c.reference) + ' — ' : ''}${esc(c.nom)}</strong>
                <button type="button" class="btn btn-sm btn-primary" onclick="execOpenChecklistFiller('${dossierId}','${c.id}')">${te('renseigner_checklist_btn')}</button>
                ${canEdit ? `<button type="button" class="btn btn-sm btn-ghost" onclick="execRemoveDossierChecklist('${dossierId}','${c.id}')" title="Retirer" style="color:#ef4444;">✕</button>` : ''}
            </div>`;
        }).filter(Boolean).join('');
    const checklistsHtml = `<div style="display:flex;flex-direction:column;gap:0.4rem;">
        ${selectedHtml}
        ${canEdit ? `<div style="margin-top:0.4rem;">
            <button type="button" class="btn btn-sm btn-outline" onclick="execOpenChecklistsPicker('${dossierId}')">
                ${icones().add} Sélectionner des checklists
            </button>
        </div>` : ''}
    </div>`;

    // Valeurs pré-remplies depuis la Notification (réutilisées si la réalisation n'a pas encore été modifiée)
    const vNature = dossier.realisation_nature || dossier.notif_nature || '';
    const vDateDebut = (dossier.realisation_date_debut || dossier.notif_date_debut || '').slice(0, 10);
    const vDateFin = (dossier.realisation_date_fin || dossier.notif_date_fin || '').slice(0, 10);
    const vLieu = dossier.realisation_lieu || dossier.notif_lieu || dossier.notif_fait_a || '';
    const vPerimetre = dossier.realisation_perimetre || dossier.notif_perimetre_valide || dossier.notif_perimetre || '';
    const vObjet = dossier.realisation_activite || dossier.notification_objet || dossier.objet_activite || '';

    // Pièces jointes de l'activité
    let pjs: PieceJointe[] = [];
    try {
        pjs = (typeof dossier.realisation_pieces_jointes === 'string'
            ? JSON.parse(dossier.realisation_pieces_jointes || '[]')
            : (dossier.realisation_pieces_jointes || [])) as PieceJointe[];
    } catch (e) { pjs = []; }
    if (!Array.isArray(pjs)) pjs = [];
    const pjHtml = `<div id="realisation_pj_list">${pjs.map((pj) => _execRealisationPjRow(pj, canEdit)).join('')}</div>
        ${canEdit ? `<div style="margin-top:0.5rem;">
            <button class="btn btn-sm btn-outline" onclick="document.getElementById('realisation_pj_input').click()">
                ${icones().upload} ${te('televerser_pj')}
            </button>
            <input type="file" id="realisation_pj_input" style="display:none;" multiple onchange="execUploadRealisationPj(this.files)">
        </div>` : (pjs.length ? '' : `<p class="exec-real-vide">${te('aucune_piece_jointe')}</p>`)}`;

    const compteur = (n: number): string => `<span class="exec-real-compteur">${n}</span>`;

    // Cinq sections, chacune avec sa lettre, son intitulé et son compteur :
    // le cadre de l'activité, l'équipe, le programme, les checklists et les
    // pièces jointes.
    return `
    <div class="exec-real">
        <div class="exec-real-bandeau">
            <span>${icones().info || icones().alarm || ''}</span>
            <p>${te('realisation_intro')}</p>
            ${canEdit ? '' : `<span class="exec-real-lecture">${te('lecture_seule')}</span>`}
        </div>

        ${sectionDe()('A', 'real_section_cadre', `
            <div class="exec-real-grille-4">
                <div class="form-group">
                    <label>${te('real_nature')}</label>
                    <input type="text" class="form-input" id="realisation_nature" value="${escAttr(vNature)}" style="${bg}"${ro}>
                </div>
                <div class="form-group">
                    <label>${te('date_debut')}</label>
                    <input type="date" class="form-input" id="realisation_date_debut" value="${escAttr(vDateDebut)}" style="${bg}"${ro}
                           onchange="oasisDatesBorner({ debut: 'realisation_date_debut', fin: 'realisation_date_fin' })">
                </div>
                <div class="form-group">
                    <label>${te('date_fin')}</label>
                    <input type="date" class="form-input" id="realisation_date_fin" value="${escAttr(vDateFin)}" style="${bg}"${ro}
                           onchange="oasisDatesBorner({ debut: 'realisation_date_debut', fin: 'realisation_date_fin' })">
                </div>
                <div class="form-group">
                    <label>${te('lieu')}</label>
                    <input type="text" class="form-input" id="realisation_lieu" value="${escAttr(vLieu)}" style="${bg}"${ro}>
                </div>
            </div>
            <div class="exec-real-grille-2">
                <div class="form-group">
                    <label>${te('objet')}</label>
                    <textarea class="form-input" id="realisation_activite" rows="3" style="resize:vertical;${bg}"${ro}>${esc(vObjet)}</textarea>
                </div>
                <div class="form-group">
                    <label>${te('perimetre')}</label>
                    <textarea class="form-input" id="realisation_perimetre" rows="3" style="resize:vertical;${bg}"${ro}>${esc(vPerimetre)}</textarea>
                </div>
            </div>
        `, true)}

        ${sectionDe()('B', 'real_section_equipe', equipeHtml, true, compteur(equipe.length), te('real_aide_equipe'))}

        ${sectionDe()('C', 'real_section_programme', programmeHtml, true, compteur(programme.length), te('real_aide_programme'))}

        ${sectionDe()('D', 'real_section_checklists', checklistsHtml, true, compteur(selectedChIds.length), te('real_aide_checklists'))}

        ${sectionDe()('E', 'real_section_pj', pjHtml, true, compteur(pjs.length), te('real_aide_pj'))}
    </div>`;
}

// Rendu d'une ligne de pièce jointe (nom éditable + description + lien fichier)
export function _execRealisationPjRow(pj: PieceJointe, canEdit: boolean): string {
    const filename = (pj && (pj.filename || pj.name)) || '';
    const description = (pj && pj.description) || '';
    const path = (pj && pj.path) || '';
    const origName = (pj && pj.orig_name) || filename;
    const dis = canEdit ? '' : ' readonly';
    return `<div class="realisation-pj-item" data-path="${escAttr(path)}" data-orig="${escAttr(origName)}"
        style="border:1px solid var(--border);border-radius:8px;padding:0.6rem;margin-bottom:0.5rem;">
        <div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:0.4rem;">
            ${icones().file}
            ${path ? `<a href="${escAttrDe()(lienPiece(path))}" download="${escAttr(origName)}" style="font-size:0.78rem;color:var(--primary);">${esc(origName)}</a>` : `<span style="font-size:0.78rem;color:var(--text-muted);">${esc(origName)}</span>`}
            ${canEdit ? `<button class="btn btn-sm btn-danger" style="margin-left:auto;" onclick="this.closest('.realisation-pj-item').remove()">${icones().x}</button>` : ''}
        </div>
        <div style="display:grid;grid-template-columns:1fr 2fr;gap:0.5rem;">
            <input type="text" class="form-input pj-nom" value="${escAttr(filename)}" placeholder="${te('nom_fichier')}"${dis}>
            <input type="text" class="form-input pj-desc" value="${escAttr(description)}" placeholder="Description (optionnel)"${dis}>
        </div>
    </div>`;
}

// Téléverse une ou plusieurs pièces jointes et les ajoute à la liste de la
// Réalisation. Le dépôt est celui du module (`execDeposerPiece`) : la pièce
// garde le nom du fichier choisi, et un refus se dit.
export async function execUploadRealisationPj(files: FileList | File[] | null | undefined): Promise<void> {
    if (!files || !files.length) return;
    const container = document.getElementById('realisation_pj_list');
    if (!container) return;
    for (const file of files) {
        try {
            const data = await deposerPiece(file);
            container.insertAdjacentHTML('beforeend', _execRealisationPjRow({
                filename: data.filename || file.name,
                orig_name: data.filename || file.name,
                description: '',
                path: data.path || ''
            }, true));
        } catch (e) {
            console.error('Upload PJ error:', e);
            toastDe()(`${file.name} : ${(e && messageDe(e)) || te('televersement_impossible')}`, 'error');
        }
    }
}

// Collecte les pièces jointes saisies dans le DOM
export function _collectRealisationPj(): PieceJointe[] {
    return Array.from(document.querySelectorAll<HTMLElement>('#realisation_pj_list .realisation-pj-item')).map(el => ({
        filename: (el.querySelector<HTMLInputElement>('.pj-nom')?.value || '').trim(),
        description: (el.querySelector<HTMLInputElement>('.pj-desc')?.value || '').trim(),
        path: el.dataset.path || '',
        orig_name: el.dataset.orig || ''
    }));
}

// Enregistre les pièces jointes de l'activité depuis l'étape Rédaction du rapport.
export async function execSaveRedactionPj(dossierId: unknown): Promise<void> {
    const pjs = _collectRealisationPj();
    try {
        await api(`${execApiRacine()}/dossiers/${dossierId}`, {
            method: 'PUT', body: JSON.stringify({ realisation_pieces_jointes: JSON.stringify(pjs) })
        });
        if (etat().selectedDossier && etat().selectedDossier!.id === dossierId) {
            etat().selectedDossier!.realisation_pieces_jointes = JSON.stringify(pjs);
        }
        await rafraichir();
        toastDe()(te('pj_enregistrees'), 'success');
    } catch (e) {
        console.error('Save redaction PJ error:', e);
        toastDe()(te('err_enregistrement'), 'error');
    }
}

export function _collectRealisationEquipe(): { nom: string; role: string }[] {
    const equipe: { nom: string; role: string }[] = [];
    const container = document.getElementById('realisation_equipe_container');
    if (container) {
        container.querySelectorAll('div[style]').forEach(div => {
            const selects = div.querySelectorAll('select');
            const nom = selects[0] ? selects[0]!.value.trim() : '';
            const role = selects[1] ? selects[1]!.value : '';
            if (nom) equipe.push({ nom, role });
        });
    }
    return equipe;
}

export function _collectRealisationProgramme(): LigneProgramme[] {
    const programme: LigneProgramme[] = [];
    document.querySelectorAll('#realisation_programme_table tbody tr:not(#real_prog_empty)').forEach(tr => {
        const row: LigneProgramme = {};
        // Inclut input ET textarea (la colonne « Actions prévues » est multiligne)
        tr.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[data-field], textarea[data-field]').forEach(inp => { row[inp.dataset.field as string] = inp.value; });
        if (row.date || row.actions) programme.push(row);
    });
    return programme;
}

export function execAddRealisationEquipeMember(): void {
    const container = document.getElementById('realisation_equipe_container');
    if (!container) return;
    const emptyMsg = container.querySelector('p');
    if (emptyMsg) emptyMsg.remove();
    const div = document.createElement('div');
    div.style.cssText = 'display:flex;gap:0.5rem;align-items:center;margin-bottom:0.35rem;';
    const roles = rolesEquipe();
    const inspList = typeof window._getFilteredInspecteurs === 'function' ? window._getFilteredInspecteurs() : [];
    div.innerHTML = `
        <select class="form-select real-equipe-nom" style="flex:1;">
            <option value="">-- Inspecteur --</option>
            ${inspList.map(ins => `<option value="${escAttr(ins.prenom + ' ' + ins.nom)}">${esc(ins.prenom)} ${esc(ins.nom)}</option>`).join('')}
        </select>
        <select class="form-select real-equipe-role" style="flex:1;">
            <option value="">${te('select_option')}</option>
            ${roles.map(r => `<option value="${escAttr(r)}">${esc(r)}</option>`).join('')}
        </select>
        <button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>
    `;
    container.appendChild(div);
}

export function execAddRealisationProgrammeLine(): void {
    const tbody = document.querySelector('#realisation_programme_table tbody');
    if (!tbody) return;
    const empty = document.getElementById('real_prog_empty');
    if (empty) empty.remove();
    const tr = document.createElement('tr');
    tr.innerHTML = `
        <td><input type="date" class="form-input" data-field="date"></td>
        <td><input type="text" class="form-input" data-field="horaire" placeholder="09:00-12:00"></td>
        <td><textarea class="form-input" rows="2" data-field="actions" style="resize:vertical;"></textarea></td>
        <td><input type="text" class="form-input" data-field="correspondant"></td>
        <td><button class="btn btn-sm btn-danger" onclick="this.closest('tr').remove()">${icones().x}</button></td>
    `;
    tbody.appendChild(tr);
}

export async function execSaveRealisation(dossierId: unknown): Promise<void> {
    // Règle commune : l'exécution ne se termine pas avant d'avoir commencé.
    if (!datesValider()({ debut: 'realisation_date_debut', fin: 'realisation_date_fin' })) return;
    const act = document.getElementById('realisation_activite') as HTMLTextAreaElement | null;
    const payload: Record<string, string> = {};
    // Collect structured equipe
    const equipe = _collectRealisationEquipe();
    payload.realisation_equipe = JSON.stringify(equipe);
    if (act) payload.realisation_activite = act.value;
    // Nouveaux champs (repris de la Notification, éditables)
    const _v = (id: string) => { const el = document.getElementById(id) as HTMLInputElement | null; return el ? el.value : undefined; };
    ['realisation_nature', 'realisation_date_debut', 'realisation_date_fin',
     'realisation_lieu', 'realisation_perimetre'].forEach(f => {
        const val = _v(f);
        if (val !== undefined) payload[f] = val;
    });
    // Pièces jointes de l'activité
    if (document.getElementById('realisation_pj_list')) {
        payload.realisation_pieces_jointes = JSON.stringify(_collectRealisationPj());
    }
    // Collect structured programme
    const programme = _collectRealisationProgramme();
    payload.realisation_programme = JSON.stringify(programme);
    // Selected checklists : la sélection est persistée via le picker modal (execOpenChecklistsPicker)
    // — pas besoin de la recalculer ici. Conserve la valeur actuelle.
    if (!Object.keys(payload).length) return;
    try {
        await api(`${execApiRacine()}/dossiers/${dossierId}`, { method: 'PUT', body: JSON.stringify(payload) });
        Object.assign(etat().selectedDossier || {}, payload);
        await rafraichir();
        toastDe()(te('infos_enregistrees'), 'success');
    } catch (e) {
        console.error('Save realisation error:', e);
        toastDe()(te('err_enregistrement'), 'error');
    }
}

export async function execCloseRealisation(dossierId: unknown): Promise<void> {
    if (!await confirmerDe()(te('confirmer_cloture_terrain'))) return;
    await execSaveRealisation(dossierId);
    try {
        await api(`${execApiRacine()}/dossiers/${dossierId}/close-realisation`, { method: 'PUT' });
        await rafraichir();
        toastDe()(te('terrain_cloture'), 'success');
        etat().dossierStep = 'redaction';
        ouvrirDossier(dossierId);
    } catch (e) {
        console.error('Close realisation error:', e);
        toastDe()(te('err_cloture'), 'error');
    }
}
