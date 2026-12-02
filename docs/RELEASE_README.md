# supply-network-reference 数据包使用说明

本文件随 Release 数据包一并发布，面向**直接解压 Release 产物**的下游使用方。

- 当前版本的精确记录数与文件 SHA-256 校验值见同目录下的 `manifest.json`。
- 版本变更历史见 `CHANGELOG.md`。
- 完整许可条款与第三方数据署名见 `LICENSE` 与 `NOTICE`。

---

## 解压后目录结构

以下是 `supply-network-reference-<tag>-all.zip` 解压后的完整目录树；各文件右侧标注了其所属的独立分包（`[core]`、`[topology]`、`[catalog-ports]`、`[catalog-airports]`、`[geo-raw]`、`[all.zip 附带]`）：

```text
supply-network-reference-<tag>/
├── README.md                          # [core] 本说明文件（解压包目录结构与字段字典）
├── CHANGELOG.md                       # [core] 版本变更日志
├── LICENSE                            # [core] 多组件许可声明（MIT / CC BY 4.0 / AGPL-3.0）
├── NOTICE                             # [core] 第三方数据集版权与署名声明
├── manifest.json                      # [core] 全局构建清单（版本、统计 counts、全量文件 bytes 与 sha256）
├── catalog-quality.json               # [all.zip 附带] 全量港口/机场目录质量与异常统计报告
├── catalog-diff.json                  # [all.zip 附带] 相对上一版本的目录变更差异报告
│
├── anchors.json                       # [core] 核心人工校准地理锚点列表
├── regions.json                       # [core] 地理走廊大区列表
├── sites.json                         # [core] 供应网络起运/目的端点列表
├── lanes.json                         # [core] 起运→目的多式联运线路与计算后的 anchor_exposure
├── watchlist.json                     # [core] 按锚点汇总的线路暴露度清单（JSON）
├── watchlist.csv                      # [core] 按锚点汇总的线路暴露度清单（CSV）
├── port-groups.json                   # [core] 城市锚点 → 港口锚点列表映射
│
├── schema/                            # [core] 16 个 JSON Schema (Draft 2020-12) 契约定义
│   ├── air-freighter-links.schema.json
│   ├── anchor.schema.json
│   ├── catalog-airport.schema.json
│   ├── catalog-port.schema.json
│   ├── chokepoint-bindings.schema.json
│   ├── countries-geo.schema.json
│   ├── event.schema.json              # 外部风险事件标准输出格式（供下游风险雷达对齐）
│   ├── keywords.schema.json           # 关键词规则契约（规则文件见源码仓 matching/keywords.json）
│   ├── land-corridors.schema.json
│   ├── lane.schema.json
│   ├── port-groups.schema.json
│   ├── region.schema.json
│   ├── site.schema.json
│   ├── transfer-hubs.schema.json
│   ├── upstream-datasets.schema.json
│   └── zh-names.schema.json
│
├── catalog-ports/                     # [catalog-ports] 全球港口全量标准目录
│   ├── records.json                   # 全量港口记录（按 id 排序）
│   ├── records.csv                    # 全量港口记录（CSV 扁平格式）
│   ├── by-code.json                   # UN/LOCODE → 港口 ID 数组索引
│   ├── by-routable.json               # 按 routable (true/false) 分组的港口 ID 索引
│   ├── schema.json                    # 港口目录单条记录 Schema（同 schema/catalog-port.schema.json）
│   ├── rules.json                     # 目录生成、分级与 routable 判定规则
│   ├── sources.json                   # 本目录使用的上游数据集元信息
│   ├── manifest.json                  # 分包清单（version, pack, count, files）
│   ├── LICENSE                        # 分包内附带的许可声明
│   └── NOTICE                         # 分包内附带的第三方署名
│
├── catalog-airports/                  # [catalog-airports] 全球大中型定期航班机场目录
│   ├── records.json                   # 全量机场记录（按 id 排序）
│   ├── records.csv                    # 全量机场记录（CSV 扁平格式）
│   ├── by-code.json                   # IATA / ICAO → 机场 ID 数组索引
│   ├── schema.json                    # 机场目录单条记录 Schema（同 schema/catalog-airport.schema.json）
│   ├── rules.json                     # 目录生成与筛选规则
│   ├── sources.json                   # 本目录使用的上游数据集元信息
│   ├── manifest.json                  # 分包清单（version, pack, count, files）
│   ├── LICENSE                        # 分包内附带的许可声明
│   └── NOTICE                         # 分包内附带的第三方署名
│
├── topology/                          # [topology] 运输拓扑与路由辅助层
│   ├── chokepoint-bindings.json       # 海运咽喉 MARNET 通道与空域 FIR 绑定及绕行系数
│   ├── land-corridors.json            # 陆路/铁路/内河走廊节点与有向/双向边
│   ├── transfer-hubs.json             # 海运中转枢纽分级、海空联运配对与咽喉侧别
│   └── air-freighter-links.json       # 定期航线之外的补充全货机无向航线
│
├── i18n/
│   └── zh-names.json                  # [topology] IATA / UN/LOCODE 中文主名与别名索引
│
├── geo/
│   └── countries.geojson              # [topology] 全球简化国家/地区边界（GeoJSON FeatureCollection）
│
├── raw/                               # [geo-raw] 许可明确、可随 Release 分发的原始地理底图
│   ├── airports.csv                   # OurAirports 原始机场表
│   ├── fir_boundaries.geojson         # VATSIM / vatspy 全球 FIR 空域边界
│   └── ne_10m_roads.geojson           # Natural Earth 10m 全球公路网
│
└── sources/
    └── upstream-datasets.json         # [geo-raw] 上游数据集 URL、镜像、许可、dataAsOf 与 SHA-256
```

