# DSH Config Cloud 实现状态（v0.1 预览版）

> 状态：已实现并安装到当前 profile，作为首个可运行预览。  
> 入口：**设置 → 配置同步**（Settings → Config sync）。  
> 使用说明：[README.zh.md](../README.zh.md)；完整目标设计：[config-sync-design.md](./config-sync-design.md)。

## DSH 0.4 适配记录（2026-12-28）

- 当前运行环境升级为 DSH `0.4.0-rc.1`；插件的 `engines.dsh` 从 `^0.3.0-rc.5` 扩为 `^0.3.0-rc.5 || ^0.4.0-rc.1`，插件版本升为 `0.1.1`。
- 核对了 `v0.4.0-alpha.1`、`v0.4.0-alpha.2`、`v0.4.0-alpha.3` 升级指南：没有改动本插件使用的 Host/Client 接口。`connection` 基础服务、`connection.rpc` 属性访问、`credentials`、`settings.section` / `settings.section.icon`、`ctx.locale` 与 `dsh.client` manifest 仍兼容。关联服务键改 `:` 的指南只涉及 `connection:authentication` / `remote:<ns>` 等，本插件未使用关联子服务键。
- 更新 manifest 后已重新组合/加载；当前 `0.4.0-rc.1` 下 Host 行与 Client section 均为 active，详见下方验证记录。
- 修复了当前 profile 的解析：Host 进程可能只有 `DSH_HOME`，没有 `DSH_PROFILE` / `DSH_PROFILE_DIR`；插件现在优先读取 DSH 启动时提供的 `ctx.profileContext`（`name`、`home`、`dir`、`patchPath`），再回退到环境变量、`--profile` 启动参数和 `default`。
- 使用旧版时落入 `default` 状态目录的本地数据需要迁移到当前 profile 对应的状态目录；本次本地环境已完成迁移，WebDAV 配置、同步基准与凭据引用均已改挂到当前 profile，并清除了含密钥的临时备份。

## 已交付

### 插件包与界面

- npm 包名 `dsh-config-cloud`，Host/Client 双半包，`engines.dsh: ^0.3.0-rc.5 || ^0.4.0-rc.1`。
- 设置导航中的 **配置同步** section 与独立图标；Host 通过带 owner 检查的专属 Connection RPC 通道 `/dsh-config-cloud` 提供状态与操作。
- Client 页面：**总览、Profile 映射、同步内容、自动同步、连接存储**五个视图；采用 DSH 主题 token，支持窄屏换行。
- 中英文界面字典与插件 `locale/en.json`、`locale/zh.json` 元数据；语言跟随 DSH 全局语言，缺省回退链由 DSH 处理。
- 无第三方运行时依赖；WebDAV 通过 Node 内置 `fetch`/HTTP 完成，不调用任何外部 CLI。

### Host 能力

- 每个 profile 独立的状态：`$DSH_HOME/dsh-config-cloud/profiles/<profile-key>/`；`device.json` 在插件根目录。
- WebDAV：认证连接测试、远端目录创建、匿名访问可见性检查、带 ETag 条件写入的 manifest、不可变 blob 上传/读取。
- 当前只同步 `cordis.patch.yml`：
  - 手动 **立即同步** 执行“检查并上传本机变更”；远端有更新时只标记等待确认。
  - 显式 **应用远端** 才拉取并应用远端 `cordis.patch.yml`。
  - 本机与远端都变化时进入冲突；由用户选 **保留本机** 或 **采用远端**；远端应用与覆盖操作带确认。
  - 断开连接会确认并遗忘本机保存的 WebDAV 密码；改变 URL/用户名时要求重新输入密码。
  - 应用前检查远端 patch 仍包含本插件行，避免把插件自身同步掉。
  - 应用前写入本机备份目录；最多保留近期 10 个备份。
- 默认启动和周期检查开启，只推送本机变更，不自动拉取远端。
- WebDAV 密码存入本机 DSH credentials，不进入配置文件、状态响应或日志；仅在连接 WebDAV 时发送给该服务器认证。
- 状态包含 `connected/synced/remote-pending/conflict/paused/error` 与本机 profile 名称；不返回其他 profile 数据。

### 测试

- `node --test test/*.test.mjs`：4 个测试通过。
  - WebDAV 夹具认证、private/public 检查、错误密码失败。
  - 首次同步、远端待确认、显式拉取、冲突、本机优先解析、拒绝无本插件行的远端 patch。
  - Host RPC：当前 profile 范围、密码不上送状态、非 owner 拒绝、连接/同步/断开、单 profile 状态目录；并覆盖 Host 环境缺少 `DSH_PROFILE` / `DSH_PROFILE_DIR`、仅由 `ctx.profileContext` 提供当前 profile 的情形。

