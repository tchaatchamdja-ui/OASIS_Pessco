// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le sous-menu « Pays » : les entités de
// l'ISO 3166-1, leurs filtres, leur table, le formulaire et la case UEMOA (ADR-003, 5.c — n° 5.f.148).
// Converti à la lettre depuis `ramp-parametres.js`.
import {
  arg, attr, champRequis, confirmer, esc, icones, memoriserDefilement, messageDe, norm,
  rampAfficherModal, rampApi, rampEtat, rampFermerModal, rampRenderPage, rampToast, rt,
} from './partage';
import type { PaysRamp } from './partage';

// ══════════════════════════════════════
//  Sous-menu Pays
// ══════════════════════════════════════
// Les 249 entités de l'ISO 3166-1 : nom, bigramme, autorité de l'aviation
// civile du pays et ses coordonnées, appartenance à l'UEMOA. Les huit États
// membres arrivent renseignés ; les autres se complètent au fil de l'eau.

export const rampPaysFiltres = (): Record<string, string> => rampEtat().pays.filtres;

export async function rampChargerPays(): Promise<void> {
  rampEtat().pays.chargement = true;
  try {
    const r = await rampApi('/pays') as { pays?: PaysRamp[]; modifiable?: unknown };
    rampEtat().pays.liste = r.pays || [];
    rampEtat().pays.modifiable = !!r.modifiable;
  } catch (e) {
    rampToast(messageDe(e) || rt('m_chargement_impossible'), 'error');
  } finally {
    rampEtat().pays.chargement = false;
  }
  rampPaysRedessiner();
}

// Seule la zone de résultats se refait : le champ de recherche garde son
// curseur d'une frappe à l'autre.
export function rampPaysRedessiner(): void {
  const zone = document.getElementById('rampPaysZone');
  if (!zone) { rampRenderPage(); return; }
  const rendreDefilement = memoriserDefilement();
  zone.innerHTML = rampPaysResultats();
  rendreDefilement();
}

export function rampPaysFiltrer(): PaysRamp[] {
  const F = rampPaysFiltres();
  const q = norm(F.recherche);
  return rampEtat().pays.liste.filter((p) => {
    const renseigne = !!(p.aac || p.site || (p.emails || []).length);
    return (!F.uemoa || (F.uemoa === 'oui' ? p.uemoa : !p.uemoa))
      && (!F.aac || (F.aac === 'oui' ? renseigne : !renseigne))
      && (!q || norm(`${p.nom} ${p.iso2} ${p.aac} ${p.adresse} ${p.site} ${(p.emails || []).join(' ')}`).includes(q));
  });
}

export function rampPaysSetFiltre(cle: string, valeur: string): void {
  rampPaysFiltres()[cle] = valeur;
  rampPaysRedessiner();
}

export function rampPaysChercher(valeur: string): void {
  rampPaysFiltres().recherche = valeur;
  rampPaysRedessiner();
}

export function rampPaysReset(): void {
  rampEtat().pays.filtres = { uemoa: '', aac: '', recherche: '' };
  const champ = document.querySelector('#rampPaysFiltres .ramp-recherche-boite input');
  if (champ) (champ as HTMLInputElement).value = '';
  rampRenderPage();
}