> 注：若仅下载了单个分包（如 `core.tar.gz`），解压后仅包含标注为 `[core]` 的文件与目录；`v1.0` 兼容包（`supply-network-reference-<tag>.tar.gz` / `.zip`）内容与 `core` 相同。

---

## 通用约定

1. **ID 契约（`<kind>:<code-or-slug>`）**：ID 一经发布只增不删，15 种 `kind` 及编码标准如下：
   - `country:<ISO 3166-1 alpha-2>`（如 `country:CN`）
   - `city:<UN/LOCODE|slug>`（如 `city:CNSNZ`、`city:jerusalem`）
   - `port:<UN/LOCODE>`（如 `port:CNYTN`）
   - `terminal:<父港口 UN/LOCODE>-<码头代码>`（如 `terminal:HKHKG-HIT`）
   - `airport:<IATA|ICAO-XXXX>`（如 `airport:SZX`）
   - `airport-group:<slug>`（如 `airport-group:us-cargo-hubs`）
   - `rail-terminal:<UN/LOCODE>`（如 `rail-terminal:DEDUI`）
   - `border-crossing:<UN/LOCODE|slug>`（如 `border-crossing:CNAKL`）
   - `chokepoint:<slug>` / `sea:<slug>`（如 `chokepoint:strait-of-hormuz`、`sea:red-sea`）
   - `subdivision:<ISO 3166-2>`（如 `subdivision:JP-47`）
   - `corridor:<slug>` / `airspace:<slug>` / `area:<slug>` / `facility:<slug>`
2. **可信度标记（`basis`）**：
   - `verified`：已对照真实业务/口岸数据或权威官方编码库核实；
   - `reference`：基于公开常识推断的参考数据。
3. **废弃机制**：已停用或合并的 ID 会保留记录并标记 `deprecated: true`，同时通过 `replaced_by` 指向替代 ID。
4. **字段级溯源（`provenance`）**：`catalog-ports` 与 `catalog-airports` 中每条记录均附带 `provenance` 对象，键为 JSON Pointer（如 `"/name/zh"`、`"/lon"`），值为 `{ "source": "<来源标识>", "curated": <boolean>, "verifiedAt": "<YYYY-MM-DD>" | null }`。
5. **CSV 编码约定**：`records.csv` 与 `watchlist.csv` 采用标准 RFC 4180 CSV（UTF-8）；空值（`null` 或缺失可选字段）输出为空字符串，数组或嵌套对象字段（如 `functions`、`roles`、`chokepointSide`、`aliases`、`provenance`）序列化为 JSON 字符串。

