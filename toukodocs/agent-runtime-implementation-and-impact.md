# Agent Runtime 底层实现与改造影响评估

调研日期为 2026-11-18，文档更新于 2026-11-20。

## 1. 发一条消息时，谁在执行？

在聊天里发一句「读一下 README，告诉我怎么启动」。选 Eta 时，Eta 请求模型。如果模型要读文件，Eta 执行工具，再把读到的内容交给模型。选 Claude Code 时，Touko 把这轮消息交给 Claude Code，由它决定怎么读文件和回答。OpenCode、Pi 和 Codex 也通过同一个 OAR 适配器接入。

> 两种方式都用 Touko 的聊天和日志。你选的 runtime 决定谁来处理这一轮消息。

消息排队、会话列表、聊天记录和发给界面的事件由 Eta 管。外部程序的启动、模型参数和工具事件转换主要在 `packages/eta-runtime-oar`。如果只修某个程序的启动或参数，可以先从这里查。

如果你在「新建 Agent」时看到默认选中 Eta，或者选了 Claude Code 后又跳回 Eta，先查 Web 和 Mobile 的创建表单。表单一开始选 `eta`。如果目标机器返回的列表里，选中的外部 runtime 状态不是 `available`，表单会提示并切回 `eta`。第 3 节有具体步骤。

## 2. 后端怎么把消息交给 runtime

### 2.1 SessionManager 怎么找适配器

`SessionManager` 把运行设置交给适配器，从适配器拿到处理消息的对象。 [运行接口](../packages/eta-server/src/runtimes.ts)

- `SessionRuntimeInput` 是 Eta 交给适配器的设置，包括 Session ID、工作目录、要恢复的外部会话 ID、Agent 指令、工具、MCP 服务、启动参数，以及唤醒和收发问答的接口。
- `SessionRuntime` 是适配器交回的结果。`models` 提供模型信息，`delegate` 执行一轮消息，`compact` 可压缩上下文，`dispose` 负责释放资源。
- `SessionRuntimes.open(input)` 根据 runtime ID 判断要不要接手。这个适配器不认识该 ID 时，返回 `undefined`。
- `RuntimeListing.list()` 给创建和设置页面提供安装状态、登录状态和模型列表。下文把这份列表叫作 catalog。
- `composeRuntimes()` 按顺序询问适配器。打开 Session 时用第一个接手的适配器，查询列表时则合并各适配器的结果。

这样 `SessionManager` 可以用同一套代码打开和保存 Session。外部程序怎么启动、怎么返回文字或工具结果，由适配器处理。

### 2.2 OAR 适配器

Touko 通过 `@botiverse/oar` 提供的 runtime 注册表加载下面四种外部程序。 [OAR 入口](../packages/eta-runtime-oar/src/index.ts)

| runtime id | 展示名称    | 当前实现                     |
| ---------- | ----------- | ---------------------------- |
| `claude`   | Claude Code | OAR registry + `OarDelegate` |
| `codex`    | Codex       | OAR registry + `OarDelegate` |
| `opencode` | OpenCode    | OAR registry + `OarDelegate` |
| `pi`       | Pi          | OAR registry + `OarDelegate` |

`createOarRuntimes()` 共用一个 `RuntimeCatalog` 查列表，并为每个 Session 创建自己的 `OarDelegate`。如果 `isRuntimeId()` 不认识传进来的 ID，OAR 就把机会留给后面的适配器。

创建表单和启动代码都会查 runtime 状态。 [状态检查](../packages/eta-runtime-oar/src/catalog.ts)

- 探测命令或安装来源是否存在。
- 获取版本和模型列表。
- 用 `available` 表示可选，`unauthenticated` 表示未登录，`missing` 表示没装，`error` 表示查询出错。
- 列表默认缓存 5 分钟。单个 runtime 查模型，默认最多等 30 秒。
- 启动时如果找不到可用安装，会先重查。重查还是找不到，就报 `runtime_unavailable`。
- 查到没登录时，列表会显示 `unauthenticated`，同时保留找到的安装。新建表单看到这个状态会切回 Eta。底层 `installation()` 仍可拿到安装，实际授权能否通过由后续启动和运行决定。

`OarDelegate` 负责外部程序从启动到退出的过程。 [OarDelegate](../packages/eta-runtime-oar/src/delegate.ts)

