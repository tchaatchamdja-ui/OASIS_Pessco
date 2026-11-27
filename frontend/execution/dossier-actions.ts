// OASIS — « Exécution de la Surveillance » (SURV) : les gestes sur le dossier
// — validation, amendement et envoi du rapport, renvoi, enregistrement,
// clôture, suppression (ADR-003, 5.c — n° 5.f.159).
//
// Portage, à la lettre, de la première et de la dernière partie de
// `exec-dossier-actions.js` ; le formulaire de constatation, qui en faisait le
// milieu, vit dans `constatation.ts` — le fichier passait les 600 lignes.
//
// Trois de ces noms sont **enveloppés sur `window`** par `exec-processus.js`,
// chargé après : `execAmendRapport`, `execSendRapportValidated`,
// `execCloseDossier`. Aucun n'est appelé depuis ce fichier : seuls des
// `onclick` les lisent, et un `onclick` lit `window` — l'enveloppe. L'appel
// interne direct ne change donc rien (mesuré).
import {
  annonceSocle, api, confirmer, confirmerProcessus, dessinerPage, execApiRacine, execEtat,
  fermerVolet, ouvrirDossier, rafraichir, saisir, te, toast,
} from './partage';

/** Une valeur de champ, lue comme l'ancien la lisait (`el.value`). */
type Champ = HTMLInputElement | null;

export async function execValidateRapport(rapportId: unknown): Promise<void> {
  if (!await confirmer(te('confirmer_valider_rapport'))) return;
  try {
    await api(`${execApiRacine()}/rapports/${rapportId}/validate`, { method: 'PUT' });
    await rafraichir();
    toast(te('rapport_valide_ok'), 'success');
    const d = execEtat().selectedDossier;
    if (d) ouvrirDossier(d.id);
  } catch (e) {
    console.error('Validate rapport error:', e);
    toast(te('err_validation'), 'error');
  }
}

export async function execAmendRapport(rapportId: unknown): Promise<void> {
  const observations = await saisir(te('observations_amendement'),
    { titre: te('amender_rapport_titre'), libelle: te('renvoyer_redaction') });
  if (observations === null) return;
  try {
    await api(`${execApiRacine()}/rapports/${rapportId}/amend`, {
      method: 'PUT', body: JSON.stringify({ observations }),
    });
    await rafraichir();
    toast(te('rapport_renvoye_amendement'), 'success');
    const d = execEtat().selectedDossier;
    if (d) { execEtat().dossierStep = 'redaction'; ouvrirDossier(d.id); }
  } catch (e) {
    console.error('Amend rapport error:', e);
    toast(te('err_amendement'), 'error');
  }
}

export async function execSendRapportValidated(rapportId: unknown): Promise<void> {
  if (!await confirmer(te('confirmer_envoyer_organisme'))) return;
  try {
    await api(`${execApiRacine()}/rapports/${rapportId}/send`, { method: 'PUT' });
    await rafraichir();
    toast(te('rapport_envoye'), 'success');
    const d = execEtat().selectedDossier;
    if (d) ouvrirDossier(d.id);
  } catch (e) {
    console.error('Send rapport error:', e);
    toast(te('err_envoi'), 'error');
  }
}

// ── « Exporter PDF » : le document de la fiche, et plus une route absente ──
//
// Ce geste n'a jamais téléchargé de PDF : la route `GET …/notifications/:id/pdf`
// n'existe pas, et la branche `dossier.notification_pdf_path` attendait un champ
// que rien n'écrit. Il délègue au document de la fiche, composé dans le client
// et ouvert en fenêtre (ADR-003, n° 5.f.74). Son nom est conservé : c'est celui
// que le bouton appelle et que le relevé suit.
export async function execGenerateNotificationPdf(dossierId: unknown): Promise<void> {
  const dossier = execEtat().selectedDossier
    || (execEtat().data.dossiers || []).find((d) => d.id === dossierId)
    || null;
  if (!dossier || !dossier.notification_id) {
    toast(te('aucune_notification_dossier'), 'error');
    return;
  }
  // L'ancien lisait la fiche **sur `window`**, en toutes lettres : absente, elle
  // lève `TypeError`, non `ReferenceError` — on la lit de même (le banc l'a vu).
  await (window.execExportFicheNotification as NonNullable<Window['execExportFicheNotification']>)(dossier.notification_id, true);
}

