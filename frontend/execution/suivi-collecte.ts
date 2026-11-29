// OASIS — « Exécution de la Surveillance » (SURV) : ce que le formulaire du
// PAC rassemble avant un enregistrement — l'évaluation de l'Autorité, le plan,
// les motifs tels qu'affichés (ADR-003, 5.c — n° 5.f.165).
//
// Portage, à la lettre, d'`exec-pac-suivi.js`.
import { collecterPreuves, execEtat } from './partage';
import type { ActionPac, ChampSuivi, EvaluationAnac, EvaluationPac, MotifPac } from './pac-types';
import { _collectCommentairesSuivi, _collectSuivis } from './suivi-commentaires';

declare const EXEC_PAC_CHAMPS_SUIVIS: ChampSuivi[];

/** Un champ de saisie du formulaire. */
type Saisie = HTMLInputElement | HTMLTextAreaElement;
export function _collectEvaluationANAC(): EvaluationAnac {
  // Ce que l'écran ne porte plus (isolement, traitement des risques, prononcé
  // sur les preuves) reste tel qu'enregistré : la saisie ne l'efface pas.
  const ancienne: EvaluationAnac = (((execEtat().selectedConstatation?.commentaire_evaluation || {}) as EvaluationPac).evaluation_anac) || {};
  const coche = (id: string) => ((document.getElementById(id) as HTMLInputElement | null)?.checked ? 'OUI' : '');
  return {
    acceptation: {
      ...(ancienne.acceptation || {}),
      accepte: coche('anac_pac_accepte'),
      date: (document.getElementById('anac_date_acceptation') as Saisie | null)?.value || ''
    },
    verification: {
      ...(ancienne.verification || {}),
      suivis: _collectSuivis() || (ancienne.verification || {}).suivis || [],
      preuves_mise_oeuvre: collecterPreuves('anac_preuves_mise_oeuvre_list'),
      verification_terrain: !!(document.getElementById('anac_verif_terrain') as HTMLInputElement | null)?.checked,
    },
    cloture: {
      ...(ancienne.cloture || {}),
      mise_en_oeuvre_effective: coche('anac_mise_effective'),
      date_solde: (document.getElementById('anac_date_solde') as Saisie | null)?.value || '',
      solde_par: (document.getElementById('anac_solde_par') as Saisie | null)?.value || ''
    }
  };
}

export function _collectFullEvalData(): EvaluationPac {
  // Preserve any pre-existing rejet_info from the loaded constatation.
  const prev = execEtat().selectedConstatation?.commentaire_evaluation;
  let prevObj: EvaluationPac = {};
  if (prev) {
    if (typeof prev === 'object') prevObj = prev;
    else { try { prevObj = JSON.parse(prev); } catch (e) { prevObj = {}; } }
  }
  const out: EvaluationPac = {
    evaluation_anac: _collectEvaluationANAC(),
    // Le fil de commentaires reprend les échanges de l'ancienne table :
    // ils y sont repris à l'affichage, la table n'a plus lieu d'être.
    suivi_commentaires: _collectCommentairesSuivi() || prevObj.suivi_commentaires || [],
  };
  if (prevObj.rejet_info) out.rejet_info = prevObj.rejet_info;
  return out;
}

export function _collectPACData(): { actions_correctives: ActionPac[] } {
  return {
    actions_correctives: [{
      cause_primaire: (document.getElementById('pac_cause_primaire') as Saisie | null)?.value || '',
      action_curative: (document.getElementById('pac_action_curative') as Saisie | null)?.value || '',
      curative_date_prevue: (document.getElementById('pac_curative_date_prevue') as Saisie | null)?.value || '',
      curative_preuves: collecterPreuves('pac_curative_preuves_list'),
      actions_correctives: (document.getElementById('pac_actions_correctives') as Saisie | null)?.value || '',
      corrective_date_prevue: (document.getElementById('pac_corrective_date_prevue') as Saisie | null)?.value || '',
      corrective_preuves: collecterPreuves('pac_corrective_preuves_list'),
      // Motifs d'amendement : ceux affichés à l'écran s'ils existent —
      // un brouillon les conserve, même incomplets —, sinon ceux déjà
      // enregistrés avec le plan.
      motifs_amendement: _execPacMotifsSaisis()
        || (execEtat().selectedConstatation?.actions_correctives || [{}])[0]?.motifs_amendement || null,
    }]
  };
}

// Motifs tels qu'affichés, sans exiger qu'ils soient complets : c'est ce
// qu'un enregistrement en brouillon doit retenir. `null` hors amendement.
export function _execPacMotifsSaisis(): Record<string, MotifPac> | null {
  if (!document.getElementById(`motif_sel_${(EXEC_PAC_CHAMPS_SUIVIS[0] as ChampSuivi).cle}`)) return null;
  const motifs: Record<string, MotifPac> = {};
  EXEC_PAC_CHAMPS_SUIVIS.forEach((champ) => {
    const sel = document.getElementById(`motif_sel_${champ.cle}`) as HTMLSelectElement | null;
    const bloc = document.getElementById(`motif_bloc_${champ.cle}`);
    if (!sel || !bloc || !bloc.classList.contains('visible')) return;
    const motif = sel.value || '';
    if (!motif) return;
    const precision = (((document.getElementById(`motif_txt_${champ.cle}`) || {}) as { value?: string }).value || '').trim();
    motifs[champ.cle] = { motif, precision: motif === 'motif_autres' ? precision : '' };
  });
  return motifs;
}
