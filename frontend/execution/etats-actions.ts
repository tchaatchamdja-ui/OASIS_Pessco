// OASIS — « Exécution de la Surveillance » (SURV) : le menu « États » — ses
// actions : le rappel, l'arrêt et la reprise d'un processus, l'archivage, la
// suppression (ADR-003, 5.c — n° 5.f.167).
//
// Portage, à la lettre, d'`exec-etats.js`.
import {
  api, chargerDonnees, confirmerProcessusDe, dateLisible, dessinerPage, esc, escAttr, execApiRacine, execEtat, fermerVolet, icones, messageDe, rafraichir, te, toastDe, traduireDe, voletDe,
} from './partage';
import { execEtatsLignes } from './etats-repartition';
import type { InspecteurEtat, LigneEtat, NotifEtat } from './etats-types';

// ══════════════════════════════════════
//  Actions
// ══════════════════════════════════════
// L'étape en cours d'une ligne d'état : c'est elle qui dit qui est attendu.
export const execEtatsEtapeCourante = (l: LigneEtat): string => {
  const n = l.notif;
  const d = l.dossier;
  if (!n) return 'notification:soumission';
  if (n.statut === 'soumis') return 'notification:validation';
  if (n.statut === 'valide') return 'notification:transmission';
  if (n.statut === 'envoye') return 'confirmation';
  if (!d) return 'confirmation';
  const transmis = (l.rapports || []).some((r) => r.statut === 'transmis');
  const valides = (l.rapports || []).some((r) => r.statut === 'valide');
  const soumis = (l.rapports || []).some((r) => r.statut === 'soumis');
  if (transmis) return 'transmission';
  if (valides) return 'transmission';
  if (soumis) return 'validation';
  return 'realisation';
};

// Libellés des clés d'étape du menu Processus, pour le seul affichage.
export const EXEC_ETATS_ETAPE_LIBELLE: Record<string, string> = {
  'notification:soumission': 'Notification — Soumission',
  'notification:validation': 'Notification — Validation',
  'notification:transmission': 'Notification — Transmission',
  confirmation: 'Confirmation',
  realisation: 'Réalisation',
  validation: 'Validation du rapport',
  transmission: 'Transmission du rapport',
};

export async function execEtatsRappel(planId: string, activiteId: string, motif?: string): Promise<void> {
  const l = execEtatsLignes().find((x) => x.planId === planId && x.activiteId === activiteId);
  if (!l) return;
  const inspecteurs = (execEtat().data.inspecteurs || []) as InspecteurEtat[];
  // Le rappel s'adresse d'abord aux intervenants que le processus désigne
  // pour l'étape en cours ; le responsable de l'activité ne prend le relais
  // que si aucun processus ne s'applique. Un rappel envoyé à qui n'a pas la
  // main ne fait pas avancer le circuit.
  const etape = execEtatsEtapeCourante(l);
  let attendus: InspecteurEtat[] = [];
  if (l.notif) {
    try {
      const r = (await api(`${execApiRacine()}/processus/attendus`
        + `?notification_id=${encodeURIComponent(l.notif.id as string)}`
        + `&etape=${encodeURIComponent(etape)}`)) as { declare?: unknown; comptes?: string[] } | null;
      if (r && r.declare) {
        const comptes = new Set(r.comptes || []);
        // Le serveur rend `user_id || email` : on rapproche sur les deux.
        attendus = inspecteurs.filter((u) => comptes.has(u.user_id as string) || comptes.has(u.email as string));
      }
    } catch (e) { /* sans processus applicable, le responsable suffit */ }
  }
  const vises = attendus.length ? attendus.map((u) => u.id) : [l.responsable_id];
  const options = inspecteurs.map((u) => {
    const nom = `${u.prenom || ''} ${u.nom || ''}`.trim() || u.nom || u.id;
    const designe = attendus.some((x) => x.id === u.id);
    return `<option value="${escAttr(u.email || u.id)}" ${u.id === vises[0] ? 'selected' : ''}>`
      + `${esc(nom)}${u.email ? ` — ${esc(u.email)}` : ''}${designe ? ' · désigné au processus' : ''}</option>`;
  }).join('');
  const texte = `Rappel : l'activité « ${l.objet} » (${l.prestataire}) prévue du `
    + `${dateLisible(l.debut)} au ${dateLisible(l.fin)} appelle une action de votre part`
    + `${motif ? ` — ${motif}` : ''}.`;

  const note = attendus.length
    ? traduireDe()('rappel_etape_en_cours', `<strong>${esc(EXEC_ETATS_ETAPE_LIBELLE[etape] || etape)}</strong>`)
    : te('rappel_sans_processus');

  const corps = `
    <div class="exec-proc-bloc">
      <p class="exec-proc-note">${note}</p>
      <label class="form-label">Destinataire</label>
      <select class="form-control" id="rappel_dest">
        ${options || `<option value="">${te('aucun_inspecteur_enregistre')}</option>`}
      </select>
      <label class="form-label">Message</label>
      <textarea class="form-control" id="rappel_msg" rows="5">${esc(texte)}</textarea>
      <p class="exec-proc-erreur" id="rappel_erreur"></p>
    </div>`;
  const pied = `
    <button class="btn btn-outline" onclick="execCloseSlider()">Annuler</button>
    <button class="btn btn-primary" onclick="execEtatsEnvoyerRappel('${planId}','${activiteId}','${escAttr(motif || '')}')">
      ${icones().send || ''} Envoyer le rappel
    </button>`;
  // Un rappel tient en deux champs : le volet prend le tiers de l'écran,
  // pas la moitié.
  voletDe()(
    `${icones().bell || ''} Rappel — ${esc(EXEC_ETATS_ETAPE_LIBELLE[etape] || etape)}`,
    corps, pied, 'third',
  );
};

