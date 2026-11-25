// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le menu « États » et ses deux sous-menus :
// les inspections, leur suppression, et les écarts (ADR-003, 5.c — n° 5.f.150).
// Converti à la lettre depuis `ramp-app.js`.
import type { DonneesRamp } from './etat';
import {
  confirmer, messageDe, rampToast, rt, rtn,
} from './partage';
import {
  rampAppliquerTri, rampMemoriserDefilement, rampRenderPage, rampTh,
} from './app-coquille';
import {
  RAMP_STATE,
} from './app-etat';
import {
  rampBarrePays, rampFiltrer,
} from './app-filtres';
import {
  rampCartesEcarts, rampCartesInspections, rampLignesInspections,
} from './app-inspections';
import {
  RAMP_RECHERCHE_INSPECTIONS, rampBarreFiltres, rampRechercheRonde,
} from './app-recherche';
import {
  _rArg, _rAttr, _rEsc, RAMP_ICONS, rampApi, rampDate, rampEstClos, rampISO, rampLibelleItem,
  rampPeutContribuer, rampPeutImporter, rampRecharger, rampVuePrestataire,
} from './app-socle';

// ══════════════════════════════════════
//  Menu « États » — deux sous-menus
// ══════════════════════════════════════
// Le même jeu de données sous deux angles : l'acte d'inspection, ou l'écart
// relevé. Les filtres sont communs et se conservent d'un sous-menu à l'autre.

export function rampRenderEtats(): string {
  return `
    <div class="ramp-page-header">
        <h2>${rt('nav_inspections')}</h2>
        <!-- Les trois commandes de la page tiennent la même ligne, en haut à
             droite : importer, ajouter, puis traiter. -->
        ${rampVuePrestataire() ? '' : `<div class="ramp-page-actions">
        ${rampPeutImporter() ? `<button class="btn btn-primary btn-sm" onclick="rampOuvrirImportation()">
            ${RAMP_ICONS.upload} ${rt('importer_inspections')}</button>` : ''}
        ${(RAMP_STATE.poi.peutSaisir || rampPeutContribuer())
            ? `<button class="btn btn-primary btn-sm" onclick="rampAjouterInspection()">
            ${RAMP_ICONS.add} ${rt('ajouter_inspection')}</button>` : ''}
        <button class="btn btn-sm ramp-btn-traiter" onclick="rampNavigateTo('inspection')">
            ${RAMP_ICONS.clipboard} ${rt('traiter_inspections')}</button></div>`}
    </div>
    ${rampRenderInspections()}
    ${rampBarrePays()}`;
}

// Les écarts ont leur propre entrée de menu : on y va directement, sans passer
// par les inspections. Les filtres restent communs aux deux vues.
export function rampRenderPageEcarts(): string {
  return `
    <div class="ramp-page-header">
        <h2>${rt('nav_ecarts')}</h2>
    </div>
    ${rampRenderEcarts()}
    ${rampBarrePays()}`;
}

export function rampRenderInspections(): string {
  return `
    ${rampCartesInspections()}
    ${rampBarreFiltres({ action: false, etat: false, trimestre: false, recherche: false })}
    <div class="ramp-actions-bar">
        ${rampRechercheRonde(RAMP_RECHERCHE_INSPECTIONS())}
        <span style="flex:1;"></span>
        <button class="btn btn-primary btn-sm" onclick="rampExporterInspections()">
            ${RAMP_ICONS.download} ${rt('exporter_excel')}</button>
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <!-- Largeurs fixées : l'exploitant prend ce que les autres colonnes
                 laissent, au lieu d'être rogné parce que son nom sait se
                 replier. Le rang s'ouvre sur les écarts de l'inspection. -->
            <table class="ramp-table ramp-table-fixe">
                <thead><tr>
                    <th style="width:38px;"></th>
                    ${rampTh('insp', 'poi_reference', rt('c_poi'), 'width:88px;')}
                    ${rampTh('insp', 'date', rt('c_date'), 'width:100px;')}
                    ${rampTh('insp', 'pays', rt('c_etat'), 'width:92px;')}
                    ${rampTh('insp', 'exploitant', rt('c_exploitant'))}
                    ${rampTh('insp', 'aeronef', rt('c_aeronef'), 'width:108px;')}
                    ${rampTh('insp', 'vol', rt('c_vol'), 'width:80px;')}
                    ${rampTh('insp', 'itemsInspectes', rt('c_items'), 'width:80px;text-align:center;')}
                    ${rampTh('insp', 'ecarts', rt('c_ecarts_court'), 'width:96px;text-align:center;')}
                    <th style="width:92px;text-align:center;">${rt('c_voir')}</th>
                </tr></thead>
                <tbody data-corps="inspections">${rampLignesInspections()}</tbody>
            </table>
        </div>
    </div>`;
}

