// Un démarrage, pour la course du verrou (`unitaires.smoke.js`,
// `verrouEnCourse`) : attend l'instant de départ commun, prend le verrou, dit
// s'il l'a eu, et le tient un moment — le temps que les autres essaient.
const verrou = require('../../src/verrou');

const [dossier, depart] = process.argv.slice(2);
while (Date.now() < Number(depart)) { /* départ commun, à la milliseconde */ }
try {
  verrou.prendre(dossier);
  process.stdout.write('PRIS\n');
} catch (e) {
  process.stdout.write(`REFUS ${e.code}\n`);
}
setTimeout(() => {}, 400);
