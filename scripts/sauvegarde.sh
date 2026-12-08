#!/bin/sh
# OASIS — sauvegarde horodatée du répertoire de données (DEP-02).
# Usage :  scripts/sauvegarde.sh [répertoire de destination] [jours de rétention]
# Exemple de planification quotidienne (crontab) :
#   0 2 * * * /chemin/vers/oasis/scripts/sauvegarde.sh /var/sauvegardes/oasis 30
set -eu

RACINE="$(cd "$(dirname "$0")/.." && pwd)"
SOURCE="${OASIS_DATA_DIR:-$RACINE/data}"
DESTINATION="${1:-$RACINE/sauvegardes}"
RETENTION="${2:-30}"
HORODATAGE="$(date +%Y%m%d-%H%M%S)"
ARCHIVE="$DESTINATION/oasis-data-$HORODATAGE.tgz"

[ -d "$SOURCE" ] || { echo "Répertoire de données introuvable : $SOURCE" >&2; exit 1; }
mkdir -p "$DESTINATION"

# ── Une archive ne porte son nom qu'une fois entière ──
#
# Jusqu'au 6 décembre 2026, `tar` écrivait directement sous le nom final : une
# archive interrompue (disque plein, fichier illisible, processus tué) restait
# là, nommée comme une bonne, et la sonde la tenait pour valide dès 10 Kio
# (`src/sauvegardes.js`). Pire, la rétention effaçait par l'âge seul : si les
# archives récentes étaient toutes tronquées, la dernière bonne finissait
# effacée — relevé par la modélisation BPMN (P9, 24 novembre 2026).
#
# L'archive s'écrit donc sous `.partielle`, est relue en entier, et n'est
# renommée qu'ensuite. Tout nom `oasis-data-*.tgz` désigne ainsi une archive
# lisible ; un échec ne laisse rien derrière lui, et le script sort en erreur
# avant la rétention.
PARTIELLE="$ARCHIVE.partielle"
trap 'rm -f "$PARTIELLE"' EXIT
trap 'exit 1' HUP INT TERM

# L'écriture du store est atomique (fichier temporaire puis renommage) : une
# archive prise à chaud ne peut pas contenir de fichier à moitié écrit.
# Le verrou du répertoire n'entre pas dans l'archive : restaurée sur une autre
# machine, elle y porterait un verrou qu'aucun processus ne tient et que rien ne
# peut vérifier — le serveur refuserait de démarrer. Ses brouillons non plus
# (`.verrou.pose.*`, `.verrou.perime.*`), qu'un arrêt brutal peut laisser.
tar czf "$PARTIELLE" --exclude='.verrou' --exclude='.verrou.*' --exclude='.sonde' \
  -C "$(dirname "$SOURCE")" "$(basename "$SOURCE")"
tar tzf "$PARTIELLE" > /dev/null
mv "$PARTIELLE" "$ARCHIVE"
echo "Sauvegarde : $ARCHIVE ($(du -h "$ARCHIVE" | cut -f1))"

# Rétention : les archives plus anciennes que N jours sont supprimées. Elle ne
# joue qu'après une archive relue — la plus récente est donc toujours bonne.
# Une partielle restée d'un processus tué sans pouvoir nettoyer (SIGKILL) part
# passé deux jours (`-mtime +1`).
find "$DESTINATION" -name 'oasis-data-*.tgz' -type f -mtime "+$RETENTION" -delete
find "$DESTINATION" -name 'oasis-data-*.tgz.partielle' -type f -mtime +1 -delete
echo "Archives conservées : $(find "$DESTINATION" -name 'oasis-data-*.tgz' | wc -l | tr -d ' ')"
