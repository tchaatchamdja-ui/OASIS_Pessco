// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : suivi d'un
// écart — l'évaluation de l'autorité, ses suivis, et le volet des preuves
// (ADR-003, 5.c — n° 5.f.145).
//
// La seconde moitié de `ramp-pac.js`, séparée du plan pour tenir sous les six
// cents lignes. Les deux fichiers se lisent l'un l'autre, et seulement au
// moment de l'appel : le paquet les aplatit dans une même portée.
//
// Converti à la lettre depuis `ramp-pac.js` : les mêmes gardes, dans le même
// ordre, les mêmes requêtes, le même HTML au caractère près.
import {
  type EcartSuivi, type EvaluationPac, type PreuvePac, arg, attr, confirmer, dateCourte, esc, estAdmin,
  estRegional, horodatage, icones, loadData, memoriserDefilement, messageErreur, peutContribuer,
  rampAfficherModal, rampAfficherSlider, rampApi, rampApiRacine, rampEtat,
  rampFermerModal, rampToast, rt, taille,
} from './partage';
import {
  rampEcartDe, rampPacPreuves, rampPacReperes, rampPacSoumis, rampVoletPac, messageDe,
} from './pac';
import { RAMP_PIECE_TAILLE_MAX } from './poi-pieces';

// ══════════════════════════════════════
//  Évaluation et suivi (réservé à l'AAC)
// ══════════════════════════════════════
// Ce que l'autorité prononce sur le plan : acceptation, suivis successifs,
// vérification sur site. Le panneau se replie sur le côté, comme celui des
// commentaires de validation de la fiche d'inspection.

export const rampPacPeutEvaluer = (): unknown => estAdmin() || estRegional();
export const rampPacEvaluation = (): EvaluationPac => {
  const e = rampEtat().pacEnCours || {} as EcartSuivi;
  const ev = e.evaluation || {};
  return {
    acceptation: ev.acceptation || {},
    verification: ev.verification || {},
    cloture: ev.cloture || {},
  };
};

export function rampPacEvaluationHtml(): string {
  const ev = rampPacEvaluation();
  const suivis = ev.verification.suivis || [];
  const peut = rampPacPeutEvaluer();
  // Un suivi s'amende tant que le plan n'a pas été soumis.
  const amendable = peut && !rampPacSoumis(rampEtat().pacEnCours || {});
  const replie = rampEtat().pacEvaluationRepliee;

  if (replie) {
    return `<button class="ramp-poi-commentaires-poignee pleine" type="button"
                title="${attr(rt('deplier'))}" onclick="rampPacBasculerEvaluation()">
            ${icones().chevron}
            <span class="ramp-poi-commentaires-titre-replie">${rt('pac_evaluation')}${
  suivis.length ? ` (${suivis.length})` : ''}</span>
        </button>`;
  }

  return `
    <button class="ramp-poi-commentaires-poignee" type="button" title="${attr(rt('replier'))}"
            onclick="rampPacBasculerEvaluation()">${icones().chevron}</button>
    <div class="ramp-poi-commentaires-corps">
        <div class="ramp-poi-commentaires-bandeau">
            <span class="ramp-poi-commentaires-pastille">i</span>
            <strong>${rt('pac_evaluation')}</strong>
            <span class="ramp-poi-commentaires-compte">${suivis.length}</span>
        </div>
        <div class="ramp-poi-commentaires-contenu">
            ${suivis.length ? suivis.map((x) => `
                <div class="ramp-poi-commentaire-lu">
                    <i>${esc(horodatage(x.date))} · ${esc(x.auteur || '—')}${
  x.modifie_le ? ` · modifié le ${esc(horodatage(x.modifie_le))}` : ''}</i>
                    ${rampEtat().pacSuiviEdite === x.id ? `
                    <textarea class="ramp-input" id="rampPacSuiviEdition" rows="2">${esc(x.texte)}</textarea>
                    <div class="ramp-poi-commentaires-actions" style="margin-top:.3rem;">
                        <button class="btn btn-primary btn-sm"
                                onclick="rampPacEnregistrerSuivi(${arg(x.id)})">${rt('enregistrer')}</button>
                        <button class="btn btn-outline btn-sm"
                                onclick="rampPacEditerSuivi('')">Annuler</button>
                    </div>`
    : `<div class="ramp-desc">${esc(x.texte)}</div>
                    ${amendable ? `<div class="ramp-poi-commentaires-actions" style="margin-top:.25rem;">
                        <button class="btn btn-outline btn-sm"
                                onclick="rampPacEditerSuivi(${arg(x.id)})">${rt('modifier')}</button>
                        <button class="btn btn-outline btn-sm" style="color:#dc2626;border-color:#dc2626;"
                                onclick="rampPacSupprimerSuivi(${arg(x.id)})">Retirer</button>
                    </div>` : ''}`}
                </div>`).join('')
    : `<p class="ramp-sous-titre">${rt('aucun_suivi_consigne')}</p>`}
            ${peut ? `
            <div class="ramp-champ" style="margin-top:.5rem;">
                <textarea class="ramp-input" id="rampPacSuiviTexte" rows="2"
                          placeholder="${rt('objet_suivi')}"></textarea>
            </div>
            <div class="ramp-poi-commentaires-actions">
                <button class="btn btn-primary btn-sm"
                        onclick="rampPacAjouterSuivi('rampPacSuiviTexte')">${rt('ajouter')}</button>
            </div>` : ''}
        </div>
    </div>`;
}

