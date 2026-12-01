// OASIS — « Exécution de la Surveillance » (SURV) : ce qu'une constatation pèse
// dans les indicateurs, l'avancement d'une activité, et la situation générale —
// le regroupement Domaine → Secteur → Prestataire et ses agrégats (ADR-003, 5.c
// — n° 5.f.169).
//
// Portage, à la lettre, d'`exec-dashboard.js`.
import { estPrestataire, jour, joursAvant, racineActivite } from './partage';
import { avancementDe, porteePrestataire } from './partage-tableau';
import type { FiltresExec } from './partage';
import type { EtatEtats, LigneEtat } from './etats-types';
import { _execSgTableHtml } from './tableau-table';
import type {
  ActiviteRetenue, Agregat, CarteDomaines, ConstaTableau, DossierTableau, EtatTableau, NotifTableau, ParCriticite,
  Rattachement, StatsPrest,
} from './tableau-types';

declare const EXEC_STATE: EtatTableau;
// `exec-etats` le pose sur `window` (n° 5.f.167) : lu par son nom nu, sous garde.
declare const EXEC_ETATS: EtatEtats;
/** L'état de l'écran, lu au moment de l'appel. */
export const etat = (): EtatTableau => EXEC_STATE;

/** Une ligne « à déclencher » des États, telle que le tableau de bord la filtre. */
type LigneADeclencher = LigneEtat & { prestataire_id?: string; secteur_id?: string };

// ── Ce qu'une constatation pèse dans les indicateurs ─────────────
// Elle compte dès qu'elle est notifiée au prestataire, quelle que soit son
// origine : relevée pendant une activité de surveillance, ou émise hors
// activité. Un brouillon, une soumission en cours de validation ou un rejet
// n'existent pas pour le prestataire — ils ne pèsent pas.
export const EXEC_CONSTA_EN_VIGUEUR = new Set(['ouvert', 'ouverte', 'pac_soumis',
    'pac_valide', 'pac_rejetee', 'soldee']);

export function _execConstaEnVigueur(c: ConstaTableau | null | undefined): boolean {
    return EXEC_CONSTA_EN_VIGUEUR.has(String((c || {}).statut || ''));
}

// Constatation hors activité de supervision : elle ne se rattache à aucun
// dossier d'exécution.
export function _execConstaHorsActivite(c: ConstaTableau | null | undefined): boolean {
    return !(c || {}).dossier_id;
}

// Échéance de solde d'une constatation. `delai_solde` est un nombre de jours,
// jamais une date : le confondre avec l'échéance faussait les alertes.
export function _execConstaEcheance(c: ConstaTableau | null | undefined): string {
    return (c || {}).date_due_cloture || (c || {}).date_due || '';
}

// ── Avancement d'une activité, par lignée ──
// Une activité est réalisée quand son rapport a été transmis — le dernier des
// quatre niveaux. Le tableau de bord comptait jusqu'ici les dossiers clôturés
// du prestataire sans regarder à quelle activité ils se rattachaient : un
// dossier hors périmètre gonflait le taux, qui pouvait dépasser 100 %.
// La notification se cherche par la lignée de l'activité : déclenchée sous une
// version du plan puis recopiée par un amendement, elle garde son processus.
export function _execAvancementParActivite(dossiers: DossierTableau[] | null | undefined) {
    const notifParActivite: Record<string, NotifTableau> = {};
    (EXEC_STATE.data.notifications || []).forEach((n) => {
        if (!n.activite_id) return;
        notifParActivite[n.activite_id] = n;
        const racine = racineActivite(n.activite_id);
        if (racine && !notifParActivite[racine]) notifParActivite[racine] = n;
    });
    const dossierParNotif: Record<string, DossierTableau> = {};
    (dossiers || []).forEach((d) => { if (d.notification_id) dossierParNotif[d.notification_id] = d; });

    const notifDe = (a: { id?: string } | null | undefined): NotifTableau | null => notifParActivite[(a || {}).id as string] || notifParActivite[racineActivite(a)] || null;
    const dossierDe = (a: { id?: string } | null | undefined): DossierTableau | null => { const n = notifDe(a); return n ? dossierParNotif[n.id as string] || null : null; };
    return {
        notifParActivite, dossierParNotif, notifDe, dossierDe,
        niveau: (a: { id?: string } | null | undefined) => avancementDe()(notifDe(a), dossierDe(a)),
        activiteRealisee: (a: { id?: string } | null | undefined) => avancementDe()(notifDe(a), dossierDe(a)) === 'realisee',
    };
}

