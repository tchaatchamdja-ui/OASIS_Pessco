// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : la fiche POI ouverte : le volet, la saisie
// tenue dans l'état, les constats, et les cinquante-quatre items sous leur groupe (ADR-003, 5.c — n° 5.f.149).
// Converti à la lettre depuis `ramp-poi.js`.
import {
  arg, attr, esc, icones, memoriserDefilement, messageDe, rampAfficherSlider, rampApi, rampEtat,
  rampFermerSlider, rampRenderPage, rampToast, rt,
} from './partage';
import type { EntetePoi, CodeLibelle, EcartPoi, FicheEnCours, ItemPoi } from './etat';
import {
  rampPoiBande, rampPoiEntete,
} from './poi-entete';
import {
  RAMP_POI_VIDE, rampChargerPoi, rampPoiCtx,
} from './poi-liste';
import {
  rampRenderPoiFiche,
} from './poi-transmission';

// ══════════════════════════════════════
//  La fiche
// ══════════════════════════════════════

// La fiche s'ouvre en volet, glissé depuis la droite — comme les statistiques.
// `voletRejouer` retient de quoi le redessiner : changer de thème ou de langue
// reconstruit la coquille du module, et le volet doit se retrouver tel quel,
// saisie comprise. C'est aussi ce qui l'empêche de se refermer au passage.
export function rampVoletPoi(): void {
  // L'entête du volet est celui du socle — bandeau plein, bouton de sortie à
  // gauche : c'est la même barre que le volet des statistiques. Il porte
  // aussi les repères de la fiche, qui restent ainsi sous les yeux sans
  // occuper de place dans le corps.
  rampAfficherSlider(`
        <div class="ramp-slider-header ramp-poi-entete-volet">
            <button class="btn btn-outline btn-sm ramp-slider-retour" onclick="rampFermerPoi()">
                ${icones().back} Retour
            </button>
            <span style="display:flex;">${icones().clipboard}</span>
            ${rampPoiBande()}
        </div>
        <div class="ramp-slider-body ramp-slider-poi">${rampRenderPoiFiche()}</div>`, 'max');
  rampEtat().voletRejouer = rampVoletPoi;
}

export function rampNouveauPoi(): void {
  const vide = RAMP_POI_VIDE();
  // L'AAC n'inspecte que sur ses propres aires de trafic : l'État de
  // l'instance est celui de la fiche, posé d'avance. La vue régionale ne
  // tient le poste d'aucune AAC : le choix y reste entier.
  (vide.entete as EntetePoi).etat_inspection = rampPoiEtatImpose();
  rampEtat().poiEnCours = { ...vide, id: '', reference: '', statut: 'brouillon' };
  rampEtat().poiGroupesReplies = {};
  rampEtat().poiSaisieLibre = {};
  rampEtat().poiVue = '';
  rampEtat().poiClasseManuelle = false;
  rampVoletPoi();
}

// Ouverture d'une fiche neuve depuis un autre écran : le contexte du
// formulaire n'y est pas forcément encore chargé.
export async function rampAjouterInspection(): Promise<void> {
  if (!rampEtat().poi.contexte) await rampChargerPoi();
  if (!rampEtat().poi.peutSaisir) { rampToast(rt('saisie_non_autorisee'), 'error'); return; }
  rampNouveauPoi();
}

export async function rampOuvrirPoi(id: string | undefined): Promise<void> {
  try {
    const p = await rampApi(`/poi/${id}`) as FicheEnCours;
    rampEtat().poiEnCours = { ...RAMP_POI_VIDE(), ...p, entete: { ...RAMP_POI_VIDE().entete, ...p.entete } };
    rampEtat().poiGroupesReplies = {};
    rampEtat().poiSaisieLibre = {};
    // Le calcul automatique reprend la main à l'ouverture : la classe suit
    // les constats tant que l'agent n'en choisit pas une lui-même.
    rampEtat().poiClasseManuelle = false;
    // Les commentaires en cours se reprennent là où le valideur les a
    // laissés ; les versions closes s'affichent repliées.
    const courante = (p.commentaires || []).find((v) => !v.close_le);
    rampEtat().poiCommentairesSaisie = courante ? (courante.entrees || []).map((c) => ({ ...c })) : [];
    rampEtat().poiVersionsOuvertes = {};
    rampVoletPoi();
  } catch (e) { rampToast(messageDe(e) || 'Fiche indisponible', 'error'); }
}

export function rampFermerPoi(): void {
  rampEtat().poiEnCours = null;
  rampEtat().poiVue = '';
  rampFermerSlider();
  rampRenderPage();
}

