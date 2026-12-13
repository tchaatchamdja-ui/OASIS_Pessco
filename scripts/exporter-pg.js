#!/usr/bin/env node
// OASIS — Les collections et les journaux de PostgreSQL, rendus en fichiers.
//
//   DATABASE_URL=postgres://… node scripts/exporter-pg.js <répertoire vide>
//
// L'inverse de `scripts/migrer-pg.js`, et le même format : une collection par
// `.json`, un journal par `.jsonl`, une entrée par ligne et dans l'ordre. Une
// archive prise en base se restaure donc comme une archive de fichiers, dans un
// régime comme dans l'autre, et ne demande ni `pg_dump` ni sa version.
//
// Tout se lit **dans une seule transaction figée** : les collections et les
// journaux sont ceux du même instant, quoi que les agents écrivent pendant ce
// temps. Le texte est rendu tel quel (`::text`) : le sceau SHA-256 d'une entrée
// d'audit couvre l'ordre de ses clés.
//
// Le répertoire doit être vide : l'export ne recouvre jamais rien.
const fs = require('fs');
const path = require('path');

async function exporter(dossier, adresse) {
  if (fs.readdirSync(dossier).length) throw new Error(`le répertoire n'est pas vide : ${dossier}`);
  // eslint-disable-next-line global-require
  const { Client } = require('pg');
  const client = new Client({
    connectionString: adresse,
    ssl: /sslmode=require/.test(adresse) ? { rejectUnauthorized: false } : undefined,
  });
  await client.connect();
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const noms = (await client.query('SELECT nom FROM collections ORDER BY nom')).rows.map((r) => r.nom);
    // Une base sans comptes n'est pas celle d'une instance en service : mauvaise
    // adresse, mauvais schéma. En faire une archive serait le pire des succès.
    if (!noms.includes('users')) throw new Error('aucune collection « users » dans cette base : est-ce la bonne adresse ?');
    for (const nom of noms) {
      const r = await client.query('SELECT valeur::text AS texte FROM collections WHERE nom = $1', [nom]);
      fs.writeFileSync(path.join(dossier, `${nom}.json`), r.rows[0].texte, { flag: 'wx' });
    }
    const journaux = (await client.query('SELECT DISTINCT nom FROM journal ORDER BY nom')).rows.map((r) => r.nom);
    let entrees = 0;
    for (const nom of journaux) {
      const r = await client.query('SELECT entree::text AS texte FROM journal WHERE nom = $1 ORDER BY ordre', [nom]);
      fs.writeFileSync(path.join(dossier, `${nom}.jsonl`), r.rows.map((l) => `${l.texte}\n`).join(''), { flag: 'wx' });
      entrees += r.rows.length;
    }
    await client.query('COMMIT');
    return { collections: noms.length, entrees };
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  const [dossier] = process.argv.slice(2);
  if (!process.env.DATABASE_URL || !dossier) {
    console.error('Usage : DATABASE_URL=postgres://… node scripts/exporter-pg.js <répertoire vide>');
    process.exit(2);
  }
  exporter(dossier, process.env.DATABASE_URL)
    .then((b) => console.log(`Base exportée : ${b.collections} collections, ${b.entrees} entrées de journal`))
    .catch((e) => { console.error(`Export interrompu — ${e.message}`); process.exit(1); });
}

module.exports = { exporter };
