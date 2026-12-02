// OASIS — « Exécution de la Surveillance » (SURV) : l'écran des constatations —
// la liste et ses trois sous-menus, l'export, le suivi terrain, et la
// constatation hors activités, son formulaire, son circuit et ses décisions —
// publié en globales (ADR-003, 5.c — n° 5.f.170).
//
// Il se construit vers `public/modules/execution/app/exec-constatations.js`,
// sous le nom que la page portait déjà, et se charge au même rang. Neuf
// modules derrière un seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | les soixante fonctions | **oui**, `function` du premier niveau | des `onclick`, des `onchange`, des `oninput` ; `exec-app.js` (`execRenderConstatations`) ; `partage.ts` (`_execCommentModal`, lu par le suivi du PAC) ; `partage-tableau.ts` (`execOpenConstatationDirecteSlider`) ; `surv`, `surv-constatations`, `surv-coquille` |
// | `execTerrainBasculer`, `execCdConsulter` | **oui**, posées comme fonctions **anonymes** | des `onclick` ; `surv` — déclarées ici, elles portent leur nom |
// | `EXEC_CD`, `EXEC_CD_COM` | **non** : des `let` du premier niveau, des globales lexicales | la suite `surv`, **par leur nom nu** — rendus lisibles ici par un accesseur sur `window`, qui suit la valeur courante |
// | `EXEC_CD_ETAPES`, `EXEC_CD_TRANSMISES`, `execCdVersions`, `execCdVersionCourante` | **non** : des `const` du premier niveau | personne hors de ce fichier (mesuré) : ils deviennent locaux |
//
// Aucun autre fichier de SURV ne déclare, ne remplace ni n'enveloppe ces noms
// (mesuré) : les appels internes vont droit à la fonction.
import { _execApplyConstaFilters, _execConstaTerrain, _execRenderConstaList, _execRenderConstaRows, _execRenderConstaSuivi, execRenderConstatations } from '../constatations-liste';
import { _execBoutonsExport, _execConstatationsExportees, _execFiltresLisibles, _execTitreSousMenu, execExporterConstatationsPdf, execExporterConstatationsXlsx } from '../constatations-export';
import { _execRenderConstaTerrain, _execTerrainDetailHtml, _execTerrainLignes, execTerrainBasculer } from '../constatations-terrain';
import { _execCdInstantane, _execCdRetirerCroix, _execCdTitre, execCdAddRef, execCdCalcDateDue, execCdFilHtml, execCdOnPrestataireChange, execCdOnSecteurChange, execCdUpdateExigences, execCdUploadProof, execOpenConstatationDirecteForm, execOpenConstatationDirecteFormById, execSaveConstatationDirecte, execSubmitConstatationDirecteForValidation } from '../constatations-formulaire';
import { _execCdCourante, _execCdDecisions, _execCdHistoriqueHtml, _execCdJournaliser, _execCdTransmise, execCdEtapeDefaut, execCdEtat, execCdOuvertes } from '../constatations-etat';
import { _execCourrielConstatation, execCdConsulter, execOpenConstatationDirecteSlider, execTransmettreConstatation, execValidateConstatationDirecte } from '../constatations-volet';
import { _execCdMotifHtml, execCdAjouterCommentaire, execCdBasculerCommentaires, execCdBasculerVersion, execCdCibles, execCdCommentaireChamp, execCdCommentairesHtml, execCdEnregistrerCommentaires, execCdLibelleCible, execCdMotifDepuisCommentaires, execCdPeutCommenter, execCdQuand, execCdRedessinerCommentaires, execCdRetirerCommentaire } from '../constatations-commentaires';
import { _execCommentModal, _execConfirmModal, execCdDecisionModal, execRejeterConstatationModal, execRenvoyerConstatationModal } from '../constatations-decisions';
import { EXEC_CD, EXEC_CD_COM } from '../constatations-etat';
import type { CommentairesCd, ConsultationCd } from '../constatations-types';

