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
  AccesPr, DocumentPr, DomainePr, EvaluationPr, IndicateurPr, IndicesPr, PlanPr, PrestatairePr, SecteurPr,
  SousActivitePr, UtilisateurPr,
} from './formes';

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
