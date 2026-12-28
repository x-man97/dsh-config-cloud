# DSH Config Sync 设计文档

> 版本：v0.3（开发交接候选）  
> 日期：2026-12-26  
> 状态：设计已整理；首个可运行预览见 [README](../README.md) 与 [实现状态](./implementation-0.1.md)；原型见 [`prototypes/`](./prototypes/)；后续交接见 [`development-handoff.md`](./development-handoff.md)  
> 关联调研：[VS Code 与 DSH 同步插件调研](./config-sync-research.md)  
> 实现基线：DSH 0.3.x–0.4.x，当前环境 0.4.0-rc.1；Profile、Desktop 与 Locale 机制已按当前版本核对。

项目工作名：**DSH Config Sync**（npm 包名/目录：`dsh-config-cloud`）；界面名称：**配置同步**。

## 0. 设计一页纸

一句话：**把用户自己备份仓库/网盘中的「同步空间」映射到本机 DSH profile，以资源级三方合并的方式，在 Web 与 Desktop 之间自动同步可兼容的配置、Skills、指令和选定的插件数据；会话不进入同步。**

核心设计选择：

- **存储属于用户**：Git、WebDAV、S3 兼容对象存储、GitHub Gist 都只是 Vault 的适配器。
- **协议自定义**：Vault 里保存清单（manifest）和不可变内容对象（blobs）；每个同步空间可以独立更新，写入使用版本条件，避免静默覆盖。
- **Profile 映射在设备本地、按当前实例隔离**：每个插件实例只管理本次启动的 profile，不显示/修改其他 profile；一台设备上的自定义 `work` 与另一台 Desktop 的固定 `desktop` 可以映射到同一个同步空间；本地 profile 名不会成为远端身份。
- **Desktop / Web 不按名字自动合并**：只同步“用户层”，本机安装自带的 app bundle 与平台专属行保留；检查通过且用户打开开关后才共享。
- **默认只同步配置**：会话、附件、工作区登记、缓存、`node_modules` 永不进入首版；Skills、指令和插件数据是显式可选/可扫描资源；凭据默认关闭、**不加密**，仅在 private 存储上可显式开启；Gist 禁用凭据同步。
- **自动执行但保留安全边界**：首次连接需要建立信任；之后自动应用、自动安装插件；冲突可询问/本机优先/远端优先，并始终保留手动窗口和版本留档；新增/修改 `!!js`、新的构建脚本权限、兼容性豁免、卸载插件/删除数据、版本降级、自动重启 Host 都**不悄悄放开**，交由用户确认。
- **生命周期**：启动、周期、退出、重启四类触发都可配置；退出/重启由独立 helper 配合，不在会话运行中强制杀进程。
- **依赖边界**：只使用 npm 可安装依赖、Node 与 DSH 自带能力；不依赖用户额外下载的 git / aws / gh 等 CLI。
- **语言**：首版界面、插件元数据与详情文档只维护中文 / English，跟随 DSH 全局语言；其他 DSH locale 回退英文。

---

## 1. 已确认的产品决策

以下 12 条是本设计的需求基线，后续章节只是把它们展开为可实现的约束。

| # | 决策 | 设计含义 |
|---|---|---|
| 1 | **个人多设备** | 不做团队、组织 ACL、共享空间权限；一个 Vault 属于一个用户，设备之间互相信任 |
| 2 | **用户自有 Git / WebDAV / S3 / Gist** | 存储后端可替换；每种后端的能力差异显式管理，不做平台锁定 |
| 3 | **覆盖本机可兼容 Skills / 指令 / 插件数据，不覆盖会话** | 采用可兼容性检查；会话、附件、工作区登记与缓存进入硬排除列表 |
| 4 | **凭据由用户选择是否同步；不加密，只允许私有存储** | 默认关闭；开启后作为独立资源同步，但明文存放；仅当存储被验证为 private 时才允许。公共、unlisted 或无法验证的存储禁止凭据同步，UI 必须明确显示风险 |
| 5 | **多 Profile；desktop/web 能共用才同步，不能则不同步，并提供开关** | 本地 profile 到同步空间显式映射；不自动按名字合并；兼容性不通过时映射不可开启 |
| 6 | **启动 / 退出 / 重启 / 定时自动同步，均可开关** | 四个独立触发器；退出与重启需要外部生命周期 helper 配合 |
| 7 | **Web + Desktop** | 同一套 Host/Client 插件运行在两种形态；路径解析从当前 profile/home 上下文得到 |
| 8 | **自动执行，但危险动作不悄悄放开** | 信任建立后自动应用兼容变更、自动安装缺少的插件；新增/修改 `!!js`、构建脚本权限、兼容性豁免、卸载/删除、版本降级、自动重启当前 Host 等一律暂停并交由用户确认 |
| 9 | **冲突可选择，也提供冲突窗口自行应用和编辑** | 三类策略：询问、本机优先、远端优先；手动窗口支持逐资源/逐字段合并和编辑结果 |
| 10 | **定义自己的同步协议和清单** | 不沿用 Git 直接同步 HOME 或整文件覆盖；设计 Vault、Space、Manifest、Blob 与条件写入协议 |
| 11 | **多语言：首版只维护中文 / English** | 界面、插件元数据与详情文档跟随 DSH 全局语言；其它 DSH locale 回退英文；不提供插件自己的语言开关，详见 §14 |
| 12 | **只管理当前 profile** | 本插件只作用于启动它的 profile；不列举、不显示、不修改其他 profile。每个 profile 需要单独安装/配置本插件；其他 profile 的同步由各自的实例负责。详见 §6.1、§15.4 |

### 1.1 本稿采用的设计假设

以下假设是为了让设计完整而提出的，若与预期不符可以在进入实现前调整：

| 编号 | 假设 |
|---|---|
| A1 | 首版**每个 profile 实例只连接一个活动 Vault**；切换 Vault 需要先断开当前连接。不同 profile 的 Vault/映射配置各自独立，不共享、不互相管理，也不会同时向多个仓库双写 |
| A2 | Profile 同步只处理“用户层”；DSH 安装自带的 app bundle、安装包拥有的 bundle 与平台专属内容由本机保留。详见 §5.1 |
| A3 | “凭据同步”包括用户显式选择的 credentials 条目（`refs` 与 `records`；默认只选 API Key，OAuth grant 默认不选，逐项开启需确认）；浏览器登录态、Cookies、DSH 账号 SSO/设备令牌不在同步范围内。凭据不加密；仅当存储被验证为 private 时才允许开启或继续同步 |
| A4 | 普通配置、插件数据与凭据在首版均不加密；敏感字段会被扫描并阻止进入普通同步；凭据仅允许在 private 存储上显式开启。首版不提供全量 E2E 或凭据加密 |
| A5 | Profile 映射保存在本机，不随 Vault 传播；远端空间只记录逻辑空间 ID 与资源，不记录本地 profile 名 |
| A6 | “desktop/web 不能共用则不同步”指**不建立共享空间映射**；两个 profile 仍可分别映射到各自空间，或都保持仅本机 |
| A7 | `$DSH_HOME/cordis.patch.yml`（home 覆盖层）、`node_modules`、锁文件、安装策略审批、会话、附件、工作区登记、缓存、浏览器数据、本地源码插件（`link:`/`file:` 等）不自动同步 |
| A8 | Exit/restart 触发器是尽力而为：Host 启动独立的 detached helper（只走离线路径）；不创建系统服务/登录项；新 Host 启动时 helper 让位。DSH 进程被强杀、机器休眠或 helper 不可用时，待执行任务转入下次启动 |
| A9 | 四个触发器的默认值都开启；周期默认 15 分钟（可改为 5/30/60 分钟）；用户可关闭任意一项 |
| A10 | Gist 只作为轻量后端；配置、Skills、指令可以放，但大体积插件数据受平台限制，且只有可验证的条件写能力时才允许自动同步；否则只能预览/手动 |
| A11 | Desktop 应用固定使用保留的 `desktop` profile；自定义 profile 由 CLI 启动器创建和启动，同步插件的映射页只映射当前 profile，不创建或改名 DSH profile |
| A12 | 运行时只依赖 npm 可安装依赖、Node 与 DSH 自带能力，不依赖用户额外下载的 git / aws / gh 等 CLI；插件打包时把这些依赖纳入包或安装过程 |

---

## 2. 目标与非目标

### 2.1 目标

- 个人在 2 台以上设备之间，持续使用同一套 profile 配置和可移植资产。
- 不依赖厂商托管服务；用户选择自己的 Git/WebDAV/S3/Gist。
- 不以“整文件覆盖”为核心：DSH 的 row、profile 层级、settings 字段都有自己的合并语义。
- 自动运行：启动/周期/退出/重启都可自动完成；只有真正冲突、危险操作或安全审批需要用户介入。
- 对不兼容的内容明确说“不同步”，而不是悄悄漏掉或部分覆盖。
- 让同步范围、凭据、可执行配置、外部写入都有可理解、可回滚的行为。

### 2.2 非目标

- 不做会话、附件、工作区目录或对话历史的同步（这些应独立设计）。
- 不做完整的整机备份镜像；Vault 不是“HOME 的复制品”。
- 不做团队共享、多用户 ACL、组织配额、云端协作编辑。
- 首版不做多 Vault 并行、团队市场、远端 Web 管理后台。
- 首版不强制重启 DSH；不会为了解决“需要重启”而终止正在运行的会话。
- 不把插件安装脚本审批、兼容性豁免等安全授权作为同步内容自动传播。

---

## 3. 核心概念

| 概念 | 定义 | 是否远程 | 是否本机 |
|---|---|---|---|
| **Vault** | 用户的一块存储区域，例如一个私有 Git 仓库、一个 WebDAV 目录、一个 S3 前缀或一个 Gist | 是 | 配置指针在本机 |
| **Sync Space（同步空间）** | Vault 中一个独立版本化的逻辑配置单元。Profile 映射到 profile space；Skills、指令与 home 级插件数据使用独立的 home space | 是 | 映射关系在本机 |
| **Local Profile** | `$DSH_HOME/profiles/<name>` 下真实存在的 DSH profile | 否 | 是；名字只在本机有意义 |
| **Host Layer** | DSH 安装提供的 app bundle、基础组合与平台专属内容，例如 Web/Desktop 各自的运行壳 | 不共享 | 是 |
| **Home Layer** | `$DSH_HOME/cordis.patch.yml` 的机器本地覆盖层，以及设备专属覆盖 | 不共享 | 是；参与健康检查，不能当作 profile 行写入 |
| **User Layer** | 用户新增/选择的插件、profile patch 行与用户设置 | 通过 profile space | 是 |
| **Resource** | 同步协议中的逻辑资源，例如一个 profile patch、一个 Skill、一个插件数据路径或一项凭据 | 在 manifest 中 | 采集自本机 |
| **Base** | 本机上一次成功同步时的资源内容/摘要；三方合并的公共祖先 | 否（只存本机） | 是 |
| **Generation** | 某个 space manifest 的单调版本号；用于条件写入 | 是 | 用于比较 |
| **Mapping** | 本机 profile → 远端 space 的对应关系；带启用/停用 | 否 | 是 |
| **Trust** | 用户对某个 Vault 的一次性授权：允许其内容被自动应用 | 否 | 是（需重新确认的事件见 §10） |
| **Exit Helper** | Host 启动的独立 detached 进程/脚本；等待 DSH 退出后执行离线文件写入、CLI 安装与同步，不调用活动 Host 服务 | 否 | 是（结果写回本机） |

### 3.1 Profile 映射与同步空间

- 一个 Vault 可以有多个 **Sync Space**；其中一组是 Profile Space（每个对应一个逻辑 profile 身份）。
- 一台设备上，一个 Local Profile 最多映射到一个 space。多台设备可以把各自的同名或不同名 profile 映射到同一个 space。
- **一个插件实例只管理启动它的 profile**：不枚举、不展示、不修改其他 profile。每个参与同步的 profile 都要单独安装并配置本插件；同一个 space 可以由不同设备、不同 profile 的实例分别映射。
- **映射保存在本机**，不是 Vault 的全局设置：设备 A 的 `work` 实例可以映射到 `work`，设备 B 的 `desktop` 实例可以映射到同一 space；任一实例的修改都不会改变其他 device/profile 的本地映射。
- 所有路径与 profile 名都从当前 Host/profile 上下文解析；不硬编码 `~/.dsh`、`web`、`desktop`，以支持自定义 `DSH_HOME` 与自定义 profile。
- 修改映射只影响之后的同步范围，不删除本地 profile，也不删除远端已有 resources。要清理远端空间由用户显式执行。

