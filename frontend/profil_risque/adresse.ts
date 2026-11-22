// OASIS — « Profils de Risque » (PR) : l'adresse de l'API du module
// (ADR-003, 5.c — n° 5.f.136).
//
// Une `const` de premier niveau de `pr-shell.js` : une globale **lexicale**,
// que les autres fichiers lisaient par son nom. Sans effet de bord, ce module
// s'importe là où on la lit — une chaîne recopiée dans chaque paquet ne fait
// pas un second état. Le sas la pose aussi sur `window` : les épreuves de PR la
// lisent par son nom dans la page, et une globale lexicale n'y est plus
// déclarée par personne.
export const MODULE_API = '/api/m/profil-risque';
