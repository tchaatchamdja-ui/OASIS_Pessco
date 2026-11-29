// OASIS — « Exécution de la Surveillance » (SURV) : le contexte du volet de
// suivi d'un PAC — les droits et l'état du circuit, les données affichées, les
// fabriques qui dépendent du mode d'édition, les boutons du fil
// (ADR-003, 5.c — n° 5.f.164).
//
// Portage, à la lettre, du milieu d'`exec-pac.js`. Le formulaire est le plus
// dense du module : on sépare ce qui se calcule (les droits, les données) de ce
// qui s'écrit (chaque section de l'écran, `pac-sections.ts`). Toutes les
// fabriques reçoivent le même contexte `c`.
import { dateLisible, esc, estAAC, execEtat, icones, te } from './partage';
import { EXEC_PAC_CHAMPS_SUIVIS, _execPacMotifHtml, execPacEtat } from './pac-fil';
import { _execPreuveHtml } from './pac-preuves';
import type {
  AcceptationPac, ActionPac, CloturePac, CommentaireSuivi, ConstatationPac, EvaluationAnac,
  EvaluationPac, MotifPac, PreuvePac, VerificationPac,
} from './pac-types';

// Droits et état du circuit : qui écrit quoi, à quelle étape.
export function _execPacDroits(fnc: ConstatationPac, fncId: unknown) {
  // ── Role + status flags ──────────────────────────────────────────
  const isAAC = estAAC();
  const isPostulant = !isAAC;
  const statut = fnc.statut || 'ouvert';
  const isSoldee = statut === 'soldee';
  const isPACSoumis = statut === 'pac_soumis';
  const isPACRejete = statut === 'pac_rejetee';
  const isOuverte = statut === 'ouvert' || statut === 'ouverte';

  // ── Évaluation de l'AAC : lue tôt, le fil et les droits d'écriture en dépendent ──
  let evalData: EvaluationPac = {};
  if (fnc.commentaire_evaluation) {
    if (typeof fnc.commentaire_evaluation === 'object') {
      evalData = fnc.commentaire_evaluation;
    } else {
      try { evalData = JSON.parse(fnc.commentaire_evaluation) as EvaluationPac; } catch (e) {
        evalData = { legacy_comment: fnc.commentaire_evaluation };
      }
    }
  }
  const evaluationANAC: EvaluationAnac = evalData.evaluation_anac || {};
  const submitInfo = evalData.submit_info || null;
  const etatFil = execPacEtat(statut, evaluationANAC, submitInfo);

  // Étape « Mise en oeuvre », côté prestataire : deux modes d'écriture, choisis
  // par bouton. `preuves` n'ouvre que le dépôt des preuves ; `amendement`
  // rouvre tout le plan et remettra l'acceptation en jeu à la soumission.
  const EXEC_STATE = execEtat();
  const modePac: string[] = (EXEC_STATE.pacMode && EXEC_STATE.pacMode.fncId === fncId)
    ? (EXEC_STATE.pacMode.modes || []) : [];
  const enMiseEnOeuvre = isPostulant && !isSoldee && etatFil.courante === 'mise_oeuvre';
  if (!enMiseEnOeuvre && modePac.length) EXEC_STATE.pacMode = null;
  // Les deux modes se cumulent. À la soumission, l'amendement l'emporte :
  // le plan repart en acceptation, preuves comprises.
  const modes: string[] = enMiseEnOeuvre ? modePac : [];
  const modeAmendement = modes.includes('amendement');
  const modePreuves = modes.includes('preuves');
  const modeSoumission = modeAmendement ? 'amendement' : (modePreuves ? 'preuves' : null);

  // PAC fields are filled ONLY by the postulant (applicant). AAC users always see them read-only.
  const pacEditable = !isSoldee && isPostulant
    && (isOuverte || isPACRejete || modeAmendement);
  // Dépôt des preuves : ouvert aussi quand le plan est figé mais que le
  // prestataire a demandé à joindre ses preuves de mise en oeuvre.
  const preuvesEditable = pacEditable || modePreuves;
  // L'évaluation n'a pas d'objet tant que le plan n'est pas soumis : les
  // « Résultats du Suivi » et les commentaires restent en lecture seule
  // jusqu'à l'étape Acceptation.
  const evaluationOuverte = etatFil.faites.soumission;
  const aacEditable = isAAC && !isSoldee && evaluationOuverte;
  // Postulant only sees the AAC evaluation section once the FNC is soldée.
  const showAACSection = isAAC || isSoldee;

  const pacRO = pacEditable ? '' : 'readonly';
  const aacRO = aacEditable ? '' : 'readonly';
  const aacDis = aacEditable ? '' : 'disabled';
  const lockedBg = (editable: unknown): string => editable ? '' : 'background:var(--bg);';
  return {
    isAAC, isPostulant, statut, isSoldee, isPACSoumis, isPACRejete, isOuverte,
    evalData, evaluationANAC, submitInfo, etatFil, enMiseEnOeuvre, modes,
    modeAmendement, modePreuves, modeSoumission, pacEditable, preuvesEditable,
    evaluationOuverte, aacEditable, showAACSection, pacRO, aacRO, aacDis, lockedBg,
  };
}
export type DroitsPac = ReturnType<typeof _execPacDroits>;