### 3.2 Host Layer、Home Layer 与 User Layer 的拆分

这是满足 desktop/web 共存的关键设计：

- **Host Layer**（不同步）：DSH 安装自带的 bundle、安装包拥有的依赖、app 外壳、平台专属行、设备路径。它们由当前安装决定，跨机器可能不同，不能同步覆盖。
- **Home Layer**（不同步、参与检查）：`$DSH_HOME/cordis.patch.yml` 中的机器本地覆盖。它可以覆盖 profile 行的**本地生效值**；共享的 profile row 仍留在同步空间中，但本机不用 profile 值覆盖它，也不把它写回 home patch。被覆盖的 row 标记为 `home-overridden`。
- **User Layer**（同步）：用户安装的 registry 插件及其精确版本、用户启用的官方可选 bundle 开关、用户 patch 行、可移植设置。
- 合并后应用时，Host Layer 保持本机不变，只把 User Layer 映射到本机 profile。这样：
  - Desktop 和 Web 可以共享同一套用户配置；
  - 不同 DSH 版本仍各自使用自己的 app bundle；
  - 安装包提供的 bundle 不会因为同步而消失；
  - 本地源码插件、锁文件、安装审批不会被误传。

“能共用”的判断是对 **User Layer 与共享资源** 的判断，而不是要求两台机器整个 profile 目录逐字节相同。

---

## 4. 总体架构

```mermaid
flowchart LR
  subgraph Client["客户端（Web / Desktop）"]
    UI["设置 → 配置同步"]
  end

  subgraph Host["DSH Host"]
    HostPlugin["Config Sync Host 插件"]
    Engine["同步引擎"]
    Adapters["资源适配器"]
    State[("本地状态")]
    DSHServices["DSH 官方服务"]
    Helper["退出后 Helper（独立进程）"]
  end

  subgraph Storage["存储适配器"]
    Git["Git"]
    WebDAV["WebDAV"]
    S3["S3 兼容"]
    Gist["GitHub Gist"]
  end

  Vault[("用户自有 Vault")]

  UI <-->|"本地认证路由"| HostPlugin
  HostPlugin --> Engine
  Engine --> Adapters
  Adapters --> DSHServices
  Engine --> State
  HostPlugin -->|"排队"| Helper
  Engine --> Git
  Engine --> WebDAV
  Engine --> S3
  Engine --> Gist
  Git --> Vault
  WebDAV --> Vault
  S3 --> Vault
  Gist --> Vault
```

| 层 | 职责 | 不负责 |
|---|---|---|
| Client | 设置页、状态、profile 映射、冲突窗口、恢复入口 | 不直接访问存储；不在浏览器中保存 Vault 凭据或凭据明文 |
| Host 插件 | 同步引擎、资源适配、官方服务调用、加锁、生命周期队列、HTTP 路由 | 不接管 DSH 的 profile 加载器 |
| 资源适配器 | 采集/规范化/合并/应用各类资源 | 不决定 UI，不自行选择存储 |
| 存储适配器 | Vault/Space/Manifest/Blob 的读写与能力声明 | 不解析 DSH 语义，不做合并 |
| Exit Helper | 等待 Host 退出后执行延迟推送/应用，回写结果 | 不弹冲突窗口；不做交互 |

架构约束：

- 同步引擎和存储适配器都放在 Host 侧；浏览器只通过本机认证路由读写状态。
- 通过 DSH 官方 `configEditor` / `settings` / `pluginManager` / `credentials` 服务应用配置，不在活动 profile 上直接覆盖 `cordis.patch.yml`。
- 文件系统式写入只用于确实没有官方服务的资源（例如 Skills 文件、插件数据），并走原子写、备份和路径校验。
- Exit Helper 与 Host 共享同一份协议和本地状态，但不同时持有同步锁；helper 只使用离线文件路径与 DSH CLI 的离线 profile install 路径，不调用活动 Host 的 `configEditor` / `settings` / `pluginManager` / `credentials` 服务。

架构关系以本节的 Mermaid 图为准；界面原型只覆盖配置页面。

---

## 5. 同步范围

### 5.1 内容清单

| 内容 | 采集位置/形态 | 默认 | 说明 |
|---|---|---|---|
| **Profile 用户层插件清单** | profile `package.json` 中用户安装/选择的 registry bundle 与依赖，规范化后的精确版本 | 开启 | 不含 Host Layer；不含本地路径/未验证来源；官方可选 bundle 只同步启用状态 |
| **Profile patch** | `profiles/<name>/cordis.patch.yml` | 开启 | 按 row 合并；保留注释、`!!js`、顺序；可执行配置；冲突窗口支持编辑 |
| **Skills** | `$DSH_HOME/skills` 与 `<agentsHome>/skills` 用户根下的目录包或扁平 `<name>.md`；跳过 `.system` | 开启（可关闭） | 每个 Skill 是独立单元；资源文件一起走；项目根（`.dsh/skills`、`.agents/skills`）不在范围；脚本内容需扫描/确认 |
| **全局指令** | `$DSH_HOME/AGENTS.md` 与 `<agentsHome>/AGENTS.md` | 开启（可关闭） | `<agentsHome>` 为 `$DSH_AGENTS_HOME` 或 `~/.agents`；不含项目目录里的指令链 |
| **插件数据** | 用户显式选择的 `$DSH_HOME` 相对路径或当前 profile 内路径 | **关闭，需选择** | 只同步可兼容路径；不透明内容，不做行级合并 |
| **凭据** | 用户选择的 `$DSH_HOME/.credentials.yaml` 条目（`refs` / `records`） | **关闭** | 独立资源但不加密；仅允许在 private 验证通过的存储上同步；不是普通配置的一部分；OAuth grant 默认不选 |
| **Agent 预设** | 以 DSH 预设 bundle 的形式由 profile 管理；不再读取旧 `.agent-presets` 目录 | 随 Profile User Layer | 作为 bundle/插件声明同步；不扫描旧目录；来源不可用的本地预设保持本机 |

默认开启的 Profile 配置与 Skills/指令不会覆盖整个 HOME。**`$DSH_HOME/cordis.patch.yml`（Home Layer，机器本地覆盖层）不参与同步。** 如果它覆盖了某个同步中的 profile 行，该行在本机标记为 `home-overridden`：它**仍属于共享的 profile row 集合**，远端行不会被删除；发布时重新合并并保留远端该行的值，不使用本机被覆盖的 profile 值，也不通过 `settings` / `configEditor` 把它写进 home patch。远端对该行的变化更新共享状态，但本机不应用（本机生效值仍是 home patch）；健康/映射检查显示警告，不阻塞其他行的同步。用户要共享该行的本机 profile 值，必须先把覆盖移入 profile 或移除 home 覆盖；首版不提供自动改写 home patch 的路径。**会话、附件、工作区登记、会话投影缓存、浏览器数据、`node_modules`、`dsh-runtimes`、日志、临时文件、锁文件、安装审批/兼容性豁免不在同步范围内，即使它们位于看起来可同步的目录中也会被硬排除。** 首版也不自动同步本地源码插件（`link:` / `file:`）和未验证的 Git/tarball 插件来源。

### 5.2 "可兼容"的定义

一个资源/映射要被纳入自动同步，必须通过以下检查：

1. **DSH 与协议版本**：当前运行版本满足 manifest 的 DSH 范围；客户端认识该资源的 `kind` 与 `format`。未知版本拒绝应用，不猜测。
2. **插件可安装性**：对同步的 registry 插件，目标平台（OS/CPU）和 `engines.dsh` 满足；安装版本可从配置的 registry 解析。
3. **Profile 结构**：User Layer 的 patch row 能映射到目标 profile 的加载结构；本地只读层、host layer 与平台专属行不被误删。
4. **资源格式**：Skills/指令是文本或可识别的目录结构；插件数据路径有明确内容类型/限制；凭据为允许的条目类型。
5. **安全与大小约束**：不包含未处理的敏感字段、不越界、不超单文件/总量限制、不包含符号链接逃逸。
6. **Home 覆盖检查**：profile 行被 home patch 覆盖时，该行标记为 `home-overridden` 并出现在报告中；共享行继续保留/合并，本地应用跳过它，不会通过服务把 profile 值写进 home patch。
7. **用户选择**：映射开关打开、该类别未被关闭；对凭据等敏感资源，还需显式开启。
8. **存储私有性**：凭据资源只能在 Vault 的 private 可见性验证通过时同步；public、unlisted 或无法验证（unknown）的存储一律不启用凭据类别。

结果只有两种主状态：

- **可共用（compatible）**：除明确标记为 local-only（本机专属、本地源码等）的项外，纳入共享投影的内容可应用；`home-overridden` 行作为本机生效覆盖警告，不影响其余内容；允许打开映射开关。
- **不可共用（blocked）**：至少一项已选同步内容无法应用；映射开关禁用，并列出具体原因。用户可禁用那个类别/移除不兼容插件后重新检查；首版不自动跳过“必选”资源来伪造通过。

非阻塞提示（例如自动忽略了的本机专属/本地源码项、`home-overridden` 行、某个插件数据路径需要重启）不改变“可共用”状态，但会显示在映射检查详情里；被 home 覆盖的行保留在共享状态中但不在本机应用，远端变更不会静默覆盖本机 home 值。

### 5.3 硬排除列表

以下内容不进入 Vault，不因用户把某个父目录加入插件数据而传播：

- `sessions/**`、`attachments/**`、`storages/session_projcache/**`、会话索引/归档；
- `storages/workspace.json` 与 workspace 目录（首版不映射工作区；只保留本机）；
- `node_modules/**`、`dsh-runtimes/**`、缓存、日志、临时文件、浏览器 profile/Cookies；
- 账号登录态、SSO/Cookies、未单独选择的 OAuth grant 记录；
- 本地 `/absolute/path`、`file:`、`link:`、未验证 tarball/Git 插件来源；
- 任何符号链接逃逸、路径穿越、设备文件、不可读文件。

未来若要做会话同步或工作区同步，应当独立空间/独立协议，不应复用“配置同步”的合并语义。

---

## 6. Profile 映射与 Desktop / Web

### 6.1 映射规则

- Profile 映射由用户在设置页显式创建；**不会**因为名字相同、都是默认 profile 或位于同一台机器就自动合并。
- 每个 Local Profile 有一个“参与同步”开关；只有映射成功且开关开启时，它才会写入远端/接受远端变化。
- 映射可以指向已有 space 或新建 space；space ID 稳定，本地 profile 名可以任意。
- 一个插件实例只处理当前启动的 profile；一个 Local Profile 只映射到一个 space。同一个 space 可以被多台设备、多个不同名 profile 的各自实例映射。
- 映射是该 profile 的本地状态；远端只记录资源和 last writer，记录本地 profile 名没有跨机意义。
- 插件不枚举、不显示、也不修改其他 profile；映射页只显示当前 profile。其他 profile 的同步必须由它自己的插件实例完成。
- Desktop 没有自定义 profile 入口：它固定使用 `desktop`；自定义 profile 是 `dsh --profile <name>` 的 CLI 能力。

### 6.2 示例：自定义 Web profile + 固定 Desktop profile

先明确一个平台事实：**Desktop 应用固定使用保留的 `$DSH_HOME/profiles/desktop` profile**，目前没有让它切换任意自定义 profile 的入口；自定义 profile 通过 `dsh --profile <name>` 由 CLI 启动器创建和启动。因此映射示例不能再假设存在“自定义 Desktop profile `work-desktop`”。

假设：

- **设备 A**：Linux + Web，本次启动的 profile 是 `work`（自定义，可从 `web` 模板用 CLI 创建）；本插件实例只管理 `work`。
- **设备 B**：Windows + Desktop，本次启动的是固定的 `desktop` profile；本插件实例只管理 `desktop`。
- **Vault**：`personal`（例如一个 WebDAV 目录）。

映射表：

| 设备 | 本地 profile | 类型 | 映射到的空间 | 结果 |
|---|---|---|---|---|
| 设备 A（Linux Web，启动 `work`） | `work` | Web · 自定义 | `personal/work` | **开启**；用户层检查通过 |
| 设备 B（Windows Desktop，启动 `desktop`） | `desktop` | Desktop · 固定 | `personal/work` | **开启**；用户层检查通过 |

