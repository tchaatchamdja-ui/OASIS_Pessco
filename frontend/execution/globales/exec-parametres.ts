// OASIS — « Exécution de la Surveillance » (SURV) : les paramètres du module —
// la page et ses sous-menus, l'équipe d'audit, les niveaux de constatation et
// les types de cas, les checklists, leurs items et leurs sous-thèmes —,
// publiés en globales (ADR-003, 5.c — n° 5.f.166).
//
// Il se construit vers `public/modules/execution/app/exec-parametres.js`, sous
// le nom que la page portait déjà, et se charge au même rang. Cinq modules
// derrière un seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | `execOpenRoleEquipeModal`, `execSaveRoleEquipe`, `execDeleteRoleEquipe` | **oui**, posées comme fonctions **anonymes** | des `onclick` ; `surv` — déclarées ici, elles portent leur nom |
// | `execRenderParametres`, `execChargerRolesEquipe`, `execRefreshChecklists` | **oui**, `function` | `exec-app.js` ; `execRefreshChecklists` aussi par `partage.ts` (n° 5.f.162) |
// | `_execRolesEquipe` | **oui**, `function` | `exec-activites.js` ; `partage.ts` (n° 5.f.157) |
// | `execRenderRolesEquipeTab` | **oui**, `function` | `exec-etats.js` |
// | `execApplyCriticiteDelai` | **oui**, `function` | des `onchange` écrits par `exec-constatations.js` et `constatation.ts` |
// | `_clRefreshSecteurs`, `_clRefreshSousActivites` | **oui**, `function` | des `onchange`, et `_clCocherPortee`, qui les appelle **par leur nom, sur `window`** |
// | les autres | **oui**, `function` | des `onclick`, des `onchange`, des `oninput` ; `surv`, `surv-parametres` ; sinon personne hors de ce fichier |
//
// `EXEC_ROLES_EQUIPE_DEFAUT` et `EXEC_CL_RECHERCHE` étaient un `const` et un
// `let` du premier niveau, des globales lexicales que personne d'autre ne
// lisait (mesuré) : ils deviennent locaux. Aucun autre fichier de SURV ne
// déclare, ne remplace ni n'enveloppe ces noms (mesuré). Les deux noms que
// `partage.ts` déclare déjà sur `window` gardent sa déclaration.
import {
  _execRolesEquipe, execBasculerBarreParam, execChargerRolesEquipe, execDeleteRoleEquipe, execOpenRoleEquipeModal,
  execRenderParametres, execRenderRolesEquipeTab, execSaveRoleEquipe,
} from '../parametres-page';
import {
  execApplyCriticiteDelai, execDeleteCriticite, execDeleteTypeCas, execOpenCriticiteModal, execOpenTypeCasModal,
  execRefreshReferentielsConstatation, execRenderConstatationsTab, execSaveCriticite, execSaveTypeCas,
} from '../parametres-constatations';
import {
  _clBoutonsPortee, _clCocherPortee, _clRefreshSecteurs, _clRefreshSousActivites, _execClLigne, _execCl_data,
  execClRechercher, execDeleteChecklist, execDeleteStatut, execOpenChecklistModal, execOpenStatutModal,
  execOpenStatutsManager, execRefreshChecklists, execRenderChecklistsTab, execSaveChecklist, execSaveStatut,
} from '../parametres-checklists';
import {
  _execCliAutosave, _execCliExigencesForChecklist, _execCliParseReglement, _execCliRefRegFilter, _execCliRefRegSave,
  _execCliRefReglementCell, _execCliRenderRows, _execCliRowThemeChanged, execAddChecklistRow, execChecklistExportXlsx,
  execChecklistImportXlsx, execCloseChecklistEditor, execDeleteChecklistItemInline, execOpenChecklistEditor,
  execOpenRefReglementPicker,
} from '../parametres-items';
import {
  execDeleteSousTheme, execOpenSousThemeModal, execOpenSousThemesManager, execSaveSousTheme, execSousThemesExportXlsx,
  execSousThemesImportXlsx,
} from '../parametres-sous-themes';

