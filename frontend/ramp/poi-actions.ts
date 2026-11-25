// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les actions de la fiche POI : soumission et
// renvoi, équipe d'inspection, enregistrement, validation et suppression (ADR-003, 5.c — n° 5.f.149).
// Converti à la lettre depuis `ramp-poi-actions.js`.
import {
  arg, attr, confirmer, esc, icones, loadData, memoriserDefilement, messageDe, naviguer,
  rampAfficherModal, rampApi, rampEtat, rampFermerModal, rampFermerSlider, rampToast, rt,
} from './partage';
import type { FicheEnCours, InspecteurPoi } from './etat';
import {
  rampEnregistrerCommentaires, rampPoiLibelleCible, rampPoiPeutCommenter, rampPoiVersionCourante,
} from './poi-commentaires';
import {
  rampOuvrirPoi, rampPoiControles, rampPoiEcarts, rampPoiFige, rampVoletPoi,
} from './poi-fiche';
import {
  rampChargerPoi, rampPoiCtx,
} from './poi-liste';

// ── Soumission et renvoi ──

export async function rampSoumettrePoi(): Promise<void> {
  const p = rampEtat().poiEnCours as FicheEnCours;
  if (!await confirmer(rt('confirmer_soumettre_fiche'))) return;
  if (!await rampEnregistrerPoi(true)) return;
  try {
    await rampApi(`/poi/${p.id}/soumettre`, { method: 'POST', body: '{}' });
    await rampChargerPoi();
    await rampOuvrirPoi(p.id);
    rampToast(rt('fiche_soumise'));
  } catch (e) { rampToast(messageDe(e) || rt('m_soumission_impossible'), 'error'); }
}