---

## 逐文件字段字典

### 1. `catalog-ports/`（全球港口全量目录）

#### `records.json` / `records.csv`

| 字段（JSON / CSV 列名） | 类型 | 必填 | 含义说明 |
|---|---|---|---|
| `id` | `string` | 是 | 港口唯一 ID，格式 `port:<UN/LOCODE>`（含 4 个历史 searoute 保留码：`port:AUTR0`、`port:CLLV0`、`port:CLPX0`、`port:LYDN0`） |
| `kind` | `string` | 是 | 固定为 `"port"`（仅 JSON 含此列） |
| `codes.unlocode` / `unlocode` | `string` | 是 | 5 位 UN/LOCODE 代码（2 位国家码 + 3 位地点码） |
| `name.en` / `name_en`（CSV 为 `name.en`） | `string` | 是 | 英文主名 |
| `name.zh` / `name_zh`（CSV 为 `name.zh`） | `string \| null` | 是 | 中文主名；未匹配到中文名时为 `null` |
| `country` | `string` | 是 | ISO 3166-1 alpha-2 两位国家/地区代码 |
| `lon` | `number \| null` | 是 | 经度（`-180` ~ `180`）；无有效坐标时为 `null` |
| `lat` | `number \| null` | 是 | 纬度（`-90` ~ `90`）；无有效坐标时为 `null` |
| `isMajor` | `boolean` | 是 | 是否为核心重要港口（位于人工核心锚点或满足主要枢纽规则） |
| `isHub` | `boolean` | 是 | 是否为海运中转枢纽港口 |
| `routable` | `boolean` | 是 | **是否可用于路径路由计算**。缺少有效坐标的记录标记为 `false`，**不可用于路由计算**，仅用于 UN/LOCODE 编码与名称检索 |
| `subdivision` | `string \| null` | 是 | UN/LOCODE 行政区划代码（1~3 位字母数字），未知为 `null` |
| `functions` | `string[]` | 是 | UN/LOCODE 官方功能码数组（如 `"1"` 海港、`"2"` 铁路站、`"3"` 公路端、`"4"` 机场、`"5"` 邮政、`"6"` 多式联运、`"7"` 固定装置、`"8"` 内河港、`"B"` 边境口岸、`"0"` 未知）；无法从快照获取时为 `[]` |
| `status` | `string \| null` | 是 | UN/LOCODE 官方状态码（2 位大写字母，如 `AA`、`AI`、`RL` 等），未知为 `null` |
| `portTier` | `1 \| 2 \| 3` | 是 | 港口等级：`1` 级枢纽、`2` 级干线港、`3` 级普通港 |
| `roles` | `string[]` | 是 | 港口在应急/路由中的角色标签（如 `transshipment`、`gateway` 等），无则为空数组 `[]` |
| `chokepointSide` | `object` | 是 | 相对关键海峡咽喉的方位映射，键为 `chokepoint:<slug>`，值为 `"inside"` 或 `"outside"`（无则 `{}`） |
| `provenance` | `object` | 是 | 字段级来源溯源映射（JSON Pointer → `{ source, curated, verifiedAt }`） |
| `basis` | `"verified" \| "reference"` | 否 | 仅人工校准锚点附带，标识来源可信度 |
| `aliases` | `string[]` | 否 | 别名、缩写或历史检索名称列表 |
| `notes` / `note` | `string` | 否 | 补充说明（推荐 `notes`，兼容旧字段 `note`） |
| `region` | `string` | 否 | 所属地理走廊大区 ID（对应 `regions.json`） |
| `parent` | `string` | 否 | 父级锚点 ID |
| `deprecated` | `boolean` | 否 | 是否已废弃（`true` 表示停用） |
| `replaced_by` | `string` | 否 | 废弃后的替代锚点 ID |

#### `by-code.json` 与 `by-routable.json`
- `by-code.json`：`{ "unlocode": { "<CODE>": ["port:<CODE>", ...] } }`，按 UN/LOCODE 反查港口 ID 数组。
- `by-routable.json`：`{ "true": ["port:...", ...], "false": ["port:...", ...] }`，按是否可路由分组列出全部港口 ID。

