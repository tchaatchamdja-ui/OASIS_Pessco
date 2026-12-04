// OASIS — « Exécution de la Surveillance » (SURV) : le menu « États » — la
// collecte des lignes d'état, l'avancement d'une activité, et la répartition
// des lignes par état (ADR-003, 5.c — n° 5.f.167).
//
// Portage, à la lettre, d'`exec-etats.js`.
import {
  escFonction, execEtat, notifDeActivite, te,
} from './partage';
import { EXEC_ETATS, execEtatsDate, execEtatsJour, execEtatsJoursRestants, execEtatsPlus } from './etats-delais';
import type { DossierEtat, EnCoursEtats, InspecteurEtat, LigneEtat, NotifEtat, PlanEtat, RapportEtat, RepartitionEtats } from './etats-types';

// ══════════════════════════════════════
//  Collecte : toutes les activités, planifiées ou non
// ══════════════════════════════════════
// Une ligne d'état réunit l'activité, sa notification et son dossier ; les
// écrans qui suivent ne travaillent que sur cette forme commune.
export function execEtatsLignes(): LigneEtat[] {
  const notifs = (execEtat().data.notifications || []) as NotifEtat[];
  const dossiers = (execEtat().data.dossiers || []) as DossierEtat[];
  const rapports = (execEtat().data.rapports || []) as RapportEtat[];
  const plans = (execEtat().data.plansValidesPlanif || execEtat().data.plansValides || []) as PlanEtat[];
  const inspecteurs = (execEtat().data.inspecteurs || []) as InspecteurEtat[];
  const nomResp = (id: unknown): string => {
    const u = inspecteurs.find((x) => x.id === id);
    return u ? `${u.prenom || ''} ${u.nom || ''}`.trim() || u.nom || '' : '';
  };

  const lignes: LigneEtat[] = [];
  const ajouterPlan = (plan: PlanEtat, planArchive: boolean): void => {
    (plan.activites || []).forEach((a) => {
      // La lignée fait foi : une activité déclenchée sous une version
      // précédente du plan garde son processus dans celle qui la reprend.
      const notif = notifDeActivite(a, notifs) as NotifEtat | null;
      const dossier = notif ? dossiers.find((d) => d.notification_id === notif.id) || null : null;
      lignes.push({
        planId: plan.id, activiteId: a.id, horsPlan: false,
        planNom: plan.titre || plan.reference || '',
        planArchive, planArchiveLe: planArchive ? (plan.archiver_le || '') : '',
        objet: a.objet || a.description || '',
        prestataire: a.prestataire_nom || '',
        // Le nom s'affiche ; l'identifiant filtre. Le tableau de bord retient
        // les lignes par organisme et par secteur : sans eux, un compte
        // prestataire ou un filtre d'organisme, de domaine ou de secteur
        // n'en retenait aucune, et ses cartes « Activités en retard » et
        // « À planifier » restaient à zéro.
        prestataire_id: a.prestataire_id || '',
        secteur_id: a.secteur_id || '',
        debut: a.date_debut || '', fin: a.date_fin || '',
        responsable_id: a.responsable_id || '',
        responsable: nomResp(a.responsable_id) || '',
        notif, dossier,
        rapports: dossier ? rapports.filter((r) => r.dossier_id === dossier.id) : [],
      });
    });
  };
  plans.forEach((plan) => ajouterPlan(plan, false));
  // Les activités d'un plan archivé restent consultables : elles ne sortent
  // des états courants que pour rejoindre l'onglet des archives.
  ((execEtat().data as { plansArchivesPlanif?: PlanEtat[] }).plansArchivesPlanif || []).forEach((plan) => ajouterPlan(plan, true));
  // Activités hors plan : la notification en tient lieu.
  notifs.filter((n) => n.hors_plan).forEach((n) => {
    const dossier = dossiers.find((d) => d.notification_id === n.id) || null;
    lignes.push({
      planId: 'hors-plan', activiteId: n.id, horsPlan: true,
      planNom: 'Autres Activités',
      planArchiveLe: Number(n.archive) === 1 ? (n.date_archivage || '') : '',
      objet: n.objet_activite || '',
      prestataire: n.prestataire_nom || '',
      prestataire_id: n.prestataire_id || '',
      secteur_id: n.secteur_id || '',
      debut: n.date_activite || '', fin: n.date_fin_effective || '',
      responsable_id: '', responsable: '',
      notif: n, dossier,
      rapports: dossier ? rapports.filter((r) => r.dossier_id === dossier.id) : [],
    });
  });
  return lignes;
}

