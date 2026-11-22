// OASIS — « Profils de Risque » (PR) — la fiche d'une évaluation : son contexte — l'évaluation, la portée du compte, les indicateurs et les totaux
// (ADR-003, 5.c — n° 5.f.135).
//
// Une partie de `pr-evaluation-fiche.js`, convertie à la lettre : le balisage est
// rendu caractère pour caractère, chaque requête part avec le même corps. Le
// document imprimé reste en français seulement : la maîtrise d'ouvrage l'a
// tranché le 3 octobre 2026, ce n'est pas un oubli.
import type { EvaluationPr, IndicateurPr } from './formes';
import { requis, t } from './partage';

/** Le champ des notes d'un axe. */
export type CleNotes = 'notes_conf' | 'notes_perf' | 'notes_comp';
/** Le statut d'un indicateur noté par plusieurs évaluateurs. */
export interface StatutIndicateur { status: string; votes: number[] }

declare global {
  interface Window {
    /** L'onglet ouvert de la fiche d'évaluation. */
    _evalDetailTab?: string;
  }
}

/** Le contexte de la fiche, tel que `_prEvalContexte` le rend. */
export type ContexteFiche = NonNullable<ReturnType<typeof _prEvalContexte>>;


// L'écran le plus dense du module : on sépare ce qui se calcule (les droits de
// l'utilisateur, les indicateurs, les totaux) de ce qui s'écrit (le corps de la
// fiche, puis sa barre d'actions). Les deux fabriques reçoivent le contexte.

