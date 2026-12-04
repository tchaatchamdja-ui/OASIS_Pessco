// OASIS — « Exécution de la Surveillance » (SURV) : les adaptations au socle
// OASIS — la coquille PESSCO rebranchée sur l'état de l'écran, le rapport
// imprimable, la bascule Vue AAC / Vue Prestataire, l'instance regardée, la
// gestion des droits du module, et la barre qui les porte (ADR-003, 5.c —
// n° 5.f.174).
//
// Le portage PESSCO reste intact : ce fichier redéfinit les seuls points où
// l'infrastructure diffère. Ce qu'il faisait en se chargeant, `installer()`
// le fait, au même rang et dans le même ordre.
import { execApiRacine, requis, te } from './partage';

// L'état de l'écran, déclaré pour ce seul fichier, sous la forme qu'il en lit.
// Il ne s'importe pas : ce paquet en emporterait sa propre copie.
interface EtatAdaptateurs {
  data?: ({ prestataires?: { id?: string; nom?: string; trigramme?: string }[] } & Record<string, unknown>) | undefined;
  user?: ({ role?: string; prestataire_id?: string } & Record<string, unknown>) | undefined;
  lang?: string | undefined;
  theme?: string | undefined;
}
declare const EXEC_STATE: EtatAdaptateurs;

/** Un prestataire, tel que le serveur le rend avec la vue. */
interface PrestataireVue { id: string; nom?: string; trigramme?: string }
/** La vue retenue (`GET …/vue`). */
interface EtatVue { vue?: string; disponible?: boolean; prestataire_id?: string; prestataires?: PrestataireVue[] }
/** L'instance regardée (`GET …/instance`). */
interface EtatInstance { disponible?: boolean; courante?: string; locale?: string; instances?: string[] }

declare global {
  interface Window {
    EXEC_STATE?: unknown;
  }
}

// ── Bascule Vue AAC / Vue Prestataire ──
// Le module sert l'autorité et les prestataires. Le super-administrateur peut
// passer de l'une à l'autre depuis la barre supérieure : le serveur le présente
// alors aux routes comme un utilisateur du prestataire retenu, si bien que les
// cloisonnements de données s'appliquent réellement.
const EXEC_VUES = {
  aac: {
    label: 'Vue AAC',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  },
  prestataire: {
    label: 'Vue Prestataire',
    icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M10 21v-6h4v6"/></svg>',
  },
};

let execVueActive: EtatVue | null = null;

export async function execAppliquerVue(vue: string | undefined, prestataireId?: string): Promise<void> {
  if (!execVueActive) return;
  if (execVueActive.vue === vue && !prestataireId) return;
  if (prestataireId && prestataireId === execVueActive.prestataire_id) return;
  try {
    // Le nom est résolu avant ses arguments, comme l'ancien l'appelait par son nom nu.
    await requis('api')(`${execApiRacine()}/vue`, {
      method: 'PUT',
      body: JSON.stringify(prestataireId ? { vue, prestataire_id: prestataireId } : { vue }),
    });
  } catch (e) {
    requis('_execToast')((e && (e as { message?: string }).message) || te('bascule_impossible'), 'error');
    return;
  }
  // Le rôle conditionne la navigation, les menus et le périmètre des données :
  // on recharge le module plutôt que de rafraîchir écran par écran.
  window.location.reload();
}

// ── Instance regardée ──
// L'application tourne pour une AAC, et ses écrans ne servaient que ses
// dossiers sans jamais le dire. La liste déroulante les nomme : le
// super-administrateur y prend l'instance d'un État membre, ou les regarde
// toutes — la vue régionale. Le cloisonnement n'est pas un habillage : c'est
// le serveur qui écarte des listes ce qui n'appartient pas à l'instance.
let execInstanceActive: EtatInstance | null = null;

const EXEC_VUE_REGIONALE = 'Vue régionale (toutes les instances)';

