// OASIS — « Exécution de la Surveillance » (SURV) : le sous-menu « Suivi
// Terrain » — la table des constatations à vérifier sur place, et leur volet
// déroulant (ADR-003, 5.c — n° 5.f.170).
//
// Portage, à la lettre, d'`exec-constatations.js`.
import { badgeGravite, barreFiltres, dateLisible, esc, estPrestataire, icones, suiviHtml, te } from './partage';
import { commentaireSuivi, etatCd } from './partage-constatations';
import { _execApplyConstaFilters, _execConstaTerrain, _execOptionsFiltres } from './constatations-liste';
import { _execBoutonsExport } from './constatations-export';
import type { ConstaCd } from './constatations-types';
import type { CommentaireSuivi, EvaluationPac } from './pac-types';

// ══════════════════════════════════════
//  Sous-menu « Suivi Terrain »
// ══════════════════════════════════════
// Table des constatations à vérifier sur place, chacune dépliable sur le
// rappel de la constatation, le plan d'actions et les commentaires.
export function _execRenderConstaTerrain(subNav: string): string {
    const filtered = _execApplyConstaFilters(_execConstaTerrain(etatCd().data.constatations || []));
    const isPrest = estPrestataire();
    const filterOpts = _execOptionsFiltres(isPrest);
    etatCd().constaExport = filtered.map((c) => c.id);
    return `<div class="page-content">
        <div class="page-header" style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;flex-wrap:wrap;">
            <h2 style="margin:0;">${te('consta_sub_terrain')}</h2>
            ${_execBoutonsExport()}
        </div>
        ${subNav}
        ${barreFiltres('execRenderPage()', filterOpts)}
        <div class="card">
          <div class="exec-etats-corps" style="padding:0 0.75rem 0.75rem;overflow-x:auto;">
            <table class="exec-data-table exec-compact-table exec-etats-table"
                style="font-size:0.8rem;table-layout:fixed;min-width:900px;">
              <thead><tr>
                <th style="width:180px;">${te('ref_consta')}</th><th style="width:180px;">${te('provider')}</th>
                <th style="width:190px;">${te('domaine')}</th><th style="width:110px;">${te('criticite')}</th>
                <th style="width:110px;">${te('date_due')}</th>
                <th style="width:120px;text-align:center;">${te('actions')}</th>
              </tr></thead>
              <tbody>${_execTerrainLignes(filtered)}</tbody>
            </table>
          </div>
        </div>
    </div>`;
}

export function _execTerrainLignes(liste: ConstaCd[]): string {
    if (!liste.length) {
        return `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">${te('no_data')}</td></tr>`;
    }
    return liste.map((c, i) => {
        const dom = (etatCd().data.domaines || []).find((d) => d.id === c.domaine_id || d.code === c.domaine_id);
        let due = c.date_due_cloture;
        if (!due || due.length < 8) {
            const delai = parseInt(c.delai_solde || c.delai_correction || '0', 10);
            const ouv = c.date_ouverture || c.date_creation;
            if (delai > 0 && ouv) { const d = new Date(ouv); d.setDate(d.getDate() + delai); due = d.toISOString().slice(0, 10); }
            else due = '';
        }
        return `<tr class="exec-terrain-ligne" onclick="execTerrainBasculer(${i})">
            <td><span class="exec-terrain-chevron" id="terrain_chev_${i}">${icones().chevronDown}</span><strong>${esc(c.reference || '')}</strong></td>
            <td>${esc(c.prestataire_nom || '')}</td>
            <td>${esc(dom ? dom.nom : (c.domaine_id || ''))}</td>
            <td>${badgeGravite(c.criticite || c.gravite)}</td>
            <td>${due ? dateLisible(due) : '-'}</td>
            <td style="text-align:center;">
                <button class="btn btn-sm btn-outline" title="${te('suivi_pac')}"
                        onclick="event.stopPropagation();execOpenPACSlider('${c.id}')">${icones().eye || icones().file}</button>
            </td>
        </tr>
        <tr class="exec-terrain-detail" id="terrain_detail_${i}" hidden>
            <td colspan="6">${_execTerrainDetailHtml(c)}</td>
        </tr>`;
    }).join('');
}

// Posée sur `window` par l'ancien comme fonction anonyme : déclarée ici, elle
// porte son nom.
export function execTerrainBasculer(i: unknown): void {
    const ligne = document.getElementById(`terrain_detail_${i}`);
    const chev = document.getElementById(`terrain_chev_${i}`);
    if (!ligne) return;
    ligne.hidden = !ligne.hidden;
    if (chev) chev.classList.toggle('ouvert', !ligne.hidden);
}

