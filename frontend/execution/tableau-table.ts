// OASIS — « Exécution de la Surveillance » (SURV) : les tables du tableau de
// bord — une répartition en table, et la situation générale à sous-totaux
// (ADR-003, 5.c — n° 5.f.169).
//
// Portage, à la lettre, d'`exec-dashboard.js`.
import { esc, escAttr, escAttrDe, escFonction, te } from './partage';
import type { Agregat, CarteDomaines, EtatTableau, SegmentRepartition, StatsPrest } from './tableau-types';

declare const EXEC_STATE: EtatTableau;

/** Ce que la table de la situation générale reçoit. */
export interface SituationTable {
    domaineMap: CarteDomaines;
    domaineNameMap: Record<string, string>;
    secteurNameMap: Record<string, string>;
    criticites: string[];
    critLibelle: Record<string, string | undefined>;
    computePrestStats: (dId: string, sId: string, pId: string) => StatsPrest;
    aggregate: (statsList: StatsPrest[]) => Agregat;
    unPrestataire: boolean;
}

// Répartition en table plutôt qu'en anneau : le volume exact se lit dans la
// colonne, la micro-barre ne sert qu'à comparer les lignes entre elles — elle
// est donc calée sur la plus forte, pas sur le total.
// Le total est passé à part : certaines répartitions se recoupent (une
// constatation hors délai est aussi une constatation ouverte), la somme des
// lignes ne vaut donc pas toujours l'effectif.
export function _execTableauRepartition(titre: string, lignes: SegmentRepartition[] | null | undefined, total?: number | null): string {
    const rows = lignes || [];
    const max = Math.max(1, ...rows.map(s => s.value || 0));
    const somme = total != null ? total : rows.reduce((s, x) => s + (x.value || 0), 0);
    return `
    <div class="exec-crit-bloc">
        <div class="exec-crit-titre">
            <span>${esc(titre)}</span>
            <strong class="exec-crit-total">${somme}</strong>
        </div>
        <table class="exec-crit-tab">
            <tbody>
                ${rows.map(s => {
                    // Une ligne porteuse d'une clé ouvre le détail sous les
                    // indicateurs, comme les cartes de conformité.
                    const actif = s.cle && s.cle === (EXEC_STATE.statsIndicateur || '');
                    const attrs = s.cle
                        ? ` class="cliquable${actif ? ' actif' : ''}" onclick="execStatsIndicateur('${s.cle}')"
                            role="button" tabindex="0" title="${escAttrDe()(te('voir_donnees_source'))}"`
                        : '';
                    return `
                <tr${attrs}>
                    <td><span class="exec-crit-badge" style="background:${s.color};">${esc(s.label)}</span></td>
                    <td class="num">${s.value || 0}</td>
                    <td>
                        <div class="exec-crit-piste">
                            <div class="exec-crit-barre" style="width:${Math.round(((s.value || 0) / max) * 100)}%;background:${s.color};"></div>
                        </div>
                    </td>
                </tr>`;
                }).join('')}
            </tbody>
        </table>
    </div>`;
}

