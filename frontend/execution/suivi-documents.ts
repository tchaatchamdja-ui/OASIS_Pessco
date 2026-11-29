// OASIS — « Exécution de la Surveillance » (SURV) : les documents imprimables
// du module — la feuille de style, l'en-tête d'autorité, le squelette, les
// fabriques, la fiche de constat et la fiche de suivi (ADR-003, 5.c — n° 5.f.165).
//
// Portage, à la lettre, du début d'`exec-pac-suivi.js`.
import { api, dateLisible, esc, escAttr, escFonction, execApiRacine, execEtat, messageDe, te, toastDe } from './partage';
import type { Dossier } from './partage';
import type { ConstatationPac, EvaluationPac, PreuvePac } from './pac-types';
import type { SuiviAac } from './suivi-types';

/** Un commentaire tel que la fiche de suivi le relit : du fil, ou d'un item. */
type LigneSuivi = {
  date?: string | undefined; auteur?: string | undefined; items?: string[] | undefined;
  texte?: string | undefined; precision?: string | undefined; publie?: boolean | undefined;
};
// ══════════════════════════════════════
//  Fiche complète d'une constatation, prête à imprimer
// ══════════════════════════════════════
// Reprend l'intégralité du dossier : identification, plan d'actions et ses
// preuves, versions antérieures, évaluation de l'AAC, commentaires, échanges.
// ══════════════════════════════════════
//  Documents imprimables du module
// ══════════════════════════════════════
// Un seul squelette pour toutes les fiches : même en-tête d'autorité, même
// typographie, mêmes règles de coupure. Les documents restent lisibles en
// noir et blanc, et les aplats de couleur s'impriment (print-color-adjust).
export function _execDocStyles() {
  return `
      @page { size: A4; margin: 16mm 13mm 18mm; }
      * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      body { font: 10.5pt/1.5 "Helvetica Neue", Arial, sans-serif; color: #16202c; margin: 0; }
      header.doc { display: flex; align-items: center; gap: 12px;
                   border-bottom: 2.5px solid #12406b; padding-bottom: 8px; margin-bottom: 14px; }
      header.doc .logo { height: 52px; width: auto; flex: 0 0 auto; }
      header.doc .ident { flex: 1; min-width: 0; }
      header.doc .sigle { font-size: 11pt; font-weight: 700; color: #12406b; letter-spacing: .01em; }
      header.doc .lieu { font-size: 8pt; color: #5b6b7d; }
      header.doc h1 { font-size: 14pt; margin: 4px 0 2px; letter-spacing: .01em; }
      header.doc .meta { font-size: 8pt; color: #5b6b7d; }
      header.doc .cartouche { flex: 0 0 auto; text-align: right; }
      header.doc .cartouche .ref { font: 700 11pt/1.2 ui-monospace, "SFMono-Regular", Menlo, monospace; color: #12406b; }
      header.doc .cartouche .statut {
          display: inline-block; margin-top: 3px; padding: 1.5px 7px; border-radius: 9px;
          font-size: 8pt; font-weight: 700; background: #12406b14; color: #12406b;
      }
      .grille { display: grid; grid-template-columns: repeat(3, 1fr); gap: 5px 14px;
                border: 1px solid #dde4ec; border-radius: 4px; padding: 8px 10px; margin-bottom: 10px; }
      .grille > div { min-width: 0; }
      .grille span { display: block; font-size: 7.5pt; text-transform: uppercase;
                     letter-spacing: .05em; color: #5b6b7d; }
      .grille strong { font-size: 10pt; font-weight: 600; overflow-wrap: anywhere; }
      section { margin-top: 10px; break-inside: avoid; }
      section > h2 { font-size: 8.5pt; text-transform: uppercase; letter-spacing: .06em; color: #fff;
                     background: #12406b; margin: 0 0 5px; padding: 3.5px 8px; border-radius: 3px;
                     border-left: 3px solid #0b2b48; }
      section h3 { font-size: 8pt; text-transform: uppercase; letter-spacing: .04em; color: #5b6b7d;
                   margin: 8px 0 2px; }
      section p, section ol, section ul { margin: 0; }
      section ol, section ul { padding-left: 17px; }
      section li { margin-bottom: 1.5px; }
      table.fiche { width: 100%; border-collapse: collapse; }
      table.fiche td { border-bottom: 1px solid #eef2f6; padding: 2.5px 6px 2.5px 0; vertical-align: top; }
      table.fiche tr:last-child td { border-bottom: none; }
      td.date { width: 68px; color: #5b6b7d; white-space: nowrap; }
      td.auteur { width: 120px; font-weight: 600; }
      .paire { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      .encadre { border: 1px solid #dde4ec; border-radius: 4px; padding: 7px 9px; }
      .texte { white-space: pre-wrap; overflow-wrap: anywhere; }
      .vide { color: #98a5b3; }
      .etiquette { display: inline-block; padding: 1px 6px; border-radius: 9px;
                   font-size: 7.5pt; font-weight: 700; background: #0284c71f; color: #075985; }
      .crit-critique, .crit-majeure { background: #dc26261f; color: #991b1b; }
      .crit-mineure { background: #16a34a1f; color: #166534; }
      footer.doc { position: fixed; bottom: 5mm; left: 0; right: 0; font-size: 7.5pt; color: #5b6b7d;
                   border-top: 1px solid #dde4ec; padding-top: 3px; display: flex; justify-content: space-between; }
      @media print {
        section > h2 { background: #12406b !important; color: #fff !important; }
        header.doc { border-bottom-color: #12406b !important; }
      }`;
}