- 调 OAR 创建或恢复外部程序自己的会话。
- 把 Eta 配置里的模型和推理强度传给外部程序，对应 model 和 effort。
- 模型或推理强度变了，就关闭这次打开的外部会话，再带着原会话 ID 恢复。
- 外部程序支持 MCP 时，把 Touko 提供的工具和插件的 MCP 服务传给它。外部程序拒绝 MCP 时，适配器会跳过这一步，并写一条警告。
- 把外部程序报告的回复、工具调用、工具结果、错误和用量转换为 Eta 的聊天事件和记录。
- 外部程序可以用 `wake` 让 Touko 启动一轮，也可以用自己的方式压缩上下文。
- 处理进程退出、取消和重启。确认原生会话丢失时，适配器可以新开一个会话。

这四种 runtime 共用上面的打开、执行和关闭流程。遇到某一个程序特有的问题，还要往下看 `@botiverse/oar` 里对应的实现。

### 2.3 ACP 适配器

自己配置的外部 Agent 走 ACP 适配器。 [ACP 入口](../packages/eta-runtime-acp/src/index.ts)

- 从本机 `~/.touko/acp.json` 读取 agent 配置。
- 每个配置项形成一个 `acp.<id>` runtime。
- `AcpDelegate` 通过 stdio 启动外部进程，并使用 ACP 的 `session/new`、`session/resume`、`session/load`、`session/prompt` 和 `session/cancel`。
- ACP agent 自己声明 MCP、系统提示、session resume 和权限能力。
- ACP Agent 缺少 HTTP MCP 支持时，可能用不了主机工具。适配器会写一条警告。
- ACP 的 permission request 不会进入 Eta Inbox 等待用户批准。在有效且未取消的 prompt 中，delegate 选择 agent 提供的 `allow_once`/`allow_always` 选项，否则返回 cancelled。若后续 runtime 改造要统一权限体验，这属于需要单独评估的安全边界。

用同一个接口打开两种 Agent，仍要分别看它们支持哪些工具、会话恢复和权限操作。

### 2.4 主机和执行机器在哪里加载适配器

主机和 daemon 都能加载这些适配器。daemon 是在执行机器上运行的后台程序。

- `apps/eta/src/host.ts` 在主机加载 OAR 和 ACP，并把列表交给产品服务和后端。
- `apps/daemon/src/node.ts` 在 daemon 所在的机器加载 OAR 和 ACP，并在那台机器上启动 Session。
- `packages/eta-server/src/manager.ts` 按 Session 的 runtime 创建 `delegate`，保存外部程序的会话 ID。
- `packages/eta-server/src/store.ts` 保存 `runtime`、`runtimeSession` 等运行信息。
- `apps/eta/src/migrations/0039-agent-runtime.sql` 为支持外部 runtime 的 Agent 和 Session 更新数据库。

下面从创建表单出发，跟到外部程序和聊天记录。

```text
Web/Mobile 选择 Agent runtime
        |
        v
Agent metadata: runtime + model + machine
        |
        v
主机或 daemon 打开 Eta session
        |
        v
SessionManager -> composeRuntimes().open(input)
        |
        +--> OAR: claude / codex / opencode / pi
        |
        +--> ACP: acp.<id>
        |
        v
SessionRuntime.delegate 负责外部进程和 native session
        |
        v
Eta journal / bus / inbox / transcript / client wire
```

### 2.5 Eta 内建 runtime 的执行链路

跟这条流程前，先看清界面和代码里这几个名字指什么。

- **Agent** 是一份保存好的设置，包括名字、指令、角色、runtime、模型和工作目录。
- **Conversation** 是产品里的对话。它会关联一个或多个 Agent。
- **Session** 是一次可恢复的运行上下文，保存 transcript、配置、任务状态和 runtime session id。
- **Runtime** 决定由谁驱动模型和工具循环。`eta` 使用 Eta 自己的 Runner。`claude`、`opencode`、`pi` 则把生成委托给外部 agent。
- **Model/provider** 是模型请求的来源。Eta 的 Runner 通过 provider 接口请求模型。外部 runtime 可能使用它自己的 provider 配置。

以「读 README」为例，Eta 会先排队，再一边读模型的回复，一边按需执行工具。过程里可以取消，聊天记录会保存。代码按下面的顺序工作。

