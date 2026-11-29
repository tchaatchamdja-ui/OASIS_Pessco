// OASIS — « Exécution de la Surveillance » (SURV) : les décisions sur le PAC —
// le brouillon, la soumission, le renvoi, les modes de la mise en oeuvre et
// leur soumission, le prononcé sur les preuves, l'acceptation, le solde
// (ADR-003, 5.c — n° 5.f.165).
//
// Portage, à la lettre, de la fin d'`exec-pac-suivi.js`.
import {
  api, confirmerDe, execApiRacine, execEtat, fenetreCommentaireDe, jour, messageDe, motifsPac, ouvrirPac,
  rafraichir, te, toastDe,
} from './partage';
import type { ActionPac, ChampSuivi, ConstatationPac, MotifPac } from './pac-types';
import { _collectFullEvalData, _collectPACData } from './suivi-collecte';
import { _execPublierCommentairesSuivi } from './suivi-commentaires';

declare const EXEC_PAC_CHAMPS_SUIVIS: ChampSuivi[];
// ── Brouillon: PUT without changing status ───────────────────────
export async function execSaveDraftPAC(fncId: unknown): Promise<void> {
  const pac = _collectPACData();
  const evalData = _collectFullEvalData();
  try {
    await api(`${execApiRacine()}/constatations/${fncId}`, {
      method: 'PUT',
      body: JSON.stringify({
        actions_correctives: pac.actions_correctives,
        commentaire_evaluation: evalData
      })
    });
    toastDe()(te('brouillon_enregistre'), 'success');
    await rafraichir();
    ouvrirPac(fncId);
  } catch (e) {
    console.error('Save draft PAC error:', e);
  }
}

// ── Soumettre pour Validation (Postulant) ────────────────────────
export async function execSubmitPAC(fncId: unknown): Promise<void> {
  const pac = _collectPACData();
  const evalData = _collectFullEvalData();
  // Detect modified fields by comparing current form values with saved PAC
  const fnc: ConstatationPac = execEtat().selectedConstatation || {};
  const prevPac: ActionPac = (fnc.actions_correctives || [])[0] || {};
  const newPac: ActionPac = pac.actions_correctives[0] || {};
  const fieldLabels = {
    cause_primaire: te('item_cause'),
    action_curative: te('item_action_curative'),
    curative_date_prevue: te('item_date_curative'),
    actions_correctives: te('item_action_corrective'),
    corrective_date_prevue: te('item_date_corrective')
  };
  const modifiedFields = [];
  for (const [key, label] of Object.entries(fieldLabels)) {
    const prev = ((prevPac[key] || '') as { toString(): string }).toString().trim();
    const curr = ((newPac[key] || '') as { toString(): string }).toString().trim();
    if (curr !== prev) modifiedFields.push(label);
  }
  // Build submit_info (green notification, replaces rejet_info)
  const user = execEtat().user || {};
  const auteur = `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || user.username || '';
  evalData.submit_info = {
    date: jour(),
    auteur,
    motif: modifiedFields.length > 0 ? modifiedFields.join(', ') : te('aucune_modification')
  };
  // Clear any previous rejet_info since postulant is resubmitting
  delete evalData.rejet_info;
  try {
    await api(`${execApiRacine()}/constatations/${fncId}/submit-pac`, {
      method: 'PUT',
      body: JSON.stringify({
        actions_correctives: pac.actions_correctives,
        evaluation: evalData
      })
    });
    await rafraichir();
    ouvrirPac(fncId);
  } catch (e) {
    console.error('Submit PAC error:', e);
  }
}

// ── Renvoyer au postulant (AAC) ──────────────────────────────────
export async function execReturnPACtoPostulant(fncId: unknown): Promise<void> {
  if (!await confirmerDe()(te('confirm_renvoyer'))) return;
  const user = execEtat().user || {};
  const auteur = `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || user.username || 'AAC';
  const evalData = _execPublierCommentairesSuivi(_collectFullEvalData());
  // Build motif from items that have comments
  const itemsComments = evalData.items_comments || {};
  const itemLabels = {
    cause_primaire: te('item_cause'),
    action_curative: te('item_action_curative'),
    date_curative: te('item_date_curative'),
    preuves_curative: te('item_preuves_curative'),
    action_corrective: te('item_action_corrective'),
    date_corrective: te('item_date_corrective'),
    preuves_corrective: te('item_preuves_corrective')
  };
  const commentedItems = [];
  for (const [key, label] of Object.entries(itemLabels)) {
    if (itemsComments[key] && itemsComments[key].length > 0) commentedItems.push(label);
  }
  evalData.rejet_info = {
    date: jour(),
    auteur,
    motif: commentedItems.length > 0 ? commentedItems.join(', ') : ''
  };
  // Clear any previous submit_info since AAC is rejecting
  delete evalData.submit_info;
  try {
    await api(`${execApiRacine()}/constatations/${fncId}/reject-pac`, {
      method: 'PUT',
      body: JSON.stringify({
        motif: evalData.rejet_info.motif,
        commentaire_evaluation: evalData
      })
    });
    toastDe()(te('pac_renvoye_titre'), 'success');
    await rafraichir();
    // Refresh the slider with the updated FNC state
    const updated = (execEtat().data.constatations || []).find(c => c.id === fncId);
    if (updated) execEtat().selectedConstatation = updated;
    ouvrirPac(fncId);
  } catch (e) {
    console.error('Return PAC error:', e);
    toastDe()((e && messageDe(e)) || te('err_renvoi_pac'), 'error');
  }
}