export function rampPacBasculerEvaluation(): void {
  rampEtat().pacEvaluationRepliee = !rampEtat().pacEvaluationRepliee;
  const zone = document.getElementById('rampPacEvaluation');
  if (!zone) { rampVoletPac(); return; }
  const rendreDefilement = memoriserDefilement();
  zone.className = `ramp-poi-commentaires${rampEtat().pacEvaluationRepliee ? ' replie' : ''}`;
  zone.innerHTML = rampPacEvaluationHtml();
  rendreDefilement();
}

// Résultats du suivi : acceptation du plan, preuves recueillies par
// l'autorité, et clôture de l'écart.
export function rampPacResultatsHtml(): string {
  const ev = rampPacEvaluation();
  const peut = rampPacPeutEvaluer();
  const d = peut ? '' : 'disabled';

  return `
    <div class="ramp-card ramp-card-bandeau ramp-pac-resultats-carte">
        <div class="ramp-card-entete">
            <span class="ramp-card-lettre">C</span>${rt('pac_resultats')}
            ${ev.cloture.effective === 'OUI' || ev.cloture.date_solde ? `<span class="ramp-poi-envoi-etat">
                Écart soldé${ev.cloture.date_solde ? ` le ${esc(dateCourte(ev.cloture.date_solde))}` : ''}</span>` : ''}
        </div>
        <div class="ramp-poi-envoi-corps">
            <div class="ramp-pac-resultats">
                <div class="ramp-pac-bloc">
                    <div class="ramp-pac-bloc-titre">${rt('pac_commentaire_suivi')}</div>
                    ${peut ? `
                    <div class="ramp-pac-suivi-saisie">
                        <textarea class="ramp-input" id="rampPacSuiviResultats" rows="2"
                                  placeholder="${rt('saisir_suivi')}"></textarea>
                        <button class="btn btn-primary btn-sm"
                                onclick="rampPacAjouterSuivi('rampPacSuiviResultats')">${rt('ajouter')}</button>
                    </div>`
    : '<p class="ramp-sous-titre" style="margin:0;">' + rt('reserve_valideur') + '</p>'}
                </div>
                <div class="ramp-pac-bloc">
                    <div class="ramp-pac-bloc-titre">${rt('pac_preuves')}</div>
                    ${rampPacPreuves('verification', peut, true)}
                </div>
                <div class="ramp-pac-bloc">
                    <div class="ramp-pac-bloc-titre">${rt('pac_cloture_ecart')}</div>
                    <div class="ramp-champ">
                        <label>${rt('pac_date_solde')}</label>
                        <input class="ramp-input" type="date" ${d} value="${attr(ev.cloture.date_solde || '')}"
                               onchange="rampPacEvaluer({ date_solde: this.value })">
                    </div>
                    <div class="ramp-champ">
                        <label>${rt('pac_solde_par')}</label>
                        <input class="ramp-input" ${d} value="${attr(ev.cloture.solde_par || '')}"
                               onchange="rampPacEvaluer({ solde_par: this.value })">
                    </div>
                </div>
            </div>
        </div>
    </div>`;
}

