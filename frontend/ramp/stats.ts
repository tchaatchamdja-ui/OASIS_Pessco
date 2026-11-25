// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : l'écran
// « Statistiques », ses répartitions (ADR-003, 5.c — n° 5.f.147).
//
// La situation générale par exploitant, les anneaux et les barres des
// répartitions, les deux histogrammes par État. La répartition dans le temps
// est dans `stats-temps.ts`, le générateur de tables dans
// `stats-generateur.ts`, la page elle-même et ses exports dans
// `stats-page.ts`, l'importation dans `importation.ts` — pour tenir chacun
// sous les six cents lignes.
//
// Converti à la lettre depuis `ramp-stats.js` : les mêmes gardes, dans le même
// ordre, les mêmes requêtes, le même HTML au caractère près.
import {
  type EcartStat, type InspectionStat, arg, attr, esc, rampEstClos, rampEtat, rampFiltrer, rampPonderations, rampRenderPage, rt,
} from './partage';

// ── Ce que la situation générale compte ──
// Les quatre colonnes de catégorie : 1, 2, 3, et « G » pour toutes les autres.
export type CleCat = '1' | '2' | '3' | 'G';
export type ParCat = Record<CleCat, number>;
export interface ItemSituation { code: string; total: number; clos: number; cat: ParCat; closCat: ParCat }
interface BrutSituation {
  insp: number; items: number; cat: ParCat; clos: ParCat; score: ParCat;
  scoreTotal: number; totalEcarts: number; closEcarts: number; items_detail: Record<string, ItemSituation>;
}
/** Une ligne de la situation générale : un exploitant, et son détail item par item. */
export interface LigneSituation {
  exploitant: string; inspections: number; items: number;
  cat1: number; cat2: number; cat3: number; catG: number;
  taux1: string; taux2: string; taux3: string; tauxG: string;
  score1: number; score2: number; score3: number; scoreG: number; scoreTotal: number;
  totalEcarts: number; tauxCloture: string;
  detail: (ItemSituation & { tauxCloture: string; taux1: string; taux2: string; taux3: string; tauxG: string })[];
}
/** Des libellés et leur nombre, à dessiner. */
export type Entrees = [string, number][];

// ══════════════════════════════════════
//  Écran 2 — Statistiques
// ══════════════════════════════════════
// Quatre blocs repliables : la situation générale par exploitant, les
// répartitions, l'évolution mensuelle et l'évolution annuelle.

export const RAMP_BLOCS: Record<string, boolean> = { situation: true, repartitions: true, temporel: true };

export function rampBasculerBloc(cle: string): void {
  RAMP_BLOCS[cle] = !RAMP_BLOCS[cle];
  rampRenderPage();
}

export function rampBasculerLigne(exploitant: string): void {
  (rampEtat().lignesDepliees as Record<string, boolean>)[exploitant] = !(rampEtat().lignesDepliees as Record<string, boolean>)[exploitant];
  rampRenderPage();
}

