# DSH Config Cloud

**Preview v0.1** — a small first cut of the DSH Config Sync design.

The plugin adds **Settings → Config sync** for the profile that launched DSH. It already supports:

Compatible DSH versions: `0.3.0-rc.5` through the `0.3.x` line, and `0.4.0-rc.1` through the `0.4.x` line.

- a WebDAV storage connection with connection testing, private-visibility detection, and a local DSH credential for the WebDAV password;
- per-profile local preferences in `$DSH_HOME/dsh-config-cloud/profiles/<profile>/`;
- a manual **Sync now** action that uploads or checks the current profile's `cordis.patch.yml`;
- remote-update and conflict detection with explicit **Apply remote**, **Keep local**, and **Use remote** choices;
- startup and periodic checks that only push local changes; remote content still waits for confirmation;
- Chinese and English UI and plugin metadata.

## Preview limits

- Only **WebDAV** is available. Git, S3, and Gist are planned.
- Only the current profile's **`cordis.patch.yml`** is synced. Skills, instructions, plugin data, plugin installation, credentials syncing, and exit/restart helpers are not included.
- The profile patch is synchronized as a whole file. The full row-level merge, three-way patch merge, and plugin compatibility checks from the design are planned.
- Synced user credentials are **not encrypted** by design; this preview does not sync them. WebDAV connection passwords stay in this device's DSH credentials and are sent only to your WebDAV server for authentication.
- Applying a remote profile patch replaces the whole local `cordis.patch.yml`, may reload plugins, and does not inspect `!!js` or other dangerous changes in this preview.

## Verify

Install this directory as a local bundle, open **Settings → Config sync**, connect a WebDAV destination, and use **Test connection** and **Sync now**.

## 中文

这是 DSH Config Sync 设计的首个预览版本。它在 **设置 → 配置同步** 中只管理本次启动 DSH 的 profile，支持 WebDAV 连接测试、存储 private 可见性检查、本机凭据保存，以及当前 profile 的 `cordis.patch.yml` 手动同步、远端更新提示和显式冲突选择。首个版本暂不同步 Skills、指令、插件数据、凭据或安装插件，也不包含退出/重启 helper。
