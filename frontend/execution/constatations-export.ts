// OASIS — « Exécution de la Surveillance » (SURV) : l'export des constatations —
// le classeur et le document imprimable (ADR-003, 5.c — n° 5.f.170).
//
// Portage, à la lettre, d'`exec-constatations.js`.
import { dateLisible, esc, escFonction, execApiRacine, icones, messageDe, te, telecharger, toastDe } from './partage';
import { apiDe, etatCd, lire, telechargerDe } from './partage-constatations';
import type { ConstaCd } from './constatations-types';
import type { EvaluationPac } from './pac-types';

/** Un commentaire du fil, tel que le document le lit. */
interface LigneFil {
  date?: string | undefined;
  auteur?: string | undefined;
  items?: string[] | undefined;
  precision?: string | undefined;
  texte?: string | undefined;
  publie?: boolean | undefined;
}
/** Un suivi de l'Autorité. */
interface SuiviDoc { date?: string; auteur?: string; texte?: string }

// ══════════════════════════════════════
//  Export des constatations : classeur et document imprimable
// ══════════════════════════════════════
// Les deux exports portent sur la liste telle qu'elle est affichée : les
// filtres actifs sont donc appliqués, et rappelés en tête du document.
export function _execBoutonsExport(): string {
    return `<div class="exec-export-actions">
        <button class="btn btn-sm btn-primary" onclick="execExporterConstatationsPdf()">
            ${icones().download} ${te('export_pdf')}
        </button>
        <button class="btn btn-sm btn-primary" onclick="execExporterConstatationsXlsx()">
            ${icones().download} ${te('export_excel')}
        </button>
    </div>`;
}

export function _execFiltresLisibles(): string {
    const F = etatCd().filters || {};
    const nom = (coll: 'domaines' | 'prestataires', id: string): string => {
        const l: { id?: string; nom?: string }[] = etatCd().data[coll] || [];
        return l.find((x) => x.id === id)?.nom || id;
    };
    const parts: string[] = [];
    if (F.domaine) parts.push(`${te('domaine')} : ${nom('domaines', F.domaine)}`);
    if (F.prestataire) parts.push(`${te('provider')} : ${nom('prestataires', F.prestataire)}`);
    if (F.annee) parts.push(`${te('exp_annee')} : ${F.annee}`);
    if (F.trimestre) parts.push(`${te('trimestre')} : T${F.trimestre}`);
    if (F.criticite) parts.push(`${te('criticite')} : ${F.criticite}`);
    if (F.statut) parts.push(`${te('statut')} : ${F.statut}`);
    if (F.search) parts.push(`${te('exp_recherche')} : « ${F.search} »`);
    return parts.length ? parts.join('   ·   ') : (te('aucun_filtre'));
}

export function _execTitreSousMenu(): string {
    const sub = etatCd().currentConstSub || 'suivi';
    if (sub === 'terrain') return te('consta_sub_terrain');
    if (sub === 'suivi') return `${te('constatations')} — ${te('consta_sub_suivi')}`;
    return `${te('constatations')} — ${te('consta_sub_list')}`;
}

export function _execConstatationsExportees(): ConstaCd[] {
    const ids = etatCd().constaExport || [];
    const par = new Map((etatCd().data.constatations || []).map((c) => [c.id, c]));
    return ids.map((id) => par.get(id)).filter((c): c is ConstaCd => Boolean(c));
}

export async function execExporterConstatationsXlsx(): Promise<void> {
    const ids = etatCd().constaExport || [];
    if (!ids.length) { toastDe()(te('no_data'), 'warning'); return; }

    // Voie normale : le navigateur télécharge lui-même la réponse, guidé par
    // l'en-tête Content-Disposition. Aucune manipulation de blob, donc rien
    // que le navigateur puisse écarter silencieusement.
    const parametres = new URLSearchParams({
        ids: ids.join(','), titre: _execTitreSousMenu(), filtres: _execFiltresLisibles(),
    });
    const url = `${execApiRacine()}/constatations/export-xlsx?${parametres}`;
    if (url.length < 6000) {
        telecharger(url);
        return;
    }

    // ── Liste trop longue pour une adresse : préparer, puis naviguer ──
    //
    // Le recours passait par un POST, lisait le blob et fabriquait un clic —
    // le patron qui **échoue sans bruit** quand la préparation prend quelques
    // secondes, ce qui est précisément le cas d'une sélection assez longue pour
    // qu'on arrive ici. Un POST ne peut pas être une navigation (le garde
    // d'origine, SEC-06, refuse une écriture sans `X-OASIS-Request`), de sorte
    // qu'il ne **sert** plus le fichier : il le dépose sous un jeton et rend
    // l'adresse d'un GET que le navigateur suit.
    try {
        const r = await apiDe()(`${execApiRacine()}/constatations/export-xlsx`, {
            method: 'POST',
            body: JSON.stringify({ ids, titre: _execTitreSousMenu(), filtres: _execFiltresLisibles() }),
        }) as { url?: string; jeton?: string };
        telechargerDe()(r.url || `${execApiRacine()}/constatations/fichier/${r.jeton}`);
    } catch (e) {
        toastDe()((e && messageDe(e)) || te('err_export'), 'error');
    }
}

