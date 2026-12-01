// OASIS — « Exécution de la Surveillance » (SURV) : l'écran « Exécution des
// activités » — la liste des dossiers — et le volet d'un dossier : ses quatre
// étapes, la rédaction du rapport, sa transmission, publiés en globales
// (ADR-003, 5.c — n° 5.f.168).
//
// Il se construit vers `public/modules/execution/app/exec-activites.js`, sous
// le nom que la page portait déjà, et se charge au même rang. Huit modules
// derrière un seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | les quarante-sept fonctions | **oui**, `function` du premier niveau | des `onclick`, des `onchange` ; `exec-app.js` (la liste), `exec-dashboard.js`, `exec-constatations.js`, `exec-processus.js` ; `partage.ts`, `dossier-actions.ts`, `checklists-gestes.ts`, `prestataires.ts`, `constatation.ts` ; `surv`, `surv-pieces`, `surv-dossiers`, `surv-documents`, `surv-prestataire` |
// | `_dossierStepState` | **oui** — et **enveloppé** sur `window` par `exec-processus.js` | les appels de ce fichier passent par `window`, où l'enveloppe les trouve, comme l'ancien par son nom nu |
// | `execCloseRealisation`, `execSubmitDossier` | **oui** — et **enveloppés** sur `window` par `exec-processus.js` | des `onclick` ; ce fichier ne les appelle pas |
// | `DOSSIER_WORKFLOW_STEPS`, `REDACTION_SUBTABS`, `EXEC_TYPES_RAPPORT`, `EXEC_REDACTION_LETTRES` | **non** : des `const` du premier niveau, des globales lexicales | personne hors de ce fichier (mesuré) — `taille.smoke.js` lit les deux tables de sections **dans la source** : elles deviennent locales |
//
// Aucun autre fichier de SURV ne déclare, ne remplace ni n'enveloppe les
// autres noms (mesuré) : les appels internes vont droit à la fonction. Les
// quatre noms que `partage.ts` déclare déjà gardent sa déclaration — des
// paramètres `unknown`, ce que valent vraiment des données venues du serveur.
import { execRenderExecution } from '../activites-liste';
import { _dossierStepLabel, _dossierStepOrder, _dossierStepState } from '../activites-etapes';
import { _buildDossierFooter, _buildDossierStepContent, _renderDossierSliderContent, execOpenDossierSlider, execSwitchDossierStep, execSwitchRedactionSubtab } from '../activites-volet';
import { _buildStepNotification } from '../activites-notification';
import { _buildStepRealisation, _collectRealisationEquipe, _collectRealisationPj, _collectRealisationProgramme, _execRealisationPjRow, execAddRealisationEquipeMember, execAddRealisationProgrammeLine, execCloseRealisation, execSaveRealisation, execSaveRedactionPj, execUploadRealisationPj } from '../activites-realisation';
import { _buildDossierTabContent, _buildRedactionSubtabContent, _buildStepRedaction, _dossierDefaults, _dossierOngletAnnexes, _dossierOngletIntroduction, _dossierOngletSynthese, _execIntituleRapport, _execTypeRapportChamp, execSubmitDossier, execTypeRapportChange } from '../activites-redaction';
import { _dossierOngletChecklists, _dossierOngletConstatations, execAddAnnexeBlock, execUploadAnnexeFile, execUploadDossierFile } from '../activites-onglets';
import { _buildStepValidation, _execAdressePrestataire, _execCourrielFichiers, _execCourrielTransmission, _execPieceLien, _execSurTransmission, _execTaille, execCourrielAjouterFichiers, execTransmettreRapport } from '../activites-transmission';

