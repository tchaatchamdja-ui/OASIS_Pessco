// OASIS — « Exécution de la Surveillance » (SURV) : le tableau de bord — ses
// cartes, la situation générale, le calendrier des activités — et le formulaire
// des statistiques, sa chronologie et ses indicateurs, publiés en globales
// (ADR-003, 5.c — n° 5.f.169).
//
// Il se construit vers `public/modules/execution/app/exec-dashboard.js`, sous
// le nom que la page portait déjà, et se charge au même rang. Six modules
// derrière un seul paquet : le fichier passait les 600 lignes.
//
// ── La surface, mesurée ──
//
// | Nom | Sur `window` avant ? | Lu par |
// |---|---|---|
// | les quarante-trois fonctions | **oui**, `function` du premier niveau | des `onclick`, des `onchange`, des `onmouseenter` ; `exec-app.js` (`execRenderDashboard`, `execGanttAujourdhui`) ; `surv`, `surv-constatations`, `surv-prestataire`, `surv-fenetres` |
// | `execChronoGlisser`, `execChronoAppliquer`, `execChronoDates`, `execStatsPeriode`, `execStatsPeriodeDerniers`, `execOuvrirConstatation`, `execStatsIndicateur` | **oui**, posées comme fonctions **anonymes** | des `oninput`, des `onchange`, des `onclick` ; `surv`, `surv-constatations`, `surv-prestataire` — déclarées ici, elles portent leur nom |
// | `EXEC_CONSTA_EN_VIGUEUR` | **non** : un `const` du premier niveau, une globale lexicale | `exec-constatations.js`, **par son nom nu** — posé ici sur `window`, où ce nom le trouve |
// | `_execGanttNavObserve` | **oui**, posé au chargement avec l'écoute du redimensionnement | ce fichier seul |
// | `EXEC_CHRONO_MOIS`, `_execChronoJour`, `_execChronoIso`, `_execChronoIndex`, `_execChronoDate` | **non** : des `const` du premier niveau | personne hors de ce fichier (mesuré) : ils deviennent locaux |
//
// Aucun autre fichier de SURV ne déclare, ne remplace ni n'enveloppe ces noms
// (mesuré) : les appels internes vont droit à la fonction.
import { _execTableauRepartition, _execSgTableHtml } from '../tableau-table';
import {
  EXEC_CONSTA_EN_VIGUEUR, _execAvancementParActivite, _execConstaEcheance, _execConstaEnVigueur, _execConstaHorsActivite, _execSecteurDe,
  _execSgADeclencher, _execSgActivites, _execSgCalculs, _execSgConstatations, _execSgCriticites, _execSgDossiersClos, _execSgIndicateurs,
  _execSgRattachements, _execSgRegrouper, _execSituationGenerale,
} from '../tableau-situation';
import {
  _execGanttBornes, _execGanttCadre, _execGanttDate, _execGanttEtat, _execGanttFiltres, _execGanttMois, _execGanttObserver, _execGanttTypeLibelle,
  _execSuiviActivitesDonnees, _execSuiviActivitesHtml, execGanttAujourdhui, execGanttBord, execGanttDefiler, execGanttFiltrer, execGanttInfo,
  execGanttNavEtat,
} from '../tableau-gantt';
import { execRenderDashboard } from '../tableau-accueil';
import {
  _execChronoLisible, _execCyclePrestataire, _execStatsChronologie, execChronoAppliquer, execChronoDates, execChronoGlisser, execStatsPeriode,
  execStatsPeriodeDerniers,
} from '../tableau-chrono';
import {
  _execStatsBarreFiltres, _execStatsCalculs, _execStatsConstatations, _execStatsDetailHtml, _execStatsIndicateursHtml, _execStatsPeriode,
  execOuvrirConstatation, execShowStatistiquesAdvanced, execStatsIndicateur,
} from '../tableau-stats';

