// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les cartes et les lignes des inspections,
// l'anneau des catégories, et les écarts d'une inspection dépliée (ADR-003, 5.c — n° 5.f.150).
// Converti à la lettre depuis `ramp-app.js`.
import type { InspectionRamp } from './etat';
import {
  kpiCarte, kpiGroupe, rt, rtn,
} from './partage';
import {
  rampAppliquerTri, rampMemoriserDefilement, rampRenderPage,
} from './app-coquille';
import {
  rampBadgeCat,
} from './app-ecarts';
import {
  RAMP_STATE,
} from './app-etat';
import {
  rampFiltrer,
} from './app-filtres';
import {
  _rArg, _rAttr, _rEsc, RAMP_ICONS, rampDate, rampEstAdmin, rampEstClos, rampISO, rampLibelleItem,
  rampParseDate, rampVuePrestataire,
} from './app-socle';

// ══════════════════════════════════════
//  Écran 3 — Inspections
// ══════════════════════════════════════

// Cartes d'indicateurs des écrans de liste : les mêmes que le tableau de bord,
// rendues par le socle, mais réduites à ce que l'écran montre — les inspections
// d'un côté, les écarts de l'autre. Elles suivent les filtres en cours.
// Répartition en anneau : chaque catégorie occupe l'arc de sa part, et le
// nombre total d'écarts se lit au centre. Un cercle unique tracé en pointillés
// calculés — pas de bibliothèque, pas d'image.
// L'orange de la catégorie 2 se tient à distance du rouge de la catégorie 3 :
// au ton soutenu (#ea580c), les deux parts d'un anneau se confondaient.
export const RAMP_COULEURS_CAT: Record<string, string> = { 1: '#fbbf24', 2: '#fb923c', 3: '#dc2626', G: '#94a3b8' };

export function rampBasculerCategorie(cle: string): void {
  RAMP_STATE.catMasquees[cle] = !RAMP_STATE.catMasquees[cle];
  rampRenderPage();
}

export function rampAnneauCategories(parCat: Record<string, number>, total: number): string {
  const r = 54;
  const circonference = 2 * Math.PI * r;
  let debut = 0;
  const arcs = ['1', '2', '3', 'G'].map((cle) => {
    const n = RAMP_STATE.catMasquees[cle] ? 0 : (parCat[cle] || 0);
    if (!n || !total) return '';
    const part = (n / total) * circonference;
    // Le décalage recule d'autant qu'on a déjà parcouru : les arcs se
    // suivent sans se chevaucher.
    const arc = `<circle class="ramp-anneau-arc" cx="70" cy="70" r="${r}" fill="none"
                stroke="${RAMP_COULEURS_CAT[cle]}" stroke-width="18"
                stroke-dasharray="${part.toFixed(2)} ${(circonference - part).toFixed(2)}"
                stroke-dashoffset="${(-debut).toFixed(2)}"
                transform="rotate(-90 70 70)"><title>Catégorie ${cle} : ${n}</title></circle>`;
    debut += part;
    return arc;
  }).join('');

  return `
    <svg class="ramp-anneau" viewBox="0 0 140 140" role="img"
         aria-label="Répartition des ${total} écarts par catégorie">
        <circle cx="70" cy="70" r="${r}" fill="none" stroke="var(--border)" stroke-width="18"/>
        ${arcs}
        <text x="70" y="79" class="ramp-anneau-total">${total}</text>
    </svg>`;
}