// ── Situation Générale ───────────────────────────────────────────
// Le regroupement Domaine → Secteur → Prestataire, ses agrégats et sa
// table à sous-totaux. Le tableau de bord s'en sert pour ses cartes et ses donuts ;
// le formulaire « Statistiques détaillées » l'affiche en propre, avec ses
// propres filtres. Une seule fonction, donc les mêmes chiffres partout.
export function _execSituationGenerale(F?: FiltresExec | null) {
    F = F || EXEC_STATE.filters || {};
    const secteurs = EXEC_STATE.data.secteurs || [];
    const domaines = EXEC_STATE.data.domaines || [];
    const dossiers = EXEC_STATE.data.dossiers || [];
    // Compte prestataire : la portée est l’ensemble de ses rattachements,
    // resserrée sur celui qu’il a choisi au filtre.
    const mesPrest = porteePrestataire(F.prestataire);
    let constatations = EXEC_STATE.data.constatations || [];
    if (mesPrest) constatations = constatations.filter(c => mesPrest.includes(c.prestataire_id as string));
    const secteurToDomaine: Record<string, string> = {};
    secteurs.forEach(s => { if (s.domaine_id) secteurToDomaine[s.id as string] = s.domaine_id; });

    const allActivities = _execSgActivites(F, secteurToDomaine, estPrestataire(), mesPrest);
    const filteredConstatations = _execSgConstatations(F, constatations);
    const indicateurs = _execSgIndicateurs(allActivities, filteredConstatations);
    const prestDomaineLookup = _execSgRattachements(secteurs);
    const aTraiter = _execSgADeclencher(F, mesPrest, prestDomaineLookup);
    const closedDossiers = _execSgDossiersClos(F, dossiers, mesPrest, prestDomaineLookup);
    const { activiteRealisee } = _execAvancementParActivite(dossiers);
    const { domaineMap, resolveSecteur, resolveDossierDomaine } = _execSgRegrouper(
        allActivities, closedDossiers, filteredConstatations, prestDomaineLookup, secteurToDomaine);

    // Libellés : domaines affichés par sigle/code, secteurs par code/nom.
    const domaineNameMap: Record<string, string> = {};
    domaines.forEach(d => { domaineNameMap[d.id as string] = (d.code || d.sigle || d.nom || d.id) as string; });
    const secteurNameMap: Record<string, string> = {};
    secteurs.forEach(s => { secteurNameMap[s.id as string] = (s.code || s.nom || s.id) as string; });

    const { criticites, critLibelle } = _execSgCriticites();
    const { computePrestStats, aggregate } = _execSgCalculs(
        domaineMap, filteredConstatations, activiteRealisee, criticites);
    const tableHtml = _execSgTableHtml({
        domaineMap, domaineNameMap, secteurNameMap, criticites, critLibelle, computePrestStats, aggregate,
        // Un prestataire retenu au filtre : le tableau n'a plus à le ranger
        // sous son domaine et son secteur, ses lignes seules se lisent mieux.
        unPrestataire: !!F.prestataire,
    });

    return {
        tableHtml, domaineMap, domaineNameMap, secteurNameMap, criticites,
        computePrestStats, aggregate, closedDossiers, activiteRealisee, resolveDossierDomaine, resolveSecteur,
        allActivities, filteredConstatations,
        // Mesures des cartes : le tableau de bord et le formulaire de
        // statistiques les lisent d'ici, jamais recalculées à côté.
        ...indicateurs, ...aTraiter,
    };
}

