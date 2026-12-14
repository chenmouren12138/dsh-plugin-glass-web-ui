# Liquid Glass Particle Field · 液态玻璃粒子层

> A DeepSeek Harness Web UI plugin that lays a click-through liquid-glass atmosphere over the
> whole app and a pushable particle lattice on top of it — all parameters adjustable live in
> **Settings → 液态玻璃**.

[![DeepSeek Harness](https://img.shields.io/badge/DeepSeek%20Harness-plugin-4d6bfe)](https://github.com/deepseek-ai)
[![License: Unlicense](https://img.shields.io/badge/License-Unlicense-blue.svg)](#license)
[![Tests](https://img.shields.io/badge/tests-8%20suites%20passing-brightgreen)](tests)

---

## 这是什么

一个**纯外观**插件。装上之后，整个 DeepSeek Harness Web UI 会多出一层覆盖全屏、点击穿透的玻璃氛围：

- **多色氛围光池** —— 三组渐变叠成有机色块，主色/辅助色/第三色可分别调
- **漂移光球** —— 三颗大半径模糊光球缓慢游动，周期可调
- **网格纹理** —— 48px 网格，颜色与透明度可调
- **指针追光** —— 径向高光跟随鼠标
- **粒子点阵** —— 网格交点上的点阵，指针靠近时被推开、变亮，移开后弹簧回位
- **面板半透明** —— 通过官方 `theme.overrideTokens` 把界面表面调成半透明，玻璃层透出来
- **标题栏底色跟随** —— 页面内那条 40px 标题栏使用同一套采样色

所有参数在设置页实时生效并保存在本机。插件只做渲染，不改宿主代码、不注入宿主 DOM 结构、不依赖任何第三方依赖。

## 截图

| 深色主题 | 浅色主题 |
|---|---|
| ![设置面板（深色）](docs/settings-dark.jpg) | ![设置面板（浅色）](docs/settings-light.jpg) |

同一套配色在两种主题下的实际渲染：

![深色 / 浅色适配](docs/layer-themes.jpg)

## 环境要求

- DeepSeek Harness，带 Web UI（`dsh web` 或 DSH Desktop）
- 桌面端 / 浏览器端都可以；标题栏相关功能只在桌面端生效
- 无运行时依赖，无需构建步骤

## 安装

### 方式一：插件管理器（推荐）

```
plugin_manager({ action: "install_bundle", target: "<本目录绝对路径>" })
```

安装后插件立即激活，不需要重启。验证方式：设置里出现「液态玻璃」一节。

### 方式二：手动 link

把本目录加入 profile 的依赖：

```bash
cd ~/.dsh/profiles/<profile>
pnpm add link:<repo>/glass-liquid
```

然后在 profile 的 `cordis.patch.yml` 中插入一行：

```yaml
- insert:
    - id: glass-liquid
      name: '@local/glass-liquid'
```

### 升级

```
plugin_manager({ action: "remove_bundle", target: "@local/glass-liquid" })
plugin_manager({ action: "install_bundle", target: "<本目录绝对路径>" })
```

替换包需要先移除再安装——同一个包重新安装不会刷新已加载的模块代际。

### 卸载

```
plugin_manager({ action: "remove_bundle", target: "@local/glass-liquid" })
```

token 覆盖层、样式表、图层、事件监听全部自动还原；宿主恢复到原样。

## 配置

设置 → **液态玻璃**，共 11 个控件，全部实时生效。

| 分组 | 控件 | 范围 | 默认 |
|---|---|---|---|
| 液态玻璃 | 主色 / 辅助色 / 第三色 | `#rrggbb` | `#8f7bff` / `#5fd4e6` / `#ff9fb8` |
| | 氛围强度 | 0–1 | 0.30 |
| | 网格纹理 | 0–1 | 0.10 |
| | 指针追光 | 0–1 | 0.18 |
| | 光球周期 | 8–60 s | 26 |
| 标题栏 | 同步标题栏配色 | 开/关 | 开 |
| 面板半透明 | 表面透明度 | 0–0.7 | 0（不改主题） |
| 粒子波动 | 密度 | 1–8× | 3 |
| | 点大小 | 0.6–3 px | 1.0 |
| | 不透明度 | 0.05–1 | 0.45 |
| | 拨动半径 | 60–320 px | 150 |
| | 推力 | 0–6 | 2.5 |
| | 阻尼 | 0.8–0.98 | 0.98 |
| | 响应指针 | 开/关 | 开 |

**「恢复默认」** 回到上表的值。**禁用插件** 会忘记已保存的参数，下次启用回到默认外观。

### 表面透明度

`surface` 映射为表面 token 的 alpha：

```
表面不透明度 = 1 - surface        例如 surface 0.4 → token alpha 0.6
```

覆盖 7 个 token：

| token | 作用区域 |
|---|---|
| `--dsw-alias-bg-base` | 应用底色、右侧栏内容区（`tabHost`） |
| `--dsw-alias-bg-layer-1` | 主要抬升表面、面板 |
| `--dsw-alias-bg-layer-2` | 嵌套次级表面 |
| `--dsw-alias-bg-layer-3` | 输入框、标签、指示器 |
| `--dsw-alias-bg-overlay` | 浮层与 popover |
| `--dsw-alias-bg-module-platform` | **右侧栏标签栏**、模块平台条 |
| `--dsw-alias-bg-document-preview` | 文档预览画布 |

遮罩（`bg-mask-*`）、骨架屏（`bg-skeleton`）、选区（`bg-document-selection`、`bg-multi-select`）**刻意不覆盖** —— 它们承担可读性或状态语义，淡化会损害界面而不是统一它。

`--dsw-specific-sidebar-fill`（侧栏列与标题栏行底色）由下面的「标题栏同步」单独管理。

色值从活动主题的**实时计算样式**读取，只改 alpha，所以深浅主题都正确。`surface = 0` 时不安装任何覆盖层。

## 工作原理

### 只用官方扩展点

| 需求 | 使用的接口 |
|---|---|
| 改全局表面外观 | `ctx.get('theme').overrideTokens(source, tokens)` |
| 提供设置页 | `ctx.slots.inject('settings.section', () => ctx.slots.register(...))` |
| 注入样式 | `ctx.get('styles').insert(css)`，不可用时退回 `<style>` + `ctx.effect` 清理 |

`overrideTokens` 的语义：在活动主题之上叠加一层 token，基础主题不被修改，多层按序合成、后者胜出，移除该层即恢复原值。

### 粒子物理

数值取自 `glass-kit` 文档并逐项保留：

| 行为 | 实现 |
|---|---|
| 网格间距 | `GAP = 48`，点距 `48 / 密度` |
| 推力模型 | `d < radius` 时 `(1 - d/radius) * push`，硬截断 |
| 弹簧回位 | `v += (base - pos) * 0.055` |
| 阻尼 | `Math.pow(damping, dt/16.67)`，按帧间隔归一化 |
| 静止即休眠 | 连续 3 帧位移 < 0.06px 停掉 rAF |
| 亚像素吸附 | 休眠时偏移 < 0.5px 直接吸附回基准点 |
| 分档批量填充 | alpha 量化 8 档批量 `fill`；密度 ≥ 6× 时降为 4 档控制开销 |
| 3px 死区 | 位移 < 3px 不提升亮度，避免归位闪烁 |

### 深浅主题适配

同一套颜色在两套主题下用不同配方渲染，**色相不变**：

| 层 | 深色主题 | 浅色主题 | 原因 |
|---|---|---|---|
| 氛围渐变 / 光球 | 原色 | 提亮 16%，强度 ×0.75 | 浅底上压暗会显脏，提亮才是磨砂彩 |
| 网格线 | 白色 ×0.16 | 主色压暗 55% ×0.10 | 白线在白底等于不可见 |
| 指针追光 | ×1.0 | ×0.6 | 浅底高光容易过曝 |
| 粒子点 | 原色 | 压暗 42%，透明度 ×1.15，点径 ×1.05 | 细小浅色点在白底会消失 |

### 性能

图层是纯 CSS 渐变 + 一个 `canvas`，指针停下 3 帧后 rAF 完全停止。热点路径做过这些处理：

| 项 | 做法 | 实测 |
|---|---|---|
| 指针追光 | 原先改 `--mx/--my` 会让整屏径向渐变重绘。现在光晕是**固定尺寸图层 + `transform` 位移**，由合成器完成，事件也合并到每帧一次 | 移动时**零像素重绘**；同帧 100 次事件只写 1 次 transform |
| 帧耗时 | 上述各项合并后的实测 | p95 **0.72ms**（默认密度）、3.47ms（8×） |
| 粒子绘制 | 物理与透明度分档合并为一次遍历；绘制用计数排序分桶，每点只画一次 | 默认密度 0.38ms/帧，8× 密度 1.68ms/帧 |
| 合成层隔离 | canvas 与追光各自提升为独立合成层（`will-change:transform`），避免改画布时连带重绘光球与渐变 | — |
| 配置变更 | 只在 `密度/尺寸/配色` 真正变化时才重建点阵，画布后备存储不重分配 | 拖动滑杆 30 次：重分配 30 次 → **0 次**，耗时 90ms → 34ms |
| 内存 | 点阵用 `Float32Array` / `Uint8Array` 平铺存储，不再为每个点建对象 | 8× 密度：ArrayBuffer **1.0MB**，堆增量 **0.14MB** |
| 极端窗口 | 点数上限 32,000、画布像素上限 8M；4K + 8× 会按比例抽稀而不是卡死 | 3840×2160 下 dpr 自动降到 1 |
| 表面 token | 重建合并到每帧一次，值未变化时跳过 | 拖动「表面透明度」不卡顿 |
| 高密度 | 密度 ≥ 6× 时透明度分档 8 → 4 | 减少绘制批次 |
| 降载 | 尊重 `prefers-reduced-motion`：光球停止、粒子归位不启动 | — |

### 覆盖范围

玻璃层挂在 `document.body` 上，`position: fixed; inset: 0`，`z-index: 2147481000`；
宿主前端样式表里最高的 `z-index` 是 1100。因此图层**始终覆盖整个视口**，包括：

- 左侧导航栏、中间对话区、**右侧侧边栏**（`dsh-client-ui-sidebar-right`）的任意页签
- 右侧栏内嵌 **iframe** 的内容（浏览器、终端、文档预览）：iframe 是独立文档树，
  插件的 CSS 进不去，但图层 z-index 更高，仍然**叠加在 iframe 之上**并为整屏染色

两个平台层面的例外：

| 界面 | 机制 | 结果 |
|---|---|---|
| `showModal()` 打开的对话框（如 Excel 预览） | top layer 无视 `z-index` | 盖住图层 |
| iframe **内部**的样式 | 独立文档树，不继承宿主 CSS 变量 | `表面透明度` 对其无效 |

## 已知边界

### 右上角 `─ □ ✕` 无法改变颜色

这三个按钮由 Windows 原生绘制，插件改不了。两条可能路径都被宿主结构性封死，均已实测：

1. **预加载脚本的 `windowsAppearance` 通道** —— token 值与探针解析完全一致，但主进程有帧校验，不匹配的消息静默丢弃。
2. **Host 半区直接调 Electron** —— dsh 后端是独立 `node.exe` 进程，不是 Electron 主进程，结构上拿不到 `electron` 模块。

因此「同步标题栏配色」只影响**页面内那条 40px 标题栏**的底色，设置页已如实说明。

### 启动瞬间

主窗口以隐藏状态创建，插件初始化时 canvas 量到 0×0。已加入零尺寸重试（250ms），并用 `load` / `ResizeObserver` / `visibilitychange` 补触发，布局就绪后粒子会自动出现。

### 当前限制

- 只对**覆盖整页**的层做了设计，不提供单页面局部效果
- Host 半区是空实现（无 Service、无 Tool、无定时器），所有渲染都在浏览器半区
- 插件不收集任何数据，不联网

## 开发

```
glass-liquid/
├── index.js            # Host 半区：Standard Schema 配置校验，activate 后为空
├── client.js           # 浏览器半区：图层、粒子、主题 token、设置页
├── cordis.patch.yml    # bundle patch，插入插件行与首次启动默认值
├── locale/{en,zh}.json # 插件元数据文案
├── icon.svg
├── preview/            # 用线上同一份 CSS 渲染的静态对照页
├── docs/               # README 截图
└── tests/              # 8 套无浏览器测试（Node 直跑）
```

### 测试

```bash
npm test          # 或 node tests/run.mjs
```

不需要浏览器：测试用最小 DOM 桩直接加载 `client.js` 的懒 CJS 工厂，覆盖

| 套件 | 覆盖 |
|---|---|
| `acceptance.mjs` | 懒工厂 → `apply()` → 图层挂载 → 卸载还原 → Config 校验 |
| `settings-ui.mjs` | 设置页渲染、11 个滑杆、`aria-valuetext`、Toast |
| `surface-drag.mjs` | 拖动滑杆不重建 token 层（崩溃回归） |
| `particles.mjs` | 密度上限、批量填充降档、默认值 |
| `reset-on-disable.mjs` | 禁用后忘记参数、重新启用回到默认 |
| `theme-adapt.mjs` | 深/浅主题的提亮、网格反转、点压暗 |
| `startup-race.mjs` | 0×0 尺寸下的重试与 layout 触发 |
| `perf-regressions.mjs` | 指针事件合并、配置变更不重分配画布、类型化数组与上限 |

### 实现约束

1. **单一渲染路径**：图层用纯 DOM 构建，只有设置页用 React
2. **只用三个 React 表面**：`createElement` / `useState` / `useEffect`；`forwardRef`、`useLayoutEffect`、`ReactDOMClient` 不保证存在于冻结模块表
3. **`Config` 必须是 Standard Schema**：cordis 用 `Config['~standard'].validate()`
4. **绝不用 `backdrop-filter`**：图层在内容之上，`blur()` 会把整个界面糊掉
5. **强度用数值表达**：在 JS 里拼 `rgba()`，不依赖 `color-mix()`

## License

[Unlicense](LICENSE)
