// OASIS — « Exécution de la Surveillance » (SURV) : la coquille du module —
// l'état de l'écran, les aides que tout le module lit, le démarrage et le
// chargement des données, la navigation, la cloche, le volet latéral et la
// barre de filtres — publiée en globales (ADR-003, 5.c — n° 5.f.172).
//
// Il se construit vers `public/modules/execution/app/exec-app.js`, sous le nom
// que la page portait déjà, et se charge au même rang. Sept modules derrière
// un seul paquet : le fichier passait les 600 lignes. Ceux qui portent des
// gabarits sur plusieurs lignes gardent l'indentation de l'ancien, dont les
// blancs passent dans le HTML.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | les cinquante-six `function` du premier niveau | **oui** | tout le module : des `onclick`, des `onchange`, des `oninput` ; les autres paquets de SURV par `partage.ts`, `partage-processus.ts` et `partage-tableau.ts` ; `exec-boot.js`, `exec-adapters.js` et la page (`execLoadData`, `execRenderApp`, `execNavigateTo`, `execUpdateNotifBadge`) ; les suites `surv*` |
// | `initExecutionModule`, `execArchiverPlan`, `execRetourVolet`, posées par `window.X = …` | **oui** | des `onclick` (`execArchiverPlan`, `execRetourVolet`) ; personne pour `initExecutionModule`, que la page ne lance plus |
// | `EXEC_STATE` | **non** : un `const` du premier niveau, une globale lexicale — `exec-adapters.js` le publiait ensuite sur `window` | trente-quatre fichiers et les `onchange` des barres de filtres, **par son nom nu** — posé ici sur `window`, où ce nom le trouve, dès ce rang |
// | `EXEC_MODULE_API` | **non** : un `const` du premier niveau | `exec-boot.js`, `exec-adapters.js`, `partage.ts`, **par son nom nu** — posé ici sur `window` |
// | `EXEC_ICONS` | **non** : un `const` du premier niveau | `partage.ts`, **par son nom nu** — posé ici sur `window` |
// | `EXEC_NAV`, `EXEC_NAV_PRESTATAIRE`, `EXEC_CONSTA_ATTENTES` | **non** | personne à l'exécution (mesuré) — la suite `surv` lit les deux tables dans la source : ils deviennent locaux |
//
// ── Les noms que d'autres remplacent ──
//
// | Nom | Remplacé par | Les appels internes |
// |---|---|---|
// | `execShowSlider`, `execSwitchSlider`, `_execFadeSliderContent`, `execCloseSlider` | le processus d'une activité (`installerVolet()`), qui garde les nôtres pour les rappeler | lus sur `window` au moment de l'appel |
// | `execSetLang`, `execSetTheme` | le processus d'une activité, qui les enveloppe | aucun : seuls des `onclick` les appellent |
// | `execNavigateTo` | la page, qui l'enveloppe une fois le module monté | lu sur `window` au moment de l'appel |
//
// Aucun autre nom de ce fichier n'est déclaré, remplacé ni enveloppé ailleurs
// (mesuré, suites comprises) : les appels internes vont droit à la fonction.
//
// ── L'ordre du chargement ──
//
// L'ancien ne faisait rien d'autre, en se chargeant, que lire
// `localStorage` pour l'état replié de la barre. Le sas le fait au même rang,
// en posant l'état.
import { EXEC_ICONS, EXEC_MODULE_API, EXEC_STATE } from '../app-etat';
import {
  _daysUntil, _daysUntilBadge, _esc, _escAttr, _execAdministreParc, _execCanContribute, _execCanValidate, _execCriticiteDelai,
  _execCriticiteOptions, _execDl, _execGouverneModule, _execGraviteBadge, _execIsAAC, _execIsAdmin, _execIsPrestataire, _execNorm,
  _execPortePrestataire, _execPrestatairesDuCompte, _execStatusBadge, _execStatusColor, _execTypeCasOptions, _formatDate,
  _formatDatetime, _userM3Role,
} from '../app-aides';
import {
  _buildPlansArchivesFromPlanif, _buildPlansValidesFromPlanif, _execHydrateUser, _execRacinePlan, execArchiverPlan, execLoadData,
  execNotifDeActivite, execRacineActivite, execRefreshDynamic, initExecutionModule,
} from '../app-donnees';
import {
  _pesSearchInput, execNavigateTo, execRenderApp, execRenderPage, execRenderPrestataireNotifications, execResetFilters, execSetLang,
  execSetTheme, execToggleMobileSidebar, execToggleSidebar, execUpdateNavUI,
} from '../app-coquille';
import { _execAlertesEtapesConstatation, _getNotifAlerts, execToggleNotifPanel, execUpdateNotifBadge } from '../app-cloche';
import {
  _execFadeSliderContent, _execToast, execArmerRetour, execCloseSlider, execPrendreRetour, execRetourVolet, execShowSlider,
  execSwitchSlider,
} from '../app-volet';
import { _execFormSection, _execRenderFilterBar } from '../app-filtres';