export async function rampPacEvaluer(patch: unknown): Promise<void> {
  const e = rampEtat().pacEnCours as EcartSuivi;
  try {
    await rampApi(`/ecarts/${e.id}/evaluation`, { method: 'PUT', body: JSON.stringify(patch) });
    await loadData();
    rampEtat().pacEnCours = rampEcartDe(e.id);
    rampVoletPac();
    rampToast(rt('evaluation_enregistree'));
  } catch (x) { rampToast(messageDe(x) || rt('m_enregistrement_impossible'), 'error'); }
}

export function rampPacEditerSuivi(id: unknown): void {
  rampEtat().pacSuiviEdite = id || '';
  const zone = document.getElementById('rampPacEvaluation');
  if (!zone) { rampVoletPac(); return; }
  const rendreDefilement = memoriserDefilement();
  zone.innerHTML = rampPacEvaluationHtml();
  rendreDefilement();
}

export async function rampPacEnregistrerSuivi(id: unknown): Promise<void> {
  const e = rampEtat().pacEnCours as EcartSuivi;
  const texte = (((document.getElementById('rampPacSuiviEdition') || {}) as { value?: string }).value || '').trim();
  if (!texte) { rampToast(rt('commentaire_vide'), 'error'); return; }
  try {
    await rampApi(`/ecarts/${e.id}/evaluation/suivi/${id}`, {
      method: 'PUT', body: JSON.stringify({ texte }),
    });
    rampEtat().pacSuiviEdite = '';
    await loadData();
    rampEtat().pacEnCours = rampEcartDe(e.id);
    rampVoletPac();
    rampToast(rt('suivi_modifie'));
  } catch (x) { rampToast(messageDe(x) || rt('m_modification_impossible'), 'error'); }
}

export async function rampPacSupprimerSuivi(id: unknown): Promise<void> {
  const e = rampEtat().pacEnCours as EcartSuivi;
  if (!window.confirm('Retirer ce suivi ?')) return;
  try {
    await rampApi(`/ecarts/${e.id}/evaluation/suivi/${id}`, { method: 'DELETE' });
    await loadData();
    rampEtat().pacEnCours = rampEcartDe(e.id);
    rampVoletPac();
    rampToast(rt('suivi_retire'));
  } catch (x) { rampToast(messageDe(x) || rt('m_suppression_impossible'), 'error'); }
}

// Le brouillon des preuves : le commentaire de suivi se garde sans clore
// quoi que ce soit, tant que l'écart reste ouvert.
export async function rampEnregistrerBrouillonPreuves(): Promise<void> {
  const e = rampEtat().pacEnCours as EcartSuivi;
  const champ = document.getElementById('rampPreuveSuivi');
  try {
    await rampApi(`/ecarts/${e.id}/pac`, {
      method: 'PUT',
      body: JSON.stringify({ commentaire_preuves: ((champ || {}) as { value?: string }).value || '' }),
    });
    await loadData();
    rampEtat().pacEnCours = rampEcartDe(e.id);
    rampVoletPreuves();
    rampToast(rt('pr_brouillon_ok'));
  } catch (x) { rampToast(messageDe(x) || rt('m_enregistrement_impossible'), 'error'); }
}

