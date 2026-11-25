// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le
// générateur de tables des statistiques (ADR-003, 5.c — n° 5.f.147).
//
// Les champs du module d'un côté, la table en construction de l'autre ; les
// filtres et les totaux de l'export ; le classeur que le serveur compose.
// Converti à la lettre depuis `ramp-stats.js`.
import {
  type ChampTable, type ColonneTable, type EcartStat, type InspectionStat, arg, attr, esc, icones, messageDe, rampAfficherModal, rampApi, rampApiRacine, rampEtat,
  rampToast, rt,
} from './partage';

/** Un filtre de l'export : sa clé, son intitulé, la valeur qu'il lit. */
type FiltreGen<T> = [string, string, (o: T) => unknown];

// ══════════════════════════════════════
//  Générateur de tables
// ══════════════════════════════════════
// Les champs du module à gauche, la table en construction à droite. On glisse
// ce qu'on veut extraire ; un champ sans relation avec ceux déjà posés se
// signale en rouge et ne part pas à l'export.

export async function rampOuvrirGenerateur(): Promise<void> {
  if (!rampEtat().tableChamps) {
    try {
      const r = await rampApi('/tables/champs') as { champs?: ChampTable[]; liees?: Record<string, string[]> };
      rampEtat().tableChamps = r.champs || [];
      rampEtat().tableLiees = r.liees || {};
    } catch (e) { rampToast(messageDe(e) || 'Catalogue indisponible', 'error'); return; }
  }
  if (!(rampEtat().tableChamps || []).length) {
    rampToast(rt('gen_aucune_donnee'), 'error');
    return;
  }
  rampEtat().tableColonnes = rampEtat().tableColonnes || [];
  rampVoletGenerateur();
}

export const rampChampTable = (cle: string): ChampTable | undefined => (rampEtat().tableChamps || []).find((c) => c.cle === cle);

// Deux familles se joignent-elles ? Le catalogue le dit ; à défaut, une
// famille ne se joint qu'à elle-même.
export function rampFamillesCompatibles(a: string, b: string): boolean {
  const liees = rampEtat().tableLiees || {};
  return (liees[a] || [a]).includes(b);
}

// Un champ est en conflit s'il ne se joint pas à l'un de ceux déjà posés.
export function rampChampEnConflit(cle: string): boolean {
  const champ = rampChampTable(cle);
  if (!champ) return false;
  return (rampEtat().tableColonnes || []).some((c) => {
    if (c.cle === cle) return false;
    const autre = rampChampTable(c.cle);
    return autre && !rampFamillesCompatibles(champ.famille, autre.famille);
  });
}

export const RAMP_FAMILLES_TABLE = (): Record<string, string> => ({
  inspection: rt('gen_famille_inspection'), ecart: rt('gen_famille_ecart'),
  contact: rt('gen_famille_contact'),
});

// Les filtres de l'export : ils ne touchent pas aux écrans, ils bornent
// seulement les données que la table emportera.
export const RAMP_GEN_FILTRES = (): FiltreGen<InspectionStat>[] => [
  ['etat', rt('f_etats'), (i) => i.pays],
  ['annee', rt('f_annees'), (i) => String(i.date || '').slice(0, 4)],
  ['exploitant', rt('f_exploitants'), (i) => i.exploitant],
  ['aeronef', rt('f_aeronefs'), (i) => i.aeronef],
  ['immatriculation', rt('f_immat'), (i) => i.immatriculation],
  ['statut', rt('f_statuts'), (i) => i.status],
];
export const RAMP_GEN_FILTRES_ECART = (): FiltreGen<EcartStat>[] => [
  ['categorie', rt('f_categories'), (a) => a.categorie],
  ['action', rt('f_actions'), (a) => a.action],
];