// Le motif du renvoi, ce sont les commentaires de validation : la fenêtre ne
// redemande donc rien, elle confirme et rappelle ce qui sera transmis.
export function rampRenvoyerPoi(): void {
  const p = rampEtat().poiEnCours as FicheEnCours;
  const entrees = rampPoiPeutCommenter()
    ? (rampEtat().poiCommentairesSaisie || []).filter((c) => (c.texte || '').trim())
    : ((rampPoiVersionCourante() || {}).entrees || []);
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${rt('renvoyer_fiche')}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <p class="ramp-note">
                    La fiche repasse en saisie chez son auteur. Les commentaires de validation
                    lui sont transmis comme motif du renvoi, et cette version est figée.
                </p>
                ${entrees.length ? `
                <div class="ramp-poi-version-corps">
                    ${entrees.map((c) => `
                        <div class="ramp-poi-commentaire-lu">
                            <i>${esc(rampPoiLibelleCible(c.cible))}</i>
                            <div class="ramp-desc">${esc(c.texte)}</div>
                        </div>`).join('')}
                </div>`
                : `<p class="ramp-erreur">${rt('renvoi_sans_commentaire_inspecteur')}</p>`}
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">Annuler</button>
                <button class="btn btn-primary btn-sm ramp-btn-renvoi" onclick="rampConfirmerRenvoi()">
                    ${icones().back} Confirmer le renvoi</button>
            </div>
        </div>
    </div>`);
}

export async function rampConfirmerRenvoi(): Promise<void> {
  const p = rampEtat().poiEnCours as FicheEnCours;
  try {
    // Les commentaires en cours partent avec le renvoi : on les enregistre
    // avant de figer la version.
    if (rampPoiPeutCommenter()) await rampEnregistrerCommentaires(true);
    await rampApi(`/poi/${p.id}/renvoyer`, { method: 'POST', body: '{}' });
    rampFermerModal();
    await rampChargerPoi();
    await rampOuvrirPoi(p.id);
    rampToast(rt('fiche_renvoyee'));
  } catch (e) { rampToast(messageDe(e) || rt('m_renvoi_impossible'), 'error'); }
}

// ── Équipe d'inspection ──
// Les inspecteurs retenus, avec ce que le référentiel du portail dit d'eux au
// moment du choix : numéro, spécialité, niveau de qualification.

export function rampPoiEquipe(): string {
  const p = rampEtat().poiEnCours || {};
  const equipe = p.equipe || [];
  const fige = rampPoiFige();
  if (!equipe.length) {
    return `<p class="ramp-sous-titre" style="margin:.35rem 0 0;">
            ${rt(fige ? 'aucun_inspecteur' : 'aucun_inspecteur_encore')}</p>`;
  }
  return `<div class="ramp-poi-equipe">${equipe.map((m) => `
        <div class="ramp-poi-inspecteur">
            <div>
                <strong>${esc(`${m.nom} ${m.prenom}`.trim())}</strong>
                ${m.numero ? `<span class="ramp-code">${esc(m.numero)}</span>` : ''}
                <div class="ramp-desc">
                    ${esc(m.specialite || 'Spécialité non renseignée')}${m.niveau
                        ? ` · ${esc(m.niveau)}` : ''}
                </div>
            </div>
            ${fige ? '' : `<button class="btn btn-outline btn-sm ramp-btn-icone" title="Retirer" aria-label="Retirer"
                    onclick="rampPoiRetirerInspecteur(${arg(m.id)})">${icones().x}</button>`}
        </div>`).join('')}</div>`;
}

export function rampPoiAjouterInspecteur(id: string): void {
  if (!id) return;
  const p = rampEtat().poiEnCours as FicheEnCours;
  const i = (rampPoiCtx().inspecteurs as InspecteurPoi[]).find((x) => x.id === id);
  if (!i || (p.equipe || []).some((m) => m.id === id)) return;
  p.equipe = (p.equipe || []).concat([{
    id: i.id, nom: i.nom, prenom: i.prenom,
    numero: i.numero, specialite: i.specialite, niveau: i.niveau,
  }]);
  // Le champ texte reste renseigné pour ce que les états et les exports
  // lisent déjà : il suit la liste choisie.
  p.inspecteurs = p.equipe.map((m) => `${m.nom} ${m.prenom}`.trim()).join(', ');
  rampPoiRedessinerEquipe();
}

export function rampPoiRetirerInspecteur(id: string): void {
  const p = rampEtat().poiEnCours as FicheEnCours;
  p.equipe = (p.equipe || []).filter((m) => m.id !== id);
  p.inspecteurs = p.equipe.map((m) => `${m.nom} ${m.prenom}`.trim()).join(', ');
  rampPoiRedessinerEquipe();
}

export function rampPoiRedessinerEquipe(): void {
  const zone = document.getElementById('rampPoiEquipe');
  if (!zone) { rampVoletPoi(); return; }
  const rendreDefilement = memoriserDefilement();
  zone.innerHTML = rampPoiEquipe();
  rendreDefilement();
  // La liste déroulante ne propose plus ceux qui sont déjà retenus.
  const sel = (zone.parentElement as HTMLElement).querySelector('select');
  if (sel) {
    const p = rampEtat().poiEnCours as FicheEnCours;
    sel.innerHTML = `<option value="">${rt('ajouter_inspecteur')}</option>`
      + (rampPoiCtx().inspecteurs as InspecteurPoi[])
        .filter((i) => !(p.equipe || []).some((m) => m.id === i.id))
        .map((i) => `<option value="${attr(i.id)}">${esc(`${i.nom} ${i.prenom}`)}${
                    i.numero ? esc(` — ${i.numero}`) : ''}</option>`).join('');
  }
}

// ── Enregistrement, validation, suppression ──

export const rampPoiCorps = (): Record<string, unknown> => {
  const p = rampEtat().poiEnCours as FicheEnCours;
  return {
    entete: p.entete, items: p.items, classe_action: p.classe_action,
    statut_suivi: p.statut_suivi, inspecteurs: p.inspecteurs, equipe: p.equipe || [],
    commentaires_pic: p.commentaires_pic, informations: p.informations,
  };
};

export async function rampEnregistrerPoi(silencieux?: boolean): Promise<boolean> {
  const p = rampEtat().poiEnCours as FicheEnCours;
  try {
    if (p.id) {
      await rampApi(`/poi/${p.id}`, { method: 'PUT', body: JSON.stringify(rampPoiCorps()) });
    } else {
      const r = await rampApi('/poi', { method: 'POST', body: JSON.stringify(rampPoiCorps()) }) as { id?: string; reference?: string };
      p.id = r.id;
      p.reference = r.reference;
    }
    await rampChargerPoi();
    if (!silencieux) rampToast(rt('brouillon_enregistre_ref', p.reference));
    return true;
  } catch (e) {
    rampToast(messageDe(e) || rt('m_enregistrement_impossible'), 'error');
    return false;
  }
}

// La validation se confirme dans une fenêtre qui rappelle ce qu'elle produit :
// une inspection et ses écarts aux états du module, et une fiche verrouillée.
export function rampValiderPoi(): void {
  const p = rampEtat().poiEnCours as FicheEnCours;
  const ctx = rampPoiCtx();
  const action = ctx.actions.find((a) => a.code === p.classe_action);
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">Valider l’inspection ${esc(p.reference || '')}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <p class="ramp-note">
                    L’inspection et ses écarts sont inscrits aux états du module ; la fiche est
                    ensuite verrouillée.
                </p>
                <dl class="ramp-poi-recap">
                    <div class="ramp-poi-recap-ligne"><dt>${rt('items_controles')}</dt>
                        <dd>${rampPoiControles()} / ${ctx.items.length}</dd></div>
                    <div class="ramp-poi-recap-ligne"><dt>${rt('nav_ecarts')}</dt>
                        <dd>${rampPoiEcarts()}</dd></div>
                    <div class="ramp-poi-recap-ligne"><dt>Classe d’action</dt>
                        <dd>${esc(action ? `${action.code} — ${action.label}` : '—')}</dd></div>
                </dl>
                ${/^(2|3)/.test(p.classe_action || '') ? `<p class="ramp-note ramp-note-renvoi">
                    Classe ${esc(p.classe_action)} : une communication écrite à l’exploitant sera
                    requise à l’étape Transmission.</p>` : ''}
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">Annuler</button>
                <button class="btn btn-primary btn-sm" onclick="rampConfirmerValidation()">${rt('poi_valider')}</button>
            </div>
        </div>
    </div>`);
}

