# supply-network-reference

团队共享的供应链地理锚点、运输网络与外部风险事件参考数据仓。

所有地理锚点优先使用国际标准编码（ISO 3166-1 / ISO 3166-2 / UN/LOCODE / IATA & ICAO / Marine Regions MRGID），作为各下游分析项目（如外部事件影响评估、风险雷达、运力监控）的唯一权威数据源。

## 目录结构

```text
supply-network-reference/
├── data/                    # 唯一编辑源（纯 JSON）
│   ├── anchors/
│   │   ├── countries.json   # 249 个 ISO 3166-1 国家/地区
│   │   ├── cities.json      # 92 个主要城市（UN/LOCODE）
│   │   ├── ports.json       # 82 个港口与码头（UN/LOCODE）
│   │   ├── airports.json    # 53 个机场与货运枢纽群（IATA / ICAO）
│   │   ├── land.json        # 15 个铁路枢纽、陆路口岸与内陆走廊
│   │   ├── maritime.json    # 26 个海峡咽喉与海域（Marine Regions MRGID）
│   │   ├── airspace.json    # 2 个关键空域
│   │   └── places.json      # 13 个行政区划、重点设施与冲突/战略区域
│   ├── regions.json         # 13 个供应链地理走廊大区
│   ├── sites.json           # 32 个供应网络起运/目的端点（3 起运地 + 29 目的地）
│   └── lanes.json           # 87 条起运→目的线路及各运力方式候选路径
├── matching/                # 可选：新闻关键词与上下文别名匹配规则
│   └── keywords.json
├── schema/                  # JSON Schema (Draft 2020-12) 契约定义
│   ├── anchor.schema.json
│   ├── region.schema.json
│   ├── site.schema.json
│   ├── lane.schema.json
│   ├── event.schema.json    # 外部风险事件标准输出格式
│   └── keywords.schema.json
├── scripts/
│   ├── validate.mjs         # 零依赖数据与跨文件引用校验
│   └── build.mjs            # 生成 dist/ 单文件打包与暴露度清单
└── dist/                    # 构建产物（不入库，随 GitHub Release 发布）
```

## 编码规范（ID 契约）

所有地理锚点 ID 统一为 `<kind>:<standard-code-or-slug>` 格式，**ID 一经发布只增不删**（淘汰使用 `deprecated: true` + `replaced_by`）：

| `kind` | ID 示例 | 采用标准 |
|---|---|---|
| `country` | `country:CN`, `country:AE` | ISO 3166-1 alpha-2（附 alpha-3、numeric、UN M49、Wikidata） |
| `city` | `city:CNSNZ`, `city:AEDXB` | UN/LOCODE（无官方编码时用英文 slug，如 `city:jerusalem`） |
| `port` | `port:CNYTN`, `port:AEJEA` | UN/LOCODE |
| `terminal` | `terminal:HKHKG-HIT` | `<父港口 UN/LOCODE>-<码头代码>`，附 `parent` 指向港口 |
| `airport` | `airport:SZX`, `airport:DXB` | IATA 三字码（`codes` 同时提供 ICAO 四字码） |
| `airport-group` | `airport-group:us-cargo-hubs` | 英文 slug，`members` 指向具体 `airport:*` |
| `rail-terminal` | `rail-terminal:DEDUI` | UN/LOCODE |
| `border-crossing` | `border-crossing:CNAKL` | UN/LOCODE（跨界设施用 slug） |
| `chokepoint` / `sea` | `chokepoint:strait-of-hormuz`, `sea:red-sea` | 英文 slug + Marine Regions `mrgid` |
| `subdivision` | `subdivision:JP-47` | ISO 3166-2 |
| `corridor` / `airspace` / `area` / `facility` | `corridor:dammam-riyadh`, `area:gaza-strip` | 英文 slug |

每个锚点都带有 `basis` 字段区分来源可信度：
- `verified`：已对照真实口岸/业务数据或权威官方编码库核实；
- `reference`：基于公开常识推断的参考数据。

## 下游接入方式

推荐使用 **GitHub Release** 锁定版本下载 `dist/` 产物（纯 JSON + CSV，语言无关）：

- `anchors.json`：合并后的全部 532 个地理锚点（单文件，按 ID 排序）；
- `lanes.json`：87 条线路，已自动计算各运力方式下每个锚点的暴露等级（`must` / `main` / `shared` / `alt_only`）；
- `watchlist.json` / `watchlist.csv`：按锚点聚合的暴露统计与核心/次要分级；
- `regions.json`、`sites.json`、`matching/keywords.json`、`manifest.json`（含 SHA-256 校验和）。

### 1. 拉取锁定版本

在下游项目中直接运行（推荐把 `data/supply-network-reference/` 加入 `.gitignore`，只提交版本号或同步脚本）：

```bash
REF_VERSION=v1.0.0
mkdir -p data/supply-network-reference
curl -sSL "https://github.com/sin3000x/supply-network-reference/releases/download/${REF_VERSION}/supply-network-reference-${REF_VERSION}.tar.gz" \
  | tar -xz -C data/supply-network-reference
```

也可以直接复用本仓提供的 [scripts/fetch.sh](./scripts/fetch.sh)（自动兼容公开仓 `curl` 与私有仓 `gh`）：

```bash
./scripts/fetch.sh v1.0.0 data/supply-network-reference
```

> 本地同时开发两个仓库时，建议下游支持通过环境变量 `SUPPLY_REF_DIR` 覆盖读取目录（例如 `SUPPLY_REF_DIR=../supply-network-reference/dist`），免去反复发版。

### 2. Python 读取示例

```python
import json, os
from pathlib import Path

REF_DIR = Path(os.getenv("SUPPLY_REF_DIR", "data/supply-network-reference"))

anchors = {a["id"]: a for a in json.loads((REF_DIR / "anchors.json").read_text("utf-8"))}
lanes = json.loads((REF_DIR / "lanes.json").read_text("utf-8"))

# 查询受霍尔木兹海峡影响的线路
affected = [
    (lane["id"], mode, data["anchor_exposure"]["chokepoint:strait-of-hormuz"])
    for lane in lanes
    for mode, data in lane["modes"].items()
    if "chokepoint:strait-of-hormuz" in data["anchor_exposure"]
]
```

### 3. Node.js 读取示例

```js
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const refDir = process.env.SUPPLY_REF_DIR || 'data/supply-network-reference';
const anchors = new Map(
  JSON.parse(readFileSync(join(refDir, 'anchors.json'), 'utf8')).map(a => [a.id, a]),
);
const lanes = JSON.parse(readFileSync(join(refDir, 'lanes.json'), 'utf8'));
```

## 本地校验与构建

需要 Node.js 20+（零第三方依赖）：

```bash
npm run validate   # 校验 JSON 结构、ID 格式、编码规范与跨文件引用完整性
npm run build      # 生成 dist/ 产物及 manifest.json
npm test           # 依次执行 validate 与 build
```

## 版本策略

遵循语义化版本（SemVer）：
- **Patch (`1.0.x`)**：修正坐标、名称、别名、注释或补充 `codes`；
- **Minor (`1.x.0`)**：新增锚点、线路、站点或向后兼容的可选字段；
- **Major (`x.0.0`)**：删除或重命名已发布 ID、破坏性 Schema 变更。

## 许可

见 [LICENSE](./LICENSE)。
