// OASIS — « Inspections d'aéronefs sur aire de trafic » (RAMP) : le retour
// d'action.
//
// Le panneau est celui du socle (`socle/toast.ts`), partagé par le portail et
// tous les modules. Le module n'en garde ici que l'appel. `rampToast` est celle
// de `ramp-notif.js`, à la lettre (ADR-003, n° 5.f.141) :
//
//   · sans le socle, un avertissement en console et `null`, pas d'exception ;
//   · avec lui, exactement deux arguments transmis, jamais le troisième (la
//     durée) : l'appel garde la durée par défaut du panneau, et ce que rend le
//     socle est rendu tel quel.

/**
 * Un retour d'action de RAMP : `rampToast(rt('m_plan_enregistre'), 'success')`.
 * Le message n'est pas typé plus étroitement que le socle ne le reçoit : les
 * fichiers restés en JavaScript y passent des textes comme des erreurs.
 */
export function rampToast(message: unknown, type?: string): HTMLElement | null {
  if (typeof window.oasisToast !== 'function') { console.warn('[toast]', type, message); return null; }
  return window.oasisToast(message, type);
}
