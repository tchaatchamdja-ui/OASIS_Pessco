// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : l'écran des paramètres : les familles, les
// sous-menus, la bande latérale, et l'écran assemblé (ADR-003, 5.c — n° 5.f.148).
// Converti à la lettre depuis `ramp-parametres.js`.
import {
  arg, attr, esc, famille, icones, rampEtat, rampRenderPage, rt, rtn, telecharger,
} from './partage';
import type { DonneesParam, ParametreRamp } from './partage';

/** Une famille de paramètres, et les colonnes qu'elle montre. */
export interface FamilleParam {
  cle: string; cleT: string; code: boolean; cat: boolean; pond: boolean; desc: boolean;
  pays?: boolean; groupe?: boolean;
}
/** Un sous-menu de l'écran, et les familles ou l'écran qu'il porte. */
export interface OngletParam { cle: string; cleT: string; icone: string; familles: string[]; ecran?: string }
import {
  rampChargerAeronefs, rampRenderAeronefs,
} from './aeronefs';
import {
  rampChargerAeroports, rampRenderAeroports,
} from './aeroports';
import {
  rampChargerPays, rampRenderPays,
} from './pays';

// ══════════════════════════════════════
//  Écran 8 — Paramètres
// ══════════════════════════════════════
// Sept familles. Les colonnes montrées dépendent de la famille : un item porte
// un code et un groupe, une catégorie une pondération, un État rien de plus
// que son libellé.

export const RAMP_FAMILLES: FamilleParam[] = [
  // L'exploitant porte son pays de provenance et sa certification UEMOA.
  { cle: 'exploitants', cleT: 'p_famille_exploitants', code: false, cat: false, pond: false, desc: false, pays: true },
  // Les items se rangent par groupe : leur écran a sa propre présentation.
  { cle: 'items', cleT: 'p_famille_items', code: true, cat: true, pond: false, desc: true, groupe: true },
  // Catégorie, classe d'action et statut de suivi qualifient tous trois un
  // écart : ce qu'on a relevé, ce qu'on en fait, et où en est son suivi. Les
  // trois listes se règlent sous le même sous-menu.
  { cle: 'categories', cleT: 'p_famille_categories', code: true, cat: false, pond: true, desc: true },
  { cle: 'actions', cleT: 'p_famille_actions', code: true, cat: false, pond: false, desc: true },
  { cle: 'statuts', cleT: 'p_famille_statuts', code: false, cat: false, pond: false, desc: false },
];

// Sous-menus de l'écran. Un sous-menu peut porter plusieurs familles :
// « Constatations » réunit les catégories d'écart et les actions SAFA.
export const RAMP_ONGLETS_PARAM: OngletParam[] = [
  // Les pays ne sont plus un simple libellé : bigramme, autorité de
  // l'aviation civile et coordonnées. Ils ont leur écran.
  { cle: 'pays', cleT: 'p_onglet_pays', icone: 'globe', familles: [], ecran: 'pays' },
  { cle: 'exploitants', cleT: 'p_onglet_exploitants', icone: 'contacts', familles: ['exploitants'] },
  // La nomenclature des aéronefs compte près de dix mille lignes : elle a son
  // propre écran, servi page par page, et non un bloc de paramètres.
  { cle: 'aeronefs', cleT: 'p_onglet_aeronefs', icone: 'plane', familles: [], ecran: 'aeronefs' },
  // Les aéroports du dispositif, rangés par pays : leur écran leur est propre.
  { cle: 'aeroports', cleT: 'p_onglet_aeroports', icone: 'tour', familles: [], ecran: 'aeroports' },
  { cle: 'items', cleT: 'p_onglet_items', icone: 'clipboard', familles: ['items'] },
  // Un écart se qualifie par sa catégorie, la classe d'action qui s'ensuit et
  // le statut de son suivi : les trois listes se règlent au même endroit.
  { cle: 'constatations', cleT: 'p_onglet_ecarts', icone: 'warning', familles: ['categories', 'actions', 'statuts'] },
];

export const rampOngletParamCourant = (): OngletParam =>
  RAMP_ONGLETS_PARAM.find((o) => o.cle === rampEtat().paramOnglet) || RAMP_ONGLETS_PARAM[0] as OngletParam;