export async function rampPacAjouterSuivi(cible: unknown): Promise<void> {
  const e = rampEtat().pacEnCours as EcartSuivi;
  const champ = document.getElementById((cible || 'rampPacSuiviTexte') as string);
  const texte = ((champ || {}) as { value?: string }).value || '';
  if (!texte.trim()) { rampToast(rt('commentaire_vide'), 'error'); return; }
  try {
    await rampApi(`/ecarts/${e.id}/evaluation/suivi`, {
      method: 'POST', body: JSON.stringify({ texte }),
    });
    await loadData();
    rampEtat().pacEnCours = rampEcartDe(e.id);
    rampVoletPac();
    rampToast(rt('suivi_consigne'));
  } catch (x) { rampToast(messageDe(x) || rt('m_enregistrement_impossible'), 'error'); }
}

// ══════════════════════════════════════
//  Volet « Ajouter des preuves »
// ══════════════════════════════════════
// La moitié « preuves » du plan : l'agent qui n'a que des pièces à joindre
// n'ouvre pas le formulaire entier.

export function rampOuvrirPreuves(id: unknown): void {
  rampEtat().pacEnCours = rampEcartDe(id);
  if (!rampEtat().pacEnCours) { rampToast(rt('ecart_introuvable'), 'error'); return; }
  rampVoletPreuves();
}

export function rampVoletPreuves(): void {
  rampAfficherSlider(`
        <div class="ramp-slider-header">
            <button class="btn btn-outline btn-sm ramp-slider-retour" onclick="rampFermerPac()">
                ${icones().back} Retour
            </button>
            <span style="display:flex;">${icones().upload}</span>
            <span class="ramp-slider-titre">${rt('pr_titre')}</span>
        </div>
        <div class="ramp-slider-body ramp-pac-corps">${rampPreuvesHtml()}</div>`, 'moitie');
  rampEtat().voletRejouer = rampVoletPreuves;
}

export function rampPreuvesHtml(): string {
  const e = rampEtat().pacEnCours || {} as EcartSuivi;
  const pac = e.pac || {};
  const modifiable = peutContribuer();
  const rappel = (titre: unknown, valeur: unknown): string => `<div class="ramp-poi-recap-ligne pleine">
        <dt>${esc(titre)}</dt><dd>${valeur ? esc(valeur) : '<span class="ramp-vide">—</span>'}</dd></div>`;

  const cloturable = rampPacPeutEvaluer()
    && ((e.evaluation || {}).cloture || {}).effective !== 'OUI';

  return `
    <!-- La clôture se prononce au-dessus du constat : c'est la décision que
         l'on prend une fois les preuves lues. -->
    <div class="ramp-actions-bar">
        <span style="flex:1;"></span>
        ${cloturable ? `<button class="btn btn-primary btn-sm" onclick="rampPacModalCloture()">
            ${icones().check} ${rt('pac_cloturer')}</button>` : ''}
    </div>
    <div class="ramp-card ramp-card-bandeau">
        <div class="ramp-card-entete"><span class="ramp-card-lettre">A</span>${rt('pac_constat')}</div>
        <dl class="ramp-poi-recap">
            ${rampPacReperes(false)}
            ${rappel(rt('c_description'), e.description)}
            ${rappel(rt('pr_action_curative'), pac.action_curative)}
            ${rappel(rt('pr_action_corrective'), pac.actions_correctives)}
        </dl>
    </div>
    <div class="ramp-card ramp-card-bandeau">
        <div class="ramp-card-entete"><span class="ramp-card-lettre">B</span>${rt('pr_deposees')}</div>
        <div class="ramp-poi-envoi-corps">
            ${rampToutesPreuves(modifiable)}
            <div class="ramp-champ" style="margin-top:.9rem;">
                <label for="rampPreuveSuivi">${rt('pr_commentaire')}</label>
                <textarea class="ramp-input" id="rampPreuveSuivi" rows="3" ${modifiable ? '' : 'disabled'}
                          placeholder="${attr(rt('pr_commentaire_aide'))}"
                          >${esc(pac.commentaire_preuves || '')}</textarea>
            </div>
        </div>
    </div>
    ${modifiable ? `
    <div class="ramp-poi-bas">
        <span class="ramp-sous-titre">${rt('pr_brouillon_aide')}</span>
        <span style="flex:1;"></span>
        <button class="btn btn-primary btn-sm" onclick="rampEnregistrerBrouillonPreuves()">
            ${rt('pr_brouillon')}</button>
    </div>` : ''}`;
}