// Activités des plans validés que les filtres retiennent.
export function _execSgActivites(F: FiltresExec, secteurToDomaine: Record<string, string>, isPrest: boolean, mesPrest: string[] | null): ActiviteRetenue[] {
    const plansValides = EXEC_STATE.data.plansValidesPlanif || EXEC_STATE.data.plansValides || [];
    let allActivities: ActiviteRetenue[] = [];
    plansValides.forEach(p => {
        if (F.annee && String(p.annee) !== String(F.annee)) return;
        (p.activites || []).forEach(a => {
            const domaineId = a.domaine_id || secteurToDomaine[a.secteur_id as string] || '';
            allActivities.push({ ...a, plan_annee: p.annee, domaine_id_resolved: domaineId });
        });
    });

    if (isPrest) {
        allActivities = allActivities.filter(a => mesPrest!.includes(a.prestataire_id as string));
    }

    // Apply trimestre filter
    if (F.trimestre) {
        const q = parseInt(F.trimestre);
        const qStart = (q - 1) * 3; // 0,3,6,9
        allActivities = allActivities.filter(a => {
            if (!a.date_debut) return false;
            const m = new Date(a.date_debut).getMonth();
            return m >= qStart && m < qStart + 3;
        });
    }

    // Apply domaine filter
    if (F.domaine) {
        allActivities = allActivities.filter(a => a.domaine_id_resolved === F.domaine);
    }

    // Apply secteur filter
    if (F.secteur) {
        allActivities = allActivities.filter(a =>
            (a.secteur_id || _execSecteurDe(a.prestataire_id)) === F.secteur);
    }

    // Apply prestataire filter
    if (F.prestataire) {
        allActivities = allActivities.filter(a => a.prestataire_id === F.prestataire);
    }

    // Apply search filter
    if (F.search) {
        const s = F.search.toLowerCase();
        allActivities = allActivities.filter(a =>
            (a.objet || '').toLowerCase().includes(s) ||
            (a.prestataire_nom || '').toLowerCase().includes(s) ||
            (a.type_supervision || '').toLowerCase().includes(s)
        );
    }
    return allActivities;
}

// Constatations que les mêmes filtres retiennent.
export function _execSgConstatations(F: FiltresExec, constatations: ConstaTableau[]): ConstaTableau[] {
    let filteredConstatations = [...constatations];
    if (F.annee) {
        filteredConstatations = filteredConstatations.filter(c => {
            const y = (c.date_creation || c.date_ouverture || '').substring(0, 4);
            return y === String(F.annee);
        });
    }
    if (F.trimestre) {
        filteredConstatations = filteredConstatations.filter(c => {
            const d = c.date_creation || c.date_ouverture || '';
            if (d.length < 7) return false;
            return String(Math.ceil(parseInt(d.slice(5, 7)) / 3)) === String(F.trimestre);
        });
    }
    if (F.domaine) {
        filteredConstatations = filteredConstatations.filter(c => c.domaine_id === F.domaine);
    }
    if (F.secteur) {
        filteredConstatations = filteredConstatations.filter(c =>
            (c.secteur_id || _execSecteurDe(c.prestataire_id)) === F.secteur);
    }
    if (F.prestataire) {
        filteredConstatations = filteredConstatations.filter(c => c.prestataire_id === F.prestataire);
    }
    if (F.search) {
        const cs = F.search.toLowerCase();
        filteredConstatations = filteredConstatations.filter(c =>
            (c.reference || '').toLowerCase().includes(cs) ||
            (c.titre || '').toLowerCase().includes(cs) ||
            (c.description || '').toLowerCase().includes(cs) ||
            (c.prestataire_nom || '').toLowerCase().includes(cs)
        );
    }
    return filteredConstatations;
}

// Mesures des cartes : activités clôturées, constatations en vigueur,
// ouvertes, critiques, émises hors activité, hors délai.
export function _execSgIndicateurs(allActivities: ActiviteRetenue[], filteredConstatations: ConstaTableau[]) {
    const totalAct = allActivities.length;
    const closedAct = allActivities.filter(a => a.statut === 'cloture' || a.statut === 'cloturee').length;
    const tauxClotureAct = totalAct > 0 ? Math.round((closedAct / totalAct) * 100) : 0;

    // Les cartes portent sur les constatations en vigueur : brouillons,
    // soumissions et rejets en étaient jusqu'ici comptés comme « ouvertes ».
    const constEnVigueur = filteredConstatations.filter(_execConstaEnVigueur);
    const totalConst = constEnVigueur.length;
    const closedConst = constEnVigueur.filter(c => c.statut === 'soldee').length;
    const tauxClotureConst = totalConst > 0 ? Math.round((closedConst / totalConst) * 100) : 0;

    const ouvertes = constEnVigueur.filter(c => c.statut !== 'soldee');
    const fncOuvertes = ouvertes.length;
    const fncCritiques = ouvertes.filter(c => (c.criticite || c.gravite || '').toLowerCase() === 'critique').length;
    // Part des constatations émises hors activité de supervision.
    const horsActivite = constEnVigueur.filter(_execConstaHorsActivite).length;
    const horsActiviteOuvertes = ouvertes.filter(_execConstaHorsActivite).length;

    // Constatations dont le délai de traitement est dépassé.
    const fncHorsDelai = ouvertes.filter(c => {
        const j = joursAvant(_execConstaEcheance(c));
        return j !== null && j < 0;
    }).length;

    return {
        totalAct, closedAct, tauxClotureAct,
        constEnVigueur, totalConst, closedConst, tauxClotureConst,
        fncOuvertes, fncCritiques, horsActivite, horsActiviteOuvertes, fncHorsDelai,
    };
}