// ── La table : une seule, à sous-totaux ──
// Le domaine, puis chacun de ses secteurs, puis leurs prestataires : les
// lignes de sous-total restent visibles, rien n'est à déplier. Les lignes de
// prestataire portent data-domaine / data-secteur, que l'export relit.
export function _execSgTableHtml(sg: SituationTable): string {
    const { domaineMap, domaineNameMap, secteurNameMap, criticites, critLibelle, computePrestStats, aggregate,
        unPrestataire } = sg;

    // Un taux se lit d'abord à sa couleur : vert tenu, ambre à surveiller,
    // rouge en défaut. Le même barème sert à toutes les lignes, pour qu'un
    // même chiffre ne change pas de sens selon l'endroit où on le lit.
    const niveau = (pct: number) => (pct >= 80 ? 'bon' : (pct >= 50 ? 'moyen' : 'faible'));
    const taux = (pct: number, base: number) => (base > 0
        ? `<span class="exec-sg-taux ${niveau(pct)}">${pct}%</span>`
        : '<span class="exec-sg-vide">—</span>');
    // Un zéro n'est pas une mesure : il s'efface pour laisser voir les autres.
    const nombre = (n: number) => (n > 0 ? String(n) : '<span class="exec-sg-vide">0</span>');
    const critEntete = (cr: string, i: number) => `<th${i === 0 ? ' class="exec-sg-bloc"' : ''}>${escFonction()(critLibelle[cr] || te(cr) || cr)}</th>`;

    const cellules = (s: Agregat, fort?: boolean) => {
        const f = fort ? ' fort' : '';
        const crit = (s.byCrit || s.constByCrit)!;
        return `
            <td class="num${f} exec-sg-bloc">${nombre(s.planned)}</td>
            <td class="num${f}">${nombre(s.closed)}</td>
            <td class="num">${taux(s.execRate!, s.planned)}</td>
            ${criticites.map((cr, i) => `<td class="num${f}${i === 0 ? ' exec-sg-bloc' : ''}">${nombre(crit[cr]!.count)}</td>`).join('')}
            <td class="num total">${nombre(s.totalPConst)}</td>
            ${criticites.map((cr, i) => {
                const cell = crit[cr]!;
                const rate = cell.rate !== undefined ? cell.rate : (cell.count > 0 ? Math.round((cell.closed / cell.count) * 100) : 0);
                return `<td class="num${i === 0 ? ' exec-sg-bloc' : ''}">${taux(rate, cell.count)}</td>`;
            }).join('')}
            <td class="num total">${taux(s.totalClotRate!, s.totalPConst)}</td>`;
    };

    // Largeurs déclarées ici : avec table-layout fixed, seule la première
    // rangée compte, et elle porte les regroupements — pas les colonnes.
    const entete = `
        <colgroup>
            <col class="sg-col-nom">
            ${[...Array(3 + (criticites.length + 1) * 2)].map(() => '<col class="sg-col-num">').join('')}
        </colgroup>
        <thead>
        <tr class="exec-sg-groupes">
            <th></th>
            <th colspan="3" class="exec-sg-bloc">${te('sg_activites')}</th>
            <th colspan="${criticites.length + 1}" class="exec-sg-bloc">${te('sg_nb_constatations')}</th>
            <th colspan="${criticites.length + 1}" class="exec-sg-bloc">${te('sg_taux_cloture')}</th>
        </tr>
        <tr class="exec-sg-colonnes">
            <th class="exec-sg-col-nom">${te('sg_colonne_nom')}</th>
            <th class="exec-sg-bloc">${te('sg_planifiees')}</th>
            <th>${te('sg_cloturees')}</th>
            <th>${te('sg_taux')}</th>
            ${criticites.map(critEntete).join('')}
            <th>${te('total')}</th>
            ${criticites.map(critEntete).join('')}
            <th>${te('total')}</th>
        </tr></thead>`;

    const trier = (cles: string[], noms: Record<string, string>) => cles.sort((a, b) => (noms[a] || a).localeCompare(noms[b] || b));
    const tous: StatsPrest[] = [];
    let corps = '';
    let lignesPrest = 0;
    trier(Object.keys(domaineMap), domaineNameMap).forEach(dId => {
        const dName = domaineNameMap[dId] || dId || '—';
        const secteursDuDomaine = trier(Object.keys(domaineMap[dId]!), secteurNameMap).map(sId => ({
            sName: secteurNameMap[sId] || sId || '—',
            stats: Object.keys(domaineMap[dId]![sId]!).map(pId => computePrestStats(dId, sId, pId))
                .sort((a, b) => String(a.prestataire_nom).localeCompare(String(b.prestataire_nom))),
        }));
        const duDomaine = secteursDuDomaine.flatMap(x => x.stats);
        tous.push(...duDomaine);
        // Les rangs de regroupement ne paraissent que lorsque le tableau
        // regroupe : un prestataire retenu au filtre se lit ligne à ligne.
        if (!unPrestataire) {
            corps += `<tr class="sg-ligne-domaine"><td>${esc(dName)}</td>${cellules(aggregate(duDomaine), true)}</tr>`;
        }
        secteursDuDomaine.forEach(({ sName, stats }) => {
            if (!unPrestataire) {
                corps += `<tr class="sg-ligne-secteur"><td>${esc(sName)}</td>${cellules(aggregate(stats), true)}</tr>`;
            }
            lignesPrest += stats.length;
            corps += stats.map(s => `<tr class="sg-ligne-prest" data-domaine="${escAttr(dName)}" data-secteur="${escAttr(sName)}">
                    <td>${esc(s.prestataire_nom)}</td>${cellules(s)}</tr>`).join('');
        });
    });
    if (!corps) return `<div class="exec-sg-aucune">${te('no_data')}</div>`;

    return `
    <div class="sg-table-boite">
        <table class="exec-table sg-prest-table">
            ${entete}
            <tbody>${corps}</tbody>
            ${(unPrestataire && lignesPrest < 2) ? ''
      : `<tfoot><tr><td>${te('total_general')}</td>${cellules(aggregate(tous), true)}</tr></tfoot>`}
        </table>
    </div>`;
}
