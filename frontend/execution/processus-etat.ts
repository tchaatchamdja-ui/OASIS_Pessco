// OASIS — « Exécution de la Surveillance » (SURV) : le processus d'une
// activité — ses six étapes, son contexte, l'état du circuit, ses fils
// d'avancement et le statut d'une activité dans les listes (ADR-003, 5.c —
// n° 5.f.171).
//
// Porté à la lettre depuis `exec-processus.js`.
import { esc, escAttr, te } from './partage';
import { etatProc } from './partage-processus';
import type { DossierProc, EtatCircuit, NotifProc, PasFil, Proc } from './processus-types';

/** `v` figure-t-il dans `l` ? — `Array.prototype.includes`, sans typer la valeur. */
export const dans = (l: readonly unknown[], v: unknown): boolean => l.includes(v);

// Les six étapes du circuit. Chacune porte sa clé de traduction, non son
// libellé : la langue se choisit à l'écran, et une constante lue au chargement
// figerait celle du démarrage.
export const EXEC_PROC_ETAPES = [
  { id: 'notification', cle: 'proc_etape_notification' },
  { id: 'confirmation', cle: 'proc_etape_confirmation' },
  { id: 'realisation', cle: 'proc_etape_realisation' },
  { id: 'rapport', cle: 'proc_etape_rapport_court' },
  { id: 'validation', cle: 'proc_etape_validation_court' },
  { id: 'transmission', cle: 'proc_etape_transmission_court' },
];

// Étapes portées par le formulaire Dossier, et onglet correspondant.
export const EXEC_PROC_VERS_DOSSIER: Record<string, string> = {
  realisation: 'realisation',
  rapport: 'redaction',
  validation: 'validation',
  transmission: 'validation',
};

// Contexte courant du volet.
export let EXEC_PROC: Proc | null = null;
/** Remplace le contexte du volet (`EXEC_PROC = …` dans l'ancien). */
export function poserProc(v: Proc | null): void {
  EXEC_PROC = v;
}
/** Le contexte, lu sans garde comme l'ancien : nul, il lève à la lecture d'un champ. */
export const proc = (): Proc => EXEC_PROC as Proc;

// Les dates confirmées de l'étape « Confirmation » suivent la seconde règle :
// l'activité ne se termine pas avant d'avoir commencé.
export const EXEC_PROC_DATES = { debut: 'exec_proc_debut', fin: 'exec_proc_fin' };

// ── État du circuit ──
export function execProcEtat(notif: NotifProc | null | undefined, dossier: DossierProc | null | undefined): EtatCircuit {
  const st = notif ? notif.statut : '';
  const rapports = (dossier && dossier.rapports) || [];
  // Un rapport renvoyé pour correction repasse en brouillon : il ne vaut plus
  // soumission tant qu'il n'est pas soumis de nouveau.
  const rapportSoumis = rapports.some((r) => dans(['soumis', 'valide', 'transmis'], r.statut));
  const rapportValide = rapports.some((r) => dans(['valide', 'transmis'], r.statut));
  const rapportTransmis = rapports.some((r) => r.statut === 'transmis');

  const cloture = !!dossier && dossier.statut === 'cloture';

  // Jalons de fin d'étape :
  //   Réalisation  → clôture de l'exécution sur le terrain
  //   Rapport      → soumission du rapport
  //   Validation   → validation du rapport
  //   Transmission → transmission du rapport au prestataire
  const faites: Record<string, boolean> = {
    notification: dans(['envoye', 'acte'], st),
    confirmation: st === 'acte',
    realisation: !!(dossier && dossier.realisation_closed),
    rapport: rapportSoumis,
    validation: rapportValide,
    transmission: rapportTransmis,
  };
  const ouvertes: Record<string, boolean> = {
    notification: true,
    confirmation: dans(['envoye', 'acte'], st),
    realisation: !!dossier,
    rapport: !!(dossier && dossier.realisation_closed),
    validation: rapportSoumis,
    transmission: rapportValide,
  };
  return {
    faites,
    ouvertes,
    courante: EXEC_PROC_ETAPES.map((e) => e.id).find((id) => !faites[id]) || null,
    cloture,
    rapports,
  };
}

