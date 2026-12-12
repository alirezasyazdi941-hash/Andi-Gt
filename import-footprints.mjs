#!/usr/bin/env node
/**
 * Offline building-footprint importer for ANDIMESHK: OPEN WORLD
 * Author: Alireza Pourhossein Yazdi
 *
 * Reads a local GeoJSON FeatureCollection, clips to Andimeshk bbox,
 * dedupes against existing buildings in andimeshk_core.json, merges, writes back.
 * No network access.
 */
import fs from 'node:fs';
import path from 'node:path';

const BBOX = { minLat: 32.435, maxLat: 32.478, minLon: 48.325, maxLon: 48.378 };

function parseArgs(argv) {
  const out = {
    input: null,
    core: 'andimeshk_core.json',
    dry: false,
    help: false,
  };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--input') out.input = argv[++i];
    else if (argv[i] === '--core') out.core = argv[++i];
    else if (argv[i] === '--dry-run') out.dry = true;
    else if (argv[i] === '--help' || argv[i] === '-h') out.help = true;
  }
  return out;
}

function ringCentroidLonLat(ring) {
  let sx = 0, sy = 0, n = 0;
  const limit = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]
    ? ring.length - 1
    : ring.length;
  for (let i = 0; i < limit; i++) {
    sx += ring[i][0];
    sy += ring[i][1];
    n++;
  }
  if (!n) return null;
  return { lon: sx / n, lat: sy / n };
}

function inBbox(lon, lat) {
  return lat >= BBOX.minLat && lat <= BBOX.maxLat && lon >= BBOX.minLon && lon <= BBOX.maxLon;
}

/** Project pts are stored as [lat, lon] in andimeshk_core.json */
function featureToBuilding(feat, nextId) {
  const g = feat.geometry;
  if (!g || g.type !== 'Polygon' || !g.coordinates?.[0]) return null;
  const ringLonLat = g.coordinates[0];
  const c = ringCentroidLonLat(ringLonLat);
  if (!c || !inBbox(c.lon, c.lat)) return null;
  const pts = ringLonLat.map(([lon, lat]) => [lat, lon]);
  const props = feat.properties || {};
  const levels = Number(props.levels || props['building:levels'] || 0) || 0;
  let height = Number(props.height || 0) || 0;
  if (!height && levels > 0) height = levels * 3.0;
  return {
    id: props.id != null ? props.id : nextId,
    type: String(props.building || props.type || 'yes'),
    name: String(props.name || ''),
    levels,
    height,
    pts,
    source: props.source || 'import',
  };
}

function hashKey(b) {
  // coarse spatial key for dedupe (~11m cells)
  const c = ringCentroidLonLat(b.pts.map(([lat, lon]) => [lon, lat]));
  if (!c) return null;
  return `${c.lat.toFixed(4)}_${c.lon.toFixed(4)}`;
}

function main() {
  const args = parseArgs(process.argv);
  if (args.help || !args.input) {
    console.log(`Usage:
  node import-footprints.mjs --input footprints.geojson [--core path] [--dry-run]

Clips to Andimeshk bbox, dedupes, merges into core JSON. Offline only.`);
    process.exit(args.help ? 0 : 1);
  }

  const raw = JSON.parse(fs.readFileSync(args.input, 'utf8'));
  const features = raw.features || [];
  const core = JSON.parse(fs.readFileSync(args.core, 'utf8'));
  const existing = core.buildings || [];
  const keys = new Set();
  for (const b of existing) {
    const k = hashKey(b);
    if (k) keys.add(k);
  }

  let maxId = existing.reduce((m, b) => Math.max(m, Number(b.id) || 0), 0);
  const added = [];
  let skippedBbox = 0;
  let skippedDupe = 0;

  for (const feat of features) {
    maxId += 1;
    const b = featureToBuilding(feat, maxId);
    if (!b) {
      skippedBbox++;
      continue;
    }
    const k = hashKey(b);
    if (k && keys.has(k)) {
      skippedDupe++;
      continue;
    }
    if (k) keys.add(k);
    added.push(b);
  }

  const report = {
    inputFeatures: features.length,
    added: added.length,
    skippedBbox,
    skippedDupe,
    buildingsBefore: existing.length,
    buildingsAfter: existing.length + added.length,
    bbox: BBOX,
    dryRun: args.dry,
    input: path.resolve(args.input),
  };

  if (!args.dry && added.length) {
    core.buildings = existing.concat(added);
    if (!core.meta) core.meta = {};
    core.meta.lastFootprintImport = {
      at: new Date().toISOString(),
      added: added.length,
      sourceFile: path.basename(args.input),
    };
    fs.writeFileSync(args.core, JSON.stringify(core));
  }

  console.log(JSON.stringify(report, null, 2));
}

main();
