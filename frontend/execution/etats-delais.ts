// OASIS — « Exécution de la Surveillance » (SURV) : le menu « États » — les
// délais du processus, la lecture des dates, le badge de délai, et l'onglet
// « Délais » des paramètres (ADR-003, 5.c — n° 5.f.167).
//
// Portage, à la lettre, d'`exec-etats.js`.
import {
  administreParc, api, escAttr, escFonction, execApiRacine, icones, messageDe, te, toastDe,
} from './partage';
import type { DescriptionDelai, EtatEtats, GroupeDelais } from './etats-types';

export const EXEC_ETATS_DELAIS_DEFAUT: Record<string, number> = {
  notification_avant_activite: 30,
  validation_notification: 3,
  confirmation_prestataire: 7,
  accuse_reception: 5,
  redaction_rapport: 15,
  validation_rapport: 7,
  transmission_rapport: 5,
  cloture_dossier: 10,
  archivage_apres_cloture: 30,
  soumission_constatation: 10,
  validation_constatation: 5,
  correction_constatation: 7,
  transmission_constatation: 5,
  soumission_pac: 15,
  acceptation_pac: 7,
  correction_pac: 10,
  verification_cloture: 10,
  horizon_a_declencher: 3,
  seuil_vigilance: 15,
  seuil_urgence: 7,
};

