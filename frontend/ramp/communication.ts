// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le menu
// « Partages », ce que les États membres mettent en commun (ADR-003, 5.c —
// n° 5.f.146).
//
// Trois sous-menus. Les écarts régionaux d'abord : tous les constats relevés
// par les États membres, quelle que soit l'AAC qui tient l'inspection — la
// seule lecture du module qui franchisse les instances, et le point de départ
// d'une requête. Viennent ensuite les requêtes elles-mêmes, puis les
// transmissions qu'un État met à la disposition des autres.
//
// Un État écrit à un ou plusieurs autres au sujet d'une inspection, parfois
// d'un écart précis. Le fil reste attaché à ce dont il parle, accepte des
// pièces jointes de part et d'autre, et se referme quand la question est
// épuisée. Écran réservé à la vue AAC : entre États, pas avec l'exploitant.
//
// Ce fichier porte l'état de l'écran, ses chargements, la liste des requêtes et
// le fil d'une requête ; les écarts régionaux et les partages sont dans
// `communication-regional.ts`, la nouvelle requête dans
// `communication-nouvelle.ts` — pour tenir chacun sous les six cents lignes.
//
// Converti à la lettre depuis `ramp-communication.js` : les mêmes gardes, dans
// le même ordre, les mêmes requêtes, le même HTML au caractère près.
import {
  arg, attr, badgeCat, confirmer, dateCourte, esc, icones, norm, rampApi, rampApiRacine,
  rampAfficherSlider, rampEtat, rampFermerSlider, rampRenderPage, rampToast, rt, vuePrestataire,
} from './partage';
import { rampComPartagesHtml, rampComRegionalHtml } from './communication-regional';
import { rampComDeposerPieces, rampComPiecesEnAttenteHtml } from './communication-nouvelle';

// ── Ce que l'écran manie ──
// Des formes lâches : tout vient du serveur, et l'ancien lisait chaque champ
// sans garde. Un champ absent se lit donc `undefined`, ici comme là.

export interface PieceCom { id?: unknown; intitule?: string; nom_origine?: string; taille?: number }
export interface EcartVise { item?: string | undefined; categorie?: unknown; description?: string | undefined }
export interface ObjetReference {
  poi_reference?: string; exploitant?: string; immatriculation?: string; aeronef?: string;
  pays?: string; classe_action?: string; date?: string;
  item?: string; categorie?: unknown; description?: string; ecarts?: EcartVise[];
}
export interface EchangeCom { id?: unknown; etat?: string; auteur?: string; date?: string; message?: string; pieces?: PieceCom[] }
export interface RequeteCom {
  id?: unknown; statut?: string; objet?: string; message?: string;
  etat_emetteur?: string; etats_destinataires?: string[]; objet_reference?: ObjetReference;
  cree_le?: string; cree_par?: string; close_le?: string; close_par?: string;
  pieces?: PieceCom[]; echanges?: EchangeCom[];
}
export interface EcartRegional {
  id?: unknown; itemCode?: string; description?: string; stdRef?: string; suivi?: string;
  categorie?: unknown; preuves?: PieceCom[]; inspection?: InspectionRegionale;
}
export interface InspectionRegionale {
  id?: unknown; date?: string; pays?: string; exploitant?: string; immatriculation?: string;
  aeronef?: string; vol?: string; poi_reference?: string; status?: string; anomalies?: EcartRegional[];
}
export interface LettrePartage { cible?: string; envoye_le?: string; destinataire?: string; objet?: string; message?: string }
export interface PartageRecu {
  id?: unknown; reference?: string; partage_le?: string; partage_etat?: string; partage_par?: string;
  etats?: string[]; objet_reference?: ObjetReference; communications?: LettrePartage[]; pieces?: PieceCom[];
}
export interface CibleCom { annee: string; etat: string; exploitant: string; immatriculation: string; recherche: string }
export interface BrouillonCom {
  objet: string; message: string; etats_destinataires: string[]; etat_emetteur: string;
  inspection_id: unknown; ecart_ids: unknown[];
  designation?: { inspection: InspectionRegionale; ecart: EcartRegional | null } | null;
  cible: CibleCom;
}
export interface EtatCom {
  chargement: boolean; demande: boolean;
  requetes: RequeteCom[]; etats: string[]; mesEtats: string[]; peutEcrire: boolean;
  filtres: { statut: string; etat: string; recherche: string };
  ouverte: RequeteCom | null;
  brouillon: BrouillonCom | null;
  enAttente: File[];
  onglet: string;
  regionales: InspectionRegionale[]; regionalDemande: boolean; regionalChargement: boolean;
  preuvesOuvertes: { inspection: InspectionRegionale; ecart: EcartRegional } | null;
  filtresRegional: { etat: string; exploitant: string; categorie: string; recherche: string };
  partages: PartageRecu[]; partagesDemandes: boolean; partageOuvert: PartageRecu | null;
  partageLettres: Record<string, boolean>;
}