export async function execEtatsEnvoyerRappel(planId: string, activiteId: string, motif?: string): Promise<void> {
  const val = (id: string): string => (((document.getElementById(id) || {}) as { value?: string }).value || '').trim();
  const erreur = document.getElementById('rappel_erreur');
  if (!val('rappel_dest')) { erreur!.textContent = 'Choisissez un destinataire.'; return; }
  try {
    const r = (await api(`${execApiRacine()}/rappels`, {
      method: 'POST',
      body: JSON.stringify({
        activite_id: activiteId, motif: motif || '',
        destinataire: val('rappel_dest'), message: val('rappel_msg'),
        objet: motif || 'Activité de surveillance à déclencher',
      }),
    })) as { destinataire?: unknown };
    fermerVolet();
    toastDe()(traduireDe()('rappel_envoye', r.destinataire), 'success');
  } catch (e) {
    erreur!.textContent = ((e && messageDe(e)) || te('envoi_impossible')) as string;
  }
};

// Arrêt d'un processus : le motif est demandé, il reste attaché à l'activité.
export async function execEtatsArreter(notifId: string): Promise<void> {
  const motif = await confirmerProcessusDe()({
    titre: 'Arrêter le processus',
    message: 'Le circuit de cette activité s’interrompt. Elle reste consultable et pourra être archivée, ou reprise.',
    libelle: 'Arrêter le processus',
    saisie: { label: 'Motif de l’arrêt', placeholder: 'Activité annulée, plan revu, prestataire indisponible…' },
  });
  if (motif === false) return;
  try {
    await api(`${execApiRacine()}/activites-en-cours/${notifId}/arreter`, {
      method: 'PUT', body: JSON.stringify({ motif }),
    });
    await rafraichir();
    toastDe()(te('processus_arrete'), 'success');
    dessinerPage();
  } catch (e) { toastDe()((e && messageDe(e)) || te('arret_impossible'), 'error'); }
};

export async function execEtatsReprendre(notifId: string): Promise<void> {
  const ok = await confirmerProcessusDe()({
    titre: 'Reprendre le processus',
    message: 'L’activité repart à l’étape où elle avait été arrêtée.',
    libelle: 'Reprendre',
  });
  if (!ok) return;
  try {
    await api(`${execApiRacine()}/activites-en-cours/${notifId}/reprendre`, { method: 'PUT' });
    await rafraichir();
    toastDe()(te('processus_repris'), 'success');
    dessinerPage();
  } catch (e) { toastDe()((e && messageDe(e)) || te('reprise_impossible'), 'error'); }
};

export async function execEtatsArchiverActivite(notifId: string, archiver: boolean): Promise<void> {
  const ok = await confirmerProcessusDe()({
    titre: archiver ? 'Archiver l’activité' : 'Sortir l’activité des archives',
    message: archiver
      ? 'L’activité arrêtée rejoint les activités archivées ; ses pièces restent consultables.'
      : 'L’activité revient parmi les activités en cours.',
    libelle: archiver ? 'Archiver' : 'Désarchiver',
  });
  if (!ok) return;
  try {
    await api(`${execApiRacine()}/activites-en-cours/${notifId}/${archiver ? 'archiver' : 'desarchiver'}`, { method: 'PUT' });
    await rafraichir();
    toastDe()(archiver ? te('activite_archivee') : te('activite_desarchivee'), 'success');
    dessinerPage();
  } catch (e) { toastDe()((e && messageDe(e)) || te('action_impossible'), 'error'); }
};

