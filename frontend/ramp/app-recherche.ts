// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : la recherche escamotable, les trimestres
// et la barre des filtres (ADR-003, 5.c — n° 5.f.150).
// Converti à la lettre depuis `ramp-app.js`.
import {
  rt, saisieDifferee,
} from './partage';
import {
  rampMemoriserDefilement, rampRenderPage,
} from './app-coquille';
import {
  rampLignesEcarts,
} from './app-ecarts';
import {
  RAMP_STATE,
} from './app-etat';
import {
  rampFacette, rampTrimestresRetenus,
} from './app-filtres';
import {
  rampLignesInspections, rampResumeHtml,
} from './app-inspections';
import {
  _rArg, _rAttr, _rEsc, RAMP_ICONS, rampFamille,
} from './app-socle';

// ── Recherche escamotable ──
// Un rond bordé de la couleur du thème, une loupe au centre ; au clic il
// s'étire sur la moitié de la page et découvre son champ, suivi d'un bouton qui
// le vide. Vide et quitté, il se referme.
// Ce que la recherche parcourt sur les écarts : le champ le dit, pour qu'on
// sache ce qu'on peut y taper.
export const RAMP_RECHERCHE_ECARTS = (): string => rt('recherche_ecarts');
// Sur les inspections, la recherche couvre l'acte et ce que ses écarts portent.
export const RAMP_RECHERCHE_INSPECTIONS = (): string => rt('recherche_inspections');

export function rampRechercheRonde(champs?: string): string {
  const F = RAMP_STATE.filtres;
  const ouverte = RAMP_STATE.rechercheOuverte || !!F.recherche;
  const couverture = champs || RAMP_RECHERCHE_ECARTS();
  return `
    <div class="ramp-recherche-ronde${ouverte ? ' ouverte' : ''}" id="rampRechercheRonde">
        <button class="ramp-recherche-loupe" type="button"
                title="${_rAttr(rt('f_rechercher'))} — ${_rAttr(couverture)}"
                aria-label="${_rAttr(rt('f_rechercher'))} : ${_rAttr(couverture)}"
                onclick="rampOuvrirRecherche()">
            ${RAMP_ICONS.search}<span class="ramp-recherche-mot">${rt('f_rechercher')}</span>
        </button>
        <input type="text" class="ramp-recherche-champ"
               placeholder="${_rAttr(rt('f_rechercher'))} : ${_rAttr(couverture.toLowerCase())}…"
               title="${_rAttr(couverture)}"
               value="${_rAttr(F.recherche)}" aria-label="Rechercher : ${_rAttr(couverture)}"
               oninput="rampChercher(this.value)" onblur="rampFermerRechercheSiVide()">
        ${ouverte ? `<button class="btn btn-outline btn-sm ramp-btn-icone ramp-recherche-reset"
                type="button" title="${_rAttr(rt('vider_recherche'))}" aria-label="${_rAttr(rt('vider_recherche'))}"
                onmousedown="event.preventDefault()"
                onclick="rampViderRecherche()">${RAMP_ICONS.reset}</button>` : ''}
    </div>`;
}

export function rampOuvrirRecherche(): void {
  RAMP_STATE.rechercheOuverte = true;
  const boite = document.getElementById('rampRechercheRonde');
  if (!boite) { rampRenderPage(); return; }
  boite.outerHTML = rampRechercheRonde();
  const champ = document.querySelector<HTMLInputElement>('#rampRechercheRonde .ramp-recherche-champ');
  if (champ) champ.focus();
}

export function rampFermerRechercheSiVide(): void {
  if (RAMP_STATE.filtres.recherche) return;
  RAMP_STATE.rechercheOuverte = false;
  const boite = document.getElementById('rampRechercheRonde');
  if (boite) boite.outerHTML = rampRechercheRonde();
}

export function rampViderRecherche(): void {
  RAMP_STATE.filtres.recherche = '';
  RAMP_STATE.rechercheOuverte = false;
  rampRenderPage();
}

// La recherche ne redessine que le corps du tableau : re-rendre la page
// entière ferait perdre le curseur à chaque frappe.
export function rampChercher(valeur: string): void {
  RAMP_STATE.filtres.recherche = valeur;
  // La liste se redessine une fois la frappe arrêtée, non à chaque touche :
  // sur le tableau de bord, c'est la page entière qui se refait.
  saisieDifferee('ramp_recherche', () => rampChercherMaintenant());
}

