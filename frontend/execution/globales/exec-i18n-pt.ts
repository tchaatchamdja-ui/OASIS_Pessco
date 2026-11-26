// OASIS — « Exécution de la Surveillance » (SURV) : le volet portugais des libellés,
// chargé à la demande (ADR-003, 5.c — n° 5.f.153).
//
// Aucune balise ne le charge : `execVolet('pt')` le demande, au moment où
// l'ancien demandait `js/exec-i18n-pt.js`, et seulement pour un agent qui lit
// SURV dans cette langue. La construction le sait (`CHARGES_PAR_LE_CODE`,
// `frontend/construire.mjs`).
//
// L'ancien fichier complétait `EXEC_TR` par son nom nu ; celui-ci de même.
// `EXEC_TR` est posé sur `window` par le sas des libellés, chargé avant lui.
//
// ── Le volet est vérifié contre le français ──
//
// Le type de `volet` exige chaque clé du français, et refuse toute clé que le
// français ne porte pas : une traduction oubliée, ou une clé mal orthographiée,
// ne construit pas.
import type { Cle } from '../traductions.fr';
import { PT } from '../traductions.pt';

declare const EXEC_TR: Record<string, Record<string, string | undefined> | undefined>;

const volet: Record<Cle, string> & Record<Exclude<keyof typeof PT, Cle>, never> = PT;

EXEC_TR.pt = volet;
