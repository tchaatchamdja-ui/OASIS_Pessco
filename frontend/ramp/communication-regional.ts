// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le menu
// « Partages », ses écarts régionaux et ses partages reçus (ADR-003, 5.c —
// n° 5.f.146).
//
// La seconde part de l'ancien `ramp-communication.js` : la table des constats
// relevés par tous les États, les pièces d'un constat en lecture seule, et ce
// que d'autres États ont mis à disposition. L'état de l'écran et ses
// chargements sont dans `communication.ts`.
//
// Converti à la lettre : les mêmes gardes, dans le même ordre, les mêmes
// requêtes, le même HTML au caractère près.
import {
  arg, attr, badgeCat, dateCourte, esc, famille, icones, norm, rampAfficherSlider, rampApi,
  rampApiRacine, rampEtat, rampRenderPage, rampToast, rt,
} from './partage';
import {
  type EcartRegional, type EtatCom, type InspectionRegionale, type PartageRecu, type LettrePartage, type PieceCom, RAMP_COM,
  messageDe, rampChargerEcartsRegionaux, rampChargerPartages, rampComInspectionRegionale,
} from './communication';

// ══════════════════════════════════════
//  Écarts relevés par tous les États
// ══════════════════════════════════════
// La table des constats du dispositif entier. Chaque ligne mène à deux gestes :
// lire le rapport de l'inspection qui l'a relevé — il se consulte quel que soit
// l'État qui le tient —, ou ouvrir une requête déjà remplie de ce que l'écart
// dit de lui-même.

export function rampComRegFiltre(cle: keyof EtatCom['filtresRegional'], valeur: string): void {
  RAMP_COM.filtresRegional[cle] = valeur;
  rampRenderPage();
}

export function rampComRegReset(): void {
  RAMP_COM.filtresRegional = { etat: '', exploitant: '', categorie: '', recherche: '' };
  rampRenderPage();
}

// Les écarts à plat, chacun portant son inspection, comme sur l'écran « Écarts »
// du module.
export function rampComRegEcarts(): EcartRegional[] {
  const F = RAMP_COM.filtresRegional;
  const q = norm(F.recherche);
  const lignes: EcartRegional[] = [];
  (RAMP_COM.regionales || []).forEach((i) => {
    if (F.etat && i.pays !== F.etat) return;
    if (F.exploitant && i.exploitant !== F.exploitant) return;
    (i.anomalies || []).forEach((a) => {
      if (F.categorie && String(a.categorie) !== F.categorie) return;
      if (q && ![a.itemCode, a.description, a.stdRef, a.suivi,
        i.exploitant, i.immatriculation, i.aeronef, i.poi_reference, i.pays]
        .some((v) => norm(v).includes(q))) return;
      lignes.push({ ...a, inspection: i });
    });
  });
  return lignes;
}

// Valeurs encore proposables : celles que porte la liste régionale, non celles
// de l'instance — ce sont les exploitants de tous les États qu'on filtre ici.
export const rampComRegValeurs = (champ: 'pays' | 'exploitant' | 'immatriculation'): string[] => [...new Set((RAMP_COM.regionales || [])
  .map((i) => i[champ]).filter(Boolean) as string[])].sort((a, b) => String(a).localeCompare(String(b), 'fr'));

// Les années couvertes par les inspections du dispositif, la plus récente
// d'abord — celles de l'instance ne suffisent plus à désigner ce dont une
// requête parle.
export const rampComRegAnnees = (): string[] => [...new Set((RAMP_COM.regionales || [])
  .map((i) => String(i.date || '').slice(0, 4)).filter((a) => /^\d{4}$/.test(a)))]
  .sort((a, b) => Number(b) - Number(a));