export function rampGenBarreFiltres(): string {
  const F: Record<string, string> = rampEtat().tableFiltres || {};
  const inspections: InspectionStat[] = (rampEtat().data as { inspections?: InspectionStat[] }).inspections || [];
  const tri = (t: unknown[]): string[] => [...new Set(t.filter(Boolean).map(String))]
    .sort((a, b) => a.localeCompare(b, 'fr'));

  const liste = (cle: string, vide: string, valeurs: string[]): string => `
        <select class="ramp-select" onchange="rampGenFiltre(${arg(cle)}, this.value)">
            <option value="">${esc(vide)}</option>
            ${valeurs.map((v) => `<option value="${attr(v)}" ${
    String(F[cle] || '') === String(v) ? 'selected' : ''}>${esc(v)}</option>`).join('')}
        </select>`;

  const desInspections = RAMP_GEN_FILTRES().map(([cle, vide, valeurDe]) =>
    liste(cle, vide, tri(inspections.map(valeurDe)))).join('');
  const desEcarts = RAMP_GEN_FILTRES_ECART().map(([cle, vide, valeurDe]) =>
    liste(cle, vide, tri(inspections.flatMap((i) => (i.anomalies || []).map(valeurDe))))).join('');

  const poses = Object.entries(F).filter(([, v]) => v).length;
  // Le dernier filtre partage sa case avec le bouton de remise à zéro : la
  // barre tient ainsi sur deux rangs de quatre.
  const listes = `${desInspections}${desEcarts}`;
  const coupe = listes.lastIndexOf('<select');
  return `
    <div class="ramp-filtres ramp-gen-filtres">
        ${listes.slice(0, coupe)}
        <span class="ramp-gen-filtres-fin">
            ${listes.slice(coupe)}
            <button class="btn btn-outline btn-sm ramp-btn-icone"
                    title="${attr(rt('f_reinitialiser'))}${poses ? ` (${poses})` : ''}" aria-label="${attr(rt('f_reinitialiser'))}${poses ? ` (${poses})` : ''}"
                    onclick="rampGenFiltresReset()">${icones().reset}</button>
        </span>
    </div>`;
}

// Ce que la table totalise : la colonne de bout de ligne, les sous-totaux des
// groupes, la ligne finale.
export const RAMP_GEN_TOTAUX = (): [string, string][] => [
  ['colonnes', rt('gen_total_colonnes')],
  ['sousTotaux', rt('gen_sous_totaux')],
  ['general', rt('gen_total_general')],
];

export const rampGenTotaux = (): Record<string, boolean> => ({
  colonnes: true, sousTotaux: true, general: true, ...(rampEtat().tableTotaux || {}),
});

export function rampGenTotauxCases(): string {
  const T = rampGenTotaux();
  return `
    <div class="ramp-gen-totaux">
        <div class="ramp-card-titre">${rt('gen_totaux')}</div>
        <div class="ramp-gen-totaux-liste">
            ${RAMP_GEN_TOTAUX().map(([cle, lbl]) => `
            <label class="ramp-champ-case">
                <input type="checkbox" ${T[cle] ? 'checked' : ''}
                       onchange="rampGenTotal(${arg(cle)}, this.checked)">
                <span>${esc(lbl)}</span>
            </label>`).join('')}
        </div>
    </div>`;
}

export function rampGenTotal(cle: string, valeur: boolean): void {
  rampEtat().tableTotaux = { ...rampGenTotaux(), [cle]: valeur };
  rampVoletGenerateur();
}

export function rampGenFiltre(cle: string, valeur: string): void {
  rampEtat().tableFiltres = { ...(rampEtat().tableFiltres || {}), [cle]: valeur };
  rampVoletGenerateur();
}

export function rampGenFiltresReset(): void {
  rampEtat().tableFiltres = {};
  rampVoletGenerateur();
}

// Redessiner la modale ne doit pas renvoyer les listes en haut : on relève où
// elles étaient, et on les y remet une fois le contenu remplacé.
export const RAMP_GEN_ZONES = ['.ramp-modal-body', '.ramp-gen-source', '.ramp-gen-cible'];

export function rampGenDefilements(): number[] | null {
  const racine = document.getElementById('rampModalRoot');
  if (!racine) return null;
  return RAMP_GEN_ZONES.map((sel) => {
    const el = racine.querySelector(sel);
    return el ? el.scrollTop : 0;
  });
}

export function rampGenRestaurer(positions: number[] | null): void {
  if (!positions) return;
  const racine = document.getElementById('rampModalRoot');
  if (!racine) return;
  RAMP_GEN_ZONES.forEach((sel, i) => {
    const el = racine.querySelector(sel);
    if (el) el.scrollTop = positions[i] || 0;
  });
}