export function rampChercherMaintenant(): void {
  const corps = document.querySelector<HTMLElement>('[data-corps]');
  // Là où un tableau est affiché, seul son corps se redessine.
  if (corps && ['inspections', 'ecarts'].includes(corps.dataset.corps as string)) {
    const quoi = corps.dataset.corps as string;
    const rendreDefilement = rampMemoriserDefilement();
    corps.innerHTML = quoi === 'inspections' ? rampLignesInspections() : rampLignesEcarts();
    rendreDefilement();
    const resume = document.querySelector('[data-resume]');
    if (resume) resume.innerHTML = rampResumeHtml(quoi);
    return;
  }
  // Ailleurs — tableau de bord, statistiques — la page entière se refait :
  // les cartes et les figures dépendent des mêmes données. Le champ perdrait
  // alors le curseur à chaque frappe ; on le lui rend, au même endroit.
  const position = document.activeElement === null ? null
    : (document.activeElement as HTMLInputElement).selectionStart;
  rampRenderPage();
  // Le volet ouvert se superpose à la page : c'est son champ qu'il faut
  // viser, non celui du tableau de bord resté dessous.
  const champ = document.querySelector<HTMLInputElement>('.ramp-slider.open .ramp-recherche-boite input')
    || document.querySelector<HTMLInputElement>('.ramp-recherche-boite input');
  if (!champ) return;
  champ.focus();
  if (position !== null && position !== undefined) {
    try { champ.setSelectionRange(position, position); } catch (e) { /* champ non textuel */ }
  }
}

// Barre de filtres. Chaque écran choisit ceux qui lui parlent.
// ── Trimestres : plusieurs à la fois ──
// Une liste à cocher : le bouton dit ce qui est retenu, le panneau laisse en
// choisir autant qu'on veut.
export function rampListeTrimestres(): string {
  const retenus = rampTrimestresRetenus(RAMP_STATE.filtres);
  const proposes = rampFacette('trimestre').sort();
  const ouvert = !!RAMP_STATE.trimestresOuvert;
  const intitule = retenus.length
    ? retenus.sort().map((t) => `T${t}`).join(', ')
    : rt('f_trimestres');

  return `
    <div class="ramp-multi${ouvert ? ' ouvert' : ''}" id="rampMultiTrimestres">
        <button type="button" class="ramp-select ramp-multi-bouton"
                aria-expanded="${ouvert}" onclick="rampBasculerTrimestres()">
            <span>${_rEsc(intitule)}</span>${RAMP_ICONS.chevronBas}
        </button>
        ${ouvert ? `<div class="ramp-multi-panneau">
            ${proposes.map((t) => `
            <label class="ramp-multi-choix">
                <input type="checkbox" ${retenus.includes(String(t)) ? 'checked' : ''}
                       onchange="rampBasculerTrimestre(${_rArg(String(t))})">
                <span>T${_rEsc(t)}</span>
            </label>`).join('')}
            ${proposes.length ? '' : `<span class="ramp-sous-titre">${rt('f_aucun_trimestre')}</span>`}
            ${retenus.length ? `<button class="btn btn-outline btn-sm ramp-multi-vider"
                    onclick="rampViderTrimestres()">${rt('f_tout_retirer')}</button>` : ''}
        </div>` : ''}
    </div>`;
}

export function rampBasculerTrimestres(): void {
  RAMP_STATE.trimestresOuvert = !RAMP_STATE.trimestresOuvert;
  rampRenderPage();
}

export function rampBasculerTrimestre(t: string): void {
  const retenus = rampTrimestresRetenus(RAMP_STATE.filtres);
  RAMP_STATE.filtres.trimestre = retenus.includes(String(t))
    ? retenus.filter((x) => x !== String(t))
    : [...retenus, String(t)];
  rampRenderPage();
}

export function rampViderTrimestres(): void {
  RAMP_STATE.filtres.trimestre = [];
  rampRenderPage();
}

