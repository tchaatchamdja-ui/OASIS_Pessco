// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le carnet des correspondants, groupé par
// État : la table, le formulaire, la bascule d'activité et l'export (ADR-003, 5.c — n° 5.f.148).
// Converti à la lettre depuis `ramp-parametres.js`.
import {
  attr, confirmer, esc, estAdmin, estRegional, icones, messageDe, rampAfficherModal, rampApi,
  rampAppliquerTri, rampEtat, rampFermerModal, rampTh, rampToast, role, rt, telecharger,
} from './partage';
import type { CompteRamp, Contact, DonneesParam } from './partage';

// ══════════════════════════════════════
//  Écran 7 — Contacts
// ══════════════════════════════════════
// Le carnet des correspondants, groupé par État et déplié par défaut : le
// carnet se lit d'un regard, on ne le referme que pour dégager la vue.

export async function rampChargerContacts(): Promise<void> {
  try {
    (rampEtat().data as DonneesParam).contacts = await rampApi('/contacts') as Contact[];
    const zone = document.querySelector('[data-zone="contacts"]');
    if (zone) zone.innerHTML = rampTableContacts();
  } catch (e) { rampToast(messageDe(e) || 'Contacts indisponibles', 'error'); }
}

// Un coordonnateur national ne tient que le carnet de son État. Un compte sans
// portée déclarée n'est borné par rien : c'est le cas des administrateurs.
export function rampPeutGererEtat(etat: string | undefined): boolean {
  if (estAdmin() || estRegional()) return true;
  if (role() !== 'Coordonnateur National') return false;
  const etats = (rampEtat().user || {} as CompteRamp).etats || [];
  return etats.length === 0 || etats.includes(etat as string);
}

export function rampTableContacts(): string {
  const liste = rampAppliquerTri((rampEtat().data as DonneesParam).contacts || [], 'contacts', (c, k) => {
    if (k === 'nom') return `${c.nom || ''} ${c.prenom || ''}`;
    if (k === 'actif') return c.actif === false ? 1 : 0;
    return (c as Record<string, unknown>)[k];
  });
  if (!liste.length) return `<div class="ramp-vide">${rt('aucun_contact')}</div>`;

  return `
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table ramp-table-fixe">
                <thead><tr>
                    ${rampTh('contacts', 'etat', rt('c_etat'), 'width:105px;')}
                    ${rampTh('contacts', 'nom', rt('p_nom_prenoms'), 'width:165px;')}
                    ${rampTh('contacts', 'fonction', rt('p_fonction'))}
                    ${rampTh('contacts', 'email', rt('p_courriel'), 'width:185px;')}
                    ${rampTh('contacts', 'telephone', rt('p_telephone'), 'width:118px;')}
                    ${rampTh('contacts', 'actif', rt('c_statut'), 'width:92px;text-align:center;')}
                    <th style="width:124px;text-align:center;">${rt('c_actions')}</th>
                </tr></thead>
                <tbody>${liste.map(rampLigneContact).join('')}</tbody>
            </table>
        </div>
    </div>`;
}

export function rampLigneContact(c: Contact): string {
  const gerable = rampPeutGererEtat(c.etat);
  return `<tr ${c.actif === false ? 'style="opacity:.55;"' : ''}>
        <td>${esc(c.etat || '—')}</td>
        <td>
            <strong>${esc(c.nom || '—')}</strong>
            <span class="ramp-sous-ligne">${esc(c.prenom || '')}</span>
        </td>
        <td>${esc(c.fonction || '—')}${c.autres
        ? `<span class="ramp-sous-ligne">${esc(c.autres)}</span>` : ''}</td>
        <td>${c.email ? `<a href="mailto:${attr(c.email)}">${esc(c.email)}</a>` : '—'}</td>
        <td>${esc(c.telephone || '—')}</td>
        <td style="text-align:center;">
            <span class="ramp-badge ${c.actif === false ? 'inactif' : 'actif'}">
                ${c.actif === false ? rt('inactif') : rt('actif')}</span></td>
        <td class="ramp-cell-actions">
            ${gerable ? `
            <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampOuvrirContact('${c.id}')"
                    title="${attr(rt('modifier'))}" aria-label="${attr(rt('modifier'))}">${icones().edit}</button>
            <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampBasculerContact('${c.id}')"
                    title="${attr(c.actif === false ? rt('activer') : rt('desactiver'))}" aria-label="${attr(c.actif === false ? rt('activer') : rt('desactiver'))}">${icones().toggle}</button>
            <button class="btn btn-outline btn-sm ramp-btn-icone" style="color:#dc2626;border-color:#dc2626;"
                    onclick="rampSupprimerContact('${c.id}')" title="${attr(rt('supprimer'))}" aria-label="${attr(rt('supprimer'))}">${icones().delete}</button>`
        : '<span class="ramp-sous-ligne">—</span>'}
        </td>
    </tr>`;
}