export function rampComRegionalHtml(): string {
  if (!RAMP_COM.regionalDemande) {
    RAMP_COM.regionalDemande = true;
    setTimeout(rampChargerEcartsRegionaux, 0);
  }
  const F = RAMP_COM.filtresRegional;
  const lignes = rampComRegEcarts();
  const etats = new Set(lignes.map((a) => (a.inspection as InspectionRegionale).pays).filter(Boolean));
  const cats = famille('categories');
  const opt = (v: unknown, l: unknown, cur: unknown): string => `<option value="${attr(v)}" ${
        String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;

  return `
    <p class="ramp-note">${rt('reg_aide')}</p>
    <div class="ramp-filtres">
        <select class="ramp-select" onchange="rampComRegFiltre('etat', this.value)">
            <option value="">${rt('f_etats')}</option>
            ${rampComRegValeurs('pays').map((v) => opt(v, v, F.etat)).join('')}
        </select>
        <select class="ramp-select" onchange="rampComRegFiltre('exploitant', this.value)">
            <option value="">${rt('f_exploitants')}</option>
            ${rampComRegValeurs('exploitant').map((v) => opt(v, v, F.exploitant)).join('')}
        </select>
        <select class="ramp-select" onchange="rampComRegFiltre('categorie', this.value)">
            <option value="">${rt('f_categories')}</option>
            ${['1', '2', '3'].map((c) => {
        const t = cats.find((x) => String(x.code) === c);
        return opt(c, t ? t.label : c, F.categorie);
    }).join('')}
        </select>
        <div class="ramp-recherche-boite">
            <input type="text" placeholder="${attr(rt('f_rechercher'))}…" value="${attr(F.recherche)}"
                   oninput="rampComRegFiltre('recherche', this.value)">
        </div>
        <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampComRegReset()"
                title="${attr(rt('f_reinitialiser'))}" aria-label="${attr(rt('f_reinitialiser'))}">${icones().reset}</button>
    </div>
    <p class="ramp-sous-titre">${rt('reg_resume', lignes.length, etats.size)}</p>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <!-- Largeurs fixées, comme à la table des écarts : sans cela le
                 navigateur les répartit sur ce que chaque colonne contient, et
                 la description — seule à savoir se replier — est la première
                 rognée. L'exploitant et son appareil tiennent une colonne. -->
            <table class="ramp-table ramp-table-fixe">
                <thead><tr>
                    <th style="width:92px;">${rt('c_date')}</th>
                    <th style="width:96px;">${rt('c_etat')}</th>
                    <th style="width:162px;">${rt('c_exploitant_immat')}</th>
                    <th style="width:64px;">${rt('c_item')}</th>
                    <th>${rt('c_description')}</th>
                    <th style="width:66px;text-align:center;">${rt('c_cat_court')}</th>
                    <th style="width:92px;">${rt('c_statut')}</th>
                    <th style="width:138px;text-align:center;">${rt('c_voir')}</th>
                </tr></thead>
                <tbody>${RAMP_COM.regionalChargement
        ? `<tr><td colspan="8" class="ramp-table-vide">${rt('u_chargement')}</td></tr>`
        : (lignes.length
            ? lignes.map(rampComRegLigne).join('')
            : `<tr><td colspan="8" class="ramp-table-vide">${rt('reg_aucun')}</td></tr>`)}
                </tbody>
            </table>
        </div>
    </div>`;
}

export function rampComRegLigne(a: EcartRegional): string {
  const i = a.inspection as InspectionRegionale;
  const pieces = (a.preuves || []).length;
  return `<tr>
        <td style="white-space:nowrap;">${esc(dateCourte(i.date))}</td>
        <td>${esc(i.pays || '—')}</td>
        <td>
            <strong>${esc(i.exploitant || '—')}</strong>
            <span class="ramp-sous-ligne">${esc(i.immatriculation || '—')}</span>
        </td>
        <td><strong class="ramp-code">${esc(a.itemCode || '—')}</strong></td>
        <td class="ramp-ecart-desc">${esc(a.description || '—')}</td>
        <td style="text-align:center;">${badgeCat(a.categorie)}</td>
        <td>${esc(a.suivi || i.status || '—')}</td>
        <td class="ramp-cell-actions">
            <button class="btn btn-outline btn-sm ramp-btn-icone"
                    onclick="rampOuvrirApercu(${arg(i.id)})"
                    title="${attr(rt('reg_rapport'))}" aria-label="${attr(rt('reg_rapport'))}">${icones().eye}</button>
            <button class="btn btn-outline btn-sm ramp-btn-icone ramp-btn-marque"
                    ${pieces ? '' : 'disabled'}
                    onclick="rampComPreuvesEcart(${arg(i.id)}, ${arg(a.id)})"
                    title="${attr(pieces ? `${rt('reg_pieces')} (${pieces})` : rt('reg_pieces_aucune'))}" aria-label="${attr(pieces ? `${rt('reg_pieces')} (${pieces})` : rt('reg_pieces_aucune'))}">
                ${icones().upload}
                ${pieces ? `<span class="ramp-btn-badge">${pieces}</span>` : ''}</button>
            ${RAMP_COM.peutEcrire ? `<button class="btn btn-outline btn-sm ramp-btn-icone"
                    onclick="rampComRequeteEcart(${arg(i.id)}, ${arg(a.id)})"
                    title="${attr(rt('reg_requete'))}" aria-label="${attr(rt('reg_requete'))}">${icones().contacts}</button>` : ''}
        </td>
    </tr>`;
}

// ── Pièces d'un constat, en lecture seule ──
// Ce que l'État qui a relevé l'écart a déposé pour en suivre la correction :
// on le lit et on le télécharge, on n'y touche pas. Le volet de suivi du
// module, lui, sert à déposer — ce n'est pas ce qu'on fait chez un voisin.
export function rampComPreuvesEcart(inspectionId: unknown, ecartId: unknown): void {
  const insp = rampComInspectionRegionale(inspectionId);
  const ec = insp ? (insp.anomalies || []).find((a) => a.id === ecartId) : null;
  if (!ec) return;
  RAMP_COM.preuvesOuvertes = { inspection: insp as InspectionRegionale, ecart: ec };
  rampComVoletPreuves();
}

export function rampComVoletPreuves(): void {
  const o = RAMP_COM.preuvesOuvertes;
  if (!o) return;
  rampAfficherSlider(`
        <div class="ramp-slider-header">
            <button class="btn btn-outline btn-sm ramp-slider-retour" onclick="rampFermerSlider()">
                ${icones().back} ${rt('retour')}
            </button>
            <span style="display:flex;">${icones().upload}</span>
            <span class="ramp-slider-titre">${rt('reg_pieces')} — ${esc(o.ecart.itemCode || '')}</span>
        </div>
        <div class="ramp-slider-body">${rampComPreuvesHtml(o)}</div>`, 'moitie');
  rampEtat().voletRejouer = rampComVoletPreuves;
}

export function rampComPreuvesHtml(o: { inspection: InspectionRegionale; ecart: EcartRegional }): string {
  const i = o.inspection;
  const e = o.ecart;
  const ligne = (cle: string, valeur: unknown): string => (valeur
    ? `<div class="ramp-poi-recap-ligne"><i>${rt(cle)}</i><span>${esc(valeur)}</span></div>` : '');
  const pieces = e.preuves || [];
  return `
    <p class="ramp-note">${rt('reg_pieces_aide')}</p>
    <div class="ramp-card">
        <div class="ramp-card-bande"><span class="ramp-card-lettre">A</span>${rt('reg_designe')}</div>
        <div class="ramp-poi-recap">
            ${ligne('c_poi', i.poi_reference)}
            ${ligne('c_date', i.date ? dateCourte(i.date) : '')}
            ${ligne('c_etat', i.pays)}
            ${ligne('c_exploitant', i.exploitant)}
            ${ligne('c_immat_court', i.immatriculation)}
            ${ligne('c_item', e.itemCode)}
            ${ligne('c_description', e.description)}
        </div>
    </div>
    <div class="ramp-card">
        <div class="ramp-card-bande"><span class="ramp-card-lettre">B</span>${rt('pr_toutes')}</div>
        ${pieces.length ? `<div class="ramp-preuves-liste">
            ${pieces.map((p) => `<a class="ramp-preuve-ligne" style="text-decoration:none;"
                href="${rampApiRacine()}/ecarts/${encodeURIComponent(e.id as string)}/preuves/${encodeURIComponent(p.id as string)}/fichier">
                <span>${icones().download} ${esc(p.intitule || p.nom_origine)}</span>
                <span class="ramp-sous-titre">${esc(p.nom_origine || '')} ·
                    ${Math.round((p.taille || 0) / 1024)} Ko</span>
            </a>`).join('')}
        </div>` : `<p class="ramp-sous-titre">${rt('reg_pieces_aucune')}</p>`}
    </div>`;
}

// ══════════════════════════════════════
//  Éléments partagés par d'autres États
// ══════════════════════════════════════
// Ce que d'autres États ont mis à disposition : des copies figées, à lire et à
// télécharger. Rien ne s'y modifie.

export function rampComPartagesHtml(): string {
  const liste = RAMP_COM.partages;
  if (!RAMP_COM.partagesDemandes) {
    RAMP_COM.partagesDemandes = true;
    setTimeout(rampChargerPartages, 0);
  }
  return `
    <p class="ramp-note">${rt('par_liste_aide')}</p>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table">
                <thead><tr>
                    <th style="width:110px;">${rt('com_c_date')}</th>
                    <th style="width:110px;">${rt('c_poi')}</th>
                    <th>${rt('com_c_reference')}</th>
                    <th style="width:120px;">${rt('par_partage_par')}</th>
                    <th style="width:16%;">${rt('com_c_destinataires')}</th>
                    <th style="width:150px;">${rt('par_contenu')}</th>
                    <th style="width:70px;text-align:center;">${rt('c_voir')}</th>
                </tr></thead>
                <tbody>${liste.length ? liste.map((pa) => {
                    const o = pa.objet_reference || {};
                    return `<tr>
                        <td>${esc(dateCourte((pa.partage_le || '').slice(0, 10)))}</td>
                        <td><strong class="ramp-code">${esc(pa.reference || '—')}</strong></td>
                        <td>${[o.exploitant, o.immatriculation, o.date ? dateCourte(o.date) : '']
                            .filter(Boolean).map(esc).join(' · ')}</td>
                        <td>${esc(pa.partage_etat || pa.partage_par || '—')}</td>
                        <td>${(pa.etats || []).map((e) =>
                            `<span class="ramp-badge items">${esc(e)}</span>`).join(' ')}</td>
                        <td>${(pa.communications || []).length} ${rt('par_lettres')} ·
                            ${(pa.pieces || []).length} ${rt('par_pj')}</td>
                        <td class="ramp-cell-actions">
                            <button class="btn btn-outline btn-sm ramp-btn-icone"
                                    onclick="rampComOuvrirPartage(${arg(pa.id)})"
                                    title="${attr(rt('par_consulter'))}" aria-label="${attr(rt('par_consulter'))}">${icones().eye}</button>
                        </td>
                    </tr>`;
                }).join('') : `<tr><td colspan="7" class="ramp-table-vide">${rt('par_aucun')}</td></tr>`}
                </tbody>
            </table>
        </div>
    </div>`;
}

export async function rampComOuvrirPartage(id: unknown): Promise<void> {
  try {
    RAMP_COM.partageOuvert = await rampApi(`/partages/${encodeURIComponent(id as string)}`) as PartageRecu;
    rampVoletPartage();
  } catch (e) { rampToast(messageDe(e) || rt('m_chargement_impossible'), 'error'); }
}

export function rampVoletPartage(): void {
  const pa = RAMP_COM.partageOuvert;
  if (!pa) return;
  rampAfficherSlider(`
        <div class="ramp-slider-header">
            <button class="btn btn-outline btn-sm ramp-slider-retour" onclick="rampFermerSlider()">
                ${icones().back} ${rt('retour')}
            </button>
            <span style="display:flex;">${icones().clipboard}</span>
            <span class="ramp-slider-titre">${rt('par_titre_volet')} — ${esc(pa.reference || '')}</span>
        </div>
        <div class="ramp-slider-body">${rampComPartageHtml(pa)}</div>`, 'deux-tiers');
  rampEtat().voletRejouer = rampVoletPartage;
}

export function rampComBasculerLettre(cle: string): void {
  RAMP_COM.partageLettres[cle] = !RAMP_COM.partageLettres[cle];
  rampVoletPartage();
}

export function rampComPartageHtml(pa: PartageRecu): string {
  const o = pa.objet_reference || {};
  const ligne = (cle: string, valeur: unknown): string => (valeur
    ? `<div class="ramp-poi-recap-ligne"><i>${rt(cle)}</i><span>${esc(valeur)}</span></div>` : '');
  const titreLettre = (c: LettrePartage): string => (c.cible === 'exploitant' ? rt('par_notif_exploitant') : rt('par_notif_autorite'));

  return `
    <p class="ramp-note">${rt('par_lecture_seule')}</p>
    <div class="ramp-card">
        <div class="ramp-card-bande"><span class="ramp-card-lettre">A</span>${rt('par_inspection')}</div>
        <div class="ramp-poi-recap">
            ${ligne('c_poi', o.poi_reference)}
            ${ligne('c_date', o.date ? dateCourte(o.date) : '')}
            ${ligne('c_etat', o.pays)}
            ${ligne('c_exploitant', o.exploitant)}
            ${ligne('c_aeronef', o.aeronef)}
            ${ligne('c_immat_court', o.immatriculation)}
            ${ligne('par_classe', o.classe_action)}
            ${ligne('par_partage_par', pa.partage_etat || pa.partage_par)}
        </div>
    </div>

    ${(pa.pieces || []).length ? `
    <div class="ramp-card">
        <div class="ramp-card-bande"><span class="ramp-card-lettre">B</span>${rt('par_pieces_jointes')}</div>
        <div class="ramp-preuves-liste">
            ${(pa.pieces as PieceCom[]).map((p) => `<a class="ramp-preuve-ligne" style="text-decoration:none;"
                href="${rampApiRacine()}/partages/${encodeURIComponent(pa.id as string)}/pieces/${encodeURIComponent(p.id as string)}/fichier">
                <span>${icones().download} ${esc(p.intitule || p.nom_origine)}</span>
                <span class="ramp-sous-titre">${Math.round((p.taille || 0) / 1024)} Ko</span>
            </a>`).join('')}
        </div>
    </div>` : ''}

    ${(pa.communications || []).map((c, i) => {
        const cle = `${pa.id}:${i}`;
        const ouvert = !!RAMP_COM.partageLettres[cle];
        return `
    <div class="ramp-card ramp-card-bandeau">
        <button class="ramp-card-entete ramp-com-lettre-tete" type="button" aria-expanded="${ouvert}"
                onclick="rampComBasculerLettre(${arg(cle)})">
            <span class="ramp-extension${ouvert ? ' ouvert' : ''}">${icones().chevronBas}</span>
            <span style="flex:1;">${titreLettre(c)}</span>
            <span class="ramp-poi-envoi-etat">${esc(dateCourte((c.envoye_le || '').slice(0, 10)))}</span>
        </button>
        ${ouvert ? `<div class="ramp-com-lettre-corps">
            <div class="ramp-poi-recap">
                ${ligne('com_c_destinataires', c.destinataire)}
                ${ligne('com_objet', c.objet)}
            </div>
            <pre class="ramp-poi-lettre-figee">${esc(c.message)}</pre>
        </div>` : ''}
    </div>`;
    }).join('')}`;
}
