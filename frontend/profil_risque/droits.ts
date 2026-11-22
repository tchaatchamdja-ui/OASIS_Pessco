// OASIS — « Profils de Risque » (PR) : les droits du compte sur le module
// (ADR-003, 5.c — n° 5.f.136).
//
// Une partie de `pr-shell.js`, convertie à la lettre. Ces aides ne portent pas
// d'état : elles lisent celui de la page, `window.APP_STATE`, au moment de
// l'appel. Un paquet peut donc les importer sans fabriquer de second état ;
// celui de la bibliothèque y prend `PR_PRIV_CONTRIB`.
import { requis, t } from './partage';

// ── Droits du module (Gestion des Droits, espace « PLAN ») ──
// Mêmes règles que le super-menu « Plans de Surveillance » : privilège de
// base plus portées par domaine/secteur. Le rôle portail (M1) ne sert plus
// qu'aux écrans d'administration de l'AAC.
export const PR_PRIV_VALIDE = ['GESTIONNAIRE', 'VALIDATEUR'];
export const PR_PRIV_CONTRIB = ['GESTIONNAIRE', 'VALIDATEUR', 'CONTRIBUTEUR'];

/** Un état sans droits chargés se lit comme l'ancien lisait `APP_STATE.access || {}`. */
const acces = (): Partial<NonNullable<EtatShellModule['access']>> => requis('APP_STATE').access || {};

export function prPrivilegeOn(secteurId?: string): string {
    const a = acces();
    if (!a.hasAccess) return '';
    if (secteurId && a.secteurs && a.secteurs[secteurId]) return a.secteurs[secteurId]!;
    return a.privilege || '';
}
// Meilleur privilège détenu, tous secteurs confondus
export function prMeilleurPriv(): string {
    const a = acces();
    if (!a.hasAccess) return '';
    const tous = [a.privilege, ...Object.values(a.secteurs || {})].filter(Boolean);
    return ['GESTIONNAIRE', 'VALIDATEUR', 'CONTRIBUTEUR', 'LECTEUR'].find((p) => tous.includes(p)) || '';
}
export function prCanValidate(secteurId?: string): boolean {
    return PR_PRIV_VALIDE.includes(secteurId ? prPrivilegeOn(secteurId) : prMeilleurPriv());
}
// Libellé affiché dans la barre supérieure : le privilège du module.
export function prPrivilegeLabel(): string {
    const p = prMeilleurPriv();
    if (p) return p.charAt(0) + p.slice(1).toLowerCase();
    const S = requis('APP_STATE');
    return S.access && S.access.hasAccess === false ? t('no_access') : '';
}

export function getM1Role(): string {
    const S = requis('APP_STATE');
    const rm1 = S.user?.role_m1 || '';
    return rm1.replace('M1_', '') || S.user?.role || 'Consultation';
}
export function isM1Admin(): boolean {
    return getM1Role() === 'Administrateur' || requis('APP_STATE').user?.role === 'Administrateur';
}
