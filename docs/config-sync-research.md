# DeepSeek Harness 配置与数据同步插件调研

> 调研日期：2026-12-22  
> 调研对象：VS Code 内置 Settings Sync，以及 DeepSeek Harness（下称 DSH）社区已有的配置/数据同步插件。  
> 运行环境：DSH `0.3.0-rc.4`。本次只做调研，没有安装第三方插件、修改 DSH 配置或编写插件代码。  
> 2026-12-23 更新：产品决策、架构/协议设计和界面原型见 [config-sync-design.md](./config-sync-design.md)。

## 结论摘要

1. **VS Code 的配置同步不是“把配置文件传到云上”，而是按资源类型的同步引擎。** 设置、快捷键、Snippets、Tasks、MCP、Extensions、Profiles、Prompts/Instructions 等各自有序列化与合并逻辑；客户端以“上次同步内容”为 base，对本地/远端做三方比较，能自动合并的非冲突项直接合并，冲突项进入差异编辑器由用户处理。
2. **DSH 0.3.0-rc.4 没有内置的用户配置同步服务。** 官方能力集中在 profile/插件管理、配置编辑、凭据、账号登录和会话导入；DeepSeek 账号的历史对话导入是一次性的，不是持续同步。同步需要完全由插件实现。
3. **DSH 社区在这一方向上已经非常拥挤。** npm 上能检索到大量配置/备份/Git/WebDAV 同步包；它们主要集中在“把本机 DSH 数据抓成 Git 快照或加密包，在另一台机器恢复”。“真正的资源级持续同步”较少：`@zlink-cloudtech/dsh-settings-sync` 最接近 VS Code 的形态，`dsh-webdav-sync` 的按部分三方合并、`dsh-sync` 的逐行审查、`@anime-fan-5903/dsh-sync` 的资产级同步与加密也值得借鉴。
4. **最值得做的差异点不是再做一个“一键上传 Git”。** 而是：
   - 按 DSH 的真实语义（profile 分层、row id、整行 config 覆盖）做资源级三方合并；
   - 运行中通过 DSH 官方服务安全写回，或明确排队到退出/下次启动，避免直接覆盖正在使用的 `cordis.patch.yml`；
   - 明确的本地专属范围、凭据边界、可执行配置确认；
   - 真正的后台同步、跨 profile 支持、版本恢复与冲突 UX。
5. **建议先把它定位成“配置同步引擎”，而不是“整机备份插件”。** 第一版只收当前 profile 的可移植配置，默认不同步会话、凭据、`node_modules`、缓存与设备路径；后续再按分区加入 Skills/指令、插件数据、加密凭据。存储后端应抽象成“清单 + 资源版本 + 条件写入”的接口，先决定是做专用同步服务，还是 WebDAV/S3 自托管。

---

## 1. 调研范围与方法

### 1.1 证据来源

- VS Code 官方 Settings Sync 文档及微软 VS Code 仓库 `main` 分支的同步实现（`src/vs/platform/userDataSync/`）。
- DSH `0.3.0-rc.4` 安装包内的用户/开发文档，以及运行中通过 Service/Event 目录读到的可用接缝（`settings`、`configEditor`、`pluginManager`、`credentials`、`webServer` 等）。
- npm registry 搜索与各插件包元数据（版本、发布时间、下载量、引擎声明），以及下载到临时目录的包内 README/source。**没有安装或运行这些插件**，因此不构成功能、兼容性或安全审计。
- npm 月下载量取调查日的 last-month 数据，只作相对活跃度参考，不代表用户数或质量。

### 1.2 局限

- DSH 社区包更新很快，搜索还包含 `dsh-sync`、`dsh-config-sync` 等大量同名或近似名包；本文只选机制上有代表性的样本，不穷举。安装时必须以完整作用域/包名和版本为准。
- 插件 README 中的“支持 DSH 0.3 / 跨平台 / 自动同步”等声明未逐项复测。多个包没有声明 `engines.dsh` 上限，或仍以 0.1/0.2 为验证基线，采用前应按当前安装版本单独验证。
- VS Code 的同步资源集合在持续增长（当前文档已包含 MCP Servers、Profiles、Prompts and Instructions）；本文以 2026-12-22 的文档和源码为准。

---

## 2. VS Code Settings Sync 是怎么做的

### 2.1 产品行为

官方文档将可同步数据定义为以下类别（摘要）：

| 类别 | 同步内容 | 明确不同步/限制 |
|---|---|---|
| Settings | 用户设置，排除 `machine`、`machine-overridable` 范围以及被忽略项 | 需要按设备区分的设置留在本地 |
| Keyboard Shortcuts | 用户快捷键 | 默认按操作系统分开同步，可用 `settingsSync.keybindingsPerPlatform` 改为跨平台一致 |
| Snippets | 用户 snippets | — |
| Tasks | 用户级任务 | 工作区任务不同步 |
| MCP Servers | 用户 profile 的 MCP 服务器配置 | — |
| UI State | 显示语言、活动栏/面板布局、最近命令、通知“不再显示”等 | — |
| Extensions | 已安装扩展，以及内置/已安装扩展的全局启用状态 | 不同步到 Remote 窗口（SSH、Dev Container、WSL） |
| Profiles | Profile 及其选中类别中的数据 | 最多同步 20 个 profile |
| Prompts and Instructions | 用户 profile 中的 prompt 文件与本地 agent instructions | — |

