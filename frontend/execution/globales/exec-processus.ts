// OASIS — « Exécution de la Surveillance » (SURV) : le processus d'une
// activité — le volet qui porte tout le circuit, du déclenchement à la
// transmission, les activités hors plan, l'historique et le statut d'une
// activité dans les listes — publié en globales (ADR-003, 5.c — n° 5.f.171).
//
// Il se construit vers `public/modules/execution/app/exec-processus.js`, sous
// le nom que la page portait déjà, et se charge au même rang. Sept modules
// derrière un seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | les quarante-neuf `function` du premier niveau | **oui** | des `onclick` ; `plans.ts`, `etats-rendu.ts` (`execOpenActiviteProcessus`, `execProcGroupeHorsPlan`) ; `partage.ts` (`execProcConfirmer`, `execProcRecharger`) ; `exec-app.js` (`execProcConfirmer`) ; `surv`, `surv-circuit`, `surv-pieces`, `surv-processus` |
// | les vingt-trois autres fonctions posées par `window.X = …` (`execProcGroupeHorsPlan` est aussi une `function`) | **oui** | des `onclick`, des `onchange`, des `oninput` ; `plans.ts`, `etats-rendu.ts`, `partage.ts` |
// | `execShowSlider`, `execSwitchSlider`, `_execFadeSliderContent`, `execCloseSlider` | **oui** — celles d'`exec-app.js`, **remplacées** | `exec-app.js`, `partage.ts` et tout écran du module : lues à l'appel |
// | `execSetLang`, `execSetTheme` | **oui** — celles d'`exec-app.js`, **enveloppées** | `exec-app.js` |
// | `_dossierStepState`, `execCloseRealisation`, `execSubmitDossier`, `execValidateRapport`, `execSendRapportValidated`, `execCloseDossier`, `execAmendRapport`, `execSaveNotificationDraft`, `execSubmitNotificationForValidation`, `execSendExchangeMessage`, `execValidateAccord` | **oui** — des sas chargés avant, **enveloppées** s'ils sont là | leurs `onclick` |
// | `EXEC_PROC` | **non** : un `let` du premier niveau, une globale lexicale | `activites-transmission.ts`, et `surv`, `surv-circuit`, `surv-pieces`, **par leur nom nu** — rendu lisible ici par un accesseur sur `window`, qui suit la valeur courante |
// | `execProcLigne` | **non** : un `const` du premier niveau | `notifications-echanges.ts`, **par son nom nu** — posé ici sur `window`, où ce nom le trouve |
// | `EXEC_PROC_DATES` | **non** : un `const` du premier niveau | les `onchange` des dates confirmées, **par son nom nu** — posé ici sur `window` |
// | les vingt autres `const` | **non** | personne hors de ce fichier (mesuré) : ils deviennent locaux |
//
// Aucun autre fichier de SURV ne déclare, ne remplace ni n'enveloppe les noms
// que ce fichier définit (mesuré) : les appels internes vont droit à la
// fonction.
//
// ── L'ordre du chargement ──
//
// L'ancien lisait sur `window`, **au moment où il se chargeait**, les
// fonctions qu'il enveloppe. Le sas les enveloppe au même rang, dans le même
// ordre : `installerVolet()` (le volet, l'état d'une étape du dossier, la
// langue et le thème), puis `installerActions()` (les actions du dossier et
// des notifications). Aucune des fonctions enveloppées n'est un nom que ce
// fichier définit : l'ordre des autres affectations n'y change rien.
import { EXEC_PROC, EXEC_PROC_DATES, execProcEtat, execProcFilHtml, execProcFilPrincipal, execProcLigne, execProcStatutActivite, execProcStatutBadge } from '../processus-etat';
import {
  _execFadeSliderContent, execCloseSlider, execProcAjusterPiedFormulaire, execProcAlignerPieds, execProcApresRendu, execProcColonneAccord,
  execProcEnAction, execProcEnregistrerAccord, execProcFixerVolet, execProcMarquerRejets, execProcOuvrirCommentaires, execProcPiedVolet,
  execProcPreserver, execProcRemonterSousOnglets, execProcRepartirActions, execProcSoignerTableRapports, execProcValiderDansTable, execShowSlider,
  execSwitchSlider, installerVolet,
} from '../processus-coiffe';
import {
  execOpenActiviteProcessus, execProcAfficher, execProcAller, execProcAppliquerLecture, execProcBasculerEdition, execProcCharger,
  execProcConsulter, execProcRecharger, execProcRetourListe,
} from '../processus-ouverture';
import {
  execProcActionsEtape, execProcAppliquerAttendus, execProcAttendusHtml, execProcBanniereRejet, execProcBlocValidation, execProcCleEtape,
  execProcEnteteEtape, execProcFicheAffichee, execProcInfoTransmission, execProcPanConfirmation, execProcPanNotification, execProcPanneau,
  execProcSousDefaut, execProcSousFaite, execProcSousFil,
} from '../processus-etapes';
import {
  execProcAction, execProcConfirmer, execProcDeclencher, execProcImprimerFiche, execProcRejeter, execProcRenvoyerSoumission,
  execProcSansConfirm, execProcValiderAccord, installerActions,
} from '../processus-actions';
import {
  execProcCreerHorsPlan, execProcHpBornerDates, execProcHpCocherPerimetre, execProcHpCocherSousActivite, execProcHpCocherTheme,
  execProcHpModeLibelle, execProcHpPerimetre, execProcHpPerimetreTexte, execProcHpPrestataires, execProcHpRemplir, execProcHpSecteurs,
  execProcHpTypeLibelle, execProcNouvelleActivite,
} from '../processus-hors-plan';
import {
  _execHpBoutonModifier, execArchiverHorsPlan, execProcGroupeHorsPlan, execProcHistorique, execProcHistoriqueEtapes, execProcNomActeur,
  execShowActiviteHistorique,
} from '../processus-historique';