// Relevé des attentes des deux processus du module. Chaque entrée nomme le
// point de départ (`depuis`) et l'événement attendu (`jusqua`) : c'est ce
// couple qui rend le délai calculable, et l'écran le montre pour qu'on sache
// exactement ce que le nombre saisi compte. `ou` dit où le retard se voit.
export const EXEC_ETATS_DELAIS_GROUPES: GroupeDelais[] = [
  {
    cle: 'activite',
    titre: 'dl_g_activite',
    aide: 'dl_g_activite_aide',
    delais: [
      { cle: 'notification_avant_activite', libelle: 'dl_declenchement',
        depuis: 'dl_de_debut_planifie', jusqua: 'dl_a_notif_creee',
        aide: 'dl_declenchement_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_a_declencher' },
      { cle: 'validation_notification', libelle: 'dl_validation_notif',
        depuis: 'dl_de_soumission_notif', jusqua: 'dl_a_notif_validee',
        aide: 'dl_validation_notif_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_en_cours' },
      { cle: 'confirmation_prestataire', libelle: 'dl_confirmation',
        depuis: 'dl_de_envoi_notif', jusqua: 'dl_a_dates_confirmees',
        aide: 'dl_confirmation_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_en_cours' },
      { cle: 'accuse_reception', libelle: 'dl_accuse',
        depuis: 'dl_de_envoi_notif', jusqua: 'dl_a_reception_accusee',
        aide: 'dl_accuse_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_en_cours' },
      { cle: 'redaction_rapport', libelle: 'dl_redaction',
        depuis: 'dl_de_fin_activite', jusqua: 'dl_a_rapport_soumis',
        aide: 'dl_redaction_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_en_cours' },
      { cle: 'validation_rapport', libelle: 'dl_validation_rapport',
        depuis: 'dl_de_soumission_rapport', jusqua: 'dl_a_rapport_valide',
        aide: 'dl_validation_rapport_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_en_cours' },
      { cle: 'transmission_rapport', libelle: 'dl_transmission_rapport',
        depuis: 'dl_validation_rapport', jusqua: 'dl_a_rapport_transmis',
        aide: 'dl_transmission_rapport_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_en_cours' },
      { cle: 'cloture_dossier', libelle: 'dl_cloture_dossier',
        depuis: 'dl_transmission_rapport', jusqua: 'dl_a_dossier_cloture',
        aide: 'dl_cloture_dossier_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_en_cours' },
      { cle: 'archivage_apres_cloture', libelle: 'dl_archivage',
        depuis: 'dl_cloture_dossier', jusqua: 'dl_a_dossier_archive',
        aide: 'dl_archivage_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_cloturees' },
    ],
  },
  {
    cle: 'constatation',
    titre: 'dl_g_constatation',
    aide: 'dl_g_constatation_aide',
    delais: [
      { cle: 'soumission_constatation', libelle: 'dl_soumission_consta',
        depuis: 'dl_de_ouverture_consta', jusqua: 'dl_a_consta_soumise',
        aide: 'dl_soumission_consta_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_cloche' },
      { cle: 'validation_constatation', libelle: 'dl_validation_consta',
        depuis: 'dl_soumission_consta', jusqua: 'dl_a_consta_statuee',
        aide: 'dl_validation_consta_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_cloche' },
      { cle: 'correction_constatation', libelle: 'dl_correction_consta',
        depuis: 'dl_de_renvoi_consta', jusqua: 'dl_a_consta_resoumise',
        aide: 'dl_correction_consta_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_cloche' },
      { cle: 'transmission_constatation', libelle: 'dl_transmission_consta',
        depuis: 'dl_validation_consta', jusqua: 'dl_a_consta_transmise',
        aide: 'dl_transmission_consta_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_cloche' },
    ],
  },
  {
    cle: 'pac',
    titre: 'dl_g_pac',
    aide: 'dl_g_pac_aide',
    delais: [
      { cle: 'soumission_pac', libelle: 'dl_soumission_pac',
        depuis: 'dl_transmission_consta', jusqua: 'dl_a_pac_soumis',
        aide: 'dl_soumission_pac_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_cloche' },
      { cle: 'acceptation_pac', libelle: 'dl_acceptation_pac',
        depuis: 'dl_soumission_pac', jusqua: 'dl_a_pac_statue',
        aide: 'dl_acceptation_pac_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_cloche' },
      { cle: 'correction_pac', libelle: 'dl_correction_pac',
        depuis: 'dl_de_rejet_pac', jusqua: 'dl_a_pac_resoumis',
        aide: 'dl_correction_pac_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_cloche' },
      { cle: 'verification_cloture', libelle: 'dl_verification',
        depuis: 'dl_de_echeance_solde', jusqua: 'dl_a_consta_soldee',
        aide: 'dl_verification_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_cloche' },
    ],
  },
  {
    cle: 'surveillance',
    titre: 'dl_g_surveillance',
    aide: 'dl_g_surveillance_aide',
    delais: [
      { cle: 'horizon_a_declencher', libelle: 'dl_horizon',
        depuis: 'dl_de_aujourdhui', jusqua: 'dl_a_derniere_activite',
        aide: 'dl_horizon_aide',
        unite: 'dl_u_mois', ou: 'dl_ou_a_declencher' },
      { cle: 'seuil_vigilance', libelle: 'dl_seuil_vigilance',
        depuis: 'dl_de_echeance_etape', jusqua: 'dl_a_badge_orange',
        aide: 'dl_seuil_vigilance_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_badges' },
      { cle: 'seuil_urgence', libelle: 'dl_seuil_urgence',
        depuis: 'dl_de_echeance_etape', jusqua: 'dl_a_badge_rouge',
        aide: 'dl_seuil_urgence_aide',
        unite: 'dl_u_jours', ou: 'dl_ou_badges' },
    ],
  },
];

// Attentes du module dont la durée ne se règle pas ici : le relevé serait
// trompeur s'il les passait sous silence.
export const EXEC_ETATS_DELAIS_AILLEURS = [
  { libelle: 'dl_a_solde_consta',
    depuis: 'dl_de_ouverture_consta', jusqua: 'dl_a_echeance_solde',
    source: 'dl_src_criticite' },
  { libelle: 'dl_a_action',
    depuis: 'dl_acceptation_pac', jusqua: 'dl_a_action_realisee',
    source: 'dl_src_pac' },
];

// Liste à plat : la lecture et l'enregistrement travaillent clé par clé.
export const EXEC_ETATS_DELAIS_DESCRIPTION = EXEC_ETATS_DELAIS_GROUPES
  .reduce<DescriptionDelai[]>((acc, g) => acc.concat(g.delais), []);

