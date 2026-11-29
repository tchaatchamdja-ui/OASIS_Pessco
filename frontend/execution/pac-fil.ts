// OASIS — « Exécution de la Surveillance » (SURV) : le fil d'avancement du
// suivi des PAC, les champs suivis de l'amendement et leurs motifs, les blocs
// repliables (ADR-003, 5.c — n° 5.f.164).
//
// Portage, à la lettre, du début d'`exec-pac.js`.
import { esc, escAttr, icones, te } from './partage';
import type {
  AcceptationPac, ChampSuivi, CloturePac, EvaluationAnac, InfoPac, MotifPac, VerificationPac,
} from './pac-types';

// ══════════════════════════════════════
//  Fil d'avancement du Suivi des PAC
// ══════════════════════════════════════
// Quatre étapes, chacune bornée par un jalon vérifiable :
//   Soumission     transmission de la constatation → soumission du PAC par le prestataire
//   Acceptation    soumission du PAC → acceptation du plan par l'AAC
//   Mise en oeuvre acceptation du plan → acceptation des preuves de mise en oeuvre
//   Clôture        l'AAC solde la constatation
// Un PAC renvoyé au prestataire ramène le fil à l'étape Soumission.
//
// Un `const` du premier niveau dans l'ancien : une globale lexicale, que
// personne d'autre ne lisait (mesuré). Locale à ce module.
const EXEC_PAC_ETAPES = [
  { id: 'soumission', cle: 'pac_etape_soumission' },
  { id: 'acceptation', cle: 'pac_etape_acceptation' },
  { id: 'mise_oeuvre', cle: 'pac_etape_mise_oeuvre' },
  { id: 'cloture', cle: 'pac_etape_cloture' },
];

/** L'état du fil : les étapes faites, la courante. */
export interface EtatFilPac {
  faites: Record<string, boolean>;
  soldee: boolean;
  rejete: boolean;
  courante: string | null;
}

export function execPacEtat(statut: unknown, evaluationANAC: EvaluationAnac | null | undefined, submitInfo: InfoPac | null | undefined): EtatFilPac {
  const acceptation: AcceptationPac = (evaluationANAC && evaluationANAC.acceptation) || {};
  const verification: VerificationPac = (evaluationANAC && evaluationANAC.verification) || {};
  const cloture: CloturePac = (evaluationANAC && evaluationANAC.cloture) || {};

  const soldee = statut === 'soldee';
  const rejete = statut === 'pac_rejetee';
  // Le statut fait foi autant que la saisie : un PAC porté à « pac_valide »
  // est accepté, même si le bloc d'évaluation a été vidé par un
  // enregistrement antérieur. Sans cela le circuit se retrouvait bloqué,
  // sans action ni côté AAC ni côté prestataire.
  const valide = statut === 'pac_valide';
  // Le PAC a été soumis au moins une fois — un renvoi annule ce jalon, le
  // prestataire devant soumettre de nouveau.
  const soumis = !rejete && (statut === 'pac_soumis' || valide || soldee || !!submitInfo
    || acceptation.accepte === 'OUI');
  const accepte = acceptation.accepte === 'OUI' || valide || soldee;
  // Preuves de mise en oeuvre acceptées : prononcé explicite de l'AAC,
  // isolement et risques traités, ou mise en oeuvre déclarée effective.
  const preuvesAcceptees = verification.preuves_acceptees === 'OUI'
    || (verification.isolement_realise === 'OUI' && verification.risques_traites === 'OUI')
    || cloture.mise_en_oeuvre_effective === 'OUI';

  const faites: Record<string, boolean> = {
    soumission: soumis,
    acceptation: accepte,
    // Une constatation soldée a nécessairement franchi la mise en oeuvre.
    mise_oeuvre: (accepte && preuvesAcceptees) || soldee,
    cloture: soldee,
  };
  return {
    faites,
    soldee,
    rejete,
    courante: EXEC_PAC_ETAPES.map((e) => e.id).find((id) => !faites[id]) || null,
  };
}