export function rampPaysResultats(): string {
  const S = rampEtat().pays;
  if (!S.liste.length) {
    return `<div class="ramp-card"><p class="ramp-table-vide">${
            rt(S.chargement ? 'chargement_pays' : 'aucun_pays')}</p></div>`;
  }
  const modifiable = S.modifiable;
  const liste = rampPaysFiltrer();
  const membres = liste.filter((p) => p.uemoa).length;

  // Le site s'ouvre dans un nouvel onglet ; le module vit dans un cadre, et
  // `noopener` évite que la page ouverte ne reprenne la main dessus.
  // Seuls http et https deviennent des liens : un « javascript: » saisi au
  // paramétrage s'exécuterait dans la session de qui le clique.
  const lienSite = (p: PaysRamp): string => {
    const url = /^https?:\/\//i.test(String(p.site || '')) ? String(p.site) : '';
    if (url) {
      return `<a href="${attr(url)}" target="_blank" rel="noopener noreferrer"
                       class="ramp-lien">${esc(url.replace(/^https?:\/\//, ''))}</a>`;
    }
    return p.site ? `<span>${esc(p.site)}</span>` : '<span class="ramp-vide">—</span>';
  };

  // Même règle pour une adresse : le schéma est posé par nous, la valeur ne
  // sert qu'à le compléter.
  const emails = (p: PaysRamp): string => ((p.emails || []).length
    ? (p.emails as string[]).map((e) => (/^[^\s@]+@[^\s@]+$/.test(String(e || ''))
      ? `<a href="mailto:${attr(e)}" class="ramp-lien">${esc(e)}</a>`
      : `<span>${esc(e)}</span>`)).join('<br>')
    : '<span class="ramp-vide">—</span>');

  const ligne = (p: PaysRamp): string => `<tr ${p.actif === false ? 'style="opacity:.55;"' : ''}>
        <td><strong>${esc(p.nom)}</strong></td>
        <td><strong class="ramp-code">${esc(p.iso2 || '—')}</strong></td>
        <td>${p.aac ? esc(p.aac) : '<span class="ramp-vide">—</span>'}</td>
        <td class="ramp-desc">${p.adresse ? esc(p.adresse) : '—'}</td>
        <td>${lienSite(p)}</td>
        <td class="ramp-emails">${emails(p)}</td>
        <td style="text-align:center;">
            <!-- Case à cocher : l'appartenance à l'UEMOA se change d'un clic,
                 sans passer par le formulaire. -->
            <input type="checkbox" class="ramp-case" ${p.uemoa ? 'checked' : ''}
                   ${modifiable ? '' : 'disabled'} aria-label="${rt('membre_uemoa')}"
                   onchange="rampPaysUemoa(${arg(p.id)}, this.checked)">
        </td>
        <td class="ramp-cell-actions">
            ${modifiable ? `
            <button class="btn btn-outline btn-sm ramp-btn-icone" title="${rt('modifier')}" aria-label="${rt('modifier')}"
                    onclick="rampOuvrirPays(${arg(p.id)})">${icones().edit}</button>
            <button class="btn btn-outline btn-sm ramp-btn-icone"
                    title="${p.actif === false ? 'Réactiver' : 'Désactiver'}" aria-label="${p.actif === false ? 'Réactiver' : 'Désactiver'}"
                    onclick="rampBasculerPays(${arg(p.id)})">${icones().toggle}</button>
            <button class="btn btn-outline btn-sm ramp-btn-icone" style="color:#dc2626;border-color:#dc2626;"
                    onclick="rampSupprimerPays(${arg(p.id)})" title="${attr(rt('supprimer'))}" aria-label="${attr(rt('supprimer'))}">${icones().delete}</button>`
                : `<span class="ramp-badge ${p.actif === false ? 'inactif' : 'actif'}">
                    ${p.actif === false ? 'Inactif' : 'Actif'}</span>`}
        </td>
    </tr>`;

  const corps = liste.length
    ? liste.map(ligne).join('')
    : `<tr><td colspan="8" class="ramp-table-vide">${rt('aucun_pays_criteres')}</td></tr>`;

  return `
    <div class="ramp-actions-bar">
        <span class="ramp-badge compte">${liste.length} pays</span>
        ${membres ? `<span class="ramp-badge compte">
            ${membres} membre${membres > 1 ? 's' : ''} de l'UEMOA</span>` : ''}
        <span style="flex:1;"></span>
        ${modifiable ? `<button class="btn btn-primary btn-sm" onclick="rampOuvrirPays()">
            ${icones().add} ${rt('ajouter')}</button>` : ''}
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table ramp-table-pays">
                <thead><tr>
                    <th style="width:13%;">${rt('c_nom')}</th>
                    <th style="width:82px;">${rt('p_bigramme')}</th>
                    <th style="width:22%;">${rt('p_aac')}</th>
                    <th style="width:22%;">${rt('p_adresse')}</th>
                    <th style="width:13%;">${rt('p_site')}</th>
                    <th style="width:15%;">${rt('p_email')}</th>
                    <th style="width:80px;text-align:center;">${rt('p_uemoa')}</th>
                    <th style="width:130px;text-align:center;">${rt('c_actions')}</th>
                </tr></thead>
                <tbody>${corps}</tbody>
            </table>
        </div>
    </div>`;
}

export function rampRenderPays(): string {
  const F = rampPaysFiltres();
  const opt = (v: string, l: string, cur: unknown): string => `<option value="${attr(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
  return `
    <div class="ramp-filtres" id="rampPaysFiltres">
        <select class="ramp-select" onchange="rampPaysSetFiltre('uemoa', this.value)">
            ${opt('', 'Tous les pays', F.uemoa)}
            ${opt('oui', 'Membres UEMOA', F.uemoa)}
            ${opt('non', 'Hors UEMOA', F.uemoa)}
        </select>
        <select class="ramp-select" onchange="rampPaysSetFiltre('aac', this.value)">
            ${opt('', 'AAC renseignée ou non', F.aac)}
            ${opt('oui', 'AAC renseignée', F.aac)}
            ${opt('non', 'AAC à compléter', F.aac)}
        </select>
        <div class="ramp-recherche-boite">
            <input type="text" placeholder="${attr(rt('f_rechercher'))}…" value="${attr(F.recherche)}"
                   oninput="rampPaysChercher(this.value)">
        </div>
        <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampPaysReset()"
                title="${attr(rt('f_reinitialiser'))}" aria-label="${attr(rt('f_reinitialiser'))}">${icones().reset}</button>
    </div>
    <div id="rampPaysZone">${rampPaysResultats()}</div>`;
}

