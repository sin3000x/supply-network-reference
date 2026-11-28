import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const readJson = rel => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));

const errors = [];
const err = msg => errors.push(msg);

// 1. Validate schema files are valid JSON
for (const file of readdirSync(join(ROOT, 'schema')).filter(f => f.endsWith('.json'))) {
  try {
    readJson(`schema/${file}`);
  } catch (e) {
    err(`schema/${file}: invalid JSON (${e.message})`);
  }
}

// 2. Load & validate regions
const regions = readJson('data/regions.json');
const regionIds = new Set();
const regionOrders = new Set();
for (const r of regions) {
  if (!/^[a-z0-9-]+$/.test(r.id ?? '')) err(`region invalid id: ${r.id}`);
  if (regionIds.has(r.id)) err(`duplicate region id: ${r.id}`);
  regionIds.add(r.id);
  if (!r.name?.en || !r.name?.zh) err(`region ${r.id}: missing name.en or name.zh`);
  if (typeof r.lon !== 'number' || r.lon < -180 || r.lon > 180) err(`region ${r.id}: invalid lon`);
  if (typeof r.lat !== 'number' || r.lat < -90 || r.lat > 90) err(`region ${r.id}: invalid lat`);
  if (!Number.isInteger(r.order) || regionOrders.has(r.order)) err(`region ${r.id}: invalid/duplicate order`);
  regionOrders.add(r.order);
}

// 3. Load & validate anchors
const ID_PATTERN = /^(country:[A-Z]{2}|city:([A-Z]{2}[A-Z2-9]{3}|[a-z0-9-]+)|port:[A-Z]{2}[A-Z2-9]{3}|terminal:[A-Z]{2}[A-Z2-9]{3}-[A-Z0-9]+|airport:[A-Z]{3}|airport-group:[a-z0-9-]+|rail-terminal:[A-Z]{2}[A-Z2-9]{3}|border-crossing:([A-Z]{2}[A-Z2-9]{3}|[a-z0-9-]+)|corridor:[a-z0-9-]+|chokepoint:[a-z0-9-]+|sea:[a-z0-9-]+|airspace:[a-z0-9-]+|area:[a-z0-9-]+|subdivision:[A-Z]{2}-[A-Z0-9]{1,3}|facility:[a-z0-9-]+)$/;
const KINDS = new Set(['country', 'city', 'port', 'terminal', 'airport', 'airport-group', 'rail-terminal', 'border-crossing', 'corridor', 'chokepoint', 'sea', 'airspace', 'area', 'subdivision', 'facility']);
const BASIS = new Set(['verified', 'reference']);
const CODE_PATTERNS = {
  iso3166_alpha2: /^[A-Z]{2}$/,
  iso3166_alpha3: /^[A-Z]{3}$/,
  iso3166_numeric: /^[0-9]{3}$/,
  iso3166_2: /^[A-Z]{2}-[A-Z0-9]{1,3}$/,
  m49_subregion: /^[0-9]{3}$/,
  unlocode: /^[A-Z]{2}[A-Z2-9]{3}$/,
  iata: /^[A-Z]{3}$/,
  icao: /^[A-Z0-9]{4}$/,
  wikidata: /^Q[0-9]+$/,
};

const anchorFiles = readdirSync(join(ROOT, 'data/anchors')).filter(f => f.endsWith('.json')).sort();
const anchors = new Map();
const countryCodes = new Set();

for (const file of anchorFiles) {
  const list = readJson(`data/anchors/${file}`);
  if (!Array.isArray(list)) {
    err(`data/anchors/${file}: expected array`);
    continue;
  }
  for (const a of list) {
    const ctx = `${file}#${a.id}`;
    if (!ID_PATTERN.test(a.id ?? '')) err(`${ctx}: id does not match contract pattern`);
    if (anchors.has(a.id)) err(`${ctx}: duplicate anchor id`);
    anchors.set(a.id, a);
    if (!KINDS.has(a.kind)) err(`${ctx}: invalid kind ${a.kind}`);
    if (a.id && a.kind && !a.id.startsWith(`${a.kind}:`)) err(`${ctx}: id prefix does not match kind ${a.kind}`);
    if (!a.name?.en) err(`${ctx}: missing name.en`);
    if (!BASIS.has(a.basis)) err(`${ctx}: invalid basis ${a.basis}`);
    if (a.region !== undefined && !regionIds.has(a.region)) err(`${ctx}: unknown region ${a.region}`);
    if (a.lon !== undefined && (typeof a.lon !== 'number' || a.lon < -180 || a.lon > 180)) err(`${ctx}: invalid lon`);
    if (a.lat !== undefined && (typeof a.lat !== 'number' || a.lat < -90 || a.lat > 90)) err(`${ctx}: invalid lat`);
    if ((a.lon === undefined) !== (a.lat === undefined)) err(`${ctx}: lon and lat must both be present or absent`);
    if (a.aliases !== undefined) {
      if (!Array.isArray(a.aliases)) err(`${ctx}: aliases must be array`);
      else {
        const seen = new Set();
        for (const al of a.aliases) {
          if (seen.has(al)) err(`${ctx}: duplicate alias "${al}"`);
          seen.add(al);
          if (al === a.name?.en || al === a.name?.zh) err(`${ctx}: alias "${al}" duplicates primary name`);
        }
      }
    }
    if (a.codes) {
      for (const [k, v] of Object.entries(a.codes)) {
        if (k === 'mrgid') {
          if (!Number.isInteger(v) || v < 1) err(`${ctx}: invalid mrgid ${v}`);
        } else if (CODE_PATTERNS[k]) {
          if (typeof v !== 'string' || !CODE_PATTERNS[k].test(v)) err(`${ctx}: invalid code ${k}=${v}`);
        } else {
          err(`${ctx}: unknown code key ${k}`);
        }
      }
    }
    if (a.kind === 'country' && a.country) countryCodes.add(a.country);
  }
}