// Situation générale : pour chaque exploitant, le nombre d'écarts par
// catégorie, le taux de clôture de chacune et le score normalisé — puis le
// même découpage item par item, sous une ligne dépliable.
export function rampSituation(): LigneSituation[] {
  const { inspections, ecarts } = rampFiltrer();
  const pond = rampPonderations();
  // Espace fine insécable avant le signe : la typographie française la veut,
  // et la colonne « % » est trop étroite pour qu'un taux se coupe en deux.
  const taux = (clos: number, total: number): string => (total > 0 ? `${Math.round((clos / total) * 100)} %` : '—');

  const brut: Record<string, BrutSituation> = {};
  const neuf = (): BrutSituation => ({
    insp: 0, items: 0,
    cat: { 1: 0, 2: 0, 3: 0, G: 0 },
    clos: { 1: 0, 2: 0, 3: 0, G: 0 },
    score: { 1: 0, 2: 0, 3: 0, G: 0 },
    scoreTotal: 0, totalEcarts: 0, closEcarts: 0, items_detail: {},
  });

  inspections.forEach((i: InspectionStat) => {
    const e = i.exploitant || 'Inconnu';
    if (!brut[e]) brut[e] = neuf();
    (brut[e] as BrutSituation).insp += 1;
    (brut[e] as BrutSituation).items += Number(i.itemsInspectes) || 0;
  });

  ecarts.forEach((a: EcartStat) => {
    const e = a.inspection.exploitant || 'Inconnu';
    if (!brut[e]) brut[e] = neuf();
    const b = brut[e] as BrutSituation;
    const cat = (['1', '2', '3'].includes(String(a.categorie)) ? String(a.categorie) : 'G') as CleCat;
    const poids = pond[a.categorie as string] === undefined ? 1 : pond[a.categorie as string] as number;
    const clos = rampEstClos(a.inspection.status);
    const code = a.itemCode || 'Inconnu';

    b.totalEcarts += 1;
    b.scoreTotal += poids;
    b.cat[cat] += 1;
    b.score[cat] += poids;
    if (clos) { b.closEcarts += 1; b.clos[cat] += 1; }

    if (!b.items_detail[code]) {
      b.items_detail[code] = { code, total: 0, clos: 0, cat: { 1: 0, 2: 0, 3: 0, G: 0 }, closCat: { 1: 0, 2: 0, 3: 0, G: 0 } };
    }
    const it = b.items_detail[code] as ItemSituation;
    it.total += 1;
    it.cat[cat] += 1;
    if (clos) { it.clos += 1; it.closCat[cat] += 1; }
  });

  return Object.entries(brut).map(([exploitant, b]) => {
    // Le score se rapporte toujours aux items inspectés : dix écarts sur
    // mille items ne valent pas dix écarts sur cent.
    const score = (v: number): number => (b.items > 0 ? Number((v / b.items).toFixed(3)) : 0);
    return {
      exploitant, inspections: b.insp, items: b.items,
      cat1: b.cat['1'], cat2: b.cat['2'], cat3: b.cat['3'], catG: b.cat.G,
      taux1: taux(b.clos['1'], b.cat['1']), taux2: taux(b.clos['2'], b.cat['2']),
      taux3: taux(b.clos['3'], b.cat['3']), tauxG: taux(b.clos.G, b.cat.G),
      score1: score(b.score['1']), score2: score(b.score['2']),
      score3: score(b.score['3']), scoreG: score(b.score.G),
      scoreTotal: score(b.scoreTotal),
      totalEcarts: b.totalEcarts, tauxCloture: taux(b.closEcarts, b.totalEcarts),
      detail: Object.values(b.items_detail).map((it) => ({
        ...it,
        tauxCloture: taux(it.clos, it.total),
        taux1: taux(it.closCat['1'], it.cat['1']), taux2: taux(it.closCat['2'], it.cat['2']),
        taux3: taux(it.closCat['3'], it.cat['3']), tauxG: taux(it.closCat.G, it.cat.G),
      })).sort((x, y) => y.total - x.total),
    };
  }).sort((a, b) => b.scoreTotal - a.scoreTotal);
}

// ── Anneaux des répartitions ──
// Le modèle du tableau de bord : un disque, le total au centre, et une légende
// qui commande l'affichage — un clic retire une part, un autre la remet.
export const RAMP_PALETTE_STATS = ['#1d4ed8', '#0d9488', '#f59e0b', '#dc2626', '#7c3aed',
  '#0891b2', '#65a30d', '#db2777', '#ea580c', '#475569'];

