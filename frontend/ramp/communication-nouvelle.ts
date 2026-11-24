// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le menu
// « Partages », la nouvelle requête (ADR-003, 5.c — n° 5.f.146).
//
// La troisième part de l'ancien `ramp-communication.js` : désigner ce dont on
// parle, choisir les États destinataires, joindre des pièces, envoyer. L'état
// de l'écran et ses chargements sont dans `communication.ts`, la liste
// régionale où la désignation puise dans `communication-regional.ts`.
//
// Converti à la lettre : les mêmes gardes, dans le même ordre, les mêmes
// requêtes, le même HTML au caractère près.
import {
  arg, attr, dateCourte, esc, icones, messageErreur, norm, rampAfficherSlider, rampApi,
  rampApiRacine, rampEtat, rampFermerSlider, rampToast, rt,
} from './partage';
import {
  type BrouillonCom, type CibleCom, type EcartRegional, type InspectionRegionale, RAMP_COM, messageDe,
  rampChargerEcartsRegionaux, rampChargerRequetes, rampComEtats, rampComInspectionRegionale,
} from './communication';
import { rampComRegAnnees, rampComRegValeurs } from './communication-regional';

// ══════════════════════════════════════
//  Nouvelle requête
// ══════════════════════════════════════
// Le demandeur désigne d'abord ce dont il parle : les filtres du module servent
// à retrouver l'inspection, puis l'écart s'il y en a un.

export function rampComNouvelle(): void {
  // La désignation puise dans la liste régionale : si l'on arrive ici sans
  // être passé par les écarts régionaux, elle se charge maintenant.
  if (!RAMP_COM.regionalDemande) {
    RAMP_COM.regionalDemande = true;
    setTimeout(rampChargerEcartsRegionaux, 0);
  }
  RAMP_COM.brouillon = {
    objet: '', message: '',
    etats_destinataires: [],
    etat_emetteur: RAMP_COM.mesEtats[0] || '',
    inspection_id: '', ecart_ids: [],
    cible: { annee: '', etat: '', exploitant: '', immatriculation: '', recherche: '' },
  };
  RAMP_COM.enAttente = [];
  rampVoletCommunication();
}

// Requête ouverte depuis un écart régional. Ce que l'écart dit de lui-même
// remplit le formulaire : l'inspection et le constat sont désignés, l'objet et
// le message les reprennent, et l'État qui a conduit l'inspection est coché —
// c'est lui qui sait ce qu'il en est advenu. On n'écrit pas au sien.
export function rampComRequeteEcart(inspectionId: unknown, ecartId: unknown): void {
  const insp = rampComInspectionRegionale(inspectionId);
  if (!insp) return;
  const ec = (insp.anomalies || []).find((a) => a.id === ecartId) || null;
  const miens = RAMP_COM.mesEtats || [];
  RAMP_COM.brouillon = {
    objet: rt('com_objet_ecart', ec ? (ec.itemCode || '') : '',
      insp.exploitant || '', insp.immatriculation || ''),
    message: ec ? rt('com_message_ecart', ec.itemCode || '', dateCourte(insp.date),
      insp.immatriculation || '', insp.exploitant || '', ec.description || '') : '',
    etats_destinataires: (insp.pays && !miens.includes(insp.pays)) ? [insp.pays] : [],
    etat_emetteur: miens[0] || '',
    inspection_id: inspectionId,
    ecart_ids: ec ? [ec.id] : [],
    // L'inspection visée ne figure pas dans les données de l'instance : le
    // brouillon la porte, sans quoi le formulaire ne pourrait pas la
    // montrer ni dire ce qu'il désigne.
    designation: { inspection: insp, ecart: ec },
    cible: { annee: '', etat: '', exploitant: '', immatriculation: '', recherche: '' },
  };
  RAMP_COM.enAttente = [];
  rampVoletCommunication();
}