// Contexte de la fiche : évaluation, portée de l'utilisateur, indicateurs et totaux.
// Renvoie `null` quand l'évaluation n'existe pas.
export function _prEvalContexte(evalId: string) {
    const D = requis('APP_STATE').data!;
    const trouvee = (D.evaluations || []).find(e => e.id === evalId);
    if (!trouvee) return null;
    // Les fonctions déclarées plus bas ne voient pas la vérification : une
    // `const` non facultative la leur porte, sans rien changer à l'exécution.
    const ev: EvaluationPr = trouvee;
    const prest = (D.prestataires || []).find(p => p.id === ev.prestataire_id);
    const sect = ((D._rawSecteurs || D.secteurs) || []).find(s => s.id === ev.secteur_id);
    // Use the raw (unfiltered) sub-activity list so designated evaluators outside
    // the eval's domain still see the full structure on Conformité / Complexité tabs.
    const sas = ((D._rawSousActivites || D.sousActivites) || []).filter(sa => sa.secteur_id === ev.secteur_id);
    const indices = D.indices || {};
    const canEditDomain = requis('APP_STATE').allowedSecteurs === null || (requis('APP_STATE').allowedSecteurs || []).includes(ev.secteur_id as string);
    // Consolidation override: when active, indicators stay editable even if soumis_directeur
    // After save, a "consolidation_locked" flag forces read-only regardless of statut.
    const _consolKey = 'pr_consol_' + evalId;
    const _consolLockKey = 'pr_consol_locked_' + evalId;
    const _consolActive = !!localStorage.getItem(_consolKey);
    const _consolLocked = !!localStorage.getItem(_consolLockKey);
    const isReadonly = ['valide', 'cloturee', 'rejetee'].includes(ev.statut as string)
        || (requis('APP_STATE').user?.role === 'Consultation')
        || !canEditDomain
        || (['soumis_directeur', 'acceptee'].includes(ev.statut as string) && !_consolActive)
        || (_consolLocked && !_consolActive);

    // ── Multi-evaluator: validator vs designated evaluator ──
    const currentUserId = requis('APP_STATE').user?.id || '';
    const isValidator = requis('prCanValidate')(ev.secteur_id);
    if (!ev.evaluateurs_designes || !Array.isArray(ev.evaluateurs_designes)) ev.evaluateurs_designes = [];
    if (!ev.notes_per_evaluator || typeof ev.notes_per_evaluator !== 'object') ev.notes_per_evaluator = {};
    if (!ev.notes_per_evaluator.perf) ev.notes_per_evaluator.perf = {};
    if (!ev.notes_per_evaluator.comp) ev.notes_per_evaluator.comp = {};
    if (!ev.notes_per_evaluator_draft || typeof ev.notes_per_evaluator_draft !== 'object') ev.notes_per_evaluator_draft = {};
    if (!ev.notes_per_evaluator_draft.perf) ev.notes_per_evaluator_draft.perf = {};
    if (!ev.notes_per_evaluator_draft.comp) ev.notes_per_evaluator_draft.comp = {};
    const isDesignated = (ev.evaluateurs_designes || []).includes(currentUserId);
    const isDraftMode = isDesignated && !isValidator; // designated evaluator who is not validator → private brouillon

    // Store active tab for this modal — default to "Généralités"
    if (!window._evalDetailTab) window._evalDetailTab = 'generalites';

    // Helper to render criteria rows with color coding
    function renderEvalCriteria(ind: IndicateurPr, isComplexity?: boolean): string {
        const rows = [];
        if (ind.c1) {
            const cls = isComplexity ? 'criteria-score-1-good' : 'criteria-score-1-bad';
            rows.push(`<div class="eval-criteria-row ${cls}"><span class="cr-score">1</span><span class="cr-text">${ind.c1}</span></div>`);
        }
        if (ind.c2) {
            rows.push(`<div class="eval-criteria-row criteria-score-2-mid"><span class="cr-score">2</span><span class="cr-text">${ind.c2}</span></div>`);
        }
        if (ind.c3) {
            const cls = isComplexity ? 'criteria-score-3-bad' : 'criteria-score-3-good';
            rows.push(`<div class="eval-criteria-row ${cls}"><span class="cr-score">3</span><span class="cr-text">${ind.c3}</span></div>`);
        }
        return rows.length ? `<div class="eval-criteria-list">${rows.join('')}</div>` : '';
    }

    // Helper to render one indicator card with criteria + score buttons
    // For Perf/Comp the scoring rules differ per role:
    //   - Validator: clicks set the FINAL note (notes_perf/notes_comp) AND sees each evaluator's note
    //   - Designated evaluator (non-validator): clicks set ONLY their own slot in notes_per_evaluator
    //   - Other users: read-only view of the final note
    function renderEvalIndicator(ind: IndicateurPr, noteField: CleNotes, noteKey: string, isComplexity?: boolean): string {
        const isPerfOrComp = (noteField === 'notes_perf' || noteField === 'notes_comp');
        const slot = (noteField === 'notes_perf') ? 'perf' : (noteField === 'notes_comp' ? 'comp' : null);
        let note: number = 0;
        let writeMode = 'final'; // 'final' (notes_perf/notes_comp) | 'evaluator' (notes_per_evaluator)
        let canScore = !isReadonly;

        if (isPerfOrComp && slot) {
            if (isValidator) {
                note = ev[noteField]?.[noteKey] || 0;
                writeMode = 'final';
            } else if (isDesignated) {
                // Private draft: each evaluator sees only their own notes (not visible to validator/admin)
                // If already submitted (published), show the published value and lock editing.
                // Posés plus haut s'ils manquaient : les deux `!` le disent.
                const publishedNote = ev.notes_per_evaluator![slot]?.[currentUserId]?.[noteKey] || 0;
                const draftNote = ev.notes_per_evaluator_draft![slot]?.[currentUserId]?.[noteKey] || 0;
                if (publishedNote > 0) {
                    note = publishedNote;
                    canScore = false; // already submitted — read-only for this evaluator
                } else {
                    note = draftNote;
                    writeMode = 'evaluator_draft';
                }
            } else {
                // Not validator, not designated → read-only of final note
                note = ev[noteField]?.[noteKey] || 0;
                canScore = false;
            }
        } else {
            // Conformity: only Validateur/Administrateur can score (§4.2.2.c — chef service)
            note = ev[noteField]?.[noteKey] || 0;
            if (!isValidator) canScore = false;
        }

        // For validator on Perf/Comp: status badge + line of evaluators' individual notes
        let evalsLine = '';
        if (isValidator && isPerfOrComp && slot && (ev.evaluateurs_designes || []).length) {
            const compiled = compileIndicatorStatus(slot, noteKey);
            const badgeMap: Record<string, { color: string; txt: string } | undefined> & { pending: { color: string; txt: string } } = {
                consensus: { color:'#059669', txt:'Consensus' },
                discuss:   { color:'#d97706', txt:'À discuter (majorité)' },
                reevaluate:{ color:'#dc2626', txt:'À réévaluer' },
                pending:   { color:'#6b7280', txt:'En attente' }
            };
            const b = badgeMap[compiled.status] || badgeMap.pending;
            const badge = `<span style="background:${b.color}20;color:${b.color};border:1px solid ${b.color}55;border-radius:4px;padding:0.05rem 0.4rem;font-size:0.7rem;font-weight:700;margin-right:0.5rem;">${b.txt}</span>`;
            const items = ev.evaluateurs_designes!.map(uid => {
                const n = ev.notes_per_evaluator![slot]?.[uid]?.[noteKey];
                return `<span style="margin-right:0.65rem;">${_escapeHtml(requis('evalUserLabel')(uid))}: <strong>${n || '-'}</strong></span>`;
            }).join('');
            evalsLine = `<div style="font-size:0.72rem;color:var(--text-muted);padding:0.2rem 0 0 2.4rem;">${badge}${items}</div>`;
        }

        // Inline comment per indicator
        // - Editable when statut === 'soumis_directeur'
        // - Read-only and visible to ALL users from acceptance onwards (acceptee/cloturee/valide/rejetee)
        const cSlot = (noteField === 'notes_conf') ? 'conf' : (noteField === 'notes_perf' ? 'perf' : (noteField === 'notes_comp' ? 'comp' : null));
        if (!ev.commentaires_indicateurs || typeof ev.commentaires_indicateurs !== 'object') ev.commentaires_indicateurs = {};
        if (cSlot && !ev.commentaires_indicateurs[cSlot]) ev.commentaires_indicateurs[cSlot] = {};
        // L'axe vient d'être posé s'il manquait : le `!` le dit.
        const commentVal = (cSlot ? (ev.commentaires_indicateurs[cSlot]![noteKey] || '') : '');
        const isSoumis = (ev.statut === 'soumis_directeur');
        const commentEditable = isSoumis;
        const commentHasValue = !!commentVal.trim();
        const commentRowId = 'cmt_row_' + (evalId.slice(-6)) + '_' + (cSlot || 'x') + '_' + noteKey.replace(/[^a-zA-Z0-9]/g, '_');
        const taStyle = 'width:100%;padding:0.4rem;border:1px solid var(--border);border-radius:4px;background:var(--bg-card);font-size:0.85rem;font-family:inherit;line-height:1.4;min-height:2.8rem;resize:vertical;';
        let commentBlock = '';
        if (cSlot && (commentHasValue || commentEditable)) {
            if (commentHasValue || !commentEditable) {
                commentBlock = `<div id="${commentRowId}" style="margin-top:0.35rem;">
                    <textarea class="eval-indicator-comment" data-slot="${cSlot}" data-key="${noteKey}" rows="2" placeholder="Commentaire..." ${commentEditable ? '' : 'readonly'}
                        style="${taStyle}">${_escapeHtml(commentVal)}</textarea>
                </div>`;
            } else {
                commentBlock = `<div id="${commentRowId}" style="margin-top:0.35rem;">
                    <button class="btn btn-outline" onclick="_inlineCommentReveal('${commentRowId}','${cSlot}','${noteKey}')" style="padding:0.22rem 0.7rem;font-size:0.78rem;">${t('add_comment_btn')}</button>
                </div>`;
            }
        }

        return `<div class="eval-indicator">
            <div class="eval-indicator-header">
                <span class="ind-code">${ind.code}</span>
                <span class="ind-label">${ind.label}</span>
                <div class="score-selector${isComplexity ? ' inverse' : ''}">
                    ${[1,2,3].map(n => `<button class="score-btn ${note === n ? 'active-'+n : ''}" onclick="setScore('${evalId}','${noteField}','${noteKey}',${n},'${writeMode}')" ${canScore ? '' : 'disabled'}>${n}</button>`).join('')}
                </div>
            </div>
            ${evalsLine}
            ${renderEvalCriteria(ind, isComplexity)}
            ${commentBlock}
        </div>`;
    }
    function _escapeHtml(s: unknown): string { return window.oasisEsc(s); }

    // Phase 2 — Compile per-evaluator scores for an indicator (4.2.2.d)
    function compileIndicatorStatus(slot: 'perf' | 'comp', indKey: string): StatutIndicateur {
        const map = ev.notes_per_evaluator?.[slot] || {};
        const votes = (ev.evaluateurs_designes || [])
            .map(uid => map[uid]?.[indKey])
            // Le garde de type dit ce que le filtre établit, avec la même vérité.
            .filter((n): n is number => !!n && n > 0);
        if (votes.length === 0) return { status: 'pending', votes: [] };
        const unique = [...new Set(votes)];
        if (unique.length === 1) return { status: 'consensus', votes };
        if (unique.length === 2) {
            // Deux valeurs distinctes : les deux `as` le disent.
            const [a, b] = unique.sort((x, y) => x - y) as [number, number];
            // Adjacent (1&2 or 2&3) → majority + discuss
            if (b - a === 1) return { status: 'discuss', votes };
        }
        return { status: 'reevaluate', votes };
    }

    // Compute taux/indices for display (all 3 types)
    const g = ev.resultats?.global || {};

    // Check completeness per type (for Validé button logic)
    const confInds = (D.indConf || []).filter(i => i.secteur_id === ev.secteur_id && i.actif !== false);
    const perfInds = (D.indPerf || []).filter(i => i.actif !== false);
    const allCompInds = (D.indComplex || []).filter(i => i.actif !== false && sas.some(sa => sa.id === i.sous_activite_id));
    // Une clé n'est tirée que d'un relevé présent : les `as` le disent.
    const confCount = Object.keys(ev.notes_conf || {}).filter(k => ((ev.notes_conf as Record<string, number>)[k] as number) > 0).length;
    const _srcPerf = requis('evalNotesSource')(ev, 'perf');
    const _srcComp = requis('evalNotesSource')(ev, 'comp');
    const perfCount = Object.keys(_srcPerf).filter(k => (_srcPerf[k] as number) > 0).length;
    const compCount = Object.keys(_srcComp).filter(k => (_srcComp[k] as number) > 0).length;
    const confTotal = confInds.length * sas.length;
    const perfTotal = perfInds.length;
    const compTotal = allCompInds.length;
    const allThreeScored = confCount > 0 && perfCount > 0 && compCount > 0;

    // Sum of scores obtained per type (for the bandeaux)
    const sumConf = sas.reduce((s, sa) => s + confInds.reduce((s2, ind) => s2 + (ev.notes_conf?.[`${sa.id}_${ind.id}`] || 0), 0), 0);
    const sumPerf = perfInds.reduce((s, ind) => s + (_srcPerf[ind.id] || 0), 0);
    const sumComp = allCompInds.reduce((s, ind) => s + (_srcComp[ind.id] || 0), 0);
    const maxConf = confTotal * 3;
    const maxPerf = perfTotal * 3;
    const maxComp = compTotal * 3;

    // Export/Import toolbar (réunions are now dedicated tabs after Complexité)
    return {
        // Fabriques internes : elles ferment sur l'évaluation et servent au corps.
        renderEvalCriteria, renderEvalIndicator, _escapeHtml, compileIndicatorStatus,
        evalId, D, ev, prest, sect, sas, indices, canEditDomain,
        _consolKey, _consolLockKey, _consolActive, _consolLocked, isReadonly,
        currentUserId, isValidator, isDesignated, isDraftMode, g,
        confInds, perfInds, allCompInds, confCount, _srcPerf, _srcComp,
        perfCount, compCount, confTotal, perfTotal, compTotal, allThreeScored,
        sumConf, sumPerf, sumComp, maxConf, maxPerf, maxComp,
    };
}
