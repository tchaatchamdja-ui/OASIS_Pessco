// OASIS — « Exécution de la Surveillance » (SURV) : l'étape Rédaction du volet
// d'un dossier — le type de rapport, les six sections, les valeurs reprises
// de la notification et de la réalisation, et la soumission (ADR-003, 5.c —
// n° 5.f.168).
//
// Portage, à la lettre, d'`exec-activites.js`. `REDACTION_SUBTABS` (dans
// `activites-etapes.ts`) et `_buildDossierTabContent` (ici) se lisent dans la
// source par `taille.smoke.js` : une branche, une section déclarée.
import {
  api, confirmerDe, dateLisible, enregistrerDossier, esc, escAttr, execApiRacine, icones, ouvrirDossier, rafraichir, sectionDe, te, toastDe,
} from './partage';
import { EXEC_REDACTION_LETTRES, REDACTION_SUBTABS, etat, etatEtape } from './activites-etapes';
import { _dossierOngletChecklists, _dossierOngletConstatations } from './activites-onglets';
import type { AnnexeObjet, DefautsDossier, DossierActivite, LigneProgramme, MembreEquipe } from './activites-types';

export function _buildStepRedaction(dossier: DossierActivite, dossierId: unknown, subtab: string): string {
    const st = etatEtape()(dossier, 'redaction');
    const canEdit = st.editable;
    const constatations = dossier.constatations || [];

    // Show collapsible comments panel if rapport was returned with comments
    let commentsPanel = '';
    const rapports = (dossier.rapports || []).slice().sort((a,b) => (b.version||0) - (a.version||0));
    const lastRap = rapports[0];
    if (lastRap && lastRap.commentaires_apercu && lastRap.commentaires_apercu.trim() && dossier.statut === 'brouillon') {
        commentsPanel = `
        <details open style="margin-bottom:1rem;border:1px solid #f59e0b;border-radius:8px;background:#fef3c7;">
            <summary style="cursor:pointer;padding:0.75rem;font-weight:600;color:#92400e;font-size:0.85rem;">
                ${icones().alarm} Commentaires du validateur sur le rapport (v${lastRap.version || 1})
            </summary>
            <div style="padding:0 0.75rem 0.75rem;white-space:pre-wrap;font-size:0.83rem;color:#78350f;">${esc(lastRap.commentaires_apercu)}</div>
        </details>`;
    }

    // Les anciennes sous-étapes deviennent des sections : le rapport se lit et
    // se saisit d'une traite, et un enregistrement les couvre toutes — l'onglet
    // actif ne masque plus le reste.
    const sections = REDACTION_SUBTABS.map((sub, i) => {
        const lettre = EXEC_REDACTION_LETTRES[sub.id] || String.fromCharCode(65 + i);
        const corps = _buildRedactionSubtabContent(sub.id, dossier, dossierId, canEdit);
        const badge = sub.id === 'constatations' ? String(constatations.length) : '';
        return sectionDe()(lettre, `redac_section_${sub.id}`, corps, true, badge,
            te(`redac_aide_${sub.id}`));
    }).join('');
    return `${commentsPanel}<div class="exec-real" id="dossier_redaction_sections">`
        + `${_execTypeRapportChamp(dossier, canEdit)}${sections}</div>`;
}

// ── Type de rapport ──────────────────────────────────────────────
// L'intitulé que portera le document produit. Il précède les sections :
// c'est la première chose à arrêter, puisqu'elle nomme tout le rapport.
const EXEC_TYPES_RAPPORT: string[] = [
    "RAPPORT D'AUDIT", "RAPPORT D'INSPECTION", 'RAPPORT DE SUIVI',
    "RAPPORT D'ENQUÊTE", 'AUTRE',
];

export function _execTypeRapportChamp(dossier: DossierActivite, canEdit: boolean): string {
    const choisi = dossier.type_rapport || '';
    const libre = dossier.type_rapport_autre || '';
    const estAutre = choisi === 'AUTRE';
    const ro = canEdit ? '' : ' readonly';
    const dis = canEdit ? '' : ' disabled';
    const roBg = canEdit ? '' : 'background:var(--bg);';
    return `
    <div class="exec-type-rapport">
        <div class="form-group" id="dossier_type_rapport_autre_group" style="${estAutre ? '' : 'display:none;'}">
            <label>${te('intitule_rapport')}</label>
            <input type="text" class="form-input" id="dossier_type_rapport_autre" value="${escAttr(libre)}"
                   placeholder="${te('ex_intitule_rapport')}"${ro} style="${roBg}">
        </div>
        <div class="form-group">
            <label>${te('type_rapport')}</label>
            <select class="form-input" id="dossier_type_rapport" onchange="execTypeRapportChange()"${dis} style="${roBg}">
                <option value="">${te('selectionner_vide')}</option>
                ${EXEC_TYPES_RAPPORT.map((t) => `<option value="${escAttr(t)}"${t === choisi ? ' selected' : ''}>${esc(t)}</option>`).join('')}
            </select>
        </div>
    </div>`;
}

