import Ajv2020 from 'ajv/dist/2020.js';
import { catalogKinds, fieldPaths, readJson, rules } from './build-catalog.mjs';

const radians = Math.PI / 180;
const earthRadiusKm = 6371.0088;
const wrap = degrees => ((degrees + 180) % 360 + 360) % 360 - 180;

function closestOnRing(ring, lon, lat, tolerance) {
  let inside = false;
  let near = false;
  const cosLat = Math.cos(lat * radians);
  for (let i = 1; i < ring.length; i++) {
    const [ax, ay] = ring[i - 1];
    const [bx, by] = ring[i];
    if ((ay > lat) !== (by > lat) && lon < (bx - ax) * (lat - ay) / (by - ay) + ax) inside = !inside;
    if (near || Math.min(ay, by) - tolerance > lat || Math.max(ay, by) + tolerance < lat) continue;
    // Local tangent-plane distance. Unwrapped longitudes handle segments across ±180°.
    const x = (ax - lon) * cosLat;
    const y = ay - lat;
    const dx = (bx - ax) * cosLat;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, -(x * dx + y * dy) / (dx * dx + dy * dy || 1)));
    near = Math.hypot(x + t * dx, y + t * dy) <= tolerance;
  }
  return { inside, near };
}

function countryPolygons(boundaries) {
  const countries = new Map();
  for (const { geometry, properties } of boundaries.features) {
    const country = properties['ISO3166-1-Alpha-2'];
    if (!geometry) continue;

    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
    if (!countries.has(country)) countries.set(country, []);
    for (const polygon of polygons) {
      const ref = polygon[0][0][0];
      const rings = polygon.map(ring => ring.map(([lon, lat]) => [ref + wrap(lon - ref), lat]));
      const lats = rings[0].map(point => point[1]);
      countries.get(country).push({ ref, rings, minLat: Math.min(...lats), maxLat: Math.max(...lats) });
    }
  }
  return countries;
}

function nearCountry(polygons, lon, lat) {
  const tolerance = rules.quality.countryBoundaryToleranceKm / earthRadiusKm / radians;
  return polygons.some(({ ref, rings, minLat, maxLat }) => {
    if (lat < minLat - tolerance || lat > maxLat + tolerance) return false;
    const x = ref + wrap(lon - ref);
    const [outer, ...holes] = rings;
    const exterior = closestOnRing(outer, x, lat, tolerance);
    if (exterior.near) return true;
    if (!exterior.inside) return false;
    return holes.every(hole => {
      const interior = closestOnRing(hole, x, lat, tolerance);
      return !interior.inside || interior.near;
    });
  });
}

function closePairs(records) {
  const points = records.filter(record => Number.isFinite(record.lat) && Number.isFinite(record.lon));
  points.sort((a, b) => a.lat - b.lat || a.lon - b.lon);
  const threshold = rules.quality.nearDuplicateKm;
  const maxLatDelta = threshold / earthRadiusKm / radians;
  const pairs = [];
  for (const [i, a] of points.entries()) {
    for (let j = i + 1; j < points.length; j++) {
      const b = points[j];
      if (b.lat - a.lat > maxLatDelta) break;
      const h = Math.sin((b.lat - a.lat) * radians / 2) ** 2
        + Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(wrap(b.lon - a.lon) * radians / 2) ** 2;
      const distanceKm = 2 * earthRadiusKm * Math.asin(Math.sqrt(Math.min(1, h)));
      if (distanceKm <= threshold) pairs.push({ ids: [a.id, b.id].sort(), distanceKm: +distanceKm.toFixed(3) });
    }
  }
  return pairs;
}