export function rampAnneauStats(cle: string, entrees: Entrees, vide: string): string {
  const masques = (rampEtat().anneauxMasques || {})[cle] || {};
  const tri = entrees.filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  if (!tri.length) return `<div class="ramp-vide">${esc(vide)}</div>`;

  const total = tri.reduce((n, [lbl, v]) => n + (masques[lbl] ? 0 : v), 0);
  const r = 54;
  const circonference = 2 * Math.PI * r;
  let debut = 0;
  const arcs = tri.map(([lbl, n], i) => {
    if (masques[lbl] || !total) return '';
    const part = (n / total) * circonference;
    const arc = `<circle cx="70" cy="70" r="${r}" fill="none"
                stroke="${RAMP_PALETTE_STATS[i % RAMP_PALETTE_STATS.length]}" stroke-width="18"
                stroke-dasharray="${part.toFixed(2)} ${(circonference - part).toFixed(2)}"
                stroke-dashoffset="${(-debut).toFixed(2)}"
                transform="rotate(-90 70 70)"><title>${attr(lbl)} : ${n}</title></circle>`;
    debut += part;
    return arc;
  }).join('');

  const legende = tri.map(([lbl, n], i) => {
    const off = !!masques[lbl];
    const pct = total && !off ? Math.round((n / total) * 100) : 0;
    return `<button type="button" class="ramp-cat-ligne${off ? ' masquee' : ''}"
                    aria-pressed="${!off}" title="${off ? 'Afficher' : 'Retirer'} sur le graphique"
                    onclick="rampBasculerPartAnneau(${arg(cle)}, ${arg(lbl)})">
            <span class="ramp-cat-nom">
                <i class="ramp-pastille" style="background:${RAMP_PALETTE_STATS[i % RAMP_PALETTE_STATS.length]};"></i>
                ${esc(lbl)}</span>
            <span class="ramp-cat-val">${n}</span>
            <span class="ramp-cat-pct">${off ? '—' : `${pct} %`}</span>
        </button>`;
  }).join('');

  return `
    <div class="ramp-anneau-bloc">
        <svg class="ramp-anneau" viewBox="0 0 140 140" role="img"
             aria-label="Répartition : ${attr(total)} au total">
            <circle cx="70" cy="70" r="${r}" fill="none" stroke="var(--border)" stroke-width="18"/>
            ${arcs}
            <text x="70" y="79" class="ramp-anneau-total">${total}</text>
        </svg>
        <div class="ramp-anneau-legende">${legende}</div>
    </div>`;
}

export function rampBasculerPartAnneau(cle: string, libelle: string): void {
  if (!rampEtat().anneauxMasques) rampEtat().anneauxMasques = {};
  const masques = rampEtat().anneauxMasques as Record<string, Record<string, boolean>>;
  if (!masques[cle]) masques[cle] = {};
  const m = masques[cle] as Record<string, boolean>;
  m[libelle] = !m[libelle];
  rampRenderPage();
}

// Barres horizontales jointives : les dix premières valeurs, sans blanc entre
// elles — la silhouette de l'ensemble se lit d'un trait.
export function rampBarresCollees(entrees: Entrees, vide: string): string {
  const tri = entrees.filter(([, n]) => n > 0);
  if (!tri.length) return `<div class="ramp-vide">${esc(vide)}</div>`;
  const max = Math.max(...tri.map((e) => e[1]));
  return `<div class="ramp-barres-collees">
        ${tri.map(([lbl, n], i) => `
        <div class="ramp-barre-collee" title="${attr(lbl)} : ${n}">
            <span class="ramp-barre-collee-lbl">${esc(lbl)}</span>
            <span class="ramp-barre-collee-piste">
                <!-- Le dégradé se fonce d'une barre à l'autre : le rang se lit
                     à la teinte autant qu'à la longueur. -->
                <span class="ramp-barre-collee-seg"
                      style="width:${(n / max) * 100}%;--rang:${(i / Math.max(1, tri.length - 1)).toFixed(3)};"></span>
            </span>
            <strong class="ramp-barre-collee-val">${n}</strong>
        </div>`).join('')}
    </div>`;
}