---

### 2. `catalog-airports/`（全球机场全量目录）

#### `records.json` / `records.csv`

| 字段（JSON / CSV 列名） | 类型 | 必填 | 含义说明 |
|---|---|---|---|
| `id` | `string` | 是 | 机场唯一 ID，格式 `airport:<IATA>` 或 `airport:ICAO-<ICAO>` |
| `kind` | `string` | 是 | 固定为 `"airport"`（仅 JSON 含此列） |
| `codes.iata` / `iata` | `string \| null` | 是 | 3 位 IATA 代码 |
| `codes.icao` / `icao` | `string \| null` | 是 | 4 位 ICAO 代码 |
| `name.en` / `name.en` | `string` | 是 | 英文主名 |
| `name.zh` / `name.zh` | `string \| null` | 是 | 中文主名 |
| `country` | `string` | 是 | ISO 3166-1 alpha-2 国家/地区代码 |
| `lon` | `number` | 是 | 经度（`-180` ~ `180`） |
| `lat` | `number` | 是 | 纬度（`-90` ~ `90`） |
| `isMajor` | `boolean` | 是 | 是否为核心重要机场 |
| `isHub` | `boolean` | 是 | 是否为航空枢纽 |
| `municipality` | `string \| null` | 是 | 所在城市/自治市名称 |
| `sizeClass` | `string \| null` | 是 | 机场规模分类：`large_airport`、`medium_airport`、`small_airport`、`heliport`、`seaplane_base`、`balloonport`、`closed`、`other` 或 `null` |
| `scheduledService` | `boolean \| null` | 是 | 是否有定期商业航班 |
| `routeCount` | `integer` | 是 | 与已收录机场之间的不同直连目的地数量（双向去重并计入货机干线） |
| `cargoHub` | `boolean` | 是 | 是否为货运枢纽机场 |
| `provenance` | `object` | 是 | 字段级来源溯源映射 |
| `basis` / `aliases` / `notes` / `note` / `region` / `parent` / `deprecated` / `replaced_by` | 同港口目录 | 否 | 仅人工校准机场锚点附带的可选字段 |

#### `by-code.json`
- 结构：`{ "iata": { "<IATA>": ["airport:...", ...] }, "icao": { "<ICAO>": ["airport:...", ...] } }`。

---

### 3. `anchors.json`（核心地理锚点）

顶层为对象数组，每条记录字段如下：

| 字段 | 类型 | 必填 | 含义说明 |
|---|---|---|---|
| `id` | `string` | 是 | 规范锚点 ID（`<kind>:<code-or-slug>`） |
| `kind` | `string` | 是 | 15 种类别之一：`country`、`city`、`port`、`terminal`、`airport`、`airport-group`、`rail-terminal`、`border-crossing`、`corridor`、`chokepoint`、`sea`、`airspace`、`area`、`subdivision`、`facility` |
| `name` | `object` | 是 | `{ "en": string, "zh"?: string }`，地理或设施主名（不含括号注释，仅 4 个法定例外） |
| `basis` | `"verified" \| "reference"` | 是 | 来源可信度 |
| `subtype` | `string` | 否 | 细分类型（如设施/区域子类别） |
| `aliases` | `string[]` | 否 | 别名、缩写、另一译名或历史检索名 |
| `country` | `string` | 否 | 所属单一国家 ISO 3166-1 alpha-2 代码 |
| `countries` | `string[]` | 否 | 跨国实体（如海峡、走廊）涉及的国家代码列表 |
| `region` | `string` | 否 | 所属走廊大区 ID（对应 `regions.json`） |
| `lon` / `lat` | `number` | 否 | 经纬度坐标（需成对出现） |
| `codes` | `object` | 否 | 国际标准编码集合，可选键：`iso3166_alpha2`、`iso3166_alpha3`、`iso3166_numeric`、`iso3166_2`、`m49_subregion`、`unlocode`、`iata`、`icao`、`mrgid`（Marine Regions 整数 ID）、`wikidata`（`Q...`） |
| `parent` | `string` | 否 | 父级锚点 ID（如 `terminal:*` 指向 `port:*`） |
| `members` | `string[]` | 否 | 成员锚点 ID 列表（如 `airport-group:*` 下的 `airport:*`） |
| `capital` | `boolean` | 否 | 城市是否为首都 |
| `verified_at` | `string` | 否 | 人工核验日期（`YYYY-MM-DD`） |
| `deprecated` | `boolean` | 否 | 是否已废弃 |
| `replaced_by` | `string` | 否 | 替代锚点 ID |
| `notes` / `note` | `string` | 否 | 转运、绕行、口径等补充说明 |

