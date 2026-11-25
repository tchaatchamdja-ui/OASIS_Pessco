// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : la page des
// statistiques, son export, le téléchargement d'un classeur (ADR-003, 5.c —
// n° 5.f.147).
//
// La page assemble les cartes, la situation générale, les répartitions et le
// temps ; `rampTelecharger` sert aussi l'aperçu et les paramètres. Converti à
// la lettre depuis `ramp-stats.js`.
import {
  arg, attr, esc, famille, icones, kpiCarte, kpiGroupe, libelleItem, messageDe, messageErreur,
  rampAppliquerTri, rampApiRacine, rampBarreFiltres, rampBarrePays, rampEstClos, rampEtat,
  rampFiltrer, rampGroupeDeLItem, rampParseDate, rampTh, rampToast, rt, vuePrestataire,
} from './partage';
import {
  type CleCat, type LigneSituation, type ParCat, RAMP_BLOCS, rampAnneauStats, rampBarresCollees, rampBarresEtats, rampSerieEtatsBoutons, rampSituation,
} from './stats';
import {
  rampAnneeTemps, rampAnneeTempsBoutons, rampAnnuelPeriodes, rampBarresTemps, rampGranulariteBoutons,
  rampSerieTempsBoutons,
} from './stats-temps';

export function rampRenderStatistiques(): string {
  const { inspections, ecarts } = rampFiltrer();
  const situation = rampAppliquerTri(rampSituation(), 'situation', (o, k) => o[k as keyof LigneSituation]);

  const items = inspections.reduce((s, i) => s + (Number(i.itemsInspectes) || 0), 0);
  const exploitants = new Set(inspections.map((i) => i.exploitant || 'Inconnu')).size;
  const ratio = inspections.length ? (ecarts.length / inspections.length).toFixed(2) : '0.00';

  // ── Répartitions ──
  // Les groupes viennent du paramétrage : un groupe créé à la main y figure
  // comme les cinq d'origine, et un item sans groupe ne se range plus d'office
  // sous « General ».
  const parGroupe: Record<string, number> = {};
  famille('groupes').forEach((g) => { parGroupe[g.label as string] = 0; });
  const parAction: Record<string, number> = {};
  const parItem: Record<string, number> = {};
  const parAeronef: Record<string, number> = {};
  const parEtat: Record<string, number> = {};
  ecarts.forEach((a) => {
    const gr = rampGroupeDeLItem(a.itemCode);
    parGroupe[gr] = (parGroupe[gr] || 0) + 1;
    const act = a.action || 'Non précisée';
    parAction[act] = (parAction[act] || 0) + 1;
    const it = a.itemCode || 'Inconnu';
    parItem[it] = (parItem[it] || 0) + 1;
  });
  const corr: Record<string, string> = rampEtat().aeronefsCorrespondances || {};
  const parEtatEcarts: Record<string, number> = {};
  ecarts.forEach((a) => {
    const p = (a.inspection || {} as Partial<typeof a.inspection>).pays || 'Inconnu';
    parEtatEcarts[p] = (parEtatEcarts[p] || 0) + 1;
  });
  inspections.forEach((i) => {
    const brut = i.aeronef || 'Inconnu';
    const ae = rampEtat().statsAeronefMode === 'designation' ? (corr[brut] || brut) : brut;
    parAeronef[ae] = (parAeronef[ae] || 0) + 1;
    const p = i.pays || 'Inconnu';
    parEtat[p] = (parEtat[p] || 0) + 1;
  });


  const bloc = (cle: string, titre: string, corps: string, extra?: string): string => `
        <div class="ramp-card" style="padding:0;">
            <div class="ramp-card-titre ramp-depliant" style="padding:.7rem 1rem;margin:0;"
                 onclick="rampBasculerBloc('${cle}')">
                <span><span class="ramp-chevron">${RAMP_BLOCS[cle] ? '▾' : '▸'}</span> ${esc(titre)}</span>
                ${extra || ''}
            </div>
            ${RAMP_BLOCS[cle] ? `<div style="padding:0 1rem 1rem;">${corps}</div>` : ''}
        </div>`;


  // ── Situation générale ──
  const cel = (v: unknown, style?: string): string => `<td style="text-align:center;${style || ''}">${esc(v)}</td>`;
  // Quatorze colonnes sur un seul rang d'entête : les taux de clôture se
  // disent « % » et suivent la catégorie qu'ils qualifient. Écrits en toutes
  // lettres, ils repoussaient la flèche de tri des colonnes voisines à la
  // ligne suivante — et le portugais, plus long, imposait le défilement.
  const pct = (cleCat: string): string => `<th style="width:46px;text-align:center;"
        title="${attr(rt('stats_taux_cat', rt(cleCat)))}">%</th>`;
  const lignesSituation = situation.length === 0
    ? `<tr><td colspan="14" class="ramp-table-vide">${rt('aucune_donnee')}</td></tr>`
    : situation.map((r) => {
      const ouvert = !!(rampEtat().lignesDepliees as Record<string, boolean>)[r.exploitant];
      const detail = ouvert ? r.detail.map((it) => `
                <tr class="ramp-detail">
                    <td style="padding-left:1.8rem;">${esc(it.code)}${libelleItem(it.code)
                        ? ` — ${esc(libelleItem(it.code))}` : ''}</td>
                    ${cel('—')}${cel('—')}
                    ${cel(it.cat['1'])}${cel(it.taux1)}
                    ${cel(it.cat['2'])}${cel(it.taux2)}
                    ${cel(it.cat['3'])}${cel(it.taux3)}
                    ${cel(it.cat.G)}${cel(it.tauxG)}
                    ${cel(it.total)}${cel(it.tauxCloture)}${cel('—')}
                </tr>`).join('') : '';
      return `<tr class="ramp-depliant" onclick="rampBasculerLigne(${arg(r.exploitant)})">
                <td><span class="ramp-chevron">${ouvert ? '▾' : '▸'}</span> <strong>${esc(r.exploitant)}</strong></td>
                ${cel(r.inspections)}${cel(r.items)}
                ${cel(r.cat1)}${cel(r.taux1)}
                ${cel(r.cat2)}${cel(r.taux2)}
                ${cel(r.cat3, 'font-weight:700;color:#b91c1c;')}${cel(r.taux3)}
                ${cel(r.catG)}${cel(r.tauxG)}
                ${cel(r.totalEcarts)}${cel(r.tauxCloture)}
                ${cel(r.scoreTotal.toFixed(3), 'font-weight:700;')}
            </tr>${detail}`;
    }).join('');

  // Les mêmes cartes qu'au tableau de bord, rendues par le socle : les deux
  // écrans montrent les mêmes mesures, ils doivent les montrer pareil.
  const closEcarts = ecarts.filter((a) => rampEstClos(a.inspection.status)).length;
  const tauxCloture = ecarts.length ? Math.round((closEcarts / ecarts.length) * 100) : 0;
  const sansEcart = inspections.filter((i) => (i.anomalies || []).length === 0).length;
  const couverture = inspections.length ? Math.round((sansEcart / inspections.length) * 100) : 0;
  const parTrimestre = [0, 0, 0, 0];
  inspections.forEach((i) => {
    const d = rampParseDate(i.date);
    if (d) { const t = Math.floor(d.getMonth() / 3); parTrimestre[t] = (parTrimestre[t] as number) + 1; }
  });
  const volumeCat: ParCat = { 1: 0, 2: 0, 3: 0, G: 0 };
  ecarts.forEach((a) => {
    if (volumeCat[a.categorie as CleCat] === undefined) volumeCat.G += 1;
    else volumeCat[a.categorie as CleCat] += 1;
  });

  return `
    <div class="ramp-page-header">
        <h2>${rt('stats_titre')}</h2>
        ${vuePrestataire() ? '' : `<button class="btn btn-primary btn-sm" onclick="rampOuvrirGenerateur()">
            ${icones().download} ${rt('gen_bouton')}</button>`}
    </div>
    <div class="oasis-kpi-groupes pleine cinq">
        ${kpiGroupe('', [
            kpiCarte({
                titre: 'Inspections', couleur: '#1d4ed8', valeur: inspections.length,
                precision: `${exploitants} exploitant${exploitants > 1 ? 's' : ''}`,
                figure: { type: 'barres', valeurs: parTrimestre },
            }),
            kpiCarte({
                titre: 'Items inspectés', couleur: '#0d9488', valeur: items,
                precision: inspections.length
                    ? `${Math.round(items / inspections.length)} par inspection`
                    : rt('aucune_inspection'),
                figure: { type: 'jauge', pct: couverture },
            }),
            kpiCarte({
                titre: 'Total des écarts', couleur: '#dc2626', valeur: ecarts.length,
                precision: `${sansEcart} inspection(s) sans écart`,
                figure: { type: 'barres', valeurs: [volumeCat['1'], volumeCat['2'], volumeCat['3'], volumeCat.G] },
            }),
            kpiCarte({
                titre: 'Ratio', couleur: '#f59e0b', valeur: ratio,
                precision: 'Écarts par inspection',
                figure: { type: 'echelle', position: Math.min(100, Math.round((Number(ratio) / 3) * 100)),
                    min: 'Faible', max: 'Élevé' },
            }),
            kpiCarte({
                titre: 'Écarts clôturés', couleur: '#059669', valeur: `${tauxCloture} %`,
                precision: `${closEcarts} sur ${ecarts.length}`,
                figure: { type: 'cloture', pct: tauxCloture },
            }),
        ])}
    </div>
    ${rampBarreFiltres({ etat: false, cinq: true })}

    ${bloc('situation', rt('stats_situation'), `
        <p class="ramp-note">
            ${rt('stats_cliquer_exploitant')} ${rt('stats_note_pct')} ${rt('stats_note_score')}
        </p>
        <div class="ramp-table-wrap">
            <table class="ramp-table ramp-table-dense ramp-table-fixe">
                <thead>
                    <tr>
                        ${rampTh('situation', 'exploitant', rt('stats_exploitant'))}
                        ${rampTh('situation', 'inspections', rt('stats_insp'), 'width:60px;text-align:center;')}
                        ${rampTh('situation', 'items', rt('c_items'), 'width:66px;text-align:center;')}
                        ${rampTh('situation', 'cat1', rt('cat_court_1'), 'width:64px;text-align:center;')}
                        ${pct('cat_court_1')}
                        ${rampTh('situation', 'cat2', rt('cat_court_2'), 'width:64px;text-align:center;')}
                        ${pct('cat_court_2')}
                        ${rampTh('situation', 'cat3', rt('cat_court_3'), 'width:64px;text-align:center;')}
                        ${pct('cat_court_3')}
                        ${rampTh('situation', 'catG', rt('cat_court_g'), 'width:64px;text-align:center;')}
                        ${pct('cat_court_g')}
                        ${rampTh('situation', 'totalEcarts', rt('stats_c_total'), 'width:70px;text-align:center;')}
                        ${pct('stats_c_total')}
                        ${rampTh('situation', 'scoreTotal', rt('score'), 'width:108px;text-align:center;')}
                    </tr>
                </thead>
                <tbody>${lignesSituation}</tbody>
            </table>
        </div>`,
        `<button class="btn btn-primary btn-sm" onclick="event.stopPropagation();rampExporterSituation()">
            ${icones().download} Exporter Excel</button>`)}

    ${bloc('repartitions', rt('stats_repartitions'), `
        <div class="ramp-grille-repartitions">
            <div>
                <div class="ramp-card-titre">${rt('stats_par_groupe')}</div>
                ${rampAnneauStats('groupes', Object.entries(parGroupe), rt('aucun_ecart'))}
            </div>
            <div>
                <div class="ramp-card-titre">${rt('stats_par_action')}</div>
                ${rampAnneauStats('actions', Object.entries(parAction), rt('aucun_ecart'))}
            </div>
            ${vuePrestataire() ? '' : `
            <div>
                <div class="ramp-card-titre">${rt('stats_dix_items')}</div>
                ${rampBarresCollees(Object.entries(parItem).sort((a, b) => b[1] - a[1]).slice(0, 10), rt('aucun_ecart'))}
            </div>
            <div>
                <div class="ramp-card-titre">
                    <span>${rt('stats_dix_aeronefs')}</span>
                    <span class="ramp-bascule">
                        <button type="button" class="${rampEtat().statsAeronefMode === 'designation' ? '' : 'actif'}"
                                onclick="rampStatsAeronefMode('modele')">${rt('stats_modele')}</button>
                        <button type="button" class="${rampEtat().statsAeronefMode === 'designation' ? 'actif' : ''}"
                                onclick="rampStatsAeronefMode('designation')">${rt('stats_designation')}</button>
                    </span>
                </div>
                ${rampBarresCollees(Object.entries(parAeronef).sort((a, b) => b[1] - a[1]).slice(0, 10), rt('kpi_aucune_inspection'))}
            </div>
            <div>
                <div class="ramp-card-titre">
                    <span>${rt('stats_etats_nombre')}</span>
                    ${rampSerieEtatsBoutons()}
                </div>
                ${rampBarresEtats(parEtat, parEtatEcarts, 'nombre')}
            </div>
            <div>
                <div class="ramp-card-titre">
                    <span>${rt('stats_etats_taux')}</span>
                </div>
                ${rampBarresEtats(parEtat, parEtatEcarts, 'taux')}
            </div>`}
        </div>`)}

    ${vuePrestataire() ? '' : bloc('temporel', rt('stats_temporel'), `
        <div class="ramp-grille-repartitions">
            <div class="pleine">
                <!-- Tout sur la ligne d'entête : l'intitulé, puis la série,
                     l'année observée et le pas de temps. -->
                <div class="ramp-card-titre">
                    <span>${rt('stats_repartition_nombre', esc(rampAnneeTemps(inspections)))}</span>
                    ${rampSerieTempsBoutons()}${rampAnneeTempsBoutons(inspections)}${rampGranulariteBoutons(inspections)}
                </div>
                ${rampBarresTemps(inspections, ecarts, 'nombre')}
            </div>
            <div class="pleine">
                <div class="ramp-card-titre">
                    <span>${rt('stats_repartition_taux', esc(rampAnneeTemps(inspections)))}</span>
                </div>
                ${rampBarresTemps(inspections, ecarts, 'taux')}
            </div>
            <div>
                <div class="ramp-card-titre">
                    <span>${rt('stats_annuel_nombre')}</span>
                    ${rampAnnuelPeriodes(inspections)}
                </div>
                ${rampBarresTemps(inspections, ecarts, 'nombre', { pas: 'annee' })}
            </div>
            <div>
                <div class="ramp-card-titre">
                    <span>${rt('stats_annuel_taux')}</span>
                </div>
                ${rampBarresTemps(inspections, ecarts, 'taux', { pas: 'annee' })}
            </div>
        </div>`)}
    ${rampBarrePays(true)}`;
}