每台设备上的插件实例只显示、管理本次启动的 profile；上表是两台设备各自实例的映射结果，不是某一个实例同时管理两个 profile。设备 A 若还有 `web` profile，需由 `web` 自己的插件实例配置，本实例不枚举、不显示也不修改它。

**为什么 `work` 与 `desktop` 能共用：**

- 两个 profile 的用户层相同：同一组 registry 插件及版本、可移植 patch 行、相同的 Skills/指令选择；
- 两边的 Desktop/Web 应用壳、安装包提供的 bundle、设备路径和平台专属行不同，但这些属于 Host Layer，不进入共享 manifest；
- 目标 DSH 版本满足要求，同步的插件在两端平台都可用；
- 兼容性检查通过后，由用户分别打开“参与同步”开关。

**不兼容时：**

- 如果 B 的 `desktop` 含一个 Windows 专用插件 `win-voice`，或 A 的 `work` 含 Linux/macOS 专用插件，而它们属于要同步的 User Layer，则 `personal/work` 的映射会被判为不可共用，开关禁用；
- 用户可移除不兼容插件、保持该 profile 仅本机，或把它单独映射到另一个空间；不会静默只同步“能传的”部分；
- 如果要让默认 `web` 与 `desktop` 共用，规则完全一样：分别启动对应 profile，由各自的插件实例显式映射并检查；系统不会因为名字是默认 profile 就自动合并。

**Desktop 的固定 profile 限制：**

- Desktop 的 `desktop` 可以在 Desktop 自己的插件管理器里安装插件、修改配置，但不能在 Desktop 端另建一个自定义名字的 desktop profile；
- 同步插件的“Profile 映射”只映射已经存在的 profile，不会替用户创建 DSH profile，也不会让 Desktop 改用一个自定义 profile；
- 需要自定义 profile 时，在 CLI 中用 `dsh --profile work` 启动 Web 组合；这不是 Desktop 应用窗口。

### 6.3 Desktop/Web 与 Desktop/Desktop 的同步效果

Desktop 固定使用 `desktop` profile，Web 使用 `web` 或自定义 Web profile。Desktop 与 Web 之间、两台 Desktop 之间，都可以把已有 profile 映射到同一个 space；前提仍是用户层与当前 `surface` 兼容，且用户显式开启映射。同步只覆盖可兼容的 User Layer，不会复制整个应用或 HOME。

| 场景 | 允许共享映射的条件 | 会同步的内容 | 保持本机的内容 |
|---|---|---|---|
| **Desktop ↔ Web（相同 OS）** | DSH 版本兼容；共享 User Layer 中没有只适用于 Desktop 或只适用于 Web 的插件/配置。相同 OS 也不能跳过 `surface` 检查。 | registry 插件及启用状态、可移植 patch 行、选定的 Skills/指令/插件数据、可选凭据；冲突进入询问或按策略处理。 | Desktop/Web 各自的应用壳与 Host Layer、应用面专属 UI/设置、绝对路径、home patch 覆盖、`node_modules`、会话、缓存。 |
| **Desktop ↔ Web（跨 OS）** | 在上一行基础上，还要通过 OS/CPU、native 依赖和平台专属项检查；范围更窄。 | 跨平台且跨应用面的可移植用户层：跨平台插件、可移植配置、文本类 Skills/指令、明确兼容的插件数据。 | 同上，另外平台专属插件、shell/路径设置、OS 专用脚本/数据留在本机或被排除。 |
| **同平台 Desktop ↔ Desktop**（Windows ↔ Windows / macOS ↔ macOS） | 同为固定 `desktop` profile；检查 DSH 版本、插件、架构/平台。 | 与 Desktop ↔ Web 相同的“可移植用户层”，通常可用面更大。 | Desktop 应用壳、Host Layer、绝对路径、home patch 覆盖、`node_modules`、会话、缓存。 |
| **跨平台 Desktop ↔ Desktop**（macOS ↔ Windows） | 只有共享 User Layer 全部可跨平台时才允许。 | 与上一行相同的可移植用户层，但应用面向限制更严格。 | 同上，另外平台专属插件、native 依赖、shell/路径设置、OS 专用插件数据与脚本保持本机或排除。 |
| **不兼容的组合**（任一应用面或平台不满足） | 不建立共享映射；不会静默只同步“能传的部分”。 | 无可共享映射。 | 全部本机；各自的 profile 可单独映射，或保持本机。 |

补充规则：

- **`surface` 和 OS 是两个独立检查。** 即使两台机器都是 Windows，只适用于 Desktop 的插件在 Web 上仍可能无法运行；只适用于 Web 的插件也无法装进 Desktop。Desktop/Web 各自的应用壳属于 Host Layer，不进入 User Layer。
- **典型的应用面阻断**：用户安装或启用了需要 Desktop renderer、Electron/本机 UI 能力或仅在 Web 可用的插件/bundle。用户启用的官方可选 bundle 属于 User Layer；是否阻断以插件/bundle 的实际 `surface` 支持为准，而不是只按它在 Web 插件页是否被隐藏来判断。宿主安装自带的 Host Layer 才自动忽略。
- **当前为 profile 级判定**：不兼容的插件/配置会让整个共享映射阻塞，不会在同一个 profile 里偷偷保留“Desktop 专属插件本机、其他插件同步”的半共享状态；需要这种效果时，应将该 profile 仅本机或拆分到独立空间。后续若要支持“单插件只本机”，需要单独设计 local-only plugin 语义。
- **DSH 版本不可假设相同**：Desktop 自带一套运行时，Web 可能来自另一套 CLI 安装；版本超出 manifest 的 DSH 范围时阻断，即使应用面和 OS 都一致。
- **Desktop/Web 行为/状态不同步**：Desktop 窗口/菜单/壳层设置、Web 浏览器侧状态、设备路径、环境变量和本机凭据存储都不进 profile 的 User Layer。
- **Skills/指令/插件数据/凭据**：仍按各自开关和兼容性检查；不因为 profile 共享就自动纳入。会话、附件、工作区登记始终不同步。
- **冲突行为不变**：同一 patch row / 设置行两边都改时进入冲突；不会因为一端是 Desktop、一端是 Web 就自动采用某一方。

### 6.4 兼容性检查如何执行

检查需要在本地运行，因为协议、插件 registry、DSH 版本和平台信息都以目标机器为准：

1. 读 space manifest 的资源版本与 `requires`；
2. 用 DSH 的 `pluginManager` 查看目标 profile 支持的 bundle/包、平台与应用面（Desktop/Web）限制；
3. 对每个将要同步的插件检查 `engines.dsh`、peer、`os`/`cpu`，以及是否只能在 Desktop 或 Web 运行；
4. 对 patch 行检查能否在本机 profile 的加载结构中定位；不认识的资源格式直接失败；
5. 对跨 OS 的映射检查平台专属用户项：绝对路径、Windows 盘符/UNC、POSIX 路径、shell/可执行文件、带平台脚本的 Skills、OS 专属插件数据等；可检测项标为 `platform-specific`，要求用户设为 local-only 或排除，否则阻塞；
6. 检查 `$DSH_HOME/cordis.patch.yml` 对该行的覆盖：覆盖行标为 `home-overridden`，保留共享行、本机不应用，不自动改写 home patch；
7. 忽略本机专属/本地源码项，但将其记录在“本机保留”列表中；
8. 生成一个可读的检查报告：通过项、警告项、阻塞项。

如果用户改动了同步内容类别，检查需要重新执行；之前打开的映射不能直接沿用旧判定。

### 6.5 原型

对应原型：[Profile 映射](./prototypes/02-profile-mapping.png)（[SVG 源文件](./prototypes/02-profile-mapping.svg)）。

原型展示的是**当前启动 profile 的设置视图**（示例为 `work`）；设备 A/B 的跨设备映射见 §6.2。原型中展示了：

- 只显示当前 profile `work`（Web · 自定义）到同步空间 `work` 的映射；
- 说明本插件只管理本次启动的 profile，不列举或修改其他 profile；
- 其他 profile（`desktop`、`web` 等）需要各自在对应会话中安装并配置本插件；
- 兼容性检查卡片汇总当前 profile 的检查结果。

不兼容的桌面/插件/平台组合会把当前 profile 的映射判为阻塞，表现见 §6.2 与 §6.3；原型不展示该替代状态。

---

## 7. 资源模型与合并规则

### 7.1 资源类型

| Resource kind | 采集单位 | 合并单位 | 应用方式 |
|---|---|---|---|
| `profile.manifest` | 一个 profile 的 User Layer 清单 | 依赖/包条目、bundle 顺序 | 通过 `pluginManager` 安装/启用/移除（高风险操作需确认） |
| `profile.patch` | 一个 profile 的 `cordis.patch.yml` | row id；必要时该 row 内的字段 | `configEditor` / `settings`；无法在线表达的 row 走退出后 helper |
| `home.skill` | 一个 Skill：目录包或扁平 `<name>.md` 文件 | Skill 单元；内部文本可三方合并 | 原子文件写入 + 原生加载/下次启动 |
| `home.instructions` | `$DSH_HOME/AGENTS.md` 或 `<agentsHome>/AGENTS.md` | 文件单元；文本行级合并 | 原子文件写入 + 下次加载 |
| `home.plugin-data` | 用户选择的 `$DSH_HOME` 相对路径文件/目录 | 不透明单元，整体合并 | 文件原子写；可能延迟到下次启动/重载 |
| `profile.plugin-data` | 用户选择的当前 profile 内相对路径 | 不透明单元，整体合并 | 同上；随该 profile space 同步 |
| `credentials.item` | 用户选择的一个凭据条目 | 条目级；不加密、明文存储（仅 private 存储） | `credentials` 服务写回；冲突按策略 |

> 资源是“逻辑同步单元”，不等于 DSH 文件。Profile 的四个配置文件不会作为一个 tarball 资源；Skills/插件数据也不能绕开资源类别。

### 7.2 Profile patch

- 同步的 `profile.patch` 是当前 profile 的可移植行投影；Host Layer 与明确的本机专属行不进入共享投影。**被 home patch 覆盖的 row 仍属于共享 row 集合**：本机不应用它，发布时重新合并远端该行并保留，避免把它当成删除；本机 profile 中该行的值不发布。
- **发布时必须重新合并本机不会应用的行。** 对 `home-overridden` row，manifest 中的共享值来自远端/上一次共享状态，而不是本机 profile 值；因此不能因为本机跳过应用就从远端删除该 row。其他 row 的本地变更正常发布。
- 以 row 的 `id` 为合并单元；不同 row 的修改自动合并，同一 row 在本地和远端都变化时产生冲突。
- 不将 YAML 整个转成 JSON 再写回；必须保留注释、引号、顺序、`!!js`。
- 对 DSH 的 `[id]` 行，patch 的 `config` 是整值替换；因此同 row 被双方修改时不能尝试“深度合并 JSON”蒙混过去，应进入冲突窗口或使用该行已知的语义规则。
- **`settings` 不是第二个同步资源。** Profile patch 仍由 `profile.patch` 唯一拥有；`settings` 只是某些行的字段级应用适配器，用于 revision 检查和保留未提交的 secret。对同一 row 的字段级合并与冲突没有独立资源，避免两条合并路径对同一段 YAML 双重应用。
- 对可通过 `settings` 服务编辑、且只有可编辑字段变化的行，适配器可以在同一个 `profile.patch` 资源内用 `settings` 的 `mutate` + revision 应用字段；`replace` 只在明确整体重置时使用。所有写入前必须确认实际落点。
- 对 `home-overridden` row：本机共享 base 跟随远端/共享值推进，不产生普通的本地/远端冲突；本机应用跳过它，本机 profile 中该行的值不发布。若远端删除该 row，共享状态记录删除，本机仍由 home 提供生效值；移除 home 覆盖后，该 row 才重新按普通三方合并处理，可能进入冲突窗口。
- 如果 `settings` 或 `configEditor` 因为 home patch 覆盖而会把写入落到 home patch，**同步引擎不调用它执行 profile 变更**；该 row 按 §5.1 的 `home-overridden` 处理，避免影响同一 home 下其他 profile。
- 对 `configEditor` 无法管理的行（例如 home patch/CLI overlay 新增的结构、受限的嵌套行），首版不直接覆盖活动文件；放入待应用队列，由退出后 helper 或下一次启动应用。
- 冲突窗口显示本地/远端版本（row 级，必要时到字段级），并允许直接编辑合并结果；保存前按当前 DSH schema 校验。`settings` 字段冲突不是独立标签页。

