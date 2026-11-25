// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le socle de la coquille : requêtes, échappement,
// icônes, menus, droits, dates, paramètres et chargement des données (ADR-003, 5.c — n° 5.f.150).
// Converti à la lettre depuis `ramp-app.js`.
import type { DonneesRamp, EntreeNav, InspectionRamp, ParametreRamp, ParametresRamp } from './etat';
import {
  echapper, jourCourant, requeteJson,
} from './partage';
import {
  rampRenderPage,
} from './app-coquille';
import {
  RAMP_API, RAMP_STATE,
} from './app-etat';

// ══════════════════════════════════════
//  Requêtes
// ══════════════════════════════════════

// Le client vient du socle (oasis-commun.js), comme celui des Mesures.
export function rampApi(chemin: string, options?: RequestInit): Promise<unknown> { return requeteJson(RAMP_API + chemin, options); }

// ══════════════════════════════════════
//  Échappement
// ══════════════════════════════════════
// `_rEsc` protège le texte ; `_rAttr` protège une valeur d'attribut, où un
// guillemet refermerait l'attribut. Les données viennent d'un classeur Excel
// dont personne ne maîtrise le contenu.

// L'échappement vient du socle (oasis-commun.js) : un seul barème pour tous
// les modules. Le nom demeure, les gabarits n'ont rien à changer.
export function _rEsc(v: unknown): string { return echapper(v); }
export const _rAttr = (v: unknown): string => echapper(v);
// Valeur passée en argument d'un `onclick`. `_rAttr` seul ne suffit pas : il
// rend l'apostrophe en `&#39;`, que l'analyseur HTML redonne telle quelle au
// code — « Côte d'Ivoire » refermait donc la chaîne JavaScript et le clic ne
// faisait rien. On sérialise d'abord la valeur en littéral JavaScript, guillemets
// compris, avant de l'échapper pour l'attribut.
export const _rArg = (v: unknown): string => _rAttr(JSON.stringify(String(v == null ? '' : v)));
export const _rNorm = (v: unknown): string => String(v == null ? '' : v)
  .normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// ══════════════════════════════════════
//  Icônes
// ══════════════════════════════════════

export const RAMP_ICONS: Record<string, string> = {
  dashboard: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
  chart: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>',
  list: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1.3" fill="currentColor"/><circle cx="4.5" cy="12" r="1.3" fill="currentColor"/><circle cx="4.5" cy="18" r="1.3" fill="currentColor"/></svg>',
  warning: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  upload: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
  inbox: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
  contacts: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4"/><line x1="2" y1="8" x2="4" y2="8"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="2" y1="16" x2="4" y2="16"/><circle cx="11" cy="10" r="2.5"/><path d="M7.5 17a3.5 3.5 0 0 1 7 0"/></svg>',
  settings: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  add: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
  delete: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  download: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  print: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
  // Case vide : ce qui n'est pas retenu. Elle fait paire avec la coche, pour
  // qu'un choix unique se voie — une coche partout n'en désigne aucune.
  caseVide: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="3"/></svg>',
  check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>',
  x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
  chevron: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>',
  menu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
  logout: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
  reset: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>',
  search: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  chevronBas: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
  toggle: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="6" width="22" height="12" rx="6"/><circle cx="16" cy="12" r="3" fill="currentColor"/></svg>',
  clipboard: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 2h6a1 1 0 0 1 1 1v2H8V3a1 1 0 0 1 1-1z"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><line x1="8" y1="11" x2="16" y2="11"/><line x1="8" y1="15" x2="13" y2="15"/></svg>',
  // Le partage : un point qui en rejoint deux autres — ce qu'un État met à
  // la disposition des autres. L'icône du carnet d'adresses servait ici et
  // au menu « Contacts » : deux menus, une seule image.
  partage: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>',
  // Sous-menus des Paramètres : un État, une plateforme. Les autres entrées
  // reprennent une icône déjà servie ailleurs dans le module.
  globe: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18z"/></svg>',
  tour: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 21V9h6v12"/><path d="M10 9 8 3h8l-2 6"/><line x1="6" y1="21" x2="18" y2="21"/><line x1="12" y1="3" x2="12" y2="1"/></svg>',
  plane: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5a2.12 2.12 0 0 0-3-3L13 8 4.8 6.2a1 1 0 0 0-.9 1.7L8 11l-2 3H3l2 3 3 2 1-3 3-2 3.1 4.1a1 1 0 0 0 1.7-.9z"/></svg>',
};