// L'export reprend le tableau tel qu'il est affiché, détail déplié compris :
// c'est ce que l'agent regarde qu'il emporte.
export async function rampExporterSituation(): Promise<void> {
  const situation = rampSituation();
  const lignes: unknown[][] = [];
  situation.forEach((r) => {
    lignes.push([r.exploitant, 'Exploitant (total)', 'Tous', r.inspections, r.items,
      r.cat1, r.taux1, r.cat2, r.taux2, r.cat3, r.taux3, r.catG, r.tauxG,
      r.totalEcarts, r.tauxCloture, r.scoreTotal]);
    r.detail.forEach((it) => {
      const libelle = libelleItem(it.code);
      lignes.push([r.exploitant, 'Détail (item)',
        libelle ? `${it.code} — ${libelle}` : it.code, '', '',
        it.cat['1'], it.taux1, it.cat['2'], it.taux2, it.cat['3'], it.taux3,
        it.cat.G, it.tauxG, it.total, it.tauxCloture, '']);
    });
  });
  await rampTelecharger('/situation/export-xlsx', { lignes }, 'situation_ramp.xlsx');
}

// ══════════════════════════════════════
//  Téléchargement d'un classeur composé par le serveur
// ══════════════════════════════════════
// Le module s'affiche dans une iframe : selon le navigateur, le téléchargement
// d'une URL blob: y est ignoré sans le moindre message. On passe donc par un
// lien ancré au document du parent quand il est accessible.

// Remettre un fichier au navigateur. Le lien reste en place le temps que le
// téléchargement démarre : retiré aussitôt, certains navigateurs l'abandonnent.
// Le module vit dans un cadre ; si le cadre refuse le téléchargement, la page
// parente prend le relais.
export function rampEnregistrerFichier(blob: Blob, nomFichier: string): string {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nomFichier;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  try {
    a.click();
  } catch (e) {
    window.open(url, '_blank');
  }
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 20000);
  return url;
}

export async function rampTelecharger(chemin: string, corps: unknown, nomFichier: string): Promise<void> {
  try {
    const r = await fetch(rampApiRacine() + chemin, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corps || {}),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({ error: r.statusText }));
      throw new Error(messageErreur(err, r.status));
    }
    const blob = await r.blob();
    rampEnregistrerFichier(blob, nomFichier);
  } catch (e) {
    rampToast(messageDe(e) || rt('gen_export_impossible'), 'error');
  }
}
