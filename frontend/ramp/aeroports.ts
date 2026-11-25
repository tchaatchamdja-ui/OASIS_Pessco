// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le sous-menu « Aéroports » : les
// plateformes des États, filtrées ici, groupées par pays, et leur formulaire (ADR-003, 5.c — n° 5.f.148).
// Converti à la lettre depuis `ramp-parametres.js`.
import {
  arg, attr, champRequis, confirmer, esc, icones, memoriserDefilement, messageDe, norm,
  rampAfficherModal, rampApi, rampEtat, rampFermerModal, rampRenderPage, rampToast, rt,
} from './partage';
import type { Aeroport } from './partage';

// ══════════════════════════════════════
//  Sous-menu Aéroports
// ══════════════════════════════════════
// Les plateformes des États du dispositif : pays, intitulé, code OACI, statut.
// Une cinquantaine de lignes — la liste part entière du serveur et se filtre
// ici, sans pagination : elle tiendrait sur une page.

export const rampAptFiltres = (): Record<string, string> => rampEtat().aeroports.filtres;

export async function rampChargerAeroports(): Promise<void> {
  rampEtat().aeroports.chargement = true;
  try {
    const r = await rampApi('/aeroports') as { aeroports?: Aeroport[]; modifiable?: unknown };
    rampEtat().aeroports.liste = r.aeroports || [];
    rampEtat().aeroports.modifiable = !!r.modifiable;
  } catch (e) {
    rampToast(messageDe(e) || rt('m_chargement_impossible'), 'error');
  } finally {
    rampEtat().aeroports.chargement = false;
  }
  rampAptRedessiner();
}

// Comme ailleurs dans le module, seule la zone de résultats se refait : le
// champ de recherche garde son curseur d'une frappe à l'autre.
export function rampAptRedessiner(): void {
  const zone = document.getElementById('rampAptZone');
  if (!zone) { rampRenderPage(); return; }
  // Le tableau défile dans sa propre boîte : la remplacer sans plus de
  // précaution ramènerait la vue tout en haut, et le bandeau qu'on vient
  // d'ouvrir passerait hors de l'écran.
  const rendreDefilement = memoriserDefilement();
  zone.innerHTML = rampAptResultats();
  rendreDefilement();
  const listes = document.getElementById('rampAptListes');
  if (listes) listes.innerHTML = rampAptListes();
}

// Ce que les filtres laissent voir. `sauf` met un critère de côté pour peupler
// sa propre liste déroulante : elle ne se réduit pas à la valeur choisie, on
// peut donc en changer sans repasser par la remise à zéro.
export function rampAptFiltrer(sauf?: string): Aeroport[] {
  const F = rampAptFiltres();
  const q = norm(F.recherche);
  return rampEtat().aeroports.liste.filter((a) =>
    (sauf === 'pays' || !F.pays || a.pays === F.pays)
    && (sauf === 'statut' || !F.statut || a.statut === F.statut)
    && (!q || norm(`${a.pays} ${a.nom} ${a.code} ${a.statut}`).includes(q)));
}

export function rampAptSetFiltre(cle: string, valeur: string): void {
  rampAptFiltres()[cle] = valeur;
  rampAptRedessiner();
}

export function rampAptChercher(valeur: string): void {
  rampAptFiltres().recherche = valeur;
  rampAptRedessiner();
}

export function rampAptReset(): void {
  rampEtat().aeroports.filtres = { pays: '', statut: '', recherche: '' };
  rampEtat().aeroports.replies = {};
  // Le champ de recherche est le seul élément que le redessin partiel ne
  // refait pas : il faut donc l'effacer à la main.
  const champ = document.querySelector('#rampAptListes ~ .ramp-recherche-boite input');
  if (champ) (champ as HTMLInputElement).value = '';
  rampAptRedessiner();
}

export function rampAptBasculer(pays: string): void {
  const r = rampEtat().aeroports.replies;
  r[pays] = !r[pays];
  rampAptRedessiner();
}

export function rampAptToutDeplier(ouvrir: boolean): void {
  const r: Record<string, boolean> = {};
  if (!ouvrir) [...new Set(rampAptFiltrer().map((a) => a.pays))].forEach((p) => { r[p as string] = true; });
  rampEtat().aeroports.replies = r;
  rampAptRedessiner();
}