export function execTypeRapportChange(): void {
    const select = document.getElementById('dossier_type_rapport') as HTMLSelectElement | null;
    const groupe = document.getElementById('dossier_type_rapport_autre_group');
    if (!select || !groupe) return;
    const estAutre = select.value === 'AUTRE';
    groupe.style.display = estAutre ? '' : 'none';
    if (estAutre) document.getElementById('dossier_type_rapport_autre')?.focus();
}

// Intitulé porté par le document produit : le choix fait ici prime ; à défaut,
// la nature de l'activité notifiée continue de nommer le rapport.
export function _execIntituleRapport(dossier: DossierActivite | null | undefined, defaut: string): string {
    const choisi = String((dossier || {}).type_rapport || '').trim();
    if (choisi === 'AUTRE') {
        const libre = String(dossier!.type_rapport_autre || '').trim();
        if (libre) return libre.toUpperCase();
    } else if (choisi) {
        return choisi;
    }
    return defaut;
}


export function _buildRedactionSubtabContent(tab: string, dossier: DossierActivite, dossierId: unknown, canEdit: boolean): string {
    return _buildDossierTabContent(tab, dossier, dossierId, canEdit, _dossierDefaults(dossier));
}

export function _dossierDefaults(dossier: DossierActivite): DefautsDossier {
    // Prefer realisation data (most up-to-date) over notification data
    const notifObjet = dossier.realisation_activite || dossier.notification_objet || dossier.objet_activite || '';
    const notifDateDebut = dossier.notif_date_debut || dossier.date_debut_execution || '';
    const notifDateFin = dossier.notif_date_fin || dossier.date_fin_execution || '';
    const notifDates = notifDateDebut ? `${dateLisible(notifDateDebut)} - ${dateLisible(notifDateFin)}` : '';

    // Equipe: prefer realisation equipe over notification equipe
    let notifEquipe = '';
    try {
        let eq: MembreEquipe[] = [];
        const realEq = dossier.realisation_equipe;
        if (realEq) {
            eq = (typeof realEq === 'string' ? JSON.parse(realEq || '[]') : (realEq || [])) as MembreEquipe[];
        }
        if (!Array.isArray(eq) || eq.length === 0) {
            eq = (typeof dossier.notif_equipe === 'string' ? JSON.parse(dossier.notif_equipe || '[]') : (dossier.notif_equipe || [])) as MembreEquipe[];
        }
        notifEquipe = (eq || []).map(m => {
            const nom = typeof m === 'string' ? m : (m.nom || '');
            const role = typeof m === 'object' ? (m.role || '') : '';
            return nom ? `- ${nom}${role ? ', ' + role : ''}` : '';
        }).filter(Boolean).join('\n');
    } catch(e) {}

    const notifPerimetre = dossier.notif_perimetre_valide || dossier.notif_perimetre || '';
    const notifRefs = [dossier.notif_referentiels || '', dossier.notif_documents_requis || ''].filter(Boolean).join('\n');

    // Programme: prefer realisation programme
    let notifProgramme: LigneProgramme[] = [];
    try {
        const realProg = dossier.realisation_programme;
        if (realProg) {
            notifProgramme = (typeof realProg === 'string' ? JSON.parse(realProg || '[]') : (realProg || [])) as LigneProgramme[];
        }
        if (!Array.isArray(notifProgramme) || notifProgramme.length === 0) {
            const np = dossier.notif_programme;
            notifProgramme = (typeof np === 'string' ? JSON.parse(np || '[]') : (np || [])) as LigneProgramme[];
        }
    } catch(e) {}
    if (!Array.isArray(notifProgramme)) notifProgramme = [];

    return { notifObjet, notifDates, notifEquipe, notifPerimetre, notifRefs, notifProgramme };
}