// Le message d'une erreur levée : l'ancien lisait `e.message` sur ce qu'il
// recevait, sans garde. Un refus `null` lève donc dans le `catch`, ici comme là.
export const messageDe = (e: unknown): string | undefined => (e as { message?: string }).message;

export const RAMP_COM: EtatCom = {
  chargement: false, demande: false,
  requetes: [], etats: [], mesEtats: [], peutEcrire: false,
  filtres: { statut: '', etat: '', recherche: '' },
  // Requête ouverte en volet, et brouillon de la requête en cours de saisie.
  ouverte: null,
  brouillon: null,
  // Pièces déposées avant l'envoi : elles n'existent au serveur qu'une fois
  // la requête ou l'échange créé, on les garde donc ici en attendant.
  enAttente: [],
  // Sous-menu affiché : les écrans s'ouvrent sur les écarts régionaux, d'où
  // partent les requêtes ; viennent ensuite les requêtes elles-mêmes et les
  // transmissions mises à disposition par d'autres États.
  onglet: 'regional',
  // Écarts relevés par tous les États : les inspections arrivent avec les
  // leurs, comme sur les écrans du module.
  regionales: [], regionalDemande: false, regionalChargement: false,
  // Pièces d'un constat ouvertes en volet, en lecture seule.
  preuvesOuvertes: null,
  filtresRegional: { etat: '', exploitant: '', categorie: '', recherche: '' },
  partages: [], partagesDemandes: false, partageOuvert: null,
  // Lettres d'un partage dépliées : repliées d'office — on vient d'abord y
  // chercher les pièces jointes.
  partageLettres: {},
};

export const rampComPeut = (): boolean => !vuePrestataire();

export async function rampChargerRequetes(): Promise<void> {
  if (RAMP_COM.chargement) return;
  RAMP_COM.chargement = true;
  try {
    const r = await rampApi('/requetes') as { requetes?: RequeteCom[]; etats?: string[]; mes_etats?: string[]; peut_ecrire?: unknown };
    RAMP_COM.requetes = r.requetes || [];
    RAMP_COM.etats = r.etats || [];
    RAMP_COM.mesEtats = r.mes_etats || [];
    RAMP_COM.peutEcrire = !!r.peut_ecrire;
  } catch (e) {
    rampToast(messageDe(e) || rt('m_chargement_impossible'), 'error');
    RAMP_COM.requetes = [];
  }
  RAMP_COM.chargement = false;
  rampRenderPage();
}

export async function rampChargerPartages(): Promise<void> {
  try {
    const r = await rampApi('/partages') as { partages?: PartageRecu[]; etats?: string[] };
    RAMP_COM.partages = r.partages || [];
    if (!RAMP_COM.etats.length) RAMP_COM.etats = r.etats || [];
  } catch (e) {
    rampToast(messageDe(e) || rt('m_chargement_impossible'), 'error');
    RAMP_COM.partages = [];
  }
  rampRenderPage();
}

// Les écarts de tous les États. Une seule route, et elle ne sert qu'à lire :
// ce que l'écran en fait, c'est une table et des requêtes.
export async function rampChargerEcartsRegionaux(): Promise<void> {
  RAMP_COM.regionalChargement = true;
  try {
    const r = await rampApi('/ecarts-regionaux') as { inspections?: InspectionRegionale[]; etats?: string[]; mes_etats?: string[]; peut_ecrire?: unknown };
    RAMP_COM.regionales = r.inspections || [];
    if (!RAMP_COM.etats.length) RAMP_COM.etats = r.etats || [];
    if (!RAMP_COM.mesEtats.length) RAMP_COM.mesEtats = r.mes_etats || [];
    // L'écran s'ouvre sur cet onglet : le bouton de requête doit savoir
    // s'il a lieu d'être sans attendre le chargement des requêtes.
    RAMP_COM.peutEcrire = !!r.peut_ecrire;
  } catch (e) {
    rampToast(messageDe(e) || rt('m_chargement_impossible'), 'error');
    RAMP_COM.regionales = [];
  }
  RAMP_COM.regionalChargement = false;
  rampRenderPage();
}