export function rampCartesInspections(): string {
  const { inspections, ecarts } = rampFiltrer();
  const exploitants = new Set(inspections.map((i) => i.exploitant || 'Inconnu')).size;
  const items = inspections.reduce((n, i) => n + (Number(i.itemsInspectes) || 0), 0);
  const sansEcart = inspections.filter((i) => (i.anomalies || []).length === 0).length;
  const couverture = inspections.length ? Math.round((sansEcart / inspections.length) * 100) : 0;
  const parTrimestre: [number, number, number, number] = [0, 0, 0, 0];
  inspections.forEach((i) => {
    const d = rampParseDate(i.date);
    if (d) parTrimestre[Math.floor(d.getMonth() / 3) as 0 | 1 | 2 | 3] += 1;
  });
  const ratio = inspections.length ? (ecarts.length / inspections.length).toFixed(2) : '0.00';

  return `<div class="oasis-kpi-groupes ramp-kpi-ligne">${kpiGroupe('', [
        kpiCarte({
            titre: rt('kpi_inspections'), couleur: '#1d4ed8',
            valeur: inspections.length,
            precision: `${exploitants} ${rtn(exploitants, 'kpi_exploitant', 'kpi_exploitants')}`,
            figure: { type: 'barres', valeurs: parTrimestre },
        }),
        kpiCarte({
            titre: rt('kpi_items'), couleur: '#0d9488',
            valeur: items,
            precision: inspections.length
                ? `${Math.round(items / inspections.length)} ${rt('kpi_par_inspection')}`
                : rt('kpi_aucune_inspection'),
            figure: { type: 'calendrier', mois: 12 },
        }),
        kpiCarte({
            titre: rt('kpi_sans_ecart'), couleur: '#16a34a',
            valeur: `${couverture} %`,
            precision: `${sansEcart} ${rt('kpi_sur')} ${inspections.length}`,
            figure: { type: 'cloture', pct: couverture },
        }),
        kpiCarte({
            titre: rt('kpi_ecarts'), couleur: '#dc2626',
            valeur: ecarts.length,
            precision: `${ratio} ${rt('kpi_par_inspection')}`,
            figure: { type: 'echelle', position: Math.min(100, Math.round((Number(ratio) / 3) * 100)),
                min: 'Faible', max: 'Élevé' },
        }),
    ])}</div>`;
}

export function rampCartesEcarts(): string {
  const { inspections, ecarts } = rampFiltrer();
  const parCat: { [cle: string]: number; 3: number; G: number } = { 1: 0, 2: 0, 3: 0, G: 0 };
  ecarts.forEach((a) => {
    if (parCat[a.categorie as string] === undefined) parCat.G += 1; else (parCat[a.categorie as string] as number) += 1;
  });
  const clos = ecarts.filter((a) => rampEstClos(a.inspection.status)).length;
  const tauxCloture = ecarts.length ? Math.round((clos / ecarts.length) * 100) : 0;
  const insp = new Set(ecarts.map((a) => a.inspection.id)).size;
  const ratio = inspections.length ? (ecarts.length / inspections.length).toFixed(2) : '0.00';

  return `<div class="oasis-kpi-groupes ramp-kpi-ligne">${kpiGroupe('', [
        kpiCarte({
            titre: rt('kpi_total_ecarts'), couleur: '#dc2626', alerte: !!parCat['3'],
            valeur: ecarts.length,
            precision: `${rt('kpi_sur')} ${insp} ${rt('kpi_inspections').toLowerCase()}`,
            figure: { type: 'barres', valeurs: [parCat['1'], parCat['2'], parCat['3'], parCat.G] },
        }),
        kpiCarte({
            titre: rt('cat_3'), couleur: '#b91c1c', alerte: !!parCat['3'],
            valeur: parCat['3'],
            precision: ecarts.length
                ? `${Math.round((parCat['3'] / ecarts.length) * 100)} % · ${rt('c_ecarts').toLowerCase()}`
                : rt('aucun_ecart'),
            figure: { type: 'jauge', pct: ecarts.length ? Math.round((parCat['3'] / ecarts.length) * 100) : 0 },
        }),
        kpiCarte({
            titre: rt('kpi_clotures'), couleur: '#059669',
            valeur: `${tauxCloture} %`,
            precision: `${clos} ${rt('kpi_sur')} ${ecarts.length}`,
            figure: { type: 'cloture', pct: tauxCloture },
        }),
        kpiCarte({
            titre: rt('kpi_ratio'), couleur: '#f59e0b',
            valeur: ratio,
            precision: rt('kpi_ratio_precision'),
            figure: { type: 'echelle', position: Math.min(100, Math.round((Number(ratio) / 3) * 100)),
                min: rt('kpi_faible'), max: rt('kpi_eleve') },
        }),
    ])}</div>`;
}

export function rampResumeHtml(quoi: string): string {
  const { inspections, ecarts } = rampFiltrer();
  const exploitants = new Set(inspections.map((i) => i.exploitant || 'Inconnu')).size;
  const items = inspections.reduce((s, i) => s + (Number(i.itemsInspectes) || 0), 0);
  if (quoi === 'ecarts') {
    const insp = new Set(ecarts.map((a) => a.inspection.id)).size;
    return `<strong>${ecarts.length}</strong> ${rt('ecarts_rattaches_a')} <strong>${insp}</strong> `
      + `inspection(s) sur <strong>${exploitants}</strong> exploitant(s).`;
  }
  return `<strong>${inspections.length}</strong> inspection(s), <strong>${exploitants}</strong> exploitant(s), `
    + `<strong>${items}</strong> ${rt('items_inspectes')} <strong>${ecarts.length}</strong> écart(s).`;
}