// Données affichées : intitulés résolus, échéance, plan, évaluation et suivi.
export function _execPacDonnees(fnc: ConstatationPac, droits: DroitsPac) {
  const { isAAC, evalData, evaluationANAC } = droits;
  const EXEC_STATE = execEtat();
  // ── Resolve domaine + prestataire ────────────────────────────────
  const domaines = EXEC_STATE.data.domaines || [];
  const domaineObj = domaines.find(d => d.id === fnc.domaine_id || d.code === fnc.domaine_id);
  const domaineName = domaineObj ? domaineObj.nom : (fnc.domaine || fnc.domaine_id || '-');

  const prestataires = EXEC_STATE.data.prestataires || [];
  let prestataireName: unknown = '-';
  if (fnc.prestataire_id) {
    const prestObj = prestataires.find(p => p.id === fnc.prestataire_id);
    prestataireName = prestObj ? prestObj.nom : (fnc.prestataire_nom || fnc.prestataire_id);
  } else if (fnc.prestataire_nom) {
    prestataireName = fnc.prestataire_nom;
  } else if (fnc.dossier_id) {
    const dossiers = EXEC_STATE.data.dossiers || [];
    const rel = dossiers.find(d => d.id === fnc.dossier_id);
    if (rel) prestataireName = rel.prestataire_nom || '-';
  }

  // ── Compute date due ─────────────────────────────────────────────
  let dateDue = fnc.date_due_cloture;
  if (!dateDue || dateDue.length < 8 || isNaN(new Date(dateDue).getTime())) {
    const dl = parseInt(fnc.delai_solde || fnc.delai_correction || '0');
    const dO = fnc.date_ouverture || fnc.date_creation;
    if (dl > 0 && dO) { const d = new Date(dO); d.setDate(d.getDate() + dl); dateDue = d.toISOString().slice(0,10); } else { dateDue = ''; }
  }

  // ── Parse PAC data ───────────────────────────────────────────────
  const actions = fnc.actions_correctives || [];
  const pac: ActionPac = actions[0] || {};

  const acceptation: AcceptationPac = evaluationANAC.acceptation || {};
  const verification: VerificationPac = evaluationANAC.verification || {};
  const cloture: CloturePac = evaluationANAC.cloture || {};
  const itemsComments = evalData.items_comments || {};
  // Commentaires de suivi : le fil courant, précédé des échanges enregistrés
  // item par item dans l'ancienne présentation en table.
  const commentairesSuivi: CommentaireSuivi[] = [
    // Les échanges de l'ancienne table sont réputés transmis.
    ...Object.entries(itemsComments).flatMap(([cle, liste]) => (liste || []).map((c) => ({
      date: c.date || '', auteur: c.auteur || '',
      items: [cle === 'cause_primaire' ? 'cause' : cle], precision: '', texte: c.texte || '',
      publie: true,
    }))),
    ...(evalData.suivi_commentaires || []),
  ]
    .filter((c) => c.publie || isAAC)      // le prestataire ne lit que le transmis
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const rejetInfo = evalData.rejet_info || null;
  const preuvesInfo = evalData.preuves_info || null;
  const preuvesRefus = evalData.preuves_refus || null;
  const retourMiseEnOeuvre = evalData.retour_mise_oeuvre || null;
  const versionsPac = fnc.versions_pac || [];

  return {
    domaineName, prestataireName, dateDue, pac, acceptation, verification, cloture,
    commentairesSuivi, rejetInfo, preuvesInfo, preuvesRefus, retourMiseEnOeuvre, versionsPac,
  };
}
export type DonneesPac = ReturnType<typeof _execPacDonnees>;

