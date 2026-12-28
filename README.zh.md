# DSH Config Cloud

**预览版 v0.1** — DSH Config Sync 设计的一小块可用切片。

插件在 **设置 → 配置同步** 中只管理本次启动 DSH 的 profile，当前支持：

兼容的 DSH 版本：`0.3.0-rc.5` 起的 `0.3.x` 系列，以及 `0.4.0-rc.1` 起的 `0.4.x` 系列。

- WebDAV 存储连接、连接测试、private 可见性判断，以及把 WebDAV 密码保存在本机 DSH 凭据中；
- 每个 profile 独立的本地设置，位于 `$DSH_HOME/dsh-config-cloud/profiles/<profile>/`；
- 手动 **立即同步**：上传或检查当前 profile 的 `cordis.patch.yml`；
- 远端更新与冲突检测，并提供显式确认的 **应用远端**、**保留本机**、**采用远端**；
- 启动与周期检查只上传本机变更；远端内容仍需确认；
- 中文 / English 界面和插件元数据。

## 预览版限制

- 仅支持 **WebDAV**；Git、S3、Gist 仍在计划中。
- 仅同步当前 profile 的 **`cordis.patch.yml`**；Skills、指令、插件数据、插件安装、凭据同步、退出/重启 helper 尚未包含。
- profile patch 以整文件同步；设计中的逐行合并、三方 patch 合并和插件兼容性检查仍在计划中。
- 按设计，同步到 Vault 的用户凭据**不加密**；此预览版暂不同步它们。WebDAV 连接密码保存在本机 DSH 凭据中，仅发送到你的 WebDAV 服务器用于认证。
- 预览版应用远端 profile patch 会替换整个本机 `cordis.patch.yml`，可能重载插件，并且不会检查 `!!js` 等危险变更。

## 验证

将本目录作为本地 bundle 安装，打开 **设置 → 配置同步**，连接 WebDAV 后使用 **测试连接** 和 **立即同步**。
