// OASIS — « Exécution de la Surveillance » (SURV) : les aides de la coquille —
// l'échappement, les options des listes de paramètres, les badges, les dates,
// et les rôles du compte (ADR-003, 5.c — n° 5.f.172).
//
// Des `function` du premier niveau d'`exec-app.js`, que tout le module lit sur
// `window` : le sas les y pose. Aucun autre fichier ne les remplace (mesuré) :
// les appels entre elles vont droit à la fonction.
import { requis, te } from './partage';
import { EXEC_STATE } from './app-etat';

// ══════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════

// L'échappement vient du socle (oasis-commun.js) : un seul barème pour tous
// les modules. Le nom demeure, les gabarits n'ont rien à changer.
export function _esc(v: unknown): string { return requis('oasisEsc')(v); }

// Valeur destinée à un attribut : `_esc` laisse passer les guillemets, qui y
// refermeraient l'attribut. Tout texte saisi peut en contenir.
export function _escAttr(v: unknown): string { return requis('oasisEsc')(v); }

// URL de téléchargement d'une pièce jointe — ajoute le token (route /uploads protégée).
export function _execDl(p: unknown): string {
  if (!p) return '';
  const chemin = p as string;
  return chemin + (chemin.includes('?') ? '&' : '?') + 'token=' + encodeURIComponent(localStorage.getItem('pr_token') || '');
}

// Normalise une valeur (minuscule + suppression accents) pour comparer à une
// valeur stockée historiquement (ex. "mineure", "isole"...).
export function _execNorm(v: unknown): string {
  return (v == null ? '' : String(v)).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// Options <option> pour la criticité — source : paramètres exec_criticites.
// value = item normalisé (pour rester compatible avec les anciennes valeurs
// stockées critique/majeure/mineure), label = item (affiché).
export function _execCriticiteOptions(selected: unknown): string {
  const crits = EXEC_STATE.data.criticites || [];
  const sel = _execNorm(selected);
  if (!crits.length) {
    // Fallback si les paramètres ne sont pas encore chargés.
    return ['critique', 'majeure', 'mineure'].map((v) =>
      `<option value="${v}" ${sel === v ? 'selected' : ''}>${v.charAt(0).toUpperCase() + v.slice(1)}</option>`,
    ).join('');
  }
  return crits.map((c) => {
    const val = _execNorm(c.item);
    // L'alias (s'il est défini) est la valeur affichée dans la liste déroulante
    return `<option value="${_escAttr(val)}" data-delai="${c.delai_cloture || ''}" ${sel === val ? 'selected' : ''}>${_esc(c.alias || c.item)}</option>`;
  }).join('');
}

// Retourne le délai de clôture (jours) paramétré pour une valeur de criticité.
// Si aucune valeur n'est fournie (ou introuvable), retourne le délai de la 1re
// criticité définie en paramètres — qui correspond à l'option sélectionnée par
// défaut dans le <select>.
export function _execCriticiteDelai(criticiteValue: unknown): string {
  const crits = EXEC_STATE.data.criticites || [];
  if (!crits.length) return '';
  const v = _execNorm(criticiteValue);
  const match = v ? crits.find((c) => _execNorm(c.item) === v) : null;
  const c = match || crits[0];
  return (c && c.delai_cloture) ? String(c.delai_cloture) : '';
}

// Options <option> pour le type de cas — source : paramètres exec_types_cas.
export function _execTypeCasOptions(selected: unknown, includeEmpty?: unknown): string {
  const tcs = EXEC_STATE.data.typesCas || [];
  const sel = _execNorm(selected);
  const head = includeEmpty !== false ? `<option value="">${te('select_option')}</option>` : '';
  if (!tcs.length) {
    return head + ['isole', 'recurrent'].map((v) =>
      `<option value="${v}" ${sel === v ? 'selected' : ''}>${v.charAt(0).toUpperCase() + v.slice(1)}</option>`,
    ).join('');
  }
  return head + tcs.map((t) => {
    const val = _execNorm(t.item);
    return `<option value="${_escAttr(val)}" ${sel === val ? 'selected' : ''}>${_esc(t.item)}</option>`;
  }).join('');
}

export function _execStatusColor(status: unknown): string {
  const colors: Record<string, string> = {
    brouillon: '#f59e0b', soumis: '#3b82f6', valide: '#10b981', rejete: '#ef4444',
    envoye: '#8b5cf6', acte: '#059669',
    direct_brouillon: '#f59e0b', direct_soumis: '#3b82f6', direct_valide: '#10b981', direct_rejete: '#ef4444', direct_renvoye: '#f97316',
    ouverte: '#3b82f6', ouvert: '#3b82f6', pac_soumis: '#8b5cf6', pac_valide: '#10b981',
    pac_rejetee: '#f97316', soldee: '#6b7280',
    cloture: '#10b981', en_cours: '#f59e0b',
    transmis: '#059669',
    critique: '#ef4444', majeur: '#f97316', mineur: '#eab308',
  };
  return colors[status as string] || '#6b7280';
}

export function _execStatusBadge(status: unknown): string {
  const color = _execStatusColor(status);
  const label = te(status as string) || status;
  return `<span class="status-badge" style="background:${color}15;color:${color};border:1px solid ${color}40;">${label}</span>`;
}

export function _execGraviteBadge(gravite: unknown): string {
  const map: Record<string, string> = { critique: '#ef4444', majeure: '#f97316', majeur: '#f97316', mineure: '#eab308', mineur: '#eab308' };
  const color = map[gravite as string] || '#6b7280';
  const g = gravite as string;
  const label = gravite ? g.charAt(0).toUpperCase() + g.slice(1) : '-';
  return `<span class="status-badge" style="background:${color}15;color:${color};border:1px solid ${color}40;">${label}</span>`;
}

export function _formatDate(d: unknown): string {
  if (!d) return '-';
  try { return new Date(d as string).toLocaleDateString('fr-FR'); } catch { return d as string; }
}

export function _formatDatetime(d: unknown): string {
  if (!d) return '-';
  try { return new Date(d as string).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }); } catch { return d as string; }
}

