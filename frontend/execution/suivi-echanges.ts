// OASIS — « Exécution de la Surveillance » (SURV) : les échanges entre
// l'Autorité et l'organisme sur une constatation — le fil, le repère de
// lecture, le bouton du bandeau et son tiroir (ADR-003, 5.c — n° 5.f.165).
//
// Portage, à la lettre, d'`exec-pac-suivi.js`.
import { api, dateHeureLisible, esc, execApiRacine, execEtat, icones, messageDe, ouvrirPac, te, toastDe } from './partage';
import type { EchangePac } from './suivi-types';
// ══════════════════════════════════════
//  Échanges AAC ↔ prestataire sur une constatation
// ══════════════════════════════════════
// Même présentation que la négociation de l'étape Confirmation : fil de
// bulles, réponse en bas. Sans le volet d'accord, propre à l'activité.
export function _execEchangesPacHtml(echanges: EchangePac[] | null | undefined, fncId: unknown, verrouille: unknown): string {
  const moi = (execEtat().user || {}).username || '';
  const fil = (echanges || []).map((e, i) => {
    const aMoi = e.auteur_id && e.auteur_id === moi;
    // Le rappel ne court que sur une liste : `echanges` en est une.
    const suivant = (echanges as EchangePac[])[i + 1];
    const dernierDuGroupe = !(suivant && suivant.auteur_id === e.auteur_id);
    const initiales = ((e.auteur_prenom || 'U')[0] + ((e.auteur_nom || '')[0] || '')).toUpperCase();
    const nom = `${esc(e.auteur_prenom || '')} ${esc(e.auteur_nom || '')}`.trim();
    const avatar = !aMoi
      ? `<div class="exchange-avatar"${dernierDuGroupe ? '' : ' style="visibility:hidden;"'}>${initiales}</div>`
      : '';
    return `<div class="exchange-bubble-row ${aMoi ? 'self' : 'other'}">
            ${avatar}
            <div class="exchange-bubble">
                <div class="exchange-bubble-body">${esc(String(e.contenu || '').trim())}</div>
            </div>
        </div>
        ${dernierDuGroupe ? `<div class="exchange-bubble-time ${aMoi ? 'self' : 'other'}">
            <span class="exchange-bubble-auteur">${nom || (e.auteur_type === 'aac' ? te('aac_label') : '—')}</span>
            <span>${dateHeureLisible(e.date_creation)}</span>
        </div>` : ''}`;
  }).join('');

  return `<div class="exchange-chat discussions-chat" id="exec_pac_echanges">
        ${echanges && echanges.length ? fil
      : `<p style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:1.25rem 0;">${te('no_data')}</p>`}
    </div>
    ${verrouille ? '' : `<div class="exchange-reply">
        <label>${te('repondre')}</label>
        <div class="exchange-reply-row">
            <textarea class="form-input" id="exec_pac_echange_msg" rows="1" placeholder="${te('votre_message')}"
                      style="resize:none;overflow:hidden;min-height:2.2rem;line-height:1.4;"
                      oninput="this.style.height='auto';this.style.height=this.scrollHeight+'px';"></textarea>
            <button class="btn btn-primary" onclick="execEnvoyerEchangePac('${fncId}')">
                ${icones().send} ${te('envoyer')}
            </button>
        </div>
    </div>`}`;
}

// Repère de lecture : dernier passage du compte dans le fil de la
// constatation. Un message d'autrui postérieur est réputé non lu.
export function _execPacCleLecture(fncId: unknown): string {
  const u = (execEtat().user || {}).username || 'anonyme';
  return `pac_echanges_lu_${fncId}_${u}`;
}

export function _execPacNonLus(fncId: unknown, echanges: EchangePac[] | null | undefined): number {
  const moi = (execEtat().user || {}).username || '';
  const repere = localStorage.getItem(_execPacCleLecture(fncId)) || '';
  return (echanges || []).filter((e) => e.auteur_id !== moi
    && String(e.date_creation || '') > repere).length;
}

// Bouton du bandeau + tiroir des discussions, à la place de la croix.
export function _execPacInstallerDiscussions(fncId: unknown, echanges: EchangePac[] | null | undefined, verrouille: unknown): void {
  const entete = document.querySelector('#execSlider .exec-slider-header');
  if (!entete) return;
  entete.querySelector('.exec-slider-close')?.remove();
  entete.querySelector('.exec-pac-discussions')?.remove();

  const nonLus = _execPacNonLus(fncId, echanges);
  const bouton = document.createElement('button');
  bouton.className = `exec-pac-discussions${nonLus ? ' alerte' : ''}`;
  bouton.type = 'button';
  bouton.title = te('discussions');
  bouton.innerHTML = `${icones().send} <span>${te('discussions')}</span>
        ${nonLus ? `<span class="exec-pac-discussions-pastille">${nonLus}</span>`
      : (echanges || []).length ? `<span class="exec-pac-discussions-compte">${(echanges as EchangePac[]).length}</span>` : ''}`;
  bouton.onclick = () => execPacDiscussionsOuvrir(fncId);
  entete.appendChild(bouton);

  // Tiroir : glisse de la droite, sur le tiers de la largeur.
  document.getElementById('execPacTiroir')?.remove();
  const tiroir = document.createElement('div');
  tiroir.id = 'execPacTiroir';
  tiroir.className = 'exec-pac-tiroir';
  tiroir.innerHTML = `<div class="exec-pac-tiroir-tete">
            <span>${te('discussions')}</span>
            <button type="button" onclick="execPacDiscussionsFermer()" title="${te('close')}">${icones().close}</button>
        </div>
        <div class="exec-pac-tiroir-corps">${_execEchangesPacHtml(echanges, fncId, verrouille)}</div>`;
  document.body.appendChild(tiroir);
  // Bord supérieur calé sur celui du formulaire, quelle que soit la hauteur
  // du bandeau de l'application.
  const volet = document.getElementById('execSlider');
  if (volet) tiroir.style.top = `${Math.round(volet.getBoundingClientRect().top)}px`;
}

export function execPacDiscussionsOuvrir(fncId: unknown): void {
  const tiroir = document.getElementById('execPacTiroir');
  if (!tiroir) return;
  tiroir.classList.add('ouvert');
  // Tout est lu à l'ouverture : le bouton reprend sa couleur.
  localStorage.setItem(_execPacCleLecture(fncId), new Date().toISOString());
  const bouton = document.querySelector('.exec-pac-discussions');
  if (bouton) {
    bouton.classList.remove('alerte');
    bouton.querySelector('.exec-pac-discussions-pastille')?.classList.add('exec-pac-discussions-compte');
    bouton.querySelector('.exec-pac-discussions-pastille')?.classList.remove('exec-pac-discussions-pastille');
  }
  const fil = tiroir.querySelector('.exchange-chat');
  if (fil) fil.scrollTop = fil.scrollHeight;
  tiroir.querySelector<HTMLElement>('#exec_pac_echange_msg')?.focus();
}

export function execPacDiscussionsFermer(): void {
  document.getElementById('execPacTiroir')?.classList.remove('ouvert');
}

export async function execEnvoyerEchangePac(fncId: unknown): Promise<void> {
  const zone = document.getElementById('exec_pac_echange_msg') as HTMLTextAreaElement | null;
  const contenu = (zone && zone.value || '').trim();
  if (!contenu) return;
  try {
    await api(`${execApiRacine()}/constatations/${fncId}/echanges`, {
      method: 'POST',
      body: JSON.stringify({ contenu }),
    });
    (zone as HTMLTextAreaElement).value = '';
    await ouvrirPac(fncId);
    execPacDiscussionsOuvrir(fncId);          // le tiroir reste ouvert
  } catch (e) {
    console.error('Envoi échange PAC :', e);
    toastDe()((e && messageDe(e)) || te('err_envoi_message'), 'error');
  }
}
