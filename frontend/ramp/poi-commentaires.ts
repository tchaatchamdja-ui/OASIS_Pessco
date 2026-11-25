// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : les commentaires de validation d'une
// fiche POI : leurs cibles, leurs versions, leur saisie et leur enregistrement (ADR-003, 5.c — n° 5.f.149).
// Converti à la lettre depuis `ramp-poi.js`.
import {
  attr, esc, icones, memoriserDefilement, messageDe, rampApi, rampEtat, rampToast, rt,
} from './partage';
import type { CommentairePoi, FicheEnCours, VersionCommentaires } from './etat';
import {
  rampPoiQuand,
} from './poi-etapes';
import {
  rampVoletPoi,
} from './poi-fiche';
import {
  rampPoiCtx,
} from './poi-liste';

// ── Commentaires de validation ──
// Le valideur choisit le champ qu'il commente et écrit son observation. Les
// commentaires vivent par versions : celle en cours se modifie jusqu'à la
// décision, les précédentes se relisent, repliées.

// Ce sur quoi un commentaire peut porter : les sections de la fiche, les
// champs de l'identification, puis chaque item du programme.
export function rampPoiCibles(): { groupe: string; options: [string, string][] }[] {
  const ctx = rampPoiCtx();
  return [
    { groupe: 'Général', options: [['general', 'Commentaire général']] },
    { groupe: 'Identification', options: [
      ['entete.date', 'Date'], ['entete.etat_inspection', 'État d’inspection'],
      ['entete.place', 'Lieu (aéroport)'], ['entete.exploitant', 'Exploitant'],
      ['entete.aoc', 'N° de CTA (AOC)'], ['entete.aeronef', 'Type d’aéronef'],
      ['entete.immatriculation', 'Immatriculation'],
      ['entete.vol', 'Vol / route'], ['entete.configuration', 'Configuration'],
    ] },
    { groupe: 'Fiche', options: [
      ['classe_action', 'Classe d’action'], ['statut_suivi', 'Statut de suivi'],
      ['inspecteurs', 'Inspecteur(s)'], ['pieces', 'Pièces jointes'],
      ['constats', 'Constats relevés'], ['remarques', 'Autres remarques'],
    ] },
    { groupe: 'Items du programme', options: ctx.items.map((i) => [`item.${i.code}`, `${i.code} — ${i.label}`]) },
  ];
}

export const rampPoiLibelleCible = (cle: unknown): unknown => {
  for (const g of rampPoiCibles()) {
    const t = g.options.find(([v]) => v === cle);
    if (t) return t[1];
  }
  return cle || 'Commentaire général';
};

// Version en cours : celle que la décision n'a pas encore fermée.
export const rampPoiVersionCourante = (): VersionCommentaires | null => ((rampEtat().poiEnCours as FicheEnCours).commentaires || [])
  .find((v) => !v.close_le) || null;

export const rampPoiPeutCommenter = (): boolean => !!(rampEtat().poiEnCours as FicheEnCours).commentaires_modifiables;

