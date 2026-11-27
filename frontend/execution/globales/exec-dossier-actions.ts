// OASIS — « Exécution de la Surveillance » (SURV) : les gestes sur le dossier
// et le formulaire de constatation, publiés en globales (ADR-003, 5.c —
// n° 5.f.159).
//
// Il se construit vers `public/modules/execution/app/exec-dossier-actions.js`,
// sous le nom que la page portait déjà, et se charge au même rang. Deux
// modules derrière un seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `execValidateRapport`, `execReturnDossier`, `execSaveDossier`, `execGenerateNotificationPdf`, `execDeleteDossier` | **oui**, `function` | des `onclick` d'`exec-activites.js` ; `surv`, `surv-pieces`, `surv-documents` |
// | `execAmendRapport`, `execSendRapportValidated`, `execCloseDossier` | **oui**, `function` | des `onclick` ; **enveloppés sur `window`** par `exec-processus.js`, chargé après — la pose doit précéder |
// | `execDeleteConstatation` | **oui**, `function` | des `onclick` d'`exec-activites.js` et d'`exec-constatations.js` |
// | `execOpenFNCForm`, `execEditFNC`, `execViewFNC` | **oui**, `function` | des `onclick` d'`exec-activites.js` ; `surv-pieces`, `surv-prestataire`, `surv-coquille` |
// | `execFermerFncTiroir` | **oui**, posée comme fonction anonyme | les `onclick` du tiroir, et `surv-pieces` |
// | `execFncOnSecteurChange`, `execFncAddRef`, `execValidateDateOuverture`, `execUploadFNCProof`, `execSaveFNC` | **oui**, `function` | les `onchange`, `onkeydown` et `onclick` du formulaire |
// | `execCalcDateDue` | **oui**, `function` | le formulaire, et `execApplyCriticiteDelai` d'`exec-constatations.js`, qui le reçoit **par son nom** |
// | `_execExigencesDuSecteur` | **oui**, `function` | `surv-parametres` |
// | `_collectDossierAnnexes`, `execFncUpdateExigences`, `_execFncTiroirAfficher`, `_execNommerChampsOpposables` | **oui**, `function` | personne hors de ce fichier — posés, comme l'étaient toutes les `function` du premier niveau |
//
// Aucun autre fichier de SURV ne déclare ces noms ; `exec-processus.js` en
// **enveloppe** trois, sans que ce fichier les appelle lui-même (mesuré).
import {
  _collectDossierAnnexes, execAmendRapport, execCloseDossier, execDeleteConstatation,
  execDeleteDossier, execGenerateNotificationPdf, execReturnDossier, execSaveDossier,
  execSendRapportValidated, execValidateRapport,
} from '../dossier-actions';
import {
  _execExigencesDuSecteur, _execFncTiroirAfficher, _execNommerChampsOpposables, execCalcDateDue,
  execEditFNC, execFermerFncTiroir, execFncAddRef, execFncOnSecteurChange, execFncUpdateExigences,
  execOpenFNCForm, execSaveFNC, execUploadFNCProof, execValidateDateOuverture, execViewFNC,
} from '../constatation';

declare global {
  interface Window {
    execValidateRapport?: typeof execValidateRapport;
    execAmendRapport?: typeof execAmendRapport;
    execSendRapportValidated?: typeof execSendRapportValidated;
    execGenerateNotificationPdf?: typeof execGenerateNotificationPdf;
    execReturnDossier?: typeof execReturnDossier;
    _collectDossierAnnexes?: typeof _collectDossierAnnexes;
    execSaveDossier?: typeof execSaveDossier;
    execCloseDossier?: typeof execCloseDossier;
    execFncOnSecteurChange?: typeof execFncOnSecteurChange;
    _execExigencesDuSecteur?: typeof _execExigencesDuSecteur;
    execFncUpdateExigences?: typeof execFncUpdateExigences;
    execFncAddRef?: typeof execFncAddRef;
    _execFncTiroirAfficher?: typeof _execFncTiroirAfficher;
    execFermerFncTiroir?: typeof execFermerFncTiroir;
    execOpenFNCForm?: typeof execOpenFNCForm;
    execEditFNC?: typeof execEditFNC;
    execViewFNC?: typeof execViewFNC;
    execCalcDateDue?: typeof execCalcDateDue;
    execValidateDateOuverture?: typeof execValidateDateOuverture;
    execUploadFNCProof?: typeof execUploadFNCProof;
    _execNommerChampsOpposables?: typeof _execNommerChampsOpposables;
    execSaveFNC?: typeof execSaveFNC;
    execDeleteConstatation?: typeof execDeleteConstatation;
    execDeleteDossier?: typeof execDeleteDossier;
  }
}

window.execValidateRapport = execValidateRapport;
window.execAmendRapport = execAmendRapport;
window.execSendRapportValidated = execSendRapportValidated;
window.execGenerateNotificationPdf = execGenerateNotificationPdf;
window.execReturnDossier = execReturnDossier;
window._collectDossierAnnexes = _collectDossierAnnexes;
window.execSaveDossier = execSaveDossier;
window.execCloseDossier = execCloseDossier;
window.execFncOnSecteurChange = execFncOnSecteurChange;
window._execExigencesDuSecteur = _execExigencesDuSecteur;
window.execFncUpdateExigences = execFncUpdateExigences;
window.execFncAddRef = execFncAddRef;
window._execFncTiroirAfficher = _execFncTiroirAfficher;
window.execFermerFncTiroir = execFermerFncTiroir;
window.execOpenFNCForm = execOpenFNCForm;
window.execEditFNC = execEditFNC;
window.execViewFNC = execViewFNC;
window.execCalcDateDue = execCalcDateDue;
window.execValidateDateOuverture = execValidateDateOuverture;
window.execUploadFNCProof = execUploadFNCProof;
window._execNommerChampsOpposables = _execNommerChampsOpposables;
window.execSaveFNC = execSaveFNC;
window.execDeleteConstatation = execDeleteConstatation;
window.execDeleteDossier = execDeleteDossier;
