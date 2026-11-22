// OASIS — « Profils de Risque » (PR) — la fiche d'une évaluation : les comptes rendus de réunion, leur impression, et les commentaires en attente
// (ADR-003, 5.c — n° 5.f.135).
//
// Une partie de `pr-evaluation-fiche.js`, convertie à la lettre : le balisage est
// rendu caractère pour caractère, chaque requête part avec le même corps. Le
// document imprimé reste en français seulement : la maîtrise d'ouvrage l'a
// tranché le 3 octobre 2026, ce n'est pas un oubli.
import { requis, t } from './partage';
import { MODULE_API } from './adresse';
import type {
  ChangementNote, EvaluationPr, PrestatairePr, ReunionEvalPr, ReunionPrestPr, SecteurPr,
} from './formes';

/** Un compte rendu : de consolidation ou avec le prestataire — leurs champs, réunis. */
type CompteRenduPr = Partial<ReunionEvalPr> & ReunionPrestPr;

// Un champ de formulaire, lu comme l'ancien le lisait : il lève s'il manque.
const champ = (id: string): HTMLInputElement => document.getElementById(id) as HTMLInputElement;

import { _computeConsolidationChanges, _loadReunionEvalTab, _loadReunionPrestTab } from './fiche-reunions';

// Compte-rendu de réunion en PDF. Aucun endpoint serveur ne génère de PDF :
// le document est composé ici puis remis à la fenêtre d'impression du
// navigateur (« Enregistrer au format PDF »), comme le rapport d'évaluation.
export async function exportReunionPdf(rid: string, evalId?: string): Promise<void> {
    try {
        const m = await window.api(`${MODULE_API}/eval-reunions/${rid}`) as CompteRenduPr;
        _printCompteRendu(m, (evalId || m.eval_id) as string, 'Compte-rendu de réunion de consolidation');
    } catch (e) { window.showToast(t('export_failed', (e as Error).message), 'error'); }
}

export async function exportReunionPrestPdf(rid: string, evalId?: string): Promise<void> {
    try {
        const m = await window.api(`${MODULE_API}/eval-reunions-prest/${rid}`) as CompteRenduPr;
        _printCompteRendu(m, (evalId || m.eval_id) as string, 'Compte-rendu de réunion prestataire');
    } catch (e) { window.showToast(t('export_failed', (e as Error).message), 'error'); }
}