declare global {
  interface Window {
    execProcEtat?: typeof execProcEtat;
    execProcFilHtml?: typeof execProcFilHtml;
    execProcFilPrincipal?: typeof execProcFilPrincipal;
    execProcColonneAccord?: typeof execProcColonneAccord;
    execProcEnregistrerAccord?: typeof execProcEnregistrerAccord;
    execProcAjusterPiedFormulaire?: typeof execProcAjusterPiedFormulaire;
    execProcPiedVolet?: typeof execProcPiedVolet;
    execProcValiderDansTable?: typeof execProcValiderDansTable;
    execProcSoignerTableRapports?: typeof execProcSoignerTableRapports;
    execProcOuvrirCommentaires?: typeof execProcOuvrirCommentaires;
    execProcRepartirActions?: typeof execProcRepartirActions;
    execProcRemonterSousOnglets?: typeof execProcRemonterSousOnglets;
    execProcMarquerRejets?: typeof execProcMarquerRejets;
    execProcFixerVolet?: typeof execProcFixerVolet;
    execProcAlignerPieds?: typeof execProcAlignerPieds;
    execProcApresRendu?: typeof execProcApresRendu;
    execProcPreserver?: typeof execProcPreserver;
    execProcEnAction?: typeof execProcEnAction;
    execProcCharger?: typeof execProcCharger;
    execOpenActiviteProcessus?: typeof execOpenActiviteProcessus;
    execProcRetourListe?: typeof execProcRetourListe;
    execProcAfficher?: typeof execProcAfficher;
    execProcAller?: typeof execProcAller;
    execProcPanneau?: typeof execProcPanneau;
    execProcFicheAffichee?: typeof execProcFicheAffichee;
    execProcSousFaite?: typeof execProcSousFaite;
    execProcSousDefaut?: typeof execProcSousDefaut;
    execProcSousFil?: typeof execProcSousFil;
    execProcConsulter?: typeof execProcConsulter;
    execProcInfoTransmission?: typeof execProcInfoTransmission;
    execProcBanniereRejet?: typeof execProcBanniereRejet;
    execProcBlocValidation?: typeof execProcBlocValidation;
    execProcAppliquerLecture?: typeof execProcAppliquerLecture;
    execProcBasculerEdition?: typeof execProcBasculerEdition;
    execProcActionsEtape?: typeof execProcActionsEtape;
    execProcPanNotification?: typeof execProcPanNotification;
    execProcPanConfirmation?: typeof execProcPanConfirmation;
    execProcEnteteEtape?: typeof execProcEnteteEtape;
    execProcCleEtape?: typeof execProcCleEtape;
    execProcAttendusHtml?: typeof execProcAttendusHtml;
    execProcAppliquerAttendus?: typeof execProcAppliquerAttendus;
    execProcSansConfirm?: typeof execProcSansConfirm;
    execProcDeclencher?: typeof execProcDeclencher;
    execProcAction?: typeof execProcAction;
    execProcRenvoyerSoumission?: typeof execProcRenvoyerSoumission;
    execProcImprimerFiche?: typeof execProcImprimerFiche;
    execProcRejeter?: typeof execProcRejeter;
    execProcValiderAccord?: typeof execProcValiderAccord;
    execProcNouvelleActivite?: typeof execProcNouvelleActivite;
    execProcHpBornerDates?: typeof execProcHpBornerDates;
    execProcHpRemplir?: typeof execProcHpRemplir;
    execProcHpCocherPerimetre?: typeof execProcHpCocherPerimetre;
    execProcHpSecteurs?: typeof execProcHpSecteurs;
    execProcHpPerimetre?: typeof execProcHpPerimetre;
    execProcHpCocherSousActivite?: typeof execProcHpCocherSousActivite;
    execProcHpCocherTheme?: typeof execProcHpCocherTheme;
    execProcHpPerimetreTexte?: typeof execProcHpPerimetreTexte;
    execProcHpPrestataires?: typeof execProcHpPrestataires;
    execProcHpTypeLibelle?: typeof execProcHpTypeLibelle;
    execProcHpModeLibelle?: typeof execProcHpModeLibelle;
    execProcCreerHorsPlan?: typeof execProcCreerHorsPlan;
    execProcStatutActivite?: typeof execProcStatutActivite;
    execProcNomActeur?: typeof execProcNomActeur;
    execProcHistoriqueEtapes?: typeof execProcHistoriqueEtapes;
    execProcHistorique?: typeof execProcHistorique;
    execShowActiviteHistorique?: typeof execShowActiviteHistorique;
    _execHpBoutonModifier?: typeof _execHpBoutonModifier;
    execArchiverHorsPlan?: typeof execArchiverHorsPlan;
    execProcLigne?: typeof execProcLigne;
    EXEC_PROC_DATES?: typeof EXEC_PROC_DATES;
  }
}

