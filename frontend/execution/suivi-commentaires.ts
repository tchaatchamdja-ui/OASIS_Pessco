// OASIS — « Exécution de la Surveillance » (SURV) : les commentaires de suivi
// du PAC et les suivis généraux de l'Autorité — leur gabarit, leur reprise,
// leur retrait, le composeur et ses pièces (ADR-003, 5.c — n° 5.f.165).
//
// Portage, à la lettre, d'`exec-pac-suivi.js`.
import { confirmerDe, dateLisible, deposerPiece, esc, escAttr, execEtat, icones, jour, messageDe, te, toastDe } from './partage';
import type { EvaluationPac } from './pac-types';
import type { CommentaireFil, PieceSuivi, SuiviAac } from './suivi-types';
// ══════════════════════════════════════
//  Commentaires de suivi (volet droit du formulaire PAC)
// ══════════════════════════════════════
// Champs du plan pouvant faire l'objet d'un commentaire, plus « Autres ».
// Rédaction réservée à l'AAC ; le prestataire lit.
export const EXEC_PAC_ITEMS_COMMENTABLES = [
  'cause', 'action_curative', 'date_curative', 'preuves_curative',
  'action_corrective', 'date_corrective', 'preuves_corrective',
];

// `modifiable` : commentaire encore au brouillon, non transmis au prestataire.
// `rang` numérote les suivis transmis au postulant — 0 pour un brouillon,
// qui n'en porte pas encore. `deplie` n'est vrai que pour le dernier : les
// précédents se consultent d'un clic sur leur en-tête.
export function _execCommentaireSuiviHtml(c: CommentaireFil, modifiable: unknown, rang: unknown, deplie: unknown): string {
  const items = (c.items || []).map((k) => (k === 'autres'
    ? (c.precision || te('motif_autres')) : te(`item_${k}`)));
  const brouillon = !c.publie;
  const fichiers = c.fichiers || [];
  return `<div class="exec-suivi-comm${brouillon ? ' brouillon' : ''}${deplie ? '' : ' replie'}" data-date="${escAttr(c.date || '')}" data-auteur="${escAttr(c.auteur || '')}"
                 data-items="${escAttr((c.items || []).join(','))}" data-precision="${escAttr(c.precision || '')}"
                 data-texte="${escAttr(c.texte || '')}" data-publie="${c.publie ? '1' : ''}"
                 data-fichiers="${escAttr(JSON.stringify(fichiers))}">
        <div class="exec-suivi-comm-tete" onclick="execSuiviCommToggle(this)">
            <span class="exec-suivi-comm-chevron">${icones().chevronDown}</span>
            <strong>${rang ? `${te('suivi_rang')} ${rang}` : esc(c.auteur || '')}</strong>
            <span>
                ${rang ? `<em class="exec-suivi-auteur">${esc(c.auteur || '')}</em>` : ''}
                ${brouillon ? `<em class="exec-suivi-brouillon">${te('non_transmis')}</em>` : ''}
                ${c.date ? dateLisible(String(c.date).slice(0, 10)) : ''}
                ${modifiable && brouillon ? `<button type="button" class="exec-suivi-action" title="${te('modifier')}"
                        onclick="event.stopPropagation();execModifierCommentaireSuivi(this)">${icones().edit}</button>
                    <button type="button" class="exec-suivi-action exec-suivi-supprimer" title="${te('supprimer')}"
                        onclick="event.stopPropagation();execSupprimerCommentaireSuivi(this)">${icones().x}</button>` : ''}
            </span>
        </div>
        <div class="exec-suivi-comm-corps">
            <div class="exec-suivi-comm-items">${items.map((l) => `<span>${esc(l)}</span>`).join('')}</div>
            <div class="exec-suivi-comm-texte">${esc(c.texte || '')}</div>
            ${fichiers.length ? `<div class="exec-suivi-comm-pj">${fichiers.map((f) => `
                <a href="${escAttr(f.path || '')}?nom=${encodeURIComponent(f.filename || '')}" target="_blank" rel="noopener">
                    ${icones().file} ${esc(f.filename || '')}</a>`).join('')}</div>` : ''}
        </div>
    </div>`;
}

// Un suivi se replie et se déplie d'un clic sur son en-tête.
export function execSuiviCommToggle(tete: HTMLElement): void {
  tete.closest('.exec-suivi-comm')?.classList.toggle('replie');
}