// Groupes d'items — la liste qui range les items SAFA. Elle se tient depuis
// l'écran des items, pas dans un sous-menu à part : on n'y va que pour ranger
// des items.
export const rampGroupes = (): ParametreRamp[] => famille('groupes');
export const rampLibelleGroupe = (code: unknown): unknown => {
  const g = rampGroupes().find((x) => x.code === code);
  // Un item importé avant que les groupes n'existent porte l'intitulé du
  // groupe plutôt que son code : on l'affiche tel quel.
  return g ? g.label : (code || 'Sans groupe');
};

// Un sous-menu porte une ou plusieurs familles : les formulaires reçoivent
// donc la famille visée, et retombent sur la première du sous-menu courant.
export const rampFamilleDe = (cle: string | undefined): FamilleParam => RAMP_FAMILLES.find((f) => f.cle === cle)
  || RAMP_FAMILLES.find((f) => f.cle === rampOngletParamCourant().familles[0])
  || RAMP_FAMILLES[0] as FamilleParam;

export function rampParamOnglet(cle: string): void {
  rampEtat().paramOnglet = cle;
  rampRenderPage();
}

// La bande latérale se replie sur ses icônes, comme au portail : les écrans de
// paramétrage tiennent des tables larges, et la place se prend là.
export function rampBasculerBarreParam(): void {
  rampEtat().paramBarreRepliee = !rampEtat().paramBarreRepliee;
  rampRenderPage();
}

// Les écrans servis par leur propre route chargent à la demande, et depuis le
// rendu plutôt que depuis le clic sur l'onglet : on arrive aussi sur ces
// sous-menus par la navigation, sans passer par `rampParamOnglet`.
export function rampChargerEcranParam(ecran: string): void {
  const S = rampEtat();
  if (ecran === 'pays' && !S.pays.liste.length && !S.pays.chargement) setTimeout(rampChargerPays, 0);
  if (ecran === 'aeroports' && !S.aeroports.liste.length && !S.aeroports.chargement) {
    setTimeout(rampChargerAeroports, 0);
  }
  if (ecran === 'aeronefs' && !S.aeronefs.resultat && !S.aeronefs.chargement) {
    setTimeout(rampChargerAeronefs, 0);
  }
}