// ── Étape Mise en oeuvre (prestataire) ───────────────────────────
// Choix du mode d'écriture. Un second clic sur le même bouton le referme.
// Les deux modes se cumulent : chaque bouton ouvre ou referme le sien.
// Renoncer à l'amendement rend le plan à sa version acceptée — y compris ce
// qu'un enregistrement en brouillon avait déjà écrit. Les preuves déposées
// entre-temps ne relèvent pas de l'amendement : elles sont conservées.
export async function execPacModeEdition(fncId: unknown, mode: string): Promise<void> {
  const EXEC_STATE = execEtat();
  const courants = (EXEC_STATE.pacMode && EXEC_STATE.pacMode.fncId === fncId)
    ? (EXEC_STATE.pacMode.modes || []) : [];
  const actif = courants.includes(mode);
  if (!actif && mode === 'amendement') await _execPacAssurerEmpreinte(fncId);
  if (actif && mode === 'amendement') {
    if (!await confirmerDe()(te('confirm_quitter_amendement'))) return;
    await _execPacRetablirPlanAccepte(fncId);
  }
  const modes = actif ? courants.filter((m) => m !== mode) : courants.concat([mode]);
  EXEC_STATE.pacMode = modes.length ? { fncId, modes } : null;
  ouvrirPac(fncId);
}

// Empreinte du plan accepté : posée à l'acceptation depuis cette version du
// module. Les constatations acceptées auparavant n'en ont pas — on la prend
// alors à l'entrée en amendement, avant toute modification : le plan en base
// est encore celui que l'AAC a accepté.
export async function _execPacAssurerEmpreinte(fncId: unknown): Promise<void> {
  const fnc: ConstatationPac = execEtat().selectedConstatation || {};
  if (fnc.id !== fncId || fnc.statut !== 'pac_valide') return;
  if (((fnc.pac_accepte || {}).actions_correctives || []).length) return;
  const empreinte = { date: new Date().toISOString(), actions_correctives: fnc.actions_correctives || [] };
  try {
    await api(`${execApiRacine()}/constatations/${fncId}`, {
      method: 'PUT',
      body: JSON.stringify({ pac_accepte: empreinte }),
    });
    fnc.pac_accepte = empreinte;             // disponible sans attendre le rechargement
    await rafraichir();
  } catch (e) {
    console.error('Empreinte du plan accepté :', e);
  }
}