export function rampComOnglet(cle: string): void {
  RAMP_COM.onglet = cle;
  if (cle === 'partages' && !RAMP_COM.partagesDemandes) {
    RAMP_COM.partagesDemandes = true;
    setTimeout(rampChargerPartages, 0);
  }
  rampRenderPage();
}

// L'inspection d'un écart régional, pour l'aperçu du rapport : elle ne figure
// pas dans les données de l'instance, l'écran la tient de sa propre liste.
export const rampComInspectionRegionale = (id: unknown): InspectionRegionale | null => (RAMP_COM.regionales || []).find((i) => i.id === id) || null;

// ══════════════════════════════════════
//  Liste des requêtes
// ══════════════════════════════════════

export function rampComFiltrees(): RequeteCom[] {
  const F = RAMP_COM.filtres;
  const q = norm(F.recherche);
  return RAMP_COM.requetes.filter((r) => {
    if (F.statut && r.statut !== F.statut) return false;
    if (F.etat && r.etat_emetteur !== F.etat
      && !(r.etats_destinataires || []).includes(F.etat)) return false;
    if (!q) return true;
    const ref = r.objet_reference || {};
    return [r.objet, r.message, ref.poi_reference, ref.exploitant, ref.immatriculation,
      // Les items de tous les constats visés, et non du seul premier.
      rampComEcartsVises(ref).map((e) => e.item).join(' ')]
      .some((v) => norm(v).includes(q));
  });
}

export function rampComFiltre(cle: keyof EtatCom['filtres'], valeur: string): void {
  RAMP_COM.filtres[cle] = valeur;
  rampRenderPage();
}

export function rampComReset(): void {
  RAMP_COM.filtres = { statut: '', etat: '', recherche: '' };
  rampRenderPage();
}

export const rampComEtats = (): string[] => (RAMP_COM.etats.length ? RAMP_COM.etats : (rampEtat().etatsInspection || []));

// Ce dont la requête parle, en une ligne.
export function rampComObjetLigne(r: RequeteCom): string {
  const o = r.objet_reference || {};
  if (!o.exploitant && !o.poi_reference) return `<span class="ramp-vide">—</span>`;
  const bouts = [
    o.poi_reference ? `<strong class="ramp-code">${esc(o.poi_reference)}</strong>` : '',
    o.exploitant ? esc(o.exploitant) : '',
    o.immatriculation ? esc(o.immatriculation) : '',
    o.date ? esc(dateCourte(o.date)) : '',
    // Une requête peut viser plusieurs constats : chacun porte son item.
    rampComEcartsVises(o).map((e) => (e.item
      ? `<span class="ramp-badge items">${esc(e.item)}</span>` : '')).join(' '),
  ].filter(Boolean);
  return bouts.join(' · ');
}