// Reprise d'un commentaire non transmis : il repart dans le composeur.
export function execModifierCommentaireSuivi(bouton: HTMLElement): void {
  const bloc = bouton.closest<HTMLElement>('.exec-suivi-comm');
  const composeur = document.querySelector('.exec-suivi-composeur');
  if (!bloc || !composeur) return;
  const items = (bloc.dataset.items || '').split(',').filter(Boolean);
  composeur.querySelectorAll<HTMLInputElement>('.exec-suivi-items input').forEach((i) => {
    i.checked = items.includes(i.value);
  });
  const p = document.getElementById('pac_suivi_precision') as HTMLInputElement | null;
  if (p) p.value = bloc.dataset.precision || '';
  const t = document.getElementById('pac_suivi_texte') as HTMLTextAreaElement | null;
  if (t) t.value = bloc.dataset.texte || '';
  // Les pièces du brouillon repartent avec lui dans le composeur.
  const pj = document.getElementById('pac_suivi_pj_liste');
  if (pj) {
    pj.innerHTML = '';
    let fichiers: PieceSuivi[] = [];
    try { fichiers = JSON.parse(bloc.dataset.fichiers || '[]'); } catch { fichiers = []; }
    fichiers.forEach((f) => {
      const ligne = document.createElement('span');
      ligne.className = 'exec-suivi-pj-item';
      ligne.dataset.path = f.path || '';
      ligne.dataset.filename = f.filename || '';
      ligne.innerHTML = `${icones().file} ${esc(f.filename || '')}
                <button type="button" title="${te('supprimer')}"
                        onclick="this.parentElement.remove()">${icones().x}</button>`;
      pj.appendChild(ligne);
    });
  }
  bloc.remove();
  execSuiviItemsChange();
  if (t) t.focus();
}

export async function execSupprimerCommentaireSuivi(bouton: HTMLElement): Promise<void> {
  if (!await confirmerDe()(te('confirm_supprimer_commentaire'))) return;
  const liste = document.getElementById('pac_suivi_liste');
  bouton.closest('.exec-suivi-comm')?.remove();
  if (liste && !liste.querySelector('.exec-suivi-comm')) {
    liste.innerHTML = `<em class="exec-suivi-vide" style="color:var(--text-muted);font-size:0.75rem;">${te('aucun_commentaire')}</em>`;
  }
}

// Les commentaires en attente deviennent visibles du prestataire dès que
// l'AAC rend une décision : ils ne sont alors plus modifiables.
export function _execPublierCommentairesSuivi(evalData: EvaluationPac): EvaluationPac {
  (evalData.suivi_commentaires || []).forEach((c) => { c.publie = true; });
  return evalData;
}

// Le commentaire ne s'ouvre qu'une fois l'item désigné ; « Autres » réclame
// sa précision.
// Intitulé porté par une case du composeur.
export function _execSuiviLibelleItem(cle: unknown): string {
  return cle === 'autres' ? te('motif_autres') : te(`item_${cle}`);
}

// Les lignes inscrites par les cases se reconnaissent à leur numérotation ;
// ce que l'AAC écrit à leur suite est du texte libre, jamais renuméroté.
const EXEC_SUIVI_LIGNE = /^\s*\d+\.\s/;

// La numérotation suit l'ordre des choix, sans trou : cocher ajoute une ligne,
// décocher retire la sienne, et les lignes restantes se renumérotent.
export function _execSuiviRenumeroter(zone: HTMLTextAreaElement): void {
  let n = 0;
  zone.value = zone.value.split('\n').map((ligne) => (EXEC_SUIVI_LIGNE.test(ligne)
    ? ligne.replace(EXEC_SUIVI_LIGNE, () => `${++n}. `)
    : ligne)).join('\n');
}

// ── Teinte des « Résultats du Suivi » ────────────────────────────
// La couleur de la section dit où en est la constatation, d'un coup d'œil :
//   PAC refusé                       rouge clair
//   PAC accepté                      orange
//   … et vérification sur le terrain vert clair
//   … et mise en oeuvre effective    vert foncé (comme une clôture)
export function execPacTeinteResultats(): void {
  const section = document.getElementById('exec_resultats_suivi');
  if (!section) return;
  const coche = (id: string) => !!(document.getElementById(id) as HTMLInputElement | null)?.checked;
  const accepte = coche('anac_pac_accepte');
  const effective = coche('anac_mise_effective');
  const soldee = (execEtat().selectedConstatation || {}).statut === 'soldee';
  const etat = (!accepte && 'refuse')
    || ((effective || soldee) && 'clos')
    || (coche('anac_verif_terrain') && 'terrain')
    || 'accepte';
  section.classList.remove('teinte-refuse', 'teinte-accepte', 'teinte-terrain', 'teinte-clos');
  section.classList.add(`teinte-${etat}`);
}