### 7.3 Profile manifest（User Layer）

- 同步内容是一个归一化后的 User Layer，而不是整份 `package.json`：
  - 用户安装的 registry bundle 及其精确版本；
  - 用户对官方 optional bundle 的启用选择（不记录安装包版本）；
  - 用户选择的 bundle 顺序；
  - 如果存在不可同步的本地插件声明或未知来源，保留在本机并在检查报告中列出，不把它传给另一台机器；
  - Host Layer（核心 app bundle 等）不写入 manifest。
- 合并时按 package 名对齐依赖；同一 package 两边不同版本 -> 冲突/需选择；bundle 顺序以本地顺序为基准合并远端新增项；不修改 Host Layer。
- 应用时：
  - 缺少的 registry 插件用 DSH 的插件管理入口（活动 Host）或退出后 helper 的 DSH CLI 离线 profile install 路径按精确版本安装/启用；首版不把锁文件作为同步对象，传递依赖由目标机器的包管理器解析；需要完全复现传递依赖时，后续需把锁文件/完整性信息纳入受控资源；
  - 新版本安装前检查 `engines.dsh`、peer 和平台；不满足时阻断，不做“装了再说”；
  - 删除插件、卸载本地已有 bundle 属于破坏性操作，需确认；
  - 需要新构建脚本许可或兼容性豁免时暂停并提示，不自动授予（见 §10）；
  - **应用顺序**：先确保插件包已安装/启用，再应用依赖这些插件的 patch row；`configEditor.insert()` / `editRow()` 要求目标行写入后激活，如果插件管理过程报告需要重启、或行无法激活，则把“插件安装 + 依赖 row”作为一个计划一起延迟到退出/下次启动，不能只写入一半。
  - **Agent 预设**：用户级预设以预设 bundle 的形式随 Profile User Layer 处理；不扫描已经不再读取的 `$DSH_HOME/.agent-presets` 目录。

### 7.4 Skills、指令与插件数据

- **Skills**：只覆盖用户根 `$DSH_HOME/skills` 与 `<agentsHome>/skills`（`$DSH_AGENTS_HOME` 或 `~/.agents`）；支持目录包 `<name>/SKILL.md` 与扁平 `<name>.md`，跳过 `.system`，不扫描项目根（`.dsh/skills`、`.agents/skills`）或自定义 skill 目录。每个 Skill 是一个资源；资源 ID 包含来源根以避免同名碰撞。每个 Skill 内修改可以按文件行级合并，但删除 Skill/跨平台脚本变化需要确认或明确策略；二进制资源按字节保存，脚本视为可执行内容。
- **全局指令**：只覆盖 `$DSH_HOME/AGENTS.md` 与 `<agentsHome>/AGENTS.md`；按文件资源，文本行级三方合并，冲突进入窗口；不触碰项目目录内的指令链。
- **共享 agents 根的边界**：`<agentsHome>`（`~/.agents`）可能同时被其他 coding agent 使用；首版把 DSH home 根作为默认，首次纳入 agents 根的 Skills/指令时必须单独确认，并提示会读写共享目录。
- **插件数据**：没有通用 DSH 契约，首版按不透明单元处理：
  - 文本/JSON 可尝试结构/行级合并，但只有用户确认路径且不涉及未知 schema 时才自动应用；目录按文件合并/删除需明确墓碑；
  - 不兼容的格式（数据库、二进制、锁文件、运行时状态）默认不同步；
  - 冲突时保留双方副本，不能假设能合并；
  - 应用可能延迟到 DSH 退出后或下次启动，避免写入正在使用的数据文件。
- **凭据**：不是普通资源；独立开关、不加密、仅允许 private 存储，见 §10。

### 7.5 删除与首次同步

- **删除是显式操作**：manifest 中的 tombstone（`state: deleted`）或资源内文件墓碑；不能仅凭“远端没有这个字段”就删除本地未知文件。
- **用户取消勾选一个类别**：只表示本设备不再参与该类别的同步；不删除远端已有内容，也不删除本地内容。要删除远端需显式操作。
- **移除映射**：不删除本地 profile，不删除远端空间；只停止之后的同步。
- **首次同步**（没有 base）：
  - 本地为空、远端有数据：显示将写入的资源/插件清单，兼容检查通过后可自动采用远端；
  - 本地已有数据、远端也有数据：必须展示差异，让用户选择本机/远端/按资源合并；不走“最后写入者赢”；
  - 两边都为空：建立空间并从本机推送。
- 首次连接永远需要用户显式确认；之后的兼容变更才自动执行。

---

## 8. 同步协议与清单

### 8.1 设计目标

- **后端无关**：逻辑模型是 Vault/Space/Manifest/Blob，Git/WebDAV/S3/Gist 只是适配器。
- **版本化**：space manifest 有单调 generation；存储层条件写入。
- **内容寻址**：文件内容以不可变 blob 保存；相同内容只存一次。
- **安全并发**：任何 manifest 更新必须在读到的基础版本上成功，否则重新拉取并合并。
- **可诊断**：每次同步有可读的状态、失败原因和两侧版本，不把网络错误伪装成冲突。
- **可拒绝**：协议版本、资源格式、未知资源类型、DSH 版本不兼容都 fail closed。

### 8.2 Vault 布局

逻辑布局（各适配器可映射为自己的物理表示）：

```text
vault/
├── vault.json                    # 固定身份、协议版本；只创建一次
├── spaces/
│   └── <spaceId>/
│       ├── manifest.json         # 该同步空间的当前快照
│       └── blobs/<id>            # 不可变内容对象
├── home/
│   ├── manifest.json             # Skills / 全局指令 / 插件数据
│   └── blobs/<id>
└── secrets/
    ├── manifest.json             # 凭据资源索引；仅 private 存储允许创建
    └── blobs/<id>
```

- `vault.json` 不是可变 HEAD；它是 Vault 身份标识。创建时使用条件写，避免误用普通仓库或覆盖别人的仓库。
- `spaces/<spaceId>/manifest.json` 与 `home/manifest.json` 独立更新，所以一个 profile 的同步不会改动其他 profile；多个设备同时改不同空间不会相互阻塞。
- 每个 space manifest 只描述自己的当前资源；旧版本是否保留由后端决定（Git 天然保留历史；WebDAV/S3/Gist 首版不承诺远端多版本）。
- 空间通过列举 `spaces/*/manifest.json` 发现，不维护一个每次都变的全 Vault 索引；这样不同空间可以独立更新，不争抢同一个全局指针。
- Blob 只追加，不被原地修改；内容哈希用于去重与校验。首版不自动清理远端旧 blob；旧对象按保留策略作为维护任务处理，不在同步关键路径里删除。

### 8.3 Space manifest 示例

```json
{
  "protocol": "dsh-config-sync",
  "version": 1,
  "vaultId": "vault_01J...",
  "spaceId": "work",
  "name": "work",
  "scope": "profile",
  "generation": 17,
  "updatedAt": "2026-12-23T14:00:00Z",
  "updatedBy": "device-7c...",
  "requires": {
    "dsh": ">=0.3.0-0",
    "platforms": ["linux", "darwin", "win32"]
  },
  "resources": [
    {
      "id": "profile.manifest",
      "kind": "profile.manifest",
      "format": 1,
      "state": "active",
      "merge": "user-layer",
      "files": {
        "manifest.json": { "blob": "sha256:...", "size": 412 }
      }
    },
    {
      "id": "profile.patch",
      "kind": "profile.patch",
      "format": 1,
      "state": "active",
      "merge": "row-id",
      "files": {
        "cordis.patch.yml": { "blob": "sha256:...", "size": 1830 }
      }
    }
  ]
}
```

示例中的 `...` 为占位符。

注意 `profile.patch` 的 blob 是**共享 row 集合的序列化**，不要求与本机 profile 文件逐字节相同：本机专属行不进入共享集合；`home-overridden` 行保留远端共享值，发布时重新合并而不能删除。

字段说明：

| 字段 | 作用 |
|---|---|
| `protocol` / `version` | 协议名与协议版本；不认识的版本拒绝，不做降级猜测 |
| `vaultId` | 防止把另一个 Vault 的 manifest 混入当前 Vault |
| `spaceId` / `name` / `scope` | 逻辑空间身份；本地 profile 名不进入此字段 |
| `resources[].kind` | 例如 `profile.manifest`、`profile.patch`、`profile.plugin-data`；Home 使用 `home.skill`、`home.instructions`、`home.plugin-data` |
| `generation` | 写入条件；每次更新递增 |
| `requires` | 最低 DSH 范围与平台提示；目标机器仍会在本地重新检查 |
| `resources[]` | 资源 ID、kind、format、state、merge 语义与文件/blob 引用 |
| `state` | `active` 或 `deleted`；删除用 tombstone，不依赖“缺失即删除” |
| `updatedBy` | 最后一次写入的设备；用于诊断，不用于合并胜负 |
| `files` | 相对路径 → 内容对象；资源内路径不得为绝对路径或包含 `..` |

实现细节可以调整，但以下不变量不能破坏：**版本化、内容寻址、条件写 manifest、显式墓碑、资源格式可拒绝、本地映射不进入远端身份。**

### 8.4 Home 与凭据的 manifest

- `home/manifest.json` 使用相同结构，`scope` 为 `home`，资源为 `home.skill`、`home.instructions`、`home.plugin-data`；profile 内的插件数据则作为 `profile.plugin-data` 放在对应 space manifest 中。为避免示例过长，§8.3 不再重复展示 Home manifest。
- `secrets/manifest.json` 保存凭据条目的结构与 blob 引用；凭据名称/值在 blob 中**以明文保存**，不做加密。条目标识使用稳定但不透明的 ID；值为普通同步资源。仅当 Vault 被验证为 private 且用户显式开启凭据同步时才创建/更新这些资源；客户端直接合并，不涉及解密。
- 若开启 Gist，`secrets/` 永远不可用：Gist 的 secret 只是 unlisted，不是 private。
- 如果用户不做凭据同步，`secrets/` 不创建或保持为空。

### 8.5 条件写入与后端能力

| 后端 | 原子性/并发 | 历史 | 额外约束 |
|---|---|---|---|
| Git | 一个 commit 原子写入 manifest + blobs；ref 更新提供强条件 | 天然保留历史 | 需要远端分支与凭据；不要把 Vault 放在已有代码仓库根目录；首版只支持专用分支/仓库。凭据明文写入后会留在 Git 历史中，删除/轮换不能保证从历史清除；仅允许 private 仓库并明确提示 |
| WebDAV | 依赖 ETag/`If-Match`；先写 blobs，再条件写 manifest | 首版不承诺 | 某些服务器 ETag 弱或缺失；连接测试必须检测，否则标为受限并禁止自动并发写 |
| S3 兼容 | 支持条件 PUT / 版本 ID 时是强条件；否则受限 | 取决于版本化配置 | 需要检查 provider 的条件写能力与限制；不能假定所有 S3 兼容服务都支持强条件写 |
| GitHub Gist | 仅当所用 API 能证明以 revision 作为服务端前置条件时允许自动；否则只读/手动 | 有限（Gist 历史） | unlisted 不是 private；**禁止凭据同步**；有大小/文件数量限制；不适合大插件数据 |

**原则**：自动同步要求后端对 manifest 提供可验证的条件写入（CAS）。不满足这一点的适配器只能用于只读预览或显式手动导出，不开启自动触发器；本稿不提供“没有 CAS 但假装安全”的单写者降级。网络故障、认证失败与版本冲突要分别报告，三者处理路径不同。

### 8.6 一次同步的流程

```mermaid
sequenceDiagram
  participant T as 触发器
  participant E as 同步引擎
  participant L as 本机
  participant R as 远端

  T->>E: 开始同步
  E->>L: 采集资源并与 base 比较
  E->>R: 读取 manifest（带条件缓存）
  R-->>E: manifest + 变更 blob
  E->>E: 按资源做三方合并并校验
  alt 冲突且策略为询问
    E->>L: 保存两侧版本和冲突记录
    E-->>T: 暂停该资源并通知
  else 无冲突或可自动裁决
    alt 需要更新远端
      E->>R: 上传新 blobs
      E->>R: 条件写 manifest（generation/ETag/commit）
      alt 条件写失败
        R-->>E: 版本已变化
        E->>E: 丢弃计划；本机不改写，重新拉取并合并
      else 成功
        R-->>E: 新 generation
        E->>L: 备份并应用本地变化
        alt 本地应用失败
          E->>L: 恢复备份；记录 publishedBase / pendingApply
        else 成功
          E->>L: 更新 base 与结果
        end
      end
    else 仅拉取远端
      E->>L: 备份并应用本地变化
      alt 本地应用失败
        E->>L: 恢复备份；base 不推进
      else 成功
        E->>L: 采用远端 generation 并更新 base
      end
    end
  end
```

