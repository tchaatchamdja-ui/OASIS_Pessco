// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le sélecteur d'aéronef de la fiche POI :
// la désignation OACI cherchée dans la nomenclature, et choisie (ADR-003, 5.c — n° 5.f.149).
// Converti à la lettre depuis `ramp-poi-actions.js`.
import {
  arg, attr, esc, icones, messageDe, rampAfficherModal, rampApi, rampEtat, rampFermerModal,
  rampToast, rt,
} from './partage';
import type { Aeronef, EntetePoi, FicheEnCours, PageAeronefs, SelecteurAeronef } from './etat';
import {
  rampPoiBande,
} from './poi-entete';
import {
  rampPoiRedessinerEntete,
} from './poi-fiche';

// ══════════════════════════════════════
//  Sélecteur d'aéronef
// ══════════════════════════════════════
// Le champ « Type d'aéronef » attend une désignation OACI, que l'inspecteur ne
// connaît pas toujours de mémoire. Ce volet interroge la nomenclature des
// paramètres — désignation, modèle-variante, constructeur — et rend le code.

export async function rampOuvrirSelecteurAeronef(): Promise<void> {
  rampEtat().selecteurAeronef = { recherche: '', resultat: null, chargement: true };
  rampAfficherModal(rampSelecteurAeronefHtml());
  await rampChercherAeronefPoi('');
}

let RAMP_SELECTEUR_MINUTEUR: ReturnType<typeof setTimeout> | null = null;

export async function rampChercherAeronefPoi(valeur: string): Promise<void> {
  const S = rampEtat().selecteurAeronef as SelecteurAeronef;
  S.recherche = valeur;
  clearTimeout(RAMP_SELECTEUR_MINUTEUR as ReturnType<typeof setTimeout>);
  RAMP_SELECTEUR_MINUTEUR = setTimeout(async () => {
    S.chargement = true;
    try {
      const q = new URLSearchParams({ page: '1' });
      if (valeur) q.set('q', valeur);
      S.resultat = await rampApi(`/aeronefs?${q.toString()}`) as PageAeronefs | null;
    } catch (e) {
      rampToast(messageDe(e) || 'Nomenclature indisponible', 'error');
    } finally {
      S.chargement = false;
    }
    const zone = document.getElementById('rampSelAeronefCorps');
    if (zone) zone.innerHTML = rampSelecteurAeronefLignes();
  }, valeur ? 250 : 0);
}

export function rampSelecteurAeronefLignes(): string {
  const S = rampEtat().selecteurAeronef || {};
  if (S.chargement && !S.resultat) return '<p class="ramp-table-vide">Chargement…</p>';
  const r = S.resultat || { lignes: [], total: 0 } as Partial<PageAeronefs> & { lignes: Aeronef[] };
  if (!r.lignes.length) return `<p class="ramp-table-vide">${rt('aucun_aeronef')}</p>`;
  // Les lignes arrivent triées par désignation : on affiche le code une fois,
  // suivi de ses variantes, comme à l'écran des paramètres.
  return `
    <p class="ramp-sous-titre">${r.total} aéronef${(r.total as number) > 1 ? 's' : ''} ·
        ${r.total_designations} désignation${(r.total_designations as number) > 1 ? 's' : ''}${
        (r.pages as number) > 1 ? ' · affinez la recherche pour réduire la liste' : ''}</p>
    <div class="ramp-table-wrap" style="max-height:46vh;">
        <table class="ramp-table">
            <thead><tr>
                <th style="width:90px;">Code</th>
                <th>${rt('stats_modele')}</th>
                <th style="width:24%;">Constructeur</th>
                <th style="width:90px;text-align:center;">Choisir</th>
            </tr></thead>
            <tbody>${r.lignes.map((a) => `<tr class="ramp-depliant"
                    onclick="rampChoisirAeronef(${arg(a.designation)})">
                <td><strong class="ramp-code">${esc(a.designation)}</strong></td>
                <td>${esc(a.modele)}</td>
                <td class="ramp-desc">${esc(a.constructeur || '—')}</td>
                <td style="text-align:center;">
                    <button class="btn btn-outline btn-sm ramp-btn-icone" title="${rt('retenir_code')}" aria-label="${rt('retenir_code')}"
                            onclick="event.stopPropagation();rampChoisirAeronef(${arg(a.designation)})">
                        ${icones().check}</button>
                </td>
            </tr>`).join('')}</tbody>
        </table>
    </div>`;
}

export function rampSelecteurAeronefHtml(): string {
  return `
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal ramp-modal-aeronef" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${rt('choisir_type_aeronef')}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <div class="ramp-recherche-boite" style="margin-bottom:.6rem;">
                    ${icones().search}
                    <input type="text" placeholder="${rt('recherche_aeronef')}"
                           oninput="rampChercherAeronefPoi(this.value)">
                </div>
                <div id="rampSelAeronefCorps">${rampSelecteurAeronefLignes()}</div>
            </div>
        </div>
    </div>`;
}

export function rampChoisirAeronef(designation: string): void {
  ((rampEtat().poiEnCours as FicheEnCours).entete as EntetePoi).aeronef = designation;
  rampFermerModal();
  rampPoiRedessinerEntete();
  const bande = document.querySelector('.ramp-poi-bande');
  if (bande) bande.outerHTML = rampPoiBande();
}
