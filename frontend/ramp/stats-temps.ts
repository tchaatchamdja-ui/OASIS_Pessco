// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : l'écran
// « Statistiques », la répartition dans le temps (ADR-003, 5.c — n° 5.f.147).
//
// Les inspections et leurs écarts par mois, trimestre ou semestre d'une année
// choisie, et par année ; la série, le pas et les périodes retenues. Converti
// à la lettre depuis `ramp-stats.js`.
import {
  type EcartStat, type InspectionStat, arg, attr, esc, icones, moisCourt, rampEtat, rampParseDate, rampRenderPage, rt,
} from './partage';

/** Une période, au pas demandé : sa clé de tri, son intitulé, son année. */
export interface Periode { cle: string; label: string | undefined; annee: number }

// ══════════════════════════════════════
//  Répartition temporelle
// ══════════════════════════════════════
// Les inspections et leurs écarts dans le temps, au pas choisi : mois,
// trimestre, semestre ou année. Chaque pas porte sa liste de périodes, où l'on
// coche celles que l'on veut voir.

// Les trois pas infra-annuels se lisent sur une année donnée ; l'année, elle,
// a son propre graphique, sous les premiers.
export const RAMP_GRANULARITES = (): [string, string][] => [
  ['mois', rt('stats_mensuel')], ['trimestre', rt('stats_trimestriel')],
  ['semestre', rt('stats_semestriel')],
];

// La période d'une date, au pas demandé : sa clé de tri et son intitulé.
export function rampPeriodeDe(date: unknown, pas: string): Periode | null {
  const d = rampParseDate(date);
  if (!d) return null;
  const an = d.getFullYear();
  const m = d.getMonth();
  if (pas === 'annee') return { cle: String(an), label: String(an), annee: an };
  // L'année étant fixée pour ces trois pas, l'intitulé s'en passe.
  if (pas === 'semestre') return { cle: `${an}-S${Math.floor(m / 6) + 1}`, label: `S${Math.floor(m / 6) + 1}`, annee: an };
  if (pas === 'trimestre') return { cle: `${an}-T${Math.floor(m / 3) + 1}`, label: `T${Math.floor(m / 3) + 1}`, annee: an };
  return { cle: `${an}-${String(m + 1).padStart(2, '0')}`, label: moisCourt()[m], annee: an };
}

// L'année sur laquelle portent les graphiques infra-annuels : celle en cours
// tant qu'elle est représentée, la plus récente sinon.
export function rampAnneeTemps(inspections: InspectionStat[] | null | undefined): string {
  const annees = [...new Set((inspections || []).map((i) => {
    const d = rampParseDate(i.date);
    return d ? String(d.getFullYear()) : '';
  }).filter(Boolean))].sort();
  if (rampEtat().tempsAnnee && annees.includes(rampEtat().tempsAnnee as string)) return rampEtat().tempsAnnee as string;
  const enCours = String(new Date().getFullYear());
  if (annees.includes(enCours)) return enCours;
  return annees[annees.length - 1] || enCours;
}

// Les cinq dernières années présentes dans les données.
export function rampCinqDernieresAnnees(inspections: InspectionStat[]): string[] {
  return rampPeriodesDisponibles(inspections, 'annee').map(([cle]) => cle).slice(-5);
}

export function rampChoisirAnneeTemps(annee: string): void {
  rampEtat().tempsAnnee = annee;
  rampRenderPage();
}

// Le choix de l'année : une seule à la fois.
export function rampAnneeTempsBoutons(inspections: InspectionStat[]): string {
  const courante = rampAnneeTemps(inspections);
  const annees = [...new Set(inspections.map((i) => {
    const d = rampParseDate(i.date);
    return d ? String(d.getFullYear()) : '';
  }).filter(Boolean))].sort((a, b) => Number(b) - Number(a));
  if (!annees.length) return '';
  return `<select class="ramp-select ramp-select-annee" title="${rt('stats_annee_observee')}"
                onchange="rampChoisirAnneeTemps(this.value)">
        ${annees.map((a) => `<option value="${attr(a)}" ${a === courante ? 'selected' : ''}>${esc(a)}</option>`).join('')}
    </select>`;
}