export const execEtatsRapportsPar = (l: LigneEtat, statuts: string[]): RapportEtat[] => (l.rapports || []).filter((r) => statuts.includes(r.statut as string));

// ── Avancement global d'une activité ──
// Le fil du processus compte une dizaine d'étapes ; quatre niveaux suffisent à
// dire où en est une activité, et ce sont eux que lisent le tableau de bord,
// la table des activités et le calendrier :
//   — « Non Initiée » tant que rien n'est déclenché ;
//   — « Initiée » du déclenchement à la confirmation des dates ;
//   — « En Réalisation » de la confirmation à la validation du rapport ;
//   — « Réalisée » dès la transmission du rapport.
export const EXEC_AVANCEMENTS = ['non_initiee', 'initiee', 'en_realisation', 'realisee'];
export const EXEC_AVANCEMENT_COULEURS: Record<string, string> = {
  non_initiee: '#64748b', initiee: '#2563eb', en_realisation: '#f59e0b', realisee: '#16a34a',
};

// `partage.ts` le déclare sur `window` à paramètres `unknown` : ce que valent
// des données venues du serveur.
export function execAvancement(notifRecue: unknown, dossierRecu: unknown): string {
  const notif = notifRecue as NotifEtat | null | undefined;
  const dossier = dossierRecu as DossierEtat | null | undefined;
  if (!notif) return 'non_initiee';
  const d = dossier || null;
  const rapports = d
    ? (d.rapports || ((execEtat().data.rapports || []) as RapportEtat[]).filter((r) => r.dossier_id === d.id))
    : [];
  if (rapports.some((r) => r.statut === 'transmis')) return 'realisee';
  // La confirmation des dates par l'organisme acte la notification : c'est
  // elle qui ouvre la réalisation.
  if (notif.statut === 'acte') return 'en_realisation';
  return 'initiee';
}

export function execAvancementBadge(notif: unknown, dossier: unknown): string {
  const cle = execAvancement(notif, dossier);
  const couleur = EXEC_AVANCEMENT_COULEURS[cle];
  return `<span class="exec-avancement" style="color:${couleur};border-color:${couleur}55;background:${couleur}14;">${
    escFonction()(te('avancement_' + cle))}</span>`;
};