// Revenir au choix ordinaire : la désignation tombe, le formulaire retrouve
// ses filtres et sa table d'inspections.
export function rampComRetirerDesignation(): void {
  if (!RAMP_COM.brouillon) return;
  RAMP_COM.brouillon.designation = null;
  RAMP_COM.brouillon.inspection_id = '';
  RAMP_COM.brouillon.ecart_ids = [];
  rampVoletCommunication();
}

// Inspections répondant aux filtres de désignation. Une requête s'adresse à un
// autre État au sujet de ce qu'il a inspecté : c'est donc la liste régionale
// qu'on parcourt — toutes les inspections du dispositif, et non les seules que
// l'instance tient.
export function rampComInspections(): InspectionRegionale[] {
  const c: Partial<CibleCom> = ((RAMP_COM.brouillon || {}) as Partial<BrouillonCom>).cible || {};
  const q = norm(c.recherche);
  return (RAMP_COM.regionales || []).filter((i) => {
    if (c.annee && String(i.date || '').slice(0, 4) !== String(c.annee)) return false;
    if (c.etat && i.pays !== c.etat) return false;
    if (c.exploitant && i.exploitant !== c.exploitant) return false;
    if (c.immatriculation && i.immatriculation !== c.immatriculation) return false;
    if (!q) return true;
    return [i.poi_reference, i.exploitant, i.immatriculation, i.vol, i.aeronef]
      .some((v) => norm(v).includes(q));
  }).slice(0, 40);
}

export function rampComCible(cle: keyof CibleCom, valeur: string): void {
  (RAMP_COM.brouillon as BrouillonCom).cible[cle] = valeur;
  // Changer les filtres invalide le choix précédent.
  (RAMP_COM.brouillon as BrouillonCom).inspection_id = '';
  (RAMP_COM.brouillon as BrouillonCom).ecart_ids = [];
  rampVoletCommunication();
}

export function rampComChoisirInspection(id: unknown): void {
  (RAMP_COM.brouillon as BrouillonCom).inspection_id = id;
  (RAMP_COM.brouillon as BrouillonCom).ecart_ids = [];
  rampVoletCommunication();
}

// Une requête vise un constat, plusieurs, ou l'inspection entière : on coche
// ce dont on veut parler.
export function rampComBasculerEcart(id: unknown): void {
  const b = RAMP_COM.brouillon as BrouillonCom;
  b.ecart_ids = b.ecart_ids || [];
  const rang = b.ecart_ids.indexOf(id);
  if (rang >= 0) b.ecart_ids.splice(rang, 1); else b.ecart_ids.push(id);
  rampVoletCommunication();
}

// L'inspection désignée, où qu'elle vienne : la liste régionale la porte, et
// le brouillon ouvert depuis un écart régional la porte lui-même.
export function rampComInspectionDesignee(b: BrouillonCom): InspectionRegionale | null {
  if (b.designation && b.designation.inspection) return b.designation.inspection;
  return rampComInspectionRegionale(b.inspection_id)
    || ((rampEtat().data as { inspections?: InspectionRegionale[] }).inspections || []).find((i) => i.id === b.inspection_id)
    || null;
}

// Les constats de l'inspection désignée, à cocher. Sans écart, rien ne
// s'affiche : la requête porte alors sur l'inspection entière.
export function rampComEcartsChoixHtml(b: BrouillonCom): string {
  const insp = rampComInspectionDesignee(b);
  const ecarts = insp ? (insp.anomalies || []) : [];
  if (!ecarts.length) return '';
  const retenus = b.ecart_ids || [];
  return `
        <div class="ramp-champ" style="margin-top:.7rem;">
            <label>${rt('com_ecart_vise')}</label>
            <p class="ramp-sous-titre">${rt('com_ecarts_aide')}</p>
            <div class="ramp-com-etats ramp-com-ecarts">
                ${ecarts.map((e) => `<label class="ramp-com-etat">
                    <input type="checkbox" ${retenus.includes(e.id) ? 'checked' : ''}
                           onchange="rampComBasculerEcart(${arg(e.id)})">
                    <span><strong class="ramp-code">${esc(e.itemCode || '—')}</strong>
                        ${esc((e.description || '').slice(0, 60))}</span>
                </label>`).join('')}
            </div>
        </div>`;
}