// Rattachement de chaque prestataire (domaine + secteur + nom), pour résoudre
// les éléments qui ne portent pas directement ces infos (dossiers et
// constatations clôturés).
// Secteur d'un prestataire, tel que le référentiel le rattache. Les
// constatations et les dossiers ne portent pas de secteur : c'est par là que
// le filtre les retient.
export function _execSecteurDe(prestataireId: unknown): string {
    const p = (EXEC_STATE.data.prestataires || []).find(x => x.id === prestataireId);
    return (p && p.secteur_id) || '';
}

export function _execSgRattachements(secteurs: { id?: string; domaine_id?: string }[]): Record<string, Rattachement> {
    const prestDomaineLookup: Record<string, Rattachement> = {};
    (EXEC_STATE.data.prestataires || []).forEach(p => {
        const sec = secteurs.find(s => s.id === p.secteur_id);
        prestDomaineLookup[p.id as string] = {
            domaine_id: (p.domaine_id || (sec ? sec.domaine_id : '')) as string,
            secteur_id: p.secteur_id || '',
            nom: (p.nom || p.trigramme || p.id) as string
        };
    });
    return prestDomaineLookup;
}

// ── Activités : ce qui reste à déclencher, ce qui a pris du retard ──
// La répartition du menu « États » fait foi : mêmes délais, mêmes règles,
// mêmes chiffres d'un écran à l'autre.
export function _execSgADeclencher(F: FiltresExec, mesPrest: string[] | null, prestDomaineLookup: Record<string, Rattachement>) {
    const etats = typeof window.execEtatsRepartir === 'function' ? window.execEtatsRepartir() : null;
    const ligneRetenue = (l: LigneADeclencher): boolean => {
        const pId = l.prestataire_id || '';
        if (mesPrest && !mesPrest.includes(pId)) return false;
        if (F.prestataire && pId !== F.prestataire) return false;
        if (F.domaine && (prestDomaineLookup[pId] || {}).domaine_id !== F.domaine) return false;
        if (F.secteur && (l.secteur_id || (prestDomaineLookup[pId] || {}).secteur_id) !== F.secteur) return false;
        const debut = String(l.debut || '');
        if (F.annee && debut.slice(0, 4) !== String(F.annee)) return false;
        if (F.trimestre) {
            if (debut.length < 7) return false;
            if (String(Math.ceil(parseInt(debut.slice(5, 7)) / 3)) !== String(F.trimestre)) return false;
        }
        return true;
    };
    // Les activités qui attendent d'être déclenchées se partagent en deux :
    // celles dont la date de début est passée — en retard — et celles qui
    // restent à planifier dans l'horizon.
    const attente = etats ? (etats.aDeclencher as LigneADeclencher[]).filter(ligneRetenue) : [];
    const aujourdhuiIso = jour();
    const actEnRetard = attente.filter((l) => String(l.debut || '') < aujourdhuiIso).length;
    const aDeclencher = attente.filter((l) => String(l.debut || '') >= aujourdhuiIso);
    const horizonMois = (typeof EXEC_ETATS !== 'undefined' && EXEC_ETATS.delais
        && EXEC_ETATS.delais.horizon_a_declencher) || 3;
    return { aDeclencher, actEnRetard, horizonMois };
}

