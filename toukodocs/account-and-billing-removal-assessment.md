# 账号注册与付费包月功能删除评估

调研日期为 2026-11-18，文档更新于 2026-11-20。

## 1. 订阅登录连的是谁的账号

点「设置 → 模型服务 → 添加来源 → 订阅登录」，可以连接已有的 Codex 或 Grok 账号。Touko 用它打开模型，也会显示服务商返回的套餐和额度。如果你只想去掉这些商业化显示，可以先改模型服务设置。 [设置组件](../apps/web/src/components/workspace/provider-settings.tsx) · [模型服务中文文案](../apps/web/src/locales/zh/providers.json)

- 在当前仓库里，能找到的是模型账号授权和额度查询。Touko 自有注册、会员和月费流程都未找到。
- LLM gateway 会保存第三方模型账号，读取订阅状态，再把可用模型和额度交给设置页。
- 支付相关的搜索包括 Stripe checkout、支付回调和订阅 webhook。
- 订阅相关的搜索包括套餐、权益、订单和续费状态。

`/onboard` 是首次设置页，主要让用户连接模型服务和创建初始 Agent。听起来像账号和付费的功能，多在模型服务里，例如 Codex/Grok 的订阅授权、Google AI Studio 密钥、CLIProxyAPI 和模型额度。

决定删什么时，可以按用户点到的入口来看。

1. 如果只想去掉套餐、包月一类的表达，先从实际看到的文字和入口查起。
2. 如果要移除第三方账号登录，要列出依赖这些账号的模型和 Agent。
3. 如果要去掉整个模型网关，要检查其他模型来源和现有 Agent 怎么继续工作。

## 2. 每个页面和凭据用来做什么

### 2.1 第一次启动时的设置页

从下面几个文件追首次设置流程。

- `apps/web/src/routes/onboard.tsx`
- `apps/web/src/pages/onboard.tsx`
- 相关 onboarding 查询、provider 设置和 Agent 创建组件

这一步通过本地主机或 daemon，使用用户自己的模型凭据。还可以选配邮箱。想去掉这个页面的话，要先给新用户留一个地方添加模型和创建 Agent。

### 2.2 模型服务里绑定账号和看额度

下面是模型服务和账号设置的入口。

- `docs/architecture/llm-gateway.md`
- `apps/eta/src/llm/`
- `apps/web/src/components/workspace/provider-settings.tsx`
- `apps/web/src/components/workspace/account-login.tsx`
- `docs/tui/commands.md` 中 provider 相关命令
- `docs/self-hosting.md` 中 `--no-llm` 说明

LLM gateway 是 Touko 用来调用已连接模型的一层。它支持下面这些入口。

- Codex/Grok 等 subscription account 的授权或登录。
- Gemini/API key。
- CLIProxyAPI gateway。
- provider 可用性、额度、错误和模型列表。

比如某个 Eta Agent 用的是已绑定 Codex 账号提供的模型，移除绑定后就需要给它换模型。外部 Codex runtime 则使用执行机器上的程序和授权，要单独检查。

### 2.3 这些凭据分别连到哪里

整理账号删除清单时，先看凭据是给谁用的。下面几项负责连接主机、执行机器、工具或模型。

- host access token。
- daemon 与主机之间的认证凭据。
- MCP OAuth credentials。
- 邮件账号、外部服务账号及插件凭据。
- provider API key 管理，除非明确决定完全移除对应模型服务。
- Claude Code/OpenCode/Pi/Codex 在本机 CLI 的登录状态。

清理套餐和包月文案时，保留上面这些连接能力。

## 3. 删不同东西，分别会影响什么

| 目标                                           | 主要位置                                                 | 影响级别   | 说明                                                     |
| ---------------------------------------------- | -------------------------------------------------------- | ---------- | -------------------------------------------------------- |
| 删除 Touko 自有会员入口或套餐文案              | 页面、导航、翻译、文档                                   | 低         | 当前没有发现完整后端体系，主要是文案和入口清理           |
| 把“注册/订阅”措辞改为“连接模型服务”            | onboarding、provider settings、TUI 文档                  | 低         | 对功能影响最小，能直接降低商业化感                       |
| 隐藏 provider account 登录入口，只保留 API key | Web provider 页面、client contracts、查询                | 中         | 需要确认哪些 provider 只能通过 subscription account 工作 |
| 删除 Codex/Grok subscription account           | `apps/eta/src/llm`、provider contract、Web/Mobile/TUI    | 中到高     | 会改变可用模型、登录、额度和错误处理                     |
| 删除整个 LLM gateway                           | `apps/eta/src/llm`、host、provider queries、设置页、文档 | 高         | `--no-llm` 现有开关说明可复用，但大量模型能力会消失      |
| 删除 `/onboard`                                | Web route/page、首次运行流程、测试                       | 中         | 需要新的首次配置入口，否则用户无法完成模型接入           |
| 删除 host/daemon/MCP 凭据                      | auth、relay、MCP、插件                                   | 高且不建议 | 移除后会影响主机、执行机器及工具的连接                   |

## 4. 三种删法

### 方案 A 整理设置页上的账号和套餐文案（推荐）

如果你想让界面看起来像工具设置，可以把「订阅登录」改成「连接已有账号」，并把套餐和用量移到账号详情里。

1. 清理“会员、套餐、包月、购买、升级”等产品文案和未来预留入口。
2. 把 `/onboard` 的页面说明写成首次设置。模型服务设置用清楚的连接文案。
3. 保留 Codex/Grok/Gemini/API key 的实际连接能力，但明确说明凭据属于用户自己的模型供应商。
4. 把套餐名称和额度条放在模型服务的账号详情里，标明是哪家服务商。
5. 同步清理 Web、Mobile、TUI 文档和命令说明中的商业化措辞。