export function rampOuvrirPays(id?: string): void {
  const p = id ? rampEtat().pays.liste.find((x) => x.id === id) : null;
  rampEtat().paysEnCours = p ? { ...p } : null;
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${p ? rt('modifier') : rt('ajouter')} — ${rt('p_onglet_pays')}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <div class="ramp-paire">
                    <div class="ramp-champ">
                        <label>${rt('u_nom')}</label>
                        <input class="ramp-input" id="rampPaysNom" placeholder="ex. Togo"
                               value="${attr((p || {} as PaysRamp).nom || '')}">
                    </div>
                    <div class="ramp-champ">
                        <label>Bigramme (ISO 3166-1)</label>
                        <input class="ramp-input" id="rampPaysIso" placeholder="ex. TG" maxlength="2"
                               value="${attr((p || {} as PaysRamp).iso2 || '')}">
                    </div>
                </div>
                <div class="ramp-champ">
                    <label>${rt('aac_label_long')}</label>
                    <input class="ramp-input" id="rampPaysAac"
                           placeholder="${rt('ex_aac')}"
                           value="${attr((p || {} as PaysRamp).aac || '')}">
                </div>
                <div class="ramp-champ">
                    <label>Adresse</label>
                    <textarea class="ramp-input" id="rampPaysAdresse" rows="2"
                              placeholder="${rt('ex_adresse')}">${esc((p || {} as PaysRamp).adresse || '')}</textarea>
                </div>
                <div class="ramp-champ">
                    <label>Site web</label>
                    <input class="ramp-input" id="rampPaysSite" placeholder="ex. https://www.anac-togo.tg"
                           value="${attr((p || {} as PaysRamp).site || '')}">
                </div>
                <div class="ramp-champ">
                    <label>Email</label>
                    <textarea class="ramp-input" id="rampPaysEmails" rows="2"
                              placeholder="${rt('plusieurs_adresses')}"
                              >${esc(((p || {} as PaysRamp).emails || []).join(', '))}</textarea>
                </div>
                <label class="ramp-champ-case">
                    <input type="checkbox" id="rampPaysUemoa" ${(p || {} as PaysRamp).uemoa ? 'checked' : ''}>
                    <span>${rt('pays_uemoa')}</span>
                </label>
                <p class="ramp-erreur" id="rampPaysErreur"></p>
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">${rt('annuler')}</button>
                <button class="btn btn-primary btn-sm" onclick="rampEnregistrerPays()">
                    ${icones().check} ${rt('enregistrer')}</button>
            </div>
        </div>
    </div>`);
}

export async function rampEnregistrerPays(): Promise<void> {
  const p: PaysRamp = rampEtat().paysEnCours || {};
  const v = (id: string): string => ((document.getElementById(id) || {}) as { value?: string }).value || '';
  const err = document.getElementById('rampPaysErreur');
  const corps = {
    nom: v('rampPaysNom'), iso2: v('rampPaysIso').toUpperCase(),
    aac: v('rampPaysAac'), adresse: v('rampPaysAdresse'),
    site: v('rampPaysSite'), emails: v('rampPaysEmails'),
    uemoa: !!((document.getElementById('rampPaysUemoa') || {}) as { checked?: boolean }).checked,
  };
  if (!corps.nom.trim()) { (err as HTMLElement).textContent = champRequis('nom'); return; }
  if (!/^[A-Z]{2}$/.test(corps.iso2)) { (err as HTMLElement).textContent = 'Bigramme : deux lettres attendues'; return; }
  try {
    if (p.id) await rampApi(`/pays/${p.id}`, { method: 'PUT', body: JSON.stringify(corps) });
    else await rampApi('/pays', { method: 'POST', body: JSON.stringify(corps) });
    rampFermerModal();
    await rampChargerPays();
    rampToast(rt('pays_enregistre'));
  } catch (e) { (err as HTMLElement).textContent = messageDe(e) || rt('m_enregistrement_impossible'); }
}

// La case à cocher de la colonne UEMOA écrit directement : on ne rouvre pas un
// formulaire pour un booléen.
export async function rampPaysUemoa(id: string, coche: boolean): Promise<void> {
  try {
    await rampApi(`/pays/${id}`, { method: 'PUT', body: JSON.stringify({ uemoa: !!coche }) });
    const p = rampEtat().pays.liste.find((x) => x.id === id);
    if (p) p.uemoa = !!coche;
    rampPaysRedessiner();
  } catch (e) {
    rampToast(messageDe(e) || rt('m_action_impossible'), 'error');
    rampPaysRedessiner();
  }
}

export async function rampBasculerPays(id: string): Promise<void> {
  try {
    await rampApi(`/pays/${id}/actif`, { method: 'PUT', body: '{}' });
    await rampChargerPays();
  } catch (e) { rampToast(messageDe(e) || rt('m_action_impossible'), 'error'); }
}

export async function rampSupprimerPays(id: string): Promise<void> {
  const p: PaysRamp = rampEtat().pays.liste.find((x) => x.id === id) || {};
  if (!await confirmer(`Supprimer « ${p.nom} » ?`)) return;
  try {
    await rampApi(`/pays/${id}`, { method: 'DELETE' });
    await rampChargerPays();
    rampToast(rt('pays_supprime'));
  } catch (e) { rampToast(messageDe(e) || rt('m_suppression_impossible'), 'error'); }
}
