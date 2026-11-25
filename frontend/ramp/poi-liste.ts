// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : la liste des fiches POI : la fiche vide, le
// contexte d'ouverture, le chargement, les filtres, les cartes et les lignes (ADR-003, 5.c — n° 5.f.149).
// Converti à la lettre depuis `ramp-poi.js`.
import {
  arg, attr, esc, estAdmin, icones, jourCourant, kpiCarte, kpiGroupe, memoriserDefilement,
  messageDe, norm, rampApi, rampEtat, rampRenderPage, rampToast, rt,
} from './partage';
import type { ContextePoi, FicheEnCours, LignePoi } from './etat';

export const RAMP_POI_VIDE = (): FicheEnCours => ({
  equipe: [],
  entete: {
    date: jourCourant(),
    heure_debut: '', heure_fin: '', place: '', etat_inspection: '', autorite: '',
    exploitant: '', aoc: '', type_inspection: 'SAFA', type_exploitation: '',
    etat_exploitant: '', route_depuis: '', vol_depuis: '', route_vers: '', vol_vers: '',
    affreteur: '', etat_affreteur: '', aeronef: '', immatriculation: '',
    numero_construction: '', etat_licences: '', etat_licences_2: '', configuration: '',
  },
  items: {}, classe_action: '', statut_suivi: '',
  inspecteurs: '', commentaires_pic: '', informations: '',
});

// ── Chargement ──

export async function rampChargerPoi(): Promise<void> {
  const S = rampEtat().poi;
  S.chargement = true;
  S.demande = true;
  try {
    // Le contexte ne se charge qu'une fois : c'est le paramétrage, il ne
    // bouge pas pendant qu'on remplit une fiche.
    if (!S.contexte) S.contexte = await rampApi('/poi/contexte') as ContextePoi | null;
    const r = await rampApi('/poi') as { poi?: LignePoi[]; peut_saisir?: unknown };
    S.liste = r.poi || [];
    S.peutSaisir = !!r.peut_saisir;
  } catch (e) {
    rampToast(messageDe(e) || rt('m_chargement_impossible'), 'error');
  } finally {
    S.chargement = false;
  }
  rampRenderPage();
}

export const rampPoiCtx = (): ContextePoi => rampEtat().poi.contexte || {
  groupes: [], items: [], categories: [], actions: [], statuts: [], exploitants: [],
  standards: [], types_exploitation: [], types_inspection: [], configurations: [],
  etats_inspection: [], pays: [], aeroports: [], aeronefs: [],
};

// ══════════════════════════════════════
//  Liste des fiches
// ══════════════════════════════════════

export function rampPoiFiltrer(): LignePoi[] { return rampPoiFiltrerAvec(rampEtat().poi.filtres); }

export function rampPoiFiltrerAvec(criteres: Record<string, string> | null | undefined): LignePoi[] {
  const F = criteres || {};
  const q = norm(F.recherche || '');
  return rampEtat().poi.liste.filter((p) => {
    const e = p.entete || {};
    return (!F.statut || p.statut === F.statut)
      && (!F.etat || e.etat_inspection === F.etat)
      && (!q || norm(`${p.reference} ${e.exploitant} ${e.immatriculation} ${e.aeronef} ${e.place} ${e.etat_inspection} ${p.inspecteurs}`).includes(q));
  });
}

// Les deux listes se répondent : un État ne propose que les statuts qu'il
// porte, un statut que les États où il se rencontre. La valeur choisie reste
// toujours proposée, pour pouvoir la lever.
export function rampPoiFacette(cle: string, valeurDe: (p: LignePoi) => string | undefined): string[] {
  const F = rampEtat().poi.filtres;
  // Comme ailleurs dans le module, l'État choisi ne retranche rien aux
  // autres listes.
  const jeu = rampPoiFiltrerAvec({ ...F, [cle]: '', etat: '' });
  const v = new Set<string>();
  jeu.forEach((p) => { const x = valeurDe(p); if (x) v.add(x); });
  if (F[cle]) v.add(F[cle]);
  return [...v];
}

export function rampPoiSetFiltre(cle: string, valeur: string): void {
  rampEtat().poi.filtres[cle] = valeur;
  // Choisir dans une liste rejoue aussi les autres : elles ne doivent plus
  // proposer ce que le nouveau critère écarte. La frappe de recherche, elle,
  // ne redessine que les lignes — sinon le curseur serait perdu.
  rampRenderPage();
}