// Closed execution dossiers — the authoritative "activité réalisée clôturée" counter.
// NB: backend already scopes /dossiers for M3_Prestataire (only closed + own prestataire),
// so we must NOT re-filter by scopedPid here (it may be empty when cached localStorage
// didn't persist prestataire_id — we rely on server-side scoping instead).
export function _execSgDossiersClos(F: FiltresExec, dossiers: DossierTableau[] | null | undefined, mesPrest: string[] | null, prestDomaineLookup: Record<string, Rattachement>): DossierTableau[] {
    let closedDossiers = (dossiers || []).filter(d => d.statut === 'cloture');
    if (mesPrest) {
        closedDossiers = closedDossiers.filter(d => !d.prestataire_id || mesPrest.includes(d.prestataire_id));
    }
    // Cohérence avec les filtres du tableau de bord (domaine / prestataire / année / trimestre).
    if (F.prestataire) {
        closedDossiers = closedDossiers.filter(d => d.prestataire_id === F.prestataire);
    }
    if (F.domaine) {
        closedDossiers = closedDossiers.filter(d =>
            (prestDomaineLookup[d.prestataire_id as string] || {}).domaine_id === F.domaine);
    }
    if (F.secteur) {
        closedDossiers = closedDossiers.filter(d =>
            (d.secteur_id || (prestDomaineLookup[d.prestataire_id as string] || {}).secteur_id) === F.secteur);
    }
    if (F.annee) {
        closedDossiers = closedDossiers.filter(d =>
            String(d.date_fin_execution || d.date_creation || '').slice(0, 4) === String(F.annee));
    }
    if (F.trimestre) {
        closedDossiers = closedDossiers.filter(d => {
            const dt = String(d.date_fin_execution || d.date_creation || '');
            if (dt.length < 7) return false;
            return String(Math.ceil(parseInt(dt.slice(5, 7)) / 3)) === String(F.trimestre);
        });
    }
    return closedDossiers;
}

// Groupement : domaineMap[dId][sId][pId] = { activities, prestataire_nom }.
// Regroupement prestataire-centré : chaque prestataire apparaît dans un seul
// groupe Domaine→Secteur (déduit de son rattachement), ce qui garantit que
// les décomptes correspondent aux listes des menus dédiés.
export function _execSgRegrouper(allActivities: ActiviteRetenue[], closedDossiers: DossierTableau[], filteredConstatations: ConstaTableau[], prestDomaineLookup: Record<string, Rattachement>, secteurToDomaine: Record<string, string>) {
    const domaineMap: CarteDomaines = {};
    const resolveSecteur = (obj: { secteur_id?: string } | null | undefined, fallbackPid: string): string => {
        if (obj && obj.secteur_id) return obj.secteur_id;
        const info = prestDomaineLookup[fallbackPid] || {};
        return info.secteur_id || 'unknown';
    };
    const ensureEntry = (dId: string, sId: string, pId: string, pNom: string | undefined): void => {
        if (!domaineMap[dId]) domaineMap[dId] = {};
        if (!domaineMap[dId][sId]) domaineMap[dId][sId] = {};
        if (!domaineMap[dId][sId][pId]) domaineMap[dId][sId][pId] = { activities: [], prestataire_nom: pNom || pId };
    };
    allActivities.forEach(a => {
        const pId = a.prestataire_id || 'unknown';
        const pInfo = prestDomaineLookup[pId] || {};
        const dId = pInfo.domaine_id || a.domaine_id_resolved || 'unknown';
        const sId = pInfo.secteur_id || resolveSecteur(a, pId);
        ensureEntry(dId, sId, pId, a.prestataire_nom);
        domaineMap[dId]![sId]![pId]!.activities.push(a);
    });

    const resolveDossierDomaine = (d: DossierTableau): string => {
        const pInfo = prestDomaineLookup[d.prestataire_id as string] || {};
        return d.domaine_id
            || secteurToDomaine[d.secteur_id as string]
            || pInfo.domaine_id
            || 'unknown';
    };
    closedDossiers.forEach(d => {
        const pInfo = prestDomaineLookup[d.prestataire_id as string] || {};
        const dId = pInfo.domaine_id || resolveDossierDomaine(d);
        const pId = d.prestataire_id || 'unknown';
        const sId = pInfo.secteur_id || resolveSecteur(d, pId);
        ensureEntry(dId, sId, pId, d.prestataire_nom || pInfo.nom);
    });
    filteredConstatations.filter(c => EXEC_CONSTA_EN_VIGUEUR.has(c.statut || '')).forEach(c => {
        const pInfo = prestDomaineLookup[c.prestataire_id as string] || {};
        const pId = c.prestataire_id || 'unknown';
        const dId = pInfo.domaine_id || c.domaine_id || secteurToDomaine[c.secteur_id as string] || 'unknown';
        const sId = pInfo.secteur_id || resolveSecteur(c, pId);
        ensureEntry(dId, sId, pId, c.prestataire_nom || pInfo.nom);
    });
    return { domaineMap, resolveSecteur, resolveDossierDomaine };
}

