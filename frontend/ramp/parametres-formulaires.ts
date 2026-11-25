// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les formulaires des paramètres : un
// paramètre, un groupe d'items, leur enregistrement, leur bascule et leur retrait (ADR-003, 5.c — n° 5.f.148).
// Converti à la lettre depuis `ramp-parametres.js`.
import {
  attr, champRequis, confirmer, esc, icones, messageDe, rampAfficherModal, rampApi,
  rampEtat, rampFermerModal, rampRenderPage, rampToast, rt,
} from './partage';
import type { DonneesParam, ParametreRamp, ParametresRamp } from './partage';
import {
  rampFamilleDe, rampGroupes,
} from './parametres';
import {
  rampChargerPays,
} from './pays';

export function rampBasculerGroupeItems(cle: string): void {
  rampEtat().groupesItems[cle] = rampEtat().groupesItems[cle] === false;
  rampRenderPage();
}

// Tous les pays du monde, tels que le sous-menu « Pays » les tient. La liste
// se charge en arrière-plan si l'on ouvre le formulaire avant elle.
export function rampListePaysMonde(): string[] {
  const liste = (rampEtat().pays.liste || []).map((p) => p.nom).filter(Boolean) as string[];
  if (!liste.length && !rampEtat().pays.chargement) setTimeout(rampChargerPays, 0);
  return liste.sort((a, b) => a.localeCompare(b, 'fr'));
}

export function rampOuvrirParam(id?: string, famille?: string): void {
  // À la modification, la famille se lit sur le paramètre lui-même : deux
  // listes cohabitent sous « Constatations », le sous-menu ne suffit pas.
  const existant = id
    ? Object.values((rampEtat().data as DonneesParam).parametres.familles || {}).flat().find((x) => x.id === id)
    : null;
  const f = rampFamilleDe(famille || (existant || {} as ParametreRamp).type);
  const p = existant || null;
  rampEtat().paramEnCours = p ? { ...p } : { type: f.cle };
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${p ? rt('modifier') : rt('ajouter')} — ${esc(rt(f.cleT))}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                ${f.code ? `<div class="ramp-champ">
                    <label>${rt('p_code')}</label>
                    <input class="ramp-input" id="rampParamCode" value="${attr((p || {} as ParametreRamp).code || '')}"
                           placeholder="${f.cle === 'items' ? 'ex. A05' : 'ex. 3b'}">
                </div>` : ''}
                <div class="ramp-champ">
                    <label>${f.groupe ? rt('c_item') : rt('p_libelle')}</label>
                    <input class="ramp-input" id="rampParamLabel" value="${attr((p || {} as ParametreRamp).label || '')}">
                </div>
                ${f.cat ? `<div class="ramp-champ">
                    <label>${rt('p_groupe_items')}</label>
                    <select class="ramp-select" id="rampParamCat">
                        <option value="">${rt('sans_groupe')}</option>
                        ${rampGroupes().map((g) => `<option value="${attr(g.code)}"
                            ${(p || {} as ParametreRamp).cat === g.code ? 'selected' : ''}>${esc(g.label)}</option>`).join('')}
                    </select>
                </div>` : ''}
                ${f.desc ? `<div class="ramp-champ">
                    <label>${rt('c_description')}</label>
                    <textarea class="ramp-input" id="rampParamDesc" rows="3"
                              placeholder="${rt('aide_item')}"
                              >${esc((p || {} as ParametreRamp).description || '')}</textarea>
                </div>` : ''}
                ${f.pays ? `<div class="ramp-champ">
                    <label>${rt('p_pays_provenance')}</label>
                    <select class="ramp-select" id="rampParamPays">
                        <option value="">${rt('choisir')}</option>
                        ${rampListePaysMonde().map((n) => `<option value="${attr(n)}"
                            ${(p || {} as ParametreRamp).pays === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}
                    </select>
                </div>
                <label class="ramp-champ-case">
                    <input type="checkbox" id="rampParamUemoa" ${(p || {} as ParametreRamp).uemoa ? 'checked' : ''}>
                    <span>${rt('p_certifie_uemoa')}</span>
                </label>` : ''}
                ${f.pond ? `<div class="ramp-champ">
                    <label>${rt('p_ponderation')}</label>
                    <input class="ramp-input" id="rampParamPond" type="number" step="0.1" min="0"
                           value="${attr((p || {} as ParametreRamp).ponderation === null
                               || (p || {} as ParametreRamp).ponderation === undefined ? '' : (p as ParametreRamp).ponderation)}">
                </div>` : ''}
                <p class="ramp-erreur" id="rampParamErreur"></p>
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">${rt('annuler')}</button>
                <button class="btn btn-primary btn-sm" onclick="rampEnregistrerParam()">
                    ${icones().check} ${rt('enregistrer')}</button>
            </div>
        </div>
    </div>`);
}

