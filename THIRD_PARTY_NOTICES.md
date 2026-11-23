# Third-party notices

Touko's own code is under the [MIT License](LICENSE). The components below are not: each stays under
its own license, and the MIT License does not change or replace those terms.

A compiled host also carries the full list of npm packages in its build, with their license texts. A
running host serves it at `/THIRD_PARTY_NOTICES.md`; `apps/touko/scripts/notices.ts` writes it.

## Touko Sans (font)

`apps/web/public/AKRDWGSCNFM-Regular.woff2`，NSH 客户端使用 `apps/client/assets/AKRDWGSCNFM-Regular.woff2` 中的同一份字体。
该字体打包进 Web 产物以及所有编译后的宿主程序，**不受 Touko 的 MIT 许可证覆盖**。

这个字体文件由两款字体合并而成，文件内部标识名称为 "AKR DWG SC NFM"：

| 来源                                                                                                                                                            | 版权方                                        | 许可证                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------- |
| CaskaydiaCove Nerd Font Mono：基于 [Cascadia Code](https://github.com/microsoft/cascadia-code)，由 [Nerd Fonts](https://github.com/ryanoasis/nerd-fonts) 打补丁 | Microsoft Corporation；图标集版权归各自原作者 | [SIL Open Font License 1.1](https://openfontlicense.org)；Nerd Fonts 图标集拥有独立许可 |
| [阿里巴巴普惠体 3.0](https://fonts.alibabagroup.com)                                                                                                            | Alibaba Group                                 | 阿里巴巴自有字体协议，不属于开源许可证                                                  |

文件内附带的许可文本是合并时随文件带入，**不能描述整体合并产物**。该合并文件不属于任意一款原始字体的官方发行版。分发此字体前，请同时遵守两套许可条款。

## 编译宿主内嵌入程序

`touko-host`、`touko-daemon` 以及桌面端应用基于 Bun 编译；`touko-host` 内嵌下面这些程序：

| 程序                                                        | 许可证            | 位置说明                                                            |
| ----------------------------------------------------------- | ----------------- | ------------------------------------------------------------------- |
| [Bun](https://github.com/oven-sh/bun)                       | MIT               | 所有编译产物的运行时。静态链接 JavaScriptCore 与 WebKit，见下方小节 |
| [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI) | MIT               | 内嵌于 `touko-host`，作为子进程运行（`@cpajs/*`）                   |
| [SearXNG](https://github.com/searxng/searxng)               | AGPL-3.0-or-later | 内嵌于 `touko-host`，作为子进程运行（`@searxng-js/*`），见下方小节  |
| [Electrobun](https://github.com/blackboardsh/electrobun)    | MIT               | 桌面应用外壳                                                        |

### JavaScriptCore & WebKit

Bun 静态链接 JavaScriptCore 和 WebKit，二者采用 LGPL 2.1 协议。
Bun 用于编译它们的源码、重链接指引：[oven-sh/WebKit](https://github.com/oven-sh/WebKit)，以及 Bun 官方文档 [https://bun.com/docs/project/license](https://bun.com/docs/project/license)。

### SearXNG

SearXNG + CPython + 依赖 Python 包通过 Nuitka 打包为独立可执行文件，发布包路径 `@searxng-js/<platform>`。
它作为独立程序运行：Touko 在首次搜索时拉起，通过本机回环 HTTP 与之通信。
AGPL 协议约束该独立程序；Touko 自身代码依旧使用 MIT。

对应源码：[searxng/searxng](https://github.com/searxng/searxng)、构建脚本仓库 [AkaraChen/searxng](https://github.com/AkaraChen/searxng)。
精确提交哈希记录在包内 `THIRD-PARTY-NOTICES.md`，宿主对外展示的第三方通知页面会复用这份内容。
可通过 `--searxng-url` 参数让 Touko 对接你自行部署的 SearXNG 实例。

## 衍生/改编代码

### Gemini CLI（终端渲染模块）

`apps/tui/src/ui/gemini/` 目录下，Markdown、代码高亮、表格、Diff 渲染逻辑改编自
[Gemini CLI](https://github.com/google-gemini/gemini-cli)（源路径 `packages/cli/src/ui/`，commit `62bab5b`）。
该模块会打包进 TUI 构建产物以及所有编译版 Touko。

- 版权 2025 Google LLC，协议为 [Apache License 2.0](apps/tui/src/ui/gemini/LICENSE)，**不属于 Touko MIT 许可范围**
- 每一个改编文件都保留原始许可头，并且标注了针对 Touko 的改动说明

### pi-mcp-adapter / opencode（MCP 相关）

`packages/touko-mcp` 包含改编自 [pi-mcp-adapter](https://github.com/nicobailon/pi-mcp-adapter)、[opencode](https://github.com/anomalyco/opencode) 的代码，二者均为 MIT 许可。
通知声明文件：`packages/touko-mcp/NOTICE`。

### TOBEREFR

`packages/TOBEREFR` 不参与任何正式打包构建，内部独立维护许可声明：

- `packages/TOBEREFR/touko-plugin-akhook/presets/omp/LICENSE`：MIT