declare global {
  interface Window {
    execRenderParametres?: typeof execRenderParametres;
    execBasculerBarreParam?: typeof execBasculerBarreParam;
    execRenderRolesEquipeTab?: typeof execRenderRolesEquipeTab;
    execOpenRoleEquipeModal?: typeof execOpenRoleEquipeModal;
    execSaveRoleEquipe?: typeof execSaveRoleEquipe;
    execDeleteRoleEquipe?: typeof execDeleteRoleEquipe;
    execChargerRolesEquipe?: typeof execChargerRolesEquipe;
    execRenderConstatationsTab?: typeof execRenderConstatationsTab;
    _execCl_data?: typeof _execCl_data;
    _execClLigne?: typeof _execClLigne;
    execRenderChecklistsTab?: typeof execRenderChecklistsTab;
    execClRechercher?: typeof execClRechercher;
    _clBoutonsPortee?: typeof _clBoutonsPortee;
    _clCocherPortee?: typeof _clCocherPortee;
    execOpenChecklistModal?: typeof execOpenChecklistModal;
    _clRefreshSecteurs?: typeof _clRefreshSecteurs;
    _clRefreshSousActivites?: typeof _clRefreshSousActivites;
    execSaveChecklist?: typeof execSaveChecklist;
    execDeleteChecklist?: typeof execDeleteChecklist;
    execOpenStatutsManager?: typeof execOpenStatutsManager;
    execOpenStatutModal?: typeof execOpenStatutModal;
    execSaveStatut?: typeof execSaveStatut;
    execDeleteStatut?: typeof execDeleteStatut;
    execOpenChecklistEditor?: typeof execOpenChecklistEditor;
    execCloseChecklistEditor?: typeof execCloseChecklistEditor;
    _execCliRenderRows?: typeof _execCliRenderRows;
    execChecklistExportXlsx?: typeof execChecklistExportXlsx;
    execChecklistImportXlsx?: typeof execChecklistImportXlsx;
    _execCliParseReglement?: typeof _execCliParseReglement;
    _execCliExigencesForChecklist?: typeof _execCliExigencesForChecklist;
    _execCliRefReglementCell?: typeof _execCliRefReglementCell;
    execOpenRefReglementPicker?: typeof execOpenRefReglementPicker;
    _execCliRefRegFilter?: typeof _execCliRefRegFilter;
    _execCliRefRegSave?: typeof _execCliRefRegSave;
    execAddChecklistRow?: typeof execAddChecklistRow;
    execDeleteChecklistItemInline?: typeof execDeleteChecklistItemInline;
    _execCliRowThemeChanged?: typeof _execCliRowThemeChanged;
    _execCliAutosave?: typeof _execCliAutosave;
    execOpenSousThemesManager?: typeof execOpenSousThemesManager;
    execSousThemesExportXlsx?: typeof execSousThemesExportXlsx;
    execSousThemesImportXlsx?: typeof execSousThemesImportXlsx;
    execOpenSousThemeModal?: typeof execOpenSousThemeModal;
    execSaveSousTheme?: typeof execSaveSousTheme;
    execDeleteSousTheme?: typeof execDeleteSousTheme;
    execRefreshReferentielsConstatation?: typeof execRefreshReferentielsConstatation;
    execOpenCriticiteModal?: typeof execOpenCriticiteModal;
    execSaveCriticite?: typeof execSaveCriticite;
    execDeleteCriticite?: typeof execDeleteCriticite;
    execOpenTypeCasModal?: typeof execOpenTypeCasModal;
    execSaveTypeCas?: typeof execSaveTypeCas;
    execDeleteTypeCas?: typeof execDeleteTypeCas;
    execApplyCriticiteDelai?: typeof execApplyCriticiteDelai;
  }
}

window.execRenderParametres = execRenderParametres;
window.execBasculerBarreParam = execBasculerBarreParam;
window._execRolesEquipe = _execRolesEquipe;
window.execRenderRolesEquipeTab = execRenderRolesEquipeTab;
window.execOpenRoleEquipeModal = execOpenRoleEquipeModal;
window.execSaveRoleEquipe = execSaveRoleEquipe;
window.execDeleteRoleEquipe = execDeleteRoleEquipe;
window.execChargerRolesEquipe = execChargerRolesEquipe;
window.execRenderConstatationsTab = execRenderConstatationsTab;
window._execCl_data = _execCl_data;
window._execClLigne = _execClLigne;
window.execRenderChecklistsTab = execRenderChecklistsTab;
window.execClRechercher = execClRechercher;
window._clBoutonsPortee = _clBoutonsPortee;
window._clCocherPortee = _clCocherPortee;
window.execOpenChecklistModal = execOpenChecklistModal;
window._clRefreshSecteurs = _clRefreshSecteurs;
window._clRefreshSousActivites = _clRefreshSousActivites;
window.execSaveChecklist = execSaveChecklist;
window.execDeleteChecklist = execDeleteChecklist;
window.execOpenStatutsManager = execOpenStatutsManager;
window.execOpenStatutModal = execOpenStatutModal;
window.execSaveStatut = execSaveStatut;
window.execDeleteStatut = execDeleteStatut;
window.execOpenChecklistEditor = execOpenChecklistEditor;
window.execCloseChecklistEditor = execCloseChecklistEditor;
window._execCliRenderRows = _execCliRenderRows;
window.execChecklistExportXlsx = execChecklistExportXlsx;
window.execChecklistImportXlsx = execChecklistImportXlsx;
window._execCliParseReglement = _execCliParseReglement;
window._execCliExigencesForChecklist = _execCliExigencesForChecklist;
window._execCliRefReglementCell = _execCliRefReglementCell;
window.execOpenRefReglementPicker = execOpenRefReglementPicker;
window._execCliRefRegFilter = _execCliRefRegFilter;
window._execCliRefRegSave = _execCliRefRegSave;
window.execAddChecklistRow = execAddChecklistRow;
window.execDeleteChecklistItemInline = execDeleteChecklistItemInline;
window._execCliRowThemeChanged = _execCliRowThemeChanged;
window._execCliAutosave = _execCliAutosave;
window.execOpenSousThemesManager = execOpenSousThemesManager;
window.execSousThemesExportXlsx = execSousThemesExportXlsx;
window.execSousThemesImportXlsx = execSousThemesImportXlsx;
window.execOpenSousThemeModal = execOpenSousThemeModal;
window.execSaveSousTheme = execSaveSousTheme;
window.execDeleteSousTheme = execDeleteSousTheme;
window.execRefreshReferentielsConstatation = execRefreshReferentielsConstatation;
window.execRefreshChecklists = execRefreshChecklists;
window.execOpenCriticiteModal = execOpenCriticiteModal;
window.execSaveCriticite = execSaveCriticite;
window.execDeleteCriticite = execDeleteCriticite;
window.execOpenTypeCasModal = execOpenTypeCasModal;
window.execSaveTypeCas = execSaveTypeCas;
window.execDeleteTypeCas = execDeleteTypeCas;
window.execApplyCriticiteDelai = execApplyCriticiteDelai;
