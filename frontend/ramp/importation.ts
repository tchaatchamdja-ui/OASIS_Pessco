// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : l'écran
// « Importation » (ADR-003, 5.c — n° 5.f.147).
//
// Deux temps : le classeur est lu et rendu tel qu'il sera importé, puis
// l'agent confirme. Converti à la lettre depuis `ramp-stats.js`.
import {
  type AnalyseImport, type LigneImport, dateCourte, esc, icones, kpiCarte, kpiGroupe, messageDe, messageErreur, peutImporter, rampApi,
  rampApiRacine, rampCartesInspections, rampEtat, rampFermerSlider, rampRecharger, rampRenderPage,
  rampToast, rt,
} from './partage';

// ══════════════════════════════════════
//  Écran 5 — Importation
// ══════════════════════════════════════
// Deux temps : le classeur est lu et rendu tel qu'il sera importé, puis
// l'agent confirme. Rien n'entre sans avoir été vu.

export function rampCartesImport(T: NonNullable<AnalyseImport['totaux']>, lues: number): string {
  const nouvelles = T.nouvelles || 0;
  const majs = T.majs || 0;
  const doublons = T.doublons || 0;
  const hors = T.hors_perimetre || 0;
  const retenues = Math.max(0, lues - doublons - hors);
  const part = lues ? Math.round((retenues / lues) * 100) : 0;

  return `<div class="oasis-kpi-groupes ramp-kpi-ligne">${kpiGroupe('', [
        kpiCarte({
            titre: 'Lignes lues', couleur: '#1d4ed8',
            valeur: lues,
            precision: `${retenues} retenue${retenues > 1 ? 's' : ''} à l’import`,
            figure: { type: 'barres', valeurs: [nouvelles, majs, doublons, hors] },
        }),
        kpiCarte({
            titre: 'Nouvelles', couleur: '#16a34a',
            valeur: nouvelles,
            precision: `${part} % du classeur`,
            figure: { type: 'cloture', pct: part },
        }),
        kpiCarte({
            titre: 'Mises à jour', couleur: '#f59e0b',
            valeur: majs,
            precision: 'Inspections déjà connues',
            figure: { type: 'jauge', pct: lues ? Math.round((majs / lues) * 100) : 0 },
        }),
        kpiCarte({
            titre: 'Écartées', couleur: '#dc2626', alerte: !!hors,
            valeur: doublons + hors,
            precision: `${doublons} doublon(s) · ${hors} hors périmètre`,
            figure: { type: 'jauge', pct: lues ? Math.round(((doublons + hors) / lues) * 100) : 0 },
        }),
    ])}</div>`;
}

export function rampRenderImportation(): string {
  if (!peutImporter()) {
    return `<div class="ramp-page-header"><h2>Importation</h2></div>
            <div class="ramp-vide">L'importation est réservée aux coordonnateurs nationaux
            et au gestionnaire du module.</div>`;
  }
  const P = rampEtat().importPrevisu as LigneImport[];
  const analyse = rampEtat().importAnalyse;

  if (!P.length) {
    return `
        <div class="ramp-page-header">
            <h2>Importation</h2>
            <span class="ramp-sous-titre">${rt('import_titre')}</span>
        </div>
        ${rampCartesInspections()}
        <p class="ramp-note">
            Le classeur porte une ligne par écart : les lignes qui partagent la date, l'État,
            l'exploitant, l'aéronef, l'immatriculation et le numéro de vol forment une seule
            inspection. Une inspection déjà connue n'est pas recréée — seul son statut, son
            nombre d'items inspectés ou sa référence POI est mis à jour. La colonne « POI »
            rattache l'inspection à sa fiche : laissée vide, elle n'empêche rien.
        </p>
        <div class="ramp-card">
            <div class="ramp-depot-zone" id="rampZoneImport"
                 onclick="document.getElementById('rampFichierImport').click()">
                ${icones().upload}
                <div style="margin-top:.5rem;font-weight:600;">${rt('choisir_classeur')}</div>
                <div style="font-size:.8rem;">${rt('ou_deposer_ici')}</div>
            </div>
            <input type="file" id="rampFichierImport" accept=".xlsx,.xls" style="display:none;"
                   onchange="rampAnalyserClasseur(this.files[0]); this.value='';">
            <div style="margin-top:.8rem;text-align:center;">
                <button class="btn btn-outline btn-sm" onclick="rampTelechargerModele()">
                    ${icones().download} Télécharger le modèle</button>
            </div>
        </div>`;
  }

  const badge = (sort: string | undefined): string => ({
    nouvelle: '<span class="ramp-badge neuf">' + rt('nouvelle_ligne') + '</span>',
    maj: '<span class="ramp-badge maj">' + rt('mise_a_jour') + '</span>',
    doublon: '<span class="ramp-badge doublon">Doublon</span>',
  } as Record<string, string>)[sort as string] || '';

  const T: NonNullable<AnalyseImport['totaux']> = (analyse || {} as AnalyseImport).totaux || {};
  const importables = P.filter((l) => l.sort !== 'doublon' && !l.hors_perimetre).length;

  return `
    <div class="ramp-page-header">
        <h2>${rt('import_apercu')}</h2>
        <span class="ramp-sous-titre">${esc((analyse || {} as AnalyseImport).fichier || '')}</span>
    </div>
    ${rampCartesImport(T, P.length)}
    ${(analyse || {} as AnalyseImport).colonnes_ignorees && (analyse as AnalyseImport & { colonnes_ignorees: string[] }).colonnes_ignorees.length
        ? `<p class="ramp-note">Colonnes du classeur non reprises :
            ${esc((analyse as AnalyseImport & { colonnes_ignorees: string[] }).colonnes_ignorees.join(', '))}.</p>` : ''}
    ${T.hors_perimetre
        ? `<p class="ramp-note" style="border-left-color:#b91c1c;background:rgba(185,28,28,.08);">
            ${T.hors_perimetre} ligne(s) portent un État que vous ne couvrez pas : elles seront écartées.</p>` : ''}
    <div class="ramp-actions-bar">
        <button class="btn btn-outline btn-sm" onclick="rampAnnulerImport()">${icones().x} Annuler</button>
        <span style="flex:1;"></span>
        <button class="btn btn-primary btn-sm" onclick="rampConfirmerImport()" ${importables ? '' : 'disabled'}>
            ${icones().check} Importer ${importables} inspection(s)</button>
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table">
                <thead><tr>
                    <th style="width:110px;">POI</th>
                    <th style="width:100px;">${rt('com_c_date')}</th><th style="width:120px;">${rt('c_etat')}</th>
                    <th>Exploitant</th><th style="width:110px;">${rt('c_aeronef')}</th>
                    <th style="width:120px;">Immat.</th><th style="width:80px;">Vol</th>
                    <th style="width:70px;text-align:center;">Items</th>
                    <th style="width:70px;text-align:center;">${rt('nav_ecarts')}</th>
                    <th style="width:110px;">Sort</th>
                    <th style="width:60px;text-align:center;">Retirer</th>
                </tr></thead>
                <tbody>
                    ${P.map((l, n) => `<tr ${l.hors_perimetre ? 'style="opacity:.55;"' : ''}>
                        <td>${l.poi_reference
                            ? `<strong class="ramp-code">${esc(l.poi_reference)}</strong>`
                            : '<span class="ramp-vide">—</span>'}</td>
                        <td>${esc(dateCourte(l.date))}</td>
                        <td>${esc(l.pays || '—')}${l.hors_perimetre
                            ? ' <span class="ramp-badge doublon">' + rt('hors_perimetre') + '</span>' : ''}</td>
                        <td><strong>${esc(l.exploitant || '—')}</strong></td>
                        <td>${esc(l.aeronef || '—')}</td>
                        <td>${esc(l.immatriculation || '—')}</td>
                        <td>${esc(l.vol || '—')}</td>
                        <td style="text-align:center;">${l.itemsInspectes || 0}</td>
                        <td style="text-align:center;">${(l.anomalies || []).length}</td>
                        <td>${badge(l.sort)}</td>
                        <td class="ramp-cell-actions">
                            <button class="btn btn-outline btn-sm ramp-btn-icone"
                                    onclick="rampRetirerLigneImport(${n})" title="Retirer" aria-label="Retirer">${icones().x}</button>
                        </td>
                    </tr>`).join('')}
                </tbody>
            </table>
        </div>
    </div>`;
}