// Suppression définitive : réservée au super-administrateur, confirmée deux
// fois — la seconde exige la référence de la notification.
export async function execEtatsSupprimer(notifId: string): Promise<void> {
  const n: NotifEtat = (execEtat().data.notifications || []).find((x) => x.id === notifId) || {};
  const saisi = await confirmerProcessusDe()({
    titre: 'Supprimer l’activité',
    message: `Tout ce qui a été produit pour cette activité — notification, échanges, dossier, `
      + `constatations, rapports — sera définitivement supprimé. Saisissez « ${n.reference || ''} » pour confirmer.`,
    libelle: 'Supprimer définitivement',
    saisie: { label: 'Référence de la notification', placeholder: n.reference || '' },
  });
  if (saisi === false) return;
  if (String(saisi).trim() !== String(n.reference || '').trim()) {
    toastDe()(te('reference_non_conforme'), 'error');
    return;
  }
  try {
    await api(`${execApiRacine()}/activites-en-cours/${notifId}`, { method: 'DELETE' });
    await rafraichir();
    toastDe()(te('activite_supprimee'), 'success');
    dessinerPage();
  } catch (e) { toastDe()((e && messageDe(e)) || te('suppression_impossible'), 'error'); }
};

// Un lot d'archives se replie : on n'ouvre que le plan qu'on vient consulter.
export function execEtatsGroupeToggle(titre: HTMLElement): void {
  titre.closest('.exec-etats-groupe')?.classList.toggle('ouvert');
};

// Sortie des archives d'un plan entier : il redevient un plan validé et ses
// activités reprennent leur place dans les états courants.
export async function execEtatsDesarchiverPlan(planId: string): Promise<void> {
  const ok = await confirmerProcessusDe()({
    titre: 'Sortir le plan des archives',
    message: 'Le plan revient parmi les plans de surveillance validés, avec toutes ses activités. '
      + 'Elles réapparaissent dans « Activités de Supervision » et dans les états courants.',
    libelle: 'Désarchiver',
  });
  if (!ok) return;
  try {
    await api(`/api/m/planification/plans/${planId}/desarchiver`, { method: 'POST', body: JSON.stringify({}) });
    await chargerDonnees();
    toastDe()(te('plan_desarchive'), 'success');
    dessinerPage();
  } catch (e) {
    toastDe()((e && messageDe(e)) || te('action_impossible'), 'error');
  }
};

// Désarchivage d'une activité prise isolément. Deux origines possibles, donc
// deux chemins : archivée avec son plan, l'exception se pose sur l'activité
// dans la Planification ; archivée seule, c'est sa notification qui porte la
// marque et le module la lève lui-même.
export async function execEtatsDesarchiverActivite(activiteId: string, parLePlan: boolean): Promise<void> {
  const ok = await confirmerProcessusDe()({
    titre: 'Sortir l’activité des archives',
    message: parLePlan
      ? 'Le plan reste archivé ; cette activité seule revient parmi les activités en cours. '
        + 'Elle réapparaît dans « Activités de Supervision », sous son plan d’origine.'
      : 'L’activité revient parmi les activités en cours.',
    libelle: 'Désarchiver',
  });
  if (!ok) return;
  try {
    if (parLePlan) {
      await api(`/api/m/planification/activites/${activiteId}/desarchiver`, { method: 'PUT', body: JSON.stringify({}) });
      await chargerDonnees();
    } else {
      await api(`${execApiRacine()}/activites-en-cours/${activiteId}/desarchiver`, { method: 'PUT' });
      await rafraichir();
    }
    toastDe()(te('activite_desarchivee'), 'success');
    dessinerPage();
  } catch (e) {
    toastDe()((e && messageDe(e)) || te('action_impossible'), 'error');
  }
};

export async function execEtatsArchiver(dossierId: string, archiver: boolean): Promise<void> {
  const ok = await confirmerProcessusDe()({
    titre: archiver ? 'Archiver le dossier' : 'Sortir le dossier des archives',
    message: archiver
      ? 'Le dossier quitte les affaires courantes. Ses pièces restent consultables dans les activités archivées.'
      : 'Le dossier revient parmi les activités clôturées.',
    libelle: archiver ? 'Archiver' : 'Désarchiver',
  });
  if (!ok) return;
  try {
    await api(`${execApiRacine()}/dossiers/${dossierId}/${archiver ? 'archiver' : 'desarchiver'}`, { method: 'PUT' });
    await rafraichir();
    toastDe()(archiver ? te('dossier_archive') : te('dossier_desarchive'), 'success');
    dessinerPage();
  } catch (e) {
    toastDe()((e && messageDe(e)) || te('action_impossible'), 'error');
  }
};