export function validateCatalog(catalog, boundaries) {
  const ajv = new Ajv2020({ allErrors: true });
  const countries = countryPolygons(boundaries);
  const ids = new Set();
  const errors = [];
  const quality = { thresholds: rules.quality, sourceCodeCorrections: catalog.ports.corrections,
    searouteRepeatedCodes: [...catalog.ports.repeated].sort() };
  for (const kind of catalogKinds) {
    const singular = kind.slice(0, -1);
    const validate = ajv.compile(readJson(`schema/catalog-${singular}.schema.json`));
    const { records } = catalog[kind];
    const missingCoordinates = [];
    const missingByCountry = new Map();
    const missingBoundaries = [];
    const outsideCountry = [];
    const legacyCodes = [];
    let translated = 0;
    let routableCount = 0;
    const manual = new Map(readJson(`data/anchors/${kind}.json`)
      .filter(record => record.kind === singular).map(record => [record.id, record]));
    const mandatoryIds = new Set(manual.keys());
    const byId = new Map(records.map(record => [record.id, record]));
    for (const entry of records) {
      if (!validate(entry)) {
        errors.push(`${entry.id}: ${ajv.errorsText(validate.errors)}`);
        continue;
      }
      const { id, codes, country, lon, lat, name, provenance } = entry;
      if (ids.has(id)) errors.push(`Duplicate catalog ID: ${id}`);
      ids.add(id);
      mandatoryIds.delete(id);
      const anchor = manual.get(id);
      if (anchor) {
        for (const path of fieldPaths(anchor)) {
          const keys = path.slice(1).split('/').map(key => key.replaceAll('~1', '/').replaceAll('~0', '~'));
          const getValue = value => keys.reduce((value, key) => value?.[key], value);
          if (JSON.stringify(getValue(anchor)) !== JSON.stringify(getValue(entry)) || !provenance[path]?.curated) {
            errors.push(`${id}: curated field ${path} was not preserved`);
          }
        }
      }
      const expectedId = kind === 'ports' ? `port:${codes.unlocode}`
        : codes.iata ? `airport:${codes.iata}` : `airport:ICAO-${codes.icao}`;
      const redirect = entry.deprecated && entry.replaced_by === expectedId && byId.has(expectedId);
      if (expectedId !== id && !redirect) errors.push(`${id}: ID does not match codes`);
      if (kind === 'ports' && !codes.unlocode.startsWith(country)) errors.push(`${id}: country does not match UN/LOCODE`);
      if (kind === 'ports' && Object.hasOwn(rules.port.legacySourceCodes, codes.unlocode)) {
        legacyCodes.push({ id, reason: rules.port.legacySourceCodes[codes.unlocode] });
      }
      if (fieldPaths(entry).join('\n') !== Object.keys(provenance).sort().join('\n')) {
        errors.push(`${id}: provenance paths do not match fields`);
      }
      if ((lon === null) !== (lat === null)) errors.push(`${id}: both coordinates must be present or null`);
      else if (lon === null) {
        missingCoordinates.push(id);
        missingByCountry.set(country, (missingByCountry.get(country) ?? 0) + 1);
      } else if (!countries.has(country)) missingBoundaries.push({ id, country });
      else if (!nearCountry(countries.get(country), lon, lat)) outsideCountry.push({ id, country, lon, lat });
      if (kind === 'ports') {
        const expectedRoutable = rules.port.routableRequiresCoordinates ? lon !== null && lat !== null : true;
        if (entry.routable !== expectedRoutable) errors.push(`${id}: routable=${entry.routable} does not match coordinates`);
        if (entry.routable) routableCount++;
      }
      if (name.zh) translated++;
    }
    if (kind === 'ports') {
      for (const id of catalog.ports.officialIds) {
        if (!byId.get(id)?.functions.includes(rules.port.functionCode)) errors.push(`Missing UNECE port: ${id}`);
      }
    }
    for (const id of mandatoryIds) errors.push(`Missing curated anchor: ${id}`);
    quality[kind] = {
      records: records.length,
      ...(kind === 'ports' ? {
        routable: routableCount,
        nonRoutable: records.length - routableCount,
        missingCoordinatesByCountryTop20: [...missingByCountry.entries()]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .slice(0, 20)
          .map(([country, count]) => ({ country, count })),
      } : {}),
      chineseNames: translated,
      chineseNameCoverage: +(100 * translated / records.length).toFixed(2),
      missingCoordinates, missingBoundaries, outsideCountry, legacyCodes, nearDuplicates: closePairs(records),
    };
  }
  return { errors, quality };
}