declare global {
  interface Window {
    execRenderExecution?: typeof execRenderExecution;
    _dossierStepOrder?: typeof _dossierStepOrder;
    _dossierStepState?: typeof _dossierStepState;
    _renderDossierSliderContent?: typeof _renderDossierSliderContent;
    _buildDossierStepContent?: typeof _buildDossierStepContent;
    _buildStepNotification?: typeof _buildStepNotification;
    _buildStepRealisation?: typeof _buildStepRealisation;
    _execRealisationPjRow?: typeof _execRealisationPjRow;
    execUploadRealisationPj?: typeof execUploadRealisationPj;
    _collectRealisationPj?: typeof _collectRealisationPj;
    execSaveRedactionPj?: typeof execSaveRedactionPj;
    _buildStepRedaction?: typeof _buildStepRedaction;
    _execTypeRapportChamp?: typeof _execTypeRapportChamp;
    execTypeRapportChange?: typeof execTypeRapportChange;
    _buildRedactionSubtabContent?: typeof _buildRedactionSubtabContent;
    _dossierDefaults?: typeof _dossierDefaults;
    _buildStepValidation?: typeof _buildStepValidation;
    _execSurTransmission?: typeof _execSurTransmission;
    _execAdressePrestataire?: typeof _execAdressePrestataire;
    _execCourrielTransmission?: typeof _execCourrielTransmission;
    _execPieceLien?: typeof _execPieceLien;
    execCourrielAjouterFichiers?: typeof execCourrielAjouterFichiers;
    _execTaille?: typeof _execTaille;
    _execCourrielFichiers?: typeof _execCourrielFichiers;
    execTransmettreRapport?: typeof execTransmettreRapport;
    _buildDossierFooter?: typeof _buildDossierFooter;
    execSwitchDossierStep?: typeof execSwitchDossierStep;
    _buildDossierTabContent?: typeof _buildDossierTabContent;
    _dossierOngletIntroduction?: typeof _dossierOngletIntroduction;
    _dossierOngletChecklists?: typeof _dossierOngletChecklists;
    _dossierOngletSynthese?: typeof _dossierOngletSynthese;
    _dossierOngletConstatations?: typeof _dossierOngletConstatations;
    _dossierOngletAnnexes?: typeof _dossierOngletAnnexes;
    execUploadDossierFile?: typeof execUploadDossierFile;
    execAddAnnexeBlock?: typeof execAddAnnexeBlock;
    execUploadAnnexeFile?: typeof execUploadAnnexeFile;
    execSubmitDossier?: typeof execSubmitDossier;
    _collectRealisationEquipe?: typeof _collectRealisationEquipe;
    _collectRealisationProgramme?: typeof _collectRealisationProgramme;
    execAddRealisationEquipeMember?: typeof execAddRealisationEquipeMember;
    execAddRealisationProgrammeLine?: typeof execAddRealisationProgrammeLine;
    execSaveRealisation?: typeof execSaveRealisation;
    execCloseRealisation?: typeof execCloseRealisation;
  }
}

window.execRenderExecution = execRenderExecution;
window._dossierStepLabel = _dossierStepLabel as (dossier: unknown) => string;
window._dossierStepOrder = _dossierStepOrder;
window._dossierStepState = _dossierStepState;
window.execOpenDossierSlider = execOpenDossierSlider;
window._renderDossierSliderContent = _renderDossierSliderContent;
window._buildDossierStepContent = _buildDossierStepContent;
window._buildStepNotification = _buildStepNotification;
window._buildStepRealisation = _buildStepRealisation;
window._execRealisationPjRow = _execRealisationPjRow;
window.execUploadRealisationPj = execUploadRealisationPj;
window._collectRealisationPj = _collectRealisationPj;
window.execSaveRedactionPj = execSaveRedactionPj;
window._buildStepRedaction = _buildStepRedaction;
window._execTypeRapportChamp = _execTypeRapportChamp;
window.execTypeRapportChange = execTypeRapportChange;
window._execIntituleRapport = _execIntituleRapport as (dossier: unknown, defaut: string) => string;
window._buildRedactionSubtabContent = _buildRedactionSubtabContent;
window._dossierDefaults = _dossierDefaults;
window._buildStepValidation = _buildStepValidation;
window._execSurTransmission = _execSurTransmission;
window._execAdressePrestataire = _execAdressePrestataire;
window._execCourrielTransmission = _execCourrielTransmission;
window._execPieceLien = _execPieceLien;
window.execCourrielAjouterFichiers = execCourrielAjouterFichiers;
window._execTaille = _execTaille;
window._execCourrielFichiers = _execCourrielFichiers;
window.execTransmettreRapport = execTransmettreRapport;
window._buildDossierFooter = _buildDossierFooter;
window.execSwitchDossierStep = execSwitchDossierStep;
window.execSwitchRedactionSubtab = execSwitchRedactionSubtab;
window._buildDossierTabContent = _buildDossierTabContent;
window._dossierOngletIntroduction = _dossierOngletIntroduction;
window._dossierOngletChecklists = _dossierOngletChecklists;
window._dossierOngletSynthese = _dossierOngletSynthese;
window._dossierOngletConstatations = _dossierOngletConstatations;
window._dossierOngletAnnexes = _dossierOngletAnnexes;
window.execUploadDossierFile = execUploadDossierFile;
window.execAddAnnexeBlock = execAddAnnexeBlock;
window.execUploadAnnexeFile = execUploadAnnexeFile;
window.execSubmitDossier = execSubmitDossier;
window._collectRealisationEquipe = _collectRealisationEquipe;
window._collectRealisationProgramme = _collectRealisationProgramme;
window.execAddRealisationEquipeMember = execAddRealisationEquipeMember;
window.execAddRealisationProgrammeLine = execAddRealisationProgrammeLine;
window.execSaveRealisation = execSaveRealisation;
window.execCloseRealisation = execCloseRealisation;
