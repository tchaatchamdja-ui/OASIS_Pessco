// OASIS — « Exécution de la Surveillance » (SURV) : l'état de l'écran, les
// icônes, la racine de l'API et la barre du module (ADR-003, 5.c — n° 5.f.172).
//
// Cinq `const` du premier niveau d'`exec-app.js`. Quatre sont lus **par leur
// nom nu** hors de ce fichier — l'état par trente-quatre fichiers et par les
// `onchange` des barres de filtres, la racine de l'API par `exec-boot.js` et
// `exec-adapters.js`, les icônes par `partage.ts` : le sas les pose sur
// `window`, où ce nom les trouve. Les deux tables de la barre ne sont lues
// que par la suite `surv`, dans ce fichier même.
import type { EntreeNav, EtatApp } from './app-types';

export const EXEC_MODULE_API = '/api/m/execution';

// ══════════════════════════════════════
//  STATE
// ══════════════════════════════════════

export const EXEC_STATE: EtatApp = {
  user: null,
  lang: 'fr',
  theme: 'blue-dark',
  currentPage: 'dashboard',
  currentConstSub: 'suivi',
  sidebarCollapsed: localStorage.getItem('exec_sidebar') === 'true',
  data: {},
  filters: {
    // Aucune année retenue à l'ouverture : le tableau de bord montre tout
    // ce qui est en cours, y compris les activités d'un plan de l'année
    // précédente qui courent encore. « Toutes les années » est le bouton
    // actif, et l'agent restreint ensuite s'il le souhaite.
    domaine: '', secteur: '', prestataire: '', statut: '', search: '', annee: '', trimestre: '', criticite: '',
    type_supervision: '', mode_supervision: '', avancement: ''
  },
  // Plan surveillance tabs
  planTab: 'plan', // plan | liste_activites
  // Declenchement tabs
  triggerTab: 'a_notifier', // a_notifier | brouillons | soumis | envoyes
  // Current open items
  selectedNotification: null,
  selectedDossier: null,
  selectedConstatation: null,
  selectedRapport: null,
  // Slider state
  sliderOpen: false,
  sliderContent: '',
  sliderSize: 'lg',
  // Async request guard for dossier loading
  _dossierRequestId: 0
};

// ══════════════════════════════════════
//  ICONS
// ══════════════════════════════════════

export const EXEC_ICONS: Record<string, string> = {
  dashboard: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
  plans: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>',
  trigger: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 17H2a3 3 0 0 0 3-3V9a7 7 0 0 1 14 0v5a3 3 0 0 0 3 3zm-8.27 4a2 2 0 0 1-3.46 0"/></svg>',
  execution: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  prestataires: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  constatations: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
  rapports: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
  add: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  edit: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
  delete: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  back: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>',
  check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>',
  x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
  send: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
  sync: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>',
  pdf: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
  chevron: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>',
  chevronDown: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>',
  bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
  clock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
  menu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
  logout: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>',
  clipboard: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/></svg>',
  folder: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
  file: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>',
  alarm: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3L2 6"/><path d="M22 6l-3-3"/></svg>',
  flag: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 15V4h13l-2 4 2 4H4z"/><line x1="4" y1="4" x2="4" y2="21" fill="none"/></svg>',
  search: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  filter: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>',
  reset: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>',
  upload: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
  download: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  settings: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  tasks: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  // Icône « Échanges » : deux bulles de discussion
  chat: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13a5 5 0 0 1 5-5h4a5 5 0 0 1 0 10h-1v3l-4-3h-3a5 5 0 0 1-1-9.9"/><path d="M16 8V7a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v4a5 5 0 0 0 3 4.58"/></svg>',
  // Icône « Ouvrir » : dossier ouvert
  openFolder: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 14l1.5-3.5A2 2 0 0 1 9.3 9H21a1 1 0 0 1 .95 1.32l-1.9 5.66A2 2 0 0 1 18.16 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4l2 3h7a2 2 0 0 1 2 2v1"/></svg>',
  // Icône « Contact » : carte de contact / répertoire
  contact: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4"/><line x1="2" y1="8" x2="4" y2="8"/><line x1="2" y1="12" x2="4" y2="12"/><line x1="2" y1="16" x2="4" y2="16"/><circle cx="11" cy="10" r="2.5"/><path d="M7.5 17a3.5 3.5 0 0 1 7 0"/></svg>',
  // Icône « Annuler / retour brouillon » : flèche de retour en arrière
  undo: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>',
  // Icône « Items » : liste à puces — le contenu d'une checklist.
  list: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="4.5" cy="6" r="1.3" fill="currentColor"/><circle cx="4.5" cy="12" r="1.3" fill="currentColor"/><circle cx="4.5" cy="18" r="1.3" fill="currentColor"/></svg>',
  // Icône « Sous-thèmes » : strates empilées.
  layers: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 22 8 12 14 2 8 12 2"/><polyline points="2 13 12 19 22 13"/></svg>',
  // Icône « Renseigner l'activité » : formulaire avec crayon
  fillForm: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h6"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="12" y2="13"/><line x1="8" y1="17" x2="10" y2="17"/><path d="M18.5 13.5a1.6 1.6 0 0 1 2.3 2.3L16.8 19.8 14 20.5l0.7-2.8z"/></svg>'
};