export const rampPoiFige = (): boolean => ['validee', 'soumis'].includes((rampEtat().poiEnCours || {}).statut as string)
  || !rampEtat().poi.peutSaisir;

// L'État que l'instance impose à la fiche. Le contexte du formulaire le dit ;
// à défaut, l'instance tenue en barre supérieure. Vide en vue régionale.
export const rampPoiEtatImpose = (): string => (rampEtat().poi.contexte || {}).etat_impose
  || (rampEtat().instance || {}).courante || '';

// La saisie vit dans l'état, non dans le DOM : replier un groupe ou basculer un
// item redessine la fiche, et rien ne doit se perdre au passage.
export function rampPoiChamp(champ: string, valeur: string): void {
  ((rampEtat().poiEnCours as FicheEnCours).entete as EntetePoi)[champ] = valeur;
  // Les aéroports proposés suivent l'État d'inspection : changer d'État
  // redessine l'en-tête pour que la liste suive. C'est une liste déroulante,
  // aucune frappe en cours ne s'y perd.
  if (champ === 'etat_inspection') {
    // Changer d'État vide le lieu : un aéroport d'un autre pays n'a plus
    // de sens ici.
    ((rampEtat().poiEnCours as FicheEnCours).entete as EntetePoi).place = '';
    rampPoiRedessinerEntete();
  }
}

// Liste ouverte : « Autre… » découvre le champ de saisie libre, une valeur de
// la liste le referme.
export function rampPoiChampOuvert(champ: string, valeur: string): void {
  const libre = valeur === '__autre__';
  rampEtat().poiSaisieLibre[champ] = libre;
  ((rampEtat().poiEnCours as FicheEnCours).entete as EntetePoi)[champ] = libre ? '' : valeur;
  rampPoiRedessinerEntete();
}

export function rampPoiRedessinerEntete(): void {
  const zone = document.getElementById('rampPoiEntete');
  if (!zone) { rampVoletPoi(); return; }
  const rendreDefilement = memoriserDefilement();
  zone.innerHTML = rampPoiEntete();
  rendreDefilement();
}

export function rampPoiMeta(champ: string, valeur: string): void {
  // Choisir soi-même la classe d'action fige le calcul automatique.
  if (champ === 'classe_action') rampEtat().poiClasseManuelle = true;
  (rampEtat().poiEnCours as Record<string, unknown>)[champ] = valeur;
}

export function rampPoiItem(code: string): ItemPoi {
  const p = rampEtat().poiEnCours as FicheEnCours;
  const items = p.items as Record<string, ItemPoi>;
  if (!items[code]) items[code] = { controle: false, remarque: '', ecart: null };
  return items[code];
}

export function rampPoiControle(code: string, coche: boolean): void {
  rampPoiItem(code).controle = !!coche;
  rampPoiRedessinerItems();
}

// Le champ grandit avec le texte : on ne relit pas une remarque à travers une
// fente d'une ligne.
export function rampPoiAjuster(el: HTMLElement): void {
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
}

export function rampPoiRemarque(code: string, valeur: string): void {
  rampPoiItem(code).remarque = valeur;
}

// Ouvrir un constat, c'est cocher l'item du même geste : on ne relève pas un
// écart sur un item qu'on n'a pas contrôlé.
export function rampPoiBasculerEcart(code: string, ouvrir: boolean): void {
  const it = rampPoiItem(code);
  if (ouvrir) {
    it.controle = true;
    it.ecart = it.ecart || { categorie: '', standard: '', description: '', action: '', suivi: '' };
  } else {
    it.ecart = null;
  }
  // Retirer un constat peut abaisser la classe d'action de la fiche.
  rampPoiClasseAutomatique();
  rampPoiRedessinerItems();
}

export function rampPoiEcart(code: string, champ: string, valeur: string): void {
  const it = rampPoiItem(code);
  if (!it.ecart) it.ecart = { categorie: '', standard: '', description: '', action: '', suivi: '' };
  it.ecart[champ] = valeur;
  if (champ === 'action') rampPoiClasseAutomatique();
  // La catégorie décide de l'existence de l'écart : le compteur en dépend.
  if (champ === 'categorie') { rampPoiClasseAutomatique(); rampPoiRedessinerItems(); }
}