```text
客户端发消息
  -> SessionManager 找到或打开 session
  -> Kernel 把消息放入 inbox
  -> RunPump 发现有待处理消息，调用 Runner.run()
  -> Runner 接收 inbox 内容、组装本轮上下文
  -> KernelModels.streamSimple() 请求模型并读取流式结果
  -> 如果模型返回工具调用，ToolService 执行工具并把结果交回 Runner
  -> Runner 继续下一轮，直到模型结束、预算耗尽或发生错误
  -> JournalingService 把消息/用量等写入 SessionLog
  -> sessions.<id> 将运行事件和状态推送到 Web/Mobile/TUI 客户端
```

下面按文件找每一步。

1. `packages/eta-server/src/manager.ts` 读取 Session 的运行设置，选择 Eta 或外部 runtime，再把模型、工具、工作目录和存储交给打开 Session 的代码。
2. `packages/eta-harness/src/open.ts` 从 `SessionLog` 恢复历史、设置、目标和任务。它创建这个 Session 的 `Kernel`，再接上工具、提示词、上下文压缩、记忆、`Runner` 和 `RunPump`。
3. `packages/eta-core/src/kernel/kernel.ts` 管待处理消息、设置、目标、角色、任务和工具。新消息先由它接收，再进入 `inbox` 队列。
4. `packages/eta-harness/src/pump.ts` 在新消息到来或上次运行结束时检查队列，对应 `inject:received` 和 `turn:run-end`。`RunPump` 已启动、`Runner` 空闲、队列里有消息时，它才启动下一次运行。
5. `packages/eta-core/src/kernel/runner.ts` 找到当前模型和可用工具，再用 `takeTurn` 发起一轮生成。模型要求读文件时，`Runner` 执行工具，并把输出送回模型。收尾时，它还会看队列、后续消息、轮数限制和错误。
6. `packages/eta-core/src/kernel/generation.ts` 用 `KernelModels.streamSimple()` 读取模型返回的流，也处理重试、流中断和上下文超长。`packages/eta-core/src/kernel/providers.ts` 提供 `getModel`、`streamSimple`、`completeSimple` 三个方法。具体怎么连接模型服务、用什么凭据由外层处理。
7. `packages/eta-harness/src/journaling.ts` 按事件顺序保存消息、用量、失败、中断和压缩记录。`Runner` 收尾时调用 `flush()`，等待排队的日志写入。
8. `packages/eta-server/src/bundled/sessions.ts` 把运行事件和最新状态放到 `sessions.<id>` 消息流。Web、Mobile 和 TUI 从这个接口更新界面。

#### 外部 runtime 和 Eta 内建循环的区别

运行 Claude Code 时，消息照样进入 `Runner.run()`。Eta 管本轮的开始、待处理消息、取消和日志。接下来 `Runner` 调用 `delegate`，把开场消息、工具、设置、读队列和发送事件的接口交给它。OAR 或 ACP 驱动外部程序，再把回复和工具事件转回 Eta。

用 Eta 时，提示词、模型和工具循环、上下文压缩都由 Eta 编排。用 Claude Code、OpenCode 或 Pi 时，这些行为由各自的程序决定。查工具授权、MCP 或旧聊天恢复的问题时，要拿出问题的那一个 runtime 来试。

#### 运行位置补充

如果 Agent 在另一台机器上运行，先到那台机器查 Claude Code 或 OpenCode 的安装和登录状态。Eta 内建 `Runner` 在 daemon 上仍用 `KernelModels`，但 daemon 的 `apps/daemon/src/models.ts` 会通过 `model.stream` 把请求转给主机。主机的 `apps/eta/src/machines/service.ts` 加上模型凭据、请求模型服务，再把流式结果回传。模型密钥由主机持有，外部程序在执行 Session 的机器上启动。

#### 对改造范围的含义

| 改造目标                                                              | 主要边界                                                                             | 影响判断                                                                                    |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| 修复 Claude/OpenCode/Pi 某个协议映射、进程启动或原生 session 恢复问题 | `packages/eta-runtime-oar` 及对应 runtime 测试                                       | 低到中。只要不改变 delegate 契约，通常不需要改 Eta 内建循环                                 |
| 改变 runtime 如何把流、工具、取消和 native session 翻译给 Eta         | OAR delegate、`packages/eta-core/src/kernel/delegate.ts` 契约、`eta-server` 集成测试 | 中。delegate 是共享边界，事件漏报或语义变化会影响所有外部 runtime 和 session 观察者         |
| 改变 Eta 自己的 prompt、retry、工具循环或 compaction                  | `eta-core` runner/generation、`eta-harness` prompt/compaction 和内建 runtime 测试    | 中到高。影响所有 `runtime: eta` session。若改到共享 bus/delegate 语义，还会波及外部 runtime |
| 改变创建 Agent 的默认 runtime 或不可用时是否回退                      | Web/Mobile 创建表单和产品策略测试                                                    | 中。不属于 OAR adapter 的底层修复                                                           |
| 改变 Agent 的 runtime id、已有 session 的 resume/migration 规则       | Agent/session 数据契约、store/migration、manager、runtime adapter 和客户端           | 高。涉及持久化兼容及对话连续性                                                              |