declare global {
  interface Window {
    execRenderConstatations?: typeof execRenderConstatations;
    _execConstaTerrain?: typeof _execConstaTerrain;
    _execApplyConstaFilters?: typeof _execApplyConstaFilters;
    _execRenderConstaRows?: typeof _execRenderConstaRows;
    _execRenderConstaList?: typeof _execRenderConstaList;
    _execRenderConstaSuivi?: typeof _execRenderConstaSuivi;
    _execBoutonsExport?: typeof _execBoutonsExport;
    _execFiltresLisibles?: typeof _execFiltresLisibles;
    _execTitreSousMenu?: typeof _execTitreSousMenu;
    _execConstatationsExportees?: typeof _execConstatationsExportees;
    execExporterConstatationsXlsx?: typeof execExporterConstatationsXlsx;
    execExporterConstatationsPdf?: typeof execExporterConstatationsPdf;
    _execRenderConstaTerrain?: typeof _execRenderConstaTerrain;
    _execTerrainLignes?: typeof _execTerrainLignes;
    execTerrainBasculer?: typeof execTerrainBasculer;
    _execTerrainDetailHtml?: typeof _execTerrainDetailHtml;
    execOpenConstatationDirecteFormById?: typeof execOpenConstatationDirecteFormById;
    execCdOnPrestataireChange?: typeof execCdOnPrestataireChange;
    execCdOnSecteurChange?: typeof execCdOnSecteurChange;
    execCdUpdateExigences?: typeof execCdUpdateExigences;
    execCdAddRef?: typeof execCdAddRef;
    _execCdTransmise?: typeof _execCdTransmise;
    execCdEtat?: typeof execCdEtat;
    execCdOuvertes?: typeof execCdOuvertes;
    execCdEtapeDefaut?: typeof execCdEtapeDefaut;
    execCdConsulter?: typeof execCdConsulter;
    _execCdDecisions?: typeof _execCdDecisions;
    _execCdJournaliser?: typeof _execCdJournaliser;
    _execCdHistoriqueHtml?: typeof _execCdHistoriqueHtml;
    execCdCibles?: typeof execCdCibles;
    execCdLibelleCible?: typeof execCdLibelleCible;
    execCdQuand?: typeof execCdQuand;
    execCdCommentairesHtml?: typeof execCdCommentairesHtml;
    execCdBasculerCommentaires?: typeof execCdBasculerCommentaires;
    execCdBasculerVersion?: typeof execCdBasculerVersion;
    execCdAjouterCommentaire?: typeof execCdAjouterCommentaire;
    execCdRetirerCommentaire?: typeof execCdRetirerCommentaire;
    execCdCommentaireChamp?: typeof execCdCommentaireChamp;
    execCdRedessinerCommentaires?: typeof execCdRedessinerCommentaires;
    execCdPeutCommenter?: typeof execCdPeutCommenter;
    execCdEnregistrerCommentaires?: typeof execCdEnregistrerCommentaires;
    execCdMotifDepuisCommentaires?: typeof execCdMotifDepuisCommentaires;
    _execCdMotifHtml?: typeof _execCdMotifHtml;
    _execCdCourante?: typeof _execCdCourante;
    _execCdInstantane?: typeof _execCdInstantane;
    execCdFilHtml?: typeof execCdFilHtml;
    _execCdTitre?: typeof _execCdTitre;
    _execCdRetirerCroix?: typeof _execCdRetirerCroix;
    execOpenConstatationDirecteForm?: typeof execOpenConstatationDirecteForm;
    execCdCalcDateDue?: typeof execCdCalcDateDue;
    execCdUploadProof?: typeof execCdUploadProof;
    execSaveConstatationDirecte?: typeof execSaveConstatationDirecte;
    execSubmitConstatationDirecteForValidation?: typeof execSubmitConstatationDirecteForValidation;
    _execCourrielConstatation?: typeof _execCourrielConstatation;
    execTransmettreConstatation?: typeof execTransmettreConstatation;
    execValidateConstatationDirecte?: typeof execValidateConstatationDirecte;
    execCdDecisionModal?: typeof execCdDecisionModal;
    _execConfirmModal?: typeof _execConfirmModal;
    execRenvoyerConstatationModal?: typeof execRenvoyerConstatationModal;
    execRejeterConstatationModal?: typeof execRejeterConstatationModal;
    EXEC_CD?: ConsultationCd;
    EXEC_CD_COM?: CommentairesCd;
    // `_execCommentModal` est déclaré par `partage.ts`, et
    // `execOpenConstatationDirecteSlider` par `partage-tableau.ts`, sous la
    // même forme.
  }
}