// La classe d'action de la fiche est la plus contraignante de celles portées
// par les constats — le rang vient de l'ordre du paramétrage, où les actions
// vont de « aucun constat » à l'interdiction d'exploitation. L'agent garde la
// main : s'il en choisit une lui-même, elle n'est plus recalculée.
export function rampPoiClasseAutomatique(): void {
  const p = rampEtat().poiEnCours as FicheEnCours;
  if (!p || rampEtat().poiClasseManuelle || rampPoiFige()) return;
  const rangs = new Map(rampPoiCtx().actions.map((a, i) => [a.code, i]));
  const retenue = Object.values(p.items || {})
    .filter((i) => i.ecart && i.ecart.categorie && i.ecart.action)
    .reduce((max: string, i) => ((rangs.get((i.ecart as EcartPoi).action as string) as number) > (rangs.get(max) ?? -1)
      ? (i.ecart as EcartPoi).action as string : max), '');
  if (retenue === p.classe_action) return;
  p.classe_action = retenue;
  // Le champ est ailleurs dans la page : on le remet à jour sans tout refaire.
  const sel = document.querySelector<HTMLSelectElement>('[data-champ="classe_action"]');
  if (sel) sel.value = retenue;
}

export function rampPoiBasculerGroupe(code: string): void {
  const r = rampEtat().poiGroupesReplies;
  r[code] = !r[code];
  rampPoiRedessinerItems();
}

export function rampPoiToutDeplier(ouvrir: boolean): void {
  const r: Record<string, boolean> = {};
  if (!ouvrir) rampPoiCtx().groupes.forEach((g) => { r[g.code as string] = true; });
  rampEtat().poiGroupesReplies = r;
  rampPoiRedessinerItems();
}

export function rampPoiRedessinerItems(): void {
  const zone = document.getElementById('rampPoiItems');
  if (!zone) { rampVoletPoi(); return; }
  const rendreDefilement = memoriserDefilement();
  zone.innerHTML = rampPoiItems();
  rendreDefilement();
  // La bande d'identification porte les compteurs : elle suit.
  const bande = document.querySelector('.ramp-poi-bande');
  if (bande) bande.outerHTML = rampPoiBande();
}

export const rampPoiControles = (): number => Object.values((rampEtat().poiEnCours || {}).items || {})
  .filter((i) => i.controle).length;
export const rampPoiEcarts = (): number => Object.values((rampEtat().poiEnCours || {}).items || {})
  .filter((i) => i.ecart && i.ecart.categorie).length;

// ── Les 54 items, rangés sous leur groupe ──