// ── Groupes d’items ──
// Ils se créent depuis l'écran des items, où ils servent. Le code technique se
// dérive de l'intitulé côté serveur : rien à saisir, rien à mémoriser.

// Un nouveau groupe se propose en fin de liste : c'est l'ordre le plus sûr
// tant que l'agent n'a pas dit où le placer.
export const rampProchainOrdreGroupe = (): number =>
  rampGroupes().reduce((n, g) => Math.max(n, Number(g.ordre) || 0), 0) + 1;

export function rampOuvrirGroupe(id?: string): void {
  const g = id ? rampGroupes().find((x) => x.id === id) : null;
  rampEtat().paramEnCours = g ? { ...g } : { type: 'groupes' };
  rampAfficherModal(`
    <div class="ramp-modal-fond" onclick="rampFermerModal()">
        <div class="ramp-modal" onclick="event.stopPropagation();">
            <div class="ramp-modal-header">
                <span style="flex:1;">${g ? 'Modifier le groupe' : "Nouveau groupe d'items"}</span>
                <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampFermerModal()" aria-label="${attr(rt("fermer"))}" title="${attr(rt("fermer"))}">${icones().close}</button>
            </div>
            <div class="ramp-modal-body">
                <p class="ramp-note">
                    Un groupe d'items réunit les items d'une même partie du programme SAFA. Les items
                    retiennent son code, non son intitulé : le renommer ne les détache pas.
                    Le numéro d'ordre range les groupes à l'écran, du plus petit au plus grand.
                </p>
                <div class="ramp-paire">
                    <div class="ramp-champ">
                        <label>${rt('intitule_groupe')}</label>
                        <input class="ramp-input" id="rampGroupeLabel" value="${attr((g || {} as ParametreRamp).label || '')}"
                               placeholder="ex. Flight Deck">
                    </div>
                    <div class="ramp-champ">
                        <label>${rt('numero_ordre')}</label>
                        <input class="ramp-input" id="rampGroupeOrdre" type="number" min="0" step="1"
                               value="${attr((g || {} as ParametreRamp).ordre === undefined ? rampProchainOrdreGroupe() : (g as ParametreRamp).ordre)}">
                    </div>
                </div>
                <div class="ramp-champ">
                    <label>${rt('c_description')}</label>
                    <textarea class="ramp-input" id="rampGroupeDesc" rows="3"
                              placeholder="${rt('aide_groupe')}"
                              >${esc((g || {} as ParametreRamp).description || '')}</textarea>
                </div>
                <p class="ramp-erreur" id="rampGroupeErreur"></p>
            </div>
            <div class="ramp-modal-footer">
                <button class="btn btn-outline btn-sm" onclick="rampFermerModal()">${rt('annuler')}</button>
                <button class="btn btn-primary btn-sm" onclick="rampEnregistrerGroupe()">
                    ${icones().check} ${rt('enregistrer')}</button>
            </div>
        </div>
    </div>`);
}