export async function rampSupprimerInspection(id: string): Promise<void> {
  const i = (RAMP_STATE.data as DonneesRamp).inspections.find((x) => x.id === id) || {};
  const n = (i.anomalies || []).length;
  if (!await confirmer(rt('confirmer_suppr_inspection', rampDate(i.date), i.exploitant || '—', n))) return;
  try {
    await rampApi(`/inspections/${id}`, { method: 'DELETE' });
    await rampRecharger();
    rampToast(rt('m_inspection_supprimee'));
  } catch (e) { rampToast(messageDe(e) || rt('m_suppression_impossible'), 'error'); }
}

// ══════════════════════════════════════
//  Écran 4 — Écarts
// ══════════════════════════════════════

export const rampBadgeCat = (c: unknown): string => {
  const cls = ({ 1: 'c1', 2: 'c2', 3: 'c3' } as Record<string, string>)[c as string] || 'cg';
  return `<span class="ramp-badge ${cls}">${_rEsc(c || 'G')}</span>`;
};

export function rampLignesEcarts(): string {
  const { ecarts } = rampFiltrer();
  const liste = rampAppliquerTri(ecarts, 'ecarts', (o, k) => {
    if (k === 'date') return rampISO(o.inspection.date);
    if (k.startsWith('insp.')) return o.inspection[k.slice(5)];
    // Le statut montré est celui du constat, à défaut celui de l'inspection.
    if (k === 'suivi') return o.suivi || o.inspection.status || '';
    return o[k];
  });
  if (!liste.length) return `<tr><td colspan="8" class="ramp-table-vide">${rt('aucun_ecart')}</td></tr>`;
  return liste.map((a) => {
    const i = a.inspection;
    const clos = rampEstClos(i.status);
    // L'item et son référentiel se lisent au dépliage : ce qui identifie
    // l'écart au premier regard, c'est l'exploitant, l'appareil et le
    // constat lui-même.
    const ouvert = !!RAMP_STATE.ecartsDeplies[a.id as string];
    const pieces = (a.preuves || []).length;
    // État du plan d'actions, dit par une pastille : rien de déposé, déposé,
    // ou soldé. Les trois couleurs sont celles du suivi dans tout le module.
    const pac = a.pac || {};
    const soldee = ((a.evaluation || {}).cloture || {}).effective === 'OUI';
    const etatPac = soldee ? 'clos' : (pac.soumis_le ? 'soumis' : 'sans');
    return `<tr class="ramp-depliant" onclick="rampBasculerEcart(${_rArg(a.id)})">
            <td>
                <button class="ramp-extension${ouvert ? ' ouvert' : ''}" type="button"
                        aria-expanded="${ouvert}" title="${ouvert ? rt('replier') : rt('deplier')}" aria-label="${ouvert ? rt('replier') : rt('deplier')}"
                        onclick="event.stopPropagation();rampBasculerEcart(${_rArg(a.id)})">
                    ${RAMP_ICONS.chevronBas}
                </button>
            </td>
            <td>
                <strong>${_rEsc(i.exploitant || '—')}</strong>
                <span class="ramp-sous-ligne">${_rEsc(i.immatriculation || '—')}</span>
            </td>
            <td style="white-space:nowrap;">${_rEsc(rampDate(i.date))}</td>
            <td class="ramp-ecart-desc">${_rEsc(a.description || '—')}</td>
            <td style="text-align:center;">${rampBadgeCat(a.categorie)}</td>
            <td style="text-align:center;">${_rEsc(a.action || '—')}</td>
            <td>${_rEsc(a.suivi || i.status || '—')}${clos ? ' <span class="ramp-badge zero">clos</span>' : ''}</td>
            <td class="ramp-cell-actions">
                <button class="btn btn-outline btn-sm ramp-btn-icone"
                        onclick="event.stopPropagation();rampOuvrirApercu('${i.id}')"
                        title="${_rAttr(rt('apercu_rapport'))}" aria-label="${_rAttr(rt('apercu_rapport'))}">${RAMP_ICONS.eye}</button>
                <button class="btn btn-outline btn-sm ramp-btn-icone ramp-btn-marque"
                        onclick="event.stopPropagation();rampOuvrirPac(${_rArg(a.id)})"
                        title="${_rAttr(rt(`pac_etat_${etatPac}`))}" aria-label="${_rAttr(rt(`pac_etat_${etatPac}`))}">
                    ${RAMP_ICONS.clipboard}
                    <!-- L'état se dit aussi dans l'infobulle du bouton : la
                         pastille est un repère, non la seule source. -->
                    <span class="ramp-btn-pastille ${etatPac}" aria-hidden="true"></span>
                </button>
                ${rampVuePrestataire() ? '' : `
                <button class="btn btn-outline btn-sm ramp-btn-icone ramp-btn-marque"
                        onclick="event.stopPropagation();rampOuvrirPreuves(${_rArg(a.id)})"
                        title="${_rAttr(rt('preuves_ajouter'))}${pieces
                            ? ` (${pieces} ${rtn(pieces, 'pr_piece', 'pr_pieces')})` : ''}" aria-label="${_rAttr(rt('preuves_ajouter'))}${pieces
                            ? ` (${pieces} ${rtn(pieces, 'pr_piece', 'pr_pieces')})` : ''}">
                    ${RAMP_ICONS.upload}
                    ${pieces ? `<span class="ramp-btn-badge">${pieces}</span>` : ''}
                </button>`}
            </td>
        </tr>
        ${ouvert ? `<tr class="ramp-ecart-detail">
            <td></td>
            <td colspan="7">
                <div class="ramp-ecart-detail-grille">
                    <div><i>${rt('c_poi')}</i><div>${i.poi_reference
                        ? `<strong class="ramp-code">${_rEsc(i.poi_reference)}</strong>`
                        : '<span class="ramp-vide">—</span>'}</div></div>
                    <div><i>${rt('c_aeronef')}</i><div>${_rEsc(i.aeronef || '—')}</div></div>
                    <div><i>${rt('c_item')}</i><div><strong class="ramp-code">${_rEsc(a.itemCode || '—')}</strong>
                        ${rampLibelleItem(a.itemCode) ? ` — ${_rEsc(rampLibelleItem(a.itemCode))}` : ''}</div></div>
                    <div><i>${rt('c_ref_std')}</i><div>${_rEsc(a.stdRef || '—')}</div></div>
                </div>
            </td>
        </tr>` : ''}`;
  }).join('');
}