export function rampPoiCommentaires(): string {
  const p = rampEtat().poiEnCours || {};
  const replie = rampEtat().poiCommentairesReplies;
  const versions = (p.commentaires || []).slice().reverse();
  const courante = rampPoiVersionCourante();
  const modifiable = rampPoiPeutCommenter();

  // Combien d'observations portent sur ce tour : le compteur du bandeau.
  const nombre = modifiable ? (rampEtat().poiCommentairesSaisie || []).length
    : ((courante && courante.entrees) || []).length;

  const bouton = `<button class="ramp-poi-commentaires-poignee" type="button"
            title="${replie ? 'Déplier' : 'Replier'} les commentaires"
            onclick="rampPoiBasculerCommentaires()">${icones().chevron}</button>`;

  // Bandeau ambré, pastille et compteur : la même présentation que les
  // encarts d'observation du module « Exécution de la Surveillance ».
  const bandeau = `
        <div class="ramp-poi-commentaires-bandeau">
            <span class="ramp-poi-commentaires-pastille">i</span>
            <strong>${rt('commentaires_validation')}</strong>
            <span class="ramp-poi-commentaires-compte">${nombre}</span>
        </div>`;

  // Replié, le panneau se réduit à sa poignée : elle porte le chevron et
  // l'intitulé, à la verticale — c'est là qu'on clique pour rouvrir.
  if (replie) {
    return `<button class="ramp-poi-commentaires-poignee pleine" type="button"
                title="${rt('deplier_commentaires')}" onclick="rampPoiBasculerCommentaires()">
            ${icones().chevron}
            <span class="ramp-poi-commentaires-titre-replie">Commentaires de validation${
                nombre ? ` (${nombre})` : ''}</span>
        </button>`;
  }

  const brouillon = rampEtat().poiCommentairesSaisie || [];
  const entree = (c: CommentairePoi, i: number): string => `
        <div class="ramp-poi-commentaire">
            <div class="ramp-poi-commentaire-tete">
                <select class="ramp-select" onchange="rampPoiCommentaireChamp(${i}, 'cible', this.value)">
                    ${rampPoiCibles().map((g) => `<optgroup label="${attr(g.groupe)}">
                        ${g.options.map(([v, l]) => `<option value="${attr(v)}"
                            ${c.cible === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}
                    </optgroup>`).join('')}
                </select>
                <button class="btn btn-outline btn-sm ramp-btn-icone" title="${rt('retirer_commentaire')}" aria-label="${rt('retirer_commentaire')}"
                        onclick="rampPoiRetirerCommentaire(${i})">${icones().x}</button>
            </div>
            <textarea class="ramp-input" rows="2" placeholder="${rt('observation_valideur')}"
                      oninput="rampPoiCommentaireChamp(${i}, 'texte', this.value)">${esc(c.texte || '')}</textarea>
        </div>`;

  const versionClose = (v: VersionCommentaires): string => {
    const ouvert = !!rampEtat().poiVersionsOuvertes[v.version as number];
    return `
        <div class="ramp-poi-version">
            <button class="ramp-poi-version-tete" type="button" aria-expanded="${ouvert}"
                    onclick="rampPoiBasculerVersion(${v.version})">
                <span class="ramp-extension${ouvert ? ' ouvert' : ''}">${icones().chevronBas}</span>
                <strong>Version ${v.version}</strong>
                <span class="ramp-badge ${v.issue === 'validation' ? 'actif' : 'alerte'}">
                    ${v.issue === 'validation' ? 'Validée' : 'Renvoyée'}</span>
                <span class="ramp-sous-titre">${esc(rampPoiQuand(v.close_le, v.close_par_nom || v.close_par))}</span>
            </button>
            ${ouvert ? `<div class="ramp-poi-version-corps">
                ${(v.entrees || []).length ? (v.entrees as CommentairePoi[]).map((c) => `
                    <div class="ramp-poi-commentaire-lu">
                        <i>${esc(rampPoiLibelleCible(c.cible))}</i>
                        <div class="ramp-desc">${esc(c.texte)}</div>
                    </div>`).join('')
                    : `<p class="ramp-sous-titre">${rt('aucun_commentaire_version')}</p>`}
            </div>` : ''}
        </div>`;
  };

  return `${bouton}
    <div class="ramp-poi-commentaires-corps">
        ${bandeau}
        <div class="ramp-poi-commentaires-contenu">
        ${modifiable ? `
            <div id="rampPoiCommentairesSaisie">
                ${brouillon.map(entree).join('')}
            </div>
            <div class="ramp-poi-commentaires-actions">
                <button class="btn btn-outline btn-sm" onclick="rampPoiAjouterCommentaire()">
                    ${icones().add} Ajouter</button>
                <button class="btn btn-primary btn-sm" onclick="rampEnregistrerCommentaires()">
                    ${icones().check} Enregistrer</button>
            </div>
`
        : `${courante && (courante.entrees || []).length ? `
            <div class="ramp-poi-version-corps">
                ${(courante.entrees as CommentairePoi[]).map((c) => `
                    <div class="ramp-poi-commentaire-lu">
                        <i>${esc(rampPoiLibelleCible(c.cible))}</i>
                        <div class="ramp-desc">${esc(c.texte)}</div>
                    </div>`).join('')}
            </div>` : `<p class="ramp-sous-titre">${rt('aucun_commentaire_en_cours')}</p>`}`}
        ${versions.filter((v) => v.close_le).length ? `
            <div class="ramp-poi-versions">
                <div class="ramp-sous-titre" style="margin:.6rem 0 .3rem;">${rt('versions_precedentes')}</div>
                ${versions.filter((v) => v.close_le).map(versionClose).join('')}
            </div>` : ''}
        </div>
    </div>`;
}

export function rampPoiBasculerCommentaires(): void {
  rampEtat().poiCommentairesReplies = !rampEtat().poiCommentairesReplies;
  rampPoiRedessinerCommentaires();
}

export function rampPoiBasculerVersion(n: number | string): void {
  rampEtat().poiVersionsOuvertes[n] = !rampEtat().poiVersionsOuvertes[n];
  rampPoiRedessinerCommentaires();
}

export function rampPoiAjouterCommentaire(): void {
  rampEtat().poiCommentairesSaisie = (rampEtat().poiCommentairesSaisie || [])
    .concat([{ cible: 'general', texte: '' }]);
  rampPoiRedessinerCommentaires();
}

export function rampPoiRetirerCommentaire(i: number): void {
  rampEtat().poiCommentairesSaisie = (rampEtat().poiCommentairesSaisie || [])
    .filter((c, rang) => rang !== i);
  rampPoiRedessinerCommentaires();
}

export function rampPoiCommentaireChamp(i: number, champ: string, valeur: string): void {
  const liste = rampEtat().poiCommentairesSaisie || [];
  if (!liste[i]) return;
  (liste[i] as Record<string, unknown>)[champ] = valeur;
  // Changer la cible redessine ; le texte, non — la frappe s'y perdrait.
  if (champ === 'cible') rampPoiRedessinerCommentaires();
}

export function rampPoiRedessinerCommentaires(): void {
  const zone = document.getElementById('rampPoiCommentaires');
  if (!zone) { rampVoletPoi(); return; }
  const rendreDefilement = memoriserDefilement();
  zone.className = `ramp-poi-commentaires${rampEtat().poiCommentairesReplies ? ' replie' : ''}`;
  zone.innerHTML = rampPoiCommentaires();
  rendreDefilement();
}

export async function rampEnregistrerCommentaires(silencieux?: boolean): Promise<void> {
  const p = rampEtat().poiEnCours as FicheEnCours;
  const entrees = (rampEtat().poiCommentairesSaisie || [])
    .map((c) => ({ cible: c.cible || 'general', texte: (c.texte || '').trim() }))
    .filter((c) => c.texte);
  try {
    await rampApi(`/poi/${p.id}/commentaires`, {
      method: 'PUT', body: JSON.stringify({ entrees }),
    });
    const frais = await rampApi(`/poi/${p.id}`) as FicheEnCours;
    p.commentaires = frais.commentaires || [];
    p.commentaires_modifiables = frais.commentaires_modifiables;
    rampEtat().poiCommentairesSaisie = entrees.slice();
    rampPoiRedessinerCommentaires();
    if (!silencieux) rampToast(rt('commentaires_enregistres'));
  } catch (e) { rampToast(messageDe(e) || rt('m_enregistrement_impossible'), 'error'); }
}