几个必须明确的语义：

- **先校验并条件发布，再应用本机**：先在本地验证计划与 schema，再上传 blobs 并条件写 manifest；条件写失败时丢弃计划，不改写本机。远端写入成功后才应用本机。这样在 CAS 失败时本机没有被改写。
- **远端成功但本地应用失败**：恢复本次备份，并把已发布的 generation/内容写入每个资源的 `publishedBase` 与 `pendingApply`（记录发布时的本地快照）。此时旧 `base` 不能作为下次自动合并的起点；该 space 的普通自动合并暂停。下一次同步若本机相对发布快照没有新改动，则直接重试应用远端（若远端已前进，应用新的 head）；若本机在恢复后又有新改动，则进入恢复/冲突流程，不允许“本机优先”静默覆盖更新的远端。这样不会把已经包含在远端 M 中的本机修改当作新本地修改，再次参与“本机优先”胜负。
- **只拉取不产生本地改动**时，如果远端 manifest 已经领先，应用后直接采用远端 head 更新 base，不需要重写 manifest。
- **冲突不是失败**：冲突资源保留在 pending 状态，其他无冲突资源可以继续；同步整体可以部分成功，但状态必须精确到资源。
- **本地 base** 保存上次成功同步时的内容（或足够合并的快照）。仅保存 hash 不足以做字段/行级合并；base 放在本机受保护目录，权限 `0600`，不进入 Vault。
- **合并前校验远端**：校验 manifest 的 vaultId、协议版本、generation、blob 哈希；错误的或损坏的远端不被应用。
- **删除使用墓碑**：`state: deleted` 可以参与合并；资源内文件的删除用类似标记/清单实现；不把“远端缺文件”当作普遍删除信号。
- **条件写失败**：重新 fetch 后只重试受影响的 space；不能带着旧 base 继续推。

### 8.7 本地状态

本机状态（建议 `$DSH_HOME/dsh-config-cloud/`，不进入同步），按 profile 隔离：

- `device.json`：设备 ID、显示名；设备级，不含 profile 映射；
- `profiles/<profile>/`：当前 profile 实例的本地状态；`<profile>` 用 DSH profile 名派生的安全目录名：
  - `config.json`：Vault 连接的非秘密字段、当前 profile 映射、内容/触发器/冲突策略等（§15.1）；
  - `vault.json`：当前 Vault 类型、地址、空间映射、最近结果与 private 验证结果（敏感认证信息不在此文件）；
  - `bases/`：每个 space 的 base 快照，以及发布后待应用的 `publishedBase` / `pendingApply` 事务记录；
  - `backups/`：应用前快照（滚动保留）；
  - `conflicts/`：未解决冲突的两侧版本与说明；
  - `queue/`：退出后/重启后的待任务；
  - `runtime.json`：当前 profile Host 的启动 epoch 与 PID（helper 用于检测该 profile 的新 Host 已启动）；
  - `logs/`：脱敏日志；
  - `lock`：当前 profile 的单写者锁；
- `home.lock`：设备级 home 资源写入锁；只保护共享的 Skills/指令/home 插件数据，不保存其他 profile 的配置或映射。

后端认证 token/密码通过 DSH `credentials` 服务或本机 `0600` 文件保存，不放进被同步的 profile patch、不写入日志、不回显到 UI。它们与“同步到 Vault 的用户凭据”不同：后者不加密，仅允许 private 存储（§10.2）。浏览器只通过 Host 路由访问当前状态。

---

## 9. 自动同步、生命周期与冲突

### 9.1 触发器

| 触发器 | 默认 | 行为 | 不可用/失败时 |
|---|---|---|---|
| **启动时** | 开 | Host 就绪后拉取、合并并应用可在线生效的变更；首次连接仍先确认 | 失败进入重试与状态提示；不阻塞 DSH 启动 |
| **定时** | 开，15 分钟（5/30/60 可选） | 周期检查；同一时间只允许一个同步任务 | 失败退避；离线时保留 dirty 标记 |
| **退出时** | 开 | Host 记录任务并启动 detached helper；helper 等待 Host 退出后执行拉取/推送/延迟应用 | helper 无法启动/进程被强杀时，任务转入下次启动 |
| **重启后** | 开 | Host 重启后继续同步，并完成已排队的待应用变更 | 仍失败则保留待办，不重复破坏性操作 |
| **手动“立即同步”** | 始终可用 | 立即执行一次完整同步，不受定时器限制 | 冲突仍按策略处理 |

说明：

- **启动时**与**重启后**的区别：启动时侧重“发现并同步”；重启后侧重“完成上次遗留的需重启变更 + 再同步”。如果 DSH 重启前 helper 已把 profile/package 文件应用，启动时自然使用新内容，再按需拉取增量。
- 如果存在 §8.6 的 `pendingApply`（远端条件写成功但本机应用失败），启动/重启或下一次触发时先完成该事务（本机没有新改动则重试应用远端 head）；在处理完前，该 space 不做普通自动合并。
- **退出时不是“插件退出回调里做异步工作”。** DSH 的进程关闭控制器只有约 5 秒的有界宽限（`PROCESS_SHUTDOWN_TIMEOUT_MS`），正常退出时可用于保存短状态，但不能保证完成网络拉取、插件安装或大文件写入。
- **Exit Helper 的具体模型**：Host 插件在启用退出触发时启动一个随插件交付的 detached Node helper（不创建系统服务、登录项或常驻守护进程），并写入退出队列；helper 记录 Host PID 与队列文件，不依赖 Host IPC，使用同一份协议/本地状态，但不能与 Host 同时持锁。Host 完整退出后它取得锁，执行以下**离线操作**：拉取/推送/合并、写入已完全验证的 profile 文件（含 profile.patch/manifest，写前备份）、写入 Skills/指令/插件数据文件，以及通过 DSH CLI 的 profile install 路径安装插件。它不调用活动 Host 的 `configEditor` / `settings` / `pluginManager` / `credentials`：需要这些服务的操作（通过 credentials 服务写入凭据、无法离线校验的插件操作、需要用户确认的构建脚本/`!!js`）留在队列，由下次启动处理。结果写入 queue/result 文件，下次 Host 启动读取并展示。
- **新 Host 启动时要让位**：Host 每次启动写入 `runtime.json` 的 epoch 与 PID；helper 在取锁前、以及提交每个资源事务前检查 epoch。若发现新 Host 已启动，helper 停止后续操作、释放锁，把未完成项留在队列；Host 启动时也会检查 helper 锁，避免两者同时写。已经原子提交的单个资源保持一致，半未提交的计划不会继续写。
- helper 只能保证“Host 已正常退出且进程组没有被整体杀死”的情况；OS/桌面壳强制清理、机器休眠、helper 启动失败时，任务留在队列，由下次启动恢复。它不会为了获得执行机会而结束 DSH。
- **重启**指用户/系统自然重启 DSH，或用户主动重启；首版不提供“强制重启当前应用”的自动行为。需要重启的配置变更进入待应用队列，由退出 helper 在下一次启动前写好，或在下一次正常退出时处理。
- 首版不在每次文本编辑后立即推远端；本机修改会标记 dirty，由上述触发器处理。这样避免写放大，也与已确认的触发模型一致。
- 失败的定时任务不会并发堆积；已有一个同步任务时，新的触发合并到 pending 状态。

### 9.2 自动执行与安全确认

已确认决策是“自动执行”。本设计把它限定为**在信任范围内的确定性变更自动执行**：

| 操作 | 行为 |
|---|---|
| 应用 profile.patch 中可在线安全写回的行（含 settings 字段适配） | 自动，带冲突检测、schema 校验、revision 检查与写入前备份 |
| 安装缺少的 registry 插件、启用/禁用 bundle | 自动，先检查 DSH 版本与平台兼容性；使用精确版本 |
| 版本升级/切换 | 兼容性通过时自动；降级、跨大版本或兼容性未知时暂停并提示（细节见 §13） |
| 写入 Skills/指令 | 自动，但视为可执行内容；写入前备份、写入后校验 |
| 应用插件数据 | 可兼容时自动；可能需要退出/下次启动 |
| 卸载插件、删除 Skill/插件数据/远端空间 | **需确认**；破坏性操作不自动执行 |
| 新增/修改 `!!js` 表达式、未知或无法静态判断的可执行片段 | **需用户本地确认**；未变化的旧表达式不重复询问；即使自动执行开启也不静默接受 |
| 新构建脚本权限、兼容性豁免、增加信任源 | **需用户本地确认**；同步不会传播这类授权 |
| 强制终止 DSH、自动重启正在运行的 Host | 不做；只排队到自然退出/重启 |

“首次信任”必须在首次连接 Vault 时发生，内容包括当前存储地址、目标空间、允许自动应用/安装；界面必须明确告知“这可能安装插件并执行插件代码”。之后如果用户更换存储地址、分支/目录、凭据、存储的 private 验证结果，或导入别的 Vault，需要重新确认信任；仅仅点击“立即同步”不重复弹窗。首次信任不预先批准安装脚本、兼容性豁免或新的 `!!js` 表达式。

### 9.3 冲突处理

三种全局/按空间策略：

- **每次询问（默认）**：后台同步遇到资源冲突时暂停该资源，保留两边版本，记录待处理；设置页显示冲突数，打开窗口选择/编辑。其他无冲突资源可以继续。
- **本机优先**：冲突时保留本机版本，将远端版本归档到本地冲突副本/历史；然后推送本机并推进 base。
- **远端优先**：采用远端版本，本机旧版本先备份；然后应用并推进 base。

无论策略如何，都保留**手动窗口**：

- 逐资源查看本机/远端版本；
- 对 patch 类资源可按 row 选择或直接编辑合并结果；
- 对 profile.patch 中具有 settings schema 的 row，可按字段呈现冲突；仍归同一个 profile.patch 资源；
- 对插件数据只能整体选择，或“两边都保留”；不强行做不安全的自动文本合并；
- 对 home patch 覆盖的 row，显示 `home-overridden` 说明/警告，不把它当作普通冲突或删除，不自动改写 home patch；
- 保存前校验目标 format 与 schema；输出变更应用后若 Hunk 被外部修改，拒绝覆盖并重新打开冲突；
- 权限/安全审批相关的差异不作为普通文本冲突自动选边。

已由原型 [解决冲突](./prototypes/04-conflict-review.png)（[SVG 源文件](./prototypes/04-conflict-review.svg)）展示：文件标签、行/字段差异、合并结果编辑器、保存并应用、自动合并列表。

### 9.4 加锁、原子性与中断恢复

- 每个设备同一时间只能有一个同步任务；用本机锁文件/互斥状态。Exit helper 与 Host 使用同一把锁；Host 启动时写 `runtime.json` epoch，helper 在提交每个资源前检查 epoch 是否变化。
- 资源写入使用临时文件 + 原子替换；写前备份，写后回读验证。
- 多资源应用不是文件系统级事务：记录 journal（计划、已完成、未完成），失败时按资源回滚或保留部分成功状态；不能报告全体成功。
- manifest 条件写失败时，不推进 base，且本机尚未应用计划；下一次重新拉取合并。远端条件写成功后本地应用失败时，恢复备份，记录 `publishedBase` / `pendingApply` 并暂停普通合并；下一次按远端重试。不能把已包含在远端 M 中的本机修改当作新本地修改再次参与“本机优先”胜负。
- 异常退出后，启动时先恢复/丢弃半写临时文件；对中断的退出任务做幂等重试。
- 卸载/删除类操作永不通过大范围递归猜测执行；必须有明确资源/item 和确认。

---

## 10. 安全与隐私

### 10.1 信任边界