// Remet les champs amendables à leur valeur acceptée et efface les motifs.
export async function _execPacRetablirPlanAccepte(fncId: unknown): Promise<void> {
  const fnc: ConstatationPac = execEtat().selectedConstatation || {};
  const accepte = ((fnc.pac_accepte || {}).actions_correctives || [])[0];
  if (!accepte) return;                       // aucune empreinte : rien à rendre
  const courant: ActionPac = (fnc.actions_correctives || [])[0] || {};
  const divergent = EXEC_PAC_CHAMPS_SUIVIS
    .some((c) => String(courant[c.cle] || '').trim() !== String(accepte[c.cle] || '').trim());
  if (!divergent && !courant.motifs_amendement) return;

  // Le plan revient à l'accepté ; les pièces jointes du moment demeurent.
  const rendu: ActionPac = { ...courant };
  EXEC_PAC_CHAMPS_SUIVIS.forEach((c) => { rendu[c.cle] = accepte[c.cle] || ''; });
  rendu.motifs_amendement = null;
  try {
    await api(`${execApiRacine()}/constatations/${fncId}`, {
      method: 'PUT',
      body: JSON.stringify({ actions_correctives: [rendu] }),
    });
    toastDe()(te('plan_retabli'), 'success');
    await rafraichir();
  } catch (e) {
    console.error('Rétablissement du plan accepté :', e);
    toastDe()((e && messageDe(e)) || te('err_retablissement_plan'), 'error');
  }
}

// Soumission depuis l'étape Mise en oeuvre.
//   preuves    : le plan reste tel quel, seules les preuves partent ; le
//                circuit demeure à « Mise en oeuvre ».
//   amendement : le plan est rouvert ; l'acceptation tombe et le circuit
//                revient à « Acceptation ». L'ancien plan est versionné.
export async function execSoumettreMiseEnOeuvre(fncId: unknown, mode: unknown): Promise<void> {
  const amendement = mode === 'amendement';

  // Amendement : tout champ divergent de la version acceptée doit porter son
  // motif. Sans quoi la soumission ne part pas.
  let motifsAmendement: Record<string, MotifPac> | null = null;
  if (amendement) {
    const { motifs, manquants } = motifsPac();
    if (manquants.length) {
      // Chaque motif absent est encerclé de rouge ; le premier reçoit le
      // curseur.
      document.querySelectorAll('.exec-pac-manquant')
        .forEach((e) => e.classList.remove('exec-pac-manquant'));
      manquants.forEach((m) => {
        const champ = document.getElementById(m.motif === 'motif_autres'
          ? `motif_txt_${m.champ.cle}` : `motif_sel_${m.champ.cle}`);
        if (champ) champ.classList.add('exec-pac-manquant');
      });
      // `manquants` n'est pas vide : la branche le garde.
      const premier = manquants[0] as (typeof manquants)[number];
      const cible = document.getElementById(premier.motif === 'motif_autres'
        ? `motif_txt_${premier.champ.cle}` : `motif_sel_${premier.champ.cle}`);
      if (cible) { cible.scrollIntoView({ block: 'center' }); cible.focus(); }
      toastDe()(`${te('motif_manquant')} : ${manquants.map((m) => te(m.champ.libelle)).join(', ')}`, 'warning');
      return;
    }
    motifsAmendement = motifs;
  }

  if (!await confirmerDe()(amendement ? te('confirm_soumettre_amendement') : te('confirm_soumettre_preuves'))) return;

  const pac = _collectPACData();
  if (amendement && pac.actions_correctives[0]) {
    pac.actions_correctives[0].motifs_amendement = motifsAmendement;
  }
  const evalData = _collectFullEvalData();
  const user = execEtat().user || {};
  const auteur = `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || user.username || '';
  const aujourdhui = jour();

  try {
    if (amendement) {
      // L'acceptation est remise en jeu : le serveur la vide et archive
      // le plan précédent. Le bandeau de dépôt de preuves n'a plus cours.
      delete evalData.preuves_info;
      delete evalData.rejet_info;
      evalData.submit_info = { date: aujourdhui, auteur, motif: te('pac_amende') };
      await api(`${execApiRacine()}/constatations/${fncId}/submit-pac`, {
        method: 'PUT',
        body: JSON.stringify({ actions_correctives: pac.actions_correctives, evaluation: evalData, amendement: true }),
      });
      toastDe()(te('pac_amende_soumis'), 'success');
    } else {
      evalData.preuves_info = { date: aujourdhui, auteur };
      // De nouvelles preuves annulent le refus précédent.
      delete evalData.preuves_refus;
      const anacP = evalData.evaluation_anac || (evalData.evaluation_anac = {});
      if ((anacP.verification || {}).preuves_acceptees === 'NON') {
        anacP.verification = { ...anacP.verification, preuves_acceptees: '' };
      }
      await api(`${execApiRacine()}/constatations/${fncId}/submit-preuves`, {
        method: 'PUT',
        body: JSON.stringify({ actions_correctives: pac.actions_correctives, evaluation: evalData }),
      });
      toastDe()(te('preuves_soumises'), 'success');
    }
    execEtat().pacMode = null;
    await rafraichir();
    const maj = (execEtat().data.constatations || []).find((c) => c.id === fncId);
    if (maj) execEtat().selectedConstatation = maj;
    ouvrirPac(fncId);
  } catch (e) {
    console.error('Soumission mise en oeuvre error:', e);
    toastDe()((e && messageDe(e)) || te('err_soumission'), 'error');
  }
}

// ── Étape Mise en oeuvre : prononcé de l'AAC sur les preuves ─────
// Refus : le circuit reste à la mise en oeuvre, un bandeau rouge porte le
// motif, et le prestataire reprend la main pour déposer de nouvelles preuves.
export function execPreuvesNonAcceptables(fncId: unknown): void {
  fenetreCommentaireDe()(te('preuves_non_acceptables'), '#dc2626', async (motif) => {
    const user = execEtat().user || {};
    const auteur = `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || user.username || 'AAC';
    const evalData = _execPublierCommentairesSuivi(_collectFullEvalData());
    const anac = evalData.evaluation_anac || (evalData.evaluation_anac = {});
    anac.verification = { ...(anac.verification || {}), preuves_acceptees: 'NON' };
    evalData.preuves_refus = { date: jour(), auteur, motif };
    delete evalData.preuves_info;
    try {
      await api(`${execApiRacine()}/constatations/${fncId}`, {
        method: 'PUT',
        body: JSON.stringify({ commentaire_evaluation: evalData }),
      });
      toastDe()(te('preuves_refusees'), 'success');
      await rafraichir();
      ouvrirPac(fncId);
    } catch (e) {
      console.error('Refus des preuves :', e);
      toastDe()((e && messageDe(e)) || te('err_refus_preuves'), 'error');
    }
  });
}

