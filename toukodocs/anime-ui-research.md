# 二次元风格 UI 改造调研

调研日期为 2026-11-18，文档更新于 2026-11-20。

## 1. 可以先从头像开始

先把聊天里按 Agent ID 生成的图案换成二次元头像。比如「文档助手」在聊天、会话列表和任务里都用同一张脸。这一批主要改 Web、Mobile 的两个共用组件，再加一组随应用发布的图片。

图标已经换过一部分，工作台的黑白灰配色、直角控件和紧凑布局还在。等头像试过，再统一色彩、字体和基础组件，最后改聊天、任务和设置。用户看得清代码、表单和任务状态，才适合每天用。

## 2. 现在的页面和头像在哪改

### 2.1 Web

Web 用 React。想改背景色、按钮、聊天布局或文案，可以分别从下面几处找。

- `apps/web/src/styles.css` 定义全局样式、CSS 变量、通用组件样式和排版。
- `apps/web/src/components/ui` 放按钮、对话框、选择器和分段控件。
- `apps/web/src/components/workspace` 放工作台、会话、Agent、任务、设置和模型服务的组件。
- `apps/web/src/locales` 放界面文案和状态提示。

打开工作台时，许多页面共用这些规则。

- 基础色以黑白和灰度为主，状态色只用于 warning/error/success/info。
- `radius` 主要为 0，Markdown、分隔线和输入区域偏直角。
- 统一字体和代码字体由全局设置控制。
- 工作台使用 band、pane、sidebar、divider 等结构化布局，强调可拖拽分栏和稳定高度。

有些颜色、边框和间距由页面自己的 Tailwind class 设置。改完全局样式后，还要打开聊天、任务和设置，看看哪些地方继续在用旧样式。

### 2.1.1 同一个 Agent 的头像从哪来

目前 Agent 资料里存的是 ID。页面拿到这个 ID 后，再用 `blobatar` 画出图案。

- `packages/client-contracts/src/product.ts` 的 `AgentView` 没有 avatar 字段。`apps/eta/src/agents/store.ts` 的 `AgentRecord`/`AgentInput` 也没有头像字段。
- Web 用 `@blobatar/react` 画图。Mobile 用 `blobatar(id)` 生成 SVG 数据，再交给自己的 `Image`。两端传的都是 Agent ID，所以改名后头像会保留。 [Web 头像组件](../apps/web/src/components/workspace/agent-identity.tsx) · [Mobile 头像组件](../apps/mobile/src/ui/AgentAvatar.tsx)
- Web 工作台多个位置和 Mobile 的聊天、会话、群组、任务、inbox 都复用各自的 `AgentAvatar` 组件。替换组件后要检查 16px 到 44px 的常用尺寸，以及 Web 的大头像动画。
- TUI 源码没有 Agent 头像或 Blobatar 引用。它是文字/终端界面，不属于本轮头像图片替换范围。
- 仓库当前能找到的产品图片主要是 Web/Mobile 的 `Touko-Logo` 和桌面应用图标，没有 Agent 角色头像库。Touko Logo 是品牌资产，不应替换成 Agent 头像。

只换默认头像时，沿用 ID 选图就够了。如果想在编辑页手动选图，或上传自己的图片，再让 Agent 保存头像 ID。第 3.4 节列了做法。

### 2.2 Mobile

Mobile 用独立的 Native Shell。要改手机界面，在下面几个位置查。

- `apps/mobile/theme.json` 定义主题 token。
- `apps/mobile/src/ui` 包含 `Button`、`Segmented`、`Sheet`、`SelectSheet`、`Page`、`States`、`StatusIcon` 等基础组件。
- `apps/mobile/src/features` 下的创建 Agent、会话、设置和其他流程拥有独立布局。

Mobile 的浅色和深色主题也以黑白灰为主，默认圆角是 `0px`。换主题时要一起看手机上的按钮、弹层和功能页。

### 2.3 TUI

`apps/tui` 是终端界面。可以用文字和终端支持的颜色显示角色名、runtime、任务状态和告警级别。头像和插画放在 Web 和 Mobile。

## 3. 二次元风格具体改什么

### 3.1 视觉方向

用户从头像、角色配色、空白页面插画和状态提示里认出这套风格。可以先定这几条。

- 给每个 Agent 固定的头像和主色，需要时补少量性格标签。
- 在首次设置、没有任务或连接失败时用小幅插画，让操作提示留在显眼的位置。
- 用颜色、短标签和小动效区分运行、等待、提问、失败和完成。
- 给部分控件加小圆角，固定头像和标签的尺寸，让分区边界和拖拽线容易找。
- 用中性色做背景，把紫色或粉色留给角色和关键状态。
- 排列聊天、任务和设置时，先保证用户能扫到内容、比较状态并快速操作。

