// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les filtres communs aux écrans : années,
// valeurs, facettes, trimestres retenus, et la barre des États membres (ADR-003, 5.c — n° 5.f.150).
// Converti à la lettre depuis `ramp-app.js`.
import type { DonneesRamp, EcartRamp, FacetteRamp, FiltresRamp, InspectionRamp } from './etat';
import {
  rt,
} from './partage';
import {
  rampRenderPage,
} from './app-coquille';
import {
  RAMP_STATE,
} from './app-etat';
import {
  _rArg, _rAttr, _rEsc, _rNorm, RAMP_ICONS, rampParseDate, rampVueRegionale,
} from './app-socle';

// ══════════════════════════════════════
//  Filtres
// ══════════════════════════════════════
// Un même jeu d'onze filtres sert le tableau de bord, les statistiques et les
// deux listes. `rampFiltrer()` rend les inspections retenues et les écarts qui
// en découlent, chacun portant son inspection.

export function rampAnnees(): number[] {
  const a = new Set<number>();
  (RAMP_STATE.data as DonneesRamp).inspections.forEach((i) => {
    const d = rampParseDate(i.date);
    if (d) a.add(d.getFullYear());
  });
  return [...a].sort((x, y) => y - x);
}

export const rampValeurs = (champ: string): unknown[] => [...new Set((RAMP_STATE.data as DonneesRamp).inspections
  .map((i) => i[champ]).filter(Boolean))].sort();


export function rampFiltrer(): { inspections: InspectionRamp[]; ecarts: EcartRamp[] } { return rampFiltrerAvec(RAMP_STATE.filtres); }

// Le tri des données à un jeu de critères donné. `rampFiltrer` s'en sert pour
// l'affichage ; les listes de filtres s'en servent pour ne proposer que ce qui
// reste atteignable une fois les autres critères posés.
export function rampFiltrerAvec(criteres: FiltresRamp | null | undefined): { inspections: InspectionRamp[]; ecarts: EcartRamp[] } {
  const F = criteres || {};
  const q = _rNorm(F.recherche || '');

  // Les critères de liste d'abord ; la recherche s'applique ensuite, à part,
  // car elle ne porte pas sur les mêmes colonnes selon qu'on regarde les
  // inspections ou les écarts.
  const retenues = (RAMP_STATE.data as DonneesRamp).inspections.filter((i) => {
    const d = rampParseDate(i.date);
    if (F.annee) {
      if (!d || String(d.getFullYear()) !== String(F.annee)) return false;
    }
    // Le trimestre se choisit à plusieurs : la liste retenue vaut « l'un
    // de ceux-ci ». Une valeur seule reste acceptée, pour les anciens états.
    const trims = rampTrimestresRetenus(F);
    if (trims.length) {
      if (!d) return false;
      if (!trims.includes(String(Math.floor(d.getMonth() / 3) + 1))) return false;
    }
    if (F.etat && i.pays !== F.etat) return false;
    // La barre basse retient un ou plusieurs États membres ; elle s'ajoute
    // aux critères de la barre haute.
    if ((F.paysUemoa || []).length && !(F.paysUemoa as string[]).includes(i.pays as string)) return false;
    if (F.exploitant && i.exploitant !== F.exploitant) return false;
    if (F.aeronef && i.aeronef !== F.aeronef) return false;
    if (F.immatriculation && i.immatriculation !== F.immatriculation) return false;
    if (F.statut && i.status !== F.statut) return false;
    // Filtrer sur une catégorie ou une action retient l'inspection dès
    // qu'un seul de ses écarts correspond : c'est l'inspection qui est
    // concernée, pas seulement la ligne.
    if (F.categorie && !(i.anomalies || []).some((a) => String(a.categorie) === F.categorie)) return false;
    if (F.action && !(i.anomalies || []).some((a) => String(a.action) === F.action)) return false;
    return true;
  });

  // Sur la liste des inspections, la recherche porte sur l'acte lui-même,
  // mais aussi sur ce que ses écarts disent : un item ou une description
  // recherchés doivent ramener l'inspection qui les porte.
  const inspections = !q ? retenues : retenues.filter((i) => {
    const acte = _rNorm(`${i.exploitant} ${i.immatriculation} ${i.pays} ${i.aeronef} ${i.vol} ${i.poi_reference || ''}`);
    if (acte.includes(q)) return true;
    return (i.anomalies || []).some((a) => _rNorm(
      `${a.itemCode} ${a.description} ${a.stdRef}`,
    ).includes(q));
  });

  // Les écarts se cherchent sur leurs propres colonnes : ils partent donc de
  // toutes les inspections retenues, non de celles que la recherche a gardées.
  let ecarts: EcartRamp[] = [];
  retenues.forEach((i) => (i.anomalies || []).forEach((a) => ecarts.push({ ...a, inspection: i })));
  // Sur les écarts, catégorie et action s'appliquent ligne à ligne.
  if (F.categorie) ecarts = ecarts.filter((a) => String(a.categorie) === F.categorie);
  if (F.action) ecarts = ecarts.filter((a) => String(a.action) === F.action);
  if (q) {
    ecarts = ecarts.filter((a) => _rNorm(
      `${a.itemCode} ${a.description} ${a.stdRef} ${a.inspection.exploitant} ${a.inspection.immatriculation}`,
    ).includes(q));
  }
  return { inspections, ecarts };
}