// Document imprimable : mise en page A4, un dossier par bloc, coupures
// maîtrisées. L'impression du navigateur produit le PDF.
export function execExporterConstatationsPdf(): void {
    const liste = _execConstatationsExportees();
    if (!liste.length) { toastDe()(te('no_data'), 'warning'); return; }
    const aac = etatCd().data.aac || {};
    const entete = `${esc(aac.sigle || '')}${aac.nom ? ` — ${esc(aac.nom)}` : ''}`;
    const lieu = [aac.ville, aac.pays].filter(Boolean).map(escFonction()).join(', ');
    const aujourdhui = new Date().toLocaleDateString('fr-FR');

    const dossiers = liste.map((c, i) => {
        let ev: unknown = c.commentaire_evaluation;
        if (typeof ev === 'string') { try { ev = JSON.parse(ev); } catch { ev = {}; } }
        const evo = (ev || {}) as EvaluationPac;
        const anac = evo.evaluation_anac || {};
        const verif = anac.verification || {};
        const pac = (c.actions_correctives || [])[0] || {};
        const dom = (etatCd().data.domaines || []).find((d) => d.id === c.domaine_id || d.code === c.domaine_id);
        const commentaires: LigneFil[] = [
            ...Object.entries(evo.items_comments || {}).flatMap(([cle, l]) => (l || []).map((x): LigneFil => ({
                date: x.date, auteur: x.auteur, items: [cle === 'cause_primaire' ? 'cause' : cle], texte: x.texte,
            }))),
            ...(evo.suivi_commentaires || []).filter((x) => x.publie),
        ].sort((a, b) => String(a.date).localeCompare(String(b.date)));
        const preuves = [...(pac.curative_preuves || []), ...(pac.corrective_preuves || [])];

        const champ = (l: string, v: string): string => `<div><span>${l}</span><strong>${v || '—'}</strong></div>`;
        const bloc = (t: string, corps: string): string => `<section><h3>${t}</h3>${corps || '<p class="vide">—</p>'}</section>`;

        return `<article class="fnc"${i ? ' style="page-break-before:always;"' : ''}>
            <h2>${esc(c.reference || '')} <small>${esc(c.prestataire_nom || '')}</small></h2>
            <div class="grille">
                ${champ(te('domaine'), esc(dom ? dom.nom : (c.domaine_id || '')))}
                ${champ(te('criticite'), esc(c.criticite || c.gravite || ''))}
                ${champ(te('date_ouverture'), c.date_ouverture ? dateLisible(c.date_ouverture) : '')}
                ${champ(te('delai_label'), `${esc(c.delai_solde || '')} ${te('jours')}`)}
                ${champ(te('ref_reglementaires_label'), esc(c.ref_reglementaires || c.exigence_ref || ''))}
                ${champ(te('verifier_terrain'), verif.verification_terrain ? te('oui_label') : te('non_label'))}
            </div>
            ${bloc(te('description_constatation'), `<p>${esc(c.description || c.titre || '')}</p>`)}
            ${bloc(te('cause_root'), `<p>${esc(pac.cause_primaire || '')}</p>`)}
            ${bloc(`${te('action_curative_correction')}${pac.curative_date_prevue ? ` — ${te('date_prevue')} : ${dateLisible(pac.curative_date_prevue)}` : ''}`,
                `<p>${esc(pac.action_curative || '')}</p>`)}
            ${bloc(`${te('action_corrective_prevention')}${pac.corrective_date_prevue ? ` — ${te('date_prevue')} : ${dateLisible(pac.corrective_date_prevue)}` : ''}`,
                `<p>${esc(pac.actions_correctives || '')}</p>`)}
            ${bloc(te('preuves_action'), preuves.length
                ? `<ol>${preuves.map((p) => `<li>${escFonction()(lire(p, 'intitule') || lire(p, 'filename') || '')}${lire(p, 'date') ? ` <em>(${dateLisible(String(lire(p, 'date')).slice(0, 10))})</em>` : ''}${lire(p, 'commentaire') ? ` — ${esc(lire(p, 'commentaire'))}` : ''}</li>`).join('')}</ol>` : '')}
            ${bloc(te('details_suivi'), commentaires.length
                ? `<table><tbody>${commentaires.map((x) => `<tr>
                        <td class="date">${x.date ? dateLisible(String(x.date).slice(0, 10)) : ''}</td>
                        <td class="auteur">${esc(x.auteur || '')}</td>
                        <td>${(x.items || []).map((k) => `<em>${escFonction()(k === 'autres' ? (x.precision || te('motif_autres')) : te(`item_${k}`))}</em>`).join(', ')} — ${esc(x.texte || '')}</td>
                    </tr>`).join('')}</tbody></table>` : '')}
            ${bloc(te('commentaire_general_suivi'), (verif.suivis || []).length
                ? `<table><tbody>${((verif.suivis || []) as SuiviDoc[]).map((s) => `<tr>
                        <td class="date">${s.date ? dateLisible(String(s.date).slice(0, 10)) : ''}</td>
                        <td class="auteur">${esc(s.auteur || '')}</td>
                        <td>${esc(s.texte || '')}</td>
                    </tr>`).join('')}</tbody></table>` : '')}
            <div class="visa">
                <div><span>${te('visa_inspecteur')}</span></div>
                <div><span>${te('visa_prestataire')}</span></div>
            </div>
        </article>`;
    }).join('');

    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
    <title>${te('consta_sub_terrain')} — ${aujourdhui}</title>
    <style>
      @page { size: A4; margin: 14mm 12mm 16mm; }
      /* Sans cela, les navigateurs suppriment les aplats de couleur à
         l'impression : bandeaux de section, pastilles, filets colorés. */
      * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      body { font: 11px/1.45 "Helvetica Neue", Arial, sans-serif; color: #16202c; margin: 0; }
      header.doc { display: flex; align-items: center; gap: 10px;
                   border-bottom: 2px solid #12406b; padding-bottom: 6px; margin-bottom: 12px; }
      header.doc .logo { height: 46px; width: auto; flex: 0 0 auto; }
      header.doc .titre { flex: 1; }
      header.doc .lieu { font-size: 9.5px; color: #5b6b7d; }
      header.doc .sigle { font-size: 12px; font-weight: 700; color: #12406b; letter-spacing: .02em; }
      header.doc h1 { font-size: 17px; margin: 4px 0 2px; }
      header.doc .meta { font-size: 10px; color: #5b6b7d; }
      article.fnc { border: 1px solid #dde4ec; border-radius: 4px; padding: 8px 10px 10px; margin-bottom: 10px; }
      article.fnc h2 { font-size: 13px; margin: 0 0 6px; color: #12406b; border-bottom: 1px solid #dde4ec; padding-bottom: 4px; }
      article.fnc h2 small { float: right; font-weight: 500; color: #5b6b7d; font-size: 11px; }
      .grille { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px 12px; margin-bottom: 8px; }
      .grille span { display: block; font-size: 8.5px; text-transform: uppercase; letter-spacing: .04em; color: #5b6b7d; }
      .grille strong { font-size: 11px; font-weight: 600; }
      section { margin-top: 7px; break-inside: avoid; }
      section h3 { font-size: 9px; text-transform: uppercase; letter-spacing: .05em; color: #5b6b7d;
                   margin: 0 0 3px; border-bottom: 1px dotted #dde4ec; padding-bottom: 2px; }
      section p { margin: 0; }
      section ol { margin: 0; padding-left: 16px; }
      section table { width: 100%; border-collapse: collapse; }
      section td { border-bottom: 1px solid #eef2f6; padding: 2px 4px 2px 0; vertical-align: top; }
      td.date { width: 62px; color: #5b6b7d; white-space: nowrap; }
      td.auteur { width: 110px; font-weight: 600; }
      .vide { color: #98a5b3; }
      .visa { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 12px; break-inside: avoid; }
      .visa div { border-top: 1px solid #98a5b3; padding-top: 3px; height: 42px; }
      .visa span { font-size: 8.5px; text-transform: uppercase; letter-spacing: .04em; color: #5b6b7d; }
      footer.doc { position: fixed; bottom: 4mm; left: 0; right: 0; font-size: 8.5px; color: #5b6b7d;
                   border-top: 1px solid #dde4ec; padding-top: 3px; }
      @media print { article.fnc { border-color: #c9d3de; } }
    </style></head><body>
    <header class="doc">
        ${aac.logo ? `<img class="logo" src="${aac.logo}" alt="">` : ''}
        <div class="titre">
            <div class="sigle">${entete}</div>
            ${lieu ? `<div class="lieu">${lieu}</div>` : ''}
            <h1>${te('consta_sub_terrain')}</h1>
            <div class="meta">${escFonction()(_execFiltresLisibles())} &nbsp;·&nbsp; ${liste.length} ${te('a_verifier_terrain')} &nbsp;·&nbsp; ${te('edite_le')} ${aujourdhui}</div>
        </div>
    </header>
    ${dossiers}
    <footer class="doc">OASIS — ${entete} · ${te('consta_sub_terrain')} · ${aujourdhui}</footer>
    </body></html>`;

    const fenetre = window.open('', '_blank');
    if (!fenetre) { toastDe()(te('bloqueur_fenetre'), 'warning'); return; }
    fenetre.document.write(html);
    fenetre.document.close();
    fenetre.focus();
    setTimeout(() => fenetre.print(), 350);
}