// Cross-reference checks inside anchors
for (const a of anchors.values()) {
  if (a.country && !countryCodes.has(a.country)) err(`${a.id}: unknown country ${a.country}`);
  for (const c of a.countries ?? []) {
    if (!countryCodes.has(c)) err(`${a.id}: unknown country in countries[] ${c}`);
  }
  if (a.parent && !anchors.has(a.parent)) err(`${a.id}: unknown parent ${a.parent}`);
  for (const m of a.members ?? []) {
    if (!anchors.has(m)) err(`${a.id}: unknown member ${m}`);
  }
  if (a.replaced_by && !anchors.has(a.replaced_by)) err(`${a.id}: unknown replaced_by ${a.replaced_by}`);
  if (a.deprecated && !a.replaced_by && !a.note) err(`${a.id}: deprecated anchor should specify replaced_by or note`);
}

// 4. Validate sites
const sites = readJson('data/sites.json');
const siteIds = new Set();
for (const s of sites) {
  if (siteIds.has(s.id)) err(`duplicate site id: ${s.id}`);
  siteIds.add(s.id);
  if (!['origin', 'destination'].includes(s.role)) err(`site ${s.id}: invalid role ${s.role}`);
  if (!s.id.startsWith(`${s.role}:`)) err(`site ${s.id}: id prefix must match role`);
  if (!anchors.has(s.anchor)) err(`site ${s.id}: unknown anchor ${s.anchor}`);
  if (!s.name?.en || !s.name?.zh) err(`site ${s.id}: missing name.en or name.zh`);
}

// 5. Validate lanes
const MODES = new Set(['sea', 'air', 'rail', 'road', 'local']);
const CONF = new Set(['high', 'medium', 'low']);
const ROLES = new Set(['primary', 'alternate']);
const lanes = readJson('data/lanes.json');
const laneIds = new Set();
const pathIds = new Set();

for (const l of lanes) {
  if (laneIds.has(l.id)) err(`duplicate lane id: ${l.id}`);
  laneIds.add(l.id);
  if (!siteIds.has(l.origin)) err(`lane ${l.id}: unknown origin ${l.origin}`);
  if (!siteIds.has(l.destination)) err(`lane ${l.id}: unknown destination ${l.destination}`);
  if (l.upstream_country && !countryCodes.has(l.upstream_country)) err(`lane ${l.id}: unknown upstream_country ${l.upstream_country}`);
  const modeEntries = Object.entries(l.modes ?? {});
  if (!modeEntries.length) err(`lane ${l.id}: must define at least one mode`);
  for (const [mode, m] of modeEntries) {
    if (!MODES.has(mode)) err(`lane ${l.id}: invalid mode ${mode}`);
    if (!CONF.has(m.confidence)) err(`lane ${l.id}.${mode}: invalid confidence ${m.confidence}`);
    if (!Array.isArray(m.paths) || !m.paths.length) err(`lane ${l.id}.${mode}: paths must be non-empty array`);
    for (const p of m.paths ?? []) {
      if (pathIds.has(p.id)) err(`duplicate path id: ${p.id}`);
      pathIds.add(p.id);
      if (!ROLES.has(p.role)) err(`path ${p.id}: invalid role ${p.role}`);
      if (!Array.isArray(p.anchors) || p.anchors.length < 2) err(`path ${p.id}: needs at least 2 anchors`);
      for (const aid of p.anchors ?? []) {
        if (!anchors.has(aid)) err(`path ${p.id}: unknown anchor ${aid}`);
      }
    }
  }
}

// 6. Validate optional matching keywords
const keywords = readJson('matching/keywords.json');
for (let i = 0; i < keywords.length; i++) {
  const k = keywords[i];
  if (!Array.isArray(k.anchors) || !k.anchors.length) err(`matching/keywords.json[${i}]: empty anchors`);
  for (const aid of k.anchors ?? []) {
    if (!anchors.has(aid)) err(`matching/keywords.json[${i}]: unknown anchor ${aid}`);
  }
}

if (errors.length) {
  console.error(`Validation failed with ${errors.length} error(s):`);
  for (const e of errors) console.error('  -', e);
  process.exit(1);
}

console.log(`Validation passed: ${anchors.size} anchors, ${regions.length} regions, ${sites.length} sites, ${lanes.length} lanes (${pathIds.size} paths), ${keywords.length} keyword rules.`);
