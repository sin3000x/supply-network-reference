# Changelog

All notable changes to `supply-network-reference` will be documented in this file.

## [1.1.0] - 2026-11-29

- 清洗 35 个锚点的中英文主名，保留既有 ID、历史检索名与业务说明，增加双语标点门禁和四个精确例外。
- 新增 17 个参考锚点、9 组城市港口映射、6,556 个公开代码的中文名、13 组 MARNET 通道绑定、空域 FIR、83 条陆铁走廊及简化世界边界。新增 Schema 与跨文件引用校验。
- Release 分为 core（核心数据与港口组）、topology（拓扑、翻译与边界）及 geo-raw（六个上游原始文件及来源清单）。原始快照按提交号及 SHA-256 锁定。
- `scripts/fetch.sh v1.1.0 <目标目录> --packs core,topology,geo-raw` 可组合拉取；默认同步 core，保留 v1.0.0 下载方式。

## [1.0.0] - 2026-11-28

### Added
- Initial canonical release independent of legacy radar IDs.
- 532 geographic anchors across 8 domain files (`data/anchors/*.json`), keyed by ISO 3166-1, ISO 3166-2, UN/LOCODE, IATA/ICAO, and Marine Regions MRGID where applicable.
- 13 geographic corridor regions (`data/regions.json`).
- 32 supply endpoints (`data/sites.json`: 3 origins, 29 destinations) and 87 multi-modal lanes (`data/lanes.json`).
- Optional keyword matching layer (`matching/keywords.json`) cleanly separated from core reference data.
- JSON Schemas (`schema/*.schema.json`), including the updated `event.schema.json` contract.
- Zero-dependency validator (`scripts/validate.mjs`), dist builder (`scripts/build.mjs`), and GitHub Actions CI/Release workflows.