---

### 4. `regions.json`（地理走廊大区）

| 字段 | 类型 | 必填 | 含义说明 |
|---|---|---|---|
| `id` | `string` | 是 | 大区 slug ID（如 `middle-east`、`europe`） |
| `name` | `object` | 是 | `{ "en": string, "zh": string }` |
| `lon` / `lat` | `number` | 是 | 大区代表中心点经纬度 |
| `order` | `integer` | 是 | 展示排序序号（从 `1` 开始且唯一） |
| `aliases` | `string[]` | 否 | 大区别名列表 |

---

### 5. `sites.json`（供应网络起运/目的端点）

| 字段 | 类型 | 必填 | 含义说明 |
|---|---|---|---|
| `id` | `string` | 是 | 端点 ID，格式 `origin:<CODE>` 或 `destination:<CODE>` |
| `role` | `"origin" \| "destination"` | 是 | 端点角色（起运地 / 目的地） |
| `anchor` | `string` | 是 | 关联的核心锚点 ID（对应 `anchors.json`） |
| `name` | `object` | 是 | `{ "en": string, "zh": string }` |
| `granularity` | `string` | 是 | 端点粒度：`city`、`facility`、`warehouse`、`country` |
| `note` | `string` | 否 | 端点补充说明 |

---

### 6. `lanes.json`（供应链线路与锚点暴露度）

| 字段 | 类型 | 必填 | 含义说明 |
|---|---|---|---|
| `id` | `string` | 是 | 线路 ID，格式 `<ORIGIN_UNLOCODE>-<DEST_UNLOCODE>` |
| `origin` | `string` | 是 | 起运端点 ID（对应 `sites.json`） |
| `destination` | `string` | 是 | 目的端点 ID（对应 `sites.json`） |
| `basis` | `"verified" \| "reference"` | 是 | 区分真实核实业务线路（`verified`）与参考推演线路（`reference`） |
| `upstream_country` | `string` | 否 | 上游来源国 ISO 3166-1 alpha-2 代码 |
| `modes` | `object` | 是 | 按运输方式分组的路由定义，键为 `sea`、`air`、`rail`、`road` 或 `local` |
| `modes.<mode>.confidence` | `"high" \| "medium" \| "low"` | 是 | 该运输方式路径数据的置信度 |
| `modes.<mode>.paths` | `object[]` | 是 | 候选路径列表，每条含 `id`（路径 ID）、`role`（`"primary"` 主路径 / `"alternate"` 备选路径）、`anchors`（有序经过的锚点 ID 数组，至少 2 个） |
| `modes.<mode>.anchor_exposure` | `object` | 构建生成 | 锚点暴露度字典（`{ "<anchor_id>": "<level>" }`），由构建脚本自动计算：<br>- `must`：该模式下**所有**候选路径均必经；<br>- `main`：所有 `primary` 主路径均经过（但存在绕行 `alternate` 路径）；<br>- `shared`：部分 `primary` 主路径经过；<br>- `alt_only`：仅在 `alternate` 备选路径中出现 |

---

### 7. `watchlist.json` & `watchlist.csv`（按锚点汇总的暴露度清单）

由 `lanes.json` 聚合生成，用于快速反查任意锚点中断波及的线路范围：