declare global {
  interface Window {
    EXEC_MODULE_API?: typeof EXEC_MODULE_API;
    EXEC_ICONS?: typeof EXEC_ICONS;
    _execStatusColor?: typeof _execStatusColor;
    _userM3Role?: typeof _userM3Role;
    _execPrestatairesDuCompte?: typeof _execPrestatairesDuCompte;
    initExecutionModule?: typeof initExecutionModule;
    _execHydrateUser?: typeof _execHydrateUser;
    _buildPlansValidesFromPlanif?: typeof _buildPlansValidesFromPlanif;
    _execRacinePlan?: typeof _execRacinePlan;
    _buildPlansArchivesFromPlanif?: typeof _buildPlansArchivesFromPlanif;
    execArchiverPlan?: typeof execArchiverPlan;
    execUpdateNavUI?: typeof execUpdateNavUI;
    execToggleSidebar?: typeof execToggleSidebar;
    execToggleMobileSidebar?: typeof execToggleMobileSidebar;
    execResetFilters?: typeof execResetFilters;
    execRenderApp?: typeof execRenderApp;
    execRenderPrestataireNotifications?: typeof execRenderPrestataireNotifications;
    _getNotifAlerts?: typeof _getNotifAlerts;
    _execAlertesEtapesConstatation?: typeof _execAlertesEtapesConstatation;
    execUpdateNotifBadge?: typeof execUpdateNotifBadge;
    execToggleNotifPanel?: typeof execToggleNotifPanel;
    execRetourVolet?: typeof execRetourVolet;
  }
}

// ── Les trois `const` lus par leur nom nu ──
window.EXEC_MODULE_API = EXEC_MODULE_API;
window.EXEC_STATE = EXEC_STATE;
window.EXEC_ICONS = EXEC_ICONS;

// ── Les aides ──
window._esc = _esc;
window._escAttr = _escAttr;
window._execDl = _execDl;
window._execNorm = _execNorm;
window._execCriticiteOptions = _execCriticiteOptions;
window._execCriticiteDelai = _execCriticiteDelai;
window._execTypeCasOptions = _execTypeCasOptions;
window._execStatusColor = _execStatusColor;
window._execStatusBadge = _execStatusBadge;
window._execGraviteBadge = _execGraviteBadge;
window._formatDate = _formatDate;
window._formatDatetime = _formatDatetime;
window._daysUntil = _daysUntil;
window._daysUntilBadge = _daysUntilBadge;
window._userM3Role = _userM3Role;
window._execCanValidate = _execCanValidate;
window._execCanContribute = _execCanContribute;
window._execGouverneModule = _execGouverneModule;
window._execAdministreParc = _execAdministreParc;
window._execIsAdmin = _execIsAdmin;
window._execIsPrestataire = _execIsPrestataire;
window._execPrestatairesDuCompte = _execPrestatairesDuCompte;
window._execPortePrestataire = _execPortePrestataire;
window._execIsAAC = _execIsAAC;

// ── Le démarrage et les données ──
window.initExecutionModule = initExecutionModule;
window._execHydrateUser = _execHydrateUser;
window.execLoadData = execLoadData;
window.execRacineActivite = execRacineActivite;
window.execNotifDeActivite = execNotifDeActivite;
window.execRefreshDynamic = execRefreshDynamic;
window._buildPlansValidesFromPlanif = _buildPlansValidesFromPlanif;
window._execRacinePlan = _execRacinePlan;
window._buildPlansArchivesFromPlanif = _buildPlansArchivesFromPlanif;
window.execArchiverPlan = execArchiverPlan;

// ── La navigation et la coquille ──
window.execNavigateTo = execNavigateTo;
window.execUpdateNavUI = execUpdateNavUI;
window.execSetTheme = execSetTheme;
window.execSetLang = execSetLang;
window.execToggleSidebar = execToggleSidebar;
window.execToggleMobileSidebar = execToggleMobileSidebar;
window._pesSearchInput = _pesSearchInput;
window.execResetFilters = execResetFilters;
window.execRenderApp = execRenderApp;
window.execRenderPage = execRenderPage;
window.execRenderPrestataireNotifications = execRenderPrestataireNotifications;

// ── La cloche ──
window._getNotifAlerts = _getNotifAlerts;
window._execAlertesEtapesConstatation = _execAlertesEtapesConstatation;
window.execUpdateNotifBadge = execUpdateNotifBadge;
window.execToggleNotifPanel = execToggleNotifPanel;

// ── Le volet ──
window._execFadeSliderContent = _execFadeSliderContent;
window._execToast = _execToast;
window.execShowSlider = execShowSlider;
window.execArmerRetour = execArmerRetour;
window.execPrendreRetour = execPrendreRetour;
window.execRetourVolet = execRetourVolet;
window.execCloseSlider = execCloseSlider;
window.execSwitchSlider = execSwitchSlider;

// ── La barre de filtres ──
window._execRenderFilterBar = _execRenderFilterBar;
window._execFormSection = _execFormSection;