export function execSuiviItemsChange(caseCochee?: HTMLInputElement): void {
  const composeur = document.querySelector('.exec-suivi-composeur');
  if (!composeur) return;
  const coches = [...composeur.querySelectorAll('.exec-suivi-items input:checked')];
  const autres = document.getElementById('pac_suivi_autres') as HTMLInputElement | null;
  const precision = document.getElementById('pac_suivi_precision');
  if (precision) precision.hidden = !(autres && autres.checked);
  const pret = coches.length > 0;
  const texte = document.getElementById('pac_suivi_texte') as HTMLTextAreaElement | null;
  const bouton = document.getElementById('pac_suivi_ajouter') as HTMLButtonElement | null;
  if (texte) {
    texte.disabled = !pret;
    texte.placeholder = pret ? te('suivi_saisir_commentaire') : te('suivi_choisir_item');
  }
  if (bouton) bouton.disabled = !pret;

  // L'item choisi s'inscrit dans la saisie : l'AAC n'a plus qu'à commenter.
  if (texte && caseCochee) {
    const libelle = _execSuiviLibelleItem(caseCochee.value);
    if (caseCochee.checked) {
      const fin = texte.value.replace(/\s+$/, '');
      texte.value = `${fin}${fin ? '\n' : ''}0. ${libelle} : `;
    } else {
      // Décocher retire la ligne de l'item — sauf si l'AAC y a déjà écrit :
      // ses mots priment sur la case.
      const marque = new RegExp(`^\\s*\\d+\\.\\s*${libelle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:(.*)$`);
      texte.value = texte.value.split('\n')
        .filter((l) => { const m = marque.exec(l); return !m || (m[1] as string).trim(); })
        .join('\n');
    }
    _execSuiviRenumeroter(texte);
    if (caseCochee.checked) {
      texte.focus();
      texte.setSelectionRange(texte.value.length, texte.value.length);
    }
  }
}