export function _buildDossierTabContent(tab: string, dossier: DossierActivite, dossierId: unknown, canEdit: boolean, defaults: DefautsDossier): string {
    const ro = canEdit ? '' : ' readonly';
    const roBg = canEdit ? '' : 'background:var(--bg);';

    if (tab === 'introduction') return _dossierOngletIntroduction(dossier, ro, roBg, defaults);
    if (tab === 'checklists') return _dossierOngletChecklists(dossier, dossierId, canEdit);
    if (tab === 'synthese') return _dossierOngletSynthese(dossier, ro, roBg);
    if (tab === 'constatations') return _dossierOngletConstatations(dossier, dossierId, canEdit);
    if (tab === 'conclusion') {
        return `
        <div class="form-group">
            <textarea class="form-input" id="dossier_conclusion" rows="5" style="resize:vertical;${roBg}"${ro}>${esc(dossier.conclusion || '')}</textarea>
        </div>`;
    }
    if (tab === 'annexes') return _dossierOngletAnnexes(dossier, canEdit);
    return '';
}

// Onglet « Introduction » : dates, objet, description, équipe, périmètre, référentiel.
export function _dossierOngletIntroduction(dossier: DossierActivite, ro: string, roBg: string, defaults: DefautsDossier): string {
    const { notifObjet, notifDates, notifEquipe, notifPerimetre, notifRefs } = defaults || ({} as Partial<DefautsDossier>);
    return `
    <div style="display:grid;grid-template-columns:1fr 3fr;gap:1rem;margin-bottom:1rem;">
        <div class="form-group">
            <label>${te('date_execution')}</label>
            <input type="text" class="form-input" id="dossier_dates_activite" value="${escAttr(dossier.dates_activite || notifDates || '')}"${ro} style="${roBg}">
        </div>
        <div class="form-group">
            <label>${te('objet_activite_label')}</label>
            <textarea class="form-input" id="dossier_objet_activite" rows="1" style="resize:vertical;${roBg}"${ro}>${esc(dossier.objet_activite || notifObjet || '')}</textarea>
        </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-bottom:1rem;">
        <div class="form-group">
            <label>${te('description_activite_label')}</label>
            <textarea class="form-input" id="dossier_description_activite" rows="3" style="resize:vertical;${roBg}"${ro}>${esc(dossier.description_activite || '')}</textarea>
        </div>
        <div class="form-group">
            <label>${te('equipe_inspection_label')}</label>
            <textarea class="form-input" id="dossier_equipe_inspection" rows="3" style="resize:vertical;${roBg}"${ro}>${esc(dossier.equipe_inspection || notifEquipe || '')}</textarea>
        </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-bottom:1rem;">
        <div class="form-group">
            <label>${te('aspects_couverts_label')}</label>
            <textarea class="form-input" id="dossier_aspects_couverts" rows="4" style="resize:vertical;${roBg}"${ro}>${esc(dossier.aspects_couverts || notifPerimetre || '')}</textarea>
        </div>
        <div class="form-group">
            <label>${te('referentiel_label')}</label>
            <textarea class="form-input" id="dossier_referentiel" rows="4" style="resize:vertical;${roBg}"${ro}>${esc(dossier.referentiel || notifRefs || '')}</textarea>
        </div>
    </div>`;
}

export function _dossierOngletSynthese(dossier: DossierActivite, ro: string, roBg: string): string {
    return `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-bottom:1rem;">
        <div class="form-group">
            <label>${te('points_forts')}</label>
            <textarea class="form-input" id="dossier_points_forts" rows="4" style="resize:vertical;${roBg}"${ro}>${esc(dossier.synthese_points_forts || '')}</textarea>
        </div>
        <div class="form-group">
            <label>${te('points_faibles')}</label>
            <textarea class="form-input" id="dossier_points_faibles" rows="4" style="resize:vertical;${roBg}"${ro}>${esc(dossier.synthese_points_faibles || '')}</textarea>
        </div>
    </div>
    <div class="form-group" style="margin-bottom:1rem;">
        <label>${te('opportunites_amelioration')}</label>
        <textarea class="form-input" id="dossier_opportunites" rows="4" style="resize:vertical;${roBg}"${ro}>${esc(dossier.opportunites_amelioration || '')}</textarea>
    </div>
    <div class="form-group">
        <label>${te('resume_global')}</label>
        <textarea class="form-input" id="dossier_resume_global" rows="4" style="resize:vertical;${roBg}"${ro}>${esc(dossier.resume_global_constatations || '')}</textarea>
    </div>`;
}