export function rampAptListes(): string {
  const F = rampAptFiltres();
  const valeurs = (sauf: string, champ: keyof Aeroport): string[] => ([...new Set(rampAptFiltrer(sauf).map((a) => a[champ]).filter(Boolean))] as string[])
    .sort((x, y) => String(x).localeCompare(String(y), 'fr'));
  const liste = (cle: string, vide: string, champ: keyof Aeroport): string => `
        <select class="ramp-select" onchange="rampAptSetFiltre('${cle}', this.value)">
            <option value="">${esc(vide)}</option>
            ${valeurs(cle, champ).map((v) => `<option value="${attr(v)}"
                ${F[cle] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
        </select>`;
  return liste('pays', 'Tous pays', 'pays') + liste('statut', 'Tous statuts', 'statut');
}

export function rampAptResultats(): string {
  const S = rampEtat().aeroports;
  if (!S.liste.length) {
    return `<div class="ramp-card"><p class="ramp-table-vide">${
            rt(S.chargement ? 'chargement_aeroports' : 'aucun_aeroport')}</p></div>`;
  }
  const modifiable = S.modifiable;
  const liste = rampAptFiltrer();

  const ligne = (a: Aeroport): string => `<tr ${a.actif === false ? 'style="opacity:.55;"' : ''}>
        <td class="ramp-apt-decale">${esc(a.nom)}</td>
        <td><strong class="ramp-code">${esc(a.code || '—')}</strong></td>
        <td>${esc(a.statut || '—')}</td>
        <td class="ramp-cell-actions">
            <span class="ramp-badge ${a.actif === false ? 'inactif' : 'actif'}">
                ${a.actif === false ? 'Inactif' : 'Actif'}</span>
            ${modifiable ? `
            <button class="btn btn-outline btn-sm ramp-btn-icone" title="${rt('modifier')}" aria-label="${rt('modifier')}"
                    onclick="rampOuvrirAeroport('${attr(a.id)}')">${icones().edit}</button>
            <button class="btn btn-outline btn-sm ramp-btn-icone"
                    title="${a.actif === false ? 'Réactiver' : 'Désactiver'}" aria-label="${a.actif === false ? 'Réactiver' : 'Désactiver'}"
                    onclick="rampBasculerAeroport('${attr(a.id)}')">${icones().toggle}</button>
            <button class="btn btn-outline btn-sm ramp-btn-icone" style="color:#dc2626;border-color:#dc2626;"
                    onclick="rampSupprimerAeroport('${attr(a.id)}')" title="${attr(rt('supprimer'))}" aria-label="${attr(rt('supprimer'))}">${icones().delete}</button>` : ''}
        </td>
    </tr>`;

  // Un bandeau par pays, déplié par défaut : huit pays tiennent à l'écran, et
  // c'est la plateforme qu'on vient chercher, non le pays.
  const bandeau = (pays: string, plateformes: Aeroport[]): string => {
    const ouvert = !rampEtat().aeroports.replies[pays];
    const internationaux = plateformes.filter((a) => /^international/i.test(a.statut || '')).length;
    return `
        <tr class="ramp-groupe-ligne ramp-depliant" onclick="rampAptBasculer(${arg(pays)})">
            <td colspan="3">
                <div class="ramp-gi-entete">
                    <button class="ramp-extension${ouvert ? ' ouvert' : ''}" type="button"
                            aria-expanded="${ouvert}"
                            title="${ouvert ? 'Replier' : 'Déplier'} ce pays" aria-label="${ouvert ? 'Replier' : 'Déplier'} ce pays"
                            onclick="event.stopPropagation();rampAptBasculer(${arg(pays)})">
                        ${icones().chevronBas}
                    </button>
                    <strong>${esc(pays)}</strong>
                    <span class="ramp-gi-compte">${plateformes.length}</span>
                    ${internationaux ? `<span class="ramp-sous-titre">dont ${internationaux}
                        international${internationaux > 1 ? 'aux' : ''}</span>` : ''}
                </div>
            </td>
            <td class="ramp-cell-actions">
                ${modifiable ? `<button class="btn btn-outline btn-sm ramp-btn-icone"
                        title="Ajouter un aéroport au ${attr(pays)}" aria-label="Ajouter un aéroport au ${attr(pays)}"
                        onclick="event.stopPropagation();rampOuvrirAeroport('', ${arg(pays)})"
                        >${icones().add}</button>` : '—'}
            </td>
        </tr>
        ${ouvert ? plateformes.map(ligne).join('') : ''}`;
  };

  // Le serveur rend la liste triée par pays puis par intitulé : il suffit de
  // la découper en tranches successives.
  const groupes: { pays: string; plateformes: Aeroport[] }[] = [];
  liste.forEach((a) => {
    const dernier = groupes[groupes.length - 1];
    if (dernier && dernier.pays === a.pays) dernier.plateformes.push(a);
    else groupes.push({ pays: a.pays as string, plateformes: [a] });
  });

  const corps = groupes.length
    ? groupes.map((g) => bandeau(g.pays, g.plateformes)).join('')
    : `<tr><td colspan="4" class="ramp-table-vide">${rt('aucun_aeroport_criteres')}</td></tr>`;
  const inactifs = liste.filter((a) => a.actif === false).length;

  return `
    <div class="ramp-actions-bar">
        <span class="ramp-badge compte">${groupes.length} pays</span>
        <span class="ramp-badge compte">
            ${liste.length} aéroport${liste.length > 1 ? 's' : ''}</span>
        ${inactifs ? `<span class="ramp-badge compte muet">
            ${inactifs} inactif${inactifs > 1 ? 's' : ''}</span>` : ''}
        <span style="flex:1;"></span>
        <button class="btn btn-outline btn-sm" onclick="rampAptToutDeplier(true)">${rt('p_tout_deplier')}</button>
        <button class="btn btn-outline btn-sm" onclick="rampAptToutDeplier(false)">${rt('p_tout_replier')}</button>
        ${modifiable ? `<button class="btn btn-primary btn-sm" onclick="rampOuvrirAeroport()">
            ${icones().add} ${rt('ajouter')}</button>` : ''}
    </div>
    <div class="ramp-card" style="padding:0;">
        <div class="ramp-table-wrap">
            <table class="ramp-table">
                <thead><tr>
                    <th>${rt('p_aeroport')}</th>
                    <th style="width:110px;">${rt('p_code_oaci')}</th>
                    <th style="width:24%;">${rt('c_statut')}</th>
                    <th style="width:200px;text-align:center;">${rt('p_statut_actions')}</th>
                </tr></thead>
                <tbody>${corps}</tbody>
            </table>
        </div>
    </div>`;
}

export function rampRenderAeroports(): string {
  const F = rampAptFiltres();
  return `
    <div class="ramp-filtres">
        <span id="rampAptListes" class="ramp-contenu-transparent">${rampAptListes()}</span>
        <div class="ramp-recherche-boite">
            <input type="text" placeholder="${attr(rt('f_rechercher'))}…" value="${attr(F.recherche)}"
                   oninput="rampAptChercher(this.value)">
        </div>
        <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampAptReset()"
                title="${attr(rt('f_reinitialiser'))}" aria-label="${attr(rt('f_reinitialiser'))}">${icones().reset}</button>
    </div>
    <div id="rampAptZone">${rampAptResultats()}</div>`;
}

// Les statuts déjà en usage servent de proposition : la saisie libre reste
// possible, mais l'agent n'a pas à réécrire « International » à la main.
export const rampAptStatuts = (): string[] => [...new Set(rampEtat().aeroports.liste
  .map((a) => a.statut).filter(Boolean))].sort((x, y) => (x as string).localeCompare(y as string, 'fr')) as string[];

export function rampOuvrirAeroport(id?: string, pays?: string): void {
  const a = id ? rampEtat().aeroports.liste.find((x) => x.id === id) : null;
  rampEtat().aeroportEnCours = a ? { ...a } : null;
  const pays4 = [...new Set(rampEtat().aeroports.liste.map((x) => x.pays))]
    .concat(rampEtat().etatsInspection || [])
    .filter(Boolean);
  const listePays = [...new Set(pays4)].sort((x, y) => (x as string).localeCompare(y as string, 'fr')) as string[];
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${a ? rt('modifier') : rt('ajouter')} — ${rt('p_onglet_aeroports')}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <div class="ramp-paire">
                    <div class="ramp-champ">
                        <label>Pays</label>
                        <select class="ramp-select" id="rampAptPays">
                            <option value="">— Choisir —</option>
                            ${listePays.map((p) => `<option value="${attr(p)}"
                                ${(a || {} as Aeroport).pays === p || (!a && pays === p) ? 'selected' : ''}
                                >${esc(p)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="ramp-champ">
                        <label>Code OACI</label>
                        <input class="ramp-input" id="rampAptCode" placeholder="ex. DXXX" maxlength="4"
                               value="${attr((a || {} as Aeroport).code || '')}">
                    </div>
                </div>
                <div class="ramp-champ">
                    <label>${rt('intitule_aeroport')}</label>
                    <input class="ramp-input" id="rampAptNom" placeholder="${rt('ex_aeroport')}"
                           value="${attr((a || {} as Aeroport).nom || '')}">
                </div>
                <div class="ramp-champ">
                    <label>${rt('c_statut')}</label>
                    <input class="ramp-input" id="rampAptStatut" list="rampAptStatutsListe"
                           placeholder="ex. International" value="${attr((a || {} as Aeroport).statut || '')}">
                    <datalist id="rampAptStatutsListe">
                        ${rampAptStatuts().map((s) => `<option value="${attr(s)}"></option>`).join('')}
                    </datalist>
                </div>
                <p class="ramp-erreur" id="rampAptErreur"></p>
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">${rt('annuler')}</button>
                <button class="btn btn-primary btn-sm" onclick="rampEnregistrerAeroport()">
                    ${icones().check} ${rt('enregistrer')}</button>
            </div>
        </div>
    </div>`);
}

export async function rampEnregistrerAeroport(): Promise<void> {
  const a: Aeroport = rampEtat().aeroportEnCours || {};
  const v = (id: string): string => ((document.getElementById(id) || {}) as { value?: string }).value || '';
  const err = document.getElementById('rampAptErreur');
  const corps = {
    pays: v('rampAptPays'), nom: v('rampAptNom'),
    code: v('rampAptCode'), statut: v('rampAptStatut'),
  };
  if (!corps.pays.trim()) { (err as HTMLElement).textContent = champRequis('pays'); return; }
  if (!corps.nom.trim()) { (err as HTMLElement).textContent = champRequis('intitule'); return; }
  try {
    if (a.id) await rampApi(`/aeroports/${a.id}`, { method: 'PUT', body: JSON.stringify(corps) });
    else await rampApi('/aeroports', { method: 'POST', body: JSON.stringify(corps) });
    rampFermerModal();
    // Le pays touché reste déplié : l'agent voit ce qu'il vient d'écrire.
    delete rampEtat().aeroports.replies[corps.pays.trim()];
    await rampChargerAeroports();
    rampToast(rt('aeroport_enregistre'));
  } catch (e) { (err as HTMLElement).textContent = messageDe(e) || rt('m_enregistrement_impossible'); }
}

export async function rampBasculerAeroport(id: string): Promise<void> {
  try {
    await rampApi(`/aeroports/${id}/actif`, { method: 'PUT', body: '{}' });
    await rampChargerAeroports();
  } catch (e) { rampToast(messageDe(e) || rt('m_action_impossible'), 'error'); }
}

export async function rampSupprimerAeroport(id: string): Promise<void> {
  const a: Aeroport = rampEtat().aeroports.liste.find((x) => x.id === id) || {};
  if (!await confirmer(`Supprimer « ${a.nom} » ?`)) return;
  try {
    await rampApi(`/aeroports/${id}`, { method: 'DELETE' });
    await rampChargerAeroports();
    rampToast(rt('aeroport_supprime'));
  } catch (e) { rampToast(messageDe(e) || rt('m_suppression_impossible'), 'error'); }
}
