// OASIS — « Profils de Risque » (PR) : les pages de l'écran et leurs sous-vues
// (ADR-003, 5.c — n° 5.f.136).
//
// La table vivait en tête de `pr-shell.js`, globale lexicale. Sans effet de
// bord, elle s'importe là où on la lit : la coquille, et la bande latérale des
// Paramètres. Personne ne l'écrit — deux copies ne divergeraient pas.
//
// La suite `profil-risque-navigateur` la lit **dans ce fichier**, page par
// page : c'est elle qui dénonce une page que l'aiguillage rend et que rien
// n'ouvre. D'où la forme gardée — `const NAV_CONFIG … = {`, une page par ligne
// à quatre espaces.

/** Une sous-vue d'une page : son identifiant, son libellé, et son icône en bande latérale. */
export interface SousVueNav { id: string; labelKey: string; icon?: string; adminOnly?: boolean }

/** Une page de l'écran. `lateral` : la page rend elle-même ses sous-menus. */
export interface PageNav { labelKey: string; icon: string; lateral?: boolean; adminOnly?: boolean; subs: SousVueNav[] }

export const NAV_CONFIG: Record<string, PageNav> = {
    dashboard: { labelKey: 'dashboard', icon: 'dashboard', subs: [] },
    evaluations: { labelKey: 'evaluations', icon: 'evaluations', subs: [
        { id: 'eval_indicateurs', labelKey: 'evaluations_en_cours' },
        { id: 'evaluations_validees', labelKey: 'evaluations_validees' }
    ]},
    profils: { labelKey: 'risk_profiles', icon: 'profiles', subs: [
        { id: 'actifs', labelKey: 'current_profiles' },
        { id: 'individuel', labelKey: 'individual_profile' },
        { id: 'archives', labelKey: 'eval_archives' }
    ]},
    bibliotheque: { labelKey: 'library', icon: 'library', subs: [] },
    // Les sous-menus des Paramètres ne s'affichent pas en barre horizontale
    // comme ceux des autres pages : ils prennent la bande latérale du portail,
    // rendue par renderParametres(). D'où l'icône portée par chacun.
    parametres: { labelKey: 'parameters', icon: 'params', lateral: true, subs: [
        { id: 'indicateurs', labelKey: 'indicators', icon: 'dashboard' },
        { id: 'indices', labelKey: 'indices_seuils', icon: 'params' }
    ]}
};
