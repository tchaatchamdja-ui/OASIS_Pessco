// OASIS — « Exécution de la Surveillance » (SURV) : le volet d'un dossier — son
// ouverture, son titre, le fil des étapes, le pied et ses gestes (ADR-003,
// 5.c — n° 5.f.168).
//
// Portage, à la lettre, d'`exec-activites.js`.
import { api, badgeStatut, esc, execApiRacine, fondreVolet, icones, peutValider, te, voletDe } from './partage';
import { DOSSIER_WORKFLOW_STEPS, EXEC_REDACTION_LETTRES, REDACTION_SUBTABS, etat, etatEtape } from './activites-etapes';
import { _buildStepNotification } from './activites-notification';
import { _buildStepRealisation } from './activites-realisation';
import { _buildStepRedaction } from './activites-redaction';
import { _buildStepValidation, _execSurTransmission } from './activites-transmission';
import type { DossierActivite } from './activites-types';

export async function execOpenDossierSlider(dossierId: unknown, activeTab?: string): Promise<void> {
    // Le formulaire de constatation, s'il était ouvert, se referme avec lui.
    document.getElementById('execFncTiroir')?.remove();
    // Guard against stale responses when clicking rapidly between dossiers
    const requestId = ++etat()._dossierRequestId;
    let dossier: DossierActivite | null;
    try {
        dossier = await api(`${execApiRacine()}/dossiers/${dossierId}`) as DossierActivite | null;
    } catch (e) {
        console.error('Load dossier error:', e);
        return;
    }
    // Discard stale response if another dossier was requested in the meantime
    if (requestId !== etat()._dossierRequestId) return;
    if (!dossier) return;
    etat().selectedDossier = dossier;

    // Map legacy activeTab (sub-tab of redaction) to a step + sub-tab
    let step: string, redactionSubtab: string | undefined;
    if (activeTab && REDACTION_SUBTABS.some(s => s.id === activeTab)) {
        step = 'redaction';
        redactionSubtab = activeTab;
    } else if (activeTab === 'rapports') {
        step = 'validation';
    } else if (activeTab && DOSSIER_WORKFLOW_STEPS.some(s => s.id === activeTab)) {
        step = activeTab;
    } else {
        step = dossier.current_step || etat().dossierStep || 'realisation';
    }
    // Ensure step is unlocked; fall back to current_step
    if (!etatEtape()(dossier, step).unlocked) {
        step = dossier.current_step || 'realisation';
    }
    etat().dossierStep = step;
    etat().dossierRedactionSubtab = redactionSubtab || etat().dossierRedactionSubtab || 'introduction';

    voletDe()(`${icones().folder} ${te('dossier')}`, '', '', 'max');
    const slider = document.getElementById('execSlider');
    if (slider) slider.setAttribute('data-hide-close', '1');
    _renderDossierSliderContent(dossierId);
}

export function _renderDossierSliderContent(dossierId: unknown): void {
    const dossier = etat().selectedDossier;
    if (!dossier) return;
    const step = etat().dossierStep || 'realisation';
    const subtab = etat().dossierRedactionSubtab || 'introduction';

    const notifObjet = dossier.notification_objet || dossier.objet_activite || '';
    const obsRetour = dossier.observations_retour || '';

    // Build compact slider title combining meta info (moved from body header)
    const titleHtml = `
    <div style="display:flex;align-items:center;gap:1rem;flex-wrap:wrap;flex:1;font-size:0.85rem;font-weight:400;">
        <span style="font-weight:600;font-size:0.95rem;">${icones().folder} ${te('dossier')}</span>
        <span><strong>${te('ref_deux_points')}</strong> ${esc(dossier.reference || dossierId)}</span>
        <span><strong>${te('prestataire_label')}</strong> ${esc(dossier.prestataire_nom || '')}</span>
        <span>${badgeStatut(dossier.statut)}</span>
        <span style="color:var(--text-muted);font-style:italic;">${esc(notifObjet)}</span>
        <button class="btn btn-outline btn-sm" style="margin-left:auto;" onclick="execCloseSlider()" title="${te('retour_liste_activites')}">
            ${icones().back} Retour à la liste d'activités
        </button>
    </div>`;
    const headerHtml = `
    ${obsRetour && dossier.statut === 'brouillon' && step === 'redaction' ? `
    <div style="background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;padding:0.75rem;margin-bottom:0.75rem;">
        <div style="font-weight:600;color:#92400e;margin-bottom:0.25rem;">${icones().alarm} Observations du validateur :</div>
        <div style="color:#78350f;white-space:pre-wrap;">${esc(obsRetour)}</div>
    </div>` : ''}`;

    // Workflow stepper (numbered circles with connectors)
    const stepperHtml = `<div class="exec-wf-stepper" id="dossier_step_bar">
        ${DOSSIER_WORKFLOW_STEPS.map((s, i) => {
            const st = etatEtape()(dossier, s.id);
            const isActive = step === s.id;
            const cls = isActive ? 'active' : (st.closed ? 'completed' : (st.unlocked ? '' : 'locked'));
            const inner = st.closed && !isActive ? '✓' : (i + 1);
            return `<button class="exec-wf-step ${cls}" ${st.unlocked ? `onclick="execSwitchDossierStep('${dossierId}','${s.id}')"` : 'disabled'}>
                <div class="wf-circle">${inner}</div>
                <div class="wf-label">${esc(s.label)}</div>
            </button>`;
        }).join('')}
    </div>`;

    const bodyInner = _buildDossierStepContent(step, dossier, dossierId, subtab);
    const bodyHtml = `${headerHtml}${stepperHtml}<div id="dossier_step_content">${bodyInner}</div>`;

    const footerHtml = _buildDossierFooter(step, dossier, dossierId);

    fondreVolet(titleHtml, bodyHtml, footerHtml, 'max');
    const slider = document.getElementById('execSlider');
    if (slider) slider.setAttribute('data-hide-close', '1');
    // Ensure footer exists even if empty when first rendered
    if (slider && !slider.querySelector('.exec-slider-footer') && footerHtml) {
        const footerDiv = document.createElement('div');
        footerDiv.className = 'exec-slider-footer';
        footerDiv.innerHTML = footerHtml;
        slider.appendChild(footerDiv);
    }
}

