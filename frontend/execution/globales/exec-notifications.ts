// OASIS — « Exécution de la Surveillance » (SURV) : le déclenchement et les
// notifications, publiés en globales (ADR-003, 5.c — n° 5.f.163).
//
// Il se construit vers `public/modules/execution/app/exec-notifications.js`,
// sous le nom que la page portait déjà, et se charge au même rang. Quatre
// modules derrière un seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `execRenderDeclenchement` | **oui**, `function` | `exec-app.js`, le rendu de la page |
// | `execOpenNotificationForm` | **oui**, `function` | `partage.ts` (`fiche.ts`), `surv`, `surv-documents` |
// | `_getFilteredInspecteurs` | **oui**, `function` | `exec-activites.js` |
// | `execSaveNotificationDraft`, `execSubmitNotificationForValidation`, `execSendExchangeMessage`, `execValidateAccord` | **oui**, `function` | `exec-processus.js` les **enveloppe** sur `window` : la pose du sas précède. Ce fichier ne les appelle pas lui-même — seuls des `onclick` le font |
// | `execEditNotification`, `execPreviewNotification`, `execPreviewNotificationFromForm`, `execOpenExchangeSlider` | **oui**, `function` | `exec-processus.js`, `exec-app.js`, `exec-activites.js` ; `surv` |
// | `execAccuserReception` | **oui**, posée comme fonction **anonyme** | `exec-app.js` ; `surv-prestataire`, `surv-coquille` — déclarée ici, elle porte son nom |
// | les vingt et une autres | **oui**, `function` | des `onclick` ; `surv`, `surv-fenetres` — ou personne hors de ce fichier |
//
// Aucun autre fichier de SURV ne déclare ni ne remplace ces noms (mesuré).
import {
  _renderTabANotifier, _renderTabBrouillons, _renderTabEnvoyes, _renderTabSoumis, execRenderDeclenchement,
} from '../notifications-liste';
import {
  _collectNotificationForm, _getFilteredInspecteurs, execAddEquipeMember, execAddProgrammeLine, execEditNotification, execOpenNotificationForm, execPreviewNotificationFromForm, execSaveNotificationDraft, execUpdatePrestataireFields,
} from '../notifications-formulaire';
import {
  _showValidatorPicker, execAccuserReception, execCancelNotification, execDeleteBrouillon, execPreviewNotification, execRejectNotification, execSendNotification, execSubmitBrouillon, execSubmitNotificationForValidation, execValidateNotification,
} from '../notifications-circuit';
import {
  execAddContactRow, execOpenExchangeSlider, execSaveContactChanges, execSendExchangeMessage, execShowContacts, execToggleEnvoiPanel, execValidateAccord, execValidateAccordRow,
} from '../notifications-echanges';

declare global {
  interface Window {
    execRenderDeclenchement?: typeof execRenderDeclenchement;
    _renderTabANotifier?: typeof _renderTabANotifier;
    _renderTabBrouillons?: typeof _renderTabBrouillons;
    _renderTabSoumis?: typeof _renderTabSoumis;
    _renderTabEnvoyes?: typeof _renderTabEnvoyes;
    execOpenNotificationForm?: typeof execOpenNotificationForm;
    _getFilteredInspecteurs?: typeof _getFilteredInspecteurs;
    execAddEquipeMember?: typeof execAddEquipeMember;
    execAddProgrammeLine?: typeof execAddProgrammeLine;
    execUpdatePrestataireFields?: typeof execUpdatePrestataireFields;
    _collectNotificationForm?: typeof _collectNotificationForm;
    execSaveNotificationDraft?: typeof execSaveNotificationDraft;
    execEditNotification?: typeof execEditNotification;
    execPreviewNotificationFromForm?: typeof execPreviewNotificationFromForm;
    execAccuserReception?: typeof execAccuserReception;
    execPreviewNotification?: typeof execPreviewNotification;
    execSubmitNotificationForValidation?: typeof execSubmitNotificationForValidation;
    execValidateNotification?: typeof execValidateNotification;
    execRejectNotification?: typeof execRejectNotification;
    execSendNotification?: typeof execSendNotification;
    execSubmitBrouillon?: typeof execSubmitBrouillon;
    _showValidatorPicker?: typeof _showValidatorPicker;
    execDeleteBrouillon?: typeof execDeleteBrouillon;
    execCancelNotification?: typeof execCancelNotification;
    execShowContacts?: typeof execShowContacts;
    execAddContactRow?: typeof execAddContactRow;
    execSaveContactChanges?: typeof execSaveContactChanges;
    execOpenExchangeSlider?: typeof execOpenExchangeSlider;
    execSendExchangeMessage?: typeof execSendExchangeMessage;
    execValidateAccord?: typeof execValidateAccord;
    execToggleEnvoiPanel?: typeof execToggleEnvoiPanel;
    execValidateAccordRow?: typeof execValidateAccordRow;
  }
}

window.execRenderDeclenchement = execRenderDeclenchement;
window._renderTabANotifier = _renderTabANotifier;
window._renderTabBrouillons = _renderTabBrouillons;
window._renderTabSoumis = _renderTabSoumis;
window._renderTabEnvoyes = _renderTabEnvoyes;
window.execOpenNotificationForm = execOpenNotificationForm;
window._getFilteredInspecteurs = _getFilteredInspecteurs;
window.execAddEquipeMember = execAddEquipeMember;
window.execAddProgrammeLine = execAddProgrammeLine;
window.execUpdatePrestataireFields = execUpdatePrestataireFields;
window._collectNotificationForm = _collectNotificationForm;
window.execSaveNotificationDraft = execSaveNotificationDraft;
window.execEditNotification = execEditNotification;
window.execPreviewNotificationFromForm = execPreviewNotificationFromForm;
window.execAccuserReception = execAccuserReception;
window.execPreviewNotification = execPreviewNotification;
window.execSubmitNotificationForValidation = execSubmitNotificationForValidation;
window.execValidateNotification = execValidateNotification;
window.execRejectNotification = execRejectNotification;
window.execSendNotification = execSendNotification;
window.execSubmitBrouillon = execSubmitBrouillon;
window._showValidatorPicker = _showValidatorPicker;
window.execDeleteBrouillon = execDeleteBrouillon;
window.execCancelNotification = execCancelNotification;
window.execShowContacts = execShowContacts;
window.execAddContactRow = execAddContactRow;
window.execSaveContactChanges = execSaveContactChanges;
window.execOpenExchangeSlider = execOpenExchangeSlider;
window.execSendExchangeMessage = execSendExchangeMessage;
window.execValidateAccord = execValidateAccord;
window.execToggleEnvoiPanel = execToggleEnvoiPanel;
window.execValidateAccordRow = execValidateAccordRow;
