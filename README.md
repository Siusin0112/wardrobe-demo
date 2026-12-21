# Wardrobe · 电子衣橱

登录同步版使用 [Vue 3 与 TypeScript](frontend/README.md)，通过 [FastAPI](backend/README.md) 同步衣橱和图片。

离线演示版可直接双击打开 `index.html`，数据保存在浏览器 localStorage 中。下文的单文件构建和自定义说明适用于离线版。

| 衣橱 | 打卡 |
| --- | --- |
| ![衣橱](docs/screen-closet.png) | ![打卡](docs/screen-checkin.png) |

> 仓库里的 `data/` 全是虚构的示例数据（假品牌、假价格、没有真实照片），用来演示结构和跑通界面。

## 快速开始

```bash
# 直接看效果
open index.html          # 或者双击文件

# 改完源码重新构建
python3 src/build.py     # 读 src/ + data/，输出根目录 index.html
```

构建只用 Python 标准库，没有 npm、没有打包器。

## 目录

```
index.html          # 构建产物：唯一需要交付的文件
src/
  app_head.html     # <head> + 全部 CSS
  app_body.js       # 全部逻辑（约 3800 行，一个 <script>）
  build.py          # 把上面两个 + data 拼成 index.html
data/
  items.json        # 单品数据
  checks.json       # 穿着打卡记录
docs/               # 截图
```

## 它是怎么工作的

`src/app_body.js` 里有两个占位符：

```js
const BASE_ITEMS = __ITEMS__;
const SEED_CHECKS = __CHECKS__;
```

`build.py` 把 `data/items.json`、`data/checks.json` 序列化成 JSON 直接替换进去。所以成品是**单文件自包含**的：不发请求、不读外部文件，离线也能开。

**存储**：所有用户操作（新加单品、打卡、排期、灵感、待购）都写到 localStorage，key 统一以 `wardrobe_` 开头：

| key | 内容 |
| --- | --- |
| `wardrobe_plan_v1` | 每天排的穿搭 `{"2026-12-21": {ids:[...], sty:'知性通勤'}}` |
| `wardrobe_checks_v2` | 本地新增的打卡 |
| `wardrobe_new_v1` / `wardrobe_del_v1` | 新增 / 删除的单品 |
| `wardrobe_looks_v1` | 搭配库 |
| `wardrobe_insp_v1` / `wardrobe_wish_v1` | 灵感、待购 |
| `wardrobe_annot_v1` | 单品的标注（昵称、感受） |

内置数据（`BASE_ITEMS`）在代码里，用户改动在 localStorage 里，运行时两者合并 —— 所以升级数据不会冲掉用户记录。

## 数据模型

### items.json

| 字段 | 含义 | 示例 |
| --- | --- | --- |
| `i` | 唯一 id | `demo_o101` |
| `c` | 编号，前缀区分大类 | `O101`、`K101`、`SH101` |
| `n` | 品名 | `羊毛混纺西装外套 驼` |
| `k` | 品类，十选一 | `外套` |
| `cl` | 主色 | `棕` |
| `b` | 品牌 | `Atelier Nord` |
| `p` | 实付价 | `890` |
| `dt` | 购买日期 | `2025-10-12` |
| `f` | 频率等级 | `A 常穿` / `B 一般` / `C 很少` |
| `s` | 满意度 | `喜欢` / `一般` / `后悔` |
| `w` | 穿着次数（构建时按 checks 重算） | `6` |
| `cs` | 单次成本 = 价格 / 次数 | `148.3` |
| `st` | 状态 | `在穿` / `已淘汰` |
| `no` | 备注 | `M码 驼色` |
| `sg` | 季节数组 | `["秋","冬"]` |
| `se` | 场景数组 | `["通勤","正式场合"]` |
| `m` | 材质数组 | `["羊毛"]` |
| `img` | 主图，data URI 或 URL | 留空则自动生成色块占位 |
| `s2` | 副图数组 | `[]` |

