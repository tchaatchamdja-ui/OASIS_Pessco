// Configuration de l'instance : le fichier livré, et ce que l'administration y change.
//
// **Le défaut que ce module corrige.** Trois gestes de l'application réécrivaient
// `config/oasis.config.json` en place : « Paramètres » (politique de sécurité,
// identité de l'instance, réplication, détails de l'Administration), l'activation
// d'un module, et la reprise RAMP au démarrage. Or ce fichier n'est sur aucun
// disque qui dure :
//
//   - sous Docker, `config/` est monté **en lecture seule** (`docker-compose.yml`) :
//     mesuré le 5 décembre 2026, « Enregistrer » rendait **500** — et l'activation
//     d'un module de même ;
//   - sur Render, il est **cuit dans l'image** : l'écriture réussissait, et le
//     réglage disparaissait au redéploiement suivant, quand le journal d'audit,
//     lui, gardait « CONFIGURATION_MODIFIEE » ;
//   - partout, `scripts/sauvegarde.sh` n'archive que le répertoire de données :
//     une restauration rendait les données et perdait la politique de sécurité.
//
// D'où le partage : le fichier livré reste **en lecture seule** et porte les
// valeurs par défaut ; ce que l'administration change va au magasin, dans la
// collection `configuration` — avec les données, donc persistant, sauvegardé,
// restauré avec elles. Elle est tenue par l'instantané : `loadConfig` reste
// synchrone, et lit la même chose que le magasin serve les fichiers ou la base.
//
// **Seul l'écart est retenu**, champ par champ. Une valeur ramenée à celle du
// fichier sort de la surcharge ; un défaut que la livraison suivante change
// s'applique partout où l'administration n'y avait pas touché.
//
// Règle de fusion : les objets se fusionnent clé par clé, en gardant l'ordre du
// fichier (l'ordre des modules s'y lit) ; tableaux et valeurs simples sont
// remplacés entiers. Une clé que l'administration aurait **retirée** n'est pas
// représentable — aucun des gestes actuels n'en retire.
const fs = require('fs');
const path = require('path');
const instantane = require('./instantane');
const { INCHANGE } = require('./magasin');

const COLLECTION = 'configuration';

const estObjet = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Ce qui, dans `apres`, diffère de `base` ; `undefined` si rien.
function ecart(base, apres) {
  if (estObjet(base) && estObjet(apres)) {
    const diff = {};
    Object.keys(apres).forEach((k) => {
      const d = ecart(base[k], apres[k]);
      if (d !== undefined) diff[k] = d;
    });
    return Object.keys(diff).length ? diff : undefined;
  }
  return egal(base, apres) ? undefined : apres;
}

// `base` recouvert de `surcharge`, en objets neufs : l'appelant peut modifier
// ce qu'il reçoit sans toucher au cache du magasin.
function fusion(base, surcharge) {
  if (surcharge === undefined) return structuredClone(base);
  if (!estObjet(base) || !estObjet(surcharge)) return structuredClone(surcharge);
  const out = {};
  Object.keys(base).forEach((k) => { out[k] = fusion(base[k], surcharge[k]); });
  Object.keys(surcharge).forEach((k) => { if (!(k in base)) out[k] = structuredClone(surcharge[k]); });
  return out;
}

function fabriquer(cheminFichier) {
  const livree = () => JSON.parse(fs.readFileSync(cheminFichier, 'utf-8'));

  const charger = () => fusion(livree(), instantane.lire(COLLECTION) || undefined);

  // `changer(cfg)` modifie la configuration qu'il reçoit : celle que le magasin
  // porte **au moment d'écrire**, et non une copie lue plus tôt. Depuis que
  // l'écriture s'attend, deux administrateurs qui enregistrent ensemble
  // s'effaceraient l'un l'autre s'ils rendaient chacun une configuration entière.
  // Peut être rejoué : il ne fait que calculer. Rend la configuration écrite.
  const enregistrer = async (changer) => {
    await instantane.modifier(COLLECTION, (surcharge) => {
      const cfg = fusion(livree(), surcharge || undefined);
      changer(cfg);
      const diff = ecart(livree(), cfg) || {};
      return egal(surcharge || {}, diff) ? INCHANGE : diff;
    });
    return charger();
  };

  return { charger, enregistrer, livree };
}

module.exports = { fabriquer, ecart, fusion, COLLECTION, fichier: (dir) => path.join(dir, 'oasis.config.json') };