// ══════════════════════════════════════
//  Navigation
// ══════════════════════════════════════

// Les statistiques n'ont plus d'entrée de menu : elles s'ouvrent en volet
// depuis le bouton « Voir les Statistiques » du tableau de bord, comme dans le
// module « Exécution de la Surveillance ». Le volet occupe toute la largeur
// disponible, ce dont le tableau de situation a besoin.
export const RAMP_NAV: Record<string, EntreeNav> = {
  dashboard: { cle: 'nav_dashboard', icon: 'dashboard' },
  // Inspections et écarts partagent leurs filtres, mais chacun a sa propre
  // entrée : ce sont deux lectures que l'on ouvre directement.
  etats: { cle: 'nav_inspections', icon: 'list' },
  ecarts: { cle: 'nav_ecarts', icon: 'warning' },
  // Ce que les États membres mettent en commun — écarts régionaux, requêtes,
  // transmissions partagées : hors de la vue Prestataire.
  partages: { cle: 'nav_partages', icon: 'partage', aac: true },
  depot: { cle: 'nav_depot', icon: 'inbox' },
  contacts: { cle: 'nav_contacts', icon: 'contacts' },
  parametres: { cle: 'nav_parametres', icon: 'settings' },
  // Vue Prestataire : l'organisme tient ses propres comptes.
  utilisateurs: { cle: 'nav_mes_utilisateurs', icon: 'contacts', prestataire: true },
};

// ══════════════════════════════════════
//  Droits
// ══════════════════════════════════════
// Les trois rôles de RAMP se déduisent du privilège RAMP du socle.

// Vue Prestataire : le compte tient celui de l'exploitant inspecté. Il ne voit
// que ses propres données, et le module se réduit à ce qui le concerne — pas
// d'ajout ni d'import d'inspection, pas de suppression, pas de dépôt de
// preuves, pas de générateur de tables.
export const rampVuePrestataire = (): boolean => (RAMP_STATE.vue || {}).vue === 'prestataire';
// Vue régionale : le super-administrateur qui ne tient le poste d'aucune AAC et
// regarde tout le dispositif. C'est la seule vue où plusieurs États se lisent
// ensemble — ailleurs, on est chez une Autorité et une seule.
export const rampVueRegionale = (): boolean => {
  const inst = RAMP_STATE.instance || {};
  return !!inst.disponible && !(inst.courante || '');
};
// Menus ouverts en vue Prestataire. « Mes Utilisateurs » n'y figure que si
// l'organisme a confié la gestion des comptes — voir `rampPeutGererComptes`.
export const RAMP_NAV_PRESTATAIRE = ['dashboard', 'etats', 'ecarts', 'utilisateurs'];

export const rampRole = (): string => (RAMP_STATE.user || {}).role_ramp || 'Non autorisé';
export const rampEstAdmin = (): boolean => rampRole() === 'Administrateur';
export const rampEstRegional = (): boolean => rampRole() === 'Coordonnateur Régional';
export const rampPeutContribuer = (): boolean => ['Administrateur', 'Coordonnateur National'].includes(rampRole());
// Le Coordonnateur Régional consulte tout mais n'importe pas : c'est la règle
// de RAMP, où l'entrée « Importation » lui était retirée du menu.
export const rampPeutImporter = (): boolean => rampPeutContribuer();

// ══════════════════════════════════════
//  Dates
// ══════════════════════════════════════
// Les dates viennent d'un classeur : elles arrivent en ISO, en JJ/MM/AAAA, ou
// en numéro de série Excel. Les trois se lisent ici.