// Acceptation : l'étape « Mise en oeuvre » se ferme et la clôture s'ouvre.
// Si l'AAC a coché « À vérifier sur le terrain », un bandeau l'annonce.
export async function execAccepterPreuves(fncId: unknown): Promise<void> {
  const terrain = !!(document.getElementById('anac_verif_terrain') as HTMLInputElement | null)?.checked;
  if (!await confirmerDe()(terrain ? te('confirm_accepter_preuves_terrain') : te('confirm_accepter_preuves'))) return;
  const user = execEtat().user || {};
  const auteur = `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || user.username || 'AAC';
  const evalData = _execPublierCommentairesSuivi(_collectFullEvalData());
  const anac = evalData.evaluation_anac || (evalData.evaluation_anac = {});
  anac.verification = {
    ...(anac.verification || {}),
    preuves_acceptees: 'OUI',
    verification_terrain: terrain,
    date_acceptation_preuves: jour(),
    acceptees_par: auteur,
  };
  delete evalData.preuves_refus;
  try {
    await api(`${execApiRacine()}/constatations/${fncId}`, {
      method: 'PUT',
      body: JSON.stringify({ commentaire_evaluation: evalData }),
    });
    toastDe()(te('preuves_acceptees_ok'), 'success');
    await rafraichir();
    ouvrirPac(fncId);
  } catch (e) {
    console.error('Acceptation des preuves :', e);
    toastDe()((e && messageDe(e)) || te('err_acceptation_preuves'), 'error');
  }
}

// Annuler : les saisies non enregistrées sont abandonnées et le formulaire se
// recharge tel qu'il est en base. Il ne se referme pas.
export async function execAnnulerSaisiePAC(fncId: unknown): Promise<void> {
  if (!await confirmerDe()(te('confirm_annuler_saisie'))) return;
  ouvrirPac(fncId);
}

// Étape Clôture : l'AAC rend la main au prestataire en rouvrant la mise en
// oeuvre — l'acceptation des preuves est retirée, le motif est consigné.
export function execRenvoyerMiseEnOeuvre(fncId: unknown): void {
  fenetreCommentaireDe()(te('renvoyer_mise_oeuvre'), '#dc2626', async (motif) => {
    const user = execEtat().user || {};
    const auteur = `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || user.username || 'AAC';
    const evalData = _execPublierCommentairesSuivi(_collectFullEvalData());
    const anac = evalData.evaluation_anac || (evalData.evaluation_anac = {});
    anac.verification = {
      ...(anac.verification || {}),
      preuves_acceptees: '', date_acceptation_preuves: '', acceptees_par: '',
    };
    anac.cloture = { ...(anac.cloture || {}), mise_en_oeuvre_effective: '' };
    evalData.retour_mise_oeuvre = { date: jour(), auteur, motif };
    try {
      await api(`${execApiRacine()}/constatations/${fncId}`, {
        method: 'PUT',
        body: JSON.stringify({ commentaire_evaluation: evalData }),
      });
      toastDe()(te('renvoye_mise_oeuvre'), 'success');
      await rafraichir();
      ouvrirPac(fncId);
    } catch (e) {
      console.error('Renvoi à la mise en oeuvre :', e);
      toastDe()((e && messageDe(e)) || te('err_renvoi'), 'error');
    }
  });
}