例如，聊天里靠头像和角色色认人，任务列表用文字和颜色区分等待、运行和失败。长消息和代码块继续用容易阅读的背景。

### 3.2 两端怎么共用颜色和尺寸规则

整套 UI 开始改时，先给常用的颜色和尺寸取固定名字。这些名字叫设计 token。例如 `text` 管正文颜色，`warning` 管警告色。

| Token 类别 | 建议内容                                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| 颜色       | background、surface、surface-elevated、text、muted、border、accent、runtime、success、warning、error、info |
| 角色       | agent-primary、agent-secondary、agent-muted、avatar-ring、persona-highlight                                |
| 尺寸       | header、sidebar、row、avatar、icon-button、composer、task-card 的稳定尺寸                                  |
| 圆角       | page boundary、control、card、avatar、pill 的有限层级                                                      |
| 阴影和边框 | 工作台分区、浮层、选中态和 hover 态的统一规则                                                              |
| 动效       | hover、loading、streaming、success、error 的时长和 easing                                                  |
| 排版       | display、heading、body、label、caption、code 的字号、行高、字重                                            |
| 资产       | 默认 Agent 头像、状态图标、空状态插画和深色模式变体                                                        |

Web 用 CSS 变量，Mobile 在 `theme.json` 里配同样用途的值。比如两端都用 `accent` 表示强调色，以后换颜色的时候能找到同一类控件。

### 3.3 组件层

先改多处会用到的导航、按钮和输入框，再往各页面走。

1. App shell、侧边栏、顶部 band、页面 header 和导航状态。
2. Button、IconButton、Input、Select、Dialog、Sheet、Tabs、Segmented、Toast。
3. AgentAvatar、AgentPicker、runtime 状态、消息状态、任务状态和 loading。
4. Chat composer、transcript、tool detail、task row、task board、provider settings。
5. 空状态、错误状态、首次配置和删除确认等低频但高识别度的流程。

例如按钮样式先在共用组件里改一次，再去聊天、设置和任务页检查。直接逐页调颜色和间距，后面容易出现几种不同的按钮。

### 3.4 第一批怎么换 Agent 头像

单独做一轮头像，先看聊天和列表里的效果。

准备一组随应用发布的二次元半身头像。在 Web 和 Mobile 的 `AgentAvatar` 里，用同一个 Agent ID 和同一份图片清单选图。旧 Agent 和新 Agent 都可以直接用这套规则。第一批涉及两个头像组件和图片资源，沿用现有 Agent 数据格式。

给图片固定 ID，保留已有 ID 的选图结果。先测改 Agent 名称、调整图片顺序、增加图片时会不会换脸。以后想让用户选图或上传，可以给 Agent 增加 `avatarId` 或图片资源 ID，再改服务端存储、迁移、`AgentView`、创建和更新接口，以及两端的编辑表单。

挑图和检查页面时，看下面几项。

- 图片随应用发布。用方形图试一次圆形裁切，在 16 到 44 像素的常用尺寸下检查头部轮廓。
- Web 可用静态资源目录。Mobile 目前用 `nsh Image` 显示 SVG 数据。想用 PNG 或 WebP，先在打包后的 Mobile 应用里试本地图片，再定资源路径和格式。
- 记录作品来源和再分发授权。深浅背景都要试，加载失败时显示默认头像。头像旁边保留 Agent 名称。
- 品牌 Logo、应用图标和 runtime/provider 图标用途不同，头像替换不应连带更换。

## 4. 影响范围评估

| 范围                        | 主要位置                                                                                                    | 预估影响 | 备注                                                               |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------ |
| 全局 token 和字体           | `apps/web/src/styles.css`、`apps/mobile/theme.json`                                                         | 中       | 会影响所有页面的背景、边框、文字和可读性                           |
| Web 基础组件                | `apps/web/src/components/ui`                                                                                | 中到高   | 影响对话框、表单、任务、设置等所有工作流                           |
| Web 工作台                  | `apps/web/src/components/workspace`                                                                         | 高       | 页面级 Tailwind class 多，需要按工作流逐页迁移                     |
| Mobile 基础组件             | `apps/mobile/src/ui`                                                                                        | 中到高   | 独立布局、触摸尺寸和原生交互需要单独验证                           |
| Mobile 功能页               | `apps/mobile/src/features`                                                                                  | 高       | 不能假设 Web responsive CSS 会自动覆盖                             |
| 角色/插画/头像资产          | `apps/web/public`、Mobile 资源目录及 AgentAvatar 相关组件                                                   | 中       | 涉及深色模式、缓存、体积和版权来源                                 |
| Agent 头像第一阶段          | `apps/web/src/components/workspace/agent-identity.tsx`、`apps/mobile/src/ui/AgentAvatar.tsx` 和本地头像资源 | 低到中   | 复用组件集中，但需保持两端资产映射一致。不改 Agent schema          |
| 可配置/上传头像（可选后续） | Agent store/migration、client contract、创建/编辑表单、两端头像组件                                         | 中       | 需要持久化 asset key、旧数据默认值及输入校验。不建议和首轮换图合并 |
| 动效和状态                  | workspace transcript、task、status 组件                                                                     | 中       | 流式消息和长任务不能因为动效阻塞输入或造成跳动                     |
| TUI                         | `apps/tui`                                                                                                  | 低到中   | 只同步语义色和状态命名，不复制图片资产                             |
| 测试和截图验收              | Web/Mobile 组件测试、浏览器截图和移动端尺寸检查                                                             | 中       | 颜色、焦点、溢出和无障碍回归风险高                                 |

