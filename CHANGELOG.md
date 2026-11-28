# Changelog

All notable changes to `supply-network-reference` will be documented in this file.

## [1.0.0] - 2026-11-28

### Added
- Initial canonical release independent of legacy radar IDs.
- 532 geographic anchors across 8 domain files (`data/anchors/*.json`), keyed by ISO 3166-1, ISO 3166-2, UN/LOCODE, IATA/ICAO, and Marine Regions MRGID where applicable.
- 13 geographic corridor regions (`data/regions.json`).
- 32 supply endpoints (`data/sites.json`: 3 origins, 29 destinations) and 87 multi-modal lanes (`data/lanes.json`).
- Optional keyword matching layer (`matching/keywords.json`) cleanly separated from core reference data.
- JSON Schemas (`schema/*.schema.json`), including the updated `event.schema.json` contract.
- Zero-dependency validator (`scripts/validate.mjs`), dist builder (`scripts/build.mjs`), and GitHub Actions CI/Release workflows.