export function rampPoiItems(): string {
  const ctx = rampPoiCtx();
  const fige = rampPoiFige();
  const p = rampEtat().poiEnCours as FicheEnCours;
  const replies = rampEtat().poiGroupesReplies;

  const opt = (v: unknown, l: unknown, cur: unknown): string => `<option value="${attr(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`;

  const ligne = (item: CodeLibelle): string => {
    const v = (p.items as Record<string, ItemPoi>)[item.code as string] || { controle: false, remarque: '', ecart: null };
    const e = v.ecart;
    return `
        <tr class="${e && e.categorie ? 'ramp-poi-ecart' : ''}">
            <td><strong class="ramp-code">${esc(item.code)}</strong></td>
            <td>${esc(item.label)}
                ${item.description ? `<div class="ramp-desc">${esc(item.description)}</div>` : ''}</td>
            <td style="text-align:center;">
                <input type="checkbox" class="ramp-case" ${v.controle ? 'checked' : ''} ${fige ? 'disabled' : ''}
                       aria-label="Item ${attr(item.code)} contrôlé"
                       onchange="rampPoiControle(${arg(item.code)}, this.checked)">
            </td>
            <td>
                <!-- Multiligne : une remarque d'inspection tient rarement sur
                     une ligne, et le champ grandit au besoin. -->
                <textarea class="ramp-input ramp-input-plat ramp-poi-remarque" rows="1"
                          placeholder="Remarque" ${fige ? 'disabled' : ''}
                          oninput="rampPoiRemarque(${arg(item.code)}, this.value);rampPoiAjuster(this)"
                          >${esc(v.remarque || '')}</textarea>
            </td>
            <td style="text-align:center;">
                <input type="checkbox" class="ramp-case" ${e ? 'checked' : ''} ${fige ? 'disabled' : ''}
                       aria-label="Constat sur l'item ${attr(item.code)}"
                       onchange="rampPoiBasculerEcart(${arg(item.code)}, this.checked)">
            </td>
        </tr>
        ${e ? `<tr class="ramp-poi-constat">
            <td></td>
            <td colspan="4">
                <div class="ramp-poi-constat-grille">
                    <select class="ramp-select" ${fige ? 'disabled' : ''}
                            onchange="rampPoiEcart(${arg(item.code)}, 'categorie', this.value)">
                        <option value="">${rt('categorie_choix')}</option>
                        ${ctx.categories.map((c) => opt(c.code, c.label, e.categorie)).join('')}
                    </select>
                    <select class="ramp-select" ${fige ? 'disabled' : ''}
                            onchange="rampPoiEcart(${arg(item.code)}, 'standard', this.value)">
                        <option value="">${rt('referentiel_choix')}</option>
                        ${ctx.standards.map((s) => opt(s.code, `${s.code} — ${s.label}`, e.standard)).join('')}
                    </select>
                    <select class="ramp-select" ${fige ? 'disabled' : ''}
                            onchange="rampPoiEcart(${arg(item.code)}, 'action', this.value)">
                        <option value="">Action…</option>
                        ${ctx.actions.map((a) => opt(a.code, `${a.code} — ${a.label}`, e.action)).join('')}
                    </select>
                    <!-- Statut du constat : l'exploitant l'a-t-il soldé avant
                         la fin de l'inspection ? Valeurs du paramétrage. -->
                    <select class="ramp-select" ${fige ? 'disabled' : ''}
                            title="${rt('statut_constat_fin')}"
                            onchange="rampPoiEcart(${arg(item.code)}, 'suivi', this.value)">
                        <option value="">${rt('statut_choix')}</option>
                        ${ctx.statuts.map((st) => opt(st, st, e.suivi)).join('')}
                    </select>
                    <textarea class="ramp-input ramp-poi-description" rows="2"
                              placeholder="${rt('description_constat')}" ${fige ? 'disabled' : ''}
                              oninput="rampPoiEcart(${arg(item.code)}, 'description', this.value);rampPoiAjuster(this)"
                              >${esc(e.description || '')}</textarea>
                </div>
            </td>
        </tr>` : ''}`;
  };

  const bandeau = (groupe: CodeLibelle, liste: CodeLibelle[]): string => {
    const ouvert = !replies[groupe.code as string];
    const coches = liste.filter((i) => ((p.items as Record<string, ItemPoi>)[i.code as string] || {}).controle).length;
    const constats = liste.filter((i) => {
      const v = (p.items as Record<string, ItemPoi>)[i.code as string];
      return v && v.ecart && v.ecart.categorie;
    }).length;
    return `
        <tr class="ramp-groupe-ligne ramp-depliant" onclick="rampPoiBasculerGroupe(${arg(groupe.code)})">
            <td colspan="5">
                <div class="ramp-gi-entete">
                    <button class="ramp-extension${ouvert ? ' ouvert' : ''}" type="button"
                            aria-expanded="${ouvert}" title="${ouvert ? 'Replier' : 'Déplier'} ce groupe" aria-label="${ouvert ? 'Replier' : 'Déplier'} ce groupe"
                            onclick="event.stopPropagation();rampPoiBasculerGroupe(${arg(groupe.code)})">
                        ${icones().chevronBas}
                    </button>
                    <strong>${esc(groupe.label)}</strong>
                    <span class="ramp-gi-compte">${coches} / ${liste.length}</span>
                    ${constats ? `<span class="ramp-badge alerte">${constats} écart${constats > 1 ? 's' : ''}</span>` : ''}
                </div>
            </td>
        </tr>
        ${ouvert ? liste.map(ligne).join('') : ''}`;
  };

  const parGroupe = new Map<unknown, CodeLibelle[]>(ctx.groupes.map((g) => [g.code, []]));
  const orphelins: CodeLibelle[] = [];
  ctx.items.forEach((i) => {
    if (parGroupe.has(i.groupe)) (parGroupe.get(i.groupe) as CodeLibelle[]).push(i);
    else orphelins.push(i);
  });

  let corps = ctx.groupes.map((g) => bandeau(g, parGroupe.get(g.code) || [])).join('');
  if (orphelins.length) corps += bandeau({ code: '__sans__', label: 'Sans groupe' }, orphelins);
  if (!ctx.items.length) {
    corps = `<tr><td colspan="5" class="ramp-table-vide">${rt('aucun_item_parametrage')}</td></tr>`;
  }

  return `
    <table class="ramp-table ramp-table-poi">
        <thead><tr>
            <th style="width:60px;">Item</th>
            <th style="width:22%;">${rt('c_intitule')}</th>
            <th style="width:75px;text-align:center;">${rt('controle_case')}</th>
            <th>Remarque</th>
            <th style="width:75px;text-align:center;">Constat</th>
        </tr></thead>
        <tbody>${corps}</tbody>
    </table>`;
}
