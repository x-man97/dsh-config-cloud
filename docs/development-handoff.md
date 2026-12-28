# DSH Config Sync 开发交接（v0.3）

> 状态：首个预览实现已存在（见 [implementation-0.1.md](./implementation-0.1.md)）；本交接继续用于后续迭代。  
> 当前 DSH 环境：`0.4.0-rc.1`；目标：Web + Desktop；界面语言：中文 / English。  
> npm 包名：`dsh-config-cloud`。  
> 新会话请先读完本文件，再读 [config-sync-design.md](./config-sync-design.md) 与 [config-sync-research.md](./config-sync-research.md)。

## 0. 读文档的顺序

1. 本文：范围、冻结项、开发前必须确认的细节。
2. [设计文档](./config-sync-design.md)：§1 产品决策、§5–§10 范围/映射/协议/合并/安全、§14 多语言、§15 设置/凭据/网络。
3. [调研文档](./config-sync-research.md)：竞品与 DSH 证据来源。
4. [`prototypes/`](./prototypes/)：六个设置页原型（目前为中文稿）。
5. [implementation-0.1.md](./implementation-0.1.md)：当前实际实现、验证与预览限制。

当前已有一个可运行的 v0.1 预览实现；设计仍按完整目标描述，不能把设计里的未实现条目当作已经可用。

## 1. 已冻结、可直接作为实现约束

- 个人多设备同步；用户自有 Git / WebDAV / S3 / Gist；不用插件官方账号或官方云。包名 **`dsh-config-cloud`**（目录与 npm 包名一致）。
- **插件只管理本次 DSH 启动的 profile**。设置页只显示当前 profile；不枚举、不显示、不修改其他 profile。其他 profile 需在各自会话中安装并配置本插件。没有“其他本机 profile”列表，也没有跨 profile 的控制。
- Profile 配置/映射/Vault/触发器/本地状态按 profile 隔离；Vault 中不保存本地 profile 名，远端不按 profile 名自动合并。
- Desktop 固定使用保留的 `desktop` profile；自定义 profile 由 CLI `dsh --profile <name>` 创建/启动。映射只针对当前 profile，不创建/改名 profile。
- 同步 Profile 用户层、Skills、全局指令、选定插件数据；不同步会话、工作区登记、应用缓存；home patch 保持本机。
- **凭据默认关闭；凭据不加密**，以明文同步到 `secrets/`。只有 Vault 的 private 可见性验证通过且用户明确确认风险时才允许开启/继续；public、unlisted、unknown 禁止；Gist 的 secret 只是 unlisted，**Gist 永远禁用凭据同步**。UI 必须明确显示“不加密”和 private 验证状态。
- **private 校验**：Git 要通过托管 API 证明仓库为 private；WebDAV/S3 要验证匿名不可读或 bucket 私有；无法证明就禁用凭据同步。Git 历史会保留已提交凭据，不能保证撤回。
- **运行时只依赖 npm 可安装依赖、Node 与 DSH 自带能力**；不依赖用户额外下载的 `git`、`ssh`、`aws`、`gh` 等 CLI，也不在运行时下载工具。DSH 自身的 profile install 路径属于宿主能力。
- 启动 / 周期 / 退出 / 重启四类触发器可开关；冲突默认询问，也可本机/远端优先；支持冲突窗口编辑合并。
- **自动执行不悄悄放开**：普通配置应用、非破坏性插件安装/升级可自动；新增/修改 `!!js`、新的构建脚本权限、兼容性豁免、卸载/删除、版本降级、自动重启当前 Host 一律暂停并交由用户确认。首版不自动重启 Host。
- Profile 共享按应用面（Desktop/Web）与 OS/平台分别检查；Desktop-only/Web-only 或平台专属用户插件会使映射阻塞，不做静默部分同步。
- 首版界面/插件元数据/详情文档只维护 `zh` 与 `en`，跟随 DSH 全局语言；其它 DSH locale 回退英文。详见设计文档 §14。
- 协议是自定义 manifest/blob 协议；Vault 不保存本机路径映射；写入使用条件写/CAS；先发布后应用，失败时保留 `publishedBase` / `pendingApply`。
- 退出同步由 Host 启动的 detached Exit Helper 完成；Helper 只做离线操作，不调用活动 Host 的 `configEditor` / `settings` / `pluginManager` / `credentials` 服务，并通过 `runtime.json` epoch 让位。Helper 不直接写 DSH credentials 文件，凭据写回下次启动完成。
- 插件自身设置保存在 `$DSH_HOME/dsh-config-cloud/profiles/<profile>/config.json`，不进入同步、Vault 或 profile patch；设备级 `device.json` 只保存设备 ID/名称。
- 设计决策与安全例外以设计文档为准；不要为了减少确认而扩大自动执行范围，也不要把凭据不加密误写成“仅本机明文”或“E2E”。