export function rampRenderCommunication(): string {
  if (!rampComPeut()) {
    return `<div class="ramp-card"><p class="ramp-sous-titre">${rt('com_reserve_aac')}</p></div>`;
  }
  if (!RAMP_COM.demande) {
    RAMP_COM.demande = true;
    setTimeout(rampChargerRequetes, 0);
  }
  const liste = rampComFiltrees();
  const F = RAMP_COM.filtres;
  const onglet = (cle: string, libelle: string): string => `<button class="ramp-onglet${RAMP_COM.onglet === cle ? ' actif' : ''}"
        onclick="rampComOnglet(${arg(cle)})">${libelle}</button>`;

  const onglets = `<div class="ramp-onglets">
        ${onglet('regional', rt('com_onglet_regional'))}
        ${onglet('requetes', rt('com_onglet_requetes'))}
        ${onglet('partages', rt('com_onglet_partages'))}
    </div>`;

  if (RAMP_COM.onglet === 'regional') {
    return `
        <div class="ramp-page-header"><h2>${rt('nav_partages')}</h2></div>
        ${onglets}
        ${rampComRegionalHtml()}`;
  }

  if (RAMP_COM.onglet === 'partages') {
    return `
        <div class="ramp-page-header"><h2>${rt('nav_partages')}</h2></div>
        ${onglets}
        ${rampComPartagesHtml()}`;
  }

  return `
    <div class="ramp-page-header">
        <h2>${rt('nav_partages')}</h2>
        ${RAMP_COM.peutEcrire ? `<button class="btn btn-primary btn-sm" onclick="rampComNouvelle()">
            ${icones().add} ${rt('com_nouvelle')}</button>` : ''}
    </div>
    ${onglets}
    <div class="ramp-filtres ramp-com-filtres">
        <select class="ramp-select" onchange="rampComFiltre('statut', this.value)">
            <option value="">${rt('com_tous_statuts')}</option>
            <option value="ouverte" ${F.statut === 'ouverte' ? 'selected' : ''}>${rt('com_ouverte')}</option>
            <option value="close" ${F.statut === 'close' ? 'selected' : ''}>${rt('com_close')}</option>
        </select>
        <select class="ramp-select" onchange="rampComFiltre('etat', this.value)">
            <option value="">${rt('com_tous_etats')}</option>
            ${rampComEtats().map((e) => `<option value="${attr(e)}"
                ${F.etat === e ? 'selected' : ''}>${esc(e)}</option>`).join('')}
        </select>
        <input class="ramp-input" placeholder="${attr(rt('com_rechercher'))}"
               value="${attr(F.recherche)}" oninput="rampComFiltre('recherche', this.value)">
        <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampComReset()"
                title="${attr(rt('f_reinitialiser'))}" aria-label="${attr(rt('f_reinitialiser'))}">${icones().reset}</button>
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table">
                <thead><tr>
                    <th style="width:110px;">${rt('com_c_date')}</th>
                    <th style="width:22%;">${rt('com_c_objet')}</th>
                    <th>${rt('com_c_reference')}</th>
                    <th style="width:120px;">${rt('com_c_emetteur')}</th>
                    <th style="width:18%;">${rt('com_c_destinataires')}</th>
                    <th style="width:80px;text-align:center;">${rt('com_c_echanges')}</th>
                    <th style="width:100px;">${rt('c_statut')}</th>
                    <th style="width:70px;text-align:center;">${rt('c_voir')}</th>
                </tr></thead>
                <tbody>${RAMP_COM.chargement
                    ? `<tr><td colspan="8" class="ramp-table-vide">${rt('u_chargement')}</td></tr>`
                    : (liste.length
                        ? liste.map(rampComLigne).join('')
                        : `<tr><td colspan="8" class="ramp-table-vide">${rt('com_aucune')}</td></tr>`)}
                </tbody>
            </table>
        </div>
    </div>`;
}

export function rampComLigne(r: RequeteCom): string {
  const close = r.statut === 'close';
  const pieces = (r.pieces || []).length
    + (r.echanges || []).reduce((n, e) => n + (e.pieces || []).length, 0);
  return `<tr${close ? ' style="opacity:.6;"' : ''}>
        <td>${esc(dateCourte((r.cree_le || '').slice(0, 10)))}</td>
        <td><strong>${esc(r.objet)}</strong></td>
        <td>${rampComObjetLigne(r)}</td>
        <td>${esc(r.etat_emetteur || '—')}</td>
        <td>${(r.etats_destinataires || []).map((e) =>
            `<span class="ramp-badge items">${esc(e)}</span>`).join(' ')}</td>
        <td style="text-align:center;">${(r.echanges || []).length}${pieces
            ? ` <span class="ramp-sous-titre">· ${pieces} ${icones().upload ? '' : ''}📎</span>` : ''}</td>
        <td><span class="ramp-badge ${close ? 'zero' : 'ecarts'}">
            ${close ? rt('com_close') : rt('com_ouverte')}</span></td>
        <td class="ramp-cell-actions">
            <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampComOuvrir(${arg(r.id)})"
                    title="${attr(rt('com_ouvrir_fil'))}" aria-label="${attr(rt('com_ouvrir_fil'))}">${icones().eye}</button>
        </td>
    </tr>`;
}
// ══════════════════════════════════════
//  Fil d'une requête
// ══════════════════════════════════════