export function rampLignesInspections(): string {
  const { inspections } = rampFiltrer();
  const liste = rampAppliquerTri(inspections, 'insp', (o, k) => {
    if (k === 'date') return rampISO(o.date);
    if (k === 'ecarts') return (o.anomalies || []).length;
    if (k === 'itemsInspectes') return Number(o.itemsInspectes) || 0;
    return o[k];
  });
  if (!liste.length) return `<tr><td colspan="10" class="ramp-table-vide">${rt('aucune_inspection')}</td></tr>`;
  return liste.map((i) => {
    const n = (i.anomalies || []).length;
    const ouvert = !!RAMP_STATE.inspectionsDepliees[i.id as string];
    return `<tr class="ramp-depliant" onclick="rampBasculerInspection(${_rArg(i.id)})">
            <td>
                <button class="ramp-extension${ouvert ? ' ouvert' : ''}" type="button"
                        aria-expanded="${ouvert}" title="${ouvert ? rt('replier') : rt('deplier')}" aria-label="${ouvert ? rt('replier') : rt('deplier')}"
                        onclick="event.stopPropagation();rampBasculerInspection(${_rArg(i.id)})">
                    ${RAMP_ICONS.chevronBas}
                </button>
            </td>
            <td>${i.poi_reference ? `<strong class="ramp-code">${_rEsc(i.poi_reference)}</strong>`
                : '<span class="ramp-vide">—</span>'}</td>
            <td style="white-space:nowrap;">${_rEsc(rampDate(i.date))}</td>
            <td>${_rEsc(i.pays || '—')}</td>
            <td><strong>${_rEsc(i.exploitant || '—')}</strong></td>
            <td>
                ${_rEsc(i.aeronef || '—')}
                <span class="ramp-sous-ligne">${_rEsc(i.immatriculation || '—')}</span>
            </td>
            <td>${_rEsc(i.vol || '—')}</td>
            <td style="text-align:center;"><span class="ramp-badge items">${Number(i.itemsInspectes) || 0}</span></td>
            <td style="text-align:center;"><span class="ramp-badge ${n ? 'ecarts' : 'zero'}">${n}</span></td>
            <td class="ramp-cell-actions">
                <button class="btn btn-outline btn-sm ramp-btn-icone"
                        onclick="event.stopPropagation();rampOuvrirApercu('${i.id}')"
                        title="${_rAttr(rt('apercu_rapport'))}" aria-label="${_rAttr(rt('apercu_rapport'))}">${RAMP_ICONS.eye}</button>
                ${rampEstAdmin() && !rampVuePrestataire() ? `<button class="btn btn-outline btn-sm ramp-btn-icone"
                        style="color:#dc2626;border-color:#dc2626;"
                        onclick="event.stopPropagation();rampSupprimerInspection('${i.id}')"
                        title="${rt('supprimer')}" aria-label="${rt('supprimer')}">${RAMP_ICONS.delete}</button>` : ''}
            </td>
        </tr>
        ${ouvert ? `<tr class="ramp-ecart-detail">
            <td></td>
            <td colspan="9">${rampEcartsDeLInspection(i)}</td>
        </tr>` : ''}`;
  }).join('');
}

// Les écarts d'une inspection, tels que son rang les déplie : un par ligne,
// l'item d'abord, le constat ensuite, la catégorie au bout. Une inspection
// sans écart le dit plutôt que d'ouvrir un volet vide.
export function rampEcartsDeLInspection(i: InspectionRamp): string {
  const ecarts = i.anomalies || [];
  if (!ecarts.length) return `<span class="ramp-sous-titre">${rt('aucun_ecart')}</span>`;
  return `<ul class="ramp-insp-ecarts">
        ${ecarts.map((a) => `<li>
            <strong class="ramp-code">${_rEsc(a.itemCode || '—')}</strong>
            <span class="ramp-insp-constat">${_rEsc(a.description || rampLibelleItem(a.itemCode) || '—')}</span>
            ${rampBadgeCat(a.categorie)}
        </li>`).join('')}
    </ul>`;
}

// Déplier une inspection ne touche qu'au corps du tableau : la page ne bouge
// pas, et le défilement reste où il était.
export function rampBasculerInspection(id: string): void {
  RAMP_STATE.inspectionsDepliees[id] = !RAMP_STATE.inspectionsDepliees[id];
  const corps = document.querySelector('[data-corps="inspections"]');
  if (!corps) { rampRenderPage(); return; }
  const rendreDefilement = rampMemoriserDefilement();
  corps.innerHTML = rampLignesInspections();
  rendreDefilement();
}
