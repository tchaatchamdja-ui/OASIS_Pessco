// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les exports, le volet et la modale —
// mécanique partagée —, et les volets « Statistiques » et « Importation » (ADR-003, 5.c — n° 5.f.150).
// Converti à la lettre depuis `ramp-apercu.js`.
import {
  rampRenderImportation, rampRenderStatistiques, rt, telecharger,
} from './partage';
import {
  rampRenderPage,
} from './app-coquille';
import {
  RAMP_STATE,
} from './app-etat';
import {
  RAMP_ICONS, rampApi,
} from './app-socle';

// ══════════════════════════════════════
//  Exports Excel
// ══════════════════════════════════════
// RAMP composait ses classeurs dans le navigateur, en chargeant SheetJS depuis
// un CDN. OASIS ne charge rien depuis l'extérieur : le serveur les compose, et
// les filtres affichés lui sont repostés — c'est ce que l'agent regarde qu'il
// exporte, pas la base entière.

export const rampExporterInspections = (): Promise<void> => telecharger('/inspections/export-xlsx',
  { filtres: RAMP_STATE.filtres }, 'inspections_ramp.xlsx');

export const rampExporterEcarts = (): Promise<void> => telecharger('/ecarts/export-xlsx',
  { filtres: RAMP_STATE.filtres }, 'ecarts_ramp.xlsx');

// ══════════════════════════════════════
//  Volet et modale — mécanique partagée
// ══════════════════════════════════════

export function rampAfficherSlider(html: string, taille?: string): void {
  const el = document.getElementById('rampSlider');
  if (!el) return;
  el.innerHTML = html;
  el.classList.toggle('tiers', taille === 'tiers');
  el.classList.toggle('moitie', taille === 'moitie');
  el.classList.toggle('deux-tiers', taille === 'deux-tiers');
  el.classList.toggle('max', taille === 'max' || taille === 'max-gauche');
  el.classList.toggle('gauche', taille === 'max-gauche');
  el.classList.add('open');
  // Le volet plein écran remplace la page : l'assombrir derrière lui n'aurait
  // pas de sens, il n'y a plus rien à voir dessous.
  document.getElementById('rampSliderOverlay')?.classList.toggle('open',
    taille !== 'max' && taille !== 'max-gauche');
  // Il masque du même coup la barre inférieure de l'application : elle le
  // suit, pour qu'on la retrouve jusque dans le formulaire d'inspection.
  if (taille === 'max' || taille === 'max-gauche') rampPiedVolet(el);
}

// La mention de bas de page, reprise telle qu'elle est posée sur la page par le
// socle — traduction et millésime compris.
export function rampPiedVolet(el: HTMLElement): void {
  const pied = document.querySelector('.app-content > .oasis-module-footer');
  if (!pied || el.querySelector('.oasis-module-footer')) return;
  const f = document.createElement('footer');
  f.className = 'oasis-module-footer';
  f.textContent = pied.textContent;
  el.appendChild(f);
}

export function rampFermerSlider(): void {
  RAMP_STATE.depotEnCours = null;
  RAMP_STATE.voletRejouer = null;
  const el = document.getElementById('rampSlider');
  // Entré par la gauche, il ressort par la droite : la barre de menu reste
  // dégagée pendant le glissement.
  if (el?.classList.contains('gauche')) el.classList.add('sortie-droite');
  el?.classList.remove('open');
  document.getElementById('rampSliderOverlay')?.classList.remove('open');
  // Le volet des statistiques porte un grand tableau : le laisser en place
  // une fois refermé garderait des milliers de nœuds vivants, atteignables
  // par la navigation au clavier et par les lecteurs d'écran. On le vide,
  // mais après le glissement — sinon il disparaîtrait d'un coup.
  // L'écran qui réapparaît doit être là : tant que le volet était ouvert, la
  // page sous lui n'était plus rendue (un changement de langue, par exemple,
  // la laissait vide).
  rampRenderPage();
  if (!el) return;
  setTimeout(() => {
    if (el.classList.contains('open')) return;
    el.innerHTML = '';
    el.classList.remove('sortie-droite');
  }, 350);
}

// ══════════════════════════════════════
//  Volet « Statistiques »
// ══════════════════════════════════════
// Ouvert par le bouton du tableau de bord. Le bouton de sortie précède
// l'intitulé, il n'y a pas de croix : on quitte le volet par où l'on est entré.
// Filtres, blocs repliés et lignes dépliées vivent dans l'état du module :
// rejouer le volet le retrouve tel qu'on l'a laissé.

export async function rampChargerCorrespondancesAeronefs(): Promise<void> {
  if (RAMP_STATE.aeronefsCorrespondances) return;
  try {
    const r = await rampApi('/aeronefs/correspondances') as { correspondances?: Record<string, string> };
    RAMP_STATE.aeronefsCorrespondances = r.correspondances || {};
    if (RAMP_STATE.statsAeronefMode === 'designation') rampRenderPage();
  } catch (e) { RAMP_STATE.aeronefsCorrespondances = {}; }
}

export function rampOuvrirStatistiques(): void {
  rampAfficherSlider(`
        <div class="ramp-slider-header">
            <button class="btn btn-outline btn-sm ramp-slider-retour" onclick="rampFermerSlider()">
                ${RAMP_ICONS.back} ${rt('retour')}
            </button>
            <span style="display:flex;">${RAMP_ICONS.chart}</span>
            <span class="ramp-slider-titre">${rt('stats_titre')}</span>
        </div>
        <div class="ramp-slider-body">${rampRenderStatistiques()}</div>`, 'max');
  RAMP_STATE.voletRejouer = rampOuvrirStatistiques;
  // La table des désignations sert au graphique des aéronefs ; elle se charge
  // une fois, en arrière-plan.
  rampChargerCorrespondancesAeronefs();
}

// L'importation s'ouvre en volet depuis les États : elle sort de la gauche,
// du côté d'où venait son entrée de menu.
export function rampOuvrirImportation(): void {
  rampAfficherSlider(`
        <div class="ramp-slider-header">
            <button class="btn btn-outline btn-sm ramp-slider-retour" onclick="rampFermerSlider()">
                ${RAMP_ICONS.back} ${rt('retour')}
            </button>
            <span style="display:flex;">${RAMP_ICONS.upload}</span>
            <span class="ramp-slider-titre">${rt('importer_inspections')}</span>
        </div>
        <div class="ramp-slider-body">${rampRenderImportation()}</div>`, 'max-gauche');
  RAMP_STATE.voletRejouer = rampOuvrirImportation;
}

export function rampAfficherModal(html: string): void {
  const el = document.getElementById('rampModalRoot');
  if (el) el.innerHTML = html;
}

export function rampFermerModal(): void {
  RAMP_STATE.paramEnCours = null;
  RAMP_STATE.contactEnCours = null;
  RAMP_STATE.depotEnCours = null;
  const el = document.getElementById('rampModalRoot');
  if (el) el.innerHTML = '';
}
