// OASIS — « Exécution de la Surveillance » (SURV) : les étapes du formulaire
// Dossier, les sections de la rédaction, et l'état de chaque étape (ADR-003,
// 5.c — n° 5.f.168).
//
// Portage, à la lettre, d'`exec-activites.js`.
import { peutContribuer, requis } from './partage';
import type { DossierActivite, EtapeDossier, EtatActivites, EtatEtape } from './activites-types';

declare const EXEC_STATE: EtatActivites;
/** L'état de l'écran, lu au moment de l'appel, sous la forme que le volet du dossier en lit. */
export const etat = (): EtatActivites => EXEC_STATE;

/**
 * L'état d'une étape (`_dossierStepState`), **tel que la page le publie** :
 * `exec-processus.js` l'enveloppe sur `window` après le chargement, et
 * l'ancien, qui l'appelait par son nom nu, passait par l'enveloppe. Les
 * appels de ce fichier font de même, à l'appel — la fonction résolue avant
 * ses arguments, comme le nom nu.
 */
export function etatEtape(): NonNullable<Window['_dossierStepState']> {
  return requis('_dossierStepState');
}

// Workflow step definitions for the dossier form
export const DOSSIER_WORKFLOW_STEPS: EtapeDossier[] = [
    { id: 'notification', label: 'Notification' },
    { id: 'realisation', label: 'Réalisation' },
    { id: 'redaction', label: 'Rédaction du rapport' },
    { id: 'validation', label: 'Validation et Transmission' }
];
export const REDACTION_SUBTABS: EtapeDossier[] = [
    { id: 'introduction', label: 'Introduction' },
    { id: 'synthese', label: 'Synthèses et Recommandations' },
    { id: 'checklists', label: 'Checklist et autres doc.' },
    { id: 'constatations', label: 'Constatations' },
    { id: 'conclusion', label: 'Conclusions' },
    { id: 'annexes', label: 'Annexes' },
];

export function _dossierStepLabel(dossier: DossierActivite): string {
    if (dossier.statut === 'cloture') return 'Clôturé';
    const cs = dossier.current_step || 'realisation';
    const s = DOSSIER_WORKFLOW_STEPS.find(x => x.id === cs);
    return s ? s.label : cs;
}

export function _dossierStepOrder(stepId: string): number {
    const idx = DOSSIER_WORKFLOW_STEPS.findIndex(s => s.id === stepId);
    return idx < 0 ? 99 : idx;
}

export function _dossierStepState(dossier: DossierActivite, stepId: string): EtatEtape {
    // Returns { unlocked, closed, editable }
    const isCloture = dossier.statut === 'cloture';
    const hasTransmitted = (dossier.rapports || []).some(r => r.statut === 'transmis');
    const current = dossier.current_step || 'realisation';
    const currentIdx = _dossierStepOrder(current);
    const thisIdx = _dossierStepOrder(stepId);
    let closed = false;
    let unlocked = false;
    if (stepId === 'notification') {
        unlocked = true; closed = true; // always closed & read-only
    } else if (stepId === 'realisation') {
        unlocked = true;
        closed = !!(dossier.realisation_closed) || currentIdx > thisIdx;
    } else if (stepId === 'redaction') {
        unlocked = !!(dossier.realisation_closed) || currentIdx >= thisIdx;
        closed = !!(dossier.redaction_closed) && dossier.statut !== 'brouillon';
    } else if (stepId === 'validation') {
        unlocked = !!(dossier.redaction_closed) || currentIdx >= thisIdx || (dossier.rapports || []).length > 0;
        closed = isCloture;
    }
    const canContribute = peutContribuer();
    let editable = false;
    if (!isCloture && !hasTransmitted && canContribute) {
        if (stepId === 'realisation' && !closed) editable = true;
        if (stepId === 'redaction' && !closed && unlocked && (['ouvert','brouillon'] as (string | undefined)[]).includes(dossier.statut)) editable = true;
    }
    return { unlocked, closed, editable };
}

// Correspondance sous-étape → lettre de section, pour l'ancrage.
export const EXEC_REDACTION_LETTRES: Record<string, string> = {
    introduction: 'A', synthese: 'B', checklists: 'C', constatations: 'D',
    conclusion: 'E', annexes: 'F',
};