// En-tête d'autorité, commun à toutes les fiches.
export function _execDocEntete(titre: string, reference: string, statut: string): string {
  const aac = execEtat().data.aac || {};
  const lieu = [aac.ville, aac.pays].filter(Boolean).map(escFonction()).join(', ');
  return `<header class="doc">
        ${aac.logo ? `<img class="logo" src="${aac.logo}" alt="">` : ''}
        <div class="ident">
            <div class="sigle">${esc(aac.sigle || '')}${aac.nom ? ` — ${esc(aac.nom)}` : ''}</div>
            ${lieu ? `<div class="lieu">${lieu}</div>` : ''}
            <h1>${titre}</h1>
            <div class="meta">${te('edite_le')} ${new Date().toLocaleDateString('fr-FR')}</div>
        </div>
        ${reference || statut ? `<div class="cartouche">
            ${reference ? `<div class="ref">${esc(reference)}</div>` : ''}
            ${statut ? `<div class="statut">${esc(statut)}</div>` : ''}
        </div>` : ''}
    </header>`;
}

// Ouvre le document dans un onglet et présente la boîte d'impression.
// Document complet, prêt à imprimer ou à rendre en PDF côté serveur.
export function _execDocHtml(titreOnglet: string, corps: string): string {
  const aac = execEtat().data.aac || {};
  const jour = new Date().toLocaleDateString('fr-FR');
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8">
    <title>${esc(titreOnglet)}</title><style>${_execDocStyles()}</style></head><body>
    ${corps}
    <footer class="doc"><span>OASIS — ${esc(aac.sigle || '')}</span><span>${esc(titreOnglet)}</span><span>${jour}</span></footer>
    </body></html>`;
}

export function _execDocOuvrir(titreOnglet: string, corps: string): void {
  const html = _execDocHtml(titreOnglet, corps);
  const fenetre = window.open('', '_blank');
  if (!fenetre) { toastDe()(te('bloqueur_fenetre'), 'warning'); return; }
  fenetre.document.write(html);
  fenetre.document.close();
  fenetre.focus();
  setTimeout(() => fenetre.print(), 400);
}

// Petites fabriques partagées par les fiches.
export const _execDocJour = (d: unknown): string => (d ? dateLisible(String(d).slice(0, 10)) : '—');
export const _execDocChamp = (libelle: string, valeur: unknown): string => `<div><span>${libelle}</span><strong>${valeur || '—'}</strong></div>`;
export const _execDocSection = (titre: string, corps: string): string => `<section><h2>${titre}</h2>${corps || `<p class="vide">—</p>`}</section>`;
export const _execDocTexte = (valeur: unknown): string => (String(valeur || '').trim()
  ? `<p class="texte">${esc(valeur)}</p>` : '<p class="vide">—</p>');
export const _execDocLignes = (lignes: (string | undefined)[][]): string => (lignes.length
  ? `<table class="fiche"><tbody>${lignes.map((l) => `<tr>
            <td class="date">${l[0]}</td><td class="auteur">${esc(l[1] || '')}</td><td>${l[2]}</td>
        </tr>`).join('')}</tbody></table>`
  : '');
export const _execDocPreuves = (liste: PreuvePac[] | undefined): string => ((liste || []).length
  ? `<ol>${(liste || []).map((p) => `<li>${esc(p.intitule || p.filename || '')}`
    + `${p.date ? ` <em>(${_execDocJour(p.date)})</em>` : ''}`
    + `${p.commentaire ? ` — ${esc(p.commentaire)}` : ''}</li>`).join('')}</ol>`
  : '');

// Évaluation d'une constatation, quelle que soit sa forme de stockage.
export function _execDocEvaluation(fnc: ConstatationPac | null | undefined): EvaluationPac {
  let ev: EvaluationPac | string | null | undefined = fnc && fnc.commentaire_evaluation;
  if (typeof ev === 'string') { try { ev = JSON.parse(ev); } catch { ev = {}; } }
  return (ev || {}) as EvaluationPac;
}

// Date de solde attendue : celle enregistrée, sinon ouverture + délai.
export function _execDocDateDue(fnc: ConstatationPac): string {
  if (fnc.date_due_cloture) return String(fnc.date_due_cloture).slice(0, 10);
  const delai = parseInt(fnc.delai_solde || fnc.delai_correction || '0', 10);
  const ouv = fnc.date_ouverture || String(fnc.date_creation || '').slice(0, 10);
  if (!delai || !ouv) return '';
  const d = new Date(ouv);
  d.setDate(d.getDate() + delai);
  return d.toISOString().slice(0, 10);
}

// ── Fiche de constat ─────────────────────────────────────────────
// Le constat lui-même : ce qui a été relevé, au regard de quoi, avec quelle
// échéance de traitement. Une page par constatation.
export function _execFicheConstatCorps(fnc: ConstatationPac, dossier: Dossier | null | undefined): string {
  const ev = _execDocEvaluation(fnc);
  const dom = (execEtat().data.domaines || []).find((d) => d.id === fnc.domaine_id || d.code === fnc.domaine_id);
  const sec = (execEtat().data.secteurs || []).find((x) => x.id === fnc.secteur_id);
  const crit = String(fnc.criticite || fnc.gravite || '').toLowerCase();
  const preuves = (fnc.preuves_constatation || []) as PreuvePac[];
  return `
    ${_execDocEntete(te('fiche_constat'), fnc.reference || '', _execStatutLisible(fnc.statut))}
    <div class="grille">
        ${_execDocChamp(te('provider'), esc(fnc.prestataire_nom || (dossier || {}).prestataire_nom || ''))}
        ${_execDocChamp(te('domaine_label'), esc(dom ? dom.nom : (fnc.domaine_id || '')))}
        ${_execDocChamp('Secteur', esc(sec ? sec.nom : (fnc.secteur_id || '')))}
        ${_execDocChamp(te('criticite_label'), `<span class="etiquette crit-${escAttr(crit)}">${esc(fnc.criticite || fnc.gravite || '—')}</span>`)}
        ${_execDocChamp(te('date_ouverture'), _execDocJour(fnc.date_ouverture || fnc.date_creation))}
        ${_execDocChamp(te('delai_label'), `${esc(fnc.delai_solde || '—')} ${te('jours')}`)}
        ${_execDocChamp(te('date_due_label'), _execDocJour(_execDocDateDue(fnc)))}
        ${_execDocChamp(te('emis_par'), esc(fnc.emis_par || ''))}
        ${_execDocChamp(te('adresse_a'), esc(fnc.adresse_a || ''))}
    </div>
    ${(dossier && (dossier.reference || dossier.notification_ref)) ? `<div class="grille">
        ${_execDocChamp(te('dossier'), esc(dossier.reference || ''))}
        ${_execDocChamp('Notification', esc(dossier.notification_ref || ''))}
        ${_execDocChamp(te('objet'), esc(dossier.objet_activite || dossier.notification_objet || ''))}
    </div>` : ''}
    ${_execDocSection(te('ref_reglementaires_label'), _execDocTexte(fnc.ref_reglementaires || fnc.exigence_ref))}
    ${_execDocSection(te('description_constatation'), _execDocTexte(fnc.description || fnc.titre))}
    ${_execDocSection(te('recommandation'), _execDocTexte(fnc.recommandation))}
    ${_execDocSection(te('preuves'), _execDocPreuves(preuves))}
    ${ev.rejet_info ? _execDocSection(te('motif_rejet'), _execDocTexte(ev.rejet_info.motif)) : ''}`;
}

export function execFicheConstatPdf(fncId: unknown): void {
  const dossier = execEtat().selectedDossier || {};
  const fnc = (dossier.constatations || []).find((c) => c.id === fncId)
    || (execEtat().data.constatations || []).find((c) => c.id === fncId);
  if (!fnc) { toastDe()(te('no_data'), 'warning'); return; }
  _execDocOuvrir(`${te('fiche_constat')} — ${fnc.reference || ''}`,
    _execFicheConstatCorps(fnc, dossier));
}

// Toutes les constatations d'un dossier, une fiche par page.
export function execFichesConstatDossier(dossierId: unknown): void {
  const dossier = execEtat().selectedDossier || {};
  const liste = dossier.constatations || [];
  if (!liste.length) { toastDe()(te('no_data'), 'info'); return; }
  const corps = liste.map((c, i) => `<div${i ? ' style="page-break-before:always;"' : ''}>`
    + `${_execFicheConstatCorps(c, dossier)}</div>`).join('');
  _execDocOuvrir(`${te('fiches_constat')} — ${dossier.reference || dossierId}`, corps);
}

// ── Fiche de suivi (plan d'actions correctives) ──────────────────
// Le traitement de la constatation : plan retenu, preuves, évaluation de
// l'AAC et échanges de suivi. Se lit à la suite de la fiche de constat.
export async function execExporterFncPdf(fncId: unknown): Promise<void> {
  let fnc: ConstatationPac | null | undefined;
  try {
    fnc = await api(`${execApiRacine()}/constatations/${fncId}`) as ConstatationPac | null | undefined;
  } catch (e) {
    console.error('Export FNC :', e);
    toastDe()((e && messageDe(e)) || te('err_preparation_document'), 'error');
    return;
  }
  if (!fnc) return;

  const ev = _execDocEvaluation(fnc);
  const anac = ev.evaluation_anac || {};
  const acceptation = anac.acceptation || {};
  const verif = anac.verification || {};
  const cloture = anac.cloture || {};
  const pac = (fnc.actions_correctives || [])[0] || {};
  const dom = (execEtat().data.domaines || []).find((d) => d.id === fnc.domaine_id || d.code === fnc.domaine_id);
  const crit = String(fnc.criticite || fnc.gravite || '').toLowerCase();

  const commentaires: LigneSuivi[] = [
    ...Object.entries(ev.items_comments || {}).flatMap(([cle, l]) => (l || []).map((x) => ({
      date: x.date, auteur: x.auteur, items: [cle === 'cause_primaire' ? 'cause' : cle], texte: x.texte,
    }))),
    ...(ev.suivi_commentaires || []).filter((x) => x.publie),
  ].sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const corps = `
    ${_execDocEntete(te('fiche_suivi_pac'), fnc.reference || '', _execStatutLisible(fnc.statut))}
    <div class="grille">
        ${_execDocChamp(te('provider'), esc(fnc.prestataire_nom || ''))}
        ${_execDocChamp(te('domaine_label'), esc(dom ? dom.nom : (fnc.domaine_id || '')))}
        ${_execDocChamp(te('criticite_label'), `<span class="etiquette crit-${escAttr(crit)}">${esc(fnc.criticite || fnc.gravite || '—')}</span>`)}
        ${_execDocChamp(te('date_ouverture'), _execDocJour(fnc.date_ouverture || fnc.date_creation))}
        ${_execDocChamp(te('date_due_label'), _execDocJour(_execDocDateDue(fnc)))}
        ${_execDocChamp(te('date_solde'), _execDocJour(cloture.date_solde || fnc.date_solde))}
    </div>

    ${_execDocSection(te('description_constatation'), _execDocTexte(fnc.description || fnc.titre))}

    ${_execDocSection(te('plan_actions_correctives'), `
        <h3>${te('cause_root')}</h3>${_execDocTexte(pac.cause_primaire)}
        <h3>${te('action_curative_correction')}${pac.curative_date_prevue
      ? ` — ${te('date_prevue')} : ${_execDocJour(pac.curative_date_prevue)}` : ''}</h3>
        ${_execDocTexte(pac.action_curative)}
        ${_execDocPreuves(pac.curative_preuves as PreuvePac[] | undefined)}
        <h3>${te('action_corrective_prevention')}${pac.corrective_date_prevue
      ? ` — ${te('date_prevue')} : ${_execDocJour(pac.corrective_date_prevue)}` : ''}</h3>
        ${_execDocTexte(pac.actions_correctives)}
        ${_execDocPreuves(pac.corrective_preuves as PreuvePac[] | undefined)}`)}

    ${_execDocSection(te('evaluation_suivi_aac'), `
        <div class="paire">
            <div class="encadre">
                <h3 style="margin-top:0;">${te('acceptation_propositions')}</h3>
                <p>${te('pac_accepte')} : <strong>${acceptation.accepte === 'OUI' ? te('oui_label') : '—'}</strong>${
          acceptation.date ? ` · ${te('date_acceptation')} ${_execDocJour(acceptation.date)}` : ''}</p>
                <p>${te('verifier_terrain')} : <strong>${verif.verification_terrain ? te('oui_label') : te('non_label')}</strong></p>
                <h3>${te('preuves_recueillies')}</h3>
                ${_execDocPreuves(verif.preuves_mise_oeuvre as PreuvePac[] | undefined) || '<p class="vide">—</p>'}
            </div>
            <div class="encadre">
                <h3 style="margin-top:0;">${te('cloture_fnc')}</h3>
                <p>${te('mise_oeuvre_effective')} : <strong>${cloture.mise_en_oeuvre_effective === 'OUI' ? te('oui_label') : '—'}</strong></p>
                <p>${te('date_solde')} : ${_execDocJour(cloture.date_solde || fnc.date_solde)}</p>
                <p>${te('solde_par')} : ${esc(cloture.solde_par || '—')}</p>
            </div>
        </div>
        <h3>${te('commentaire_general_suivi')}</h3>
        ${_execDocLignes(((verif.suivis || []) as SuiviAac[]).map((x) => [_execDocJour(x.date), x.auteur, esc(x.texte || '')]))
      || '<p class="vide">—</p>'}`)}

    ${_execDocSection(te('details_suivi'), _execDocLignes(commentaires.map((c) => [
    _execDocJour(c.date), c.auteur,
    `${(c.items || []).map((k) => `<span class="etiquette">${esc(k === 'autres'
      ? (c.precision || te('motif_autres')) : te(`item_${k}`))}</span>`).join(' ')} ${esc(c.texte || '')}`,
  ])))}`;

  _execDocOuvrir(`${te('fiche_suivi_pac')} — ${fnc.reference || ''}`, corps);
}

// Libellé lisible d'un statut de constatation.
export function _execStatutLisible(statut: unknown): string {
  const cle = String(statut || '');
  const libelle = te(cle);
  return libelle && libelle !== cle ? libelle : cle;
}