export function _dossierOngletAnnexes(dossier: DossierActivite, canEdit: boolean): string {
    return `
    <div id="dossier_annexes_list">
        ${(dossier.annexes || []).map((a, i) => {
            const obj: AnnexeObjet = typeof a === 'object' ? a : { intitule: '', contenu: '', filename: a };
            return `
            <div class="dossier-annexe-item" style="border:1px solid var(--border);border-radius:8px;padding:0.75rem;margin-bottom:0.75rem;">
                <div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:0.5rem;">
                    <input type="text" class="form-input annexe-intitule" value="${escAttr(obj.intitule || obj.filename || '')}" placeholder="${te('intitule_annexe')}" style="flex:1;">
                    ${canEdit ? `<button class="btn btn-sm btn-danger" onclick="this.closest('.dossier-annexe-item').remove()">${icones().x}</button>` : ''}
                </div>
                <textarea class="form-input annexe-contenu" rows="3" style="resize:vertical;margin-bottom:0.5rem;" placeholder="Contenu...">${esc(obj.contenu || '')}</textarea>
                <div class="annexe-files" style="display:flex;gap:0.5rem;flex-wrap:wrap;">
                    ${(obj.files || []).map(f => `<span style="display:inline-flex;align-items:center;gap:0.25rem;padding:0.2rem 0.5rem;background:var(--bg);border-radius:4px;font-size:0.8rem;" data-path="${escAttr(f.path || '')}" data-filename="${escAttr(f.filename || f)}">${icones().file} ${esc(f.filename || f)} <button class="btn btn-sm" style="padding:0;color:#ef4444;" onclick="this.parentElement.remove()">${icones().x}</button></span>`).join('')}
                </div>
                <div style="margin-top:0.5rem;">
                    <button class="btn btn-sm btn-outline" onclick="this.nextElementSibling.click();">${icones().upload} Pièces jointes</button>
                    <input type="file" style="display:none;" multiple onchange="execUploadAnnexeFile(this)">
                </div>
            </div>`;
        }).join('')}
    </div>
    ${canEdit ? `
    <button class="btn btn-sm btn-outline" onclick="execAddAnnexeBlock()" style="margin-top:0.5rem;">
        ${icones().add} Ajouter une annexe
    </button>` : ''}`;
}

// ── L'onglet « Rapports » du volet a été retiré, et pourquoi ──
//
// Il rendait une table des rapports du dossier avec deux gestes : l'aperçu, et
// « Envoyer au prestataire ». **Rien ne pouvait l'afficher.**
// `_buildDossierTabContent` n'est appelé qu'avec les six sections déclarées par
// `REDACTION_SUBTABS` ; sa branche `tab === 'rapports'` n'était atteinte par
// aucun appel du dépôt, et aucun écran n'ouvrait le volet sur cet onglet.
//
// Ce que cette table morte portait est la raison de la retirer plutôt que de
// lui ouvrir un chemin : son bouton appelait `execSendRapport`, **jumeau sans
// cérémonie** de `execSendRapportValidated`. Même route, même méthode — et ni
// confirmation, ni message de résultat. Remettre un rapport à l'organisme
// surveillé est un acte de surveillance ; l'offrir d'un clic sec, sans un mot,
// n'est pas un manque de confort, c'est un défaut.
//
// La fonction jumelle est partie avec la table (`exec-dossier-actions.js`), et
// l'envoi ne se fait plus que depuis l'étape Validation, qui demande et dit.
// Un garde de forme (`taille.smoke.js`) refuse qu'une branche de
// `_buildDossierTabContent` désigne un onglet que `REDACTION_SUBTABS` ne
// déclare pas : c'est ainsi qu'une table morte reparaîtrait.

export async function execSubmitDossier(dossierId: unknown): Promise<void> {
    if (!await confirmerDe()(te('confirmer_soumettre_rapport'))) return;
    // Save first, also clear observations
    await enregistrerDossier(dossierId, true);
    try {
        await api(`${execApiRacine()}/dossiers/${dossierId}`, {
            method: 'PUT', body: JSON.stringify({ observations_retour: '' })
        });
        await api(`${execApiRacine()}/dossiers/${dossierId}/submit`, { method: 'PUT' });
        await rafraichir();
        toastDe()(te('rapport_soumis_ok'), 'success');
        // Reload dossier and navigate to validation step
        etat().dossierStep = 'validation';
        ouvrirDossier(dossierId);
    } catch (e) {
        console.error('Submit dossier error:', e);
        toastDe()(te('err_soumission'), 'error');
    }
}