// ── Accepter le PAC (AAC) ────────────────────────────────────────
// `avecPreuves` = faux : seul le plan d'actions est accepté ; l'étape
// « Mise en oeuvre » s'ouvre et attend les preuves.
// `avecPreuves` = vrai : plan et preuves acceptés d'un même geste ; les deux
// étapes se ferment et le circuit se présente à la clôture.
export async function execAccepterPAC(fncId: unknown, avecPreuves: unknown): Promise<void> {
  const question = avecPreuves ? te('confirm_accepter_pac_preuves') : te('confirm_accepter_pac');
  if (!await confirmerDe()(question)) return;

  const evalData = _execPublierCommentairesSuivi(_collectFullEvalData());
  const anac = evalData.evaluation_anac || (evalData.evaluation_anac = {});
  const aujourdhui = jour();

  anac.acceptation = { ...(anac.acceptation || {}), accepte: 'OUI' };
  if (!anac.acceptation.date) anac.acceptation.date = aujourdhui;

  if (avecPreuves) {
    const user = execEtat().user || {};
    anac.verification = {
      ...(anac.verification || {}),
      preuves_acceptees: 'OUI',
      date_acceptation_preuves: aujourdhui,
      acceptees_par: `${user.prenom || ''} ${user.nom || ''}`.trim() || user.username || 'AAC',
    };
  }
  // Le plan est accepté : la mention de renvoi n'a plus lieu d'être.
  delete evalData.rejet_info;

  try {
    await api(`${execApiRacine()}/constatations/${fncId}/validate-pac`, {
      method: 'PUT',
      body: JSON.stringify({ evaluation: evalData }),
    });
    toastDe()(avecPreuves ? te('pac_preuves_acceptes') : te('pac_accepte_ok'), 'success');
    await rafraichir();
    const maj = (execEtat().data.constatations || []).find((c) => c.id === fncId);
    if (maj) execEtat().selectedConstatation = maj;
    ouvrirPac(fncId);
  } catch (e) {
    console.error('Accepter PAC error:', e);
    toastDe()((e && messageDe(e)) || te('err_acceptation_pac'), 'error');
  }
}

// ── Solder la Constatation (AAC) ─────────────────────────────────
export async function execCloseFNC(fncId: unknown): Promise<void> {
  if (!await confirmerDe()(te('confirm_solder'))) return;
  const evalData = _execPublierCommentairesSuivi(_collectFullEvalData());
  try {
    await api(`${execApiRacine()}/constatations/${fncId}/close`, {
      method: 'PUT',
      body: JSON.stringify({ evaluation: evalData })
    });
    await rafraichir();
    ouvrirPac(fncId);
  } catch (e) {
    console.error('Close FNC error:', e);
  }
}