export function execAjouterCommentaireSuivi(): void {
  const composeur = document.querySelector('.exec-suivi-composeur');
  const liste = document.getElementById('pac_suivi_liste');
  if (!composeur || !liste) return;
  const items = [...composeur.querySelectorAll<HTMLInputElement>('.exec-suivi-items input:checked')].map((i) => i.value);
  const texte = ((document.getElementById('pac_suivi_texte') as HTMLTextAreaElement | null)?.value || '').trim();
  const precision = ((document.getElementById('pac_suivi_precision') as HTMLInputElement | null)?.value || '').trim();
  if (!items.length || !texte) return;
  if (items.includes('autres') && !precision) {
    toastDe()(te('motif_manquant'), 'warning');
    document.getElementById('pac_suivi_precision')?.focus();
    return;
  }
  const user = execEtat().user || {};
  const auteur = `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || user.username || 'Utilisateur';
  liste.querySelector('.exec-suivi-vide')?.remove();
  liste.insertAdjacentHTML('beforeend', _execCommentaireSuiviHtml({
    date: jour(), auteur, items, precision, texte,
    fichiers: _execSuiviFichiersDeposes(), publie: false,
  }, true, 0, true));
  liste.querySelectorAll('.exec-suivi-comm:not(:last-child)')
    .forEach((c) => c.classList.add('replie'));
  liste.scrollTop = liste.scrollHeight;
  // Le composeur repart à zéro pour le commentaire suivant.
  composeur.querySelectorAll<HTMLInputElement>('.exec-suivi-items input:checked').forEach((i) => { i.checked = false; });
  const p = document.getElementById('pac_suivi_precision') as HTMLInputElement | null;
  if (p) { p.value = ''; p.hidden = true; }
  const t = document.getElementById('pac_suivi_texte') as HTMLTextAreaElement | null;
  if (t) t.value = '';
  const pj = document.getElementById('pac_suivi_pj_liste');
  if (pj) pj.innerHTML = '';
  execSuiviItemsChange();
}

// Pièces déposées dans le composeur, en attente d'être portées au commentaire.
export function _execSuiviFichiersDeposes(): PieceSuivi[] {
  return [...document.querySelectorAll<HTMLElement>('#pac_suivi_pj_liste [data-path]')].map((e) => ({
    filename: e.dataset.filename || '', path: e.dataset.path || '',
  }));
}

export async function execSuiviJoindreFichiers(input: HTMLInputElement): Promise<void> {
  const liste = document.getElementById('pac_suivi_pj_liste');
  if (!liste || !input.files || !input.files.length) return;
  for (const fichier of [...input.files]) {
    try {
      const data = await deposerPiece(fichier);
      const ligne = document.createElement('span');
      ligne.className = 'exec-suivi-pj-item';
      ligne.dataset.path = data.path;
      ligne.dataset.filename = data.filename;
      ligne.innerHTML = `${icones().file} ${esc(data.filename)}
                <button type="button" title="${te('supprimer')}"
                        onclick="this.parentElement.remove()">${icones().x}</button>`;
      liste.appendChild(ligne);
    } catch (e) {
      console.error('Pièce jointe du suivi :', e);
      toastDe()(`${fichier.name} : ${(e && messageDe(e)) || te('televersement_impossible')}`, 'error');
    }
  }
  input.value = '';
}

export function _collectCommentairesSuivi(): CommentaireFil[] | null {
  const liste = document.getElementById('pac_suivi_liste');
  if (!liste) return null;
  return [...liste.querySelectorAll<HTMLElement>('.exec-suivi-comm')].map((d) => ({
    date: d.dataset.date || '',
    auteur: d.dataset.auteur || '',
    items: (d.dataset.items || '').split(',').filter(Boolean),
    precision: d.dataset.precision || '',
    texte: d.dataset.texte || '',
    fichiers: (() => { try { return JSON.parse(d.dataset.fichiers || '[]'); } catch { return []; } })(),
    publie: !!d.dataset.publie,
  })).filter((c) => c.texte);
}

// ── Commentaires généraux de suivi (AAC) ─────────────────────────
// Chaque suivi porte sa date et le nom de qui l'a enregistré.
export function _execSuiviHtml(s: SuiviAac, modifiable: unknown): string {
  return `<div class="exec-suivi" data-date="${escAttr(s.date || '')}" data-auteur="${escAttr(s.auteur || '')}" data-texte="${escAttr(s.texte || '')}">
        <div class="exec-suivi-tete">
            <strong>${esc(s.auteur || '')}</strong>
            <span>
                ${s.date ? dateLisible(String(s.date).slice(0, 10)) : ''}
                ${modifiable ? `<button type="button" class="exec-suivi-action" title="${te('modifier')}"
                        onclick="execModifierSuivi(this)">${icones().edit}</button>
                    <button type="button" class="exec-suivi-action exec-suivi-supprimer" title="${te('supprimer')}"
                        onclick="execSupprimerSuivi(this)">${icones().x}</button>` : ''}
            </span>
        </div>
        <div>${esc(s.texte || '')}</div>
    </div>`;
}

// Un suivi reste amendable tant que la constatation n'est pas clôturée.
export function execModifierSuivi(bouton: HTMLElement): void {
  const bloc = bouton.closest<HTMLElement>('.exec-suivi');
  const zone = document.getElementById('anac_suivi_saisie') as HTMLTextAreaElement | null;
  if (!bloc || !zone) return;
  zone.value = bloc.dataset.texte || '';
  bloc.remove();
  zone.focus();
}

export async function execSupprimerSuivi(bouton: HTMLElement): Promise<void> {
  if (!await confirmerDe()(te('confirm_supprimer_commentaire'))) return;
  const liste = document.getElementById('anac_suivis_list');
  bouton.closest('.exec-suivi')?.remove();
  if (liste && !liste.querySelector('.exec-suivi')) {
    liste.innerHTML = `<em class="exec-suivi-vide" style="color:var(--text-muted);font-size:0.75rem;">${te('aucun_suivi')}</em>`;
  }
}

export function execAjouterSuivi(): void {
  const zone = document.getElementById('anac_suivi_saisie') as HTMLTextAreaElement | null;
  const texte = (zone && zone.value || '').trim();
  if (!texte) return;
  const user = execEtat().user || {};
  const auteur = `${user.prenom || ''} ${user.nom || ''}`.trim() || user.email || user.username || 'Utilisateur';
  const liste = document.getElementById('anac_suivis_list');
  if (!liste) return;
  liste.querySelector('.exec-suivi-vide')?.remove();       // retire « aucun suivi »
  liste.insertAdjacentHTML('beforeend', _execSuiviHtml({
    date: jour(), auteur, texte,
  }, true));
  (zone as HTMLTextAreaElement).value = '';
  liste.scrollTop = liste.scrollHeight;
}

export function _collectSuivis(): SuiviAac[] | null {
  const liste = document.getElementById('anac_suivis_list');
  if (!liste) return null;
  return [...liste.querySelectorAll<HTMLElement>('.exec-suivi')].map((d) => ({
    date: d.dataset.date || '', auteur: d.dataset.auteur || '', texte: d.dataset.texte || '',
  })).filter((s) => s.texte);
}