// Les `function` du premier niveau : sur `window` dès le chargement.
window.execRenderConstatations = execRenderConstatations;
window._execConstaTerrain = _execConstaTerrain;
window._execApplyConstaFilters = _execApplyConstaFilters;
window._execRenderConstaRows = _execRenderConstaRows;
window._execRenderConstaList = _execRenderConstaList;
window._execRenderConstaSuivi = _execRenderConstaSuivi;
window._execBoutonsExport = _execBoutonsExport;
window._execFiltresLisibles = _execFiltresLisibles;
window._execTitreSousMenu = _execTitreSousMenu;
window._execConstatationsExportees = _execConstatationsExportees;
window.execExporterConstatationsXlsx = execExporterConstatationsXlsx;
window.execExporterConstatationsPdf = execExporterConstatationsPdf;
window._execRenderConstaTerrain = _execRenderConstaTerrain;
window._execTerrainLignes = _execTerrainLignes;
window._execTerrainDetailHtml = _execTerrainDetailHtml;
window.execOpenConstatationDirecteFormById = execOpenConstatationDirecteFormById;
window.execCdOnPrestataireChange = execCdOnPrestataireChange;
window.execCdOnSecteurChange = execCdOnSecteurChange;
window.execCdUpdateExigences = execCdUpdateExigences;
window.execCdAddRef = execCdAddRef;
window._execCdTransmise = _execCdTransmise;
window.execCdEtat = execCdEtat;
window.execCdOuvertes = execCdOuvertes;
window.execCdEtapeDefaut = execCdEtapeDefaut;
window._execCdDecisions = _execCdDecisions;
window._execCdJournaliser = _execCdJournaliser;
window._execCdHistoriqueHtml = _execCdHistoriqueHtml;
window.execCdCibles = execCdCibles;
window.execCdLibelleCible = execCdLibelleCible;
window.execCdQuand = execCdQuand;
window.execCdCommentairesHtml = execCdCommentairesHtml;
window.execCdBasculerCommentaires = execCdBasculerCommentaires;
window.execCdBasculerVersion = execCdBasculerVersion;
window.execCdAjouterCommentaire = execCdAjouterCommentaire;
window.execCdRetirerCommentaire = execCdRetirerCommentaire;
window.execCdCommentaireChamp = execCdCommentaireChamp;
window.execCdRedessinerCommentaires = execCdRedessinerCommentaires;
window.execCdPeutCommenter = execCdPeutCommenter;
window.execCdEnregistrerCommentaires = execCdEnregistrerCommentaires;
window.execCdMotifDepuisCommentaires = execCdMotifDepuisCommentaires;
window._execCdMotifHtml = _execCdMotifHtml;
window._execCdCourante = _execCdCourante;
window._execCdInstantane = _execCdInstantane;
window.execCdFilHtml = execCdFilHtml;
window._execCdTitre = _execCdTitre;
window._execCdRetirerCroix = _execCdRetirerCroix;
window.execOpenConstatationDirecteForm = execOpenConstatationDirecteForm;
window.execCdCalcDateDue = execCdCalcDateDue;
window.execCdUploadProof = execCdUploadProof;
window.execSaveConstatationDirecte = execSaveConstatationDirecte;
window.execSubmitConstatationDirecteForValidation = execSubmitConstatationDirecteForValidation;
window.execOpenConstatationDirecteSlider = execOpenConstatationDirecteSlider;
window._execCourrielConstatation = _execCourrielConstatation;
window.execTransmettreConstatation = execTransmettreConstatation;
window.execValidateConstatationDirecte = execValidateConstatationDirecte;
window._execCommentModal = _execCommentModal;
window.execCdDecisionModal = execCdDecisionModal;
window._execConfirmModal = _execConfirmModal;
window.execRenvoyerConstatationModal = execRenvoyerConstatationModal;
window.execRejeterConstatationModal = execRejeterConstatationModal;

// Les deux globales lexicales que la suite `surv` lit par leur nom nu : un
// accesseur, qui rend la valeur courante du module.
Object.defineProperty(window, 'EXEC_CD', { configurable: true, get: () => EXEC_CD });
Object.defineProperty(window, 'EXEC_CD_COM', { configurable: true, get: () => EXEC_CD_COM });

// Les fonctions que l'ancien posait sur `window` en cours de chargement.
window.execTerrainBasculer = execTerrainBasculer;
window.execCdConsulter = execCdConsulter;
