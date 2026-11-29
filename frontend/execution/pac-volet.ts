// OASIS — « Exécution de la Surveillance » (SURV) : le volet « Suivi du PAC »
// — il assemble le contexte et les sections, puis l'affiche —, et les deux
// gestes de l'ajustement qui le rouvrent (ADR-003, 5.c — n° 5.f.164).
//
// Portage, à la lettre, d'`exec-pac.js`.
import {
  api, esc, execApiRacine, execEtat, fermerVolet, icones, installerDiscussions, messageDe,
  ouvrirVolet, prendreRetour, rafraichir, te, teinteResultats, toast,
} from './partage';
import { porteeDe } from './pac-ajustement';
import {
  _execPacActionsFil, _execPacDonnees, _execPacDroits, _execPacOutils,
} from './pac-contexte';
import type { ContextePac } from './pac-contexte';
import { execPacFilHtml } from './pac-fil';
import {
  _execPacBandeauxHtml, _execPacPlanHtml, _execPacRappelHtml, _execPacResultatsHtml, _execPacSuiviHtml,
} from './pac-sections';
import type { ConstatationPac } from './pac-types';

// Retour : le formulaire de suivi d'où l'on vient reprend la main.
export function execAjustRetour(fncId: unknown): void {
  fermerVolet();
  setTimeout(() => execOpenPACSlider(fncId), 80);
}

export async function execAjustAppliquer(fncId: unknown, portee: unknown): Promise<void> {
  const cfg = porteeDe(portee);
  const err = document.getElementById('ajust_erreur') as HTMLElement;
  const val = (id: string): string | undefined => ((document.getElementById(id) || {}) as { value?: string }).value;
  const motif = String(val('ajust_motif') || '').trim();
  const mdp = String(val('ajust_mdp') || '');
  if (!motif) { err.textContent = te('ajust_motif_requis'); return; }
  if (!mdp) { err.textContent = te('ajust_mot_de_passe_requis'); return; }
  const champs: Record<string, string> = {};
  cfg.champs.forEach((c) => {
    const v = val('ajust_' + c);
    if (v !== undefined) champs[c] = v;
  });
  try {
    await api(`${execApiRacine()}/constatations/${fncId}/ajuster`, {
      method: 'PUT',
      body: JSON.stringify({ portee, champs, motif, admin_password: mdp }),
    });
    fermerVolet();
    await rafraichir();
    toast(te('ajust_ok'), 'success');
    execOpenPACSlider(fncId);
  } catch (e) {
    err.textContent = ((e && messageDe(e)) || te('action_impossible')) as string;
  }
}

// Volet « Suivi du PAC » : assemble le contexte, les sections, puis l'affiche.
export async function execOpenPACSlider(fncId: unknown): Promise<void> {
  let fnc: ConstatationPac | null | undefined;
  let echangesPac: unknown[] = [];
  try {
    [fnc, echangesPac] = await Promise.all([
      api(`${execApiRacine()}/constatations/${fncId}`),
      api(`${execApiRacine()}/constatations/${fncId}/echanges`).catch(() => []),
    ]) as [ConstatationPac | null | undefined, unknown[]];
  } catch (e) {
    console.error('Load constatation error:', e);
    return;
  }
  if (!fnc) return;
  echangesPac = echangesPac || [];
  execEtat().selectedConstatation = fnc;
  // Le formulaire se rappelle lui-même à chaque étape : la provenance ne
  // doit se perdre que si l'on passe à une autre constatation.
  prendreRetour('pac:' + fncId);

  const droits = _execPacDroits(fnc, fncId);
  const donnees = _execPacDonnees(fnc, droits);
  const base = { fnc, fncId, ...droits, ...donnees };
  const c: ContextePac = Object.assign(base, _execPacOutils(fnc, base));

  const bodyHtml = `
    <div class="exec-proc-entete-collant">${execPacFilHtml(c.statut, c.evaluationANAC, c.submitInfo, _execPacActionsFil(c))}</div>
    ${_execPacBandeauxHtml(c)}
    ${_execPacRappelHtml(c)}

    <!-- Section B — PAC (à gauche) + Commentaires de suivi (à droite) -->
    <div class="exec-pac-rangee">
        ${_execPacPlanHtml(c)}
        ${_execPacSuiviHtml(c)}
    </div>

    ${_execPacResultatsHtml(c)}`;

  // ── Barre du bas ─────────────────────────────────────────────────
  // Annuler abandonne les saisies en cours sans refermer le formulaire.
  let footerHtml = `<button class="btn btn-outline" onclick="execAnnulerSaisiePAC('${fncId}')">${te('cancel')}</button>`;

  // Brouillon — visible for AAC and Postulant when not soldée
  if (!c.isSoldee) {
    footerHtml += ` <button class="btn btn-outline" onclick="execSaveDraftPAC('${fncId}')">${te('sauver_brouillon')}</button>`;
  }

  // Soumettre, Renvoyer, Accepter PAC, Accepter PAC et Preuves, Non
  // acceptable, Acceptable, Clôturer : tous sur la ligne du fil.

  // Export PDF de la fiche complète, à tout moment du circuit.
  footerHtml += ` <button class="btn btn-primary" onclick="execExporterFncPdf('${fncId}')">${icones().download} ${te('export_pdf')}</button>`;

  // Bandeau : sortie du formulaire à l'extrême gauche, avant son intitulé.
  // Retour ramène là d'où l'on vient quand une provenance a été armée, et
  // referme simplement le volet sinon.
  const titreHtml = `<button class="btn btn-outline btn-sm exec-proc-retour" onclick="execRetourVolet()">
            ${icones().back || ''} ${te('back')}
        </button>${icones().constatations} ${te('suivi_pac')} — ${esc(fnc.reference || '')}`;
  ouvrirVolet(titreHtml, bodyHtml, footerHtml, 'max');
  execEtat().voletRejouer = () => execOpenPACSlider(fncId);
  // Le formulaire se rejoue à chaque étape : pas de glissement du volet ni de
  // fondu du corps entre deux états.
  document.getElementById('execSlider')?.classList.add('exec-proc-instant');
  document.getElementById('execSliderOverlay')?.classList.add('exec-proc-instant');
  // Le bandeau porte l'accès aux discussions à la place de la croix.
  installerDiscussions(fncId, echangesPac, c.isSoldee);
  teinteResultats();
}
