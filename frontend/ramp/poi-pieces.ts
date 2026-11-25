// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les pièces jointes de la fiche POI : leur
// liste, leur formulaire, leur envoi, leur remplacement et leur retrait (ADR-003, 5.c — n° 5.f.149).
// Converti à la lettre depuis `ramp-poi-actions.js`.
import {
  arg, attr, champRequis, confirmer, esc, horodatage, icones, memoriserDefilement, messageDe,
  rampAfficherModal, rampApi, rampApiRacine, rampEtat, rampFermerModal, rampToast, rt, taille,
} from './partage';
import type { FicheEnCours, PiecePoi } from './etat';
import {
  rampEnregistrerPoi,
} from './poi-actions';
import {
  rampVoletPoi,
} from './poi-fiche';

// ══════════════════════════════════════
//  Pièces jointes
// ══════════════════════════════════════
// Les preuves recueillies sur l'aire de trafic. Chacune porte son intitulé et,
// si besoin, un commentaire. Elles se remplacent et se retirent tant que la
// fiche n'a pas été transmise à l'exploitant : après, elles font partie de ce
// qui lui a été notifié.

// Ce que le serveur accepte, redit ici pour prévenir avant l'envoi.
export const RAMP_PIECES_EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.heic',
  '.docx', '.doc', '.xlsx', '.xls', '.csv', '.txt', '.zip'];
export const RAMP_PIECE_TAILLE_MAX = 25 * 1024 * 1024;

export const rampPoiPiecesModifiables = (): boolean => {
  const p = rampEtat().poiEnCours || {};
  return rampEtat().poi.peutSaisir && !p.transmis_le;
};

export function rampPoiPieces(): string {
  const p = rampEtat().poiEnCours || {};
  const pieces = p.pieces || [];
  const modifiable = rampPoiPiecesModifiables();

  // La colonne porte l'intitulé donné à la pièce, et lui seul : le nom du
  // fichier déposé se retrouve sur le bouton de téléchargement.
  const ligne = (pj: PiecePoi): string => `<tr>
        <td><strong>${esc(pj.intitule)}</strong></td>
        <td class="ramp-desc">${pj.commentaire ? esc(pj.commentaire) : '—'}</td>
        <td class="ramp-desc">${esc(pj.depose_par)}<div>${esc(horodatage(pj.depose_le))}</div></td>
        <td class="ramp-cell-actions">
            <a class="btn btn-outline btn-sm ramp-btn-icone"
               title="Télécharger ${attr(pj.nom_origine)} (${attr(taille(pj.taille))})"
               href="${rampApiRacine()}/poi/${attr(p.id)}/pieces/${attr(pj.id)}/fichier">${icones().download}</a>
            ${modifiable ? `
            <button class="btn btn-outline btn-sm ramp-btn-icone" title="${rt('modifier_remplacer')}" aria-label="${rt('modifier_remplacer')}"
                    onclick="rampOuvrirPiece(${arg(pj.id)})">${icones().edit}</button>
            <button class="btn btn-outline btn-sm ramp-btn-icone" style="color:#dc2626;border-color:#dc2626;"
                    onclick="rampSupprimerPiece(${arg(pj.id)})" title="${rt('supprimer')}" aria-label="${rt('supprimer')}">${icones().delete}</button>` : ''}
        </td>
    </tr>`;

  return `
    <div class="ramp-actions-bar">
        <strong style="font-size:.9rem;">${rt('par_pieces_jointes')}</strong>
        <span class="ramp-sous-titre">
            ${pieces.length} pièce${pieces.length > 1 ? 's' : ''}${modifiable
                ? '' : ' · fiche transmise, les pièces ne se modifient plus'}
        </span>
        <span style="flex:1;"></span>
        ${modifiable ? `<button class="btn btn-outline btn-sm" onclick="rampOuvrirPiece()">
            ${icones().add} Ajouter une pièce</button>` : ''}
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table">
                <thead><tr>
                    <th style="width:32%;">${rt('c_intitule')}</th>
                    <th>Commentaire</th>
                    <th style="width:180px;">${rt('deposee_par')}</th>
                    <th style="width:130px;text-align:center;">Actions</th>
                </tr></thead>
                <tbody>${pieces.length ? pieces.map(ligne).join('')
                    : `<tr><td colspan="4" class="ramp-table-vide">
                        ${rt(modifiable ? 'aucune_preuve_attachee' : 'aucune_piece_jointe')}
                       </td></tr>`}</tbody>
            </table>
        </div>
    </div>`;
}