export const EXEC_ETATS: EtatEtats = { sub: 'a_declencher', delais: { ...EXEC_ETATS_DELAIS_DEFAUT }, ouvertes: {} };

// Arrêter ou archiver une activité relève de l'administration du parc : les
// rôles portail SUPERADMIN et ADMIN AAC seuls, dans leur portée (le serveur
// vérifie le domaine et le secteur).
export const execEtatsPeutAdministrer = () => administreParc();

// ── Dates ──
export const execEtatsJour = (): Date => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
export const execEtatsDate = (v: unknown): Date | null => {
  if (!v) return null;
  // Une échéance déjà calculée arrive comme objet Date, une donnée stockée
  // comme chaîne ISO : les deux se lisent ici.
  const d = v instanceof Date ? new Date(v.getTime()) : new Date(String(v).slice(0, 10));
  if (isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
};
// Jours séparant une date d'aujourd'hui : négatif si la date est passée.
export function execEtatsJoursRestants(v: unknown): number | null {
  const d = execEtatsDate(v);
  if (!d) return null;
  return Math.round((Number(d) - Number(execEtatsJour())) / 86400000);
}
export const execEtatsPlus = (v: unknown, jours: number | undefined): Date | null => {
  const d = execEtatsDate(v);
  if (!d) return null;
  d.setDate(d.getDate() + (jours || 0));
  return d;
};

// Badge de délai : « J-5 », « Aujourd’hui », « 3 j de retard ». Les deux
// seuils viennent des paramètres : ce qui est urgent pour une autorité ne
// l'est pas pour une autre.
export function execEtatsBadgeDelai(jours: number | null | undefined): string {
  if (jours === null || jours === undefined) return '<span class="exec-delai">—</span>';
  if (jours < 0) return `<span class="exec-delai retard">${Math.abs(jours)} j de retard</span>`;
  if (jours === 0) return '<span class="exec-delai urgent">Aujourd’hui</span>';
  const D = EXEC_ETATS.delais || EXEC_ETATS_DELAIS_DEFAUT;
  const urgence = D.seuil_urgence || EXEC_ETATS_DELAIS_DEFAUT.seuil_urgence!;
  const vigilance = D.seuil_vigilance || EXEC_ETATS_DELAIS_DEFAUT.seuil_vigilance!;
  const classe = jours <= urgence ? 'urgent' : (jours <= vigilance ? 'proche' : '');
  return `<span class="exec-delai ${classe}">J-${jours}</span>`;
}

export async function execEtatsChargerDelais(): Promise<void> {
  try {
    const r = (await api(`${execApiRacine()}/parametres/delais`)) as { valeurs?: Record<string, number>; modifiable?: unknown };
    EXEC_ETATS.delais = { ...EXEC_ETATS_DELAIS_DEFAUT, ...(r.valeurs || {}) };
    EXEC_ETATS.delaisModifiable = !!r.modifiable;
  } catch (e) { /* les valeurs par défaut suffisent à l'affichage */ }
}

// ══════════════════════════════════════
//  Paramètres : onglet « Délais »
// ══════════════════════════════════════
export function execRenderDelaisTab(): string {
  const D = EXEC_ETATS.delais;
  const modifiable = EXEC_ETATS.delaisModifiable !== false;

  const ligne = (d: DescriptionDelai): string => `
    <tr>
      <td>
        <div class="exec-delai-nom">${escFonction()(te(d.libelle))}</div>
        <div class="exec-delai-aide">${escFonction()(te(d.aide))}</div>
      </td>
      <td class="exec-delai-course">
        <span class="exec-delai-borne">${escFonction()(te(d.depuis))}</span>
        <span class="exec-delai-fleche">→</span>
        <span class="exec-delai-borne">${escFonction()(te(d.jusqua))}</span>
      </td>
      <td class="exec-delai-saisie">
        <input type="number" min="0" max="365" class="form-control exec-delai-champ"
          id="delai_${d.cle}" value="${escAttr(D[d.cle])}" ${modifiable ? '' : 'disabled'}>
        <span class="exec-delai-unite">${escFonction()(te(d.unite))}</span>
      </td>
      <td class="exec-delai-ou">${escFonction()(te(d.ou))}</td>
    </tr>`;

  const groupes = EXEC_ETATS_DELAIS_GROUPES.map((g) => `
    <div class="exec-delai-groupe">
      <div class="exec-delai-groupe-entete">
        <h4>${escFonction()(te(g.titre))}</h4>
        <span>${escFonction()(te(g.aide))}</span>
      </div>
      <table class="exec-table exec-delais-table">
        <thead><tr>
          <th>${te('dl_col_attente')}</th>
          <th style="width:32%;">${te('court_de_a')}</th>
          <th style="width:140px;">${te('delai_col')}</th>
          <th style="width:20%;">${te('signale_dans')}</th>
        </tr></thead>
        <tbody>${g.delais.map(ligne).join('')}</tbody>
      </table>
    </div>`).join('');

  const ailleurs = EXEC_ETATS_DELAIS_AILLEURS.map((a) => `
    <tr>
      <td><div class="exec-delai-nom">${escFonction()(te(a.libelle))}</div></td>
      <td class="exec-delai-course">
        <span class="exec-delai-borne">${escFonction()(te(a.depuis))}</span>
        <span class="exec-delai-fleche">→</span>
        <span class="exec-delai-borne">${escFonction()(te(a.jusqua))}</span>
      </td>
      <td colspan="2" class="exec-delai-ou">${escFonction()(te(a.source))}</td>
    </tr>`).join('');

  return `
    <div class="card">
      <h3>${te('delais_processus')}</h3>
      <p class="exec-etats-intro">
        ${te('dl_intro')}
      </p>
      ${groupes}
      <div class="exec-delai-groupe">
        <div class="exec-delai-groupe-entete">
          <h4>${te('regles_ailleurs')}</h4>
          <span>${te('deux_attentes_ailleurs')}</span>
        </div>
        <table class="exec-table exec-delais-table"><tbody>${ailleurs}</tbody></table>
      </div>
      ${modifiable ? `<div style="margin-top:0.9rem;display:flex;gap:0.5rem;">
        <button class="btn btn-primary btn-sm" onclick="execEtatsEnregistrerDelais()">
          ${icones().check || ''} ${te('dl_enregistrer')}
        </button>
        <button class="btn btn-outline btn-sm" onclick="execEtatsDelaisDefaut()">
          ${icones().reset || ''} ${te('dl_defaut')}
        </button>
      </div>` : '<p class="exec-etats-intro">' + te('delais_admin_seul') + '</p>'}
    </div>`;
}

export function execEtatsDelaisDefaut(): void {
  EXEC_ETATS_DELAIS_DESCRIPTION.forEach((d) => {
    const champ = document.getElementById(`delai_${d.cle}`);
    if (champ) Reflect.set(champ, 'value', EXEC_ETATS_DELAIS_DEFAUT[d.cle]);
  });
};

export async function execEtatsEnregistrerDelais(): Promise<void> {
  const valeurs: Record<string, number | undefined> = {};
  EXEC_ETATS_DELAIS_DESCRIPTION.forEach((d) => {
    const champ = document.getElementById(`delai_${d.cle}`);
    valeurs[d.cle] = champ ? Number((champ as HTMLInputElement).value) : EXEC_ETATS_DELAIS_DEFAUT[d.cle];
  });
  try {
    const r = (await api(`${execApiRacine()}/parametres/delais`, {
      method: 'PUT', body: JSON.stringify({ valeurs }),
    })) as { valeurs?: Record<string, number> };
    EXEC_ETATS.delais = { ...EXEC_ETATS_DELAIS_DEFAUT, ...(r.valeurs || {}) };
    toastDe()(te('delais_enregistres'), 'success');
  } catch (e) {
    toastDe()((e && messageDe(e)) || te('enregistrement_impossible'), 'error');
  }
};