export function rampRenderContacts(): string {
  return `
    <div class="ramp-page-header">
        <h2>${rt('p_contacts_titre')}</h2>
        <span class="ramp-sous-titre">${rt('correspondants_etats')}</span>
    </div>
    <p class="ramp-note">
        Un coordonnateur national tient le carnet de son État ; le gestionnaire du module et
        le coordonnateur régional, celui de tous. Un contact retiré des listes se désactive
        plutôt qu’il ne se supprime.
    </p>
    <div class="ramp-actions-bar">
        <button class="btn btn-primary btn-sm" onclick="rampExporterContacts()">
            ${icones().download} Exporter Excel</button>
        <span style="flex:1;"></span>
        <button class="btn btn-primary btn-sm" onclick="rampOuvrirContact()">
            ${icones().add} Ajouter un contact</button>
    </div>
    <div data-zone="contacts">${rampTableContacts()}</div>`;
}

export function rampOuvrirContact(id?: string): void {
  const c = id ? (rampEtat().data as DonneesParam).contacts.find((x) => x.id === id) : null;
  rampEtat().contactEnCours = c ? { ...c } : {};
  const etats = (rampEtat().etatsContact.length ? rampEtat().etatsContact : rampEtat().etatsInspection) as string[];
  const champ = (label: string, id2: string, valeur: string | undefined, type?: string): string => `
        <div class="ramp-champ"><label>${esc(label)}</label>
            <input class="ramp-input" id="${id2}" type="${type || 'text'}" value="${attr(valeur || '')}"></div>`;
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${c ? 'Modifier le contact' : 'Nouveau contact'}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <div class="ramp-champ">
                    <label>${rt('c_etat')}</label>
                    <select class="ramp-select" id="rampContactEtat">
                        <option value="">—</option>
                        ${etats.filter(rampPeutGererEtat).map((e) =>
                            `<option value="${attr(e)}" ${(c || {} as Contact).etat === e ? 'selected' : ''}>${esc(e)}</option>`).join('')}
                    </select>
                </div>
                <div class="ramp-paire">
                    ${champ('Nom', 'rampContactNom', (c || {} as Contact).nom)}
                    ${champ('Prénoms', 'rampContactPrenom', (c || {} as Contact).prenom)}
                </div>
                ${champ('Fonction', 'rampContactFonction', (c || {} as Contact).fonction)}
                <div class="ramp-paire">
                    ${champ('Courriel', 'rampContactEmail', (c || {} as Contact).email, 'email')}
                    ${champ('Téléphone', 'rampContactTel', (c || {} as Contact).telephone)}
                </div>
                <div class="ramp-champ">
                    <label>Autres informations</label>
                    <textarea class="ramp-input" id="rampContactAutres" rows="2">${esc((c || {} as Contact).autres || '')}</textarea>
                </div>
                <p class="ramp-erreur" id="rampContactErreur"></p>
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">${rt('annuler')}</button>
                <button class="btn btn-primary btn-sm" onclick="rampEnregistrerContact()">
                    ${icones().check} ${rt('enregistrer')}</button>
            </div>
        </div>
    </div>`);
}

export async function rampEnregistrerContact(): Promise<void> {
  const c: Contact = rampEtat().contactEnCours || {};
  const v = (id: string): string => ((document.getElementById(id) || {}) as { value?: string }).value || '';
  const err = document.getElementById('rampContactErreur');
  const corps = {
    etat: v('rampContactEtat'), nom: v('rampContactNom'), prenom: v('rampContactPrenom'),
    fonction: v('rampContactFonction'), email: v('rampContactEmail'),
    telephone: v('rampContactTel'), autres: v('rampContactAutres'),
  };
  if (!corps.etat) { (err as HTMLElement).textContent = 'État requis'; return; }
  if (!corps.nom.trim() || !corps.prenom.trim()) { (err as HTMLElement).textContent = 'Nom et prénoms requis'; return; }
  try {
    if (c.id) await rampApi(`/contacts/${c.id}`, { method: 'PUT', body: JSON.stringify(corps) });
    else await rampApi('/contacts', { method: 'POST', body: JSON.stringify(corps) });
    rampFermerModal();
    await rampChargerContacts();
    rampToast(rt('contact_enregistre'));
  } catch (e) { (err as HTMLElement).textContent = messageDe(e) || rt('m_enregistrement_impossible'); }
}

export async function rampBasculerContact(id: string): Promise<void> {
  try {
    await rampApi(`/contacts/${id}/actif`, { method: 'PUT', body: '{}' });
    await rampChargerContacts();
  } catch (e) { rampToast(messageDe(e) || rt('m_action_impossible'), 'error'); }
}

export async function rampSupprimerContact(id: string): Promise<void> {
  const c: Contact = (rampEtat().data as DonneesParam).contacts.find((x) => x.id === id) || {};
  if (!await confirmer(rt('confirmer_suppr_contact', `${c.prenom} ${c.nom}`))) return;
  try {
    await rampApi(`/contacts/${id}`, { method: 'DELETE' });
    await rampChargerContacts();
    rampToast(rt('contact_supprime'));
  } catch (e) { rampToast(messageDe(e) || rt('m_suppression_impossible'), 'error'); }
}

export const rampExporterContacts = (): Promise<void> => telecharger('/contacts/export-xlsx', {}, 'contacts_ramp.xlsx');