export function rampBarreFiltres(options?: Record<string, unknown>): string {
  const o = options || {};
  const F = RAMP_STATE.filtres;
  const opt = (v: unknown, l: unknown, cur: unknown): string => `<option value="${_rAttr(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${_rEsc(l)}</option>`;
  const liste = (cle: string, vide: string, valeurs: string[], libelle?: (v: string) => unknown): string => `
        <select class="ramp-select" onchange="rampSetFiltre('${cle}', this.value)">
            <option value="">${_rEsc(vide)}</option>
            ${valeurs.map((v) => opt(v, libelle ? libelle(v) : v, F[cle])).join('')}
        </select>`;

  // Les listes d'abord, sur une grille aux colonnes égales ; la recherche
  // en dernier, seule sur son rang et flexible.
  // Chaque liste ne montre que ce qui reste atteignable compte tenu des
  // autres critères : filtrer sur un exploitant réduit ses aéronefs, ses
  // immatriculations, ses années.
  const morceaux: string[] = [];
  const num = (t: string[]): string[] => t.sort((a, b) => Number(b) - Number(a));
  const txt = (t: string[]): string[] => t.sort((a, b) => String(a).localeCompare(String(b), 'fr'));

  const listeCategorie = () => {
    const cats = rampFamille('categories');
    const codes = txt(rampFacette('categorie'));
    return `<select class="ramp-select" onchange="rampSetFiltre('categorie', this.value)">
            <option value="">${rt('f_categories')}</option>
            ${codes.map((c) => {
                const t = cats.find((x) => String(x.code) === String(c));
                return opt(c, t ? t.label : c, F.categorie);
            }).join('')}
        </select>`;
  };

  morceaux.push(liste('annee', rt('f_annees'), num(rampFacette('annee'))));
  // Trimestre et État ne figurent plus sur les écrans de suivi : la période
  // se lit à l'année, et les États se choisissent dans la barre du bas.
  if (o.trimestre !== false) morceaux.push(rampListeTrimestres());
  if (o.etat !== false) morceaux.push(liste('etat', rt('f_etats'), txt(rampFacette('etat'))));
  morceaux.push(liste('exploitant', rt('f_exploitants'), txt(rampFacette('exploitant'))));
  morceaux.push(liste('aeronef', rt('f_aeronefs'), txt(rampFacette('aeronef'))));
  if (o.immatriculation !== false) {
    morceaux.push(liste('immatriculation', rt('f_immat'), txt(rampFacette('immatriculation'))));
  }
  if (o.categorie !== false) morceaux.push(listeCategorie());
  if (o.action !== false) {
    const actions = rampFamille('actions');
    const codes = txt(rampFacette('action'));
    morceaux.push(`<select class="ramp-select" onchange="rampSetFiltre('action', this.value)">
            <option value="">${rt('f_actions')}</option>
            ${codes.map((c) => {
                const a = actions.find((x) => String(x.code) === String(c));
                return opt(c, a ? `${c} — ${a.label}` : c, F.action);
            }).join('')}
        </select>`);
  }
  if (o.statut !== false) {
    morceaux.push(liste('statut', rt('f_statuts'), txt(rampFacette('statut'))));
  }
  // La recherche suit les listes dans le même flux : elle occupe ce qui
  // reste du dernier rang, et le bouton de remise à zéro la referme. Certains
  // écrans la sortent de la barre pour la poser près de leurs actions.
  // Sur les statistiques, la barre se range en cinq colonnes égales : cinq
  // listes au premier rang, trois au second, et la recherche sur les deux
  // colonnes qui restent, bouton de remise à zéro compris.
  const recherche = o.recherche === false ? '' : `
        <div class="ramp-recherche-boite">
            <input type="text" placeholder="${_rAttr(rt('f_rechercher'))}…" value="${_rAttr(F.recherche)}"
                   oninput="rampChercher(this.value)">
        </div>`;
  const reset = `<button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampResetFiltres()"
                title="${_rAttr(rt('f_reinitialiser'))}" aria-label="${_rAttr(rt('f_reinitialiser'))}">${RAMP_ICONS.reset}</button>`;

  if (o.cinq) {
    return `
        <div class="ramp-filtres ramp-filtres-5">
            ${morceaux.join('')}
            <div class="ramp-filtres-fin">${recherche}${reset}</div>
        </div>`;
  }

  return `
    <div class="ramp-filtres">
        ${morceaux.join('')}
        ${recherche}
        <button class="btn btn-outline btn-sm ramp-btn-icone" onclick="rampResetFiltres()"
                title="${_rAttr(rt('f_reinitialiser'))}" aria-label="${_rAttr(rt('f_reinitialiser'))}">${RAMP_ICONS.reset}</button>
    </div>`;
}