export function _buildDossierStepContent(step: string, dossier: DossierActivite, dossierId: unknown, subtab: string): string {
    if (step === 'notification') return _buildStepNotification(dossier, dossierId);
    if (step === 'realisation') return _buildStepRealisation(dossier, dossierId);
    if (step === 'redaction') return _buildStepRedaction(dossier, dossierId, subtab);
    if (step === 'validation') return _buildStepValidation(dossier, dossierId);
    return '';
}

export function _buildDossierFooter(step: string, dossier: DossierActivite, dossierId: unknown): string {
    const isCloture = dossier.statut === 'cloture';
    const hasTransmitted = (dossier.rapports || []).some(r => r.statut === 'transmis');
    const realSt = etatEtape()(dossier, 'realisation');
    const redSt = etatEtape()(dossier, 'redaction');
    const lastRap = ((dossier.rapports || []).slice().sort((a,b) => (b.version||0) - (a.version||0)))[0];
    const hasValidated = (dossier.rapports || []).some(r => (['valide','transmis'] as (string | undefined)[]).includes(r.statut));

    let buttons = '';
    if (step === 'realisation' && realSt.editable) {
        buttons += `
        <button class="btn btn-primary" onclick="execSaveRealisation('${dossierId}')">${icones().clipboard} Enregistrer</button>
        <button class="btn btn-accent" onclick="execCloseRealisation('${dossierId}')">${icones().check} Clôturer Exécution sur le Terrain</button>`;
    }
    if (step === 'redaction' && redSt.editable) {
        buttons += `
        <button class="btn btn-primary" onclick="execSaveDossier('${dossierId}')">${icones().clipboard} Brouillon</button>
        <button class="btn btn-accent" onclick="execSubmitDossier('${dossierId}')">${icones().send} Soumettre</button>`;
    }
    if (step === 'validation' && peutValider() && !isCloture) {
        if (lastRap && lastRap.statut === 'soumis') {
            buttons += `<button class="btn btn-success" onclick="execValidateRapport('${lastRap.id}')">${icones().check} Valider</button>`;
        }
        if (hasValidated && lastRap) {
            // Une fois le rapport parti chez le prestataire, il n'est plus
            // amendable : la version transmise fait foi.
            if (!hasTransmitted) {
                buttons += `<button class="btn btn-outline" onclick="execAmendRapport('${lastRap.id}')">${icones().edit} Amender</button>`;
            }
            // À la Transmission, l'envoi se fait depuis le formulaire de
            // courriel : un second bouton transmettrait sans destinataire.
            if (!hasTransmitted && !_execSurTransmission()) {
                buttons += `<button class="btn btn-accent" onclick="execSendRapportValidated('${lastRap.id}')">${icones().send} Envoyer</button>`;
            }
            // La clôture n'est offerte qu'une fois le rapport transmis.
            if (hasTransmitted) {
                buttons += `<button class="btn btn-success" onclick="execCloseDossier('${dossierId}')">${icones().check} ${te('cloture')}</button>`;
            }
        }
    }
    return buttons;
}

export function execSwitchDossierStep(dossierId: unknown, stepId: string): void {
    const dossier = etat().selectedDossier;
    if (!dossier) return;
    const st = etatEtape()(dossier, stepId);
    if (!st.unlocked) return;
    etat().dossierStep = stepId;
    // Full re-render to refresh stepper visual state + phase title + footer
    _renderDossierSliderContent(dossierId);
}

// Les sous-étapes sont devenues des sections : « aller à » revient à ouvrir la
// section visée et à l'amener sous les yeux.
export function execSwitchRedactionSubtab(dossierId: unknown, subtabId: string): void {
    etat().dossierRedactionSubtab = subtabId;
    const lettre = EXEC_REDACTION_LETTRES[subtabId];
    const section = lettre && document.getElementById(`exec-section-${lettre}`);
    if (!section) return;
    section.classList.add('expanded');
    section.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