export async function execReturnDossier(dossierId: unknown): Promise<void> {
  if (!await confirmer(te('confirmer_renvoi_dossier'))) return;
  try {
    await api(`${execApiRacine()}/dossiers/${dossierId}/return`, {
      method: 'PUT',
      body: JSON.stringify({ observations: '' }),
    });
    await rafraichir();
    toast(te('dossier_renvoye'), 'success');
    ouvrirDossier(dossierId);
  } catch (e) {
    console.error('Return dossier error:', e);
    toast(te('err_renvoi'), 'error');
  }
}

/** Une pièce d'annexe, telle que la rédaction la porte. */
interface AnnexeDossier {
  intitule: string;
  contenu: string;
  files: { filename: string; path: string }[];
}

export function _collectDossierAnnexes(): AnnexeDossier[] {
  const annexes: AnnexeDossier[] = [];
  document.querySelectorAll('#dossier_annexes_list > .dossier-annexe-item').forEach((item) => {
    const intitule = item.querySelector<HTMLInputElement>('.annexe-intitule')?.value || '';
    const contenu = item.querySelector<HTMLInputElement>('.annexe-contenu')?.value || '';
    const files: { filename: string; path: string }[] = [];
    item.querySelectorAll<HTMLElement>('.annexe-files span[data-path]').forEach((sp) => {
      files.push({ filename: sp.dataset.filename || '', path: sp.dataset.path || '' });
    });
    annexes.push({ intitule, contenu, files });
  });
  return annexes;
}

export async function execSaveDossier(dossierId: unknown, silent?: unknown): Promise<void> {
  const data: Record<string, unknown> = {};

  // Le type de rapport, au-dessus des sections.
  const typeEl = document.getElementById('dossier_type_rapport') as Champ;
  const typeLibreEl = document.getElementById('dossier_type_rapport_autre') as Champ;
  if (typeEl) data.type_rapport = typeEl.value;
  if (typeLibreEl) data.type_rapport_autre = typeLibreEl.value;

  // L'introduction.
  const descEl = document.getElementById('dossier_description_activite') as Champ;
  const objEl = document.getElementById('dossier_objet_activite') as Champ;
  const datesEl = document.getElementById('dossier_dates_activite') as Champ;
  const equipeEl = document.getElementById('dossier_equipe_inspection') as Champ;
  const aspectsEl = document.getElementById('dossier_aspects_couverts') as Champ;
  const refEl = document.getElementById('dossier_referentiel') as Champ;
  if (descEl) data.description_activite = descEl.value;
  if (objEl) data.objet_activite = objEl.value;
  if (datesEl) data.dates_activite = datesEl.value;
  if (equipeEl) data.equipe_inspection = equipeEl.value;
  if (aspectsEl) data.aspects_couverts = aspectsEl.value;
  if (refEl) data.referentiel = refEl.value;

  // La synthèse.
  const pfEl = document.getElementById('dossier_points_forts') as Champ;
  const pfaEl = document.getElementById('dossier_points_faibles') as Champ;
  const oppEl = document.getElementById('dossier_opportunites') as Champ;
  const rgEl = document.getElementById('dossier_resume_global') as Champ;
  if (pfEl) data.synthese_points_forts = pfEl.value;
  if (pfaEl) data.synthese_points_faibles = pfaEl.value;
  if (oppEl) data.opportunites_amelioration = oppEl.value;
  if (rgEl) data.resume_global_constatations = rgEl.value;

  // La conclusion.
  const concEl = document.getElementById('dossier_conclusion') as Champ;
  if (concEl) data.conclusion = concEl.value;

  // Les checklists.
  const checklistsEl = document.getElementById('dossier_checklists_list');
  if (checklistsEl) {
    const checklists: { filename: string; path: string | undefined }[] = [];
    checklistsEl.querySelectorAll<HTMLElement>('div[data-path]').forEach((div) => {
      checklists.push({ filename: div.querySelector('span')?.textContent || '', path: div.dataset.path });
    });
    data.checklists = checklists;
  }

  // Les annexes, structurées.
  const annexesEl = document.getElementById('dossier_annexes_list');
  if (annexesEl) {
    data.annexes = _collectDossierAnnexes();
  }

  // Rien à enregistrer : on le dit, sauf en silence.
  if (Object.keys(data).length === 0) {
    if (!silent) toast(te('aucun_champ_a_enregistrer'), 'info');
    return;
  }

  try {
    await api(`${execApiRacine()}/dossiers/${dossierId}`, { method: 'PUT', body: JSON.stringify(data) });
    // L'état local suit.
    if (execEtat().selectedDossier) {
      Object.assign(execEtat().selectedDossier as object, data);
    }
    await rafraichir();
    if (!silent) {
      toast(te('brouillon_enregistre_ok'), 'success');
    }
  } catch (e) {
    console.error('Save dossier error:', e);
    if (!silent) toast(te('err_sauvegarde'), 'error');
  }
}