// ── Répartition des lignes par état ──
export function execEtatsRepartir(): RepartitionEtats {
  const D = EXEC_ETATS.delais;
  const lignes = execEtatsLignes();
  const horizon = new Date(execEtatsJour());
  horizon.setMonth(horizon.getMonth() + (D.horizon_a_declencher || 3));

  const aDeclencher = lignes
    .filter((l) => !l.notif && !l.horsPlan && !l.planArchive)
    .filter((l) => {
      const d = execEtatsDate(l.debut);
      return d && d <= horizon;
    })
    .map((l) => {
      // L'échéance de déclenchement précède le début de l'activité.
      const limite = execEtatsPlus(l.debut, -(D.notification_avant_activite || 0));
      return { ...l, limite, jours: limite ? execEtatsJoursRestants(limite) : null };
    })
    .sort((a, b) => (a.jours === null ? 1 : a.jours) - (b.jours === null ? 1 : b.jours));

  const enCours: EnCoursEtats = {
    brouillons: [], validation_notif: [], confirmation: [],
    rapport: [], validation_rapport: [], transmission: [], cloture: [],
  };
  lignes.forEach((l) => {
    const n = l.notif;
    if (!n || l.planArchive || Number(n.archive) === 1) return;
    const d = l.dossier;
    if (d && d.statut === 'cloture') return;
    const soumis = execEtatsRapportsPar(l, ['soumis']);
    const valides = execEtatsRapportsPar(l, ['valide']);
    const transmis = execEtatsRapportsPar(l, ['transmis']);

    if (n.statut === 'brouillon') {
      enCours.brouillons.push({ ...l, jours: execEtatsJoursRestants(execEtatsPlus(l.debut, -(D.notification_avant_activite || 0))) });
    } else if (n.statut === 'soumis') {
      enCours.validation_notif.push({ ...l, jours: execEtatsJoursRestants(execEtatsPlus(n.date_soumission, D.validation_notification)) });
    } else if (n.statut === 'envoye') {
      // Deux attentes se superposent après l'envoi : l'accusé de réception,
      // puis la confirmation des dates. C'est la plus proche qui commande —
      // sinon un accusé oublié ne se verrait qu'au terme de la confirmation.
      const echeances = [
        execEtatsPlus(n.date_envoi, D.confirmation_prestataire),
        Number(n.accuse_reception) === 1 ? null : execEtatsPlus(n.date_envoi, D.accuse_reception),
      ].map(execEtatsJoursRestants).filter((j) => j !== null);
      enCours.confirmation.push({
        ...l,
        jours: echeances.length ? Math.min(...echeances) : null,
        attenteAccuse: Number(n.accuse_reception) !== 1,
      });
    } else if (d) {
      const fin = n.date_fin_effective || l.fin;
      if (transmis.length) {
        // Rapport transmis, dossier encore ouvert : reste la clôture, qui a
        // désormais son propre délai plutôt que de disparaître des états.
        enCours.cloture.push({
          ...l,
          jours: execEtatsJoursRestants(execEtatsPlus(transmis[0]!.date_transmission, D.cloture_dossier)),
        });
        return;
      }
      if (valides.length) {
        const r = valides[0]!;
        enCours.transmission.push({ ...l, jours: execEtatsJoursRestants(execEtatsPlus(r.date_validation, D.transmission_rapport)) });
      } else if (soumis.length) {
        enCours.validation_rapport.push({ ...l, jours: execEtatsJoursRestants(execEtatsPlus(d.date_soumission, D.validation_rapport)) });
      } else {
        enCours.rapport.push({ ...l, jours: execEtatsJoursRestants(execEtatsPlus(fin, D.redaction_rapport)) });
      }
    }
  });
  Object.keys(enCours).forEach((k) => enCours[k]!
    .sort((a, b) => (a.jours === null ? 1 : a.jours as number) - (b.jours === null ? 1 : b.jours as number)));

  // Une activité est archivée dès que sa notification ou son dossier le porte :
  // un processus arrêté s'archive sans dossier clôturé.
  // Archiver le plan archive tout ce qu'il porte : une activité l'est aussi
  // par son plan, même si elle n'a jamais été déclenchée.
  const archivee = (l: LigneEtat): unknown => l.planArchive
    || Number((l.notif || {}).archive) === 1
    || Number((l.dossier || {}).archive) === 1;
  const arretee = (l: LigneEtat): unknown => Number((l.notif || {}).arret) === 1
    || (l.dossier && l.dossier.statut === 'arrete');
  const close = (l: LigneEtat): unknown => l.dossier && l.dossier.statut === 'cloture';

  // Activités déclenchées dont le circuit n'est ni clos ni archivé : elles
  // vivent encore, qu'elles avancent ou qu'elles soient arrêtées.
  const enVie = lignes
    .filter((l) => l.notif && !close(l) && !archivee(l))
    .map((l) => ({ ...l, arretee: arretee(l) }))
    .sort((a, b) => String(a.debut).localeCompare(String(b.debut)));

  // Les activités arrêtées quittent les actions en attente : plus rien n'y est
  // attendu tant que le processus n'a pas repris.
  Object.keys(enCours).forEach((k) => { enCours[k] = enCours[k]!.filter((l) => !arretee(l)); });

  return {
    aDeclencher,
    enVie,
    enCours,
    cloturees: lignes.filter((l) => close(l) && !archivee(l)),
    // Tout ce qui porte la marque d'archivage y figure, quel qu'ait été son
    // sort : une activité rangée avec son plan — ou avec le lot « Autres
    // Activités » — n'a pas eu à être clôturée pour l'être.
    archivees: lignes.filter((l) => archivee(l)),
  };
}