品类固定为十类：`T恤 衬衫 针织 吊带 外套 裤装 裙子 鞋 包 配饰`。场景固定为：`通勤 约会 居家 运动 正式场合`。

编号前缀是我自己定的约定（`O` 外套 / `K` 针织 / `S` 衬衫 / `P` 裤装 / `D` 裙子 / `SH` 鞋 / `B` 包），排序、筛选都靠它，换规则要同步改 `src/app_body.js` 里的排序逻辑。

### checks.json

| 字段 | 含义 |
| --- | --- |
| `d` | 日期 `2026-12-21` |
| `sc` | 场景 |
| `fe` | 一句话记录 |
| `ids` | 当天穿的单品 id 数组 |
| `ph` | 当天照片（可选，data URI） |

穿着次数不手填，构建时按 `checks` 里该单品出现次数重算，取「原值和算出值中较大的」。

## 代码导览

`app_body.js` 是一个大 `<script>`，按注释分段，主要几块：

| 区块 | 关键函数 |
| --- | --- |
| 状态与工具 | `lsGet/lsSet`、`toast`、`todayStr`、`itemById` |
| 衣橱页 | `renderWardrobe`、`renderWGrid`、`cardHTML` |
| 单品详情 | `openItem`、`openAnnot`、`wearCnt`、`wearCost` |
| 选品器（跨页面共用） | `openPicker`、`pickerList`、`renderPicker` |
| 打卡与排期 | `renderCal`、`todayCardHTML`、`planBuild`、`planPick`、`openPlanItemMenu`、`planSwapOne` |
| 搭配引擎 | `buildLook`、`buildAround`、`compat`、`slotOf`、`PSTY` |
| 灵感本 | `renderInsp`、`inspMatch`、`inspFingerprint` |
| 待购 / 买不买 | `renderWishSheet`、`wishCalc`、`wishResHtml` |
| 我（统计） | `renderMe`、`closetStructHTML`、`spendBars` |
| 备份 | `backupText`、`bkDump`、`bkRestore` |

配色和排版都在 `app_head.html` 顶部的 CSS 变量里：`--accent`（墨绿）、`--gold`、`--bg`、`--ink`。

## 可以改的地方

- **换城市**：`src/app_body.js` 搜 `WX_CITY`，三行常量改掉即可（天气走 open-meteo，免费不用 key）。
- **换配色**：`src/app_head.html` 的 `:root` 变量。
- **换占位图**：`src/build.py` 的 `placeholder()`，按 `cl` 字段取色。
- **加品类/场景**：`CATS`、`SCENES` 两个数组，以及 `slotOf`、`planBuild` 里对应的映射。
- **接真图**：给 `items.json` 的 `img` 填 data URI 或可访问的 URL。

## 已知边界

- 纯前端，没有账号、没有多端同步。换浏览器或清缓存数据就没了，所以内置了「备份 / 恢复」（导出整份 JSON）。
- 图片内嵌在 HTML 里会让文件变大，图片多了要考虑外链或压缩。
- 天气是唯一的外部请求，失败时代码会退回按季节估算，不影响主流程。
- `index.html` 是构建产物，改代码请改 `src/` 再重新构建，别直接改产物。

## 可选后端（开发版）

[后端启动与接口说明](backend/README.md) 包含 FastAPI、用户登录和单品管理。当前单文件页面仍独立运行，尚未与 API 同步。

## 账号同步版

从仓库根目录执行 `python3 src/cloud_build.py` 生成 backend/cloud.html，再按 [后端说明](backend/README.md) 启动服务。浏览器访问服务根路径。宽屏鼠标设备显示可互动的手机预览，手机直接全屏使用。离线 index.html 仍独立运行，原有数据不会自动上传。

新用户从空衣橱开始。编辑后请等顶部出现“已同步”。其他设备重新进入或点击同步状态可读取更新。若同一个账号同时编辑，后提交的页面会提示冲突，刷新前请手动记录未保存的改动。
