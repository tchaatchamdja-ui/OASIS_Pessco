// OASIS — « Profils de Risque » (PR) — la fiche d'une évaluation : le circuit de validation, le cycle, la réévaluation, le retrait, et les classeurs
// (ADR-003, 5.c — n° 5.f.135).
//
// Une partie de `pr-evaluation-fiche.js`, convertie à la lettre : le balisage est
// rendu caractère pour caractère, chaque requête part avec le même corps. Le
// document imprimé reste en français seulement : la maîtrise d'ouvrage l'a
// tranché le 3 octobre 2026, ce n'est pas un oubli.
import { requis, t } from './partage';
import { MODULE_API } from './adresse';
import { _persistPendingComments } from './fiche-comptes-rendus';
import { saveEvalScores } from './fiche-notes';
import type { DonneesErreur } from '../socle/commun';
import { openEvalDetail } from './fiche-reunions';

// Designated non-validator submits their private draft → promote to published
// notes_per_evaluator so the validator/administrator can see and continue the workflow.
export async function soumettreMesNotes(evalId: string): Promise<void> {
    const ev = requis('APP_STATE').data!.evaluations!.find(e => e.id === evalId);
    if (!ev) return;
    const uid = requis('APP_STATE').user?.id;
    if (!uid) return;
    if (!(ev.evaluateurs_designes || []).includes(uid)) {
        window.showToast(t('not_designated'), 'error');
        return;
    }
    // Verify completeness on the draft (Perf + Comp for this user)
    const D = requis('APP_STATE').data!;
    const sas = (D.sousActivites || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const perfInds = (D.indPerf || []).filter(i => i.actif !== false);
    const compInds = (D.indComplex || []).filter(i => i.actif !== false && sas.some(sa => sa.id === i.sous_activite_id));
    const draftPerf = ev.notes_per_evaluator_draft?.perf?.[uid] || {};
    const draftComp = ev.notes_per_evaluator_draft?.comp?.[uid] || {};
    // Une note absente n'est pas « > 0 » : les `as` ne changent pas la comparaison.
    const perfMissing = perfInds.filter(ind => !((draftPerf[ind.id] as number) > 0));
    const compMissing = compInds.filter(ind => !((draftComp[ind.id] as number) > 0));
    if (perfMissing.length || compMissing.length) {
        window.showToast(t('submit_missing_scores', perfMissing.length, compMissing.length), 'error');
        return;
    }
    if (!await requis('oasisConfirmer')(t('confirmer_soumettre_notes'))) return;

    // Promote draft → published for this user, then clear the draft slot
    if (!ev.notes_per_evaluator || typeof ev.notes_per_evaluator !== 'object') ev.notes_per_evaluator = {};
    if (!ev.notes_per_evaluator.perf) ev.notes_per_evaluator.perf = {};
    if (!ev.notes_per_evaluator.comp) ev.notes_per_evaluator.comp = {};
    ev.notes_per_evaluator.perf[uid] = { ...draftPerf };
    ev.notes_per_evaluator.comp[uid] = { ...draftComp };
    if (ev.notes_per_evaluator_draft?.perf) delete ev.notes_per_evaluator_draft.perf[uid];
    if (ev.notes_per_evaluator_draft?.comp) delete ev.notes_per_evaluator_draft.comp[uid];

    try {
        await window.api(`${MODULE_API}/evaluations/${evalId}`, {
            method: 'PUT',
            body: JSON.stringify({
                notes_per_evaluator: ev.notes_per_evaluator || {},
                notes_per_evaluator_draft: ev.notes_per_evaluator_draft || {}
            })
        });
        window.showToast(t('scores_submitted'), 'success');
        await requis('loadAllData')();
        requis('renderPage')();
        openEvalDetail(evalId);
    } catch (e) {
        window.showToast(t('submit_error', (e as Error).message || e), 'error');
    }
}

// ── Phase 4 — Workflow validation directeur (4.2.2.f) ──
export async function soumettreDirecteur(evalId: string): Promise<void> {
    if (!await requis('oasisConfirmer')(t('confirmer_soumettre_evaluation'))) return;
    try {
        await _persistPendingComments(evalId);
        await saveEvalScores(evalId);
        await window.api(`${MODULE_API}/evaluations/${evalId}/soumettre-directeur`, { method: 'POST' });
        await requis('loadAllData')(); requis('renderPage')();
        window.showToast(t('submitted_validation'));
    } catch (e) { window.showToast((e as Error).message, 'error'); }
}

export async function decisionDirecteur(evalId: string, decision: string): Promise<void> {
    // Always capture any pending comments before transitioning workflow
    await _persistPendingComments(evalId);
    const promptByDecision: Record<string, string | undefined> = {
        valider:  'Commentaire de validation (facultatif) :',
        accepter: 'Commentaire d\'acceptation (facultatif) :',
        renvoyer: 'Motif du renvoi (obligatoire) :',
        rejeter:  'Motif du rejet (obligatoire) :',
        cloturer: 'Commentaire de clôture (facultatif) :'
    };
    const successMsg: Record<string, string | undefined> = {
        valider: 'Évaluation validée',
        accepter: 'Évaluation acceptée — onglet Réunion prestataire disponible',
        renvoyer: 'Évaluation renvoyée',
        rejeter: 'Évaluation rejetée',
        cloturer: 'Réunion prestataire clôturée — vous pouvez valider'
    };
    const requiresMotif = (decision === 'renvoyer' || decision === 'rejeter');
    if (requiresMotif && decision === 'rejeter' && !await requis('oasisConfirmer')(t('confirmer_rejet_evaluation'))) return;
    if (requiresMotif && decision === 'renvoyer' && !await requis('oasisConfirmer')(t('confirmer_renvoi_observations'))) return;
    if (decision === 'cloturer' && !await requis('oasisConfirmer')(t('confirmer_cloture_reunion'))) return;
    // ── « Accepter » ne demandait rien ──
    //
    // Le renvoi, le rejet et la clôture demandaient chacun une confirmation
    // **et** un texte ; l'acceptation partait d'un seul clic, sans rien à
    // relire. C'est pourtant une décision d'autorité : elle ouvre l'onglet de
    // la réunion prestataire, et le circuit ne revient pas en arrière de
    // lui-même. Relevé par la ronde du 3 novembre 2026 — *une invite qu'on
    // attend et qui ne vient pas est une mesure, pas une panne* — et corrigé
    // sur décision de la maîtrise d'ouvrage le 4 novembre.
    //
    // Elle est alignée sur la clôture, son plus proche voisin : une
    // confirmation qui dit ce que l'acte entraîne, et un commentaire
    // facultatif. Le motif reste obligatoire pour les deux seules décisions qui
    // arrêtent ou reculent le circuit.
    if (decision === 'accepter' && !await requis('oasisConfirmer')(t('confirmer_acceptation_evaluation'))) return;
    const commentaire = (await requis('oasisSaisir')(promptByDecision[decision],
        { requis: requiresMotif })) || '';
    if (requiresMotif && !commentaire.trim()) {
        window.showToast(t('reason_required_for', decision), 'error'); return;
    }
    try {
        await window.api(`${MODULE_API}/evaluations/${evalId}/decision-directeur`, {
            method: 'POST', body: JSON.stringify({ decision, commentaire })
        });
        // Keep the slicer open for intermediate states; close on terminal states
        const terminal = (decision === 'valider' || decision === 'rejeter');
        if (terminal) requis('closeSlicer')();
        await requis('loadAllData')();
        requis('renderPage')();
        if (!terminal) openEvalDetail(evalId);
        window.showToast(successMsg[decision] || 'OK');
    } catch (e) { window.showToast((e as Error).message, 'error'); }
}

// Update Début/Fin Cycle on a validated evaluation. When Début changes, Fin is
// auto-recalculated as Début + csrbo months (admin/validateur may override Fin manually).
export async function updateCycleDate(evalId: string, kind: string, value: string, csrbo: number | string, champ?: HTMLElement | null): Promise<void> {
    const ev = requis('APP_STATE').data!.evaluations!.find(e => e.id === evalId);
    if (!ev) return;
    // Règle commune : le cycle ne se ferme pas avant de s'ouvrir. Les deux
    // champs se saisissent côte à côte, sans identifiant — on les prend là.
    const bande = champ && champ.closest ? champ.closest('div') : null;
    const dates = bande ? [...bande.querySelectorAll<HTMLInputElement>('input[type="date"]')] : [];
    // Deux champs, vérifié juste avant : les `as` le disent.
    if (dates.length === 2 && !window.oasisDatesValider({ debut: dates[0] as HTMLInputElement, fin: dates[1] as HTMLInputElement })) {
        requis('renderPage')();
        return;
    }
    if (!requis('prCanValidate')(ev.secteur_id)) {
        window.showToast(t('cycle_dates_reserved'), 'error');
        requis('renderPage')();
        return;
    }
    const payload: { date_debut_cycle?: string | null; date_fin_cycle?: string | null } = {};
    if (kind === 'debut') {
        payload.date_debut_cycle = value || null;
        // Auto-recompute Fin = Début + csrbo months
        if (value && csrbo) {
            const dt = new Date(value + 'T00:00:00');
            if (!isNaN(dt.getTime())) {
                // `parseInt` lit la chaîne d'un nombre : `String` le dit, sans rien changer.
                dt.setMonth(dt.getMonth() + parseInt(String(csrbo)));
                payload.date_fin_cycle = window.oasisJour(dt);
            }
        } else if (!value) {
            payload.date_fin_cycle = null;
        }
    } else if (kind === 'fin') {
        payload.date_fin_cycle = value || null;
    }
    try {
        await window.api(`${MODULE_API}/evaluations/${evalId}`, {
            method: 'PUT', body: JSON.stringify(payload)
        });
        // Reflect locally without full reload to avoid losing scroll
        Object.assign(ev, payload);
        requis('renderPage')();
    } catch (e) {
        window.showToast(t('dates_save_error', (e as Error).message || e), 'error');
    }
}

// ── Phase 8 — Réévaluation (4.3) ──
export async function reevaluerEval(evalId: string): Promise<void> {
    const motif = await requis('oasisSaisir')(t('motif_reevaluation'), { titre: t('reevaluer_titre'), valeur: t('fin_de_cycle') });
    if (!motif) return;
    try {
        const res = await window.api(`${MODULE_API}/evaluations/${evalId}/reevaluer`, {
            method: 'POST', body: JSON.stringify({ motif })
        });
        requis('closeSlicer')(); await requis('loadAllData')();
        requis('APP_STATE').currentPage = 'evaluations';
        requis('APP_STATE').currentSub = 'eval_indicateurs';
        requis('renderPage')();
        window.showToast(t('new_revision'));
    } catch (e) {
        window.showToast((e as Error).message === 'privilege_insuffisant'
            ? t('reevaluation_privilege')
            : ((e as Error).message === 'reevaluation_deja_lancee' ? t('reevaluation_en_cours') : (e as Error).message), 'error');
    }
}

export async function deleteEval(evalId: string): Promise<void> {
    const _ev = (requis('APP_STATE').data!.evaluations || []).find(e => e.id === evalId);
    if (_ev && !requis('prCanSupprimerEval')(_ev)) {
        window.showToast(t('delete_reserved'), 'error');
        return;
    }
    if (!await requis('oasisConfirmer')(t('confirm_delete'))) return;
    try {
        await window.api(`${MODULE_API}/evaluations/${evalId}`, { method: 'DELETE' });
        await requis('loadAllData')();
        requis('renderPage')();
        window.showToast('OK');
    } catch (e) { window.showToast((e as Error).message, 'error'); }
}


// ── Evaluation Export/Import ──
// ── Un téléchargement passe par une navigation, jamais par un clic fabriqué ──
//
// `oasisTelecharger` mène la fenêtre à l'adresse ; le navigateur reçoit
// `Content-Disposition: attachment` et enregistre le fichier sans quitter la
// page. Le patron qu'elle remplace — `await fetch`, `await blob`, puis une ancre
// fabriquée qu'on clique — **échoue sans bruit**, l'attente du serveur épuisant
// l'activation utilisateur qui autorise l'enregistrement (socle,
// `frontend/socle/utils.ts`).
//
// Il n'y a donc **rien à attendre ici, et rien à lire** : pas de `async`, pas de
// `try`, pas de toast de réussite sur un fichier qu'on n'a pas vu arriver. Le
// nom de la pièce vient de l'en-tête, et un refus est affiché par le navigateur
// en page lisible (`src/telechargement.js`).
export function exportEvalExcel(evalId: string): void {
    window.oasisTelecharger(`${MODULE_API}/evaluations/${evalId}/export-excel`);
}

// Même rapport que « Exporter PDF » de la liste : fenêtre d'impression
export function exportEvalPDF(evalId: string): void {
    requis('exportEvalReport')(evalId, 'pdf');
}

export async function importEvalExcel(event: Event, evalId: string, type: string): Promise<void> {
    const champFichier = event.target as HTMLInputElement;
    const file = (champFichier.files as FileList)[0];
    if (!file) return;
    try {
        const fileB64 = await requis('fileToBase64')(file);
        const res = await fetch(`${MODULE_API}/evaluations/${evalId}/import-excel`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fileB64, type })
        });
        if (!res.ok) {
            const d = await res.json().catch(() => ({})) as DonneesErreur & { error?: string };
            throw new Error(d.error === 'evaluation_verrouillee'
                ? t('evaluation_verrouillee_import')
                : window.oasisMessageErreur(d, res.status, t('import_refuse')));
        }
        const d = await res.json().catch(() => ({})) as { updated?: number };
        champFichier.value = '';
        requis('closeModal')();
        await requis('loadAllData')();
        requis('renderPage')();
        window.showToast(t('import_scores', d.updated || 0), 'success');
    } catch (e) { window.showToast((e as Error).message, 'error'); }
}