// Fabriques dépendant du mode d'édition : motifs d'amendement, preuves, versions.
export function _execPacOutils(fnc: ConstatationPac, c: DroitsPac & DonneesPac) {
  const { pac, modeAmendement, preuvesEditable, versionsPac } = c;
  const pacAccepte: ActionPac = ((fnc.pac_accepte || {}).actions_correctives || [])[0] || pac;
  const motifsEnregistres: Record<string, MotifPac> = pac.motifs_amendement || {};
  const motifBloc = (cle: string): string => {
    const champ = EXEC_PAC_CHAMPS_SUIVIS.find((c) => c.cle === cle);
    if (!champ) return '';
    const initiale = pacAccepte[cle] || '';
    const modifie = String(pac[cle] || '').trim() !== String(initiale).trim();
    return _execPacMotifHtml(champ, initiale, motifsEnregistres[cle], modeAmendement, modifie);
  };
  const surveille = (cle: string): string => (modeAmendement
    ? `oninput="execPacSurveillerChamp('${cle}')" onchange="execPacSurveillerChamp('${cle}')"` : '');
  // Champ déjà divergent à l'ouverture (brouillon enregistré avant soumission).
  const classeAmendee = (cle: string): string => (modeAmendement
    && String(pac[cle] || '').trim() !== String(pacAccepte[cle] || '').trim()
    ? ' exec-pac-champ-amende' : '');

  const renderProofList = (proofs: unknown, containerId: string, editable: unknown): string => {
    if (!proofs || !Array.isArray(proofs) || proofs.length === 0) return '';
    return (proofs as (PreuvePac | string)[])
      .map((p, i) => _execPreuveHtml(typeof p === 'string' ? { filename: p } : p, i + 1, editable))
      .join('');
  };

  const renderUploadZone = (prefix: string, listId: string, editable: unknown): string => {
    if (!editable) return '';
    return `<div style="margin-top:0.35rem;padding:0.5rem;border:2px dashed var(--border);border-radius:6px;text-align:center;color:var(--text-muted);cursor:pointer;font-size:0.75rem;" onclick="execUploadPACProof('${prefix}')">
            ${icones().upload} ${te('upload_zone')}
            <input type="file" id="${prefix}_input" style="display:none;" multiple onchange="execHandlePACProofUpload(this.files, '${listId}')">
        </div>`;
  };
  const renderVersionsPac = (): string => {
    if (!versionsPac.length) return '';
    const ligne = (libelle: string, valeur: string): string => valeur
      ? `<div style="margin-top:0.3rem;"><span style="color:var(--text-muted);font-size:0.7rem;text-transform:uppercase;">${libelle}</span><div>${valeur}</div></div>`
      : '';
    return `<div class="exec-pac-versions">
            <button type="button" class="exec-pac-versions-bandeau" aria-expanded="false"
                    onclick="execPacBlocToggle(this)">
                <span class="exec-pac-versions-pastille">${versionsPac.length}</span>
                <span class="exec-pac-versions-titre">${te('versions_pac')}</span>
                <span class="exec-pac-versions-chevron">${icones().chevronDown}</span>
            </button>
            <div class="exec-pac-versions-corps">
                ${versionsPac.map((v, i) => {
                    const p: ActionPac = (v.actions_correctives || [])[0] || {};
                    const acc: { date?: string } = v.acceptation || {};
                    const detail = [
                        `${te('amende_le')} ${dateLisible((v.date || '').slice(0, 10))}`,
                        v.auteur ? esc(v.auteur) : '',
                        acc.date ? `${te('date_acceptation')} ${dateLisible(acc.date)}` : '',
                    ].filter(Boolean).join(' · ');
                    return `<div class="exec-pac-version">
                        <button type="button" class="exec-pac-versions-bandeau" aria-expanded="false"
                                onclick="execPacBlocToggle(this)">
                            <span class="exec-pac-versions-titre">${te('version_n')} ${i + 1}
                                <span style="font-weight:normal;color:var(--text-muted);">— ${detail}</span>
                            </span>
                            <span class="exec-pac-versions-chevron">${icones().chevronDown}</span>
                        </button>
                        <div class="exec-pac-version-corps">
                            ${ligne(te('cause_root'), esc(p.cause_primaire || ''))}
                            ${ligne(te('action_curative_correction'), esc(p.action_curative || ''))}
                            ${ligne(te('action_corrective_prevention'), esc(p.actions_correctives || ''))}
                        </div>
                    </div>`;
                }).join('')}
            </div>
        </div>`;
  };
  return { motifBloc, surveille, classeAmendee, renderProofList, renderUploadZone, renderVersionsPac };
}
export type OutilsPac = ReturnType<typeof _execPacOutils>;