| JSON 字段 | CSV 列名 | 类型 | 含义说明 |
|---|---|---|---|
| `anchor_id` | `anchor_id` | `string` | 锚点 ID |
| `kind` | `kind` | `string` | 锚点类别 |
| `name` | `name_en`, `name_zh` | `object` / `string` | 中英文名称 |
| `country` | `country` | `string \| null` | 所属国家代码 |
| `region` | `region` | `string \| null` | 所属大区 ID |
| `basis` | `basis` | `"verified" \| "reference"` | 锚点可信度 |
| `tier` | `tier` | `"core" \| "secondary"` | 关键层级：只要存在任意 `must > 0` 或 `main > 0` 暴露即判定为 `core`，否则为 `secondary` |
| `modes` | `modes` | `string[]` / `|` 分隔 | 涉及的运输方式列表 |
| `lane_count` | `lane_count` | `integer` | 波及的独立线路总数 |
| `lane_mode_exposure` | `must`, `main`, `shared`, `alt_only` | `object` / `integer` | 各暴露等级对应的 `(lane, mode)` 组合计数 |
| `origins` | `origins` | `string[]` / `|` 分隔名称 | 受影响的起运端点列表（CSV 中已展开为起运地英文名） |
| `destination_count` | `destination_count` | `integer` | 受影响的目的端点去重计数 |
| `critical_lanes` | — | `string[]` | 处于 `must` 或 `main` 暴露等级的关键线路 ID 列表（仅 JSON） |

---

### 8. `port-groups.json`（城市-港口映射）

JSON 对象：键为城市锚点 ID（`city:<UN/LOCODE>`），值为该城市对应的港口锚点 ID 数组（`port:<UN/LOCODE>[]`）。

---

### 9. `topology/`（运输拓扑层）

#### `topology/chokepoint-bindings.json`
| 字段 | 类型 | 含义说明 |
|---|---|---|
| `marnetPassage` | `object` | `chokepoint:<slug>` → 上游 MARNET 海运通道名称（`passage`）映射 |
| `coupledPassages` | `object` | `chokepoint:<slug>` → 联动受阻的其他 `chokepoint:<slug>[]` 列表 |
| `airspaces` | `object` | `airspace:<slug>` → 空域定义，含 `firs`（4 位 ICAO FIR 代码数组）、`detourFactor`（`>= 1` 的绕行里程系数，初值为启发式占位值）、`boxes`（可选经纬度包围盒数组 `minLon`/`maxLon`/`minLat`/`maxLat`） |
| `defaultClosedAirspaces` | `string[]` | 默认关闭的 `airspace:<slug>` 列表 |

#### `topology/land-corridors.json`
- `nodes[]`：走廊端点/中途节点，字段：`id`、`type`、`codeStandard`、`code`（可选）、`refId`（可选，指向核心锚点）、`legacyIds`（可选）、`aliases`（可选）、`name_zh`、`name_en`、`country`、`lon`、`lat`。
- `corridors[]`：走廊边，字段：`id`、`from`、`to`（优先指向核心锚点 ID，其余引用本文件 `nodes[].id`）、`mode`（`"road" | "rail" | "sea"`）、`corridor`（走廊名称/标识）、`bidirectional`（是否双向）、`viaCoords`（可选，按行进顺序排列的 `[lon, lat]` 途经点数组）。

#### `topology/transfer-hubs.json`
| 字段 | 类型 | 含义说明 |
|---|---|---|
| `basis` / `notes` | `string` | 整体可信度与来源说明 |
| `ports[]` | `object[]` | 海运中转港列表：`port`（`port:<UN/LOCODE>`）、`region`、`roles`（地理角色标签数组）、`portTier`（可选，`1 \| 2`） |
| `seaAirRoutingMaxKm` | `number` | 现行路由器的海空联运距离门槛（公里） |
| `seaAirHubs[]` | `object[]` | 海空联运配对：`airport`（`airport:<IATA>`）、`ports`（按优先级排序的港口 ID 数组）、`maxDistanceKm`（全组大圆距离上限）、`notes`（可选） |
| `chokepoints.<id>` | `object` | 咽喉两侧港口划分：`insideBasin` / `outsideBasin`（两侧海域描述）、`insidePorts` / `outsidePorts`（对应港口 ID 列表）、`basis`、`notes` |

#### `topology/air-freighter-links.json`
- 二维数组 `[[IATA1, IATA2], ...]`，每项为定期航线快照之外的一条无向全货机补充航线。