export function execPacFilHtml(statut: unknown, evaluationANAC: EvaluationAnac | null | undefined, submitInfo: InfoPac | null | undefined, actionsHtml: unknown): string {
  const etat = execPacEtat(statut, evaluationANAC, submitInfo);
  const etapes = EXEC_PAC_ETAPES.map((e) => {
    const cls = ['eval-step', 'exec-pac-step',
      etat.faites[e.id] ? 'done' : '',
      // Un PAC renvoyé signale le retour à l'étape Soumission en rouge.
      !etat.faites[e.id] && etat.courante === e.id && etat.rejete && e.id === 'soumission' ? 'rejected' : '',
      !etat.faites[e.id] && etat.courante === e.id && !(etat.rejete && e.id === 'soumission') ? 'current' : '',
    ].filter(Boolean).join(' ');
    const label = te(e.cle);
    return `<div class="${cls}" title="${escAttr(label)}">${esc(label)}</div>`;
  }).join('');
  return `<div class="exec-proc-barre exec-pac-barre">
        <div class="eval-steps exec-proc-fil">${etapes}</div>
        ${actionsHtml ? `<div class="exec-proc-actions-etape">${actionsHtml}</div>` : ''}
    </div>`;
}

// ══════════════════════════════════════
//  Amendement du PAC : champs suivis et motifs
// ══════════════════════════════════════
// Comparés à la dernière version acceptée du plan. Toute divergence lève un
// drapeau et réclame le motif de la modification avant toute soumission.
//
// Un `const` du premier niveau dans l'ancien : une globale lexicale, que
// `exec-pac-suivi.js` lit **par son nom nu**. Un paquet ne crée pas de globale
// lexicale : le sas la pose sur `window`, où le nom nu la trouve — le même
// tableau, au même moment (n° 5.f.164).
export const EXEC_PAC_CHAMPS_SUIVIS: ChampSuivi[] = [
  { cle: 'cause_primaire', id: 'pac_cause_primaire', libelle: 'cause_root', ancre: 'pac_cause_primaire' },
  { cle: 'action_curative', id: 'pac_action_curative', libelle: 'action_curative_correction', ancre: 'pac_action_curative' },
  { cle: 'curative_date_prevue', id: 'pac_curative_date_prevue', libelle: 'date_prevue_curative', ancre: 'pac_action_curative' },
  { cle: 'actions_correctives', id: 'pac_actions_correctives', libelle: 'action_corrective_prevention', ancre: 'pac_actions_correctives' },
  { cle: 'corrective_date_prevue', id: 'pac_corrective_date_prevue', libelle: 'date_prevue_corrective', ancre: 'pac_actions_correctives' },
];

// Locale à ce module, comme `EXEC_PAC_ETAPES`.
const EXEC_PAC_MOTIFS = [
  'motif_nouvelle_cause', 'motif_nouvelle_action', 'motif_refonte_action',
  'motif_modification_date', 'motif_observations_aac', 'motif_correction_mineure', 'motif_autres',
];

/** Un champ du DOM, lu par sa valeur comme l'ancien. */
type Saisie = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

// Bloc posé sous le champ : drapeau, intitulé du champ, motif, précision.
export function _execPacMotifHtml(champ: ChampSuivi, valeurInitiale: unknown, motif: MotifPac | null | undefined, editable: unknown, modifie: unknown): string {
  const m: MotifPac = motif || {};
  const autre = m.motif === 'motif_autres';
  if (!editable) {
    // Lecture seule (AAC, versions figées) : le motif enregistré s'affiche
    // tel quel, précédé du drapeau.
    if (!m.motif) return '';
    const texte = m.motif === 'motif_autres' ? (m.precision || te('motif_autres')) : te(m.motif);
    return `<div class="exec-pac-motif visible" data-cle="${champ.cle}">
            <span class="exec-pac-drapeau" title="${te('champ_amende')}">${icones().flag || '⚑'}</span>
            <span class="exec-pac-motif-champ">${te(champ.libelle)}</span>
            <span class="exec-pac-motif-valeur">${esc(texte)}</span>
        </div>`;
  }
  return `<div class="exec-pac-motif${(modifie || m.motif) ? ' visible' : ''}" id="motif_bloc_${champ.cle}" data-cle="${champ.cle}"
                 data-initial="${escAttr(valeurInitiale || '')}">
        <span class="exec-pac-drapeau" title="${te('champ_amende')}">${icones().flag || '⚑'}</span>
        <span class="exec-pac-motif-champ">${te(champ.libelle)}</span>
        <select class="form-input exec-pac-motif-select" id="motif_sel_${champ.cle}"
                onchange="execPacMotifChange('${champ.cle}')">
            <option value="">${te('motif_choisir')}</option>
            ${EXEC_PAC_MOTIFS.map((k) => `<option value="${k}"${m.motif === k ? ' selected' : ''}>${te(k)}</option>`).join('')}
        </select>
        <input type="text" class="form-input exec-pac-motif-precision" id="motif_txt_${champ.cle}"
               placeholder="${te('motif_preciser')}" value="${escAttr(m.precision || '')}"${autre ? '' : ' hidden'}>
    </div>`;
}

