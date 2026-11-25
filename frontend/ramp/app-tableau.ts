// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le tableau de bord : indicateurs,
// répartitions, exploitants exposés et barre des États (ADR-003, 5.c — n° 5.f.150).
// Converti à la lettre depuis `ramp-app.js`.
import type { CompteCat, CompteExp } from './etat';
import {
  kpiCarte, kpiGroupe, rt, rtn,
} from './partage';
import {
  rampAppliquerTri, rampTh,
} from './app-coquille';
import {
  RAMP_STATE,
} from './app-etat';
import {
  rampBarrePays, rampFiltrer,
} from './app-filtres';
import {
  rampAnneauCategories,
} from './app-inspections';
import {
  rampBarreFiltres,
} from './app-recherche';
import {
  _rArg, _rAttr, _rEsc, RAMP_ICONS, rampEstClos, rampLibelleItem, rampParseDate, rampPonderations,
  rampVuePrestataire,
} from './app-socle';

// ══════════════════════════════════════
//  Écran 1 — Tableau de Bord
// ══════════════════════════════════════

export function rampRenderDashboard(): string {
  const { inspections, ecarts } = rampFiltrer();
  const pond = rampPonderations();

  const exploitants = new Set(inspections.map((i) => i.exploitant || 'Inconnu')).size;
  const items = inspections.reduce((s, i) => s + (Number(i.itemsInspectes) || 0), 0);
  const ratio = inspections.length ? (ecarts.length / inspections.length).toFixed(2) : '0.00';

  const parCat: { [cle: string]: number; 1: number; 2: number; 3: number; G: number } = { 1: 0, 2: 0, 3: 0, G: 0 };
  ecarts.forEach((a) => {
    if (parCat[a.categorie as string] === undefined) parCat.G += 1;
    else (parCat[a.categorie as string] as number) += 1;
  });

  // Top 5 des items, décomposés par catégorie.
  const parItem: Record<string, CompteCat> = {};
  ecarts.forEach((a) => {
    const c = a.itemCode || 'Inconnu';
    if (!parItem[c]) parItem[c] = { total: 0, 1: 0, 2: 0, 3: 0, G: 0 };
    (parItem[c] as CompteCat).total += 1;
    if ((parItem[c] as CompteCat)[a.categorie as string] === undefined) (parItem[c] as CompteCat).G += 1;
    else ((parItem[c] as CompteCat)[a.categorie as string] as number) += 1;
  });
  const topItems = Object.entries(parItem).sort((a, b) => b[1].total - a[1].total).slice(0, 5);
  const maxItem = topItems.length ? Math.max(...topItems.map((i) => i[1].total)) : 1;

  // Top 5 des exploitants, classés au score normalisé.
  const parExp: Record<string, CompteExp> = {};
  inspections.forEach((i) => {
    const e = i.exploitant || 'Inconnu';
    if (!parExp[e]) parExp[e] = { total: 0, score: 0, items: 0, 1: 0, 2: 0, 3: 0, G: 0 };
    (parExp[e] as CompteExp).items += Number(i.itemsInspectes) || 0;
  });
  ecarts.forEach((a) => {
    const e = a.inspection.exploitant || 'Inconnu';
    if (!parExp[e]) parExp[e] = { total: 0, score: 0, items: 0, 1: 0, 2: 0, 3: 0, G: 0 };
    (parExp[e] as CompteExp).total += 1;
    (parExp[e] as CompteExp).score += pond[a.categorie as string] === undefined ? 1 : pond[a.categorie as string] as number;
    if ((parExp[e] as CompteExp)[a.categorie as string] === undefined) (parExp[e] as CompteExp).G += 1;
    else ((parExp[e] as CompteExp)[a.categorie as string] as number) += 1;
  });
  const topExp = Object.entries(parExp)
    .map(([nom, c]) => ({ nom, ...c, scoreNorm: c.items > 0 ? c.score / c.items : 0 }))
    .filter((e) => e.total > 0)
    .sort((a, b) => b.scoreNorm - a.scoreNorm)
    .slice(0, 5);
  const triExp = rampAppliquerTri(topExp, 'situation', (o, k) => (o as Record<string, unknown>)[k]);

  // ── Cartes d'indicateurs ──
  // Elles reprennent celles du tableau de bord d'« Exécution de la
  // Surveillance » : le socle les rend (`oasisKpiCarte`), chacune porte son
  // intitulé, la mesure, une précision et une figure qui dit de quoi il
  // s'agit. Deux groupes titrés, comme là-bas.
  const sansEcart = inspections.filter((i) => (i.anomalies || []).length === 0).length;
  const couverture = inspections.length ? Math.round((sansEcart / inspections.length) * 100) : 0;
  // La part des écarts déjà clos donne la mesure du suivi engagé.
  const closEcarts = ecarts.filter((a) => rampEstClos(a.inspection.status)).length;
  const tauxCloture = ecarts.length ? Math.round((closEcarts / ecarts.length) * 100) : 0;
  // Le ratio situé sur l'échelle de gravité : trois écarts par inspection
  // et au-delà, l'aiguille est au rouge.
  const positionRatio = Math.min(100, Math.round((Number(ratio) / 3) * 100));
  // Volume par trimestre, pour la figure en barres.
  const parTrimestre: [number, number, number, number] = [0, 0, 0, 0];
  inspections.forEach((i) => {
    const d = rampParseDate(i.date);
    if (d) parTrimestre[Math.floor(d.getMonth() / 3) as 0 | 1 | 2 | 3] += 1;
  });

  const cartes = `
    <div class="oasis-kpi-groupes">
        ${kpiGroupe(rt('groupe_inspections'), [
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
        ])}
        ${kpiGroupe(rt('groupe_ecarts'), [
            kpiCarte({
                titre: rt('kpi_total_ecarts'), couleur: '#dc2626', alerte: !!parCat['3'],
                valeur: ecarts.length,
                precision: parCat['3'] ? rt('kpi_dont_cat3', parCat['3']) : rt('kpi_aucun_cat3'),
                // Les quatre catégories en volume : la figure dit la forme de
                // la répartition, pas seulement le total.
                figure: { type: 'barres', valeurs: [parCat['1'], parCat['2'], parCat['3'], parCat.G] },
            }),
            kpiCarte({
                titre: rt('kpi_ratio'), couleur: '#f59e0b',
                valeur: ratio,
                precision: rt('kpi_ratio_precision'),
                figure: { type: 'echelle', position: positionRatio,
                    min: rt('kpi_faible'), max: rt('kpi_eleve') },
            }),
            kpiCarte({
                titre: rt('kpi_clotures'), couleur: '#059669',
                valeur: `${tauxCloture} %`,
                precision: `${closEcarts} ${rt('kpi_sur')} ${ecarts.length}`,
                figure: { type: 'jauge', pct: tauxCloture },
            }),
        ])}
    </div>`;

  // Répartition par catégorie : la légende commande l'anneau — un clic retire
  // une catégorie du disque, un autre la remet. Le total et les parts suivent
  // ce qui reste affiché.
  const totalGeneral = parCat['1'] + parCat['2'] + parCat['3'] + parCat.G;
  const visible = (cle: string): boolean => !RAMP_STATE.catMasquees[cle];
  const totalCat = ['1', '2', '3', 'G'].reduce((n, c) => n + (visible(c) ? parCat[c] as number : 0), 0);
  const ligneCat = (cle: string, libelle: string, cls: string): string => {
    const n = parCat[cle] as number;
    const off = !visible(cle);
    const pct = totalCat && !off ? Math.round((n / totalCat) * 100) : 0;
    return `<button type="button" class="ramp-cat-ligne${off ? ' masquee' : ''}"
                    aria-pressed="${!off}"
                    title="${off ? rt('afficher_graphe') : rt('retirer_graphe')}"
                    onclick="rampBasculerCategorie(${_rArg(cle)})">
            <span class="ramp-cat-nom"><i class="ramp-pastille ${cls}"></i>${_rEsc(libelle)}</span>
            <span class="ramp-cat-val">${n}</span>
            <span class="ramp-cat-pct">${off ? '—' : `${pct} %`}</span>
        </button>`;
  };

  return `
    <div class="ramp-page-header">
        <h2>${rt('nav_dashboard')}</h2>
        <button class="btn btn-primary btn-sm" onclick="rampOuvrirStatistiques()"
                title="${rt('stats_sous_titre')}">
            ${RAMP_ICONS.chart} ${rt('voir_statistiques')}
        </button>
    </div>
    ${cartes}
    ${rampBarreFiltres({ immatriculation: false, action: false, etat: false, trimestre: false })}
    <div class="ramp-rang-graphes">
    <div class="ramp-card ramp-carte-anneau">
        <div class="ramp-card-titre">
            ${rt('repartition_categories')}
            <span class="ramp-sous-titre">${totalGeneral} ${rtn(totalGeneral, 'ecarts_unite', 'ecarts_unites')}</span>
        </div>
        ${totalGeneral === 0 ? `<div class="ramp-vide">${rt('aucun_ecart_constate')}</div>` : `
        <div class="ramp-anneau-bloc">
            ${rampAnneauCategories(parCat, totalCat)}
            <div class="ramp-anneau-legende">
                ${ligneCat('1', rt('cat_1'), 'c1')}
                ${ligneCat('2', rt('cat_2'), 'c2')}
                ${ligneCat('3', rt('cat_3'), 'c3')}
                ${ligneCat('G', rt('cat_g'), 'cg')}
            </div>
        </div>`}
    </div>
    <div class="ramp-card ramp-carte-items">
        <div class="ramp-card-titre">${rt('cinq_items')}</div>
        ${topItems.length === 0 ? `<div class="ramp-vide">${rt('aucun_ecart_constate')}</div>` : topItems.map(([code, c]) => {
            // La légende a été retirée : la catégorie d'un segment se lit au
            // survol, et s'y dit dans la langue de l'agent.
            const seg = (n: number, cls: string, cle: string): string => (n > 0
                ? `<div class="ramp-barre-seg ${cls}" style="width:${(n / maxItem) * 100}%;"
                        title="${_rAttr(rt(cle))} : ${n}"></div>` : '');
            return `<div class="ramp-barre-ligne">
                <div class="ramp-barre-entete">
                    <span><strong>${_rEsc(code)}</strong>${rampLibelleItem(code)
                        ? ` <span style="color:var(--text-muted);">${_rEsc(rampLibelleItem(code))}</span>` : ''}</span>
                    <strong>${c.total}</strong>
                </div>
                <div class="ramp-barre-piste">
                    ${seg(c['1'], 'c1', 'cat_court_1')}${seg(c['2'], 'c2', 'cat_court_2')}
                    ${seg(c['3'], 'c3', 'cat_court_3')}${seg(c.G, 'cg', 'cat_court_g')}
                </div>
            </div>`;
        }).join('')}
    </div>
    </div>
    ${rampVuePrestataire() ? '' : `
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-card-titre" style="padding:.7rem 1rem;margin:0;">
            ${rt('cinq_exploitants')}
            <span class="ramp-sous-titre">${rt('score_formule')}</span>
        </div>
        <div class="ramp-table-wrap">
            <table class="ramp-table">
                <thead><tr>
                    ${rampTh('situation', 'nom', rt('c_exploitant'))}
                    ${rampTh('situation', 'items', rt('items_insp'), 'width:110px;text-align:center;')}
                    ${rampTh('situation', '1', rt('cat_court_1'), 'width:80px;text-align:center;')}
                    ${rampTh('situation', '2', rt('cat_court_2'), 'width:80px;text-align:center;')}
                    ${rampTh('situation', '3', rt('cat_court_3'), 'width:80px;text-align:center;')}
                    ${rampTh('situation', 'G', rt('cat_court_g'), 'width:80px;text-align:center;')}
                    ${rampTh('situation', 'scoreNorm', 'Score', 'width:110px;text-align:center;')}
                </tr></thead>
                <tbody>
                    ${triExp.length === 0
                        ? `<tr><td colspan="7" class="ramp-table-vide">${rt('aucun_ecart_constate')}</td></tr>`
                        : triExp.map((e) => `<tr>
                            <td><strong>${_rEsc(e.nom)}</strong></td>
                            <td style="text-align:center;">${e.items}</td>
                            <td style="text-align:center;">${e['1'] || 0}</td>
                            <td style="text-align:center;">${e['2'] || 0}</td>
                            <td style="text-align:center;"><strong style="color:#b91c1c;">${e['3'] || 0}</strong></td>
                            <td style="text-align:center;color:var(--text-muted);">${e.G || 0}</td>
                            <td style="text-align:center;"><strong>${e.scoreNorm.toFixed(3)}</strong></td>
                        </tr>`).join('')}
                </tbody>
            </table>
        </div>
    </div>`}
    ${rampBarrePays()}`;
}