// Volet déroulant : rappel de la constatation, plan d'actions, commentaires.
export function _execTerrainDetailHtml(c: ConstaCd): string {
    let ev: unknown = c.commentaire_evaluation;
    if (typeof ev === 'string') { try { ev = JSON.parse(ev); } catch { ev = {}; } }
    const evo = (ev || {}) as EvaluationPac;
    const anac = evo.evaluation_anac || {};
    const pac = (c.actions_correctives || [])[0] || {};
    const suivis = (anac.verification || {}).suivis || [];
    const commentaires: CommentaireSuivi[] = [
        ...Object.entries(evo.items_comments || {}).flatMap(([cle, l]) => (l || []).map((x) => ({
            date: x.date || '', auteur: x.auteur || '', items: [cle === 'cause_primaire' ? 'cause' : cle],
            precision: '', texte: x.texte || '', publie: true,
        }))),
        ...(evo.suivi_commentaires || []).filter((x) => x.publie),
    ].sort((a, b) => String(a.date).localeCompare(String(b.date)));

    const vide = `<em class="exec-terrain-vide">—</em>`;
    // Un bloc : titre, éventuelle date d'échéance en pastille, contenu.
    const bloc = (titre: string, contenu: string, date?: string): string => `<div class="exec-terrain-bloc">
        <div class="exec-terrain-bloc-titre">
            <span>${titre}</span>
            ${date ? `<span class="exec-terrain-echeance" title="${te('date_prevue')}">${dateLisible(date)}</span>` : ''}
        </div>
        <div class="exec-terrain-bloc-corps">${contenu || vide}</div>
    </div>`;
    const champ = (libelle: string, valeur: string): string => `<div class="exec-terrain-champ">
        <span>${libelle}</span><strong>${valeur}</strong>
    </div>`;

    return `<div class="exec-terrain-detail-corps">
        <!-- Rappel de la constatation, pleine largeur -->
        <div class="exec-terrain-bloc exec-terrain-rappel-bloc">
            <div class="exec-terrain-bloc-titre"><span>${te('rappel_constatation')}</span></div>
            <div class="exec-terrain-champs">
                ${champ(te('date_ouverture'), c.date_ouverture ? dateLisible(c.date_ouverture) : '—')}
                ${champ(te('delai_label'), `${esc(c.delai_solde || '—')} ${te('jours')}`)}
                ${champ(te('date_due_label'), (() => {
                    const delai = parseInt(c.delai_solde || '0', 10);
                    const ouv = c.date_ouverture || (c.date_creation || '').slice(0, 10);
                    if (c.date_due_cloture) return dateLisible(c.date_due_cloture.slice(0, 10));
                    if (!delai || !ouv) return '—';
                    const d = new Date(ouv); d.setDate(d.getDate() + delai);
                    return dateLisible(d.toISOString().slice(0, 10));
                })())}
                ${champ(te('ref_reglementaires_label'), esc(c.ref_reglementaires || c.exigence_ref || '—'))}
            </div>
            <p class="exec-terrain-description">${esc(c.description || c.titre || '')}</p>
        </div>

        <!-- Le plan d'actions : cause, action curative, action corrective -->
        <div class="exec-terrain-grille-3">
            ${bloc(te('cause_root'), esc(pac.cause_primaire || ''))}
            ${bloc(te('action_curative_correction'), esc(pac.action_curative || ''), pac.curative_date_prevue)}
            ${bloc(te('action_corrective_prevention'), esc(pac.actions_correctives || ''), pac.corrective_date_prevue)}
        </div>

        <!-- Les deux fils de commentaires -->
        <div class="exec-terrain-grille-2">
            ${bloc(`${te('details_suivi')}${commentaires.length ? ` <b>${commentaires.length}</b>` : ''}`,
                commentaires.length
                    ? `<div class="exec-terrain-fil">${commentaires.map((x) => commentaireSuivi(x, false)).join('')}</div>`
                    : '')}
            ${bloc(`${te('commentaire_general_suivi')}${suivis.length ? ` <b>${suivis.length}</b>` : ''}`,
                suivis.length
                    ? `<div class="exec-terrain-fil">${suivis.map((s) => suiviHtml(s, false)).join('')}</div>`
                    : '')}
        </div>
    </div>`;
}