export async function rampAnalyserClasseur(fichier: File | null | undefined): Promise<void> {
  if (!fichier) return;
  const fd = new FormData();
  fd.append('file', fichier);
  try {
    const r = await fetch(`${rampApiRacine()}/import/analyser`, {
      method: 'POST', credentials: 'same-origin', body: fd,
    });
    const d: unknown = await r.json();
    if (!r.ok) throw new Error(messageErreur(d as Parameters<typeof messageErreur>[0], r.status));
    rampEtat().importAnalyse = d as AnalyseImport;
    rampEtat().importPrevisu = (d as AnalyseImport).lignes || [];
    rampRenderPage();
  } catch (e) {
    rampToast(messageDe(e) || 'Classeur illisible', 'error');
  }
}

export function rampRetirerLigneImport(n: number): void {
  (rampEtat().importPrevisu as LigneImport[]).splice(n, 1);
  // Les totaux suivent la liste : retirer une ligne doit se voir en tête.
  const P = rampEtat().importPrevisu as LigneImport[];
  (rampEtat().importAnalyse as AnalyseImport).totaux = {
    nouvelles: P.filter((l) => l.sort === 'nouvelle').length,
    majs: P.filter((l) => l.sort === 'maj').length,
    doublons: P.filter((l) => l.sort === 'doublon').length,
    hors_perimetre: P.filter((l) => l.hors_perimetre).length,
  };
  rampRenderPage();
}

export function rampAnnulerImport(): void {
  rampEtat().importPrevisu = [];
  rampEtat().importAnalyse = null;
  rampRenderPage();
}

export async function rampConfirmerImport(): Promise<void> {
  const aImporter = (rampEtat().importPrevisu as LigneImport[])
    .filter((l) => l.sort !== 'doublon' && !l.hors_perimetre);
  if (!aImporter.length) { rampToast(rt('rien_a_importer'), 'error'); return; }
  try {
    const r = await rampApi('/inspections/import', {
      method: 'POST', body: JSON.stringify({ data: aImporter }),
    }) as { message?: string };
    rampEtat().importPrevisu = [];
    rampEtat().importAnalyse = null;
    // L'import fait, le volet se referme sur les états rafraîchis.
    rampFermerSlider();
    await rampRecharger();
    rampToast(r.message || rt('m_importation_effectuee'));
  } catch (e) {
    rampToast(messageDe(e) || rt('m_importation_impossible'), 'error');
  }
}

// Le modèle est servi par une adresse : on y navigue, et c'est le navigateur
// qui enregistre le fichier. Passer par une URL blob: ne marche pas ici — la
// politique de contenu du socle ne l'autorise pas.
export function rampTelechargerModele(): void {
  window.location.assign(`${rampApiRacine()}/import/modele`);
  rampToast(rt('import_modele_lance'));
}