export function rampPoiChercher(valeur: string): void {
  rampEtat().poi.filtres.recherche = valeur;
  rampPoiRedessiner();
}

export function rampPoiReset(): void {
  rampEtat().poi.filtres = { statut: '', etat: '', recherche: '' };
  const champ = document.querySelector<HTMLInputElement>('#rampPoiFiltres .ramp-recherche-boite input');
  if (champ) champ.value = '';
  rampPoiRedessiner();
}

export function rampPoiRedessiner(): void {
  const zone = document.getElementById('rampPoiZone');
  if (!zone) { rampRenderPage(); return; }
  const rendreDefilement = memoriserDefilement();
  zone.innerHTML = rampPoiLignes();
  rendreDefilement();
}

export function rampPoiLignes(): string {
  const S = rampEtat().poi;
  if (S.chargement && !S.liste.length) {
    return '<div class="ramp-card"><p class="ramp-table-vide">' + rt('chargement_fiches') + '</p></div>';
  }
  const liste = rampPoiFiltrer();
  const brouillons = liste.filter((p) => p.statut === 'brouillon').length;

  const ligne = (p: LignePoi): string => {
    const e = p.entete || {};
    const valide = p.statut === 'validee';
    return `<tr class="ramp-depliant" onclick="rampOuvrirPoi(${arg(p.id)})">
            <td><strong class="ramp-code">${esc(p.reference)}</strong></td>
            <td>${esc(e.date || '—')}</td>
            <td>${esc(e.etat_inspection || '—')}<div class="ramp-desc">${esc(e.place || '')}</div></td>
            <td>${esc(e.exploitant || '—')}</td>
            <td>${esc(e.aeronef || '—')}<div class="ramp-desc">${esc(e.immatriculation || '')}</div></td>
            <td style="text-align:center;">${p.controles}</td>
            <td style="text-align:center;">
                ${p.ecarts ? `<span class="ramp-badge alerte">${p.ecarts}</span>` : '0'}
            </td>
            <td><span class="ramp-badge ${valide ? 'actif' : 'attente'}">
                ${p.transmis_le ? 'Transmise' : (valide ? 'Validée'
                    : (p.statut === 'soumis' ? 'Soumise' : 'Brouillon'))}</span>
                ${p.pieces ? `<div class="ramp-desc">${p.pieces} pièce${p.pieces > 1 ? 's' : ''}</div>` : ''}</td>
            <td class="ramp-cell-actions">
                <button class="btn btn-outline btn-sm ramp-btn-icone" title="${valide ? 'Consulter' : 'Poursuivre la saisie'}" aria-label="${valide ? 'Consulter' : 'Poursuivre la saisie'}"
                        onclick="event.stopPropagation();rampOuvrirPoi(${arg(p.id)})">
                    ${valide ? icones().eye : icones().edit}</button>
                ${(!valide && rampEtat().poi.peutSaisir) || estAdmin()
                    ? `<button class="btn btn-outline btn-sm ramp-btn-icone" style="color:#dc2626;border-color:#dc2626;"
                               onclick="event.stopPropagation();rampSupprimerPoi(${arg(p.id)})" title="${rt('supprimer')}" aria-label="${rt('supprimer')}">
                           ${icones().delete}</button>` : ''}
            </td>
        </tr>`;
  };

  const corps = liste.length
    ? liste.map(ligne).join('')
    : `<tr><td colspan="9" class="ramp-table-vide">${rt('poi_aucune_fiche')}</td></tr>`;

  return `
    <div class="ramp-actions-bar">
        <!-- À la place du compteur : ce que cette page recense, et ce qu'elle
             laisse de côté. -->
        <span class="ramp-sous-titre ramp-poi-portee">${rt('poi_note')}</span>
        <span style="flex:1;"></span>
        ${rampEtat().poi.peutSaisir
            ? `<button class="btn btn-primary btn-sm" onclick="rampNouveauPoi()">
                   ${icones().add} ${rt('ajouter_inspection')}</button>` : ''}
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table">
                <thead><tr>
                    <th style="width:100px;">${rt('poi_reference')}</th>
                    <th style="width:110px;">${rt('c_date')}</th>
                    <th>${rt('poi_etat_lieu')}</th>
                    <th>${rt('c_exploitant')}</th>
                    <th>${rt('c_aeronef')}</th>
                    <th style="width:80px;text-align:center;">${rt('c_items')}</th>
                    <th style="width:80px;text-align:center;">${rt('c_ecarts')}</th>
                    <th style="width:100px;">${rt('c_statut')}</th>
                    <th style="width:100px;text-align:center;">${rt('c_actions')}</th>
                </tr></thead>
                <tbody>${corps}</tbody>
            </table>
        </div>
    </div>`;
}