// ══════════════════════════════════════
//  Fils d'avancement (chevrons)
// ══════════════════════════════════════
// `etapes` : { id, label, done, current, selected, disabled, onClick }
// `current` = étape où en est le circuit (orange) ; `selected` = celle que
// l'on consulte (couleur du thème). L'étape en cours reste orange.
export function execProcFilHtml(etapes: PasFil[], petit?: boolean): string {
  return `<div class="eval-steps exec-proc-fil${petit ? ' exec-proc-fil-sm' : ''}">
    ${etapes.map((e) => {
      const cls = ['eval-step', 'exec-proc-step', e.done ? 'done' : '', e.current ? 'current' : '',
        e.selected ? 'selected' : '', e.disabled ? 'verrouillee' : ''].filter(Boolean).join(' ');
      const action = e.onClick && !e.disabled ? ` onclick="${e.onClick}"` : '';
      return `<button class="${cls}"${e.disabled ? ' disabled' : ''}${action} title="${escAttr(e.label)}">${esc(e.label)}</button>`;
    }).join('')}
  </div>`;
}

export function execProcFilPrincipal(): string {
  const etat = execProcEtat(proc().notif, proc().dossier);
  const fil = execProcFilHtml(EXEC_PROC_ETAPES.map((e) => ({
    id: e.id, label: te(e.cle),
    done: etat.faites[e.id],
    current: etat.courante === e.id,
    // Dossier clôturé : le circuit est achevé, toutes les étapes se lisent en
    // vert — la consultation ne recolore plus l'étape ouverte.
    selected: !etat.cloture && proc().etape === e.id,
    disabled: !etat.ouvertes[e.id],
    onClick: `execProcAller('${e.id}')`,
  })));
  return `<div class="exec-proc-barre">
    ${fil}
    <span class="exec-proc-fin ${etat.cloture ? 'closed' : ''}">${te(etat.cloture ? 'cloture_court' : 'en_cours_court')}</span>
  </div>`;
}

export const execProcLigne = (libelle: string, valeur: string): string =>
  `<div class="exec-proc-ligne"><span>${esc(libelle)}</span><strong>${valeur || '—'}</strong></div>`;

export const execProcLibelleEtape = (id: string): string => {
  const e = EXEC_PROC_ETAPES.find((x) => x.id === id);
  return e ? te(e.cle) : id;
};

// ══════════════════════════════════════
//  Statut d'une activité dans les listes
// ══════════════════════════════════════
// La colonne « Statut » des tables d'activités dit où en est le circuit, dans
// les termes mêmes du fil d'avancement : l'étape en cours et, pour la
// Notification, la sous-étape attendue. Une activité close se lit « Clôturé ».
// Libellés propres à la colonne « Statut » : ils nomment ce qui reste à faire,
// là où le fil d'avancement nomme l'étape.
const EXEC_PROC_STATUT_CLE: Record<string, string> = {
  rapport: 'proc_etape_rapport',
  validation: 'proc_etape_validation',
  transmission: 'proc_etape_transmission',
};

export function execProcStatutActivite(notif: NotifProc | null | undefined, dossier: DossierProc | null | undefined): { etape: string; sous: string; clos: boolean } {
  if (!notif) return { etape: te('proc_non_declenche'), sous: '', clos: false };
  // La liste des dossiers ne porte pas les rapports : on les reprend du cache
  // du module, sans quoi les étapes Rapport à Transmission se confondraient.
  let d = dossier;
  if (d && !d.rapports) {
    const avant = d;
    d = { ...avant, rapports: (etatProc().data.rapports || []).filter((r) => r.dossier_id === avant.id) };
  }
  const etat = execProcEtat(notif, d);
  if (etat.cloture) return { etape: te('cloture_court'), sous: '', clos: true };
  const courante = etat.courante || 'transmission';
  if (courante === 'notification') {
    const cleSous = ({ brouillon: 'proc_sous_soumission', soumis: 'proc_sous_validation', valide: 'proc_sous_transmission' } as Record<string, string>)[notif.statut as string];
    return { etape: te('proc_etape_notification'), sous: cleSous ? te(cleSous) : '', clos: false };
  }
  return {
    etape: EXEC_PROC_STATUT_CLE[courante] ? te(EXEC_PROC_STATUT_CLE[courante]) : execProcLibelleEtape(courante),
    sous: '', clos: false,
  };
}

// Badge repris dans les tables d'activités (plan et hors plan).
export function execProcStatutBadge(notif: unknown, dossier: unknown): string {
  const s = execProcStatutActivite(notif as NotifProc | null | undefined, dossier as DossierProc | null | undefined);
  return `<span class="exec-statut-etape${s.clos ? ' clos' : ''}">${esc(s.etape)}${
    s.sous ? `<i>${esc(s.sous)}</i>` : ''}</span>`;
}