// ── Filtres dynamiques ──
// Une liste ne propose que les valeurs encore atteignables : on rejoue le tri
// sans son propre critère, et on relève ce qui subsiste. La valeur choisie
// reste toujours proposée, sinon on ne pourrait plus la voir ni la lever.
export const RAMP_FACETTES: Record<string, FacetteRamp> = {
  annee: { source: 'inspections', valeur: (i) => { const d = rampParseDate(i.date); return d ? String(d.getFullYear()) : ''; } },
  trimestre: { source: 'inspections', valeur: (i) => { const d = rampParseDate(i.date); return d ? String(Math.floor(d.getMonth() / 3) + 1) : ''; } },
  etat: { source: 'inspections', valeur: (i) => i.pays },
  exploitant: { source: 'inspections', valeur: (i) => i.exploitant },
  aeronef: { source: 'inspections', valeur: (i) => i.aeronef },
  immatriculation: { source: 'inspections', valeur: (i) => i.immatriculation },
  statut: { source: 'inspections', valeur: (i) => i.status },
  categorie: { source: 'ecarts', valeur: (a) => (a.categorie === undefined ? '' : String(a.categorie)) },
  action: { source: 'ecarts', valeur: (a) => (a.action === undefined ? '' : String(a.action)) },
};

// Les trimestres retenus, quelle que soit la forme du filtre.
export function rampTrimestresRetenus(F: FiltresRamp | null | undefined): string[] {
  const v = (F || {}).trimestre;
  if (Array.isArray(v)) return v.map(String);
  return v ? [String(v)] : [];
}

export function rampFacette(cle: string): string[] {
  const def = RAMP_FACETTES[cle];
  if (!def) return [];
  const F = RAMP_STATE.filtres;
  // Le choix d'un État ne restreint aucune autre liste : on inspecte les
  // mêmes exploitants, aéronefs et immatriculations d'un pays à l'autre, et
  // les voir disparaître empêcherait de passer directement de l'un à l'autre.
  const sansLui = { ...F, [cle]: cle === 'trimestre' ? [] : '', etat: '', paysUemoa: [] };
  // Catégorie et action se croisent entre elles sur la ligne d'écart : les
  // écarts du tri sans le critère courant portent déjà la restriction.
  const jeu = rampFiltrerAvec(sansLui)[def.source] || [];
  const valeurs = new Set<string>();
  jeu.forEach((x) => { const v = def.valeur(x); if (v) valeurs.add(String(v)); });
  // La valeur retenue reste proposée, pour pouvoir la lever ; un critère à
  // choix multiples en apporte autant qu'il en porte.
  const retenu = F[cle];
  if (Array.isArray(retenu)) retenu.forEach((v) => { if (v) valeurs.add(String(v)); });
  else if (retenu) valeurs.add(String(retenu));
  return [...valeurs];
}