// Les périodes présentes dans les données, au pas courant.
export function rampPeriodesDisponibles(inspections: InspectionStat[], pas: string): [string, string | undefined][] {
  const vues = new Map<string, string | undefined>();
  inspections.forEach((i) => {
    const p = rampPeriodeDe(i.date, pas);
    if (p && !vues.has(p.cle)) vues.set(p.cle, p.label);
  });
  return [...vues.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

export const rampPasCourant = (): string => rampEtat().tempsPas || 'mois';

export function rampSerieTempsBoutons(): string {
  const serie = rampEtat().tempsSerie || 'toutes';
  return `<span class="ramp-bascule">
        ${[['toutes', rt('stats_les_deux')], ['inspections', rt('kpi_inspections')], ['ecarts', rt('c_ecarts')]]
        .map(([cle, lbl]) => `<button type="button" class="${serie === cle ? 'actif' : ''}"
                onclick="rampSerieTemps(${arg(cle)})">${esc(lbl)}</button>`).join('')}
    </span>`;
}

// Quatre boutons de pas ; chacun ouvre la liste des périodes qu'il porte, où
// l'on coche celles à garder.
export function rampGranulariteBoutons(inspections: InspectionStat[]): string {
  const pas = rampPasCourant();
  const menu = rampEtat().tempsMenu || '';
  return `<span class="ramp-bascule ramp-granularites">
        ${RAMP_GRANULARITES().map(([cle, lbl]) => {
        const retenues = (rampEtat().tempsSelection || {})[cle] || [];
        const periodes = rampPeriodesDisponibles(inspections, cle);
        return `<span class="ramp-granularite${menu === cle ? ' ouvert' : ''}">
            <button type="button" class="${pas === cle ? 'actif' : ''}"
                    onclick="rampPasTemps(${arg(cle)})">${esc(lbl)}${
                retenues.length ? ` (${retenues.length})` : ''}</button>
            <button type="button" class="ramp-granularite-fleche${pas === cle ? ' actif' : ''}"
                    title="${attr(rt('stats_choisir_periodes'))}" aria-expanded="${menu === cle}"
                    onclick="rampMenuTemps(${arg(cle)})">${icones().chevronBas}</button>
            ${menu === cle ? `<span class="ramp-multi-panneau">
                ${periodes.length ? periodes.map(([k, lb]) => `
                <label class="ramp-multi-choix">
                    <input type="checkbox" ${retenues.includes(k) ? 'checked' : ''}
                           onchange="rampBasculerPeriode(${arg(cle)}, ${arg(k)})">
                    <span>${esc(lb)}</span>
                </label>`).join('')
                : `<span class="ramp-sous-titre">${rt('stats_aucune_periode')}</span>`}
                ${retenues.length ? `<button class="btn btn-outline btn-sm ramp-multi-vider"
                        onclick="rampViderPeriodes(${arg(cle)})">${rt('f_tout_retirer')}</button>` : ''}
            </span>` : ''}
        </span>`;
    }).join('')}
    </span>`;
}

export function rampAnnuelPeriodes(inspections: InspectionStat[]): string {
  const retenues = (rampEtat().tempsSelection || {}).annee
    || rampCinqDernieresAnnees(inspections);
  const periodes = rampPeriodesDisponibles(inspections, 'annee');
  const ouvert = rampEtat().tempsMenu === 'annee';
  return `<span class="ramp-bascule ramp-granularites">
        <span class="ramp-granularite${ouvert ? ' ouvert' : ''}">
            <button type="button" class="actif" onclick="rampMenuTemps(${arg('annee')})">${rt('stats_annees')}${
    retenues.length ? ` (${retenues.length})` : ''}</button>
            <button type="button" class="ramp-granularite-fleche actif"
                    title="${attr(rt('stats_choisir_periodes'))}" aria-expanded="${ouvert}"
                    onclick="rampMenuTemps(${arg('annee')})">${icones().chevronBas}</button>
            ${ouvert ? `<span class="ramp-multi-panneau">
                ${periodes.length ? periodes.map(([k, lb]) => `
                <label class="ramp-multi-choix">
                    <input type="checkbox" ${retenues.includes(k) ? 'checked' : ''}
                           onchange="rampBasculerPeriode(${arg('annee')}, ${arg(k)})">
                    <span>${esc(lb)}</span>
                </label>`).join('')
                : `<span class="ramp-sous-titre">${rt('stats_aucune_periode')}</span>`}
                ${retenues.length ? `<button class="btn btn-outline btn-sm ramp-multi-vider"
                        onclick="rampViderPeriodes(${arg('annee')})">${rt('f_tout_retirer')}</button>` : ''}
            </span>` : ''}
        </span>
    </span>`;
}

export function rampSerieTemps(cle: string): void { rampEtat().tempsSerie = cle; rampRenderPage(); }

export function rampPasTemps(cle: string): void {
  rampEtat().tempsPas = cle;
  rampEtat().tempsMenu = '';
  rampRenderPage();
}

export function rampMenuTemps(cle: string): void {
  rampEtat().tempsMenu = rampEtat().tempsMenu === cle ? '' : cle;
  // Ouvrir la liste d'un pas infra-annuel, c'est vouloir ce pas-là ; les
  // années, elles, ont leur graphique à part.
  if (rampEtat().tempsMenu && cle !== 'annee') rampEtat().tempsPas = cle;
  rampRenderPage();
}

export function rampBasculerPeriode(pas: string, cle: string): void {
  if (!rampEtat().tempsSelection) rampEtat().tempsSelection = {};
  // Toucher une case fige la sélection : elle part de ce qui est affiché.
  const liste = (rampEtat().tempsSelection as Record<string, string[]>)[pas]
    || (pas === 'annee' ? rampCinqDernieresAnnees((rampEtat().data as { inspections: InspectionStat[] }).inspections) : []);
  (rampEtat().tempsSelection as Record<string, string[]>)[pas] = liste.includes(cle)
    ? liste.filter((x) => x !== cle) : [...liste, cle];
  rampRenderPage();
}

export function rampViderPeriodes(pas: string): void {
  if (!rampEtat().tempsSelection) rampEtat().tempsSelection = {};
  (rampEtat().tempsSelection as Record<string, string[]>)[pas] = [];
  rampRenderPage();
}

// L'histogramme lui-même, jumeau de celui des États : deux barres par période,
// valeurs écrites dans les barres.
export function rampBarresTemps(inspections: InspectionStat[], ecarts: EcartStat[], mode: string, options?: { pas?: string }): string {
  const o = options || {};
  const pas = o.pas || rampPasCourant();
  // À défaut de choix, l'évolution annuelle s'en tient aux cinq dernières
  // années : au-delà, les colonnes se serrent sans rien apprendre.
  const retenues = (rampEtat().tempsSelection || {})[pas]
    || (pas === 'annee' ? rampCinqDernieresAnnees(inspections) : []);
  // Les pas infra-annuels s'observent sur une seule année.
  const annee = o.pas === 'annee' ? null : rampAnneeTemps(inspections);
  const serie = rampEtat().tempsSerie || 'toutes';
  const voirI = serie !== 'ecarts';
  const voirE = serie !== 'inspections';

  const parPeriode = new Map<string, { label: string | undefined; i: number; e: number }>();
  const ajouter = (date: unknown, quoi: 'i' | 'e'): void => {
    const p = rampPeriodeDe(date, pas);
    if (!p) return;
    if (annee && String(p.annee) !== String(annee)) return;
    if (retenues.length && !retenues.includes(p.cle)) return;
    if (!parPeriode.has(p.cle)) parPeriode.set(p.cle, { label: p.label, i: 0, e: 0 });
    (parPeriode.get(p.cle) as { i: number; e: number })[quoi] += 1;
  };
  inspections.forEach((i) => ajouter(i.date, 'i'));
  ecarts.forEach((a) => ajouter((a.inspection || {} as Partial<InspectionStat>).date, 'e'));

  const lignes = [...parPeriode.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  if (!lignes.length) {
    return `<div class="ramp-vide">${annee ? rt('aucune_donnee_en', annee) : rt('aucune_donnee')}</div>`;
  }

  const totalI = lignes.reduce((t, [, v]) => t + v.i, 0);
  const totalE = lignes.reduce((t, [, v]) => t + v.e, 0);
  const val = (v: { i: number; e: number }, quoi: string): number => {
    const brut = quoi === 'i' ? v.i : v.e;
    if (mode !== 'taux') return brut;
    const total = quoi === 'i' ? totalI : totalE;
    return total ? Math.round((brut / total) * 1000) / 10 : 0;
  };
  const max = Math.max(1, ...lignes.flatMap(([, v]) => [
    voirI ? val(v, 'i') : 0, voirE ? val(v, 'e') : 0]));
  const affiche = (v: number): string | number => (mode === 'taux' ? `${v} %` : v);

  return `
    <div class="ramp-histo-etats">
        ${lignes.map(([, v]) => `
        <div class="ramp-histo-etat" title="${attr(v.label)} — ${affiche(val(v, 'i'))} inspection(s), ${affiche(val(v, 'e'))} écart(s)">
            <span class="ramp-histo-etat-barres">
                ${voirI ? `<span class="ramp-histo-etat-barre insp"
                      style="height:${Math.max(2, (val(v, 'i') / max) * 100)}%;">
                    <b>${affiche(val(v, 'i'))}</b></span>` : ''}
                ${voirE ? `<span class="ramp-histo-etat-barre ecart"
                      style="height:${Math.max(2, (val(v, 'e') / max) * 100)}%;">
                    <b>${affiche(val(v, 'e'))}</b></span>` : ''}
            </span>
            <span class="ramp-histo-etat-lbl">${esc(v.label)}</span>
        </div>`).join('')}
    </div>
    <div class="ramp-legende">
        ${voirI ? `<span><i class="ramp-pastille" style="background:var(--primary);"></i>${rt('kpi_inspections')}</span>` : ''}
        ${voirE ? `<span><i class="ramp-pastille" style="background:#dc2626;"></i>${rt('c_ecarts')}</span>` : ''}
    </div>`;
}