export async function rampConfirmerValidation(): Promise<void> {
  const p = rampEtat().poiEnCours as FicheEnCours;
  rampFermerModal();
  try {
    const r = await rampApi(`/poi/${p.id}/valider`, { method: 'POST', body: '{}' }) as { message?: string };
    rampToast(r.message || rt('m_inspection_creee'));
    // Les états lisent les inspections chargées au démarrage : elles
    // doivent connaître celle qui vient de naître.
    await loadData();
    await rampOuvrirPoi(p.id);
  } catch (e) { rampToast(messageDe(e) || rt('m_validation_impossible'), 'error'); }
}

export async function rampSupprimerPoi(id: string): Promise<void> {
  const p = rampEtat().poi.liste.find((x) => x.id === id) || {};
  if (!await confirmer(rt('confirmer_suppr_fiche', p.reference || ''))) return;
  try {
    await rampApi(`/poi/${id}`, { method: 'DELETE' });
    if ((rampEtat().poiEnCours || {}).id === id) rampEtat().poiEnCours = null;
    await rampChargerPoi();
    rampToast(rt('fiche_supprimee'));
  } catch (e) { rampToast(messageDe(e) || rt('m_suppression_impossible'), 'error'); }
}

// Depuis une fiche validée, on rejoint l'inspection qu'elle a produite : les
// états s'ouvrent sur sa référence.
export function rampVoirInspectionDuPoi(): void {
  const p = rampEtat().poiEnCours || {};
  rampEtat().poiEnCours = null;
  rampEtat().voletRejouer = null;
  rampFermerSlider();
  rampEtat().filtres.recherche = (p.entete || {}).immatriculation || '';
  naviguer('etats');
}