---

### 10. `i18n/zh-names.json` 与 `geo/countries.geojson`

- **`i18n/zh-names.json`**：键为 3 位 IATA 或 5 位 UN/LOCODE 代码，值为 `{ "name": "<中文主名>", "aliases": ["<别名>", ...] }`。
- **`geo/countries.geojson`**：标准 GeoJSON `FeatureCollection`，每个 Feature 的 `properties` 必含 `name`、`ISO3166-1-Alpha-2`、`ISO3166-1-Alpha-3`（保留源文件中的空几何 `geometry: null` 与特殊地区代码）。

---

### 11. `raw/` 与 `sources/upstream-datasets.json`

- `raw/` 包含 3 个许可明确且随 Release 分发的原始地理底图：`airports.csv`（OurAirports）、`fir_boundaries.geojson`（VATSIM FIR）、`ne_10m_roads.geojson`（Natural Earth 10m 公路网）。
- `sources/upstream-datasets.json` 为上游清单数组，每项含：`name`、`url`、`mirrors`（镜像 URL 列表）、`license`、`licenseSource`、`purpose`、`dataAsOf`（仅 `airline_routes.json` 必含，上游固定提交 UTC 日期）、`publishRaw`（是否随 `geo-raw` 分发）、`sha256`。

---

### 12. 清单、报告与 Schema 文件

- **`manifest.json`**：全局构建清单，含 `name`、`version`、`counts`（各核心数据集与拓扑计数）、`files`（每个发布文件的 `bytes` 与 `sha256`）及 `catalogPacks`（目录分包归档名与记录数）。
- **`catalog-quality.json`**：目录质量报告，含 `thresholds`（校验阈值）、`sourceCodeCorrections`、`searouteRepeatedCodes`、`ports`（`routable`/`nonRoutable` 统计、缺坐标前 20 国家、边界容差、近重复点、中文覆盖率）与 `airports` 质量统计。
- **`catalog-diff.json`**：版本差异报告，含 `previous`（基准版本号）、`version`（当前版本号）、`ports` 与 `airports` 的增删改明细。
- **`schema/*.schema.json`**：16 个 JSON Schema (Draft 2020-12) 文件，可用于本地反序列化校验。

---

## 快速读取示例

### Python

```python
import json
from pathlib import Path

ROOT = Path(".")  # 解压后的目录

manifest = json.loads((ROOT / "manifest.json").read_text("utf-8"))
print("Version:", manifest["version"], "Counts:", manifest["counts"])

# 1. 读取可路由港口
ports = json.loads((ROOT / "catalog-ports/records.json").read_text("utf-8"))
routable_ports = [p for p in ports if p["routable"]]

# 2. 按 UN/LOCODE 查找港口
by_code = json.loads((ROOT / "catalog-ports/by-code.json").read_text("utf-8"))
yantian_ids = by_code["unlocode"].get("CNYTN", [])

# 3. 反查霍尔木兹海峡中断波及的线路
lanes = json.loads((ROOT / "lanes.json").read_text("utf-8"))
affected = [
    (lane["id"], mode, data["anchor_exposure"]["chokepoint:strait-of-hormuz"])
    for lane in lanes
    for mode, data in lane["modes"].items()
    if "chokepoint:strait-of-hormuz" in data["anchor_exposure"]
]
```

### Node.js

```js
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('manifest.json', 'utf8'));
const ports = JSON.parse(readFileSync('catalog-ports/records.json', 'utf8'));
const lanes = JSON.parse(readFileSync('lanes.json', 'utf8'));
console.log(manifest.version, ports.length, lanes.length);
```

---

## 许可与署名

本项目面向**非商业**研究与参考用途，完整条款见同目录下的 `LICENSE` 与 `NOTICE`。
- Schema 文件（`schema/`）：MIT License。
- 参考数据与衍生目录（核心数据、拓扑、港口/机场全量目录）：CC BY 4.0（非商业研究与参考用途）。
- 第三方原始数据署名与上游来源详情见 `NOTICE` 与 `sources/upstream-datasets.json`。