// Toutes les preuves d'un écart sous une seule liste : l'action à laquelle
// chacune se rattache se lit sur sa ligne, et un unique bouton les ajoute.
export const RAMP_PREUVE_ACTIONS = (): [string, string][] => [
  ['curative', rt('pr_action_curative')],
  ['corrective', rt('pr_action_corrective')],
];

export function rampToutesPreuves(modifiable: unknown): string {
  const e = rampEtat().pacEnCours || {} as EcartSuivi;
  const libelles: Record<string, string> = Object.fromEntries(RAMP_PREUVE_ACTIONS());
  const liste = (e.preuves || []).filter((p) => p.action !== 'verification');
  const lignes = liste.map((p) => `
        <div class="ramp-pac-preuve">
            <div>
                <strong>${esc(p.intitule)}</strong>
                <span class="ramp-badge">${esc(libelles[p.action as string] || p.action || '—')}</span>
                <div class="ramp-desc">${esc(p.nom_origine)} · ${esc(taille(p.taille))}
                    · ${esc(horodatage(p.depose_le))}</div>
                ${p.commentaire ? `<div class="ramp-desc">${esc(p.commentaire)}</div>` : ''}
            </div>
            <a class="btn btn-outline btn-sm ramp-btn-icone" title="${attr(rt('telecharger'))}"
               href="${rampApiRacine()}/ecarts/${attr(e.id)}/preuves/${attr(p.id)}/fichier">${icones().download}</a>
            ${modifiable ? `<button class="btn btn-outline btn-sm ramp-btn-icone"
                    style="color:#dc2626;border-color:#dc2626;" title="${attr(rt('retirer'))}" aria-label="${attr(rt('retirer'))}"
                    onclick="rampSupprimerPreuve(${arg(p.id)})">${icones().delete}</button>` : ''}
        </div>`).join('');

  return `
    <div class="ramp-pac-preuves" id="rampPacPreuves_toutes">
        <label>${rt('pr_toutes')}</label>
        ${lignes || `<p class="ramp-sous-titre" style="margin:.2rem 0;">${rt('pr_aucune')}</p>`}
        ${modifiable ? `<button class="btn btn-outline btn-sm" style="margin-top:.35rem;"
                onclick="rampOuvrirDepotPreuve('')">
            ${icones().add} ${rt('pr_ajouter_une')}</button>` : ''}
    </div>`;
}