// Les quarante-neuf `function` du premier niveau : l'ancien les posait sur
// `window` avant toute instruction.
window.execProcEtat = execProcEtat;
window.execProcFilHtml = execProcFilHtml;
window.execProcFilPrincipal = execProcFilPrincipal;
window.execProcColonneAccord = execProcColonneAccord;
window.execProcAjusterPiedFormulaire = execProcAjusterPiedFormulaire;
window.execProcPiedVolet = execProcPiedVolet;
window.execProcValiderDansTable = execProcValiderDansTable;
window.execProcSoignerTableRapports = execProcSoignerTableRapports;
window.execProcOuvrirCommentaires = execProcOuvrirCommentaires;
window.execProcRepartirActions = execProcRepartirActions;
window.execProcRemonterSousOnglets = execProcRemonterSousOnglets;
window.execProcMarquerRejets = execProcMarquerRejets;
window.execProcFixerVolet = execProcFixerVolet;
window.execProcAlignerPieds = execProcAlignerPieds;
window.execProcApresRendu = execProcApresRendu;
window.execProcPreserver = execProcPreserver;
window.execProcEnAction = execProcEnAction;
window.execProcCharger = execProcCharger;
window.execOpenActiviteProcessus = execOpenActiviteProcessus;
window.execProcAfficher = execProcAfficher;
window.execProcRecharger = execProcRecharger;
window.execProcPanneau = execProcPanneau;
window.execProcFicheAffichee = execProcFicheAffichee;
window.execProcSousFaite = execProcSousFaite;
window.execProcSousDefaut = execProcSousDefaut;
window.execProcSousFil = execProcSousFil;
window.execProcInfoTransmission = execProcInfoTransmission;
window.execProcBanniereRejet = execProcBanniereRejet;
window.execProcBlocValidation = execProcBlocValidation;
window.execProcAppliquerLecture = execProcAppliquerLecture;
window.execProcActionsEtape = execProcActionsEtape;
window.execProcPanNotification = execProcPanNotification;
window.execProcPanConfirmation = execProcPanConfirmation;
window.execProcEnteteEtape = execProcEnteteEtape;
window.execProcCleEtape = execProcCleEtape;
window.execProcAttendusHtml = execProcAttendusHtml;
window.execProcAppliquerAttendus = execProcAppliquerAttendus;
window.execProcConfirmer = execProcConfirmer;
window.execProcSansConfirm = execProcSansConfirm;
window.execProcHpRemplir = execProcHpRemplir;
window.execProcHpCocherPerimetre = execProcHpCocherPerimetre;
window.execProcHpPerimetreTexte = execProcHpPerimetreTexte;
window.execProcHpTypeLibelle = execProcHpTypeLibelle;
window.execProcHpModeLibelle = execProcHpModeLibelle;
window.execProcStatutActivite = execProcStatutActivite;
window.execProcNomActeur = execProcNomActeur;
window.execProcHistoriqueEtapes = execProcHistoriqueEtapes;
window._execHpBoutonModifier = _execHpBoutonModifier;
window.execProcGroupeHorsPlan = execProcGroupeHorsPlan;