- 用户选择的 Vault 是信任源。**在自动执行模式下，Vault 写权限等同于被信任设备上的代码执行能力**：写入者可以通过 profile.patch、插件安装、Skills 与脚本让 DSH 运行代码。首次连接时必须明确告知这一风险，不能把产品呈现为“只同步数据”。
- 读取权限与写入权限要分开看待：应优先使用私有存储、最小权限 token、2FA。**凭据不加密，任何能读 Vault 的人都能看到凭据**；因此凭据同步只允许 private 存储。读取权限保护不了已被公开的内容，写入权限又等同于代码执行，两者都必须严格控制。
- 受控例外（新增/修改 `!!js`、构建脚本许可、兼容性豁免、卸载/删除）仍需本地确认（§9.2、§10.4）。
- 修改存储地址、分支/目录、凭据、隐私验证结果或导入新 Vault，需要重新授权；如果存储从 private 变为 public / unknown，立即暂停凭据同步并提示轮换已暴露凭据。
- 同步插件自身不参与同步（或强制保留），不能因远端配置卸载自己或删除自己的行。
- 共享存储的读写 token 只在本机；不放进 Vault，不写日志，不发送给浏览器。

### 10.2 凭据同步（可选，首版不加密）

- 默认关闭。开启前必须同时满足：用户显式选择、该 Vault 的 private 可见性验证通过、UI 明确告知“凭据将不加密地保存在同步存储中”；缺少任一条件都不得开启。
- 凭据不加密，明文存放在 Vault 的 `secrets/` 资源中。能读 Vault 的人、Git 历史、备份、冲突副本、远端版本、日志/崩溃转储和本机备份都可能暴露凭据；private 存储是首版的唯一机密性边界，不能保证以后能彻底删除历史中的值。
- 凭据条目作为独立资源，支持条目级合并；两台设备分别新增不同条目可自动合并，同一项两边都改则进入冲突。
- 仅用户勾选的条目参与；范围包括 credentials 的 refs 与 records，默认只勾选 API Key，OAuth grant 默认不勾选（如勾选会提示其可能绑定设备）。浏览器登录态、Cookies、SSO、设备令牌不包含。
- **private 门槛**：Git 仓库必须由对应托管 API 验证为 private；WebDAV/S3 必须通过访问控制/公共访问检查；无法验证（unknown）即不允许凭据同步。Gist 的 secret 只是 unlisted，不是 private，因此 Gist 永远不允许凭据同步。具体验证见 §15.2。
- 每次上传凭据前重新检查存储可见性；如果变为 public / unknown，暂停凭据资源并告警。已经进入 Git 历史或备份的凭据不能保证撤回，应提示用户轮换。
- 凭据同步失败、数据损坏或隐私检查失败不应影响普通配置同步；凭据状态单独显示。
- Helper 不直接写入 DSH credentials 文件；凭据写回由下次 Host 启动后的 credentials 服务完成（不能离线校验时留在队列）。没有口令解锁流程。
- 首版不对普通配置、插件数据或凭据提供 E2E 加密；不要在产品中把 private 存储描述成“端到端加密”。

### 10.3 普通资源中的敏感字段

- 上传前对文本、YAML、JSON、Skill 资源、插件数据做敏感字段/模式扫描。
- 发现 `apiKey`、`token`、`password`、私钥块、连接字符串等，不自动进入普通明文资源；暂停并显示文件/字段/行（不显示值），提供：
  - 迁移为凭据条目后再同步（仅 private 存储、且用户开启凭据同步）；
  - 将该资源/路径标为仅本机；
  - 从资源中移除敏感字段，再上传剩余内容。
- 扫描不是万能的；由于凭据不加密，用户仍应在授权前确认远端访问者范围。插件数据若可能含凭据，默认不选。

### 10.4 可执行内容与插件安装

- Profile patch、插件清单、Skills 脚本都视为可执行内容；应用前做兼容性检查并备份。
- Host 启动插件安装时执行代码；`!!js` 由 Loader 在激活时执行；Skills 脚本不会在同步过程中执行，但可能被之后的 Agent/用户调用。
- 自动安装只使用来源明确的 registry 包或官方可选 bundle；不自动从同步内容引入任意 URL、tarball、相对路径或 Git 仓库。
- 不自动授予新的 `allowBuilds` 权限或兼容性豁免；遇到时停在待确认，不让远端配置通过同步获得执行权限。
- 新增/修改的 `!!js` 表达式按 §9.2 需要本地确认；首版不允许同步把 home patch 当作写入落点。
- 在线应用时，插件安装/启停通过 DSH 插件管理服务完成，复用其兼容性检查、回滚和失败语义；Host 退出后的 helper 使用 DSH CLI 的离线 profile install 路径，不调用活动服务。无法离线完成或需要用户确认时留在队列，等下次启动由插件管理服务处理。
- 卸载/删除不在自动执行范围，避免远端一个删除操作清掉本地正在使用的插件或数据。

### 10.5 路径与文件安全

- 协议内路径只能是逻辑相对路径；拒绝绝对路径、`..`、设备名、控制字符、符号链接逃逸。
- 写入前解析并确认目标位于允许根（profile/DSH home/已授权路径）内；不跟随符号链接跨出根。
- 插件数据写回支持临时文件、权限保持、备份和删除墓碑；不递归删除未出现在 manifest 的未知目录。
- 限制单文件/资源/空间大小与数量，超出时明确拒绝并在 UI 说明原因；后端限制（Gist/WebDAV）先预检。

---

## 11. 界面与原型

界面入口：**设置 → 配置同步**。首次打开进入连接向导；完成后为总览页。以下原型采用浅色主题、以中文展示，实现时应使用 DSH 主题 token、跟随 DSH 全局界面语言（中文/英文，见 §14），并保持与设置面板（824×800、左侧导航 212px）一致。原型中不同页面可能展示不同状态（例如凭据开启/关闭），用于说明交互，不要求上下文连续；示例中的 profile、插件与路径均为虚构名称。

### 11.1 总览

![配置同步总览](./prototypes/01-overview.png)

- **状态**：已同步/同步中/有待处理/冲突/错误；显示上次同步时间与存储地址。
- **Profile**：只显示本次启动的 profile；其他 profile 不在本页列出，需在各自 profile 中安装并配置本插件。
- **同步内容**：显示类别开关与插件数据路径数量，点击进入内容页。
- **自动同步**：显示四类触发器的概览，点击进入自动同步与信任。
- **最近活动**：后续可展开完整操作记录；原型只展示最近一条。
- 交互：开关即时保存（不做整页保存）；存储“编辑”进入连接/存储配置；“立即同步”始终手动可用。

原型源文件：[SVG](./prototypes/01-overview.svg)。

### 11.2 Profile 映射

![Profile 映射](./prototypes/02-profile-mapping.png)

- 只展示本次启动的 profile 的映射；不显示、不修改其他 profile。
- 当前 profile 的映射行有开关；默认 profile 之间不自动合并。
- 不兼容的当前 profile 显示原因，开关禁用（原型展示的是可共用状态）。
- 本页只映射当前 profile；其他 profile 需在各自会话中安装并配置本插件。
- 切换当前 profile 的参与同步开关只会影响该 profile 的映射，不删除数据和远端空间。
- 兼容性检查按钮会重新运行检查，不沿用旧结果；它同时检查 DSH 版本、插件引擎、平台与应用面（Desktop/Web）。
- `home-overridden` 行会在映射检查/同步状态中显示警告，原型未展开这个状态。

原型源文件：[SVG](./prototypes/02-profile-mapping.svg)。

### 11.3 同步内容与凭据

![同步内容与凭据](./prototypes/03-content-credentials.png)

- 类别开关：Profile 配置与插件、Skills、全局指令、插件数据。
- 插件数据列表显示候选路径和兼容性；只同步用户选定的兼容路径。
- 凭据是独立开关；开启时明确显示“不加密、仅 private 存储”的风险提示，并要求确认。条目逐项选择，默认只选 API Key，OAuth grant 默认不选；原型展示的是已开启状态，**默认状态为关闭**。
- 底部明确列出永不同步的内容，避免用户误以为会话/缓存也在同步。
- 原型不包含“私有性验证/凭据风险确认”弹窗；其设计要点见 §10.2、§15.2。

原型源文件：[SVG](./prototypes/03-content-credentials.svg)。

### 11.4 解决冲突

![解决冲突](./prototypes/04-conflict-review.png)

- 顶部列出当前冲突资源；切换标签可处理其他冲突。
- 可合并的冲突（profile patch、指令等）有三种操作：保留本机、采用远端、编辑合并结果；不透明插件数据只提供整体选择或保留双方。
- 合并结果编辑器保存前按当前 schema 校验；应用会先备份。
- 底部显示自动合并项（不需要用户介入）；未处理冲突的资源不会写入，其他无冲突资源仍可继续。
- 不透明插件数据不做字段级编辑；其整体选择状态在原型中未展开。

原型源文件：[SVG](./prototypes/04-conflict-review.svg)。

### 11.5 连接存储（首次设置）

![连接同步存储](./prototypes/05-setup.png)

- 四种存储后端：Git、WebDAV、S3 兼容、GitHub Gist。
- 连接信息只保存在本机；密码不回显。
- 测试连接会实际验证读写能力、private 可见性与后端是否支持 manifest 条件写；不支持条件写时不能开启自动同步，非 private 时不能开启凭据同步。后续步骤检查同步内容和自动执行信任。
- 首次设置完成后才创建 Vault/space 并进入首次同步流程。

原型源文件：[SVG](./prototypes/05-setup.svg)。

### 11.6 自动同步与信任

![自动同步与信任](./prototypes/06-automation.png)

- 四个触发器开关：启动、定期、退出、重启后；周期可配置。
- 冲突处理三选一：每次询问、本机优先、远端优先。
- 自动应用：在线 profile 配置（含 settings 适配）、缺少插件、需要重启的变更。
- 明确提示：新增/修改 `!!js`、构建脚本权限或兼容性豁免不会自动应用；当前存储视为可信来源，首次连接、更换存储或导入新 Vault 需重新确认。

原型源文件：[SVG](./prototypes/06-automation.svg)。

### 11.7 未画出的界面

以下状态在设计范围内，但未单独出原型，后续实现前可补：

- 私有性验证失败、凭据同步被禁用的提示；
- “首次合并”差异预览（本机/云端/按资源选择）；
- 完整活动记录、错误诊断与重试；
- 账户/存储切换、移除设备/删除 Vault 的确认；
- 插件安装进度与构建脚本暂停提示。

---

## 12. 验收场景

| # | 场景 | 预期 |
|---|---|---|
| 1 | 两台设备连接同一个 WebDAV Vault；A 修改设置，等待周期同步 | B 在下一周期拉取并应用；状态显示已同步；无会话数据进入 Vault |
| 2 | A 的自定义 Web profile `work` 与 B 的固定 `desktop` 映射到同一空间 | 兼容性检查通过；打开开关后用户层同步；两边 Host Layer 保持各自本机 |
| 3 | B 的固定 `desktop` 含 Windows 专用插件，A 的 `web`/`work` 不兼容 | 对应共享映射不可开启，并展示原因；两边不互相覆盖；可选择各自独立映射或关闭 |
| 4 | 两台设备同时修改同一 patch row | 进入冲突；可选择本机/远端，或在编辑器合并保存；保存前 schema 校验失败则不允许应用 |
| 5 | 一台设备添加新插件，另一台自动同步 | 检查兼容性后通过插件管理自动安装；DSH 版本/平台不满足时阻断并提示 |
| 13 | 两台 macOS Desktop（或两台 Windows Desktop）共享同一个 USER 层 | 同平台兼容检查通过则同步用户层；Host Layer、设备路径、会话等保持本机 |
| 14 | 一台 macOS Desktop 与一台 Windows Desktop 共享 `desktop` | 只有全部选中插件/配置/插件数据跨平台兼容时才可共用；平台专属项需 local-only 或导致阻塞 |
| 15 | Desktop 与 Web 共享一个 profile，但 Desktop 侧启用了 Desktop-only 可选插件 | 该映射被阻塞并列出原因；不会把 Desktop-only 插件“同步”到 Web；可各自映射或本地保留 |
| 16 | Desktop 与 Web 使用相同 OS 且只含跨应用面兼容插件 | 用户层可同步；Desktop/Web 应用壳和各自 Host Layer 保持本机 |
| 6 | 新增插件需要构建脚本许可 | 安装/应用暂停，提示本地确认；不通过同步授予权限 |
| 7 | 用户显式开启凭据同步，且存储通过 private 验证；A 新增 API Key，B 自动同步 | 凭据明文进入 Vault；B 写回本地 credentials；若验证为 public/unknown，禁止凭据同步并展示原因；不影响普通配置 |
| 8 | A 关闭 DSH，退出触发器开启 | Helper 在 Host 退出后完成延迟推送/应用；下次启动展示结果；强杀时任务延后 |
| 9 | 用户把 `dsh-email` 配置中的密码留在普通 patch 中 | 敏感字段扫描阻止该字段随普通资源上传并给出处理建议；若迁移为凭据条目，仅 private 存储可同步且仍为明文 |
| 10 | 插件数据路径两边都修改，且不是可识别格式 | 不自动合并；保留双方副本，由用户选择整体采用或保留双方 |
| 11 | 删除一个插件/技能，或远端被误删 | 破坏性操作需确认；不会被“远端缺失”自动解释成全局删除 |
| 12 | 同步插件自身在 profile 中 | 同步流程强制保留自身；远端配置不能把自己同步掉 |
| 17 | 当前以 `work` 启动插件，本机还存在 `desktop`、`web` profile | 设置页只出现 `work`；插件不读取/改写其他 profile 的配置、映射、队列或状态 |
| 18 | 凭据同步开启的 Vault 变成 public / unknown，或使用 Gist | 凭据同步立即暂停并显示原因；不会继续上传凭据；Gist 凭据开关禁用；普通配置的同步不受影响 |
| 19 | 在未安装 `git`、`ssh`、`aws`、`gh` 的机器上运行四种后端 | 插件仍能通过 npm 依赖完成相应操作，或明确报告能力不足；不得调用这些 CLI，也不得在运行时下载工具 |