例如，只有 Claude Code 启动参数错了，可以把改动放在 OAR 的对应分支。外部工具权限、恢复旧会话和新建默认值分别走不同代码，评估范围时要先对准实际出问题的那一步。

## 3. 为什么新建 Agent 会选回 Eta？

### 3.1 新建 Agent 默认值

Web 的 `apps/web/src/components/workspace/create-agent-wizard.tsx` 和 Mobile 的 `apps/mobile/src/features/create/NewAgent.tsx` 都把新建 Agent 的默认 runtime 设置为 `eta`。

- Eta runtime 必须有显式 model。表单会从上次使用的 model 或可用 provider model 中预选。
- 外部 runtime 使用其自身的默认 model，因此 model 可以为空。
- Web/Mobile 会先查询目标 machine 的 runtime catalog。
- 对未保存的草稿，如果外部 runtime 的状态不是 `available`，表单会设置提示，并把 runtime 改回 `eta`，同时清空 model。

例如，你选了 Claude Code，随后把 Agent 切到一台没装 Claude Code 的机器。列表回来后，表单会提示，改选 Eta，再让你挑 Eta 使用的模型。

1. 如果没留意提示，提交时保存的 runtime 可能已经是 Eta。
2. 如果打算先保存 Agent，过一会儿再去装 Claude Code，这个创建表单目前会先改选 Eta。

### 3.2 编辑已有 Agent

`apps/web/src/components/workspace/agent-editor.tsx` 以已有 Agent 的 `agent.runtime` 作为默认值。它不会因为 catalog 暂时不可用就把已保存 runtime 自动替换成 Eta。保存时只对 Eta 强制要求 model，external runtime 保留自己的默认 model 语义。

要改初始选项，先改新建表单。还要看 [Agent 存储](../apps/eta/src/agents/store.ts)，其他调用方创建 Agent 时如果没传 runtime，服务端也会填 `eta`。

### 3.3 Session resume 与 runtime 切换

`runtime` 记录 Session 由哪个程序处理。`runtimeSession` 记录那个程序自己的会话 ID。daemon 打开已有 Session 时，会核对请求和已保存记录用的是不是同一个 runtime。

- runtime 不一致时，旧 session 不被当作新 runtime 的 session 复用。
- native session id 用于同一 runtime 的 resume。
- runtime 不再可用、native session 丢失或协议不支持恢复时，可能从新 runtime session 开始，但 Eta journal 仍保留。
- model/effort 变化通常通过关闭当前外部 session、带原 session id 重新打开来实现，历史仍在 Eta transcript 中。

比如把已保存的 Agent 从 Claude Code 改成 OpenCode 时，要看新运行如何选 Session，以及旧聊天怎么打开。执行程序自己的会话 ID 要交回原来的程序。

## 4. 改一处会影响哪些地方

| 改造类型                                          | 主要文件/模块                                                              | 耦合度 | 说明                                                       |
| ------------------------------------------------- | -------------------------------------------------------------------------- | ------ | ---------------------------------------------------------- |
| 修复 Claude/OpenCode/Pi 的 OAR 启动参数或事件翻译 | `packages/eta-runtime-oar/src/index.ts`、`delegate.ts`、`models.ts`        | 低     | 主要是 adapter 内部，需覆盖 OAR runtime 测试               |
| 修复安装探测、登录状态、模型 catalog              | `packages/eta-runtime-oar/src/catalog.ts`、`packages/eta-runtime-oar/test` | 低到中 | 会影响创建/编辑页面可选项和状态文案                        |
| 改变外部 runtime 的默认 model/effort              | OAR delegate、models、client model selector                                | 中     | 需要确认 runtime 默认值和 Eta `model` 字段的映射           |
| 改变 session resume、进程重启或 compaction        | `delegate.ts`、`eta-server/manager.ts`、daemon session 流程                | 中到高 | 影响历史连续性、取消、后台唤醒和 transcript                |
| 把新建 Agent 默认改为 Claude/OpenCode/Pi          | Web、Mobile、catalog、创建测试                                             | 中     | 两端创建时要处理目标机器不可用、未登录和未选模型的情况     |
| 外部 runtime 不可用时不再回退 Eta                 | Web/Mobile 创建表单、错误展示、创建 API                                    | 中     | 会改变用户可见行为和创建时机，建议保留明确状态而非静默切换 |
| 修改 runtime id 或迁移已有 Agent                  | client contracts、数据库迁移、session store、resume                        | 高     | 需要数据迁移、旧 id 兼容和回滚策略                         |
| 改变 OAR/ACP 组合顺序                             | host、daemon、composeRuntimes、catalog                                     | 中     | id 冲突时第一个 adapter 获胜，顺序是行为的一部分           |

