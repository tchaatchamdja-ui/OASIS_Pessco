// OASIS — « Exécution de la Surveillance » (SURV) : les pièces jointes du
// suivi d'un PAC — leur relevé, leur gabarit, leur reprise, leur retrait, la
// fenêtre d'intitulé et le dépôt (ADR-003, 5.c — n° 5.f.164).
//
// Portage, à la lettre, de la fin d'`exec-pac.js`.
import { dateLisible, deposerPiece, esc, escAttr, icones, jour, messageDe, te, toast } from './partage';
import type { PreuvePac } from './pac-types';

export function _collectProofsFromContainer(containerId: unknown): PreuvePac[] {
  const proofs: PreuvePac[] = [];
  document.querySelectorAll(`#${containerId} > div`).forEach((div, i) => {
    const d = (div as HTMLElement).dataset || {};
    if (!d.path) return;
    proofs.push({
      numero: i + 1,
      filename: d.filename || d.intitule || '',
      path: d.path,
      intitule: d.intitule || '',
      commentaire: d.commentaire || '',
      date: d.date || '',
    });
  });
  return proofs;
}

// ── Pièces jointes : intitulé, commentaire, numérotation ─────────
// Une pièce se lit de la même façon qu'elle vienne du serveur ou d'un dépôt
// à l'instant : un seul gabarit, et une renumérotation après chaque retrait.
export function _execPreuveHtml(p: PreuvePac, numero: unknown, editable: unknown): string {
  const intitule = p.intitule || p.filename || '';
  const fichier = p.filename || '';
  // Le fichier s'ouvre dans un onglet, servi sous l'intitulé de la pièce ;
  // son nom d'origine ne paraît nulle part.
  const lien = p.path
    ? `${p.path}${p.path.includes('?') ? '&' : '?'}nom=${encodeURIComponent(intitule)}`
    : '';
  const date = (p.date || '').slice(0, 10);
  return `<div class="exec-preuve" data-path="${escAttr(p.path || '')}" data-filename="${escAttr(fichier)}"
                 data-intitule="${escAttr(intitule)}" data-commentaire="${escAttr(p.commentaire || '')}"
                 data-date="${escAttr(date)}">
        <div class="exec-preuve-tete">
            <span class="exec-preuve-num">${numero}</span>
            ${icones().file}
            ${lien
                ? `<a class="exec-preuve-intitule" href="${escAttr(lien)}" target="_blank" rel="noopener"
                       title="${te('ouvrir_piece')}">${esc(intitule)}</a>`
                : `<span class="exec-preuve-intitule">${esc(intitule)}</span>`}
            ${date ? `<span class="exec-preuve-date" title="${te('preuve_date')}">${dateLisible(date)}</span>` : ''}
            ${editable ? `<button type="button" class="btn btn-sm btn-outline" title="${te('modifier_piece')}"
                onclick="execPreuveModifier(this)">${icones().edit}</button>
            <button type="button" class="btn btn-sm btn-danger" title="${te('supprimer')}"
                onclick="execPreuveSupprimer(this)">${icones().x}</button>` : ''}
        </div>
        <div class="exec-preuve-comm"${p.commentaire ? '' : ' hidden'}>${esc(p.commentaire || '')}</div>
    </div>`;
}

// Reprise de l'intitulé et du commentaire d'une pièce déjà déposée.
export async function execPreuveModifier(bouton: HTMLElement): Promise<void> {
  const ligne = bouton.closest('.exec-preuve') as HTMLElement | null;
  if (!ligne) return;
  const d = ligne.dataset;
  const saisie = await _execPreuveModal(d.intitule || d.filename || '', {
    titre: te('modifier_piece'),
    intitule: d.intitule || '',
    commentaire: d.commentaire || '',
    valider: te('enregistrer'),
  });
  if (!saisie) return;
  d.intitule = saisie.intitule;
  d.commentaire = saisie.commentaire;
  const titre = ligne.querySelector('.exec-preuve-intitule') as HTMLAnchorElement | null;
  if (titre) {
    titre.textContent = saisie.intitule;
    if (titre.tagName === 'A' && d.path) {
      titre.href = `${d.path}${d.path.includes('?') ? '&' : '?'}nom=${encodeURIComponent(saisie.intitule)}`;
    }
  }
  const comm = ligne.querySelector('.exec-preuve-comm') as HTMLElement | null;
  if (comm) {
    comm.textContent = saisie.commentaire;
    comm.hidden = !saisie.commentaire;
  }
}

export function _execRenumeroterPreuves(container: Element | null | undefined): void {
  if (!container) return;
  [...container.children].forEach((div, i) => {
    const num = div.querySelector('.exec-preuve-num');
    if (num) num.textContent = String(i + 1);
  });
}

export function execPreuveSupprimer(bouton: HTMLElement): void {
  const ligne = bouton.closest('.exec-preuve');
  const container = ligne && ligne.parentElement;
  if (ligne) ligne.remove();
  _execRenumeroterPreuves(container);
}