## 2. 开发前必须先确认的 P0 项

### P0-1 后端认证与 npm 库选择

设计文档 §15.3 已限定只使用 npm 可安装库，不调用外部 CLI。仍需确定：

- Git 用哪个 npm Git 库？首版是否只支持 HTTPS token，还是同时通过 npm SSH 库支持 SSH？不依赖 `git`/`ssh` 可执行文件。
- Git private 可见性检查接入哪些托管/自建服务的 API？需要哪些 token 权限？
- Gist 用 GitHub token，还是必须 OAuth device flow？Gist 条件写/版本能力如何探测，不能自动时是否只保留手动？
- S3 使用 npm AWS SDK 还是自实现 SigV4？是否覆盖自建 S3 兼容端点？private 检查如何做？
- “测试连接”只读/私有性/条件写检查各做到哪一步？哪些写探测需用户确认？
- 依赖树如何确保 npm 安装后可用、无需 runtime 下载或系统工具。

### P0-2 private 可见性验证

- Git：GitHub/GitLab/Gitee 及自建服务的 API 验证方式；token 权限不足或通用 Git 无法验证时返回 `unknown`。
- WebDAV：匿名访问哪些路径、什么响应算“拒绝”；如何处理服务器不提供可靠证据。
- S3：哪些公共访问/ACL/策略检查可用；哪些自建 S3 无法证明而必须禁用凭据。
- 验证时机：连接测试、每次上传凭据前、后台重新验证；变为 public/unknown 时如何暂停和提示轮换；结果如何展示在 UI 与设置中。
- UI 的“不加密”风险确认文案与交互；private 状态未知时凭据开关如何禁用。

### P0-3 插件身份、打包与兼容范围

- npm 包名固定为 `dsh-config-cloud`；仍需确定 bundle 名、client 插件入口、设置 section id、Host 路由/命名空间。
- `engines.dsh` 与 `@deepseek-ai/dsh-*` peer 范围；当前开发基线是 `0.4.0-rc.1`（插件当前兼容范围含 `0.3.0-rc.5` 与 `0.4.0-rc.1` 两个系列）。
- npm 依赖（Git HTTP/SSH 库、WebDAV、S3、Gist 客户端等）的打包、版本锁定与体积/许可检查。
- 插件图标/作品来源、`files`/`exports`、`locale/*.json`、`docs/DETAIL*` 的打包约定。

## 3. P1：实现前需补的具体细节