export function _daysUntil(dateStr: unknown): number | null {
  if (!dateStr) return null;
  const diff = (+new Date(dateStr as string) - +new Date()) / (1000 * 60 * 60 * 24);
  return Math.ceil(diff);
}

export function _daysUntilBadge(dateStr: unknown): string {
  const days = _daysUntil(dateStr);
  if (days === null) return '-';
  let color = '#10b981';
  if (days <= 7) color = '#ef4444';
  else if (days <= 15) color = '#f59e0b';
  else if (days <= 30) color = '#3b82f6';
  return `<span style="color:${color};font-weight:600;">J-${Math.max(0, days)}</span>`;
}

// ══════════════════════════════════════
//  ROLE HELPERS
// ══════════════════════════════════════

export function _userM3Role(): string {
  return EXEC_STATE.user?.role_m3 || 'M3_Non Autorise';
}

export function _execCanValidate(): boolean { return ['M3_Validateur', 'M3_Administrateur'].includes(_userM3Role()); }
export function _execCanContribute(): boolean { return ['M3_Contributeur', 'M3_Validateur', 'M3_Administrateur', 'M3_Prestataire'].includes(_userM3Role()); }
// ── Les deux seules notions d'autorité du module ─────────────────────
// Elles étaient trois, appliquées sans règle à des actions de même gravité :
// un agent pouvait réinitialiser une activité sans pouvoir configurer un
// processus, ou l'inverse. Deux suffisent, et elles se nomment.
//
//   gouverne le module  — le Gestionnaire au sens de « Gestion des Droits » :
//     il paramètre, supprime, réinitialise, configure les processus, et sert
//     de porte de sortie quand un processus est mal renseigné.
//   administre le parc  — un compte portail SUPERADMIN ou ADMIN, dans sa
//     portée de validation : il range (archivage) et arrête des circuits, sur
//     les domaines et secteurs qui lui sont confiés. Le serveur revérifie.
export function _execGouverneModule(): boolean { return _userM3Role() === 'M3_Administrateur'; }
export function _execAdministreParc(): boolean {
  return ['SUPERADMIN', 'ADMIN'].includes((EXEC_STATE.user || {}).role as string) && _execCanValidate();
}
// Nom historique, conservé pour les écrans repris de PESSCO.
export function _execIsAdmin(): boolean { return _execGouverneModule(); }
export function _execIsPrestataire(): boolean { return _userM3Role() === 'M3_Prestataire'; }

// Prestataires auxquels un compte en mode prestataire est rattaché — `null`
// pour tous les autres comptes, qui ne sont bornés par rien ici.
// Un compte peut en porter plusieurs : `prestataires` prime, `prestataire_id`
// reste la forme historique à un seul rattachement.
export function _execPrestatairesDuCompte(): string[] | null {
  if (!_execIsPrestataire()) return null;
  const u = EXEC_STATE.user || {};
  let liste = u.prestataires;
  if (typeof liste === 'string') { try { liste = JSON.parse(liste); } catch (e) { liste = null; } }
  if (Array.isArray(liste) && liste.length) return liste as string[];
  return u.prestataire_id ? [u.prestataire_id] : [];
}

// Le filtre prestataire du compte : celui qu'il a choisi, ou tous les siens.
export function _execPortePrestataire(choisi?: unknown): string[] | null {
  const miens = _execPrestatairesDuCompte();
  if (!miens) return null;
  if (choisi && miens.includes(choisi as string)) return [choisi as string];
  return miens;
}

// Role distinction for the PAC follow-up workflow.
// AAC = inspector that can validate / reject / close. Postulant = applicant filling the PAC.
export function _execIsAAC(): boolean { return _execCanValidate(); }