// Dépôt d'une preuve : intitulé, commentaire, fichier — comme les pièces
// jointes de la fiche d'inspection.
export function rampOuvrirDepotPreuve(action: unknown): void {
  rampEtat().preuveAction = action;
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${rt('pr_ajouter_une')}${action
    ? ` — ${action === 'curative' ? rt('pr_action_curative') : rt('pr_action_corrective')}` : ''}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                ${action ? '' : `<div class="ramp-champ">
                    <label>${rt('pr_rattachement')}</label>
                    <select class="ramp-select" id="rampPreuveRattachement">
                        ${RAMP_PREUVE_ACTIONS().map(([cle, lbl]) =>
    `<option value="${attr(cle)}">${esc(lbl)}</option>`).join('')}
                    </select>
                </div>`}
                <div class="ramp-champ">
                    <label>${rt('c_intitule')}</label>
                    <input class="ramp-input" id="rampPreuveIntitule" placeholder="${rt('ex_piece_preuve')}">
                </div>
                <div class="ramp-champ">
                    <label>Commentaire</label>
                    <textarea class="ramp-input" id="rampPreuveCommentaire" rows="2"
                              placeholder="${rt('objet_piece')}"></textarea>
                </div>
                <div class="ramp-champ">
                    <label>Fichier</label>
                    <input class="ramp-input" type="file" id="rampPreuveFichier">
                </div>
                <p class="ramp-note">${rt('formats_preuve')}</p>
                <p class="ramp-erreur" id="rampPreuveErreur"></p>
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">Annuler</button>
                <button class="btn btn-primary btn-sm" onclick="rampEnvoyerPreuve()">${rt('deposer')}</button>
            </div>
        </div>
    </div>`);
}

export async function rampEnvoyerPreuve(): Promise<void> {
  const e = rampEtat().pacEnCours as EcartSuivi;
  const err = document.getElementById('rampPreuveErreur') as HTMLElement;
  const fichier = ((document.getElementById('rampPreuveFichier') || {}) as { files?: FileList }).files
    ? (document.getElementById('rampPreuveFichier') as HTMLInputElement).files![0] : null;
  if (!fichier) { err.textContent = 'Choisissez un fichier'; return; }
  if (fichier.size > RAMP_PIECE_TAILLE_MAX) {
    err.textContent = `Fichier trop volumineux : ${taille(fichier.size)} pour 25 Mo au plus`;
    return;
  }
  const fd = new FormData();
  fd.append('file', fichier);
  // Sans rattachement imposé, celui choisi dans la modale fait foi.
  const choisi = ((document.getElementById('rampPreuveRattachement') || {}) as { value?: string }).value;
  fd.append('action', (rampEtat().preuveAction || choisi || 'curative') as string);
  fd.append('intitule', ((document.getElementById('rampPreuveIntitule') || {}) as { value?: string }).value || '');
  fd.append('commentaire', ((document.getElementById('rampPreuveCommentaire') || {}) as { value?: string }).value || '');
  try {
    const r = await fetch(`${rampApiRacine()}/ecarts/${e.id}/preuves`, {
      method: 'POST', credentials: 'same-origin', body: fd,
    });
    // La réponse n'est pas toujours du JSON : on lit d'abord, on
    // interprète ensuite.
    const brut = await r.text();
    let rep: { status?: unknown; error?: unknown; message?: unknown } = {};
    try { rep = brut ? JSON.parse(brut) : {}; } catch (x) { rep = {}; }
    if (!r.ok || !rep.status) {
      throw new Error(messageErreur(rep, r.status, rt('depot_refuse')));
    }
    rampFermerModal();
    await loadData();
    rampEtat().pacEnCours = rampEcartDe(e.id);
    if (rampEtat().voletRejouer) (rampEtat().voletRejouer as () => void)();
    rampToast(rt('preuve_deposee'));
  } catch (x) { err.textContent = messageDe(x) || rt('m_depot_impossible'); }
}

export async function rampSupprimerPreuve(id: unknown): Promise<void> {
  const e = rampEtat().pacEnCours as EcartSuivi;
  const pj = (e.preuves || []).find((x) => x.id === id) || {} as PreuvePac;
  if (!await confirmer(rt('confirmer_retirer_preuve', pj.intitule || ''))) return;
  try {
    await rampApi(`/ecarts/${e.id}/preuves/${id}`, { method: 'DELETE' });
    await loadData();
    rampEtat().pacEnCours = rampEcartDe(e.id);
    if (rampEtat().voletRejouer) (rampEtat().voletRejouer as () => void)();
    rampToast(rt('preuve_retiree'));
  } catch (x) { rampToast(messageDe(x) || rt('m_suppression_impossible'), 'error'); }
}