| 项 | 现状 | 需要在实现早期补齐 |
|---|---|---|
| 资源格式 v1 | 设计文档给出 manifest/blob 结构与合并语义 | 精确 JSON Schema、`format` 版本、字符串/JSON blob 规范化、校验失败的错误 code |
| Vault 文件布局 | §8 已有示例 | 每种后端的真实路径/对象前缀、Gist 文件拆分限制、Git 分支/提交策略、旧 blob GC |
| 本地状态与升级 | §8.7 有 `publishedBase` / `pendingApply` 语义 | 具体文件结构、原子写、损坏恢复、`schemaVersion` 迁移、备份保留数量/期限 |
| 兼容性检测 | §6.4 已列检查顺序 | Desktop/Web 应用面约束从哪里读取；插件数据路径/平台绑定值的检测与 `local-only` 清单如何持久化 |
| 首次合并 | §7.4 有原则，无单独原型 | 新设备/已有数据/无 base 的差异预览、本机/云端/按资源选择、应用的确认顺序 |
| 冲突窗口 | §9 与冲突原型 | 冲突状态持久化、未解决冲突能否继续其它资源、窗口关闭后恢复、部分保存/校验失败 |
| private 验证与 UI | §10.2、§15.2 有规则，无专门原型 | 各后端验证结果/错误码、禁用凭据开关、连接测试状态、可见性变化后的告警与轮换提示 |
| 错误与通知 | 有安全和失败原则 | 统一 error code/参数表、重试与退避、toast/持久提示、活动记录保留 |
| UI 状态补齐 | 设计文档 §11.7 列出未画界面 | 首次合并、历史/诊断、存储切换/移除、private 验证失败、插件安装清单/构建脚本暂停 |
| 多实例共享 home | 当前 profile 只管理自己，但 Skills/指令/home 插件数据为 home 共享 | 设备级 `home.lock` 的获取/让位规则；多 profile 同时运行时 home 资源的写入顺序与退出 helper 行为 |
| 英文验收 | 设计文档 §14 只有文案表 | 六个界面的英文截图/浏览器验收、英文/中文切换、窄屏与长文案溢出 |

## 4. 建议的实现顺序（仅建议）

- **M0**：插件包骨架（包名 `dsh-config-cloud`）、locale 元数据、客户端 i18n 字典、当前 profile 的设置页空壳、当前 profile 的本地配置读写；不接任何 Vault。
- **M1**：协议引擎（manifest/blob、CAS、base、锁定、备份）、一个 WebDAV 适配器、Profile 用户层采集/发布/合并、private 检查、冲突入口。
- **M2**：四类触发器、Exit Helper、自动执行安全例外、内容类别、凭据明文同步与 private 门槛、错误 UI。
- **M3**：Git、S3、Gist（全部纯 npm 依赖、无外部 CLI）；跨平台/应用面兼容检查；private API 检查；设备级 home 锁。
- **M4**：补齐英文 UI、跨平台测试、损坏恢复、性能/限制、打包与插件详情文档。

先做能证明协议与合并正确性的窄路径，再扩展触发器、凭据和四种后端；不要把界面跑通当成同步语义已完成。

## 5. 验收与验证

- 设计文档 §12 的 19 个场景是主要产品验收基线；实现时补充自动化测试用例编号。
- 设计文档 §14.4 是语言验收基线；必须有 `zh`/`en` key 一致、实时切换与英文回退测试。
- 先把协议/合并写成可测试的本地引擎，再测真实后端；后端能力差异（条件写、Gist 限制、弱 WebDAV）不能只靠 mock 证明。
- 退出/重启/强杀、锁竞争、`publishedBase`/`pendingApply`、`home-overridden`、插件自身保护、凭据 private 验证失败/可见性变化必须单独测试。
- 插件只处理当前 profile：验证在一个 profile 中运行插件不会枚举、显示或修改其他 profile 的配置/映射/状态。
- 在 Windows、macOS、Linux 上验证路径、大小写、换行、符号链接和进程生命周期；Desktop/Web 与跨平台场景至少覆盖设计文档 §6.3。
- 依赖检查：运行时不得调用 `git`/`ssh`/`aws`/`gh` 等外部 CLI，不得运行时下载工具；测试打包产物在干净环境中的安装与运行。

## 6. 当前未决摘要

若开发会话只能先问一组问题，按顺序确认：

1. 后端库/认证：Git npm 库 + HTTPS/SSH、Gist token/OAuth、S3 SDK/SigV4（P0-1）。
2. private 验证：各后端如何证明，无法证明时如何禁用；UI 风险提示（P0-2）。
3. 插件身份与兼容范围：bundle/入口 id、`engines.dsh`、依赖打包（P0-3）。
4. 剩余产品取舍：Agent preset、OAuth grant 默认范围、Gist 定位、周期默认值、home patch、private 验证细节。
