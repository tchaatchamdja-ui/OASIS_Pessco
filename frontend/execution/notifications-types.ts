// OASIS — « Exécution de la Surveillance » (SURV) : ce que les notifications
// lisent — la notification telle que l'écran la manie, l'organisme et ses
// contacts, l'inspecteur, une ligne de programme, un message du fil
// (ADR-003, 5.c — n° 5.f.163). Des types seulement.
import type { Inspecteur, Prestataire } from './types';

/** Une ligne du programme de l'activité. */
export interface LigneProgramme { date?: string; horaire?: string; actions?: string; correspondant?: string }

/** Une notification, telle que la liste, le formulaire et le fil la lisent : tout champ peut manquer. */
export interface NotifEcran {
  id?: string | undefined; reference?: string | undefined; statut?: string; annee?: string; activite_id?: string; plan_id?: string; secteur_id?: string;
  prestataire_id?: string; prestataire_nom?: string | undefined; objet?: string; objet_activite?: string; motif_rejet?: string; date_creation?: string;
  date_debut_prevue?: string; date_fin_prevue?: string; date_activite?: string; date_debut_effective?: string; date_fin_effective?: string;
  type_supervision?: string; nature_activite?: string; lieu?: string; lieu_activite?: string;
  perimetre?: string; perimetre_activite?: string; perimetre_valide?: string;
  fonction_responsable?: string; prestataire_responsable_fonction?: string; dirigeant?: string; prestataire_dirigeant_nom?: string;
  nom_responsable?: string; interlocuteur?: string; prestataire_interlocuteur?: string; interlocuteur_nom?: string; interlocuteur_email?: string;
  date_signature?: string; date_edition?: string; referentiels?: string; documents_requis?: string; fait_a?: string; signataire?: string;
  programme?: LigneProgramme[]; equipe?: unknown[];
}

/** Un organisme, avec ce que ses contacts portent. */
export type PrestataireNotif = Prestataire & {
  interlocuteur?: string; trigramme?: string; email_prestataire?: string; numero_point_focal?: string;
  contacts_additionnels?: unknown; contact_nom?: string; contact_tel?: string; contact_email?: string;
};

/** Un inspecteur, avec son statut et ses domaines. */
export type InspecteurNotif = Inspecteur & { statut?: string; domaines?: unknown };

/** Un message du fil d'échange. */
export interface Echange {
  auteur_id?: string; auteur_prenom?: string; auteur_nom?: string; contenu?: unknown; date_creation?: string;
  pieces_jointes?: ({ filename?: string } | string)[];
}