---

## 13. 设计假设、待确认项与验证顺序

### 13.1 仍需在开发前确认的设计取舍

以下项尚未定稿；已确认的“凭据不加密且仅 private 存储、自动执行不悄悄放开、只管理当前 profile、不依赖额外 CLI、包名 `dsh-config-cloud`、中文/英文 i18n”不在此重复。

1. **Agent 预设**：按 bundle 随 Profile User Layer 同步、不单独扫描旧 `.agent-presets` 目录，是否符合预期？
2. **凭据范围**：首版为 `refs` / `records` 逐项选择，默认只选 API Key，OAuth grant 默认不选；浏览器登录态、Cookies、SSO、设备令牌不包含。OAuth grant 是否需要进入默认/首版范围？
3. **Gist 的定位**：只作为轻量配置后端，还是也支持插件数据？本稿建议只支持小体积非凭据内容，并在 UI 明示并发/大小限制；Gist 永远不满足 private 条件，因此凭据同步在 Gist 上禁用。
4. **周期默认值**是否为 15 分钟？本稿假设启动/周期/退出/重启全部默认开启。
5. **Profile 共享以 User Layer 为范围**是否符合预期？即 desktop/web 的 app bundle 不参与共享，只共享用户层；如果要求“完整 profile 文件一致才共享”，大部分 desktop/web 组合会被判定为不可共用。
6. **Home patch 是否保持机器本地、不参与同步？** 本稿如此：被它覆盖的 row 保留在共享 profile row 集合中（远端行不删除），但本机不应用、也不把本机被覆盖的 profile 值发布；不通过同步改写 home patch。若希望共享 home patch 的某些 row，需要另行设计，而不是顺带在 profile 同步中写入。
7. **private 验证的具体实现范围**：哪些 Git 托管/自建服务能通过 API 验证 private；WebDAV/S3 需要哪些匿名访问/ACL 证据；无法验证时是否一律禁用凭据同步。本稿建议“无法证明 private 就不允许”，不做用户自证。

### 13.2 建议的验证顺序（仍不涉及实现）

1. 先验证 **协议/数据结构**：手工构造 Vault，检查 manifest 条件写、blob 校验、冲突和 Tombstone 语义。
2. 再验证 **Profile 映射**：自定义 Web profile、Desktop/Web（同 OS 与跨 OS）、两个 Desktop（同平台与跨平台）、应用面/插件不兼容路径。
3. 验证 **资源合并**：patch row、settings 字段、Skills/指令、插件数据冲突。
4. 验证 **自动执行**：启动、周期、退出 helper、重启后恢复；安装/重启/失败回滚。
5. 验证 **凭据**：private 可见性检查、明文同步与风险提示、可见性变化后暂停、Gist 禁用凭据、不污染普通配置。
6. 最后验证 **四种存储适配器** 的能力差异，尤其是 Gist 与弱 WebDAV 的并发限制。

### 13.3 与调研文档的关系

竞品、VS Code 设计、社区插件对照和证据来源见 [config-sync-research.md](./config-sync-research.md)。本设计文档只展开“在这些证据之上，我们准备怎么构建”，不把社区插件的实现细节当作可直接照搬的结论。

---

## 14. 多语言与本地化（中文 / 英文）

首版只维护 `zh`（简体中文）与 `en`（English），两种语言都必须完整覆盖。不是“留一个翻译接口以后再说”，也不是只翻译插件元数据。

### 14.1 语言来源与切换

- **语言完全跟随 DSH 的全局设置**（设置 → 通用 → 语言）。插件不提供自己的语言下拉框，不读取 `navigator.language`，不向 `localStorage` 或 profile patch 写入语言偏好。
- 由 DSH Client locale 服务负责语言选择、浏览器首访回退与 `locale.preference` 持久化；插件通过类型化命名空间同时注册 `zh` / `en` 字典，使用宿主提供的 `t` 或 `ctx.locale.bind(ns)`。
- 切换语言应立即生效，不刷新页面、不重置表单、不关闭冲突编辑器、不丢失表单中已输入的值（包括路径和密码输入框里的内容，直到用户主动提交或清除）。DSH 的 locale 服务已支持热切换；插件不能把文案缓存成一次性计算的值。
- 对 DSH 支持的其它语言（ja / es / fr / de / ru / pt 等），插件不维护字典；必须通过 DSH 的语言回退链落到英文，不能显示 key、中文残留或空白。
- 只注册两种语言，不做运行时机器翻译。将来新增语言时沿用同一命名空间补齐字典即可。

### 14.2 必须本地化的范围

- **插件元数据**：`locale/en.json` 与 `locale/zh.json` 的 `meta.title`、`meta.description`、`meta.detail`；Plugin Manager 在**不激活插件**时就会读取这些字段。
- **详情与文档**：`README.md`（English）与 `README.zh.md`（中文）；若使用详情页，`docs/DETAIL.md`（English）与 `docs/DETAIL.zh.md`（中文）。详情页的预览图若包含文字必须本地化，或使用无文字图共享。
- **设置页面**：标题、分组、按钮、开关说明、状态、空态、加载中、失败提示、确认框、toast、tooltip、aria-label、相对时间、计数单位。
- **Host ↔ Client 错误**：Host/协议返回稳定的错误 `code` 与参数（或结构化 detail），由 Client 按当前语言渲染；不要把 Host 拼好的自然语言句子当协议文案。底层存储/系统错误只作为可展开的原始详情报错，主文案必须是本地化的说明。
- **通知**：设置页摘要、后台失败提示、桌面/Web 通知（如实现）使用当前 DSH locale；通知的持久化只保存 code/params，渲染时再取语言。
- **日期与数字**：使用 `Intl.DateTimeFormat` / `Intl.RelativeTimeFormat`，禁止硬编码“2 分钟前”“12 分钟前”“个路径”。相对时间显示需在语言切换后更新。
- **复数**：英文需区分 `1 path` / `2 paths`；中文使用 `{count} 个路径`。不要用字符串拼接通配不同数量。
- **不翻译**：profile 名、插件/bundle 名、文件路径、YAML/JSON 字段、资源 ID、错误 code、URL、凭据值、用户编写的 Skills/instructions/plugin data。
- **日志**：可以是结构化英文，不要求本地化；不得含凭据和未脱敏配置。日志不是用户界面文案。
- **原型**：目前只有中文稿；英文必须用同一布局与 §14.3 的术语实现，并在开发中补英文截图/浏览器验收。

### 14.3 文案与术语

English copy follows DSH style: sentence case for titles and labels, capitalize only the first word and proper nouns; use concise Chinese labels. Keep product terms such as `Profile`, `Skills`, `Desktop`, `Web`, `WebDAV`, `CLI` when a Chinese translation would be ambiguous. Keep placeholders, slash commands, paths and protocol field names verbatim.

| 中文 (zh) | English (en) |
|---|---|
| 配置同步 | Config sync |
| Profile 映射 | Profile mapping |
| 同步空间 | Sync space |
| 同步内容 | Sync content |
| 兼容性检查 | Compatibility check |
| 可共用 | Compatible |
| 不可共用 | Blocked |
| 仅本机 | Local only |
| 未映射 | Not mapped |
| 立即同步 | Sync now |
| 上次同步 | Last synced |
| 同步凭据 | Sync credentials |
| 凭据（可选） | Credentials (optional) |
| 插件数据 | Plugin data |
| 全局指令 | Global instructions |
| 自动同步 | Automatic sync |
| 自动执行已开启 | Auto-apply is on |
| 信任此存储 | Trust this storage |
| 冲突处理 | Conflict handling |
| 每次询问 | Ask every time |
| 本机优先 | Prefer local |
| 远端优先 | Prefer remote |
| 保留本机 | Keep local |
| 采用远端 | Use remote |
| 编辑合并结果 | Edit merged result |
| 保存并应用 | Save and apply |
| 重新检查 | Check again |
| 保留双方 | Keep both |
| 连接同步存储 | Connect sync storage |
| 测试连接 | Test connection |
| 需要重启 | Restart required |
| 添加路径… | Add path… |
| 当前 profile | Current profile |
| 只管理当前 profile | Manages only the current profile |
| 不加密 | Not encrypted |
| 仅限 private 存储 | Private storage only |
| 凭据会以明文保存 | Credentials are stored in plain text |
| 存储隐私性已验证 | Storage privacy verified |
| 无法验证存储是否为 private | Could not verify that storage is private |
| 凭据同步已禁用 | Credential sync is disabled |
| 该冲突未处理；其他资源仍可继续同步。 | This conflict is unresolved; other resources can still sync. |
| 新增或修改 `!!js`、构建脚本权限或兼容性豁免不会自动应用；遇到时暂停提示。 | New or changed `!!js`, build-script permissions, or compatibility exemptions are not auto-applied; sync pauses and prompts. |
| 按条目选择；默认只选 API Key；不包含浏览器登录态。 | Select by item; API keys are selected by default; browser sign-in state is excluded. |
| 凭据不加密；仅允许同步到可验证为 private 的存储。 | Credentials are not encrypted; sync is allowed only to storage verified as private. |
| 凭据将不加密地保存在同步存储中。 | Credentials will be stored unencrypted in sync storage. |
| 连接成功 · 可读写 · 条件写可用。 | Connected · Read/write · Conditional writes supported. |
| Desktop 固定使用 `desktop` profile；自定义 profile 通过 CLI 启动。 | Desktop uses the fixed `desktop` profile; custom profiles are launched from the CLI. |
| 共享用户层：插件清单、patch 与选定插件数据；本机应用外壳与设备专属行保留。 | The user layer is shared: plugin manifest, patch and selected plugin data; host app shells and device-specific rows stay local. |

文案要求：

- 一个 key 一条完整语义，不要在运行时拼接中英文句子；带变量的文案使用固定占位符（如 `{count}`、`{path}`、`{minutes}`），两种语言占位符必须一致。
- 安全警告必须显式说明后果，不用含糊的“可能不可用”；英文不能把“不会自动执行”译成“will not work”。
- 英文界面文字会变长：按 824×800 设置面板和窄屏（约 390px）分别检查；按钮、状态标签、冲突标题不得截断或挤压布局，必要时提供 tooltip/aria-label。
- 中文文案遵循 DSH 已有术语；没有把握时保留产品原词，不自行创造不一致的译名。

### 14.4 验收

- 在 DSH 的“设置 → 通用 → 语言”中切换中文/English，所有六个界面与错误/冲突弹窗立即更新，不重载、不丢表单内容和冲突编辑内容。
- 两套字典 key 完全一致；无硬编码用户可见文案；无缺失 key；无 key 名回退。
- 设置 DSH 为 ja/es/fr/de/ru/pt 等未维护语言时，插件完整回退到英文，不出现中文残留或空白。
- 两种语言的日期、相对时间、数量、复数、路径/字节单位显示正确。
- 插件管理器的标题/描述/详情文档在两种语言下正确，无不受支持的 fallback 或 metadata 诊断。
- 两种语言下 default 设置页、窄屏、按钮和冲突编辑器均无溢出、遮挡或不可点击区域；错误信息的主文案本地化、原始详情可展开。

