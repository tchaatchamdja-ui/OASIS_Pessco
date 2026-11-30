// OASIS — « Exécution de la Surveillance » (SURV) : les formes que lisent les
// paramètres du module — niveaux de constatation, types de cas, rôles de
// l'équipe, référentiels partagés (ADR-003, 5.c — n° 5.f.166).

/** Un niveau de constatation (une criticité). */
export interface CriticiteExec {
  id?: string; item?: string; alias?: string; niveau?: number; delai_cloture?: number; ordre?: number;
}
/** Un type de cas. */
export interface TypeCasExec {
  id?: string; item?: string; description?: string; ordre?: number;
}
/** Un rôle de l'équipe d'audit ou d'inspection. */
export interface RoleEquipe {
  id?: string; item?: string; libelle?: string; description?: string; ordre?: number; actif?: number | boolean;
}
/** Une entrée d'un référentiel partagé du portail : domaine, secteur, sous-activité. */
export interface RefPortee {
  id?: string; code?: string; sigle?: string; nom?: string; libelle?: string;
  domaine_id?: string; secteur_id?: string;
}
/** Un thème de supervision, tel que le portail le partage. */
export interface ThemeParam {
  id?: string; sous_activite_id?: string; libelle?: string;
}
/** Une exigence réglementaire, telle que le portail la partage. */
export interface ExigenceParam {
  id?: string; reference?: string; libelle?: string; theme?: string;
  sous_activite_id?: unknown; secteur_id?: unknown; domaine_id?: unknown;
}
/** Le contexte de la fenêtre d'une checklist, que les listes en cascade relisent sur `window`. */
export interface CtxChecklistModal {
  domaines: RefPortee[]; secteurs: RefPortee[]; sousActivites: RefPortee[];
  item: import('./types').ChecklistExec | null | undefined;
}