/** Le contexte entier, que reçoivent les fabriques de sections. */
export type ContextePac = { fnc: ConstatationPac; fncId: unknown } & DroitsPac & DonneesPac & OutilsPac;

// Boutons du circuit, portés par la ligne du fil d'avancement.
export function _execPacActionsFil(c: ContextePac): string {
  const {
    fncId, isAAC, isPostulant, isOuverte, isPACRejete, isPACSoumis,
    isSoldee, enMiseEnOeuvre, modes, modeSoumission, etatFil,
  } = c;
  let filActions = '';
  if (isPostulant && (isOuverte || isPACRejete)) {
    filActions = `<button class="btn btn-primary btn-sm" onclick="execSubmitPAC('${fncId}')">${icones().send} ${te('soumettre')}</button>`;
  } else if (isPostulant && isPACSoumis) {
    // État désactivé : le PAC attend l'examen de l'AAC.
    filActions = `<button class="btn btn-primary btn-sm" disabled title="${te('pac_soumis')}">${icones().send} ${te('soumettre')}</button>`;
  }
  // Étape Mise en oeuvre, côté prestataire : joindre les preuves, rouvrir le
  // plan, ou les deux. La soumission n'a de sens qu'un mode au moins choisi.
  if (enMiseEnOeuvre) {
    const btn = (mode: string, cle: string): string => `<button class="btn btn-sm ${modes.includes(mode) ? 'btn-primary' : 'btn-outline'}"
            aria-pressed="${modes.includes(mode)}" onclick="execPacModeEdition('${fncId}', '${mode}')">${te(cle)}</button>`;
    filActions += ` ${btn('preuves', 'ajouter_preuves')}`;
    filActions += ` ${btn('amendement', 'amender_pac')}`;
    filActions += modeSoumission
      ? ` <button class="btn btn-primary btn-sm" onclick="execSoumettreMiseEnOeuvre('${fncId}', '${modeSoumission}')">${icones().send} ${te('soumettre')}</button>`
      : ` <button class="btn btn-primary btn-sm" disabled title="${te('choisir_mode_pac')}">${icones().send} ${te('soumettre')}</button>`;
  }
  if (isAAC && isPACSoumis) {
    filActions += ` <button class="btn btn-danger btn-sm" onclick="execReturnPACtoPostulant('${fncId}')">${icones().x} ${te('renvoyer')}</button>`;
  }
  // Étape Mise en oeuvre, côté AAC : statuer sur les preuves déposées.
  if (isAAC && !isSoldee && etatFil.courante === 'mise_oeuvre') {
    filActions += ` <button class="btn btn-danger btn-sm" onclick="execPreuvesNonAcceptables('${fncId}')">${icones().x} ${te('preuves_non_acceptables')}</button>`;
    filActions += ` <button class="btn btn-success btn-sm" onclick="execAccepterPreuves('${fncId}')">${icones().check} ${te('acceptation')}</button>`;
  }
  // Étape Clôture, côté AAC : renvoyer à la mise en oeuvre, ou clôturer.
  if (isAAC && !isSoldee && etatFil.courante === 'cloture') {
    filActions += ` <button class="btn btn-danger btn-sm" onclick="execRenvoyerMiseEnOeuvre('${fncId}')">${icones().x} ${te('renvoyer')}</button>`;
    filActions += ` <button class="btn btn-success btn-sm" onclick="execCloseFNC('${fncId}')">${icones().check} ${te('cloturer')}</button>`;
  }
  // Étape Acceptation, côté AAC : accepter le plan seul, ou plan et preuves.
  // Le second jalon clôt d'un coup l'acceptation et la mise en oeuvre.
  if (isAAC && isPACSoumis && etatFil.courante === 'acceptation') {
    filActions += ` <button class="btn btn-success btn-sm" onclick="execAccepterPAC('${fncId}', false)">${icones().check} ${te('accepter_pac')}</button>`;
    filActions += ` <button class="btn btn-success btn-sm" onclick="execAccepterPAC('${fncId}', true)">${icones().check} ${te('accepter_pac_preuves')}</button>`;
  }
  return filActions;
}