declare global {
  interface Window {
    _execTableauRepartition?: typeof _execTableauRepartition;
    EXEC_CONSTA_EN_VIGUEUR?: typeof EXEC_CONSTA_EN_VIGUEUR;
    _execConstaEnVigueur?: typeof _execConstaEnVigueur;
    _execConstaHorsActivite?: typeof _execConstaHorsActivite;
    _execConstaEcheance?: typeof _execConstaEcheance;
    _execAvancementParActivite?: typeof _execAvancementParActivite;
    _execSituationGenerale?: typeof _execSituationGenerale;
    _execSgActivites?: typeof _execSgActivites;
    _execSgConstatations?: typeof _execSgConstatations;
    _execSgIndicateurs?: typeof _execSgIndicateurs;
    _execSecteurDe?: typeof _execSecteurDe;
    _execSgRattachements?: typeof _execSgRattachements;
    _execSgADeclencher?: typeof _execSgADeclencher;
    _execSgDossiersClos?: typeof _execSgDossiersClos;
    _execSgRegrouper?: typeof _execSgRegrouper;
    _execSgCriticites?: typeof _execSgCriticites;
    _execSgCalculs?: typeof _execSgCalculs;
    _execSgTableHtml?: typeof _execSgTableHtml;
    _execGanttFiltres?: typeof _execGanttFiltres;
    _execGanttDate?: typeof _execGanttDate;
    _execGanttEtat?: typeof _execGanttEtat;
    _execGanttTypeLibelle?: typeof _execGanttTypeLibelle;
    _execGanttBornes?: typeof _execGanttBornes;
    _execGanttMois?: typeof _execGanttMois;
    _execSuiviActivitesDonnees?: typeof _execSuiviActivitesDonnees;
    _execSuiviActivitesHtml?: typeof _execSuiviActivitesHtml;
    _execGanttCadre?: typeof _execGanttCadre;
    execGanttNavEtat?: typeof execGanttNavEtat;
    execGanttDefiler?: typeof execGanttDefiler;
    execGanttBord?: typeof execGanttBord;
    execGanttAujourdhui?: typeof execGanttAujourdhui;
    execGanttInfo?: typeof execGanttInfo;
    execGanttFiltrer?: typeof execGanttFiltrer;
    execRenderDashboard?: typeof execRenderDashboard;
    _execChronoLisible?: typeof _execChronoLisible;
    _execCyclePrestataire?: typeof _execCyclePrestataire;
    _execStatsChronologie?: typeof _execStatsChronologie;
    execChronoGlisser?: typeof execChronoGlisser;
    execChronoAppliquer?: typeof execChronoAppliquer;
    execChronoDates?: typeof execChronoDates;
    execStatsPeriode?: typeof execStatsPeriode;
    execStatsPeriodeDerniers?: typeof execStatsPeriodeDerniers;
    _execStatsDetailHtml?: typeof _execStatsDetailHtml;
    execOuvrirConstatation?: typeof execOuvrirConstatation;
    execStatsIndicateur?: typeof execStatsIndicateur;
    execShowStatistiquesAdvanced?: typeof execShowStatistiquesAdvanced;
    _execStatsConstatations?: typeof _execStatsConstatations;
    _execStatsPeriode?: typeof _execStatsPeriode;
    _execStatsCalculs?: typeof _execStatsCalculs;
    _execStatsBarreFiltres?: typeof _execStatsBarreFiltres;
    _execStatsIndicateursHtml?: typeof _execStatsIndicateursHtml;
  }
}

// Les `function` du premier niveau : sur `window` dès le chargement.
window._execTableauRepartition = _execTableauRepartition;
window._execConstaEnVigueur = _execConstaEnVigueur;
window._execConstaHorsActivite = _execConstaHorsActivite;
window._execConstaEcheance = _execConstaEcheance;
window._execAvancementParActivite = _execAvancementParActivite;
window._execSituationGenerale = _execSituationGenerale;
window._execSgActivites = _execSgActivites;
window._execSgConstatations = _execSgConstatations;
window._execSgIndicateurs = _execSgIndicateurs;
window._execSecteurDe = _execSecteurDe;
window._execSgRattachements = _execSgRattachements;
window._execSgADeclencher = _execSgADeclencher;
window._execSgDossiersClos = _execSgDossiersClos;
window._execSgRegrouper = _execSgRegrouper;
window._execSgCriticites = _execSgCriticites;
window._execSgCalculs = _execSgCalculs;
window._execSgTableHtml = _execSgTableHtml;
window._execGanttFiltres = _execGanttFiltres;
window._execGanttDate = _execGanttDate;
window._execGanttEtat = _execGanttEtat;
window._execGanttTypeLibelle = _execGanttTypeLibelle;
window._execGanttBornes = _execGanttBornes;
window._execGanttMois = _execGanttMois;
window._execSuiviActivitesDonnees = _execSuiviActivitesDonnees;
window._execSuiviActivitesHtml = _execSuiviActivitesHtml;
window._execGanttCadre = _execGanttCadre;
window.execGanttNavEtat = execGanttNavEtat;
window.execGanttDefiler = execGanttDefiler;
window.execGanttBord = execGanttBord;
window.execGanttAujourdhui = execGanttAujourdhui;
window.execGanttInfo = execGanttInfo;
window.execGanttFiltrer = execGanttFiltrer;
window.execRenderDashboard = execRenderDashboard;
window._execChronoLisible = _execChronoLisible;
window._execCyclePrestataire = _execCyclePrestataire;
window._execStatsChronologie = _execStatsChronologie;
window._execStatsDetailHtml = _execStatsDetailHtml;
window.execShowStatistiquesAdvanced = execShowStatistiquesAdvanced;
window._execStatsConstatations = _execStatsConstatations;
window._execStatsPeriode = _execStatsPeriode;
window._execStatsCalculs = _execStatsCalculs;
window._execStatsBarreFiltres = _execStatsBarreFiltres;
window._execStatsIndicateursHtml = _execStatsIndicateursHtml;

// La globale lexicale qu'`exec-constatations.js` lit par son nom nu.
window.EXEC_CONSTA_EN_VIGUEUR = EXEC_CONSTA_EN_VIGUEUR;

// Le redimensionnement, écouté une fois, au rang où l'ancien le posait.
_execGanttObserver();

// Les fonctions que l'ancien posait sur `window` en cours de chargement.
window.execChronoGlisser = execChronoGlisser;
window.execChronoAppliquer = execChronoAppliquer;
window.execChronoDates = execChronoDates;
window.execStatsPeriode = execStatsPeriode;
window.execStatsPeriodeDerniers = execStatsPeriodeDerniers;
window.execOuvrirConstatation = execOuvrirConstatation;
window.execStatsIndicateur = execStatsIndicateur;