export function rampVoletGenerateur(): void {
  const defilements = rampGenDefilements();
  const champs = rampEtat().tableChamps || [];
  const poses = rampEtat().tableColonnes || [];
  const conflits = poses.filter((c) => rampChampEnConflit(c.cle)).length;

  const parFamille: Record<string, ChampTable[]> = {};
  champs.forEach((c) => {
    if (!parFamille[c.famille]) parFamille[c.famille] = [];
    (parFamille[c.famille] as ChampTable[]).push(c);
  });

  const disponibles = Object.entries(parFamille).map(([famille, liste]) => `
        <div class="ramp-gen-famille">
            <div class="ramp-gen-famille-titre">${esc(RAMP_FAMILLES_TABLE()[famille] || famille)}</div>
            ${liste.map((c) => `
            <div class="ramp-gen-champ${poses.some((p) => p.cle === c.cle) ? ' pose' : ''}"
                 draggable="true" data-cle="${attr(c.cle)}"
                 ondragstart="rampGenDragStart(event, ${arg(c.cle)})"
                 ondblclick="rampGenAjouter(${arg(c.cle)})"
                 title="${rt('glisser_droite')}">
                <span>${esc(c.label)}</span>
                <i>${c.type === 'nombre' ? '123' : 'abc'}</i>
            </div>`).join('')}
        </div>`).join('');

  const choisies = poses.length ? poses.map((c, i) => {
    const def: Partial<ChampTable> = rampChampTable(c.cle) || {};
    const conflit = rampChampEnConflit(c.cle);
    const role = c.role || 'donnee';
    return `
        <div class="ramp-gen-pose${conflit ? ' conflit' : ''}" draggable="true"
             ondragstart="rampGenOrdreDebut(event, ${i})"
             ondragover="event.preventDefault();"
             ondrop="rampGenOrdreDepose(event, ${i})"
             title="${attr(rt('gen_ordre'))}">
            <span class="ramp-gen-poignee">⋮⋮</span>
            <span class="ramp-gen-pose-nom" title="${conflit
                ? 'Sans relation avec les autres données choisies' : ''}">
                ${esc(def.label || c.cle)}
                ${conflit ? `<b>${rt('gen_sans_relation')}</b>` : ''}
            </span>
            <span class="ramp-bascule">
                <button type="button" class="${role === 'regroupement' ? 'actif' : ''}"
                        title="${rt('grouper_lignes')}"
                        onclick="rampGenRole(${i}, 'regroupement')">${rt('gen_regrouper')}</button>
                <button type="button" class="${role === 'croisement' ? 'actif' : ''}"
                        title="${rt('croiser_colonnes')}"
                        onclick="rampGenRole(${i}, 'croisement')">${rt('gen_croiser')}</button>
                <button type="button" class="${role === 'donnee' ? 'actif' : ''}"
                        title="${rt('donnee_cellules')}"
                        onclick="rampGenRole(${i}, 'donnee')">${rt('gen_donnee')}</button>
            </span>
            ${role === 'donnee' ? `<span class="ramp-bascule">
                <button type="button" class="${c.mode === 'somme' ? '' : 'actif'}"
                        onclick="rampGenMode(${i}, 'valeurs')">${rt('gen_valeurs')}</button>
                <button type="button" class="${c.mode === 'somme' ? 'actif' : ''}"
                        onclick="rampGenMode(${i}, 'somme')"
                        title="${def.type === 'nombre' ? 'Somme des valeurs' : 'Nombre d’occurrences'}">
                    ${def.type === 'nombre' ? rt('gen_somme') : rt('gen_nombre')}</button>
            </span>` : ''}
            <button class="btn btn-outline btn-sm ramp-btn-icone" title="Retirer" aria-label="Retirer"
                    onclick="rampGenRetirer(${i})">${icones().x}</button>
        </div>`;
  }).join('') : `<p class="ramp-gen-vide">${rt('gen_glisser')}</p>`;

  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal ramp-modal-large" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="display:flex;">${icones().list}</span>
                <span style="flex:1;">${rt('gen_titre')}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone"
                        onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                ${rampGenBarreFiltres()}
                <div class="ramp-gen">
                    <div class="ramp-gen-source">
                        <div class="ramp-card-titre">${rt('gen_disponibles')}</div>
                        ${disponibles}
                    </div>
                    <div>
                        <div class="ramp-gen-cible" ondragover="event.preventDefault();"
                             ondrop="rampGenDrop(event)">
                            <div class="ramp-card-titre">
                                <span>${rt('gen_cible')}</span>
                                <span class="ramp-sous-titre">${rt('gen_donnees', poses.length)}${
    conflits ? ` · ${conflits} ${rt('gen_sans_relation')}` : ''}</span>
                            </div>
                            ${choisies}
                        </div>
                        ${rampGenTotauxCases()}
                    </div>
                </div>
            </div>
            <div class="ramp-modal-footer ramp-gen-bas">
                <span class="ramp-sous-titre">${
    poses.some((c) => c.role === 'regroupement' || c.role === 'croisement')
        ? 'Tableau croisé : lignes regroupées, colonnes croisées.'
        : 'Table à plat : marquez un champ « Regrouper » pour croiser.'}</span>
                <span id="rampGenLien"></span>
                <span style="flex:1;"></span>
                ${poses.length ? `<button class="btn btn-outline btn-sm" onclick="rampGenVider()">
                    ${icones().reset} ${rt('gen_vider')}</button>` : ''}
                <button class="btn btn-primary btn-sm" ${poses.length && !conflits ? '' : 'disabled'}
                        onclick="rampGenExporter()">
                    ${icones().download} ${rt('gen_exporter')}</button>
            </div>
        </div>
    </div>`);
  rampGenRestaurer(defilements);
}

export function rampGenDragStart(ev: DragEvent, cle: string): void {
  (ev.dataTransfer as DataTransfer).setData('text/plain', cle);
  (ev.dataTransfer as DataTransfer).effectAllowed = 'copy';
}

export function rampGenDrop(ev: DragEvent): void {
  ev.preventDefault();
  const cle = (ev.dataTransfer as DataTransfer).getData('text/plain');
  if (cle) rampGenAjouter(cle);
}

export function rampGenAjouter(cle: string): void {
  const champ = rampChampTable(cle);
  if (!champ) return;
  const poses = rampEtat().tableColonnes || [];
  if (poses.some((c) => c.cle === cle)) { rampToast(rt('m_deja_choisie')); return; }
  // Un compteur ou une mesure part en somme ; le reste en valeurs.
  // Un compteur arrive en donnée sommée ; le reste regroupe par défaut.
  const mesure = /compte|nb_|items/.test(cle) || champ.type === 'nombre';
  rampEtat().tableColonnes = [...poses, {
    cle,
    role: mesure ? 'donnee' : 'regroupement',
    mode: mesure ? 'somme' : 'valeurs',
  }];
  rampVoletGenerateur();
}

export function rampGenRetirer(i: number): void {
  rampEtat().tableColonnes = (rampEtat().tableColonnes || []).filter((_, k) => k !== i);
  rampVoletGenerateur();
}

export function rampGenMode(i: number, mode: string): void {
  rampEtat().tableColonnes = (rampEtat().tableColonnes || [])
    .map((c, k) => (k === i ? { ...c, mode } : c));
  rampVoletGenerateur();
}

// Le rôle d'un champ : il regroupe, il croise, ou c'est la donnée observée.
// Ordre des colonnes : il commande la table, on le change en glissant.
export function rampGenOrdreDebut(ev: DragEvent, i: number): void {
  (ev.dataTransfer as DataTransfer).setData('application/x-ramp-ordre', String(i));
  (ev.dataTransfer as DataTransfer).effectAllowed = 'move';
  ev.stopPropagation();
}

export function rampGenOrdreDepose(ev: DragEvent, cible: number): void {
  const brut = (ev.dataTransfer as DataTransfer).getData('application/x-ramp-ordre');
  if (brut === '') return;
  ev.preventDefault();
  ev.stopPropagation();
  const depart = Number(brut);
  const liste = [...(rampEtat().tableColonnes || [])];
  if (Number.isNaN(depart) || depart === cible || !liste[depart]) return;
  const [deplace] = liste.splice(depart, 1);
  liste.splice(cible, 0, deplace as ColonneTable);
  rampEtat().tableColonnes = liste;
  rampVoletGenerateur();
}

export function rampGenRole(i: number, role: string): void {
  rampEtat().tableColonnes = (rampEtat().tableColonnes || [])
    .map((c, k) => (k === i ? { ...c, role } : c));
  rampVoletGenerateur();
}

export function rampGenVider(): void { rampEtat().tableColonnes = []; rampVoletGenerateur(); }

export function rampGenExporter(): void {
  const colonnes = (rampEtat().tableColonnes || []);
  if (!colonnes.length) { rampToast(rt('m_aucune_donnee_choisie'), 'error'); return; }
  if (colonnes.some((c) => rampChampEnConflit(c.cle))) {
    rampToast(rt('gen_retirer_conflits'), 'error');
    return;
  }
  rampTelechargerTable(colonnes);
}

// L'export de la table : le fichier part, et un lien de secours reste dans la
// modale — utile quand le navigateur refuse un téléchargement lancé depuis un
// cadre.
export async function rampTelechargerTable(colonnes: ColonneTable[]): Promise<void> {
  try {
    // Le serveur prépare le classeur et rend une adresse : on y navigue,
    // et c'est le navigateur qui enregistre le fichier. Pas de blob, donc
    // rien qu'un navigateur puisse refuser.
    const r = await rampApi('/tables/export-xlsx', {
      method: 'POST',
      body: JSON.stringify({
        colonnes, filtres: rampEtat().tableFiltres || {},
        totaux: rampGenTotaux(), differe: true,
      }),
    }) as { url?: string; jeton?: string; lignes?: number };
    const url = r.url || `${rampApiRacine()}/tables/fichier/${r.jeton}`;
    const zone = document.getElementById('rampGenLien');
    if (zone) {
      zone.innerHTML = `<a class="btn btn-outline btn-sm" href="${attr(url)}"
                    download="table_ramp.xlsx">
                ${icones().download} ${rt('gen_telecharger', r.lignes)}</a>`;
    }
    window.location.assign(url);
    rampToast(rt('gen_export_lance'));
  } catch (e) { rampToast(messageDe(e) || rt('gen_export_impossible'), 'error'); }
}