// Les trois globales lexicales que d'autres lisent par leur nom nu.
Object.defineProperty(window, 'EXEC_PROC', { configurable: true, get: () => EXEC_PROC });
window.execProcLigne = execProcLigne;
window.EXEC_PROC_DATES = EXEC_PROC_DATES;

// Puis, dans l'ordre de l'ancien : la composition du volet et ses enveloppes…
installerVolet();
window.execProcEnregistrerAccord = execProcEnregistrerAccord;
window.execProcRetourListe = execProcRetourListe;
window.execProcAller = execProcAller;
window.execProcConsulter = execProcConsulter;
window.execProcBasculerEdition = execProcBasculerEdition;
window.execProcDeclencher = execProcDeclencher;
window.execProcAction = execProcAction;
// … les enveloppes des actions du dossier et des notifications…
installerActions();
window.execProcRenvoyerSoumission = execProcRenvoyerSoumission;
window.execProcImprimerFiche = execProcImprimerFiche;
window.execProcRejeter = execProcRejeter;
window.execProcValiderAccord = execProcValiderAccord;
// … les activités hors plan, le statut, l'historique et l'archivage.
window.execProcNouvelleActivite = execProcNouvelleActivite;
window.execProcHpBornerDates = execProcHpBornerDates;
window.execProcHpSecteurs = execProcHpSecteurs;
window.execProcHpPerimetre = execProcHpPerimetre;
window.execProcHpCocherSousActivite = execProcHpCocherSousActivite;
window.execProcHpCocherTheme = execProcHpCocherTheme;
window.execProcHpPrestataires = execProcHpPrestataires;
window.execProcCreerHorsPlan = execProcCreerHorsPlan;
window.execProcStatutBadge = execProcStatutBadge;
window.execProcHistorique = execProcHistorique;
window.execShowActiviteHistorique = execShowActiviteHistorique;
window.execArchiverHorsPlan = execArchiverHorsPlan;