export function rampRenderParametres(): string {
  const onglet = rampOngletParamCourant();
  if (onglet.ecran) rampChargerEcranParam(onglet.ecran);
  const modifiable = !!(rampEtat().data as DonneesParam).parametres.modifiable;

  // Les sous-menus des Paramètres reprennent la bande latérale du portail :
  // une colonne d'entrées à icône, qui se replie sur ses seules icônes.
  const onglets = RAMP_ONGLETS_PARAM.map((x) => `
        <button class="cfg-sidebar-item ${x.cle === onglet.cle ? 'active' : ''}"
                onclick="rampParamOnglet('${x.cle}')" title="${attr(rt(x.cleT))}">
            <span class="cfg-sidebar-icon">${icones()[x.icone]}</span>
            <span class="cfg-sidebar-label">${esc(rt(x.cleT))}</span>
        </button>`).join('');
  const repliee = !!rampEtat().paramBarreRepliee;
  const libelleBascule = rt(repliee ? 'sous_menu_deplier' : 'sous_menu_replier');

  // Cellule d'actions, commune aux lignes de paramètre et aux bandeaux de
  // groupe : même jeu de boutons, même ordre. `ouvrir` diffère selon la
  // ligne : un item ouvre le formulaire d'item, un bandeau celui du groupe.
  const actions = (p: ParametreRamp, ouvrir?: string): string => `<td class="ramp-cell-actions">
        <span class="ramp-badge ${p.actif === false ? 'inactif' : 'actif'}">
            ${p.actif === false ? rt('inactif') : rt('actif')}</span>
        ${modifiable ? `
        <button class="btn btn-outline btn-sm ramp-btn-icone"
                onclick="event.stopPropagation();${ouvrir || 'rampOuvrirParam'}('${p.id}')"
                title="${attr(rt('modifier'))}" aria-label="${attr(rt('modifier'))}">${icones().edit}</button>
        <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="event.stopPropagation();rampBasculerParam('${p.id}')"
                title="${p.actif === false ? attr(rt('activer')) : attr(rt('desactiver'))}" aria-label="${p.actif === false ? attr(rt('activer')) : attr(rt('desactiver'))}">${icones().toggle}</button>
        <button class="btn btn-outline btn-sm ramp-btn-icone" style="color:#dc2626;border-color:#dc2626;"
                onclick="event.stopPropagation();rampSupprimerParam('${p.id}')" title="${attr(rt('supprimer'))}" aria-label="${attr(rt('supprimer'))}">${icones().delete}</button>` : ''}
    </td>`;

  // ── Un bloc par famille portée par le sous-menu ──
  // Un sous-menu en porte une, ou deux — « Constatations » réunit les
  // catégories d'écart et les actions SAFA.
  const bloc = (cle: string): string => {
    const f = RAMP_FAMILLES.find((x) => x.cle === cle) as FamilleParam;
    const liste = famille(cle);
    // Le groupe ne prend pas de colonne quand les lignes sont déjà rangées
    // sous son bandeau : il y serait répété à chaque ligne pour rien.
    const colGroupe = f.cat && !f.groupe;
    const colonnes = 2 + (f.code ? 1 : 0) + (colGroupe ? 1 : 0)
      + (f.desc ? 1 : 0) + (f.pond ? 1 : 0) + (f.pays ? 2 : 0);
    const inactifs = liste.filter((p) => p.actif === false).length;

    const ligneParam = (p: ParametreRamp): string => `<tr ${p.actif === false ? 'style="opacity:.55;"' : ''}>
            ${f.code ? `<td><strong class="ramp-code">${esc(p.code || '—')}</strong></td>` : ''}
            <td>${esc(p.label)}</td>
            ${colGroupe ? `<td>${esc(rampLibelleGroupe(p.cat))}</td>` : ''}
            ${f.desc ? `<td class="ramp-desc">${esc(p.description || '—')}</td>` : ''}
            ${f.pond ? `<td style="text-align:center;"><strong>${p.ponderation === null
                || p.ponderation === undefined ? '—' : p.ponderation}</strong></td>` : ''}
            ${f.pays ? `<td>${esc(p.pays || '—')}</td>
                <td style="text-align:center;">${p.uemoa
                    ? `<span class="ramp-badge actif">${rt('p_uemoa')}</span>` : '—'}</td>` : ''}
            ${actions(p)}
        </tr>`;

    // ── Items : rangés par groupe ──
    // Cinquante-quatre items en une seule liste ne se parcourent pas.
    // Chaque groupe forme un bandeau dépliable, et porte ses actions.
    let lignes: string;
    if (f.groupe) {
      const groupes = rampGroupes();
      const parGroupe = new Map<unknown, ParametreRamp[]>(groupes.map((g) => [g.code, []]));
      const orphelins: ParametreRamp[] = [];
      liste.forEach((p) => {
        if (parGroupe.has(p.cat)) (parGroupe.get(p.cat) as ParametreRamp[]).push(p);
        else orphelins.push(p);
      });

      const bandeau = (id: unknown, titre: unknown, items: ParametreRamp[], groupe: ParametreRamp | null): string => {
        const ouvert = rampEtat().groupesItems[id as string] !== false;
        return `
                <tr class="ramp-groupe-ligne ramp-depliant" onclick="rampBasculerGroupeItems(${arg(id)})">
                    <td colspan="${colonnes - 1}">
                        <div class="ramp-gi-entete">
                            <!-- Bouton d'extension : une cible franche, avec un
                                 chevron qui pivote plutôt que deux caractères
                                 qui se remplacent. La ligne entière reste
                                 cliquable, mais le bouton dit où appuyer. -->
                            <button class="ramp-extension${ouvert ? ' ouvert' : ''}" type="button"
                                    aria-expanded="${ouvert}"
                                    title="${ouvert ? attr(rt('replier')) : attr(rt('deplier'))}" aria-label="${ouvert ? attr(rt('replier')) : attr(rt('deplier'))}"
                                    onclick="event.stopPropagation();rampBasculerGroupeItems(${arg(id)})">
                                ${icones().chevronBas}
                            </button>
                            <strong>${esc(titre)}</strong>
                            <span class="ramp-gi-compte">${items.length}</span>
                        </div>
                        ${groupe && groupe.description
                            ? `<div class="ramp-desc ramp-gi-desc">${esc(groupe.description)}</div>` : ''}
                    </td>
                    ${groupe ? actions(groupe, 'rampOuvrirGroupe') : '<td class="ramp-cell-actions">—</td>'}
                </tr>
                ${ouvert ? (items.length
                    ? items.map(ligneParam).join('')
                    : `<tr><td colspan="${colonnes}" class="ramp-table-vide">${rt('p_aucun_item_groupe')}</td></tr>`) : ''}`;
      };

      lignes = groupes.map((g) => bandeau(g.code, g.label, parGroupe.get(g.code) || [], g)).join('')
        + (orphelins.length ? bandeau('__sans__', rt('p_sans_groupe'), orphelins, null) : '');
      if (!groupes.length && !orphelins.length) {
        lignes = `<tr><td colspan="${colonnes}" class="ramp-table-vide">${rt('p_aucun_item')}</td></tr>`;
      }
    } else {
      lignes = liste.length === 0
        ? `<tr><td colspan="${colonnes}" class="ramp-table-vide">${rt('p_aucun_element')}</td></tr>`
        : liste.map(ligneParam).join('');
    }

    return `
        <div class="ramp-actions-bar">
            ${onglet.familles.length > 1
                ? `<strong style="font-size:.9rem;">${esc(rt(f.cleT))}</strong>` : ''}
            <!-- Le décompte dit ce que la liste affichée contient, actifs et
                 inactifs confondus. Une pastille par nombre : ils se lisent
                 d'un coup d'œil, d'un sous-menu à l'autre. -->
            <span class="ramp-badge compte">
                ${liste.length} ${rtn(liste.length, 'p_element', 'p_elements')}</span>
            ${inactifs ? `<span class="ramp-badge compte muet">
                ${inactifs} ${rt('p_inactif')}${inactifs > 1 ? 's' : ''}</span>` : ''}
            <span style="flex:1;"></span>
            ${modifiable ? `
                ${f.groupe ? `<button class="btn btn-outline btn-sm" onclick="rampOuvrirGroupe()">
                    ${icones().add} ${rt('p_nouveau_groupe')}</button>` : ''}
                <button class="btn btn-primary btn-sm" onclick="rampOuvrirParam('', '${cle}')">
                    ${icones().add} ${f.groupe ? rt('p_nouvel_item') : rt('ajouter')}</button>`
                : `<span class="ramp-sous-titre">${rt('p_reserve_gestionnaire')}</span>`}
            <!-- L'export ferme la barre : d'un sous-menu à l'autre, il se
                 retrouve toujours au même bout. -->
            <button class="btn btn-primary btn-sm" onclick="rampExporterParametres('${cle}')">
                ${icones().download} ${rt('exporter_excel')}</button>
        </div>
        <div class="ramp-card" style="padding:0;">
            <div class="ramp-table-wrap">
                <table class="ramp-table">
                    <thead><tr>
                        ${f.code ? `<th style="width:100px;">${rt('p_code')}</th>` : ''}
                        <th${f.groupe ? ' style="width:24%;"' : ''}>${f.groupe ? rt('p_items') : rt('p_libelle')}</th>
                        ${colGroupe ? `<th style="width:180px;">${rt('p_groupe_items')}</th>` : ''}
                        ${f.desc ? `<th>${rt('c_description')}</th>` : ''}
                        ${f.pond ? `<th style="width:120px;text-align:center;">${rt('p_ponderation')}</th>` : ''}
                        ${f.pays ? `<th style="width:190px;">${rt('p_pays_provenance')}</th>
                            <th style="width:110px;text-align:center;">${rt('p_uemoa')}</th>` : ''}
                        <th style="width:200px;text-align:center;">${rt('p_statut_actions')}</th>
                    </tr></thead>
                    <tbody>${lignes}</tbody>
                </table>
            </div>
        </div>`;
  };

  return `
    <div class="ramp-page-header">
        <h2>${rt('p_parametres_titre')}</h2>
        <span class="ramp-sous-titre">${rt('p_sous_titre')}</span>
    </div>
    <div class="cfg-layout">
        <div class="cfg-sidebar ${repliee ? 'collapsed' : ''}">
            <button class="cfg-sidebar-toggle" onclick="rampBasculerBarreParam()"
                    title="${attr(libelleBascule)}" aria-label="${attr(libelleBascule)}"
                    aria-expanded="${!repliee}">
                <span style="display:flex;${repliee ? 'transform:rotate(180deg);' : ''}">${icones().chevron}</span>
            </button>
            ${onglets}
        </div>
        <div class="cfg-content">
            ${onglet.ecran === 'aeronefs' ? rampRenderAeronefs() : ''}
            ${onglet.ecran === 'aeroports' ? rampRenderAeroports() : ''}
            ${onglet.ecran === 'pays' ? rampRenderPays() : ''}
            ${onglet.ecran ? '' : onglet.familles.map(bloc).join('')}
        </div>
    </div>`;
}

export const rampExporterParametres = (famille?: string): Promise<void> => {
  const cle = famille || rampOngletParamCourant().familles[0];
  return telecharger('/parametres/export-xlsx', { famille: cle }, `parametres_${cle}.xlsx`);
};