// ══════════════════════════════════════
//  NAVIGATION CONFIG
// ══════════════════════════════════════

// Le menu « États » remplace « Déclenchement », « Dossiers » et « Exécution » :
// il reprend leurs listes pour donner la situation d'ensemble des activités,
// dont le détail se conduit depuis le processus d'une activité.
export const EXEC_NAV: Record<string, EntreeNav> = {
  dashboard: { labelKey: 'dashboard', icon: 'dashboard' },
  plan_surveillance: { labelKey: 'plan_surveillance', icon: 'plans' },
  // ── Une page rendue par l'aiguillage, et ouverte par rien ──
  //
  // `declenchement` manquait à cette table. La page existait — 1 125 lignes,
  // vingt-six gestes, quatre onglets —, l'aiguillage la rendait
  // (`case 'declenchement'`), le sas la déclarait, et **aucun bouton ne la
  // montrait** : ni entrée de barre, ni appel de `execNavigateTo`. C'est ce
  // qui explique que `exec-notifications.js` fût le fichier le moins couvert
  // du module, à trois gestes exercés sur vingt-six.
  //
  // Le menu « Processus » couvre le même circuit par une autre vue, ce qui a
  // masqué l'absence. Mais le volet des contacts de l'organisme — dirigeant,
  // point focal, contacts additionnels — n'a **pas d'autre porte**, et il
  // édite cinq champs que le référentiel du portail n'édite pas. Rendue à la
  // barre le 7 novembre 2026 sur décision de la maîtrise d'ouvrage
  // (n° 5.f.72).
  //
  // Réservée à qui contribue : les routes de la page exigent `CONTRIBUTEUR`
  // pour créer, soumettre et transmettre. Une entrée offerte à un lecteur ne
  // mènerait qu'à des 403.
  declenchement: { labelKey: 'declenchement', icon: 'trigger', reserve: 'contribue' },
  // ── Deux écrans rendus à la barre le 8 novembre 2026 (n° 5.f.73) ──
  //
  // `execution` est le tableau des dossiers, avec ses quatre filtres ;
  // `prestataires` suit les mêmes dossiers groupés par organisme et par
  // domaine, en trois onglets — en cours, clôturés, archivés — avec tri par
  // colonne. Ni l'un ni l'autre n'avait d'entrée de menu, ni le moindre appel
  // de `execNavigateTo` : l'aiguillage les rendait, et rien ne les montrait.
  //
  // Chacun porte un geste qu'aucun autre écran n'offre, et c'est ce qui a
  // décidé de les rendre plutôt que de les effacer : la **suppression** d'un
  // dossier pour le premier, l'**archivage** d'un dossier clos pour le
  // second. Les deux ont été corrigés avant que la porte ne s'ouvre — la
  // suppression demande désormais la référence saisie, comme celle des
  // États, et l'archivage écrit `archive` au lieu d'écraser le statut.
  //
  // Les deux pages lisent, et leurs gestes destructeurs sont déjà réservés
  // aux administrateurs par `_execIsAdmin()` à l'intérieur : aucune réserve
  // ici, qui en fermerait la consultation à ceux qui ont le droit de lire.
  execution: { labelKey: 'execution', icon: 'execution' },
  prestataires: { labelKey: 'prestataires', icon: 'prestataires' },
  etats: { labelKey: 'etats', icon: 'folder' },
  constatations: { labelKey: 'constatations', icon: 'constatations' },
  rapports: { labelKey: 'rapports', icon: 'rapports' },
  // Réservé aux administrateurs et gestionnaires : execUpdateNavUI le retire
  // de la barre pour les autres.
  processus: { labelKey: 'processus', icon: 'trigger', reserve: 'admin' },
  parametres: { labelKey: 'parametres', icon: 'settings' }
};

// Navigation for M3_Prestataire users — the "Mes Activités" workspace.
// Uses the same page keys as AAC (dashboard, constatations, rapports) so
// the existing rendering functions can be reused, plus a dedicated
// 'prestataire_notifications' page for the "Notification d'activité" entry.
export const EXEC_NAV_PRESTATAIRE: Record<string, EntreeNav> = {
  dashboard: { labelKey: 'dashboard', icon: 'dashboard' },
  prestataire_notifications: { labelKey: 'notification_activite', icon: 'trigger' },
  rapports: { labelKey: 'rapports', icon: 'rapports' },
  constatations: { labelKey: 'constatations', icon: 'constatations' },
  mes_utilisateurs: { labelKey: 'mes_utilisateurs', icon: 'prestataires' }
};