// Colonnes de criticité : le référentiel du module en décide — il se règle
// au menu Paramètres. Les trois niveaux étaient écrits en dur : une
// quatrième criticité aurait compté au total sans colonne où se lire. Les
// clés restent celles enregistrées sur une constatation, en minuscules.
export function _execSgCriticites() {
    const critRef = (EXEC_STATE.data.criticites || [])
        .filter(c => (c.statut || 'actif') !== 'inactif')
        .sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
    const critLibelle: Record<string, string | undefined> = {};
    critRef.forEach((c) => {
        const cle = String(c.item || c.alias || c.libelle || c.nom || '').toLowerCase();
        if (cle) critLibelle[cle] = c.item || c.alias || c.libelle || c.nom;
    });
    const criticites = Object.keys(critLibelle).length
        ? Object.keys(critLibelle) : ['critique', 'majeure', 'mineure'];
    return { criticites, critLibelle };
}

// Stats par prestataire (activités + constatations par criticité), et leur
// agrégat en totaux de secteur, de domaine ou d'ensemble.
export function _execSgCalculs(domaineMap: CarteDomaines, filteredConstatations: ConstaTableau[], activiteRealisee: (a: ActiviteRetenue) => boolean, criticites: string[]) {
    const computePrestStats = (dId: string, sId: string, pId: string): StatsPrest => {
        const entry = domaineMap[dId]![sId]![pId]!;
        // Activités planifiées : liste "Activités de Supervision" du prestataire.
        const planned = entry.activities.length;
        // Activités réalisées : parmi ces mêmes activités, celles dont le
        // rapport a été transmis — le quatrième niveau d'avancement, celui
        // que le tableau de bord et les tables du module emploient partout.
        const closed = entry.activities.filter(activiteRealisee).length;
        const execRate = planned > 0 ? Math.round((closed / planned) * 100) : 0;

        // Constatations : décompte par criticité depuis la table du sous-menu "Suivi".
        const pConsts = filteredConstatations.filter(c =>
            c.prestataire_id === pId && EXEC_CONSTA_EN_VIGUEUR.has(c.statut || ''));
        const totalPConst = pConsts.length;
        const totalPClosed = pConsts.filter(c => c.statut === 'soldee').length;
        const constByCrit: Record<string, ParCriticite> = {};
        criticites.forEach(cr => {
            const matching = pConsts.filter(c => ((c.criticite || c.gravite || '') + '').toLowerCase() === cr);
            const matchClosed = matching.filter(c => c.statut === 'soldee').length;
            constByCrit[cr] = {
                count: matching.length,
                closed: matchClosed,
                rate: matching.length > 0 ? Math.round((matchClosed / matching.length) * 100) : 0
            };
        });
        const totalClotRate = totalPConst > 0 ? Math.round((totalPClosed / totalPConst) * 100) : 0;
        return {
            prestataire_nom: entry.prestataire_nom,
            planned, closed, execRate,
            constByCrit, totalPConst, totalPClosed, totalClotRate
        };
    };

    const aggregate = (statsList: StatsPrest[]): Agregat => {
        const agg: Agregat = { planned: 0, closed: 0, totalPConst: 0, totalPClosed: 0 };
        const byCrit: Record<string, ParCriticite> = {};
        criticites.forEach(cr => { byCrit[cr] = { count: 0, closed: 0 }; });
        statsList.forEach(s => {
            agg.planned += s.planned;
            agg.closed += s.closed;
            agg.totalPConst += s.totalPConst;
            agg.totalPClosed += s.totalPClosed;
            criticites.forEach(cr => {
                byCrit[cr]!.count += s.constByCrit[cr]!.count;
                byCrit[cr]!.closed += s.constByCrit[cr]!.closed;
            });
        });
        agg.execRate = agg.planned > 0 ? Math.round((agg.closed / agg.planned) * 100) : 0;
        agg.totalClotRate = agg.totalPConst > 0 ? Math.round((agg.totalPClosed / agg.totalPConst) * 100) : 0;
        agg.byCrit = byCrit;
        return agg;
    };
    return { computePrestStats, aggregate };
}