/** Ce que la fenêtre d'intitulé rend : l'intitulé, et le commentaire. */
export interface SaisiePreuve {
  intitule: string;
  commentaire: string;
}

/** Ce qu'une reprise pose dans la fenêtre. */
interface ReprisePreuve {
  titre?: string;
  intitule?: string;
  commentaire?: string;
  valider?: string;
}

// Boîte de dialogue posée avant l'envoi : intitulé de la pièce, puis
// commentaire facultatif adressé à l'AAC. Résout à `null` si l'on renonce.
export function _execPreuveModal(nomFichier: unknown, reprise?: ReprisePreuve | null): Promise<SaisiePreuve | null> {
  return new Promise((resolve) => {
    document.getElementById('exec_preuve_modal')?.remove();
    const r: ReprisePreuve = reprise || {};
    const defaut = r.intitule !== undefined && r.intitule !== ''
      ? r.intitule
      : String(nomFichier || '').replace(/\.[^.]+$/, '');
    const el = document.createElement('div');
    el.id = 'exec_preuve_modal';
    el.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.5);z-index:10001;display:flex;align-items:center;justify-content:center;';
    const fermer = (valeur: SaisiePreuve | null): void => { el.remove(); resolve(valeur); };
    el.onclick = (e) => { if (e.target === el) fermer(null); };
    el.innerHTML = `
        <div style="background:var(--bg-card,#fff);border-radius:12px;padding:1.5rem;width:460px;max-width:92vw;box-shadow:0 20px 60px rgba(0,0,0,0.3);">
            <h3 style="margin:0 0 1rem;font-size:1rem;font-weight:700;">${r.titre || te('preuve_dialogue_titre')}</h3>
            <div class="form-group" style="margin-bottom:0.85rem;">
                <label for="exec_preuve_intitule" style="font-size:0.85rem;font-weight:600;margin-bottom:0.4rem;display:block;">${te('preuve_intitule')} *</label>
                <input type="text" id="exec_preuve_intitule" class="form-input" value="${escAttr(defaut)}" placeholder="${te('preuve_intitule_exemple')}">
            </div>
            <div class="form-group" style="margin-bottom:1.25rem;">
                <label for="exec_preuve_commentaire" style="font-size:0.85rem;font-weight:600;margin-bottom:0.4rem;display:block;">${te('preuve_commentaire')}</label>
                <textarea id="exec_preuve_commentaire" class="form-input" rows="3" style="resize:vertical;" placeholder="${te('preuve_commentaire_aide')}">${esc(r.commentaire || '')}</textarea>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
                <button class="btn btn-outline" id="exec_preuve_annuler">${te('cancel')}</button>
                <button class="btn btn-primary" id="exec_preuve_ok">${r.valider || te('ajouter')}</button>
            </div>
        </div>`;
    document.body.appendChild(el);
    const champ = el.querySelector('#exec_preuve_intitule') as HTMLInputElement;
    champ.focus();
    champ.select();
    (el.querySelector('#exec_preuve_annuler') as HTMLElement).onclick = () => fermer(null);
    (el.querySelector('#exec_preuve_ok') as HTMLElement).onclick = () => {
      const intitule = (champ.value || '').trim();
      if (!intitule) { toast(te('preuve_intitule_requis'), 'warning'); champ.focus(); return; }
      fermer({ intitule, commentaire: ((el.querySelector('#exec_preuve_commentaire') as HTMLTextAreaElement).value || '').trim() });
    };
    champ.onkeydown = (e) => { if (e.key === 'Enter') (el.querySelector('#exec_preuve_ok') as HTMLElement).click(); };
  });
}

export function execUploadPACProof(inputPrefix: unknown): void {
  document.getElementById(`${inputPrefix}_input`)?.click();
}

export async function execHandlePACProofUpload(files: (Iterable<File> & { length: number }) | null | undefined, containerId: string): Promise<void> {
  if (!files || files.length === 0) return;
  const container = document.getElementById(containerId);
  for (const file of files) {
    // L'intitulé est demandé avant l'envoi : renoncer n'envoie rien.
    const saisie = await _execPreuveModal(file.name);
    if (!saisie) continue;
    try {
      // Le serveur enregistre la pièce sous cet intitulé, non sous le nom
      // du fichier choisi sur le poste.
      const data = await deposerPiece(file, saisie.intitule);
      if (container) {
        container.insertAdjacentHTML('beforeend', _execPreuveHtml({
          filename: data.filename as string, path: data.path as string,
          intitule: saisie.intitule, commentaire: saisie.commentaire,
          date: jour(),
        }, container.children.length + 1, true));
        _execRenumeroterPreuves(container);
      }
    } catch (e) {
      console.error('Upload PAC proof error:', e);
      toast((e && messageDe(e)) || te('err_depot_piece'), 'error');
    }
  }
}