// Les indicateurs de la page : ce que les fiches portent, du brouillon à la
// validation. Mêmes cartes que les écrans de liste, sur un seul rang.
export function rampCartesPoi(): string {
  const liste = rampPoiFiltrer();
  const par = (statut: string): number => liste.filter((p) => p.statut === statut).length;
  const brouillons = par('brouillon');
  const soumises = par('soumis');
  const validees = par('validee');
  const ecarts = liste.reduce((n, p) => n + Object.values(p.items || {})
    .filter((v) => v && v.ecart && v.ecart.categorie).length, 0);
  const items = liste.reduce((n, p) => n + Object.values(p.items || {})
    .filter((v) => v && v.controle).length, 0);
  const partValidees = liste.length ? Math.round((validees / liste.length) * 100) : 0;

  return `<div class="oasis-kpi-groupes ramp-kpi-ligne">${kpiGroupe('', [
        kpiCarte({
            titre: rt('poi_kpi_fiches'), couleur: '#1d4ed8',
            valeur: liste.length,
            precision: rt('poi_kpi_soumises', soumises),
            figure: { type: 'barres', valeurs: [brouillons, soumises, validees] },
        }),
        kpiCarte({
            titre: rt('poi_kpi_brouillons'), couleur: '#f59e0b',
            valeur: brouillons,
            precision: rt('poi_kpi_en_cours'),
            figure: { type: 'jauge', pct: liste.length ? Math.round((brouillons / liste.length) * 100) : 0 },
        }),
        kpiCarte({
            titre: rt('poi_kpi_validees'), couleur: '#16a34a',
            valeur: `${partValidees} %`,
            precision: `${validees} ${rt('kpi_sur')} ${liste.length}`,
            figure: { type: 'cloture', pct: partValidees },
        }),
        kpiCarte({
            titre: rt('poi_kpi_ecarts'), couleur: '#dc2626', alerte: !!ecarts,
            valeur: ecarts,
            precision: `${items} ${rt('kpi_items').toLowerCase()}`,
            figure: { type: 'echelle', position: items ? Math.min(100, Math.round((ecarts / items) * 300)) : 0,
                min: rt('kpi_faible'), max: rt('kpi_eleve') },
        }),
    ])}</div>`;
}

export function rampRenderPoi(): string {
  const F = rampEtat().poi.filtres;
  const ctx = rampPoiCtx();
  const opt = (v: string, l: unknown, cur: unknown): string => `<option value="${attr(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
  return `
    <div class="ramp-page-header">
        <h2>${rt('poi_titre')}</h2>
        <button class="btn btn-primary btn-sm" onclick="rampNavigateTo('etats')">
            ${icones().back} ${rt('poi_retour')}</button>
    </div>
    ${rampCartesPoi()}
    <div class="ramp-filtres" id="rampPoiFiltres">
        <select class="ramp-select" onchange="rampPoiSetFiltre('statut', this.value)">
            ${opt('', rt('poi_statuts_tous'), F.statut)}
            ${rampPoiFacette('statut', (p) => p.statut)
                .sort()
                .map((st) => opt(st, { brouillon: rt('poi_brouillons'), soumis: rt('poi_soumises'),
                    validee: rt('poi_validees') }[st] || st, F.statut)).join('')}
        </select>
        <select class="ramp-select" onchange="rampPoiSetFiltre('etat', this.value)">
            ${opt('', rt('poi_etats_tous'), F.etat)}
            ${rampPoiFacette('etat', (p) => (p.entete || {}).etat_inspection)
                .sort((a, b) => a.localeCompare(b, 'fr'))
                .map((e) => opt(e, e, F.etat)).join('')}
        </select>
        <div class="ramp-recherche-boite">
            <input type="text" placeholder="Rechercher…" value="${attr(F.recherche)}"
                   oninput="rampPoiChercher(this.value)">
        </div>
        <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampPoiReset()"
                title="${rt('f_reinitialiser')}" aria-label="${rt('f_reinitialiser')}">${icones().reset}</button>
    </div>
    <div id="rampPoiZone">${rampPoiLignes()}</div>`;
}