export async function execAppliquerInstance(valeur: string): Promise<void> {
  if (!execInstanceActive || !execInstanceActive.disponible) return;
  if ((execInstanceActive.courante || '') === (valeur || '')) return;
  try {
    await requis('api')(`${execApiRacine()}/instance`, {
      method: 'PUT', body: JSON.stringify({ instance: valeur }),
    });
  } catch (e) {
    requis('_execToast')((e && (e as { message?: string }).message) || te('instance_changement_impossible'), 'error');
    return;
  }
  // L'instance commande le périmètre de tous les écrans : on recharge le
  // module plutôt que de rafraîchir liste après liste.
  window.location.reload();
}

// ── Gestion des droits du module ──
// Même écran que pour la carte D.6, appliqué à l'espace SURV. Réservé aux
// administrateurs du portail, comme le super-menu « Gestion des Droits ».
const EXEC_DROITS_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>';

const execPeutGererDroits = (): boolean => ['SUPERADMIN', 'ADMIN'].includes((EXEC_STATE.user || {}).role as string);

/** Une action de la barre, telle que la coquille commune la reçoit. */
type Action = Parameters<Window['oasisModuleActions']>[0] extends readonly (infer A)[] | undefined ? A : never;

export function execDessinerActions(): void {
  if (typeof window.oasisModuleActions !== 'function') return;
  const actions: Action[] = [];
  if (execVueActive && execVueActive.disponible) {
    Object.entries(EXEC_VUES).forEach(([key, v]) => actions.push({
      key, label: v.label, icon: v.icon,
      active: execVueActive!.vue === key,
      onClick: (k) => execAppliquerVue(k),
    }));
    // En vue Prestataire, le compte tenu se choisit dans la barre : l'Autorité
    // surveille plusieurs organismes et passe de l'un à l'autre.
    if (execVueActive.vue === 'prestataire') {
      actions.push({
        key: 'prestataire_choix', type: 'select',
        label: 'Prestataire dont les données sont affichées',
        value: execVueActive.prestataire_id || '',
        options: (execVueActive.prestataires || []).map((p) => ({
          value: p.id, label: (p.trigramme ? `${p.nom} (${p.trigramme})` : p.nom) as string,
        })),
        onChange: (id) => execAppliquerVue('prestataire', id),
      });
    }
  }
  if (execInstanceActive && execInstanceActive.disponible
      && (execInstanceActive.instances || []).length) {
    actions.push({
      key: 'instance', type: 'select', label: 'Instance regardée',
      value: execInstanceActive.courante || '',
      options: [{ value: '', label: EXEC_VUE_REGIONALE }]
        .concat(execInstanceActive.instances!.map((e) => ({ value: e, label: e }))),
      onChange: (v) => execAppliquerInstance(v),
    });
  }
  if (execPeutGererDroits()) {
    actions.push({
      key: 'droits', label: 'Gestion des Droits', icon: EXEC_DROITS_ICON,
      onClick: () => { window.location.href = '/modules/droits/index.html?module=SURV'; },
    });
  }
  // Appelée sans receveur, comme l'ancien l'appelait par son nom nu.
  const poser = window.oasisModuleActions;
  poser(actions);
  execDessinerMention();
}

// Vue Prestataire : la barre porte le nom du prestataire dont on tient le
// compte — c'est lui qui décide de ce que l'écran montre.
export function execNomPrestataireCourant(): string {
  const u: { prestataire_id?: string } = (window.EXEC_STATE && EXEC_STATE.user) || {};
  const enVue = execVueActive && execVueActive.vue === 'prestataire';
  const id = (enVue && execVueActive!.prestataire_id) || u.prestataire_id || '';
  if (!id) return '';
  const liste = (execVueActive && execVueActive.prestataires)
    || (window.EXEC_STATE && EXEC_STATE.data && EXEC_STATE.data.prestataires) || [];
  const p = (liste as { id?: string; nom?: string; trigramme?: string }[]).find((x) => x.id === id);
  return p ? (p.nom || p.trigramme || '') : '';
}

