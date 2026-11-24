// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : partage d'une
// transmission entre États membres (ADR-003, 5.c — n° 5.f.143).
//
// Une fiche transmise ne se renégocie pas : ce qu'un État met à disposition
// d'un autre en est une copie figée, consultable et téléchargeable depuis le
// menu « Communication » du destinataire. Le formulaire dit à qui et quoi,
// rappelle ce qui est déjà parti, et permet de revenir sur un envoi.
//
// Converti à la lettre depuis `ramp-poi-partage.js` : les mêmes gardes, dans
// le même ordre, les mêmes requêtes, le même HTML au caractère près.
import {
  type PartageFait, arg, attr, esc, icones, quand, rampAfficherModal, rampApi, rampCom,
  rampEtat, rampFermerModal, rampToast, rt,
} from './partage';

// Le message d'une erreur levée par la requête : l'ancien lisait `e.message`
// sur ce qu'il recevait, sans garde. Un refus `null` lève donc dans le `catch`,
// ici comme là.
const messageDe = (e: unknown): string | undefined => (e as { message?: string }).message;

// ── Partage d'une transmission ──
// Le formulaire dit à qui, et quoi : les deux lettres et les pièces se cochent
// une à une. Ce qui part est une copie figée, consultable et téléchargeable
// depuis le menu « Communication » du destinataire.
export function rampPoiOuvrirPartage(): void {
  const etat = rampEtat();
  const p = etat.poiEnCours || {};
  // Seule une notification réellement partie se partage : une lettre
  // consignée après un échec d'envoi n'est encore chez personne.
  const faites = new Set((p.communications || []).filter((c) => c.envoye).map((c) => c.cible));
  const nbPieces = (p.pieces || []).length;
  // Destinataires possibles : les États membres de l'UEMOA, servis par le
  // menu Communication. Tant qu'ils ne sont pas là, on les demande et on
  // redessine la modale à leur arrivée.
  const com = rampCom();
  const etats = (com !== undefined && (com.etats || []).length)
    ? (com.etats as string[]) : [];
  if (!etats.length) {
    rampApi('/requetes').then((r) => {
      const c = rampCom();
      if (c !== undefined) c.etats = (r as { etats?: string[] }).etats || [];
      if (document.querySelector('.ramp-partage-etat') || !document.querySelector('.ramp-modal')) return;
      rampPoiOuvrirPartage();
    }).catch(() => {});
  }
  // Ce qui a déjà été mis à disposition, et à qui : on le rappelle sous les
  // destinataires, avec de quoi revenir sur un envoi.
  if (!etat.poiPartages || etat.poiPartages.poi_id !== p.id) {
    rampApi(`/poi/${p.id}/partages`).then((r) => {
      rampEtat().poiPartages = { poi_id: p.id, liste: (r as { partages?: PartageFait[] }).partages || [] };
      if (document.querySelector('.ramp-partage-etat')) rampPoiOuvrirPartage();
    }).catch(() => {});
  }
  const deja = ((etat.poiPartages || {}).liste || []);

  const case_ = (cle: string, libelle: string, dispo: boolean): string => `
        <label class="ramp-droit${dispo ? '' : ' ramp-case-indispo'}">
            <input type="checkbox" id="rampPartage_${cle}" ${dispo ? 'checked' : 'disabled'}>
            <span><strong>${libelle}</strong></span>
        </label>`;

  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${rt('par_titre')} — ${esc(p.reference || '')}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <p class="ramp-sous-titre">${rt('par_aide')}</p>
                <div class="ramp-champ">
                    <label>${rt('par_elements')}</label>
                    <div class="ramp-droits-liste">
                        ${case_('exploitant', rt('par_notif_exploitant'), faites.has('exploitant'))}
                        ${case_('autorite', rt('par_notif_autorite'), faites.has('autorite'))}
                        ${case_('pieces', rt('par_pieces', nbPieces), nbPieces > 0)}
                    </div>
                </div>
                <div class="ramp-champ">
                    <label>${rt('par_etats')}</label>
                    <div class="ramp-com-etats">
                        ${etats.length ? '' : `<span class="ramp-sous-titre">${rt('u_chargement')}</span>`}
                        ${etats.map((e) => `<label class="ramp-com-etat">
                            <input type="checkbox" class="ramp-partage-etat" value="${attr(e)}">
                            <span>${esc(e)}</span>
                        </label>`).join('')}
                    </div>
                </div>
                ${rampPoiPartagesFaits(deja)}
                <p class="ramp-erreur" id="rampPartageErreur"></p>
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">${rt('annuler')}</button>
                <button class="btn btn-primary btn-sm" onclick="rampPoiPartager()">
                    ${icones().check} ${rt('par_partager')}</button>
            </div>
        </div>
    </div>`);
}

// Les partages déjà faits, un État par ligne : ce qu'il a reçu, quand, et de
// quoi le lui retirer. Un rappel ôte la copie de ses éléments partagés.
export function rampPoiPartagesFaits(liste: PartageFait[]): string {
  if (!liste.length) return '';
  const nom: Record<string, string> = { exploitant: rt('par_notif_exploitant'), autorite: rt('par_notif_autorite'), pieces: rt('par_pieces_jointes') };
  const lignes: string[] = [];
  liste.forEach((pa) => (pa.etats || []).forEach((etat) => {
    const contenu = Object.keys(nom).filter((k) => (pa.elements || {})[k]).map((k) => nom[k]).join(', ');
    lignes.push(`
        <li class="ramp-partage-fait">
            <div class="ramp-partage-fait-texte">
                <strong>${esc(etat)}</strong>
                <span class="ramp-sous-titre">${esc(contenu)} · ${esc(quand(pa.partage_le))}</span>
            </div>
            ${pa.rappelable ? `<button class="btn btn-outline btn-sm"
                onclick="rampPoiRappelerPartage(${arg(pa.id)}, ${arg(etat)})">
                ${rt('par_rappeler')}</button>` : ''}
        </li>`);
  }));
  return `
    <div class="ramp-champ">
        <label>${rt('par_deja_partage')}</label>
        <ul class="ramp-partages-faits">${lignes.join('')}</ul>
    </div>`;
}

export async function rampPoiRappelerPartage(id: unknown, etat: unknown): Promise<void> {
  const err = document.getElementById('rampPartageErreur');
  try {
    await rampApi(`/partages/${id}/rappeler`, { method: 'POST', body: JSON.stringify({ etat }) });
  } catch (e) {
    if (err) err.textContent = messageDe(e) || rt('m_enregistrement_impossible');
    return;
  }
  rampEtat().poiPartages = null;
  rampToast(rt('par_rappel_fait', etat));
  rampPoiOuvrirPartage();
}

export async function rampPoiPartager(): Promise<void> {
  const p = rampEtat().poiEnCours || {};
  const err = document.getElementById('rampPartageErreur');
  const coche = (cle: string): boolean => {
    const el = document.getElementById(`rampPartage_${cle}`) as HTMLInputElement | null;
    return !!(el && el.checked && !el.disabled);
  };
  const elements = {
    exploitant: coche('exploitant'), autorite: coche('autorite'), pieces: coche('pieces'),
  };
  const etats = [...document.querySelectorAll<HTMLInputElement>('.ramp-partage-etat:checked')].map((c) => c.value);
  if (!etats.length) { if (err) err.textContent = rt('par_etat_requis'); return; }
  if (!elements.exploitant && !elements.autorite && !elements.pieces) {
    if (err) err.textContent = rt('par_element_requis'); return;
  }
  try {
    const r = await rampApi(`/poi/${p.id}/partager`, {
      method: 'POST', body: JSON.stringify({ etats, elements }),
    }) as { communications?: unknown; pieces?: unknown };
    rampEtat().poiPartages = null;
    rampFermerModal();
    rampToast(rt('par_partage_fait', r.communications, r.pieces));
  } catch (e) {
    if (err) err.textContent = messageDe(e) || rt('m_enregistrement_impossible');
  }
}