只换头像的影响较小。一起换全局样式，按钮、输入和弹窗会跟着变。整套改造还要逐页检查 Web 和 Mobile 的布局和交互。

## 5. 整套界面按什么顺序改

### 阶段 0 定画风并保存现有页面截图

- 盘点 Web、Mobile、TUI 的页面和组件。
- 输出角色、色彩、字体、圆角、状态和动效规范。
- 选两三个常用流程做样例，例如聊天、Agent 管理、任务或设置。
- 固定桌面、窄桌面、手机深色和手机浅色的截图基线。

### 阶段 1 改颜色和共用控件

- 在 Web CSS variables 和 Mobile theme 中建立同名语义 token。
- 改造 App shell、导航、按钮、输入、弹层和状态。
- 统一头像框、角色色与 runtime 状态的视觉语义，并沿用已验证的头像资产映射。
- 保持组件尺寸稳定，避免字体、图标和 hover 改变布局。

### 阶段 2 改聊天、Agent、任务和设置

- 改聊天记录和输入框。把发言者、正在回复的状态和工具调用显示清楚。
- 改 Agent 创建和编辑页。在配置旁显示头像和状态，让 runtime、模型和角色选项容易检查。
- 改任务板、任务详情和运行日志。用角色色认出负责人，用状态色找正在运行或失败的任务。
- 模型服务设置继续用紧凑表单。把小幅插画放在空页面，把连接状态放在对应服务旁。

### 阶段 3 改空页面、错误提示和动效

- 为空 workspace、没有任务、runtime 不可用、provider 未配置和网络断开提供一致的插画/角色状态。
- 为 streaming、loading、success、error 加入短时动效。
- 提供 `prefers-reduced-motion` 兼容。
- 确保动画不会阻塞键盘输入、自动滚动和实时消息。

### 阶段 4 在桌面、手机和终端上检查

- Web 和 Mobile 分别校准触摸尺寸、键盘、滚动和 safe area。
- TUI 只保留语义颜色和状态名称。
- 用真实长文本、长 Agent 名称、长工具名和错误消息做溢出测试。
- 复查浅色/深色、强制颜色模式、键盘焦点和屏幕阅读器名称。

## 6. 哪些地方最容易改坏

- 视觉改动会触及大量共享组件，容易产生跨页面回归。
- 高饱和色、复杂背景和过多插画会降低代码、日志、任务和表单的可读性。
- 角色图片和字体会增加包体、首屏加载和版权管理成本。
- 流式 transcript、拖拽分栏、任务板和移动端 sheet 对尺寸稳定性要求高，不能依赖内容自然撑开。
- 现有 UI 测试多关注交互和文案，视觉改造需要增加关键 viewport 的截图或 DOM 结构验收，但不应把每个像素锁死。
- Web 与 Mobile 的 token 不同步会导致同一 Agent 在不同端呈现不同身份和状态。

## 7. 验收标准

1. Web、Mobile 的同一 Agent 具备一致的头像、主色、状态语义和 runtime 标签。
2. 聊天、任务、设置和 provider 页面能识别出二次元风格，但信息层级和操作效率不下降。
3. 桌面、窄窗口、手机横竖屏、浅色和深色模式没有文字重叠、按钮溢出或布局跳动。
4. 流式消息、长任务、tool call、错误和网络断开都有稳定的状态反馈。
5. 键盘焦点、对比度、触摸目标、`prefers-reduced-motion` 和屏幕阅读器标签保持可用。
6. TUI 不出现无法读取的装饰性颜色，核心状态在终端环境下仍可区分。
7. 视觉资产有明确来源、尺寸和深色模式策略，不把远程图片加载作为运行时硬依赖。

## 8. 建议的实施边界

先试头像，再用第 5 节的顺序改整套 UI。

- 先用现有 Agent ID 选图，检查画风、打包和 Web、Mobile 的一致性。
- 接着按阶段 0 至阶段 4 定画风、改共用控件和页面，然后在各端检查。

每次改一组页面，就在 Web 和 Mobile 上各走一遍聊天、任务或设置。runtime 和账号入口单独安排，遇到问题时更容易定位。