export async function execCloseDossier(dossierId: unknown): Promise<void> {
  if (!await confirmer(te('confirmer_cloture_dossier'))) return;
  try {
    await api(`${execApiRacine()}/dossiers/${dossierId}/close`, { method: 'PUT' });
    await rafraichir();
    toast(te('dossier_cloture_ok'), 'success');
    fermerVolet();
    dessinerPage();
  } catch (e) {
    console.error('Close dossier error:', e);
    toast(te('err_cloture'), 'error');
  }
}

// ── Les suppressions, réservées à l'administration ──

export async function execDeleteConstatation(fncId: unknown): Promise<void> {
  if (!await confirmer(te('confirm_delete_constatation'))) return;
  try {
    await api(`${execApiRacine()}/constatations/${fncId}`, { method: 'DELETE' });
    await rafraichir();
    // Si la rédaction d'un dossier est ouverte, on y reste et on ramène la
    // section « Constatations » sous les yeux ; sinon on redessine la page. Le
    // marqueur est le conteneur des sections de rédaction.
    const openDossier = document.getElementById('dossier_redaction_sections');
    const dId = execEtat().selectedDossier?.id;
    if (openDossier && dId && typeof window.execSwitchRedactionSubtab === 'function') {
      window.execSwitchRedactionSubtab(dId, 'constatations');
    } else {
      dessinerPage();
    }
  } catch (e) {
    console.error('Delete constatation error:', e);
    annonceSocle(te('err_suppression'), 'error');
  }
}

// ── Supprimer un dossier : la référence saisie, comme aux États ──
//
// `DELETE /dossiers/:id` supprime le dossier, **puis la notification et tous
// ses échanges**. Le même effet, offert par le menu « États », exige de saisir
// la référence de l'activité : celui-ci l'exige aussi, depuis le n° 5.f.73.
// Reste une asymétrie que le code ne décide pas : le serveur réserve ce chemin
// aux administrateurs, la suppression des États au super-administrateur.
export async function execDeleteDossier(dossierId: unknown): Promise<void> {
  const d = (execEtat().data.dossiers || []).find((x) => x.id === dossierId) || {};
  const reference = String(d.reference || d.notification_ref || '').trim();
  // Sans référence, rien à faire saisir : on refuse plutôt que de retomber sur
  // le oui/non, qui est précisément ce qu'on vient de fermer.
  if (!reference) {
    annonceSocle(te('suppression_impossible') || te('err_suppression'), 'error');
    return;
  }
  const saisi = await confirmerProcessus({
    titre: te('supprimer_dossier_titre'),
    message: `${te('supprimer_dossier_message')} ${te('saisir_reference_pour_confirmer')
      .replace('{ref}', reference)}`,
    libelle: te('supprimer_definitivement'),
    saisie: { label: te('reference_du_dossier'), placeholder: reference },
  });
  if (saisi === false) return;
  if (String(saisi).trim() !== reference) {
    annonceSocle(te('reference_non_conforme'), 'error');
    return;
  }
  try {
    await api(`${execApiRacine()}/dossiers/${dossierId}`, { method: 'DELETE' });
    // Le dossier supprimé était peut-être le dernier vu : l'écran le retient
    // après la fermeture de son volet, et le rafraîchissement redemanderait au
    // serveur ce qu'on vient de lui faire supprimer.
    if (execEtat().selectedDossier?.id === dossierId) execEtat().selectedDossier = null;
    await rafraichir();
    dessinerPage();
  } catch (e) {
    console.error('Delete dossier error:', e);
    annonceSocle(te('err_suppression'), 'error');
  }
}

// `execSendRapport` a été retiré avec l'onglet mort qui seul l'appelait : même
// route et même méthode que `execSendRapportValidated`, sans confirmation ni
// message (`exec-activites.js`, « L'onglet « Rapports » du volet a été
// retiré »).