来源：[VS Code Settings Sync 文档](https://code.visualstudio.com/docs/configure/settings-sync)。

其他关键行为：

- **登录与存储**：使用 Microsoft 或 GitHub 账号；官方文档明确**不支持自定义后端或服务**。Stable 与 Insiders 默认使用不同服务，需要手动切换才共享。
- **首次启用**：登录后自动合并本地与云端数据；合并不了才要求解决冲突。
- **冲突解决**：支持“采用本地/覆盖远端”“采用远端/覆盖本地”，或打开 diff 编辑器人工编辑合并结果。
- **备份与恢复**：本地备份按类别保存时间戳 JSON，保留约 30 天；远端每个类别保留最近 20 个版本；支持查看“已同步设备”并远程关闭某台设备。
- **大小/兼容限制**：Settings、快捷键、用户 Tasks 各自不得超过 100 KB；Profile 最多 20 个；Insiders 的较新数据可能让 Stable 自动关闭同步。
- **凭据存储**：桌面端的身份认证信息存放在操作系统凭据库（keychain/keyring 等）；这是认证信息，不是同步内容的端到端加密层。

`VS Code 的 Settings Sync 与 Settings Sync extension 不是同一实现`：官方 FAQ 明确说明第三方 Settings Sync 扩展（Shan Khan）是用私有 GitHub Gist 存配置的独立项目，与内置功能无关。这说明“配置同步”在 VS Code 生态里也存在两条路线：内置专用服务，以及扩展自建存储。

### 2.2 代码结构：按资源同步，而不是按文件备份

从实现看，核心不是通用水印/文件镜像，而是：

- 一个同步资源枚举：`settings`、`keybindings`、`snippets`、`prompts`、`tasks`、`mcp`、`extensions`、`globalState`、`profiles` 等（见 [`userDataSync.ts`](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/userDataSync.ts)）。
- 每个资源有自己的 `IUserDataSynchroniser` 实现（设置、快捷键、Snippets、扩展、MCP 等分别实现，见 [`userDataSyncService.ts`](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/userDataSyncService.ts)）。
- 每个资源有自己的序列化/合并器。例如设置是逐配置项的三方合并，键绑定是专门的关键字/平台合并，扩展是“扩展清单 + 启用状态”的集合合并。

#### 2.2.1 三方合并

设置的合并逻辑在 [`settingsMerge.ts`](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/settingsMerge.ts)：

- 输入是 `baseContent`（上次同步的内容）、`originalLocalContent`、`originalRemoteContent`。
- 一边相对 base 没变化、另一边变了：直接传播变化。
- 两边都改了同一个键：产生冲突，保留本地/远端两份值；如果用户给了 `resolvedConflicts`，把选择写回合并结果。
- 一边删除、另一边更新同一键：也是冲突。
- 合并时会排除 machine 范围设置、被 `settingsSync.ignoredSettings` 排除的设置，以及扩展配置声明 `ignoreSync` 的项。
- 结果不是直接覆盖文件，而是先产生本地/远端的预览，再由同步任务 apply。

这解释了为什么同步设置比同步 JSON 文件安全：同样一个 `settings.json`，只改了互不相同的键时可以在语义层合并，而不是整文件冲突。

#### 2.2.2 后台同步

[`userDataAutoSyncService.ts`](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/userDataAutoSyncService.ts) 显示：

- 本地资源变化会触发异步同步，并对触发做节流/退避；
- 有周期检查，也考虑计量网络、连续失败、会话过期、服务端限流、令牌失效等状态；
- 失败时可能进入退避或自动关闭，而不是无限重试。

与“点一下上传”相比，后台同步和错误状态管理是 VS Code 体验的重要部分。

#### 2.2.3 远端存储协议

从 [`userDataSyncStoreService.ts`](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/userDataSyncStoreService.ts) 可看到协议的几个关键点：

- 有 `manifest`，返回资源最新版本引用（ref）以及会话/集合信息。
- 资源读取/写入是分开的：读 `latest` 可带 `If-None-Match` 使用缓存；写资源时可带 `If-Match`，版本不匹配会被拒绝，避免静默覆盖。
- 资源内容有独立的版本 ref；Profile 使用 collection 区分不同 profile 的数据。
- 有本地版本存储与基础的操作/错误模型（资源、Profile、操作 ID、执行 ID 等）。

这是一种**带条件写入的版本化资源存储**，不是简单的“覆盖上传文件”。

#### 2.2.4 本地备份与远端版本

[`userDataSyncLocalStoreService.ts`](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/userDataSyncLocalStoreService.ts) 显示本地按资源类别保存时间戳 JSON 快照；官方文档说明本地保留约 30 天，远端保留最近 20 个版本。结合“已同步设备”资源，可完成回溯、换机恢复、远端关闭某台设备。

#### 2.2.5 扩展与 Profile 的处理

- 扩展同步的是“安装清单 + 全局 enablement”，由客户端在目标机器上安装扩展，不复制扩展的安装目录。
- Profiles 是一个独立同步资源：Profile 清单以及每个选中类别的数据通过 collection 管理，因此最多 20 个 profile。
- 设置/扩展的 machine 范围、忽略规则是同步边界的一部分，不是事后过滤。

#### 2.2.6 安全边界

- **按作用域排除**：`machine` / `machine-overridable` 设置不同步，可再配置 `ignoredSettings`；扩展可配置 `ignoredExtensions`。
- **扩展贡献可声明 `ignoreSync`**：来自扩展 manifest 的配置需要声明不同步时，会自动进入忽略列表（[`userDataSync.ts`](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/userDataSync.ts) 中的默认忽略项逻辑）。
- **认证信息走 OS 凭据库**，不是明文配置。
- **没有宣称端到端加密**：官方文档只说明认证信息的凭据库；源码中同步内容由客户端准备成 JSON/文本，通过账号服务存取，未看到客户端加密层。它依靠账号服务、传输与作用域控制，而不是“服务端看不到内容”的 E2E 模型。
- **不提供自定义后端**，因此也没有开放“第三方同步存储提供者”的公共扩展点。DSH 插件无法直接复用 VS Code 的同步服务，只能借鉴它的模型与交互，并自建存储/协议。

### 2.3 可迁移的设计经验

1. **资源类型化**：先定义“有哪些逻辑资源”，再定义每个资源的采集、合并和应用；不要把整个目录当一种资源。
2. **base + local + remote 三方模型**：必须保存上次同步点；只有上次同步点才能判断“谁改了哪部分”。
3. **合并器按资源定制**：设置按 key、快捷键按平台、扩展按包标识、YAML patch 按 row id；不要用统一的通用 diff 替代全部语义。
4. **先预览、后应用**：冲突必须可见，未冲突的变化也最好能量化预览。
5. **存储协议要有版本与条件写入**：版本号/ref + `If-Match` 是并发安全的最小要求。
6. **本地专属是产品能力**：作用域、忽略列表、设备级配置不是配置文件的杂物，而是同步模型中的一等公民。
7. **后台同步与备份/设备管理是完整产品的一部分**：只有“上传/下载”按钮不够。
8. **可执行变更单独处理**：VS Code 里扩展安装会影响运行环境；DSH 里插件包和 patch 甚至能执行代码，风险只会更高。

---

## 3. DSH 的配置与数据模型

### 3.1 官方能力边界

在 DSH `0.3.0-rc.4` 的安装包文档和已启用官方组合包中，未发现内置的“用户配置跨设备同步”服务或命令。相关官方能力是：

- profile/插件安装、启停、组合；
- 设置页和 `configEditor` 对配置的编辑与持久化；
- 凭据服务与登录；
- DeepSeek 账号历史对话导入（**一次性导入**，后续不会自动同步；见 `docs/user/guide/deepseek-chat-import.zh.md`）。

因此，同步插件需要自己解决：采集、合并、存储、冲突、应用、恢复、安全边界。

### 3.2 profile、patch 与配置写入

DSH 的 profile 是位于 `$DSH_HOME/profiles/<name>` 的可启动组合：

- `package.json`：profile 的依赖、按顺序排列的 `dsh.profile.bundles`。
- `cordis.patch.yml`：用户自己的 patch 层。
- `cordis.yml`：profile 根组合入口（当前版本通常为空；官方要求编辑 `cordis.patch.yml`，而不是 `cordis.yml`）。
- `pnpm-lock.yaml`、`pnpm-workspace.yaml`、`node_modules`：包管理与安装产物，由 pnpm 重建。

加载顺序（官方文档）：

1. 各组合包的 patch，按 `bundles` 顺序；
2. profile 自己的 `cordis.patch.yml`；
3. `$DSH_HOME/cordis.patch.yml`（home 级、机器本地偏好）；
4. 命令行 `--patch` overlay，按参数顺序。

后面的层按 row 覆盖前面的层，而且 **patch 对某行 `config` 是整值替换，不是深度合并**。这带来几个直接约束：

- 合并 `cordis.patch.yml` 不能简单地按 YAML 文本行 diff；至少应按 row 的 `id` 对齐；同一个 row 的配置是完整对象。
- 如果 home patch 覆盖了 profile 中的同一 row，profile 里的改动可能根本不生效；同步模型必须理解“最后生效的层”。
- `!!js` 表达式、注释、引号、缩进、bundle 顺序都可能影响语义；不能把 YAML 转成普通 JSON 后再序列化丢回去。
- `package.json` 的 `dsh.profile.bundles` 顺序有意义；合并依赖时要保留层顺序。

官方开发约束进一步要求：**插件代码不要自行读取、过滤、重写活动 profile 的 `cordis.patch.yml`**，应通过 `configEditor` 修改；后者会保留其他行/注释与 `!!js`、验证候选配置，并与其他 profile 修改串行化。但写回层有一个重要细节：**如果 home patch 覆盖了该条目，`configEditor` 会把配置保存到 home patch（影响该 home 下的所有 profile），而不是写回 profile patch**；由 home patch 或命令行 overlay 新增的条目无法通过它保存，CLI overlay 也可能阻止编辑。`settings` 服务提供 `update`/`replace`/`mutate`，都带 `expectedRevision`；三者的语义不同：`update` 合并提交字段，`replace` 会先把即时字段重置为继承配置再应用提交值，只有 `mutate` 明确承诺保留客户端响应中未包含的 secret 值。`dsh-settings` 文档还说明：旧版 home 下的 `settings.yaml` 是启动时一次性导入的遗留格式，0.3 的日常设置写入的是 profile patch（或 home patch 中被覆盖的那一层）。

这一点对自研插件非常重要：**文件级备份插件可以直接读写文件，而“像 VS Code 一样的实时配置同步”必须处理 DSH 自己的写入路径、写回层级和并发模型。** 即便使用 `configEditor`，也不能假设改动一定落在 profile patch。



### 3.3 需要区分的数据面

| 数据 | 典型位置/形态 | 可移植性 | 建议 |
|---|---|---|---|
| Profile 依赖与 bundle 列表 | `profiles/<name>/package.json` | 高，但可能有 `link:` / `file:` 本地依赖 | 同步声明；本地路径依赖需显式处理或剥离 |
| Profile patch | `profiles/<name>/cordis.patch.yml` | 高，但含插件配置、可执行 row，可能内嵌秘密 | 资源级同步；支持 row 级合并、冲突与确认 |
| Home patch | `$DSH_HOME/cordis.patch.yml` | 中；文档称机器本地偏好，且会覆盖 profile | 不默认整文件同步；只同步显式允许的可移植 row，并做层级判定 |
| 包管理产物 | `pnpm-lock.yaml`、`pnpm-workspace.yaml`、`node_modules` | 锁文件可重建；workspace 策略影响安装脚本权限 | 不同步 `node_modules`；锁文件重建；workspace 策略作为高影响配置 |
| 凭据 | `$DSH_HOME/.credentials.yaml`、`.env`、OAuth 状态 | 高敏感；不同环境常不通用 | 默认不同步；如支持则单独、显式、加密 |
| 插件配置/数据 | 各插件自行选择 `$DSH_HOME/...`、profile 内文件或 storage | 无统一格式；部分为可变状态/大文件 | 按路径显式 opt-in；按不透明单元处理 |
| Skills / 全局指令 / Preset | `$DSH_HOME/skills`、`AGENTS.md`、agent preset 目录等 | 较高，但可能含脚本/本机路径 | 可做第二阶段资源；脚本类内容需确认 |
| 工作区登记 | `storages/workspace.json` | 低：绝对路径、设备状态 | 默认不同步；如需同步必须路径重映射 |
| 会话/附件/投影缓存 | `sessions/`、`attachments/`、`storages/session_projcache/` | 低/体积大/追加语义 | 不放进“配置同步”；应独立会话同步方案 |
| 运行时/缓存/浏览器数据 | `dsh-runtimes/`、`cache/`、`logs/`、`node_modules/`、browser profiles | 低，可重建或含登录态 | 不同步 |

补充几点实测/文档要点：

- DSH 自己的凭据是分离的：模型密钥存 `$DSH_HOME/.credentials.yaml`，配置里通常只保存引用（如 `apiKeyEnv`）。但**不能假设所有第三方插件都遵守这一点**：插件可以把连接密码、令牌直接写进自己的 config，或把 OAuth token 放到别的路径。因此“排除 `.credentials.yaml`”并不等于“没有秘密”。
- 插件数据没有统一的官方 manifest 声明；社区里出现了插件自定义声明（例如 `dsh-webdav-sync` 的 `dsh.webdavSync.configFiles`）或由用户手动选路径。要自动覆盖第三方插件数据，需要一份受控的路径/声明协议，而不是全盘扫描 `$DSH_HOME`。
- 当前安装的 profile 名是自定义的（不是固定的 `web` / `desktop`），`DSH_HOME` 也可能被重定向。同步插件不能硬编码 `~/.dsh`、`web`、`desktop` 或平台路径，必须从当前 host/profile 上下文解析。
- 运行中可用的官方服务很关键：`settings`（表单值、`mutate` 保留未提交的 secret、改配置、revision）、`configEditor`（完整 config、行插入/删除、锁定与验证）、`pluginManager`（安装/启停/删除 bundle，带兼容性检查与回滚）、`credentials`（凭据引用/记录）、`webServer`（本地路由与鉴权）。现有较新的插件已在用这些服务；旧插件则大量直接读写文件。

### 3.4 可用的触发与观察点

从运行中的事件目录看，DSH 没有单一的“任意 profile 配置文件变化”事件，但有可用于同步的组合信号：

- `settings/document-updated`：设置表单值或页面策略变化；
- `plugin-manager/changed`：插件、bundle、组合变化；
- `plugin-manager/install-*`：安装过程与结果；
- `credentials/reference-updated`、`credentials/record-updated`：凭据变化；
- `app-boot/config-reload`：profile patch 重载完成；
- `hmr/change` / `hmr/reload`：文件变化与模块替换；
- `fs/observed`：文件系统的观察事件（取决于上层是否使用统一的 fs 服务）。

若要覆盖直接手改 YAML 的情况，通常仍需文件观察/轮询作为兜底；只监听 settings 事件会漏掉手工编辑。

---

## 4. DSH 社区插件全景

### 4.1 代表性实现

下表按“配置同步优先”挑选，包含少量不同路径的代表；版本/下载量为 2026-12-22 的 npm 数据。

| 插件（版本，近 30 天下载） | 存储/后端 | 同步范围 | 合并与冲突 | 应用形态 |
|---|---|---|---|---|
| [`@zlink-cloudtech/dsh-settings-sync`](https://www.npmjs.com/package/@zlink-cloudtech/dsh-settings-sync) `0.8.0`（约 2.6k） | Git 仓库或 WebDAV；本地始终用 Git 保存快照 | 当前 profile 的 `package.json`、`cordis.patch.yml`、`pnpm-lock.yaml`、`pnpm-workspace.yaml`，可选显式插件数据 | 以上次上传为 base；patch 按 row id 合并，`package.json` 结构化合并；同 row 两边改动保留本地并报告 | Host 内写入 + 备份 + 安装依赖，要求重启；支持回滚 |
| [`dsh-profile-config-sync`](https://www.npmjs.com/package/dsh-profile-config-sync) `0.9.1`（约 6.4k） | Git 或 WebDAV | README 称 12 组：profile、提示词、Skills、预设、插件设置、记忆、插件数据、额外路径、工作区、会话等 | 快照 + 逐文件冲突时选本机/云端；不做内容级三方合并 | 退出后执行（Windows PowerShell / macOS、Linux Node）；支持自动推拉 |
| [`dsh-config-sync-plugin`](https://www.npmjs.com/package/dsh-config-sync-plugin) `0.4.105`（约 29.3k） | Git（Gitee/GitHub/自建等） | 更广：profile、会话、工作区、技能、预设、插件设置/数据、MCP/连接器账号、额外路径等 | Git 快照；推送前文件/路径归一化；拉取冲突逐文件“本机/云端” | 面板排队，客户端完全退出后由 PowerShell 脚本执行；Windows 为中心的当前实现 |
| [`dsh-config-manager`](https://www.npmjs.com/package/dsh-config-manager) `0.17.0`（约 20.9k） | Git、WebDAV、S3 兼容对象存储、GitHub Gist | 多分区：设置、插件、MCP、Skills、Preset、工作区、可选会话等 | 对外主流程是快照差异预览 + 逐项裁决；源码中另有 ancestor/keyed 合并组件 | Host 事务式导入：备份、预览、应用、失败回滚；支持定时备份与 Agent tools |
| [`dsh-sync`](https://www.npmjs.com/package/dsh-sync)（ZhenHuangLab）`0.1.3`（约 1k） | Git（sidecar 仓库） | settings 命名空间、profile/patch、选定用户 preset；不碰会话、凭据、storage、依赖 | 设置按 key 冲突；文件按行审查/cherry-pick；可执行变更单独二次确认；远端变更前重检 | Host 内写入，写入前备份；支持 repair |
| [`dsh-webdav-sync`](https://www.npmjs.com/package/dsh-webdav-sync) `1.3.3`（约 1.7k） | WebDAV；服务端只有一个加密包 | profile 的 models/patch/MCP/skills/plugins 等部分 + 可选附加目录/API key | 按 part 做三方合并；两边都改时较新者胜、旧者留档；`If-Match` 条件写 | Host 内手动/定时同步 |
| [`dsh-profile-gist-sync`](https://www.npmjs.com/package/dsh-profile-gist-sync) `1.3.6`（约 1.8k） | GitHub Gist（unlisted） | 当前 profile 的文本配置：`package.json`、patch、`cordis.yml`、`.npmrc`、`pnpm-workspace.yaml`、部分 `data/*.json` 等 | 基线对比、只应用远端变化；冲突/可执行文件/无基线时需确认；可撤销 | Host 内事务式写入，失败回滚；缺插件可确认安装 |
| [`dsh-sync-client`](https://www.npmjs.com/package/dsh-sync-client) `0.1.7`（约 70） | 自建 `dsh-sync-server`，HTTP + 内容寻址 blob | 用户 preset、Skills、白名单 settings 命名空间 | 按文件/命名空间三方合并；冲突物化副本；删除用墓碑；设置整命名空间为单元 | Host 周期/事件触发；`settings.replace` 写回；可选明文凭据同步 |
| [`@anime-fan-5903/dsh-sync`](https://www.npmjs.com/package/@anime-fan-5903/dsh-sync) `0.3.4`（约 700） | OneDrive（Microsoft 账号）快照 | 指令、Skills、审查过的设置/模型子集、插件清单（默认关闭） | 每资产独立冲突；不自动做文本级合并；配置按命名空间冲突，应用时字段级变更 + revision | 云端合并与本地应用分离；插件安装需本地确认；可选 E2E 加密 |
| [`dsh-plugin-dsh-sync`](https://www.npmjs.com/package/dsh-plugin-dsh-sync) `0.10.25`（约 400） | 局域网 P2P（同一 DeepSeek 账号/配对设备） | 会话、工作区、storages、profile、模块、附件、部分 API key 等 | 按类别策略：日志追加、工作区并集、mtime LWW、profile 局部合并、凭据只补缺 | Host 内同步，无云端 |
| [`@weibaohui/dsh-sync`](https://www.npmjs.com/package/@weibaohui/dsh-sync) `0.4.12`（约 2k） | Git（分支/PR；PR 完整支持仅部分托管方）、WebDAV、本地文件夹 | skills、sessions、`settings.yaml`、插件清单，每类独立开关/策略 | 按文件三方/并集；冲突可交 AI 语义合并；PR 显式化；备份协议不读回 | Host 内；AI 合并是显式功能（受 `conflictMode` 控制） |

> 表中的两处例外：`@weibaohui/dsh-sync` 的 PR 创建/合并与 AI 冲突处理只在 GitCode、Gitee 上全量可用；GitHub、GitLab 和自建主机只走“推送分支”的降级路径。`dsh-webdav-sync` 的“较新者胜”按 part 生效，但 `keys` part 两边都改时保留本机值（凭据缺少可比较的 mtime）。

### 4.2 最接近 VS Code 的实现：`@zlink-cloudtech/dsh-settings-sync`

把它的 README 与源码对照，可以看出一个很清晰的“VS Code-like”模型：

1. **allowlist，而不是整机镜像**  
   默认 allowlist 只有 profile 的四个配置文件；插件数据、会话或其他路径可由用户显式加入（含 `.credentials.yaml` 等敏感路径时会先警告并要求确认，上传阶段仍有凭据扫描）。`node_modules`、home patch 不默认参与，插件数据也不自动纳入定时上传。
2. **base + 三方合并**  
   “上次上传”作为 common ancestor；本地未改动的文件不会用旧版本覆盖远端，反之亦然。冲突不写 `<<<<<<<`，而是保留本地、在页面报告。
3. **按文件语义合并**  
   `cordis.patch.yml` 按每个 row 的 `id` 对齐；两边改不同 row 可自动合并，同一 row 同时改则冲突。`package.json` 合并依赖 map，bundle 列表保留本地顺序并追加远端独有的 bundle；同一个依赖版本两边都改则报告。
4. **写回前确认与回滚**  
   下载会先做备份校验；首次下载到已有配置的设备需要确认；会覆盖或删除本机编辑时要求确认；失败可回滚。配置文件只写入/删除 allowlist 中的四个文件；显式选择的插件数据另按路径处理。
5. **插件依赖重装**  
   下载导致 `package.json`/lock 变化时，通过宿主或 `dsh` CLI 运行 profile install；安装失败仍保留已应用的配置并提示，或回滚。  
6. **兼容性检查**  
   快照记录 bundle 的 `engines.dsh` / peer 范围和 `os`/`cpu`；目标机器版本或平台不满足时阻止写入 package/lock，需显式接受风险。
7. **多环境**  
   一个仓库用分支/子目录区分“工作/家庭”等环境；每个环境独立历史、回滚点、锚点。
8. **自身限制**  
   配置覆盖限于一个 profile 的四个文件，外加用户显式选择的插件数据；不覆盖 home patch；凭据与会话不在默认 allowlist（可显式加入，但会触发警告/扫描）；没有宣称端到端加密；自动上传是按间隔调度而非实时；依赖本机 Git 存在（WebDAV 后端也用本地 Git 存历史）。

**为什么它最值得参考**：它把“配置同步”当成资源级合并问题，并且针对 DSH 的 YAML row 和包清单分别写了合并规则；而不是把所有文件塞进一个 tarball。它的不足正好指出了下一步可改进的方向：home patch 的层级处理、更强的后台触发、更完整的 profile/data 分区、E2E 可选方案，以及把“唯一真相源”统一到官方配置服务。

### 4.3 “全环境快照 + 退出后执行”路线

`dsh-profile-config-sync` 和 `dsh-config-sync-plugin` 是最典型、也最“重”的一类：

- **采集范围**从当前 profile 扩大到整个 HOME 的十余组数据，包括工作区登记、插件数据、本地源码插件、记忆、会话等；
- **触发方式**：宿主运行时只做体检和排队，真正写盘、拉取、推送在客户端完全退出后，由独立执行体完成；支持退出后自动推、启动时检查落后并引导拉取；
- **冲突**：拉取遇到两边同名不同内容时，先把本机/云端两侧都备份，列出逐文件选择；没有字段级合并；
- **路径**：用 `{{DSH_HOME}}`、`{{APP_ROOT}}`、`{{WORKSPACE_HOME}}` 等占位符归一化绝对路径，落盘时展开；会话 cwd、工作区登记、profile 名做跨平台映射；
- **安全**：默认扫描/排除凭据、浏览器剖面、密钥格式；但整体依赖用户自己的私有 Git 仓库，不做 E2E 加密；某些版本还会把连接器账号的明文令牌按显式开关同步入私有仓库；
- **恢复**：Git 历史 + 本地 apply 前快照 + 冲突两侧副本；失败时回滚。

它的优点是**安全地绕开运行中的配置写入**，并覆盖大量真实迁移痛点（路径、依赖、会话、插件数据）。缺点同样明显：

- 不是实时同步，而是定时/退出时触发的快照式同步，恢复需显式选择与确认；
- 冲突粗，逐文件二选一；
- 输出物/执行体复杂，平台依赖明显；`dsh-config-sync-plugin` 当前以 Windows PowerShell 为中心；
- 范围越大，越难保证隐私、跨版本兼容与插件自身不被同步流程影响；会话与插件数据不是配置，语义差异很大。

### 4.4 加密单包路线：`dsh-webdav-sync`

它的设计很值得单独研究：

- **服务端只存一个密文包**，模型目录、插件清单、密钥内容与供应商身份对服务端不可见；WebDAV 只在客户端加解密。
- 用口令做 `AES-256-GCM + PBKDF2-SHA256`（60 万轮），口令与 WebDAV 密码分离；密码/口令存在本机 profile 下的 `0600` 文件，不写进被同步的 `cordis.patch.yml`。
- **按 part 做三方合并**：models、patch、MCP、skills、plugins、dirs、keys 各自哈希；只改一部分不会迫使整个 setup 冲突。除 `keys` 外的 part 两边都改时较新者胜、旧者留档；`keys` 两边都改时本机优先。读取记录的版本用于 `If-Match`，避免静默覆盖。
- **理解 DSH 分层**：例如模型配置会检查 profile 和 home patch 中最后生效的 `llm-pi-ai` 行，必要时把 home 里的重复行移走（先备份），让 profile 同步来的配置成为唯一生效来源。
- **密钥显式开关**：只同步托管凭据存储中、被已选配置点名的值；只从存储文件发，不发送环境变量；只写不删；两边都改时本机优先（因为凭据没有 mtime 可比较）。
- **约束**：WebDAV 只保留当前快照，没有远端历史；Git 不在传输路径中；合并粒度是“部分 + 文件时间”，不是逐设置键；需要用户记住口令。

这个实现展示了“**端到端加密**”与“**可合并性**”可以共存：只要在客户端解包后按 part 合并，服务端只做条件写入。但代价是需要自己处理密钥恢复、包格式演进、单文件快照与冲突留档。

### 4.5 其它值得注意的机制

- **逐行审查 / 可执行变更确认：`dsh-sync`（ZhenHuangLab）**  
  设置按 key 冲突；文件变化可按行勾选应用/跳过；profile patch、home patch、插件 manifest、用户 preset 被单独列为“可执行配置”，要求显式确认。它还有本地专属路径和凭据过滤。这套安全模型非常贴近“配置同步 + 供应链安全”的需求。包发布时间较早，当前 DSH 0.3 的兼容性未验证。
- **旧格式兼容风险：`@weibaohui/dsh-sync`**  
  README 的验证基线仍写 `0.1.7-rc.2`；它的 settings 组明确针对旧的 `settings.yaml`（在 DSH 0.3 中该文件只在启动时一次性导入）。当前版本上直接采用它，很可能覆盖不到 0.3 实际使用的 profile patch。这也再次说明：同步方案必须绑定当前版本的真实存储形态，而不能只按旧版 README 设计。
- **账号 + 资产级同步 + 可选 E2E：`@anime-fan-5903/dsh-sync`**  
  把 prompts、Skills、审查过的设置、模型子集、插件声明拆成独立资产；每个资产独立哈希、独立冲突；字段级应用通过 revision 检查，避免重写无关 secret；插件只传包名/版本/启用态，安装仍需本地确认。云端用 OneDrive snapshot + 条件发布；加密是可选 keyring（口令/恢复密钥）。它展示了“插件清单同步不等于自动装插件”的安全边界。其 `engines.dsh` 上限 `<0.3.0`，当前安装上不可直接采用。
- **自建服务 + 内容寻址：`dsh-sync-client`**  
  先上传 blob，再原子提交 manifest；以内容哈希判定三方 base，删除用墓碑；冲突物化 `.conflict-<sha8>`。设置命名空间作为伪文件参与三方，设置冲突不落副本，需要裁决。它证明了“专用同步服务”并不一定要复杂；但凭据同步目前是明文。
- **备份优先：`dsh-sync-webdav`、`dsh-config-sync`**  
  两者都偏向备份/迁移，而不是多设备持续合并：`dsh-sync-webdav` 做 HOME 配置范围（排除会话、附件、运行时等）的加密快照、跨平台路径与 profile 重映射、手动恢复；`dsh-config-sync` 则是工具式的“导出/导入加密配置包”，覆盖 settings、凭据、profile patch 和 agent presets，没有路径/profile 重映射。它们适合换机/灾备，不适合作为长期多端同步的默认设计。
- **局域网 P2P：`dsh-plugin-dsh-sync`**  
  不经过云，按数据类型选择追加日志、集合并集、mtime LWW、凭据只补缺等策略；还同步插件模块/附件。它说明“数据同步”与“配置同步”的冲突模型可以完全不同，不能用一个策略覆盖所有数据。

---

## 5. 差距与机会

| 能力 | VS Code 内置同步 | DSH 现状（这批代表性实现） |
|---|---|---|
| 同步单位 | 固定的逻辑资源类型，每类有序列化/合并器 | 多为文件/快照或少量选定资源；只有少数按 row/key/part 合并 |
| 合并 | `base/local/remote` 三方，设置按 key | 三种：文件快照二选一；按 row/key/part 三方；按类别 LWW/并集 |
| 冲突体验 | 自动合并 + 冲突清单 + diff 合并编辑器 | 多数为整文件本机/云端选择；部分有逐行/逐项；较少有完整合并编辑器 |
| 自动同步 | 变化触发、周期检查、退避、计量网络感知 | 手动/定时为主；部分退出后执行；后台自动的较少见 |
| 应用安全 | 扩展由官方安装流程处理，设置按资源写 | 插件包安装、patch 重载、重启都更复杂；多数直接写文件或退出后写 |
| 本地专属边界 | machine scope、ignoredSettings/Extensions、扩展 `ignoreSync` | 多为自定义排除名单/路径；home patch 的分层处理常被忽略 |
| 凭据 | 不进入设置同步；认证走 OS 凭据库 | 差异大：排除、扫描、明文显式同步、可选 E2E 都有 |
| 多 profile | 支持，最多 20 个 | 多数只同步当前 profile 或整个 HOME；多环境/映射较少 |
| 被同步的“代码” | 扩展清单，由目标机器安装 | 插件清单、patch、链接插件、安装策略；可执行性与供应链风险更高 |
| 后端 | 专用服务，不支持自定义后端 | Git/WebDAV/Gist/S3/自建 HTTP/OneDrive/LAN 都有；无统一协议 |
| 版本与设备 | 远端 20 版本、本地备份、设备列表、远程关闭 | Git 历史/本地快照各有实现；设备列表与远程关闭较少 |

可以看出的空白/机会：

1. **备份插件很多，真正的配置同步很少。** 大量实现解决“别丢”“换机搬走”，而不是“两台机器同时使用，变更自动合并”。如果目标产品是 VS Code 式的持续同步，资源级合并与冲突 UX 才是核心壁垒。
2. **DSH 的层级与整行覆盖语义容易被忽略。** 不少插件按文件快照处理，或只对 patch 做文本/行级处理；home patch 覆盖、bundle 顺序、`!!js`、整 config 替换并没有被统一处理。一个“理解 DSH 配置语义”的同步器有明确价值。
3. **运行中安全写回是难题。** 文件级插件靠“退出后执行”或“重启”规避，Zlink 直接写后要求重启；DSH 官方又要求通过 `configEditor` 改活动配置。把“实时应用的资源”和“需要重启/离线应用的资源”分开，可能是比单纯选边更合理的设计。
4. **秘密处理不是简单的“排除 `.credentials.yaml`”。** 第三方插件配置可能内嵌密码/令牌，连接器账号和 OAuth 状态也常不在凭据文件；需要扫描、显式分类、可选的 E2E 载荷。
5. **自动同步与多 profile 支持不足。** “后台自动 + 首次合并确认 + 冲突队列 + 可回滚”在 DSH 生态里仍是少数；自定义 profile 名、不同 `DSH_HOME`、desktop/web 差异处理也参差不齐。
6. **命名与供应链混乱。** 同名包很多，安装来源与权限不透明；如果自研，透明的作用域名、发布源、权限与 E2E 设计本身就是差异点。

---

## 6. 对自研插件的建议（不实施）

### 6.1 定位

建议先明确：它要解决的是**“用户在多台机器间持续使用同一套配置”**，还是**“完整迁移/备份一套环境”**。二者的数据模型和 UX 很不一样。

- 前者：资源级、增量、自动合并、长期在线；
- 后者：快照、完整性、加密、手动恢复、尽量全。

若把两者揉在一起，会重蹈生态里“大而重、冲突粗、后台同步弱”的问题。建议第一版只做前者，后者作为可选导出/恢复能力。

### 6.2 建议的默认范围

**第一阶段（配置同步 MVP）**

- 当前 profile 的 `package.json`（依赖与 bundle 声明）；
- 当前 profile 的 `cordis.patch.yml`（按 row 合并）；
- 通过 `settings` 服务可读写的白名单设置命名空间（如通用、外观、默认模型、模型 provider 中可移植的部分；具体字段白名单需另行确认）；
- 一个可替换的存储后端；
- 明确不同步：凭据、会话、附件、插件数据、`node_modules`、锁文件、缓存、`dsh-runtimes`、浏览器数据、home patch 整体、工作区目录。

**第二阶段（按数据分区增加）**

- 全局 prompts/instructions、Skills、agent presets；
- 多 profile 与 profile 映射；
- 第三方插件数据（显式路径或声明清单，默认不传）；
- 可选加密凭据/密钥值（独立载荷，不混在配置里）。

**基本不纳入“配置同步”**

- 会话 JSONL、附件、投影缓存、会话索引：体积和语义都不同，应独立方案；
- `node_modules`、`dsh-runtimes`、构建产物；
- 设备专属路径、代理、shell、沙箱/权限策略；
- 本地 `link:` / `file:` 插件源码（可以另做打包/迁移）。

### 6.3 资源模型与合并规则

建议先定义逻辑资源，再给每类定义序列化和合并器，而不是先定义“同步整个目录”。

| 资源 | 采集表示 | 合并规则 | 应用方式 |
|---|---|---|---|
| Profile manifest | JSON 的 `dependencies` + 有序 `dsh.profile.bundles` | 依赖 map 按 package 合并；bundle 列表保序合并；同一 package 两边改不同版本/同 row 冲突 | 通过 `pluginManager` 安装/启停缺失包；必要时重启；保留 sync 插件自身 |
| Profile patch | YAML AST（保留注释、`!!js`、顺序）按 row id 索引 | 不同 row 自动合并；同 row 两边改动 -> 冲突，不静默选边；可执行 row 额外确认 | 优先 `configEditor` 的行级接口，并确认落点是 profile 还是 home patch；不能在线时排队到退出/下次启动 |
| Home patch | 只提取显式允许的 row，不做整文件同步 | 先确认该 row 是否为最后生效层；profile/home 同 id 时按 DSH 层级决定 | 通过配置编辑服务写回或明确提示“被 home 覆盖” |
| Settings namespace | `settings.describe` 的用户值 + revision | 字段级三方合并；数组按值语义；secret 只保留本地 | `settings.mutate` + `expectedRevision`；仅在有意整体重置时用 `replace`，并明确其会重置未提交字段 |
| Skills / instructions | 目录/文件单元（保留相对路径） | 文本可三方合并；脚本和指令类变更需确认；删除用显式墓碑 | 文件原子写入 + 重载/重启；不覆盖未知文件 |
| 插件数据 | 不透明文件/目录摘要 | 整单元冲突，保留双方副本；不做行级合并 | 仅显式路径；应用前备份；按插件要求重载 |
| 凭据 | 独立的加密载荷 | 只在显式开启时；值不进普通配置；冲突需用户选择 | 通过 `credentials` 服务写回；验证后生效；不自动删除 |

需要特别注意“**唯一真相源**”：

- 如果同一个配置既通过 raw patch 同步，又通过 `settings` 服务同步，必须有唯一所有者，否则两边会互相覆盖、产生无意义冲突。
- 建议：能用 `settings` 表达的字段走设置资源；无法表达或有语义的完整组合走 `configEditor`/raw 行资源；插件包走 `pluginManager`。不要让两个同步器同时写同一段配置。
- 如果做 raw 文件同步，必须使用 YAML 语义/AST，或者至少在写回时通过 `configEditor` 保留注释与 `!!js`；不要将其 JSON 化往返。

### 6.4 生命周期与安全应用

建议将应用分成两类路径：

**A. 可在线安全应用**

- 设置字段：`settings.mutate`，带 revision 检查；只有明确要整段重置时才用 `replace`；
- 单行配置：`configEditor`，在宿主锁内写入并验证；写入前确认落点是 profile patch 还是 home patch，避免影响其他 profile；
- 插件启停：`pluginManager` 的启停/安装入口，读取返回的 `application`/`restartReason`；
- 写前快照、写后验证；部分失败不能装作全部成功。

**B. 需重启/离线应用**

- 批量替换 profile patch、迁移多个 profile、从远端恢复整份配置；
- 安装/升级/卸载多个插件（可能改变运行中的工具与插件树）；
- 涉及 sync 插件自身、`node_modules`、bundle 顺序大改的场景。

这类变更建议进入“待应用”状态：完成远端合并与本地预检后，提示用户重启（或由受控的退出后执行体应用），不要在宿主运行时直接整文件覆盖。若产品坚持实时自动应用，至少要借助 DSH 官方的配置写入锁/服务，并处理“当前会话正在使用配置”的影响。

其他护栏：

- **自身保护**：同步插件不能在拉取时卸载/停用自己的包或删除自己的 bundle 行；不能让自己被远端配置“同步掉”。安装/恢复流程应强制保留自身（或先恢复自身）。
- **单写者**：同时有手动、定时、退出后执行、Agent tool 触发时，使用进程锁/文件锁；跨进程（宿主 + 退出后）用锁与版本，避免双写。
- **乐观并发**：用户打开预览到点击应用之间，远端或本地可能变化；应用前重检 revision/内容。
- **回滚**：每个资源保留本地前态；批量操作要有 journal/快照；失败时只回滚本次写到一半的部分，报告未完成项。
- **删除语义**：远端缺失不等于要删本地（尤其插件数据、插件包、Skill）；删除应采用显式墓碑或确认，避免“新设备清空本机”。
- **首次合并**：新设备没有 base 时，不能默认“当前配置就是空”去覆盖；应让用户选择本地/云端/合并，或走明确的首次采用流程。
- **可执行配置**：`package.json` 的安装脚本、`pnpm-workspace.yaml` 的 allowBuilds、patch 中的行插入/删除、bundle 启停与模型 endpoint 变更都要进入确认/风险提示；不要自动接受远端带来的代码执行权限。
- **版本兼容**：同步前后检查 `engines.dsh`、平台限制、目标插件版本；版本不同的两台 DSH 可能不能互相加载，宁可阻断并解释。

### 6.5 存储后端选择

| 后端 | 优点 | 代价/风险 | 适配场景 |
|---|---|---|---|
| 专用同步服务 | 最接近 VS Code：账号登录、后台、版本、设备、条件写、统一 UX | 需要服务端与账号/鉴权/运维；需要决定是否 E2E | 面向普通用户的产品型同步 |
| Git 仓库 | 免费、历史完整、可审计、易备份、用户熟悉 | 需要 Git 凭据/冲突处理；历史中密钥不可撤回；普通用户门槛高 | 开发者用户、自托管、审计 |
| WebDAV | 用户自有网盘、无需自建服务、条件写通常可用 | 无统一版本历史；服务端实现差异（ETag/锁/目录创建）；网络与鉴权 UX | 隐私优先、个人/家庭 |
| S3 兼容对象存储 | 成本低、可靠、可版本化 | 条件写/版本需设计；凭据管理；接口语义不一致 | 自托管/企业 |
| Gist | 接入最快、OAuth 体验好 | unlisted 不等于 private；大小/权限限制；与 GitHub 绑定 | 轻量个人备份/同步 |
| LAN P2P | 不经过云、可传大文件 | 设备发现、配对、离线、防火墙、安全模型复杂 | 同一局域网、隐私场景 |

**建议**：

- 如果目标是“像 VS Code 一样开箱即用”，值得设计**专用同步服务协议**，而不是把 Git/WebDAV 当主入口：服务端只需要存清单、资源版本/内容、设备信息，并支持条件写；客户端完成所有语义合并。服务端不需要理解 YAML（除非要做 Web 端展示）。
- 如果第一目标是个人/自托管、隐私优先，可以先做“存储适配器 + WebDAV/S3”的最小实现，服务端只存加密内容；但必须把“资源级三方合并”和“冲突 UX”做好，否则只是又一个备份包。
- 不论哪种，都建议协议层先行抽象：`manifest(resource -> version)`、`read`、`write(if-match)`、`listVersions`、`devices`、`auth`、`delete`。不要先写死 Git commit 或 WebDAV 文件布局。
- 若后端是服务端且内容可能含敏感配置，考虑客户端加密（服务端不可读）。VS Code 没有 E2E，但 DSH 的配置更可能内嵌密钥，且有多个社区插件已经采用加密；这会是差异化点。代价是密钥恢复、设备入组、冲突调试更复杂。

### 6.6 安全建议

- **默认不传秘密**：`.credentials.yaml`（`refs` 与 `records`）、`.env*`、OAuth/cookie、连接器账号、私钥、浏览器数据一律不进入普通同步包。
- **读取配置时做 secret 扫描**，不要只依赖文件名：连接密码、`apiKey`、`token`、`secret`、私钥块、内嵌的 env/YAML/JSON 赋值都可能出现。命中时默认阻止并让用户处理（移除/改成凭据引用/显式确认），不要只在日志里打码后照传。
- **凭据引用可同步，值不同步**；只同步引用会导致目标机 `MISSING_CREDENTIAL`，UX 要明确列出“需要重新填写的密钥”。如要同步值，单独做加密载荷、显式开关、独立密钥，并保留审计。
- **同步插件自己的认证信息**（后端 token、WebDAV 密码、加密口令）放在 DSH 凭据服务或本机 `0600` 文件，不放进被同步的 profile patch；不要回显到 UI/日志/Agent 工具结果。
- **E2E 可选而明确**：若做，说明“本地明文、云端密文、丢失口令无法恢复、变更口令不撤销已获密钥的设备”；提供恢复密钥/导出机制。若不承诺 E2E，要明确服务端可见内容。
- **可执行变更必须显式同意**：插件安装、安装脚本权限、bundle 启停、patch 行插入/删除、模型 endpoint 变更都可能影响代码执行或数据外发；不要把“同步成功”当成“已同意执行”。
- **AI 语义合并默认关闭**：`@weibaohui/dsh-sync` 的 README 明确提示，智能合并会把待合并文件内容交给模型，其中可能包含其他插件的明文密钥。若提供 AI 合并，必须是 opt-in、先做 secret 扫描、展示发送范围，且不应是全量默认路径。

### 6.7 UX 要点

对照 VS Code，建议至少提供：

- 首次启用：选择存储/登录 -> 选择同步类别 -> 展示本地/云端差异 -> 合并或确认 -> 开启后台；
- 状态：已同步 / 待上传 / 待拉取 / 冲突 / 需要重启 / 需要安装依赖 / 错误；
- 类别开关与“本机专属”路径/设置；
- 预览 diff，按资源/字段展示变更；
- 冲突列表 + diff/合并界面（不只是二选一）；
- 历史版本与恢复（本地备份 + 远端版本）；
- 设备列表与关闭同步；
- 暂停/关闭/删除云端数据；
- 明确的“哪些内容没有同步、为什么”（被排除、过大、敏感、路径不存在等）。

### 6.8 开始设计前需要确认的问题

1. 目标用户是个人多设备，还是团队共享/组织管理？是否需要账号体系与权限？
2. 后端是专用同步服务，还是用户自有的 Git/WebDAV/S3/Gist？是否必须端到端加密？
3. 第一版范围只做当前 profile 的配置，还是必须覆盖 Skills/指令/插件数据/会话？
4. 凭据是“绝不同步”“只同步引用”“可选加密同步值”中的哪一种？
5. 支持单 profile 还是多 profile？自定义 profile 名和 desktop/web 映射如何处理？
6. 自动同步是否要求在 DSH 运行时实时写入，还是接受“合并后提示重启/退出后应用”？
7. 要支持哪些运行形态：Web、Desktop、CLI/headless、自定义 `DSH_HOME`、自定义 profile？
8. 可执行配置和插件安装是否自动执行，还是必须逐项确认？
9. 冲突策略：本地优先 / 远端优先 / 交互合并 / 可选的 AI 合并？
10. 是否要兼容现有插件/配置格式，还是定义自己的同步协议与资源清单？

---

## 7. 参考来源

### 7.1 VS Code

- [Settings Sync 官方文档](https://code.visualstudio.com/docs/configure/settings-sync)
- VS Code 源码（`main` 分支，2026-12-22 访问）：
  - [userDataSync.ts](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/userDataSync.ts)：资源枚举、同步服务/店面接口、默认忽略项。
  - [settingsMerge.ts](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/settingsMerge.ts)：base/local/remote 三方合并与逐键冲突。
  - [userDataSyncStoreService.ts](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/userDataSyncStoreService.ts)：manifest、资源读写、ETag/If-Match。
  - [userDataAutoSyncService.ts](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/userDataAutoSyncService.ts)：自动同步触发、失败退避、计量网络。
  - [userDataSyncLocalStoreService.ts](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/userDataSyncLocalStoreService.ts)：本地时间戳备份与清理。
  - [userDataSyncService.ts](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/userDataSyncService.ts)：同步任务、预览/应用、冲突编排。
  - [extensionsSync.ts](https://github.com/microsoft/vscode/blob/main/src/vs/platform/userDataSync/common/extensionsSync.ts)：扩展清单与 enablement 同步。
- 社区扩展：[Settings Sync by Shan Khan](https://marketplace.visualstudio.com/items?itemName=Shan.code-settings-sync)（官方 FAQ 说明其使用私有 Gist，与内置功能无关）。

### 7.2 DSH 本机文档与运行信息

安装根（本次运行）：DSH 安装目录下的 `node_modules/@deepseek-ai/dsh`。

- `docs/user/develop/basic/publish.zh.md`：profile 组成、安装、加载顺序、整 config 替换。
- `docs/user/guide/providers.zh.md`：模型配置、凭据引用与 `.credentials.yaml`。
- `docs/user/guide/deepseek-chat-import.zh.md`：DeepSeek 对话导入为一次性导入。
- `docs/upgrade-guide/v0.2.1-alpha.2/stored-credentials-precedence/guide.zh.md`：存储凭据与环境优先级。
- `docs/config-catalog.zh.md`：配置字段目录。
- 相邻包文档：
  - `@deepseek-ai/dsh-settings/README.zh.md`：设置表单、持久化到 profile/home patch、revision。
  - `@deepseek-ai/dsh-config-editor/README.zh.md`：原子替换、锁定、行编辑、应用/恢复。
  - `@deepseek-ai/dsh-credentials-local/README.zh.md`：凭据文件格式、权限、优先级。
  - `@deepseek-ai/dsh-workspace/README.zh.md`：工作区持久化与会话归属。
  - `@deepseek-ai/dsh-agent-preset/skills/dsh-doc/references/configuration.md`：插件不应自行重写活动 profile patch，应使用 configEditor；秘密用凭据服务保存。
- 运行中 Service/Event 目录（调查时通过 `cordis_inspect` 读取）：`settings`、`configEditor`、`pluginManager`、`credentials`、`webServer`，以及 `settings/document-updated`、`plugin-manager/changed`、`app-boot/config-reload` 等事件。

### 7.3 社区插件

以下链接均指向 npm 包页（对应版本的 README/源码可由其仓库获取）：

- [@zlink-cloudtech/dsh-settings-sync](https://www.npmjs.com/package/@zlink-cloudtech/dsh-settings-sync)
- [dsh-profile-config-sync](https://www.npmjs.com/package/dsh-profile-config-sync)
- [dsh-config-sync-plugin](https://www.npmjs.com/package/dsh-config-sync-plugin)
- [dsh-config-manager](https://www.npmjs.com/package/dsh-config-manager)
- [dsh-sync（ZhenHuangLab）](https://www.npmjs.com/package/dsh-sync)
- [dsh-webdav-sync](https://www.npmjs.com/package/dsh-webdav-sync)
- [dsh-profile-gist-sync](https://www.npmjs.com/package/dsh-profile-gist-sync)
- [dsh-sync-client](https://www.npmjs.com/package/dsh-sync-client)
- [@anime-fan-5903/dsh-sync](https://www.npmjs.com/package/@anime-fan-5903/dsh-sync)
- [dsh-plugin-dsh-sync](https://www.npmjs.com/package/dsh-plugin-dsh-sync)
- [@weibaohui/dsh-sync](https://www.npmjs.com/package/@weibaohui/dsh-sync)
- [dsh-sync-webdav](https://www.npmjs.com/package/dsh-sync-webdav)
- [dsh-config-sync](https://www.npmjs.com/package/dsh-config-sync)


---

## 8. 建议的下一步

> 2026-12-23 更新：6.8 中的 10 项产品选择已经确认；架构/协议设计、Profile 映射示例和界面原型见 [config-sync-design.md](./config-sync-design.md)。以下清单保留为调研阶段的原始建议。

先不做实现，优先确认 6.8 中的产品选择，再写一份更小的设计稿，至少包含：

1. 首版资源清单与每类资源的“本地专属/可同步/永不使用”判定；
2. `cordis.patch.yml` 的 row 级合并规则与内存/磁盘表示；
3. `settings` 服务字段级同步的跨版本策略（哪些字段、如何保住 secret、revision 如何使用）；
4. 运行中应用 vs 重启/退出后应用的分界；
5. 存储协议（manifest / 版本 / 条件写 / 设备 / 加密）与首个后端；
6. 冲突 UX 与首次合并流程；
7. 一个可验证的最小闭环：单 profile、双设备、无秘密、单后端、双向修改、冲突、回滚。

这份调研的结论是：**VS Code 最值得学的是“资源级同步 + 三方合并 + 后台体验”，而不是某个具体后端；DSH 的难点在于它自己的配置层级、写入时机与插件执行模型。** 这三点决定了一个自研插件能否做得比现有的“上传 Git 仓库”更有价值。