export function execDessinerMention(): void {
  if (typeof window.oasisModuleMention !== 'function') return;
  const estPrestataire = window._execIsPrestataire;
  const prestataire = typeof estPrestataire === 'function' && estPrestataire();
  // La liste déroulante nomme déjà le prestataire : la mention ne sert qu'aux
  // comptes qui n'en changent pas.
  const choixEnBarre = !!(execVueActive && execVueActive.disponible);
  const mentionner = window.oasisModuleMention;
  if (prestataire && !choixEnBarre) { mentionner(execNomPrestataireCourant()); return; }
  // Hors vue Prestataire, la barre nomme l'instance à qui n'en change pas :
  // la liste déroulante le fait pour les autres.
  const instanceEnBarre = !!(execInstanceActive && execInstanceActive.disponible);
  mentionner(!instanceEnBarre && execInstanceActive
    ? (execInstanceActive.locale || '') : '');
}

// PESSCO produisait le PDF du rapport côté serveur (fpdf2). OASIS génère
// tous ses documents côté client, via la fenêtre d'impression : on réutilise
// donc l'aperçu imprimable déjà porté.
export const execDownloadRapportFile = function (rapportId: unknown): Promise<string | undefined> {
  return window.execDownloadRapport!(rapportId, true);
};

/** Ce que l'ancien faisait en se chargeant, dans le même ordre. */
export function installer(): void {
  // ── Données de référence partagées ──
  // Dans PESSCO, le portail hébergeait le module et lui passait les
  // référentiels via `window.PESSCO.sharedData` ; de nombreux écrans (thèmes,
  // sous-activités, exigences, domaines) les lisent sans repli. OASIS charge ces
  // mêmes référentiels dans `EXEC_STATE.data` : on rebranche donc la coquille
  // attendue dessus, une fois pour toutes.
  // `EXEC_STATE` était un `const` de `exec-app.js`, absent de `window` : on
  // l'y exposait ici. Le sas `exec-app` l'y pose désormais lui-même (n° 5.f.172) ;
  // l'affectation reste, au même rang.
  window.EXEC_STATE = EXEC_STATE;

  window.PESSCO = {
    get sharedData() { return EXEC_STATE.data || {}; },
    get user() { return EXEC_STATE.user; },
    set user(v) { EXEC_STATE.user = v as EtatAdaptateurs['user']; },
    get lang() { return EXEC_STATE.lang; },
    set lang(v) { EXEC_STATE.lang = v; },
    get theme() { return EXEC_STATE.theme; },
    portalSidebarCollapsed: false,
  };

  // Le retour au portail est posé par la coquille commune (module-chrome.js), qui
  // adresse le même message à l'hôte. Le `backToPortal` propre à ce module, qui
  // n'avait plus qu'un appelant — le bouton retiré ci-contre —, disparaît avec
  // lui : deux boutons pour un même geste, c'était un de trop.

  window.execDownloadRapportFile = execDownloadRapportFile;

  // L'état peut arriver avant ou après la mise en place de la barre, et le rôle
  // n'est connu qu'après le chargement du contexte : on (re)dessine à chaque
  // étape, l'opération étant idempotente.
  requis('api')(`${execApiRacine()}/vue`)
    .then((etat) => { execVueActive = etat as EtatVue; execDessinerActions(); })
    .catch(() => {});
  requis('api')(`${execApiRacine()}/instance`)
    .then((etat) => { execInstanceActive = etat as EtatInstance; execDessinerActions(); })
    .catch(() => {});
  // L'étape du compte n'est pas d'ici : attendre `EXEC_BOOT` ne suffisait pas,
  // cette attente-ci étant servie **avant** celle de la page, qui pose le compte.
  // C'est la page qui redessine, une fois le compte posé (`index.html`).
  window.addEventListener('DOMContentLoaded', () => {
    execDessinerActions();
  });
}
