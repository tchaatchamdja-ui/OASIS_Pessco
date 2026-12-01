// OASIS — « Exécution de la Surveillance » (SURV) : l'étape Notification du
// volet d'un dossier — la notification, en lecture seule (ADR-003, 5.c —
// n° 5.f.168).
//
// Portage, à la lettre, d'`exec-activites.js`.
import { dateLisible, esc, escAttr, icones, sectionDe, te } from './partage';
import type { DossierActivite, LigneProgramme, MembreEquipe } from './activites-types';

export function _buildStepNotification(dossier: DossierActivite, dossierId: unknown): string {
    // Read-only view of all notification data (mirrors the notification form)
    const bg = 'background:var(--bg);';
    const notifObjet = dossier.notification_objet || dossier.objet_activite || '';
    const notifDateDebut = dossier.notif_date_debut || dossier.date_debut_execution || '';
    const notifDateFin = dossier.notif_date_fin || dossier.date_fin_execution || '';
    const notifPerimetre = dossier.notif_perimetre_valide || dossier.notif_perimetre || '';
    const notifRefs = dossier.notif_referentiels || '';
    const notifDocs = dossier.notif_documents_requis || '';

    // Parse equipe
    let equipeHtml = '<span style="color:var(--text-muted);">-</span>';
    try {
        const eq = (typeof dossier.notif_equipe === 'string' ? JSON.parse(dossier.notif_equipe || '[]') : (dossier.notif_equipe || [])) as MembreEquipe[];
        if (eq.length > 0) {
            equipeHtml = `<table class="exec-data-table" style="font-size:0.83rem;">
                <thead><tr><th>${te('col_nom')}</th><th>${te('col_role')}</th></tr></thead>
                <tbody>${eq.map(m => {
                    const nom = typeof m === 'string' ? m : (m.nom || '');
                    const role = typeof m === 'object' ? (m.role || '') : '';
                    return `<tr><td>${esc(nom)}</td><td>${esc(role)}</td></tr>`;
                }).join('')}</tbody>
            </table>`;
        }
    } catch(e) {}

    // Parse programme
    let programmeHtml = '<span style="color:var(--text-muted);">-</span>';
    try {
        const prog = (typeof dossier.notif_programme === 'string' ? JSON.parse(dossier.notif_programme || '[]') : (dossier.notif_programme || [])) as LigneProgramme[];
        if (Array.isArray(prog) && prog.length > 0) {
            programmeHtml = `<table class="exec-data-table" style="font-size:0.83rem;">
                <thead><tr><th>${te('date')}</th><th>${te('horaire')}</th><th>${te('actions_prevues')}</th><th>${te('correspondant')}</th></tr></thead>
                <tbody>${prog.map(p => `<tr>
                    <td>${dateLisible(p.date || '')}</td>
                    <td>${esc(p.horaire || '')}</td>
                    <td>${esc(p.actions || '')}</td>
                    <td>${esc(p.correspondant || '')}</td>
                </tr>`).join('')}</tbody>
            </table>`;
        }
    } catch(e) {}


    return `
    ${sectionDe()('A', 'section_a_prestataire', `
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:1rem;margin-bottom:1rem;">
            <div class="form-group">
                <label>${te('provider')}</label>
                <input type="text" class="form-input" value="${escAttr(dossier.prestataire_nom || dossier.notif_prestataire_designation || '')}" readonly style="${bg}">
            </div>
            <div class="form-group">
                <label>${te('fonction_responsable')}</label>
                <input type="text" class="form-input" value="${escAttr(dossier.notif_fonction_responsable || '')}" readonly style="${bg}">
            </div>
            <div class="form-group">
                <label>${te('nom_responsable')}</label>
                <input type="text" class="form-input" value="${escAttr(dossier.notif_nom_responsable || '')}" readonly style="${bg}">
            </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:1rem;">
            <div class="form-group">
                <label>${te('interlocuteur')}</label>
                <input type="text" class="form-input" value="${escAttr(dossier.notif_interlocuteur || '')}" readonly style="${bg}">
            </div>
            <div class="form-group">
                <label>${te('interlocuteur_nom')}</label>
                <input type="text" class="form-input" value="${escAttr(dossier.notif_interlocuteur_nom || '')}" readonly style="${bg}">
            </div>
            <div class="form-group">
                <label>${te('interlocuteur_email')}</label>
                <input type="text" class="form-input" value="${escAttr(dossier.notif_interlocuteur_email || '')}" readonly style="${bg}">
            </div>
        </div>
    `, true)}

    ${sectionDe()('B', 'section_b_equipe_audit', `
        ${equipeHtml}
    `, true)}

    ${sectionDe()('C1', 'section_c1_activite', `
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:1rem;margin-bottom:1rem;">
            <div class="form-group">
                <label>${te('nature_activite')}</label>
                <input type="text" class="form-input" value="${escAttr(dossier.notif_nature || '')}" readonly style="${bg}">
            </div>
            <div class="form-group">
                <label>${te('date_debut')}</label>
                <input type="text" class="form-input" value="${dateLisible(notifDateDebut)}" readonly style="${bg}">
            </div>
            <div class="form-group">
                <label>${te('date_fin')}</label>
                <input type="text" class="form-input" value="${dateLisible(notifDateFin)}" readonly style="${bg}">
            </div>
            <div class="form-group">
                <label>${te('lieu')}</label>
                <input type="text" class="form-input" value="${escAttr(dossier.notif_lieu || '')}" readonly style="${bg}">
            </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-bottom:1rem;">
            <div class="form-group">
                <label>${te('objet')}</label>
                <textarea class="form-input" rows="2" readonly style="${bg}">${esc(notifObjet)}</textarea>
            </div>
            <div class="form-group">
                <label>${te('perimetre')}</label>
                <textarea class="form-input" rows="2" readonly style="${bg}">${esc(notifPerimetre)}</textarea>
            </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;">
            <div class="form-group">
                <label>${te('referentiels')}</label>
                <textarea class="form-input" rows="2" readonly style="${bg}">${esc(notifRefs)}</textarea>
            </div>
            <div class="form-group">
                <label>${te('documents_requis')}</label>
                <textarea class="form-input" rows="2" readonly style="${bg}">${esc(notifDocs)}</textarea>
            </div>
        </div>
    `, true)}

    ${sectionDe()('C2', 'section_c2_programme', `
        ${programmeHtml}
    `, false)}

    ${sectionDe()('F', 'section_f_signature', `
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:1rem;">
            <div class="form-group">
                <label>${te('fait_a')}</label>
                <input type="text" class="form-input" value="${escAttr(dossier.notif_fait_a || '')}" readonly style="${bg}">
            </div>
            <div class="form-group">
                <label>${te('date_signature')}</label>
                <input type="text" class="form-input" value="${dateLisible(dossier.notif_date_edition || '')}" readonly style="${bg}">
            </div>
            <div class="form-group">
                <label>${te('signataire')}</label>
                <input type="text" class="form-input" value="${escAttr(dossier.notif_signataire || '')}" readonly style="${bg}">
            </div>
        </div>
    `, false)}

    <div style="margin-top:1rem;">
        <label style="font-weight:600;">${te('fiche_notification')}</label>
        <div style="margin-top:0.35rem;">
            <!-- Une branche a été retirée ici : elle servait une ancre vers
                 le champ notification_pdf_path, que rien n'écrit nulle part
                 dans le dépôt — elle ne s'est donc jamais rendue.
                 ADR-003, n° 5.f.74. -->
            <button class="btn btn-primary btn-sm" onclick="execGenerateNotificationPdf('${dossierId}')">${icones().pdf} Exporter PDF</button>
        </div>
    </div>`;
}