这项改动集中在页面、翻译和说明。验收时，用原来的账号发一条消息，再到已登录的 Claude Code、OpenCode 或 Pi 跑一轮。

### 方案 B 去掉第三方账号登录，保留 API key 和本机 CLI

如果想去掉 Touko 内绑定 Codex/Grok 的按钮，可以让用户从本机 CLI 登录，或者给 Eta 选能用 API key 的模型。

- provider contract 需要区分 `subscription account`、`api key` 和 `local CLI auth`。
- 按账号类型隐藏设置页和授权弹窗的入口，其他模型来源沿用自己的连接方式。
- provider catalog、model availability、quota 状态和错误提示需要同步调整。
- Web、Mobile、TUI 和 self-hosting 文档要一起改。
- 需要覆盖“没有 provider 账号但外部 runtime 仍可用”的情况。

这个改动要同时考虑页面、接口、模型状态和旧账号。已有 Agent 如果正在用这些模型，先提示用户换模型。

### 方案 C 去掉整个模型网关

要去掉整个 LLM gateway，可以先用现有的 `--no-llm` 开关试一次。看模型下拉框少了什么，再检查下面几处。

- `apps/eta/src/llm` 的启动、配置、进程和 provider 实现。
- host 的 `--no-llm` 逻辑及默认行为。
- client contracts 中 provider/account/model/quota 相关类型和 wire op。
- Web/Mobile provider settings、onboarding、model picker 和错误状态。
- TUI `/providers` 和相关命令。
- release seed、集成测试、文档和 self-hosting 说明。
- Eta 自有 runtime 使用的 model lookup 是否仍需要保留最小接口。

这一档会影响网关提供的订阅模型和 API key 来源，适合单独做一次改造。

## 5. 删除前先试这几种情况

### 5.1 Eta 和外部 runtime 分别用哪套授权

Claude Code、OpenCode、Pi、Codex 由 OAR 在执行机器上启动。Eta 自己跑时，按 Agent 选的模型找对应的服务配置。下面几项要分别试。

- external runtime 可能在 CLI 内完成登录。
- Eta runtime 可能需要 provider API key、subscription account 或 gateway。
- 删除 provider account UI 不一定会让 external runtime 失效。
- 删除所有 provider model catalog 可能会影响新建 Agent 的 Eta 默认路径和模型校验。

比如删掉模型设置里的 Codex 账号后，试一个用 `llm:` 模型的 Eta Agent，再试一个用本机 Codex 的外部 Agent。

### 5.2 新建 Agent 还能选什么模型

新建 Agent 默认选 `eta`。关闭 LLM gateway 后，网关提供的模型会从 Eta 选项里消失。配置文件里的其他模型来源可以继续使用。如果默认改成 Claude Code、OpenCode 或 Pi，就要检查执行机器的安装、登录，以及 Web 和 Mobile 遇到不可用时怎么提示。

先列出要留下的模型来源和授权方式，再决定新建 Agent 默认用哪一种 runtime。

### 5.3 数据兼容

已经有 Agent 选了要移除的模型时，先决定旧的账号、模型设置和 Session 数据怎么处理。删字段或接口前查这几项。

- 旧数据是否保留但不再展示。
- 是否需要数据库迁移。
- 已有 Agent 打开时如何处理缺失 provider。
- 旧版本客户端访问新 host 时是否会出现 unknown op。
- 是否需要兼容导出或明确的迁移错误。

## 6. 建议实施顺序

### 第一步 找到用户看到的入口

从设置的菜单和文案找具体页面，列出想去掉的文字、按钮和入口。表上标出它是首次设置、第三方模型授权，还是套餐和额度显示。

### 第二步 先改文案和显示位置

- 清理明确的套餐、包月、会员和购买文案。
- 调整 `/onboard` 标题、说明和导航名称。
- 保留 provider 连接和 API key 能力。
- 同步修改 Web、Mobile、TUI 文档和设置入口。
- 加测试确认首次配置、模型选择和 external runtime 不受影响。

### 第三步 确定要移除的账号类型

如果要取消某一类第三方订阅账号的绑定功能，可以按这个顺序改。

- 先从 client contracts 和 provider registry 标记能力。
- 再隐藏对应 UI。
- 再处理 query/wire op、状态缓存和数据库记录。
- 最后更新文档、测试和 seed 数据。

### 第四步 用新安装和旧数据各试一次

改完后用下面几种情况试一次。

1. 新安装用户可以完成本地首次配置或看到清晰的替代路径。
2. 已有 API key、provider 配置和 Agent 不会因为 UI 删除而无法运行。
3. 已登录的 Claude Code/OpenCode/Pi/Codex runtime 仍能启动 session。
4. 用一个尚未配置模型服务的 Eta Agent 发消息，检查错误有没有告诉用户该添加哪一项。
5. host access token、daemon、MCP OAuth 和插件凭据仍能工作。
6. Web、Mobile、TUI 不再暴露已经删除的入口、命令或文案。

## 7. 最终建议

建议先做方案 A。把首次设置和模型服务写清楚，把套餐和额度显示收进对应账号的详情。

如果接着做方案 B，从要下线的账号类型和模型列表开始圈范围。`account-login.tsx`、`apps/eta/src/llm` 和 `account` 字段都承载实际连接，先按用途查一遍。