export async function rampComOuvrir(id: unknown): Promise<void> {
  try {
    RAMP_COM.ouverte = await rampApi(`/requetes/${encodeURIComponent(id as string)}`) as RequeteCom;
    RAMP_COM.enAttente = [];
    rampVoletFilCommunication();
  } catch (e) { rampToast(messageDe(e) || rt('m_chargement_impossible'), 'error'); }
}

export function rampVoletFilCommunication(): void {
  const r = RAMP_COM.ouverte;
  if (!r) return;
  rampAfficherSlider(`
        <div class="ramp-slider-header">
            <button class="btn btn-outline btn-sm ramp-slider-retour" onclick="rampFermerSlider()">
                ${icones().back} ${rt('retour')}
            </button>
            <span style="display:flex;">${icones().contacts}</span>
            <span class="ramp-slider-titre">${esc(r.objet)}</span>
        </div>
        <div class="ramp-slider-body">${rampComFilHtml(r)}</div>`, 'moitie');
  rampEtat().voletRejouer = rampVoletFilCommunication;
}

export const rampComAuteur = (e: { etat?: string | undefined; auteur?: string | undefined }): string => [e.etat, e.auteur].filter(Boolean).join(' · ');

export function rampComPiecesHtml(requeteId: unknown, pieces: PieceCom[] | undefined): string {
  if (!pieces || !pieces.length) return '';
  return `<div class="ramp-preuves-liste">
        ${pieces.map((p) => `<a class="ramp-preuve-ligne" style="text-decoration:none;"
            href="${rampApiRacine()}/requetes/${encodeURIComponent(requeteId as string)}/pieces/${encodeURIComponent(p.id as string)}/fichier">
            <span>${icones().download} ${esc(p.intitule || p.nom_origine)}</span>
            <span class="ramp-sous-titre">${Math.round((p.taille || 0) / 1024)} Ko</span>
        </a>`).join('')}
    </div>`;
}

// Les constats d'une requête, au fil ouvert. Une requête d'avant n'en
// désignait qu'un, décrit par trois champs ; on la lit comme les autres.
export function rampComEcartsVises(o: ObjetReference): EcartVise[] {
  if ((o.ecarts || []).length) return o.ecarts as EcartVise[];
  if (!o.item && !o.description) return [];
  return [{ item: o.item, categorie: o.categorie, description: o.description }];
}

export function rampComEcartsVisesHtml(o: ObjetReference): string {
  const ecarts = rampComEcartsVises(o);
  if (!ecarts.length) return '';
  return `
        <div class="ramp-champ" style="margin-top:.5rem;">
            <label>${rt('com_ecart_vise')}</label>
            ${ecarts.map((e) => `<div class="ramp-poi-recap-ligne pleine">
                <i><strong class="ramp-code">${esc(e.item || '—')}</strong>
                    ${e.categorie ? badgeCat(e.categorie) : ''}</i>
                <span>${esc(e.description || '')}</span>
            </div>`).join('')}
        </div>`;
}