export function rampSetFiltre(cle: string, valeur: unknown): void {
  RAMP_STATE.filtres[cle] = valeur;
  rampRenderPage();
}

// Ne remet à zéro que les filtres de la barre commune : ceux du Dépôt vivent
// dans le même objet mais sur un autre écran, et n'ont pas à disparaître avec.
export const RAMP_FILTRES_COMMUNS = ['annee', 'trimestre', 'etat', 'exploitant', 'aeronef',
  'immatriculation', 'categorie', 'action', 'statut', 'recherche'];

export function rampResetFiltres(): void {
  RAMP_FILTRES_COMMUNS.forEach((k) => { RAMP_STATE.filtres[k] = ''; });
  RAMP_STATE.filtres.paysUemoa = [];
  RAMP_STATE.filtres.trimestre = [];
  rampRenderPage();
}

// ── Barre des États membres ──
// Les huit États de l'UEMOA, au bas de l'écran : on en retient autant qu'on
// veut, et cela se cumule avec les filtres de la barre haute.
export const RAMP_UEMOA = ['Bénin', 'Burkina Faso', 'Côte d’Ivoire', 'Guinée-Bissau',
  'Mali', 'Niger', 'Sénégal', 'Togo'];

// Les relevés écrivent « Côte d'Ivoire » avec l'apostrophe droite ou courbe :
// on compare sur une forme normalisée.
export const rampMemePays = (a: unknown, b: unknown): boolean => _rNorm(String(a || '').replace(/[’']/g, "'"))
  === _rNorm(String(b || '').replace(/[’']/g, "'"));

// Le nom tel qu'il figure dans les données, pour que le filtre porte.
export function rampNomPaysData(nom: string): string {
  const connu = (RAMP_STATE.data as DonneesRamp).inspections.find((i) => rampMemePays(i.pays, nom));
  return connu ? connu.pays as string : nom;
}

export function rampBasculerPaysUemoa(nom: string): void {
  const F = RAMP_STATE.filtres;
  const cible = rampNomPaysData(nom);
  const liste = F.paysUemoa || [];
  F.paysUemoa = liste.some((x) => rampMemePays(x, cible))
    ? liste.filter((x) => !rampMemePays(x, cible))
    : [...liste, cible];
  rampRenderPage();
}

export function rampViderPaysUemoa(): void {
  RAMP_STATE.filtres.paysUemoa = [];
  rampRenderPage();
}

export function rampBarrePays(dansVolet?: boolean): string {
  // Filtrer par État membre n'a de sens qu'en vue régionale : sous le poste
  // d'une AAC, les inspections regardées sont les siennes, et la barre
  // n'aurait qu'un État à proposer. La page se réserve sa hauteur par
  // « :has(.ramp-barre-pays) » — absente, elle ne réserve rien.
  if (!rampVueRegionale()) return '';
  const F = RAMP_STATE.filtres;
  const retenus = F.paysUemoa || [];
  const boutons = RAMP_UEMOA.map((nom) => {
    const actif = retenus.some((x) => rampMemePays(x, nom));
    return `<button class="ramp-pays-btn${actif ? ' actif' : ''}" type="button"
                    aria-pressed="${actif}"
                    onclick="rampBasculerPaysUemoa(${_rArg(nom)})">${_rEsc(nom)}</button>`;
  }).join('');

  return `
    <div class="ramp-barre-pays${dansVolet ? ' dans-volet' : ''}">
        <span class="ramp-barre-pays-titre">${rt('etats_membres')}</span>
        <div class="ramp-barre-pays-liste">${boutons}</div>
        ${retenus.length ? `<button class="btn btn-outline btn-sm ramp-btn-icone"
                onclick="rampViderPaysUemoa()" title="${_rAttr(rt('retirer_selection_etats'))}" aria-label="${_rAttr(rt('retirer_selection_etats'))}">
            ${RAMP_ICONS.reset}</button>` : ''}
    </div>`;
}