// ── Inspections et écarts par État ──
// Deux histogrammes jumeaux, l'un en volumes, l'autre en parts. Cliquer sur un
// État le retire des deux calculs : les totaux et les taux se refont sans lui.
export function rampBarresEtats(parEtatInsp: Record<string, number>, parEtatEcarts: Record<string, number>, mode: string): string {
  const exclus = rampEtat().etatsExclus || {};
  // Les deux séries s'affichent ensemble, ou l'une seule.
  const serie = rampEtat().etatsSerie || 'toutes';
  const voirI = serie !== 'ecarts';
  const voirE = serie !== 'inspections';
  const noms = [...new Set([...Object.keys(parEtatInsp), ...Object.keys(parEtatEcarts)])]
    .filter((n) => (parEtatInsp[n] || 0) + (parEtatEcarts[n] || 0) > 0)
    .sort((a, b) => (parEtatInsp[b] || 0) - (parEtatInsp[a] || 0));
  if (!noms.length) return `<div class="ramp-vide">${rt('kpi_aucune_inspection')}</div>`;

  const retenus = noms.filter((n) => !exclus[n]);
  const totalI = retenus.reduce((t, n) => t + (parEtatInsp[n] || 0), 0);
  const totalE = retenus.reduce((t, n) => t + (parEtatEcarts[n] || 0), 0);

  const valeur = (n: string, quoi: string): number => {
    const brut = quoi === 'i' ? (parEtatInsp[n] || 0) : (parEtatEcarts[n] || 0);
    if (mode !== 'taux') return brut;
    const total = quoi === 'i' ? totalI : totalE;
    return total ? Math.round((brut / total) * 1000) / 10 : 0;
  };
  const max = Math.max(1, ...retenus.flatMap((n) => [
    voirI ? valeur(n, 'i') : 0, voirE ? valeur(n, 'e') : 0]));
  const affiche = (v: number): string | number => (mode === 'taux' ? `${v} %` : v);

  return `
    <div class="ramp-histo-etats">
        ${noms.map((n) => {
        const off = !!exclus[n];
        const vi = valeur(n, 'i');
        const ve = valeur(n, 'e');
        return `<button type="button" class="ramp-histo-etat${off ? ' exclu' : ''}"
                    aria-pressed="${!off}"
                    title="${attr(n)} — ${off ? 'exclu du calcul, cliquez pour réintégrer'
                        : `${affiche(vi)} inspection(s), ${affiche(ve)} écart(s) ; cliquez pour retirer`}"
                    onclick="rampBasculerEtatGraphe(${arg(n)})">
            <!-- La valeur s'écrit dans la barre, à la verticale : sous la
                 colonne, deux nombres par État se chevauchaient. -->
            <span class="ramp-histo-etat-barres">
                ${voirI ? `<span class="ramp-histo-etat-barre insp"
                      style="height:${off ? 2 : Math.max(2, (vi / max) * 100)}%;">
                    ${off ? '' : `<b>${affiche(vi)}</b>`}</span>` : ''}
                ${voirE ? `<span class="ramp-histo-etat-barre ecart"
                      style="height:${off ? 2 : Math.max(2, (ve / max) * 100)}%;">
                    ${off ? '' : `<b>${affiche(ve)}</b>`}</span>` : ''}
            </span>
            ${off ? '<span class="ramp-histo-etat-val">—</span>' : ''}
            <span class="ramp-histo-etat-lbl">${esc(n)}</span>
        </button>`;
    }).join('')}
    </div>
    <div class="ramp-legende">
        ${voirI ? `<span><i class="ramp-pastille" style="background:var(--primary);"></i>${rt('kpi_inspections')}</span>` : ''}
        ${voirE ? `<span><i class="ramp-pastille" style="background:#dc2626;"></i>${rt('c_ecarts')}</span>` : ''}
    </div>`;
}


// Les deux histogrammes suivent la même série : ce qu'on choisit sur l'un vaut
// pour l'autre.
// Les boutons de série, posés sur la ligne de titre du graphique.

export function rampSerieEtatsBoutons(): string {
  const serie = rampEtat().etatsSerie || 'toutes';
  return `<span class="ramp-bascule">
        ${[['toutes', rt('stats_les_deux')], ['inspections', rt('kpi_inspections')], ['ecarts', rt('c_ecarts')]]
        .map(([cle, lbl]) => `<button type="button" class="${serie === cle ? 'actif' : ''}"
                onclick="rampSerieEtats(${arg(cle)})">${esc(lbl)}</button>`).join('')}
    </span>`;
}

export function rampSerieEtats(cle: string): void {
  rampEtat().etatsSerie = cle;
  rampRenderPage();
}

export function rampBasculerEtatGraphe(nom: string): void {
  if (!rampEtat().etatsExclus) rampEtat().etatsExclus = {};
  (rampEtat().etatsExclus as Record<string, boolean>)[nom] = !(rampEtat().etatsExclus as Record<string, boolean>)[nom];
  rampRenderPage();
}

export function rampStatsAeronefMode(mode: string): void {
  rampEtat().statsAeronefMode = mode;
  rampRenderPage();
}