export function rampOuvrirPiece(id?: string): void {
  const p = rampEtat().poiEnCours || {};
  const pj = id ? (p.pieces || []).find((x) => x.id === id) : null;
  rampEtat().pieceEnCours = pj ? { ...pj } : null;
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${pj ? 'Modifier la pièce' : 'Ajouter une pièce'}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <div class="ramp-champ">
                    <label>${rt('intitule_piece')}</label>
                    <input class="ramp-input" id="rampPieceIntitule"
                           placeholder="${rt('ex_photo')}"
                           value="${attr((pj || {}).intitule || '')}">
                </div>
                <div class="ramp-champ">
                    <label>Commentaire</label>
                    <textarea class="ramp-input" id="rampPieceCommentaire" rows="3"
                              placeholder="${rt('objet_piece')}"
                              >${esc((pj || {}).commentaire || '')}</textarea>
                </div>
                <div class="ramp-champ">
                    <label>${pj ? 'Remplacer le fichier (facultatif)' : 'Fichier'}</label>
                    <input class="ramp-input" type="file" id="rampPieceFichier">
                    ${pj ? `<div class="ramp-desc" style="margin-top:.3rem;">
                        Fichier actuel : ${esc(pj.nom_origine)} · ${esc(taille(pj.taille))}</div>` : ''}
                </div>
                <p class="ramp-note">
                    ${rt('formats_acceptes')}
                </p>
                <p class="ramp-erreur" id="rampPieceErreur"></p>
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">Annuler</button>
                <button class="btn btn-primary btn-sm" onclick="rampEnregistrerPiece()">
                    ${icones().check} Enregistrer</button>
            </div>
        </div>
    </div>`);
}

export async function rampEnregistrerPiece(): Promise<void> {
  const p = rampEtat().poiEnCours || {};
  const pj = rampEtat().pieceEnCours;
  const err = document.getElementById('rampPieceErreur') as HTMLElement;
  const intitule = ((document.getElementById('rampPieceIntitule') || {}) as HTMLInputElement).value || '';
  const commentaire = ((document.getElementById('rampPieceCommentaire') || {}) as HTMLTextAreaElement).value || '';
  const fichier = ((document.getElementById('rampPieceFichier') || {}) as HTMLInputElement).files
    ? ((document.getElementById('rampPieceFichier') as HTMLInputElement).files as FileList)[0] : null;
  if (!pj && !fichier) { err.textContent = 'Choisissez un fichier'; return; }
  if (!intitule.trim() && !fichier) { err.textContent = champRequis('intitule'); return; }
  // La fiche doit exister avant de recevoir une pièce : un brouillon jamais
  // enregistré n'a pas d'identifiant auquel rattacher un fichier.
  if (!p.id && !await rampEnregistrerPoi(true)) return;

  // Contrôles avant l'envoi : un refus du serveur pour une raison qu'on peut
  // voir d'ici ne vaut pas un aller-retour.
  if (fichier) {
    const ext = `.${(fichier.name.split('.').pop() || '').toLowerCase()}`;
    if (!RAMP_PIECES_EXTENSIONS.includes(ext)) {
      err.textContent = `Format non accepté (${RAMP_PIECES_EXTENSIONS.join(', ')})`;
      return;
    }
    if (fichier.size > RAMP_PIECE_TAILLE_MAX) {
      err.textContent = `Fichier trop volumineux : ${taille(fichier.size)} pour 25 Mo au plus`;
      return;
    }
  }

  const fd = new FormData();
  fd.append('intitule', intitule);
  fd.append('commentaire', commentaire);
  if (fichier) fd.append('file', fichier);
  const url = `${rampApiRacine()}/poi/${(rampEtat().poiEnCours as FicheEnCours).id}/pieces${pj ? `/${pj.id}` : ''}`;
  try {
    const r = await fetch(url, { method: 'POST', credentials: 'same-origin', body: fd });
    // La réponse n'est pas toujours du JSON : un intermédiaire réseau, une
    // page d'erreur d'hébergeur ou une coupure rendent du texte. On lit
    // d'abord, on interprète ensuite — sinon l'agent lit « JSON.parse »
    // au lieu de la cause.
    const brut = await r.text();
    let rep: { status?: unknown; error?: string } = {};
    try { rep = brut ? JSON.parse(brut) : {}; } catch (e) { rep = {}; }
    if (!r.ok || !rep.status) {
      throw new Error(rep.error
        || `Envoi refusé (HTTP ${r.status}${brut ? ` — ${brut.slice(0, 120)}` : ''})`);
    }
    rampFermerModal();
    await rampRechargerPieces();
    rampToast(pj ? rt('m_piece_maj') : rt('m_piece_ajoutee'));
  } catch (e) { err.textContent = messageDe(e) || rt('m_enregistrement_impossible'); }
}

export async function rampSupprimerPiece(id: string): Promise<void> {
  const p = rampEtat().poiEnCours || {};
  const pj = (p.pieces || []).find((x) => x.id === id) || {};
  if (!await confirmer(rt('confirmer_suppr_piece', pj.intitule || ''))) return;
  try {
    await rampApi(`/poi/${p.id}/pieces/${id}`, { method: 'DELETE' });
    await rampRechargerPieces();
    rampToast(rt('piece_supprimee'));
  } catch (e) { rampToast(messageDe(e) || rt('m_suppression_impossible'), 'error'); }
}

// Seule la liste des pièces se recharge : le reste de la fiche est à l'écran,
// et une saisie en cours ne doit pas s'y perdre.
export async function rampRechargerPieces(): Promise<void> {
  const p = rampEtat().poiEnCours as FicheEnCours;
  if (!p || !p.id) return;
  try {
    const r = await rampApi(`/poi/${p.id}/pieces`) as { pieces?: PiecePoi[] };
    p.pieces = r.pieces || [];
  } catch (e) { rampToast(messageDe(e) || rt('m_pieces_indisponibles'), 'error'); }
  const zone = document.getElementById('rampPoiPieces');
  if (!zone) { rampVoletPoi(); return; }
  const rendreDefilement = memoriserDefilement();
  zone.innerHTML = rampPoiPieces();
  rendreDefilement();
}