// Affiche ou masque le champ de précision selon le motif retenu.
export function execPacMotifChange(cle: unknown): void {
  const sel = document.getElementById(`motif_sel_${cle}`) as HTMLSelectElement | null;
  const txt = document.getElementById(`motif_txt_${cle}`) as HTMLInputElement | null;
  if (!sel || !txt) return;
  txt.hidden = sel.value !== 'motif_autres';
  // Le signalement rouge s'efface dès que le motif est renseigné.
  if (sel.value) sel.classList.remove('exec-pac-manquant');
  if (!txt.hidden) { txt.oninput = () => txt.classList.toggle('exec-pac-manquant', !txt.value.trim()); txt.focus(); }
}

// Un champ suivi vient d'être touché : le bloc de motif suit la divergence
// avec la version acceptée, sans reconstruire le formulaire.
export function execPacSurveillerChamp(cle: unknown): void {
  const champ = EXEC_PAC_CHAMPS_SUIVIS.find((c) => c.cle === cle);
  const saisie = champ && document.getElementById(champ.id) as Saisie | null;
  const bloc = document.getElementById(`motif_bloc_${cle}`);
  if (!saisie || !bloc) return;
  const modifie = String(saisie.value || '').trim() !== String(bloc.dataset.initial || '').trim();
  bloc.classList.toggle('visible', modifie);
  saisie.classList.toggle('exec-pac-champ-amende', modifie);
  if (!modifie) {
    const sel = document.getElementById(`motif_sel_${cle}`) as HTMLSelectElement | null;
    const txt = document.getElementById(`motif_txt_${cle}`) as HTMLInputElement | null;
    if (sel) sel.value = '';
    if (txt) { txt.value = ''; txt.hidden = true; }
  }
}

/** Les motifs saisis, et les champs amendés restés sans motif. */
export interface MotifsSaisis {
  motifs: Record<string, MotifPac>;
  manquants: { champ: ChampSuivi; motif: string }[];
}

// Motifs saisis, et champs amendés restés sans motif.
export function _execPacMotifs(): MotifsSaisis {
  const motifs: Record<string, MotifPac> = {};
  const manquants: { champ: ChampSuivi; motif: string }[] = [];
  EXEC_PAC_CHAMPS_SUIVIS.forEach((champ) => {
    const bloc = document.getElementById(`motif_bloc_${champ.cle}`);
    const saisie = document.getElementById(champ.id) as Saisie | null;
    if (!bloc || !saisie) return;
    if (String(saisie.value || '').trim() === String(bloc.dataset.initial || '').trim()) return;
    const motif = ((document.getElementById(`motif_sel_${champ.cle}`) || {}) as { value?: string }).value || '';
    const precision = (((document.getElementById(`motif_txt_${champ.cle}`) || {}) as { value?: string }).value || '').trim();
    if (!motif || (motif === 'motif_autres' && !precision)) {
      manquants.push({ champ, motif });
      return;
    }
    motifs[champ.cle] = { motif, precision: motif === 'motif_autres' ? precision : '' };
  });
  return { motifs, manquants };
}

// Bloc repliable des versions du PAC : le bandeau porte l'état de son bloc.
export function execPacBlocToggle(bouton: HTMLElement | null | undefined): void {
  const bloc = bouton && bouton.parentElement;
  if (!bloc) return;
  const ouvert = bloc.classList.toggle('ouvert');
  (bouton as HTMLElement).setAttribute('aria-expanded', String(ouvert));
}

// Volet des commentaires de suivi : replié par défaut, déplié à la demande.
export function execPacVoletToggle(): void {
  const volet = document.getElementById('execPacVolet');
  if (!volet) return;
  const ouvert = volet.classList.toggle('ouvert');
  const poignee = volet.querySelector('.exec-pac-volet-poignee') as HTMLElement | null;
  if (poignee) {
    poignee.setAttribute('aria-expanded', String(ouvert));
    poignee.title = ouvert ? te('volet_replier') : te('volet_deplier');
  }
}
