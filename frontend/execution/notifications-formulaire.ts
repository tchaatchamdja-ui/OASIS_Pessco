// OASIS — « Exécution de la Surveillance » (SURV) : le formulaire de
// notification — ses sections, l'équipe, le programme, l'organisme, la
// collecte, l'enregistrement du brouillon, sa reprise et son aperçu
// (ADR-003, 5.c — n° 5.f.163). Porté d'`exec-notifications.js` à la lettre.
import {
  annonceSocle, api, apercuNotification, datesLier, datesValider, dessinerPage, esc, escAttr, execApiRacine, execEtat,
  fermerVolet, icones, jour, ouvrirVolet, rafraichir, rolesEquipe, sectionDe, te,
} from './partage';
import type { FicheNotification, Prestataire } from './types';
import type { InspecteurNotif, LigneProgramme } from './notifications-types';
import type { NotifEcran, PrestataireNotif } from './notifications-types';

// ══════════════════════════════════════
//  NOTIFICATION FORM SLIDER
// ══════════════════════════════════════

export function execOpenNotificationForm(donnees?: unknown): void {
    const data = (donnees || {}) as NotifEcran;
    execEtat().selectedNotification = data as FicheNotification;

    const prestataires = (execEtat().data.prestataires || []) as PrestataireNotif[];
    const inspecteurs = execEtat().data.inspecteurs || [];
    const typesSupervision = execEtat().data.typesSupervision || [];
    const aac = execEtat().data.aac || {};
    const prest: PrestataireNotif = prestataires.find(p => p.id === data.prestataire_id) || {};

    const programme: LigneProgramme[] = data.programme || [];
    const equipe: unknown[] = data.equipe || [];

    // Map DB column names to form-friendly names for loading
    const dateFinVal = data.date_fin_prevue || data.date_fin_effective || '';
    const dateDebutVal = data.date_debut_prevue || data.date_activite || '';
    const natureVal = data.type_supervision || data.nature_activite || '';
    const objetVal = data.objet || data.objet_activite || '';
    const lieuVal = data.lieu || data.lieu_activite || '';
    const perimetreVal = data.perimetre || data.perimetre_activite || '';
    const fonctionRespVal = data.fonction_responsable || data.prestataire_responsable_fonction || '';
    const dirigeantVal = data.dirigeant || data.prestataire_dirigeant_nom || '';
    const interlocuteurVal = data.interlocuteur || prest.fonction_point_focal || data.prestataire_interlocuteur || '';
    const dateSigVal = data.date_signature || data.date_edition || jour();

    const bodyHtml = `
    <div class="exec-form-sections">

        ${sectionDe()('A', 'section_a_prestataire', `
            <!-- Row 1: Designation ; Fonction 1er Responsable ; Nom 1er Responsable -->
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:1rem;margin-bottom:1rem;">
                <div class="form-group">
                    <label>${te('designation')}</label>
                    <select class="form-select" id="notif_prestataire_id" onchange="execUpdatePrestataireFields()">
                        <option value="">${te('select_option')}</option>
                        ${prestataires.map(p => `<option value="${p.id}" ${data?.prestataire_id === p.id ? 'selected' : ''}>${esc(p.nom)}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>${te('fonction_responsable')}</label>
                    <input type="text" class="form-input" id="notif_fonction_resp" value="${escAttr(prest.fonction_responsable || fonctionRespVal)}">
                </div>
                <div class="form-group">
                    <label>${te('nom_responsable')}</label>
                    <input type="text" class="form-input" id="notif_nom_resp" value="${escAttr(prest.dirigeant || data.nom_responsable || dirigeantVal)}">
                </div>
            </div>
            <!-- Row 2: Interlocuteur (Fonction) ; Interlocuteur (Nom) ; Interlocuteur (Email) -->
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:1rem;">
                <div class="form-group">
                    <label>${te('interlocuteur')}</label>
                    <input type="text" class="form-input" id="notif_interlocuteur" value="${escAttr(prest.interlocuteur || interlocuteurVal)}">
                </div>
                <div class="form-group">
                    <label>${te('interlocuteur_nom')}</label>
                    <input type="text" class="form-input" id="notif_interlocuteur_nom" value="${escAttr(data.interlocuteur_nom || prest.point_focal || '')}">
                </div>
                <div class="form-group">
                    <label>${te('interlocuteur_email')}</label>
                    <input type="email" class="form-input" id="notif_interlocuteur_email" value="${escAttr(data.interlocuteur_email || prest.email_point_focal || '')}">
                </div>
            </div>
        `, true)}

        ${sectionDe()('B', 'section_b_equipe_audit', `
            <div id="notif_equipe_container">
                ${equipe.length === 0 ? `<p style="color:var(--text-muted);font-size:0.83rem;">${te('no_data')}</p>` :
                equipe.map((m, i) => {
                    const nom = typeof m === 'string' ? m : ((m as { nom?: string }).nom || '');
                    const role = typeof m === 'object' ? ((m as { role?: string }).role || '') : '';
                    const roles = rolesEquipe();
                    const inspList = _getFilteredInspecteurs();
                    return `<div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:0.35rem;">
                    <select class="form-select equipe-nom-select" style="flex:1;">
                        <option value="">-- Inspecteur --</option>
                        ${inspList.map(ins => `<option value="${escAttr(ins.prenom + ' ' + ins.nom)}" ${nom === (ins.prenom + ' ' + ins.nom) ? 'selected' : ''}>${esc(ins.prenom)} ${esc(ins.nom)}</option>`).join('')}
                        ${nom && !inspList.some(ins => (ins.prenom + ' ' + ins.nom) === nom) ? `<option value="${escAttr(nom)}" selected>${esc(nom)}</option>` : ''}
                    </select>
                    <select class="form-select" style="flex:1;">
                        <option value="">${te('select_option')}</option>
                        ${roles.map(r => `<option value="${escAttr(r)}" ${role===r?'selected':''}>${esc(r)}</option>`).join('')}
                    </select>
                    <button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>
                </div>`;
                }).join('')}
            </div>
            <button class="btn btn-sm btn-outline" onclick="execAddEquipeMember()" style="margin-top:0.35rem;">
                ${icones().add} ${te('ajouter_membre')}
            </button>
        `, true)}

        ${sectionDe()('C1', 'section_c1_activite', `
            <!-- Row 1: Nature ; Date Debut ; Date Fin ; Lieu -->
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:1rem;margin-bottom:1rem;">
                <div class="form-group">
                    <label>${te('nature_activite')}</label>
                    <select class="form-select" id="notif_type_supervision">
                        <option value="">${te('select_option')}</option>
                        <option value="audit" ${natureVal === 'audit' ? 'selected' : ''}>Audit</option>
                        <option value="inspection" ${natureVal === 'inspection' ? 'selected' : ''}>Inspection</option>
                        <option value="autres" ${natureVal === 'autres' ? 'selected' : ''}>Autres</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>${te('date_debut')}</label>
                    <input type="date" class="form-input" id="notif_date_debut" value="${dateDebutVal}">
                </div>
                <div class="form-group">
                    <label>${te('date_fin')}</label>
                    <input type="date" class="form-input" id="notif_date_fin" value="${dateFinVal}">
                </div>
                <div class="form-group">
                    <label>${te('lieu')}</label>
                    <input type="text" class="form-input" id="notif_lieu" value="${escAttr(lieuVal)}">
                </div>
            </div>
            <!-- Row 2: Objet ; Perimetre -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-bottom:1rem;">
                <div class="form-group">
                    <label>${te('objet')}</label>
                    <textarea class="form-input" id="notif_objet" rows="1">${esc(objetVal)}</textarea>
                </div>
                <div class="form-group">
                    <label>${te('perimetre')}</label>
                    <textarea class="form-input" id="notif_perimetre" rows="4" style="resize:vertical;">${esc(perimetreVal)}</textarea>
                </div>
            </div>
            <!-- Row 3: Referentiels ; Documents Requis -->
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;">
                <div class="form-group">
                    <label>${te('referentiels')}</label>
                    <textarea class="form-input" id="notif_referentiels" rows="1" placeholder="OACI Annexe, RAG, Circulaires...">${esc(data.referentiels || '')}</textarea>
                </div>
                <div class="form-group">
                    <label>${te('documents_requis')}</label>
                    <textarea class="form-input" id="notif_documents" rows="1" placeholder="Manuel d'exploitation, certificats...">${esc(data.documents_requis || '')}</textarea>
                </div>
            </div>
        `, true)}

        ${sectionDe()('C2', 'section_c2_programme', `
            <table class="exec-data-table" id="notif_programme_table">
                <thead>
                    <tr>
                        <th>${te('date')}</th>
                        <th>${te('horaire')}</th>
                        <th>${te('actions_prevues')}</th>
                        <th>${te('correspondant')}</th>
                        <th style="width:60px;"></th>
                    </tr>
                </thead>
                <tbody>
                    ${programme.length === 0 ? `<tr id="notif_prog_empty"><td colspan="5" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>` :
                    programme.map((p, i) => `<tr data-prog-idx="${i}">
                        <td><input type="date" class="form-input" value="${p.date || ''}" data-field="date"></td>
                        <td><input type="text" class="form-input" value="${escAttr(p.horaire || '')}" data-field="horaire" placeholder="09:00-12:00"></td>
                        <td><input type="text" class="form-input" value="${escAttr(p.actions || '')}" data-field="actions"></td>
                        <td><input type="text" class="form-input" value="${escAttr(p.correspondant || '')}" data-field="correspondant"></td>
                        <td><button class="btn btn-sm btn-danger" onclick="this.closest('tr').remove()">${icones().x}</button></td>
                    </tr>`).join('')}
                </tbody>
            </table>
            <button class="btn btn-sm btn-outline" onclick="execAddProgrammeLine()" style="margin-top:0.5rem;">
                ${icones().add} ${te('ajouter_programme')}
            </button>
        `, false)}

        ${sectionDe()('F', 'section_f_signature', `
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:1rem;">
                <div class="form-group">
                    <label>${te('fait_a')}</label>
                    <input type="text" class="form-input" id="notif_fait_a" value="${escAttr(data.fait_a || '')}">
                </div>
                <div class="form-group">
                    <label>${te('date_signature')}</label>
                    <input type="date" class="form-input" id="notif_date_sig" value="${dateSigVal}">
                </div>
                <div class="form-group">
                    <label>${te('signataire')}</label>
                    <input type="text" class="form-input" id="notif_signataire" value="${escAttr(data.signataire || execEtat().user?.nom || '')}">
                </div>
            </div>
        `, false)}
    </div>`;

    const footerHtml = `
        <button class="btn btn-outline" onclick="execCloseSlider()">${te('cancel')}</button>
        <button class="btn btn-primary" onclick="execSaveNotificationDraft()">
            ${icones().clipboard} ${te('sauvegarder_brouillon')}
        </button>
        <button class="btn btn-accent" onclick="execPreviewNotificationFromForm()">
            ${icones().eye} ${te('apercu_fiche')}
        </button>
    `;

    ouvrirVolet(`${icones().trigger} Notification`, bodyHtml, footerHtml, 'max');
    // Règles communes des dates : le début dans l'année déclarée quand
    // l'activité en porte une, la fin jamais avant le début.
    datesLier({ annee: (data && data.annee) || '', debut: 'notif_date_debut', fin: 'notif_date_fin' });
}

export function _getFilteredInspecteurs(): InspecteurNotif[] {
    const inspecteurs = (execEtat().data.inspecteurs || []) as InspecteurNotif[];
    // Get domain of the selected prestataire
    const prestId = (document.getElementById('notif_prestataire_id') as HTMLSelectElement | null)?.value || (execEtat().selectedNotification as NotifEcran | null | undefined)?.prestataire_id || '';
    const prest = (execEtat().data.prestataires || []).find(p => p.id === prestId);
    let domaineId: string | undefined = '';
    if (prest) {
        // Get domaine from prestataire's secteur
        const secteur = (execEtat().data.secteurs || []).find(s => s.id === prest.secteur_id);
        domaineId = secteur ? secteur.domaine_id : '';
    }
    if (!domaineId) return inspecteurs.filter(i => i.statut !== 'inactif');
    // Filter inspectors whose domaines array includes this domaine
    return inspecteurs.filter(i => {
        if (i.statut === 'inactif') return false;
        let doms: unknown = i.domaines;
        if (typeof doms === 'string') { try { doms = JSON.parse(doms); } catch(e) { doms = []; } }
        if (!Array.isArray(doms)) return true; // No domain filter if not set
        return doms.length === 0 || doms.includes(domaineId);
    });
}

export function execAddEquipeMember(): void {
    const container = document.getElementById('notif_equipe_container');
    if (!container) return;
    const emptyMsg = container.querySelector('p');
    if (emptyMsg) emptyMsg.remove();
    const div = document.createElement('div');
    div.style.cssText = 'display:flex;gap:0.5rem;align-items:center;margin-bottom:0.35rem;';
    const roles = rolesEquipe();
    const inspList = _getFilteredInspecteurs();
    div.innerHTML = `
        <select class="form-select equipe-nom-select" style="flex:1;">
            <option value="">-- Inspecteur --</option>
            ${inspList.map(ins => `<option value="${escAttr(ins.prenom + ' ' + ins.nom)}">${esc(ins.prenom)} ${esc(ins.nom)}</option>`).join('')}
        </select>
        <select class="form-select" style="flex:1;">
            <option value="">${te('select_option')}</option>
            ${roles.map(r => `<option value="${escAttr(r)}">${esc(r)}</option>`).join('')}
        </select>
        <button class="btn btn-sm btn-danger" onclick="this.parentElement.remove()">${icones().x}</button>
    `;
    container.appendChild(div);
}

export function execAddProgrammeLine(): void {
    const tbody = document.querySelector('#notif_programme_table tbody');
    if (!tbody) return;
    const empty = document.getElementById('notif_prog_empty');
    if (empty) empty.remove();
    const tr = document.createElement('tr');
    tr.innerHTML = `
        <td><input type="date" class="form-input" data-field="date"></td>
        <td><input type="text" class="form-input" data-field="horaire" placeholder="09:00-12:00"></td>
        <td><input type="text" class="form-input" data-field="actions"></td>
        <td><input type="text" class="form-input" data-field="correspondant"></td>
        <td><button class="btn btn-sm btn-danger" onclick="this.closest('tr').remove()">${icones().x}</button></td>
    `;
    tbody.appendChild(tr);
}

export function execUpdatePrestataireFields(): void {
    const sel = document.getElementById('notif_prestataire_id') as HTMLSelectElement | null;
    if (!sel) return;
    const prest: Prestataire = (execEtat().data.prestataires || []).find(p => p.id === sel.value) || {};
    const fields: Record<string, 'fonction_responsable' | 'dirigeant' | 'fonction_point_focal' | 'point_focal' | 'email_point_focal'> = {
        notif_fonction_resp: 'fonction_responsable',
        notif_nom_resp: 'dirigeant',
        notif_interlocuteur: 'fonction_point_focal',
        notif_interlocuteur_nom: 'point_focal',
        notif_interlocuteur_email: 'email_point_focal'
    };
    for (const [elId, key] of Object.entries(fields)) {
        const el = document.getElementById(elId) as HTMLInputElement | null;
        if (el) el.value = prest[key] || '';
    }
}

export function _collectNotificationForm(): NotifEcran {
    const programme: LigneProgramme[] = [];
    document.querySelectorAll('#notif_programme_table tbody tr:not(#notif_prog_empty)').forEach(tr => {
        const row: Record<string, string> = {};
        tr.querySelectorAll<HTMLInputElement>('input[data-field]').forEach(inp => { row[String(inp.dataset.field)] = inp.value; });
        if (row.date || row.actions) programme.push(row);
    });

    const equipe: { nom: string; role: string }[] = [];
    document.querySelectorAll('#notif_equipe_container > div').forEach(div => {
        const selects = div.querySelectorAll('select');
        const nomSel = selects[0]; // first select = inspector name
        const roleSel = selects[1]; // second select = role
        const nom = nomSel ? nomSel.value.trim() : '';
        if (nom) equipe.push({ nom, role: roleSel ? roleSel.value : '' });
    });

    return {
        prestataire_id: (document.getElementById('notif_prestataire_id') as HTMLInputElement | null)?.value || '',
        fonction_responsable: (document.getElementById('notif_fonction_resp') as HTMLInputElement | null)?.value || '',
        nom_responsable: (document.getElementById('notif_nom_resp') as HTMLInputElement | null)?.value || '',
        interlocuteur: (document.getElementById('notif_interlocuteur') as HTMLInputElement | null)?.value || '',
        interlocuteur_nom: (document.getElementById('notif_interlocuteur_nom') as HTMLInputElement | null)?.value || '',
        interlocuteur_email: (document.getElementById('notif_interlocuteur_email') as HTMLInputElement | null)?.value || '',
        equipe,
        type_supervision: (document.getElementById('notif_type_supervision') as HTMLInputElement | null)?.value || '',
        date_debut_prevue: (document.getElementById('notif_date_debut') as HTMLInputElement | null)?.value || '',
        date_fin_prevue: (document.getElementById('notif_date_fin') as HTMLInputElement | null)?.value || '',
        lieu: (document.getElementById('notif_lieu') as HTMLInputElement | null)?.value || '',
        objet: (document.getElementById('notif_objet') as HTMLInputElement | null)?.value || '',
        perimetre: (document.getElementById('notif_perimetre') as HTMLInputElement | null)?.value || '',
        programme,
        referentiels: (document.getElementById('notif_referentiels') as HTMLInputElement | null)?.value || '',
        documents_requis: (document.getElementById('notif_documents') as HTMLInputElement | null)?.value || '',
        fait_a: (document.getElementById('notif_fait_a') as HTMLInputElement | null)?.value || '',
        date_signature: (document.getElementById('notif_date_sig') as HTMLInputElement | null)?.value || '',
        signataire: (document.getElementById('notif_signataire') as HTMLInputElement | null)?.value || '',
        activite_id: execEtat().selectedNotification?.activite_id || '',
        plan_id: (execEtat().selectedNotification as NotifEcran | null | undefined)?.plan_id || '',
        secteur_id: (execEtat().selectedNotification as NotifEcran | null | undefined)?.secteur_id || ''
    };
}

export async function execSaveNotificationDraft(): Promise<void> {
    if (!datesValider()({ annee: ((execEtat().selectedNotification || {}) as NotifEcran).annee || '',
        debut: 'notif_date_debut', fin: 'notif_date_fin' })) return;
    const data = _collectNotificationForm();
    const existing = execEtat().selectedNotification as NotifEcran | null | undefined;
    try {
        if (existing && existing.id) {
            await api(`${execApiRacine()}/notifications/${existing.id}`, { method: 'PUT', body: JSON.stringify(data) });
        } else {
            const res = (await api(`${execApiRacine()}/notifications`, { method: 'POST', body: JSON.stringify(data) })) as { id?: string; reference?: string } | null;
            if (res && res.id) {
                execEtat().selectedNotification = { ...data, id: res.id, reference: res.reference } as FicheNotification;
            }
        }
        await rafraichir();
        fermerVolet();
        dessinerPage();
    } catch (e) {
        console.error('Save notification error:', e);
        annonceSocle(te('err_sauvegarde'), 'error');
    }
}

export async function execEditNotification(notifId: unknown): Promise<void> {
    try {
        const notif = (await api(`${execApiRacine()}/notifications/${notifId}`)) as NotifEcran | null;
        if (notif) {
            execEtat().selectedNotification = notif as FicheNotification;
            execOpenNotificationForm(notif);
        }
    } catch (e) {
        console.error('Load notification error:', e);
    }
}

// ══════════════════════════════════════
//  NOTIFICATION PREVIEW (A4 paper)
// ══════════════════════════════════════

export function execPreviewNotificationFromForm(): void {
    const data = _collectNotificationForm();
    // Preserve existing id/reference so submission works
    const existing = (execEtat().selectedNotification || {}) as NotifEcran;
    data.id = existing.id || data.id;
    data.reference = existing.reference || data.reference;
    data.prestataire_nom = existing.prestataire_nom || data.prestataire_nom;
    execEtat().selectedNotification = Object.assign({}, existing, data) as FicheNotification;
    apercuNotification(execEtat().selectedNotification as FicheNotification, true);
}