export function rampParseDate(v: unknown): Date | null {
  if (!v) return null;
  if (typeof v === 'number') {
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const s = String(v).trim();
  let d = new Date(s);
  if (!Number.isNaN(d.getTime()) && /^\d{4}-\d{2}-\d{2}/.test(s)) return d;
  const p = s.split(/[-/.]/) as [string, string, string, ...string[]];
  if (p.length >= 3) {
    let jour: number; let mois: number; let an: number;
    if (p[0].length === 4) { an = +p[0]; mois = +p[1] - 1; jour = +p[2]; }
    else { jour = +p[0]; mois = +p[1] - 1; an = +p[2]; if (an < 100) an += 2000; }
    d = new Date(an, mois, jour);
    if (!Number.isNaN(d.getTime())) return d;
  }
  d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const rampDate = (v: unknown): unknown => {
  const d = rampParseDate(v);
  return d ? d.toLocaleDateString('fr-FR') : (v || '—');
};
export const rampISO = (v: unknown): string => {
  const d = rampParseDate(v);
  // Une date ISO se rend telle quelle ; une date saisie « jj/mm/aaaa » est
  // construite en heure locale, et se lit donc en heure locale.
  if (/^\d{4}-\d{2}-\d{2}/.test(String(v || '').trim())) return String(v).trim().slice(0, 10);
  return d ? jourCourant(d) : '';
};

export const RAMP_MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
export const RAMP_MOIS_COURT = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin',
  'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

// ══════════════════════════════════════
//  Paramètres
// ══════════════════════════════════════

export const rampFamille = (nom: string): ParametreRamp[] => (((RAMP_STATE.data as DonneesRamp).parametres.familles || {})[nom] || []);

// Pondération d'une catégorie : elle donne son poids à un écart dans le score
// d'un exploitant. Une catégorie inconnue pèse 1 — c'est la règle de RAMP.
export function rampPonderations(): Record<string, number> {
  const p: Record<string, number> = {};
  rampFamille('categories').forEach((c) => {
    p[c.code as string] = c.ponderation === null || c.ponderation === undefined ? 1 : Number(c.ponderation);
  });
  return p;
}

// Libellé d'un item SAFA, pour les écrans qui le nomment en entier.
export function rampLibelleItem(code: unknown): string {
  const it = rampFamille('items').find((x) => x.code === code);
  return it ? it.label as string : '';
}

// Groupe d'items auquel appartient un item relevé. Il se lit d'abord sur le
// paramètre — c'est là qu'il est tenu — et l'on ne retombe sur la lettre du
// code que pour un item absent du paramétrage : A pour le poste de pilotage,
// B pour la cabine, C pour l'état de l'aéronef, D pour le fret.
export const RAMP_GROUPES_PAR_LETTRE: Record<string, string> = {
  A: 'Flight Deck', B: 'Safety/Cabin', C: 'Aircraft Condition', D: 'Cargo', E: 'General',
};
export function rampGroupeDeLItem(code: unknown): string {
  const item = rampFamille('items').find((x) => x.code === code);
  if (item && item.cat) {
    const g = rampFamille('groupes').find((x) => x.code === item.cat);
    return (g ? g.label : item.cat) as string;
  }
  return RAMP_GROUPES_PAR_LETTRE[String(code || '').charAt(0)] || 'Sans groupe';
}

// Un écart est clos quand le statut de son inspection le dit. Le classeur vient
// de neuf États, qui ne l'écrivent pas deux fois de la même façon : on accepte
// donc plusieurs formulations.
//
// Le « c » seul est une abréviation courante, mais il ne se cherche qu'en
// entier : RAMP le passait à `includes`, si bien qu'« En cours » — un statut
// livré d'origine — comptait pour clos.
export const RAMP_CODES_CLOS = ['c', 'f'];
export const RAMP_MOTS_CLOS = ['clos', 'closed', 'cloture', 'ferme', 'solde', 'termine'];
export function rampEstClos(statut: unknown): boolean {
  const s = _rNorm(statut);
  if (!s) return false;
  if (RAMP_CODES_CLOS.includes(s)) return true;
  // « en cours » dit précisément le contraire : il ne doit pas être happé
  // par « cours » ni par aucun autre mot de la liste.
  if (/\ben cours\b/.test(s)) return false;
  return RAMP_MOTS_CLOS.some((k) => s.includes(k));
}

// ══════════════════════════════════════
//  Chargement
// ══════════════════════════════════════

export async function rampLoadData(): Promise<void> {
  const [inspections, parametres] = await Promise.all([
    rampApi('/inspections').catch(() => []),
    rampApi('/parametres').catch(() => ({ familles: {} })),
  ]);
  (RAMP_STATE.data as DonneesRamp).inspections = (inspections || []) as InspectionRamp[];
  (RAMP_STATE.data as DonneesRamp).parametres = (parametres || { familles: {} }) as ParametresRamp;
}

export async function rampRecharger(): Promise<void> {
  (RAMP_STATE.data as DonneesRamp).inspections = await rampApi('/inspections').catch(() => (RAMP_STATE.data as DonneesRamp).inspections) as InspectionRamp[];
  rampRenderPage();
}