// Déplier un écart n'affecte que le corps du tableau : la page reste en place.
export function rampBasculerEcart(id: string): void {
  RAMP_STATE.ecartsDeplies[id] = !RAMP_STATE.ecartsDeplies[id];
  const corps = document.querySelector('[data-corps="ecarts"]');
  if (!corps) { rampRenderPage(); return; }
  const rendreDefilement = rampMemoriserDefilement();
  corps.innerHTML = rampLignesEcarts();
  rendreDefilement();
}

export function rampRenderEcarts(): string {
  return `
    ${rampCartesEcarts()}
    ${rampBarreFiltres({ etat: false, trimestre: false, recherche: false })}
    <div class="ramp-actions-bar">
        ${rampRechercheRonde()}
        <span style="flex:1;"></span>
        <button class="btn btn-primary btn-sm" onclick="rampExporterEcarts()">
            ${RAMP_ICONS.download} ${rt('exporter_excel')}</button>
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <!-- Colonnes fixées : sans cela, le navigateur les répartit sur ce
                 que chacune contient, et la description — seule à pouvoir se
                 replier — se retrouvait la plus étroite du tableau. -->
            <table class="ramp-table ramp-table-fixe ramp-table-ecarts">
                <thead><tr>
                    <th style="width:32px;"></th>
                    ${rampTh('ecarts', 'insp.exploitant', rt('c_exploitant_immat'), 'width:174px;')}
                    ${rampTh('ecarts', 'date', rt('c_date'), 'width:88px;')}
                    ${rampTh('ecarts', 'description', rt('c_description'))}
                    ${rampTh('ecarts', 'categorie', rt('c_cat_court'), 'width:66px;text-align:center;')}
                    ${rampTh('ecarts', 'action', rt('c_action_court'), 'width:86px;text-align:center;')}
                    ${rampTh('ecarts', 'suivi', rt('c_statut'), 'width:88px;')}
                    <th style="width:138px;text-align:center;">${rt('c_voir')}</th>
                </tr></thead>
                <tbody data-corps="ecarts">${rampLignesEcarts()}</tbody>
            </table>
        </div>
    </div>`;
}