export function rampComFilHtml(r: RequeteCom): string {
  const close = r.statut === 'close';
  const o = r.objet_reference || {};
  const rappel = (cle: string, valeur: unknown): string => (valeur
    ? `<div class="ramp-poi-recap-ligne"><i>${rt(cle)}</i><span>${esc(valeur)}</span></div>` : '');

  return `
    <div class="ramp-card">
        <div class="ramp-card-bande">
            <span class="ramp-card-lettre">A</span>${rt('com_requete')}
            <span class="ramp-badge ${close ? 'zero' : 'ecarts'}">${close ? rt('com_close') : rt('com_ouverte')}</span>
        </div>
        <div class="ramp-poi-recap">
            ${rappel('com_emetteur', r.etat_emetteur)}
            ${rappel('com_destinataires', (r.etats_destinataires || []).join(', '))}
            ${rappel('c_poi', o.poi_reference)}
            ${rappel('c_date', o.date ? dateCourte(o.date) : '')}
            ${rappel('c_exploitant', o.exploitant)}
            ${rappel('c_immat_court', o.immatriculation)}
        </div>
        ${rampComEcartsVisesHtml(o)}
    </div>

    <div class="ramp-card">
        <div class="ramp-card-bande"><span class="ramp-card-lettre">B</span>${rt('com_fil')}</div>
        <div class="ramp-suivi-liste">
            <div class="ramp-suivi-entree">
                <div class="ramp-suivi-entete">
                    <strong>${esc(rampComAuteur({ etat: r.etat_emetteur, auteur: r.cree_par }))}</strong>
                    <span class="ramp-sous-titre">${esc(dateCourte((r.cree_le || '').slice(0, 10)))}</span>
                </div>
                <p>${esc(r.message)}</p>
                ${rampComPiecesHtml(r.id, r.pieces)}
            </div>
            ${(r.echanges || []).map((e) => `<div class="ramp-suivi-entree">
                <div class="ramp-suivi-entete">
                    <strong>${esc(rampComAuteur(e))}</strong>
                    <span class="ramp-sous-titre">${esc(dateCourte((e.date || '').slice(0, 10)))}</span>
                </div>
                <p>${esc(e.message)}</p>
                ${rampComPiecesHtml(r.id, e.pieces)}
            </div>`).join('')}
        </div>

        ${close ? `<p class="ramp-note">${rt('com_close_le',
            dateCourte((r.close_le || '').slice(0, 10)), esc(r.close_par || ''))}</p>` : `
        <div class="ramp-champ" style="margin-top:.8rem;">
            <label>${rt('com_repondre')}</label>
            <textarea class="ramp-input" id="rampComReponse" rows="3"></textarea>
        </div>
        ${rampComPiecesEnAttenteHtml()}
        <p class="ramp-erreur" id="rampComErreur"></p>`}
    </div>

    <div class="ramp-poi-bas">
        <span style="flex:1;"></span>
        ${close
            ? `<button class="btn btn-outline btn-sm" onclick="rampComRouvrir()">
                ${icones().reset} ${rt('com_rouvrir')}</button>`
            : `<button class="btn btn-outline btn-sm" onclick="rampComCloturer()">
                ${icones().check} ${rt('com_cloturer')}</button>
               <button class="btn btn-primary btn-sm" onclick="rampComRepondre()">
                ${icones().check} ${rt('com_envoyer_reponse')}</button>`}
    </div>`;
}

export async function rampComRepondre(): Promise<void> {
  const r = RAMP_COM.ouverte as RequeteCom;
  const champ = document.getElementById('rampComReponse') as HTMLTextAreaElement | null;
  const err = document.getElementById('rampComErreur');
  const message = (champ && champ.value.trim()) || '';
  if (!message) { if (err) err.textContent = rt('com_message_requis'); return; }
  try {
    const rep = await rampApi(`/requetes/${encodeURIComponent(r.id as string)}/echanges`, {
      method: 'POST', body: JSON.stringify({ message }),
    }) as { id?: unknown };
    await rampComDeposerPieces(r.id, rep.id);
    await rampComOuvrir(r.id);
    await rampChargerRequetes();
    rampToast(rt('com_reponse_envoyee'));
  } catch (e) {
    if (err) err.textContent = messageDe(e) || rt('m_enregistrement_impossible');
  }
}

export async function rampComCloturer(): Promise<void> {
  const r = RAMP_COM.ouverte as RequeteCom;
  if (!await confirmer(rt('com_confirmer_cloture'))) return;
  try {
    await rampApi(`/requetes/${encodeURIComponent(r.id as string)}/cloturer`, { method: 'POST', body: '{}' });
    await rampComOuvrir(r.id);
    await rampChargerRequetes();
    rampToast(rt('com_close_ok'));
  } catch (e) { rampToast(messageDe(e) || rt('m_enregistrement_impossible'), 'error'); }
}

export async function rampComRouvrir(): Promise<void> {
  const r = RAMP_COM.ouverte as RequeteCom;
  try {
    await rampApi(`/requetes/${encodeURIComponent(r.id as string)}/rouvrir`, { method: 'POST', body: '{}' });
    await rampComOuvrir(r.id);
    await rampChargerRequetes();
    rampToast(rt('com_rouverte'));
  } catch (e) { rampToast(messageDe(e) || rt('m_enregistrement_impossible'), 'error'); }
}
