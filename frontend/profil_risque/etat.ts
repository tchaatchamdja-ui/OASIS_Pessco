// OASIS — « Profils de Risque » (PR) : l'état de l'écran, `window.APP_STATE`
// (ADR-003, 5.c — n° 5.f.136).
//
// Il vivait en tête de `pr-shell.js`. Sa forme partagée est celle du socle
// (`EtatShellModule`, `socle/sans-proprietaire.d.ts`) ; PR y ajoute ici ce que
// ses fichiers lisent — déclaré une fois, par celui qui le définit. La
// frontière de la cohabitation (`restant.d.ts`) le déclarait tant que
// `pr-shell.js` restait en JavaScript ; elle disparaît avec lui.
//
// Les paquets n'importent pas l'état : ils le lisent sur `window`, où le sas de
// la coquille le pose. Une copie importée serait un second état.
import type {
  AccesPr, DocumentPr, DomainePr, EvaluateurPr, EvaluationPr, IndicateurPr, IndicesPr, PlanPr, PrestatairePr,
  SecteurPr, SousActivitePr, UtilisateurPr,
} from './formes';

// ── L'état des vues (n° 5.f.138) ──
//
// À côté de `APP_STATE`, l'écran garde l'état de ses vues sur `window` : les
// filtres, que les gestes en ligne écrivent (`window._dashFilters.domaine=…`),
// les graphes, la fenêtre, les jetons des chargements. Dix-neuf champs,
// qu'ancien et nouveau lisent par ces mêmes noms — ils restent où ils sont.
// Leur **déclaration**, elle, était répartie dans dix modules, et six par une
// forme écrite en ligne ; elle vit ici, une fois.

/** Les filtres des listes d'évaluations. */
export interface FiltresEvaluations { domaine: string; secteur: string; statut: string; search: string }
/** Les filtres du barème des indicateurs. */
export interface FiltresIndicateurs { type: string; domaine: string; secteur: string; sa: string; search: string }
/** Les filtres des profils. */
export interface FiltresProfils { domaine: string; secteur: string; prestataire: string; search: string }
/** Les filtres du tableau de bord, que les statistiques reprennent. */
export interface FiltresTableau { domaine: string; secteur: string; prestataire: string }
/** Les filtres des domaines. */
export interface FiltresDomaines { domaine: string; secteur: string; sa: string; search: string }
/** Les filtres des organismes. */
export interface FiltresOrganismes { domaine: string; secteur: string; search: string }
/** Le graphe des taux : sa vue, son axe, sa barre retenue. */
export interface GrapheTaux { mode: string; metric: string; secteur: string; prestataire: string; selected: string; selectedSA?: string }
/** Le graphe des tendances : sa vue, son axe, sa période. */
export interface GrapheTendance { mode: string; metric: string; start: string; end: string }
/** Un onglet de réunion à charger une fois la fiche posée. */
export interface ChargementReunion { kind: string; evalId: string; prestataireId?: string | undefined }

declare global {
  /** Ce que `/instance` rend : l'instance retenue, et celles qu'on peut prendre. */
  interface EtatInstancePr {
    disponible?: boolean;
    courante?: string;
    instances?: string[];
    locale?: string;
  }

  /** Les données chargées de l'écran (`loadAllData`). */
  interface DonneesPr {
    documents?: DocumentPr[];
    evaluations?: EvaluationPr[];
    prestataires?: PrestatairePr[];
    secteurs?: SecteurPr[];
    domaines?: DomainePr[];
    sousActivites?: SousActivitePr[];
    users?: UtilisateurPr[];
    indConf?: IndicateurPr[];
    indPerf?: IndicateurPr[];
    indComplex?: IndicateurPr[];
    indices?: IndicesPr;
    plans?: PlanPr[];
    /** L'AAC de l'instance — son nom ouvre le rapport. */
    aac?: { nom?: string; logo_data?: string; ville?: string; etat?: string; sigle?: string };
    /** Les référentiels bruts, avant le filtre des domaines du compte. */
    _rawSecteurs?: SecteurPr[];
    _rawSousActivites?: SousActivitePr[];
    _rawDomaines?: DomainePr[];
  }

  /** Le compte connecté, tel que la page le pose depuis le contexte. */
  interface ComptePr {
    id?: string;
    role?: string;
    /** Le rôle portail du module, « M1_… ». */
    role_m1?: string;
    nom?: string;
    prenom?: string;
    /** Les domaines du compte : ils restreignent ce qu'il voit. */
    domaines?: string[];
  }

  interface Window {
    // Les filtres, écrits par les gestes en ligne.
    _dashFilters?: FiltresTableau;
    _evalFilters?: FiltresEvaluations;
    _profilFilters?: FiltresProfils;
    _indFilters?: FiltresIndicateurs;
    /** Posés, et lus par personne. */
    _domFilters?: FiltresDomaines;
    /** Posés, et lus par personne : la vue est au portail. */
    _prestFilters?: FiltresOrganismes;
    // Les graphes du tableau de bord et des statistiques.
    _dashBarChart?: GrapheTaux;
    _dashTrend?: GrapheTendance;
    /** Les graphes des sous-activités, composés une fois et relus au même rendu. */
    _saBarChartsHtml?: string;
    /** La vue de l'aperçu des profils : domaine, secteur ou organisme. */
    _profilVue?: string;
    // La fiche d'évaluation.
    /** L'onglet ouvert. */
    _evalDetailTab?: string;
    _evalPendingLoader?: ChargementReunion | null;
    /** Le jeton du dernier chargement des réunions : seul le plus récent écrit. */
    _reunionEvalGen?: number;
    _reunionPrestGen?: number;
    /** Les évaluateurs éligibles, par couple « domaine|secteur » ; `null` tant que la liste charge. */
    _evalEligibleCache?: Record<string, EvaluateurPr[] | null | undefined>;
    /** Le fichier choisi pour la bibliothèque, entre le choix et l'envoi. */
    _pendingDocFile?: File | null;
    // La fenêtre et les sections.
    /** La position de défilement au moment où la fenêtre s'ouvre. */
    _modalScrollY?: number;
    /** La position à rendre au prochain rendu de la page, la fenêtre refermée. */
    _pendingScrollY?: number | undefined;
    /** Les sections ouvertes à rouvrir au prochain rendu de la page. */
    _pendingExpandedAccs?: string[] | undefined;
  }

  interface EtatShellModule {
    instances?: EtatInstancePr;
    data?: DonneesPr;
    theme?: string;
    /** La sous-vue ouverte de la page courante. */
    currentSub?: string;
    /** La bande latérale des Paramètres, repliée ou non. */
    paramBarreRepliee?: boolean;
    user?: ComptePr | null;
    /** Les droits du compte sur le module. */
    access?: AccesPr;
    /** L'évaluation dont la fiche est ouverte. */
    currentEvalId?: string | null;
    /** La page ouverte de l'écran. */
    currentPage?: string;
    /** Les secteurs que le compte peut éditer ; `null` : tous. */
    allowedSecteurs?: string[] | null;
  }
}

/** L'état au chargement du script, lu comme l'ancien le lisait. */
export function etatInitial(): EtatShellModule {
    return {
        lang: localStorage.getItem('pr_lang') || 'fr',
        theme: window.oasisThemeEnregistre(),
        user: JSON.parse(localStorage.getItem('pr_user') || 'null') as ComptePr | null,
        currentPage: 'dashboard',
        currentSub: '',
        sidebarCollapsed: localStorage.getItem('pr_sidebar') === 'true',
        data: {}
    };
}