export function rampComBasculerEtat(etat: string): void {
  const d = (RAMP_COM.brouillon as BrouillonCom).etats_destinataires;
  const i = d.indexOf(etat);
  if (i >= 0) d.splice(i, 1); else d.push(etat);
  rampVoletCommunication();
}

export function rampComSaisie(cle: 'objet' | 'message', valeur: string): void {
  (RAMP_COM.brouillon as BrouillonCom)[cle] = valeur;
}

// Pièces choisies avant l'envoi : elles montent au serveur une fois la requête
// créée, sinon elles n'auraient rien à quoi se rattacher.
export function rampComJoindre(input: HTMLInputElement): void {
  [...(input.files || [])].forEach((f) => RAMP_COM.enAttente.push(f));
  input.value = '';
  rampVoletCommunication();
}

export function rampComRetirerPiece(rang: number): void {
  RAMP_COM.enAttente.splice(rang, 1);
  rampVoletCommunication();
}

export async function rampComDeposerPieces(requeteId: unknown, echangeId?: unknown): Promise<void> {
  for (const f of RAMP_COM.enAttente) {
    const fd = new FormData();
    fd.append('file', f);
    if (echangeId) fd.append('echange_id', echangeId as string);
    // eslint-disable-next-line no-await-in-loop
    const r = await fetch(`${rampApiRacine()}/requetes/${encodeURIComponent(requeteId as string)}/pieces`, {
      method: 'POST', credentials: 'same-origin', headers: { 'X-OASIS-Request': '1' }, body: fd,
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      throw new Error(messageErreur(d, r.status, rt('com_piece_refusee')));
    }
  }
  RAMP_COM.enAttente = [];
}

export async function rampComEnvoyer(): Promise<void> {
  const b = RAMP_COM.brouillon as BrouillonCom;
  const err = document.getElementById('rampComErreur');
  if (!b.objet.trim()) { if (err) err.textContent = rt('com_objet_requis'); return; }
  if (!b.message.trim()) { if (err) err.textContent = rt('com_message_requis'); return; }
  if (!b.etats_destinataires.length) { if (err) err.textContent = rt('com_destinataire_requis'); return; }
  try {
    const r = await rampApi('/requetes', {
      method: 'POST',
      body: JSON.stringify({
        objet: b.objet, message: b.message,
        etats_destinataires: b.etats_destinataires,
        etat_emetteur: b.etat_emetteur,
        inspection_id: b.inspection_id, ecart_ids: b.ecart_ids || [],
      }),
    }) as { id?: unknown };
    await rampComDeposerPieces(r.id);
    RAMP_COM.brouillon = null;
    await rampChargerRequetes();
    rampFermerSlider();
    rampToast(rt('com_envoyee'));
  } catch (e) {
    if (err) err.textContent = messageDe(e) || rt('m_enregistrement_impossible');
  }
}

export function rampVoletCommunication(): void {
  rampAfficherSlider(`
        <div class="ramp-slider-header">
            <button class="btn btn-outline btn-sm ramp-slider-retour" onclick="rampFermerSlider()">
                ${icones().back} ${rt('retour')}
            </button>
            <span style="display:flex;">${icones().contacts}</span>
            <span class="ramp-slider-titre">${rt('com_nouvelle')}</span>
        </div>
        <div class="ramp-slider-body">${rampComFormulaireHtml()}</div>`, 'deux-tiers');
  rampEtat().voletRejouer = rampVoletCommunication;
}

// L'inspection désignée depuis les écarts régionaux : elle se lit, elle ne se
// choisit plus. Ses constats, eux, restent à cocher — celui d'où l'on vient
// l'est déjà, et la même requête peut en viser d'autres de la même
// inspection. Le bouton rend la main à la désignation ordinaire.
export function rampComDesignationHtml(b: BrouillonCom): string {
  const i: InspectionRegionale = ((b.designation || {}) as { inspection?: InspectionRegionale }).inspection || {};
  const ligne = (cle: string, valeur: unknown): string => (valeur
    ? `<div class="ramp-poi-recap-ligne"><i>${rt(cle)}</i><span>${esc(valeur)}</span></div>` : '');
  return `
    <div class="ramp-card">
        <div class="ramp-card-bande"><span class="ramp-card-lettre">A</span>${rt('reg_inspection')}</div>
        <p class="ramp-sous-titre">${rt('reg_designe_aide')}</p>
        <div class="ramp-poi-recap">
            ${ligne('c_poi', i.poi_reference)}
            ${ligne('c_date', i.date ? dateCourte(i.date) : '')}
            ${ligne('c_etat', i.pays)}
            ${ligne('c_exploitant', i.exploitant)}
            ${ligne('c_aeronef', i.aeronef)}
            ${ligne('c_immat_court', i.immatriculation)}
        </div>
        ${rampComEcartsChoixHtml(b)}
        <button class="btn btn-outline btn-sm" style="margin-top:.6rem;"
                onclick="rampComRetirerDesignation()">${rt('reg_changer')}</button>
    </div>`;
}

export function rampComFormulaireHtml(): string {
  const b = RAMP_COM.brouillon;
  if (!b) return '';
  const inspections = rampComInspections();

  return `
    ${b.designation ? rampComDesignationHtml(b) : `
    <div class="ramp-card">
        <div class="ramp-card-bande"><span class="ramp-card-lettre">A</span>${rt('com_designer')}</div>
        <p class="ramp-sous-titre">${rt('com_designer_aide')}</p>
        <div class="ramp-filtres">
            <select class="ramp-select" onchange="rampComCible('annee', this.value)">
                <option value="">${rt('f_annees')}</option>
                ${rampComRegAnnees().map((a) => `<option value="${a}"
                    ${b.cible.annee === String(a) ? 'selected' : ''}>${a}</option>`).join('')}
            </select>
            <select class="ramp-select" onchange="rampComCible('etat', this.value)">
                <option value="">${rt('f_etats')}</option>
                ${rampComEtats().map((e) => `<option value="${attr(e)}"
                    ${b.cible.etat === e ? 'selected' : ''}>${esc(e)}</option>`).join('')}
            </select>
            <select class="ramp-select" onchange="rampComCible('exploitant', this.value)">
                <option value="">${rt('f_exploitants')}</option>
                ${rampComRegValeurs('exploitant').map((v) => `<option value="${attr(v)}"
                    ${b.cible.exploitant === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
            </select>
            <select class="ramp-select" onchange="rampComCible('immatriculation', this.value)">
                <option value="">${rt('f_immat')}</option>
                ${rampComRegValeurs('immatriculation').map((v) => `<option value="${attr(v)}"
                    ${b.cible.immatriculation === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
            </select>
            <input class="ramp-input" placeholder="${attr(rt('com_rechercher_insp'))}"
                   value="${attr(b.cible.recherche)}" oninput="rampComCible('recherche', this.value)">
        </div>
        <div class="ramp-table-wrap" style="max-height:220px;">
            <table class="ramp-table">
                <thead><tr>
                    <th style="width:90px;">${rt('c_poi')}</th><th style="width:95px;">${rt('c_date')}</th>
                    <th>${rt('c_exploitant')}</th><th style="width:110px;">${rt('c_immat_court')}</th>
                    <th style="width:70px;text-align:center;">${rt('c_ecarts')}</th>
                    <th style="width:70px;text-align:center;">${rt('com_choisir')}</th>
                </tr></thead>
                <tbody>
                    ${inspections.length ? inspections.map((i) => {
        // Une seule inspection est retenue à la fois : la ligne choisie se
        // teinte, et sa case est la seule cochée — les autres restent vides,
        // sans quoi toutes paraissaient l'être.
        const retenue = i.id === b.inspection_id;
        return `<tr class="${retenue ? 'ramp-rang-choisi' : ''}">
                        <td>${i.poi_reference ? `<strong class="ramp-code">${esc(i.poi_reference)}</strong>`
            : '<span class="ramp-vide">—</span>'}</td>
                        <td>${esc(dateCourte(i.date))}</td>
                        <td><strong>${esc(i.exploitant || '—')}</strong>
                            <span class="ramp-sous-titre">${esc(i.pays || '')}</span></td>
                        <td>${esc(i.immatriculation || '—')}</td>
                        <td style="text-align:center;">${(i.anomalies || []).length}</td>
                        <td style="text-align:center;">
                            <button class="btn btn-outline btn-sm ramp-btn-icone${retenue ? ' ramp-fait' : ''}"
                                    aria-pressed="${retenue}"
                                    onclick="rampComChoisirInspection(${arg(i.id)})"
                                    title="${attr(rt('com_choisir'))}" aria-label="${attr(rt('com_choisir'))}">${
    retenue ? icones().check : icones().caseVide}</button>
                        </td>
                    </tr>`;
    }).join('')
                        : `<tr><td colspan="6" class="ramp-table-vide">${rt('aucune_inspection')}</td></tr>`}
                </tbody>
            </table>
        </div>
        ${rampComEcartsChoixHtml(b)}
    </div>`}

    <div class="ramp-card">
        <div class="ramp-card-bande"><span class="ramp-card-lettre">B</span>${rt('com_destinataires')}</div>
        <p class="ramp-sous-titre">${rt('com_destinataires_aide')}</p>
        <div class="ramp-com-etats">
            ${rampComEtats().map((e) => `<label class="ramp-com-etat">
                <input type="checkbox" ${b.etats_destinataires.includes(e) ? 'checked' : ''}
                       onchange="rampComBasculerEtat(${arg(e)})">
                <span>${esc(e)}</span>
            </label>`).join('')}
        </div>
        <div class="ramp-champ" style="margin-top:.7rem;">
            <label>${rt('com_objet')}</label>
            <input class="ramp-input" id="rampComObjet" value="${attr(b.objet)}"
                   oninput="rampComSaisie('objet', this.value)">
        </div>
        <div class="ramp-champ">
            <label>${rt('com_message')}</label>
            <textarea class="ramp-input" id="rampComMessage" rows="5"
                      oninput="rampComSaisie('message', this.value)">${esc(b.message)}</textarea>
        </div>
        ${rampComPiecesEnAttenteHtml()}
        <p class="ramp-erreur" id="rampComErreur"></p>
    </div>

    <div class="ramp-poi-bas">
        <span class="ramp-sous-titre">${rt('com_emetteur')} : ${esc(b.etat_emetteur || '—')}</span>
        <span style="flex:1;"></span>
        <button class="btn btn-outline btn-sm" onclick="rampFermerSlider()">${rt('annuler')}</button>
        <button class="btn btn-primary btn-sm" onclick="rampComEnvoyer()">
            ${icones().check} ${rt('com_envoyer')}</button>
    </div>`;
}

export function rampComPiecesEnAttenteHtml(): string {
  return `
    <div class="ramp-champ">
        <label>${rt('com_pieces')}</label>
        ${RAMP_COM.enAttente.map((f, n) => `<div class="ramp-preuve-ligne">
            <span>${icones().upload} ${esc(f.name)}
                <span class="ramp-sous-titre">${Math.round(f.size / 1024)} Ko</span></span>
            <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampComRetirerPiece(${n})"
                    title="${attr(rt('retirer'))}" aria-label="${attr(rt('retirer'))}">${icones().x}</button>
        </div>`).join('')}
        <button class="btn btn-outline btn-sm" onclick="this.nextElementSibling.click()">
            ${icones().upload} ${rt('com_joindre')}</button>
        <input type="file" multiple style="display:none;" onchange="rampComJoindre(this)">
    </div>`;
}