---

## 15. 插件自身设置、凭据与网络

### 15.1 当前 profile 的本地配置

插件的 Vault 连接、当前 profile 映射、同步类别、触发器和自动化偏好都是**当前 profile 的本地设置**，不属于用户 profile 的同步内容，也不能进入 Vault。

- 每个贡献同步的 profile 单独安装并配置本插件；设置不跨 profile 共享，插件不列出、不修改其他 profile。一个实例只管理启动它的 profile（§15.4）。
- 建议位置：`$DSH_HOME/dsh-config-cloud/profiles/<profile>/config.json`，权限 `0600`；不进入同步、不进入 profile patch、不进入 Vault。设备 ID/显示名可放在设备级 `$DSH_HOME/dsh-config-cloud/device.json`，但它不包含 profile 映射。
- 语义字段（具体命名由实现定义）：
  - 当前 profile 的 Vault：后端类型、地址/分支/目录/前缀/Gist ID 等非秘密字段；每个 profile 可有自己的 Vault；
  - 当前 profile 映射：space ID、参与同步开关；
  - 已信任 Vault 记录与最近一次 private 可见性验证结果；
  - 内容选择：类别开关、已选插件数据路径、local-only 路径/行；
  - 触发器：startup / periodicMinutes / exit / restart；
  - 冲突策略与自动应用开关；
  - 本地 base/pendingApply 及备份索引（可独立文件，见 §8.7）。
- 后端连接密码/token 等秘密**不放**在 `config.json`；见 §15.2。
- 设置页通过 Host 路由读写本地配置；不要把插件设置写进 profile patch。若插件行本身存在于 profile patch，必须在同步投影中排除并保护自身（§10.1）。
- 切换/断开 Vault 需要当前 profile 的用户显式确认；旧 Vault 的本地 base/备份在清理前保留，不能被静默删除。首版每个 profile 实例只连接一个活动 Vault（见 A1）。
- 配置修复/迁移（schemaVersion 升级）必须原子写入并保留上一次文件；不得让损坏的配置阻止 DSH 启动。

### 15.2 凭据不加密与 private 存储门槛

- **同步到 Vault 的用户凭据不加密**。它们以明文保存在 `secrets/` 资源中；插件不做 E2E、不做口令派生、不做恢复密钥、不提供解锁流程。
- 凭据同步默认关闭。开启前必须同时满足：
  1. 用户显式开启并确认 UI 的明文风险提示；
  2. 该 Vault 的 private 可见性验证通过；
  3. 用户选择的条目范围确定（默认只选 API Key，OAuth grant 默认不选）。
- 只允许 `private` 存储；`public`、`unlisted` 或无法验证（`unknown`）一律禁止凭据同步。UI 必须在设置页和同步状态中显示当前 Vault 的可见性结果。
- 若存储从 private 变为 public / unknown，立即暂停凭据资源并告警；已经写入的内容不保证能撤回，应提示用户轮换。Git 历史会永久保留曾提交的凭据，删除或替换不会自动清除历史。
- **private 验证**由存储适配器提供，不能由用户口头承诺代替：

| 后端 | private 的验证方式 | 无法验证时 |
|---|---|---|
| Git | 通过托管平台 API（GitHub / GitLab / Gitee 等，或配置了 API 的自建 Git 服务）确认仓库可见性为 private；需要 store token 具备读取仓库元数据权限 | `unknown`，禁用凭据同步。通用 Git 协议本身不提供可见性信息 |
| WebDAV | 匿名访问 Vault 根目录/已知对象被拒绝（401/403），且已配置的访问控制没有公开读；若匿名可读则为 public | `unknown`，禁用凭据同步 |
| S3 兼容 | 通过 S3 API 检查 bucket 的公共访问阻止、ACL/策略等为私有；若没有可用的公共访问查询能力 | `unknown`，禁用凭据同步 |
| GitHub Gist | secret gist 只是 unlisted，不是 private；Gist 永远不满足凭据同步条件 | 始终禁用凭据同步（Gist 仍可作为非凭据内容的轻量后端） |

- 凭据条目作为独立资源，支持条目级合并；两台设备分别新增不同条目可自动合并，同一项两边都改则进入冲突。`secrets/` 的 manifest 只保存结构与引用，值在 blob 中明文。
- **后端认证凭据与本机的用户凭据同步是两回事**：WebDAV 密码、Git token、S3 secret、Gist token 属于当前 profile 连接 Vault 的认证信息，由 DSH `credentials` 服务保存，不进入 Vault、不参与凭据同步。浏览器只看到“已配置/未配置”和脱敏描述，不接触明文。
- Exit Helper 不直接写 DSH credentials 文件；凭据写回由下次 Host 启动后的 `credentials` 服务完成。helper 发起的网络请求可通过同一 credentials 提供方读取后端认证信息；若不可用则把网络任务留到下次启动。
- 不要在 URL 中嵌入用户名/密码/token；拒绝 `userinfo` URL，防止泄露到日志、错误与 UI。
- 凭据的本地副本、Vault 副本、备份、冲突副本与 Git 历史都要按敏感数据处理；插件不得在日志、浏览器响应或调试转储中输出明文。

### 15.3 后端认证、网络与 npm 依赖

运行时不依赖需额外下载的第三方 CLI（`git`、`ssh`、`aws`、`gh` 等），也不在运行时下载工具。允许依赖 npm 可安装的库、Node 内置能力和 DSH 自带模块；依赖必须声明在插件包中并由 DSH/pnpm 安装。DSH 自身的 profile install 路径属于宿主自带能力，不是第三方 CLI。

| 后端 | 首版建议 | 需要验证 |
|---|---|---|
| Git | npm Git 库走 HTTPS smart protocol（例如 `isomorphic-git` 或能力等价的库）；HTTPS token 由 DSH credentials 提供；若支持 SSH，使用 npm SSH 库，不调用系统 `git`/`ssh` | 仓库 private 可见性（API）；远端读写；不把 token 放 URL/argv/log；Vault 用专用分支/仓库；凭据在 Git 历史中不可撤回 |
| WebDAV | npm HTTP 客户端；URL、用户名、密码（密码存 DSH credentials）；远端目录 | PROPFIND/MKCOL、ETag、`If-Match`/条件写；弱 ETag 服务器标为受限；匿名访问必须被拒绝（private 验证） |
| S3 兼容 | npm AWS SDK 或自实现 SigV4；endpoint、region、bucket、prefix；access key ID + secret（可带 session token）存 DSH credentials | 条件 PUT/版本化能力；不能条件写则禁用自动同步；bucket 私有访问验证 |
| GitHub Gist | GitHub token（Gist 读写权限）存 DSH credentials；fetch/Octokit 类 npm 客户端；OAuth device flow 可作为后续认证方式 | 以 revision 做前置条件的能力；unlisted 不是 private；凭据同步始终禁用；文件数/大小限制 |

- 所有网络请求由 Host 发起，浏览器不直接访问 Git/WebDAV/S3/Gist；所有错误在 Host 转换成本地化错误 code + 参数。
- 继承并遵循标准代理环境变量 `HTTP_PROXY` / `HTTPS_PROXY` / `NO_PROXY`；DSH 不读取操作系统代理设置，插件也不应读取或硬编码某个本机代理（例如 7890）。
- 使用系统 CA 信任；不提供“忽略 TLS 校验”的开关。自签名 CA 由用户通过标准环境配置。
- “测试连接”默认只做只读检查、private 可见性检查与能力探测；写探测（条件写临时对象、PROPFIND/MKCOL/创建 Gist）必须明确由用户触发，并清理探测对象，不能借测试偷偷创建/覆盖 Vault 内容。
- 请求有有限超时、取消和指数退避；认证/权限错误不重试，版本冲突重新读取后再合并；不把失败吞成成功。
- Gist 的创建/发现、OAuth token 获取和条件写限制若无法可靠实现，就保留为手动/只读后端，不要假装自动同步。
- 后端库若不能满足协议能力（尤其是条件写、Git 认证），必须选择其它 npm 可安装库或限制为手动；不允许为了完成功能偷偷调用系统 CLI。

### 15.4 运行范围：只管理当前 profile

这是已确认的产品边界：

- **一个插件实例只管理本次 DSH 启动的 profile**。它不枚举、不显示、不修改其他 profile 的配置、映射、trigger 或凭据；所有这些信息都按 profile 隔离。
- 设置页的 Profile 映射只显示当前 profile；没有“其他本机 profile”列表。其他 profile（例如 `desktop`、`web` 或另一个自定义 profile）要同步时，必须在该 profile 中安装并配置本插件，由该 profile 的实例负责。
- 同一个 Vault/space 可以被不同设备或不同 profile 的**各自实例**映射到；没有任何实例会据此推断、合并或控制另一个 profile。
- Home 级资源（Skills、全局指令、home 级插件数据）是同一 `DSH_HOME` 下所有 profile 共享的，不是“另一个 profile”。当前实例可按自身的内容选择同步它们；多个 profile 实例可能写同一批 home 文件，因此写入必须走设备级的 home 资源锁；该锁不是 profile 管理，也不暴露其他 profile 的配置。
- Desktop 固定使用 `desktop`；自定义 profile 通过 CLI 启动。两者都遵循同一规则：**谁启动，谁管理自己；不跨 profile 代理。**
- 退出 helper 只处理当前 profile 队列中的操作；共享 home 资源的写入同样受设备级 home 锁限制。

---

## 16. 参考

- [调研文档：VS Code 与 DSH 同步插件](./config-sync-research.md)
- [开发交接表](./development-handoff.md)
- DSH `0.3.0-rc.4` 调研文档，以及在当前 `0.4.0-rc.1` 环境复核的 Profile/Desktop/Locale 文档：
  - `docs/user/develop/basic/publish.zh.md`：profile、加载顺序、整行 config 替换。
  - `docs/architecture.zh.md`：Desktop 拥有保留的 `profiles/desktop` profile。
  - `docs/user/guide/providers.zh.md`：凭据引用与 `.credentials.yaml`。
  - `docs/subsystems/skills.zh.md`：Skill 用户根、扁平 Markdown、`.system` 跳过。
  - `@deepseek-ai/dsh-agent-instructions/README.zh.md`：`$DSH_HOME/AGENTS.md` 与 `<agentsHome>/AGENTS.md` 用户指令链。
  - `@deepseek-ai/dsh-agent-preset/skills/dsh-doc/references/compositions.md`：旧 `.agent-presets` 迁移、用户预设作为 bundle。
  - `@deepseek-ai/dsh-settings`、`dsh-config-editor`、`dsh-credentials-local`、`dsh-workspace` 的 README。
  - `@deepseek-ai/dsh-agent-preset/skills/dsh-doc/references/configuration.md`：通过 `configEditor` 改配置、凭据使用凭据服务。
  - `@deepseek-ai/dsh-agent-preset/skills/dsh-doc/references/host-plugin.md`、`ui-plugin.md`、`plugin-details.md`：插件 locale 元数据、详情文档与客户端字典要求。
  - `@deepseek-ai/dsh-client-locale/README.zh.md`：内置语言、`ctx.locale.register`、语言回退、即时切换。
  - `@deepseek-ai/dsh/src/process-shutdown.ts`：正常退出约 5 秒的有界清理宽限，说明为什么需要独立 helper。
- 本文档中提到的 DSH 服务与事件来自当前运行环境的 Service/Event 目录：`settings`、`configEditor`、`pluginManager`、`credentials`、`webServer`；`settings/document-updated`、`plugin-manager/changed`、`app-boot/config-reload` 等。
- 原型源文件与渲染图：
  - [01-overview.svg](./prototypes/01-overview.svg) / [PNG](./prototypes/01-overview.png)
  - [02-profile-mapping.svg](./prototypes/02-profile-mapping.svg) / [PNG](./prototypes/02-profile-mapping.png)
  - [03-content-credentials.svg](./prototypes/03-content-credentials.svg) / [PNG](./prototypes/03-content-credentials.png)
  - [04-conflict-review.svg](./prototypes/04-conflict-review.svg) / [PNG](./prototypes/04-conflict-review.png)
  - [05-setup.svg](./prototypes/05-setup.svg) / [PNG](./prototypes/05-setup.png)
  - [06-automation.svg](./prototypes/06-automation.svg) / [PNG](./prototypes/06-automation.png)