export function _printCompteRendu(m: CompteRenduPr | null, evalId: string, titre: string): void {
    if (!m || !m.id) { window.showToast(t('minutes_not_found'), 'error'); return; }
    const D = requis('APP_STATE').data!;
    const ev: Partial<EvaluationPr> = (D.evaluations || []).find(e => e.id === evalId) || {};
    const prest: Partial<PrestatairePr> = (D.prestataires || []).find(p => p.id === ev.prestataire_id) || {};
    const sect: Partial<SecteurPr> = ((D._rawSecteurs || D.secteurs) || []).find(s => s.id === ev.secteur_id) || {};
    const aac = D.aac || {};
    const esc = window.oasisEsc;
    const txt = (s: unknown): string => (String(s == null ? '' : s).trim() ? esc(s).replace(/\n/g, '<br>') : '-');

    // Deux sortes de comptes-rendus passent ici, et elles ne portent pas les
    // mêmes champs : la réunion de consolidation a `participants`,
    // `ordre_du_jour` et `compte_rendu` ; la réunion prestataire a deux listes
    // de participants, un résumé des échanges et des recommandations. Composer
    // les uns avec les noms des autres rendait un document vide de sa substance
    // — en-tête, prestataire, secteur et date, et plus rien.
    const estPrestataire = !Array.isArray(m.participants)
        && (Array.isArray(m.participants_aac) || Array.isArray(m.participants_prestataire));
    const parts = estPrestataire
        ? [...(m.participants_aac || []).map(p => `AAC : ${p}`),
           ...(m.participants_prestataire || []).map(p => `Organisme : ${p}`)]
        : (Array.isArray(m.participants) ? m.participants : []);
    const sections = estPrestataire
        ? [[t('exchanges_summary'), m.resume_echanges], ['Recommandations', m.recommandations],
           [t('signature_caa'), m.signature_aac], [t('signature_provider'), m.signature_prestataire]]
        : [[t('agenda'), m.ordre_du_jour], ['Compte rendu', m.compte_rendu]];
    const changes = (m.consolidation_data && Array.isArray(m.consolidation_data.cumulative_changes))
        ? m.consolidation_data.cumulative_changes : [];
    const changesHtml = changes.length ? `
      <table class="rep-tbl">
        <thead><tr><th style="width:12%">S.A.</th><th style="width:12%">${t('ref_short')}</th><th style="width:34%">${t('label')}</th>
          <th style="width:14%">Axe</th><th style="width:14%">Ancienne</th><th style="width:14%">${t('new_f')}</th></tr></thead>
        <tbody>${changes.map(c => `<tr>
          <td>${esc(c.sa_code || '-')}</td><td>${esc(c.ind_code || '-')}</td><td>${esc(c.ind_label || '-')}</td>
          <td>${esc(c.type || '-')}</td><td>${esc(c.old || '-')}</td><td>${esc(c.new || '-')}</td></tr>`).join('')}
        </tbody>
      </table>` : `<div class="rep-field">${t('no_score_change_meeting')}</div>`;

    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>${esc(titre)} — ${esc(prest.nom || '')}</title>
<style>
  @page { size: A4; margin: 18mm 14mm 16mm; }
  body { font-family: Calibri, Arial, sans-serif; color: #111; font-size: 10.5pt; margin: 0; }
  .rep-runhead { text-align: center; font-size: 10pt; color: #222; padding-bottom: 6px; margin-bottom: 14px; }
  h1 { text-align: center; font-size: 16pt; font-weight: 400; color: #2f5496; margin: 6px 0 22px; }
  h2 { font-size: 12pt; font-weight: 400; color: #2f5496; margin: 18px 0 8px; }
  .rep-meta td { padding: 3px 0; vertical-align: top; font-size: 10.5pt; }
  .rep-meta td:first-child { width: 190px; }
  .rep-field { margin: 2px 0 12px; }
  .rep-list { margin: 4px 0 12px 26px; }
  .rep-tbl { border-collapse: collapse; width: 100%; margin-bottom: 10px; }
  .rep-tbl th { border: 1px solid #8ea9db; background: #d9e2f3; text-align: left;
                padding: 4px 7px; font-size: 8.5pt; font-weight: 400; }
  .rep-tbl td { border: 1px solid #8ea9db; padding: 4px 7px; font-size: 8.5pt; vertical-align: top; }
</style></head>
<body>
  <div class="rep-runhead">${esc(aac.nom || "Autorité de l'Aviation Civile")}</div>
  <h1>${esc(titre)}</h1>
  <table class="rep-meta">
    <tr><td>${t('provider_name_label')}</td><td>${esc(prest.nom || '-')}</td></tr>
    <tr><td>${t('sector_label')}</td><td>${esc(sect.code || '')} ${sect.nom ? '- ' + esc(sect.nom) : ''}</td></tr>
    <tr><td>${t('meeting_date_label')}</td><td>${esc(m.date || '-')}</td></tr>
    <tr><td>${t('eval_ref_label')}</td><td>eval_${esc(String(ev.id || '').slice(-4))}</td></tr>
  </table>
  <h2>Participants</h2>
  <div class="rep-list">${parts.length ? parts.map(p => '- ' + esc(p)).join('<br>') : '-'}</div>
  ${sections.map(([titreSection, valeur]) => `<h2>${esc(titreSection)}</h2>
  <div class="rep-field">${txt(valeur)}</div>`).join('')}
  ${estPrestataire ? '' : `<h2>${t('linked_consolidation')}</h2>
  ${changesHtml}`}
</body></html>`;

    const w = window.open('', '_blank');
    if (!w) { window.showToast(t('allow_popups_pdf'), 'error'); return; }
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 350);
}

// Edit a meeting INLINE inside the Consolidation tab (replaces the list area)
export async function reunionEvalEditInline(evalId: string, rid: string): Promise<void> {
    const inner = document.getElementById('reunionEvalListInner');
    if (!inner) return;
    let cur: Partial<ReunionEvalPr> = { eval_id: evalId };
    if (rid) {
        try {
            const all = await window.api(`${MODULE_API}/eval-reunions?eval_id=${evalId}`) as ReunionEvalPr[] | null;
            cur = (all || []).find(r => r.id === rid) || cur;
        } catch (e) {
            window.showToast(t('chargement_impossible', (e as Error).message), 'error');
            return;
        }
    }
    const today = window.oasisJour();
    const escVal = (s: unknown): string => String(s || '').replace(/"/g, '&quot;');
    const escTxt = window.oasisEsc;
    inner.innerHTML = `
        <div style="border:1px solid var(--border);border-radius:6px;padding:0.6rem 0.85rem;background:var(--bg-card);">
            <div style="font-weight:700;font-size:0.9rem;margin-bottom:0.4rem;">${rid ? 'Modifier la réunion' : 'Nouvelle réunion'}</div>
            <input type="hidden" id="reId" value="${escVal(cur.id || '')}">
            <div class="form-group"><label>${t('date')}</label>
                <input type="date" id="reDate" value="${escVal(cur.date || today)}"></div>
            <div style="display:grid;grid-template-columns:1fr 4fr;gap:0.75rem;">
                <div class="form-group"><label>${t('participants_one_per_line')}</label>
                    <textarea id="reParts" rows="5" style="width:100%;">${escTxt((cur.participants || []).join('\n'))}</textarea></div>
                <div class="form-group"><label>Compte rendu</label>
                    <textarea id="reCr" rows="5" style="width:100%;">${escTxt(cur.compte_rendu || '')}</textarea></div>
            </div>
            <div style="display:flex;gap:0.4rem;margin-top:0.5rem;">
                <button class="btn btn-outline" onclick="_loadReunionEvalTab('${evalId}')" style="padding:0.22rem 0.7rem;font-size:0.8rem;">${t('cancel')}</button>
                <button class="btn btn-primary" onclick="reunionEvalSaveFromTab('${evalId}')" style="padding:0.22rem 0.7rem;font-size:0.8rem;">${window.ICONS['check']} Enregistrer</button>
            </div>
        </div>`;
}

export async function reunionEvalSaveFromTab(evalId: string): Promise<void> {
    const rid = (document.getElementById('reId') as HTMLInputElement | null)?.value || '';
    const data: Partial<ReunionEvalPr> = {
        eval_id: evalId,
        date: champ('reDate').value,
        participants: champ('reParts').value.split('\n').map(s => s.trim()).filter(Boolean),
        compte_rendu: champ('reCr').value
    };

    // Cumulative consolidation: append in-progress round to existing rounds (no overwrite)
    let existingCumulative: ChangementNote[] = [];
    let roundsCount = 0;
    try {
        const existing = await window.api(`${MODULE_API}/eval-reunions?eval_id=${evalId}`) as ReunionEvalPr[] | null;
        const cur: Partial<ReunionEvalPr> = (existing && existing[0]) || {};
        if (cur.consolidation_data) {
            existingCumulative = Array.isArray(cur.consolidation_data.cumulative_changes)
                ? cur.consolidation_data.cumulative_changes : [];
            roundsCount = cur.consolidation_data.rounds_count || 0;
        }
    } catch (e) {
        // Les tours déjà consolidés se cumulent : enregistrer sans les avoir
        // lus les effacerait.
        window.showToast(t('chargement_impossible', (e as Error).message), 'error');
        return;
    }

    const snapKey = 'pr_consol_' + evalId;
    const rawSnap = localStorage.getItem(snapKey);
    if (rawSnap) {
        try {
            const snap = JSON.parse(rawSnap);
            // Une évaluation absente lève dans le calcul, que le `catch` relève, comme avant : le `as` le dit.
            const ev = requis('APP_STATE').data!.evaluations!.find(e => e.id === evalId) as EvaluationPr;
            const newChanges = _computeConsolidationChanges(ev, snap);
            const finishedAt = new Date().toISOString();
            const newRound = roundsCount + 1;
            const enriched = newChanges.map(c => ({ ...c, round: newRound, finished_at: finishedAt }));
            data.consolidation_data = {
                cumulative_changes: [...existingCumulative, ...enriched],
                rounds_count: newRound,
                last_finished_at: finishedAt
            };
        } catch (e) { console.error(e); }
    } else if (existingCumulative.length || roundsCount) {
        // No active round but previous data exists → preserve as-is (don't overwrite)
        data.consolidation_data = {
            cumulative_changes: existingCumulative,
            rounds_count: roundsCount
        };
    }

    try {
        if (rid) await window.api(`${MODULE_API}/eval-reunions/${rid}`, { method: 'PUT', body: JSON.stringify(data) });
        else await window.api(`${MODULE_API}/eval-reunions`, { method: 'POST', body: JSON.stringify(data) });
        // End consolidation round: notes go back to read-only (any statut)
        localStorage.removeItem(snapKey);
        try { localStorage.setItem('pr_consol_locked_' + evalId, '1'); } catch (e) {}
        // Refresh requis('APP_STATE') then re-render the tab inline (no slicer rebuild → no "Chargement..." flash)
        await requis('loadAllData')();
        await _loadReunionEvalTab(evalId);
        window.showToast(rawSnap ? t('reunion_enregistree_verrou') : t('reunion_enregistree'));
    } catch (e) { window.showToast((e as Error).message, 'error'); }
}

export async function reunionPrestSaveFromTab(evalId: string, prestId: string): Promise<void> {
    const rid = (document.getElementById('rpId') as HTMLInputElement | null)?.value || '';
    const data = {
        eval_id: evalId, prestataire_id: prestId,
        date: champ('rpDate').value,
        participants_aac: champ('rpAac').value.split('\n').map(s => s.trim()).filter(Boolean),
        participants_prestataire: champ('rpPrest').value.split('\n').map(s => s.trim()).filter(Boolean),
        resume_echanges: champ('rpResume').value,
        recommandations: champ('rpReco').value,
        signature_aac: champ('rpSigAac').value,
        signature_prestataire: champ('rpSigPrest').value,
        statut: 'finalise'
    };
    try {
        if (rid) await window.api(`${MODULE_API}/eval-reunions-prest/${rid}`, { method: 'PUT', body: JSON.stringify(data) });
        else await window.api(`${MODULE_API}/eval-reunions-prest`, { method: 'POST', body: JSON.stringify(data) });
        // Reload the list inline (no slicer re-render, no "Chargement..." stuck)
        await _loadReunionPrestTab(evalId, prestId);
        window.showToast(t('provider_meeting_saved'));
    } catch (e) { window.showToast((e as Error).message, 'error'); }
}


// L'échappement vient du socle (oasis-commun.js).
export function _genEsc(s: unknown): string { return window.oasisEsc(s); }

// Helper — capture any pending indicator comments from the DOM and persist them BEFORE a workflow
// transition (Soumettre / Accepter / Renvoyer / Rejeter / Cloturer / Valider). This prevents loss
// of comments typed by the user who clicks a workflow button without saving first.
export async function _persistPendingComments(evalId: string): Promise<void> {
    const ev = requis('APP_STATE').data!.evaluations!.find(e => e.id === evalId);
    if (!ev) return;
    const tas = document.querySelectorAll<HTMLTextAreaElement>('textarea.eval-indicator-comment');
    if (!tas.length) return;
    if (!ev.commentaires_indicateurs || typeof ev.commentaires_indicateurs !== 'object') ev.commentaires_indicateurs = {};
    let dirty = false;
    // Les commentaires viennent d'être posés s'ils manquaient : les `!` le disent.
    const commentaires = ev.commentaires_indicateurs!;
    tas.forEach(ta => {
        const slot = ta.dataset['slot'] as string;
        const key = ta.dataset['key'] as string;
        const val = (ta.value || '').trim();
        if (!commentaires[slot]) commentaires[slot] = {};
        const prev = commentaires[slot]![key] || '';
        if (val !== prev) {
            dirty = true;
            if (val) commentaires[slot]![key] = val;
            else delete commentaires[slot]![key];
        }
    });
    if (!dirty) return;
    try {
        await window.api(`${MODULE_API}/evaluations/${evalId}`, {
            method: 'PUT', body: JSON.stringify({ commentaires_indicateurs: ev.commentaires_indicateurs })
        });
    } catch (e) { console.warn('Pending comments save failed:', e); }
}