export async function rampEnregistrerGroupe(): Promise<void> {
  const g: ParametreRamp = rampEtat().paramEnCours || {};
  const v = (id: string): string => ((document.getElementById(id) || {}) as { value?: string }).value || '';
  const err = document.getElementById('rampGroupeErreur');
  const label = v('rampGroupeLabel');
  if (!label.trim()) { (err as HTMLElement).textContent = champRequis('intitule'); return; }
  const corps = {
    type: 'groupes', label, description: v('rampGroupeDesc'),
    ordre: v('rampGroupeOrdre'),
  };
  try {
    if (g.id) await rampApi(`/parametres/${g.id}`, { method: 'PUT', body: JSON.stringify(corps) });
    else await rampApi('/parametres', { method: 'POST', body: JSON.stringify(corps) });
    rampFermerModal();
    (rampEtat().data as DonneesParam).parametres = await rampApi('/parametres') as ParametresRamp;
    rampRenderPage();
    rampToast(rt('groupe_enregistre'));
  } catch (e) { (err as HTMLElement).textContent = messageDe(e) || rt('m_enregistrement_impossible'); }
}

export async function rampEnregistrerParam(): Promise<void> {
  const p: ParametreRamp = rampEtat().paramEnCours || {};
  const f = rampFamilleDe(p.type);
  const v = (id: string): string => ((document.getElementById(id) || {}) as { value?: string }).value || '';
  const err = document.getElementById('rampParamErreur');
  const label = v('rampParamLabel');
  if (!label.trim()) { (err as HTMLElement).textContent = rt('p_libelle_requis'); return; }
  const corps: Record<string, unknown> = { type: f.cle, label };
  if (f.code) corps.code = v('rampParamCode');
  if (f.cat) corps.cat = v('rampParamCat');
  if (f.desc) corps.description = v('rampParamDesc');
  if (f.pond) corps.ponderation = v('rampParamPond');
  if (f.pays) {
    corps.pays = v('rampParamPays');
    corps.uemoa = !!((document.getElementById('rampParamUemoa') || {}) as { checked?: boolean }).checked;
  }
  try {
    if (p.id) await rampApi(`/parametres/${p.id}`, { method: 'PUT', body: JSON.stringify(corps) });
    else await rampApi('/parametres', { method: 'POST', body: JSON.stringify(corps) });
    rampFermerModal();
    (rampEtat().data as DonneesParam).parametres = await rampApi('/parametres') as ParametresRamp;
    rampRenderPage();
    rampToast(rt('p_enregistre'));
  } catch (e) { (err as HTMLElement).textContent = messageDe(e) || rt('m_enregistrement_impossible'); }
}

export async function rampBasculerParam(id: string): Promise<void> {
  try {
    await rampApi(`/parametres/${id}/actif`, { method: 'PUT', body: '{}' });
    (rampEtat().data as DonneesParam).parametres = await rampApi('/parametres') as ParametresRamp;
    rampRenderPage();
  } catch (e) { rampToast(messageDe(e) || rt('m_action_impossible'), 'error'); }
}

export async function rampSupprimerParam(id: string): Promise<void> {
  // L'écran des items mêle deux familles — les items et leurs groupes : on
  // cherche donc dans toutes, non dans la seule famille de l'onglet.
  const p = Object.values((rampEtat().data as DonneesParam).parametres.familles || {})
    .flat().find((x) => x.id === id) || {} as ParametreRamp;
  if (!await confirmer(`Supprimer « ${p.label} » ?`)) return;
  try {
    await rampApi(`/parametres/${id}`, { method: 'DELETE' });
    (rampEtat().data as DonneesParam).parametres = await rampApi('/parametres') as ParametresRamp;
    rampRenderPage();
    rampToast(rt('p_supprime'));
  } catch (e) { rampToast(messageDe(e) || rt('m_suppression_impossible'), 'error'); }
}