## 与完整设计的已知差异

这是预览版，不应按完整设计验收：

- 只支持 WebDAV；Git、S3、GitHub Gist 是界面占位。
- 只同步当前 profile 的 `cordis.patch.yml`，且是整文件快照合并，不是逐行/逐字段三方合并；不包含插件清单、Skills、指令、插件数据、凭据同步或插件安装。
- 没有插件兼容性深度检查、应用面/平台检查、完整冲突编辑窗口或历史/恢复界面。
- 没有退出/重启 helper；自动触发仅实现启动和周期检查。
- 自动远端应用、非 `ask` 冲突策略、凭据同步、已归档的高级安全审批流程都未实现，界面中未实现的控件已标注为“计划中”。
- 未实现跨进程同步锁；当前假设同一 profile 只有一个 DSH Host 实例。
- 预览版不包含凭据同步；`private` 检查已经实现并显示，但凭据 UI 仍是占位。
- profile patch 整文件应用可能触发 DSH profile 热重载；需要在真实浏览器里继续验证其行为。
- 远端应用没有 diff/内容审查，只有整文件替换确认；不逐项检查 `!!js`、构建脚本、兼容性、删除或降级。
- 连接测试只覆盖认证/读取与 private 可见性；写入与强 ETag 在首次同步时检查；隐私结果需要手动重新检查，未在凭据上传前自动复检。
- 仍缺少密码显示切换、映射未保存提示、错误横幅关闭等交互细节。

## 安装与验证记录

- `plugin_manager install_bundle` 目标为本项目目录：初次安装返回 `application: applied`，bundle `dsh-config-cloud` 版本 `0.1.0`，`warnings: []`。
  - pnpm 输出里出现既有 profile 依赖的可选原生包 `cpu-features` 构建警告；本包自身没有声明任何 npm 依赖，安装仍为退出码 0、applied。
- 当前 profile 的 `package.json` 已将 `dsh-config-cloud` 作为 `link:` 依赖并加入 profile bundles。
- `plugin_manager list_plugins` 显示 Host 行 `include:dsh-config-cloud` 为 `enabled: true`、`fiberPhase: active`。更新后的文件通过 `set_plugin` 触发 recomposition，返回 `application: applied`。
- DSH 升级到 `0.4.0-rc.1` 后插件版本为 `0.1.1`；通过 `set_bundle dsh-config-cloud` 重新组合，返回 `application: applied`。`list_plugins` 确认 `include:dsh-config-cloud` 为 active，`cordis_inspect` 确认 `settings.section` 中的 `dsh-config-cloud`（order 60）仍为 active。
- 已通过 `cordis_inspect` 确认 Client：
  - `settings.section` 中存在 `dsh-config-cloud`（active，order 60）。
  - `settings.section.icon` 中存在 `dsh-config-cloud`（active，order 60）。
- 没有浏览器/截图控制：**页面实际视觉与点击流程尚未由自动化验收**。用户应在 DSH Web/Desktop 刷新后打开 **设置 → 配置同步** 进行实际检查。
- 首轮 UX 审查已完成（source + live slot evidence）；已据此增加远端应用/冲突覆盖/断开/换目标确认、密码与 private 文案修正、测试结果清理、暂停原因、预览范围提示、活动动作说明、标题/焦点/开关可访问性调整与窄屏换行。仍无实际截图验证。
- Host RPC handler 的行为由 `test/host.test.mjs` 在真实 WebDAV 夹具上验证；修复后已通过运行中的 Host 通道完成一次真实 `state` 与手动 `sync` 往返。
- 修复后实时 Host RPC 结果：`passwordConfigured = true`、`status = connected`；手动 `sync` 返回 `status = synced`、`action = push`，无待确认或冲突。
- 插件详情文档与图标已提供：`locale/*.json` 指向 `docs/DETAIL.md` / `docs/DETAIL.zh.md`，配 `docs/preview.svg`。

## 下一步优先级

1. 用户在实际设置页试连 WebDAV，确认首屏/连接/测试/同步/冲突流程和深色主题、窄屏布局。
2. 根据首轮实际使用反馈修正 UI 文案与交互；必要时补一个测试 WebDAV 或预置连接说明。
3. 设计并实现 profile patch 的行级三方合并、插件清单/插件安装、兼容性检查，再考虑退出/重启 helper 与其他后端。
4. 补凭据明文同步与 private 门槛的实际执行路径；补多实例同步锁与备份/恢复 UI。