### 总体判断

只改协议适配时，影响一般是低到中，主要查 `packages/eta-runtime-oar`，再用 `eta-server` 和相关适配器的测试看消息、工具和错误能不能照常传回来。

改新建 Agent 的默认选项，是中等改动。Web、Mobile、可用列表、模型校验和测试要一起看。改已有 Session 的运行方式风险更高，要另外验证旧会话和数据。

## 5. 后续改造建议

### 阶段 A 先确认哪些行为要测

改代码前，先检查下面这些行为有没有测试。

- OAR runtime id 的认领和未知 id 的交给下一个 adapter。
- 安装缺失、未登录、模型查询超时和 runtime 进程退出的错误语义。
- native session id 的 remember/resume。
- model/effort 变化后的重新打开。
- host tools、MCP、取消和 runtime 自发 turn。
- `composeRuntimes()` 的顺序和 catalog 合并。

现有重点测试目录包括 `packages/eta-runtime-oar/test`、`packages/eta-runtime-acp/test`、`packages/eta-server/test`、`apps/daemon/test` 和 `apps/eta/test`。

### 阶段 B 调整底层适配器

先处理 OAR 的启动、状态检查和事件转换。改完按下面几项检查。

- `runtime` id 不变。
- `runtimeSession` 仍然可 resume。
- Eta transcript 仍是用户可见记录。
- runtime 不可用时仍返回可诊断的 `runtime_unavailable`。
- 不在 adapter 内把外部 runtime 静默替换成 Eta。

这一轮优先跑适配器、服务端接口和 daemon 的相关测试。

### 阶段 C 决定创建表单怎么选

如果想默认优先用外部 runtime，可以按下面的规则实现。

- 根据执行机器返回的列表选默认 runtime。
- catalog 未返回时显示“尚未确认”，不要直接当作外部 runtime 不存在。
- 用户主动选择外部 runtime 后，如果不可用，保留选择并阻止提交，或保存为不可运行状态并在运行时提示。
- 只有用户明确选择 Eta 时才清空外部 model。
- Web 与 Mobile 共用同一套策略测试，避免两端 fallback 不一致。

## 6. 验收标准

改完后，按下面的场景各走一遍。

1. Claude Code、OpenCode、Pi 在已安装且已登录的机器上均能创建 session、发送多轮 prompt、恢复历史。
2. model、thinking level、MCP 和 host tools 的行为与 Eta transcript 一致。
3. 外部进程退出、取消、网络/协议错误和 native session 丢失时，错误可诊断，且不会静默换成另一个 runtime。
4. 未安装或未登录时，catalog 状态和创建页面行为明确，不会把用户已选 runtime 无提示地改掉。
5. 已有 Eta session、已有 OAR session、已有 ACP session 的数据可继续打开。runtime id 变更有迁移或兼容策略。
6. 在 Web 和 Mobile 各试一次创建。在主机和 daemon 各打开一次 Session，核对 runtime 选择和 Session 复用规则。

## 7. 风险清单

- 外部 runtime 的登录状态由执行机器上的程序决定。启动失败时，重新检查目标机器的登录状态。
- 同一个 Eta session 同时承担 Eta transcript 和 native session，任何 resume 失败都可能造成“日志还在但外部上下文丢失”的体验差异。
- 重命名前先查有哪些 Agent 和 Session 保存了旧 runtime ID 或模型名，再准备数据迁移。
- OAR 与 ACP 的能力集合不同，尤其是 MCP、权限和 session load/resume，不能用一个“所有 runtime 都支持”的假设覆盖。
- 列表带缓存，也需要等待查询返回。表单加载时显示「正在检查」，查完再提示安装情况。
