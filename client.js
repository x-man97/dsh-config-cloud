window.__ModuleLoader__.load({
  id: 'dsh-config-cloud',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback, useRef } = React
    const NS = 'dsh-config-cloud'

    const MESSAGES = {
      en: {
        nav: 'Config sync',
        title: 'Config sync',
        subtitle: "Keep the current profile's configuration in sync across your own devices.",
        previewBadge: 'Preview',
        previewScope: "Preview v0.1 syncs only the current profile's cordis.patch.yml with WebDAV. Whole-file remote apply needs confirmation; other backends and resource kinds are planned.",
        previewLimitsShort: "Preview: WebDAV + this profile's cordis.patch.yml only. Whole-file apply after confirmation; other features are planned.",
        back: 'Back',
        loading: 'Loading…',
        retry: 'Retry',
        actionFailed: 'The action failed',
        details: 'Details',
        sectionStorage: 'Storage',
        storageSummary: 'WebDAV · {host} · {dir}',
        noStorage: 'No storage connected',
        editStorage: 'Edit storage',
        connectStorage: 'Connect storage',
        syncNow: 'Sync now',
        syncing: 'Syncing…',
        sectionProfile: 'Profile',
        manageMapping: 'Manage mapping',
        currentProfile: 'Current profile',
        currentProfileNote: 'Only the profile that started this plugin is managed. Install and configure the plugin in each other profile separately.',
        syncSpace: 'Sync space',
        mapped: 'Mapped',
        localOnly: 'Local only',
        sectionContent: 'Sync content',
        chooseContent: 'Choose content',
        contentProfile: 'Profile configuration',
        contentProfileDesc: 'cordis.patch.yml of this profile',
        contentSkills: 'Skills',
        contentSkillsDesc: 'User skills',
        contentInstructions: 'Instructions',
        contentInstructionsDesc: 'Global AGENTS.md',
        contentPluginData: 'Plugin data',
        contentPluginDataDesc: 'Selected data paths',
        contentCredentials: 'Credentials (optional)',
        contentCredentialsDesc: 'Not encrypted; private storage only',
        previewTag: 'Planned',
        sectionAuto: 'Automatic sync',
        autoSettings: 'Settings',
        triggerStartup: 'On startup',
        triggerPeriodic: 'Every {count} minutes',
        triggerExit: 'On exit',
        triggerRestart: 'After restart',
        triggerAutoNote: 'Exit and restart helpers are planned; startup and periodic checks are active in this preview.',
        sectionActivity: 'Recent activity',
        actionPush: 'Uploaded local changes',
        actionPull: 'Applied remote changes',
        actionNoop: 'Already in sync',
        actionReconcile: 'Already in sync',
        actionPending: 'Remote update waiting for confirmation',
        actionConflict: 'Conflict waiting for you',
        actionError: 'Sync failed',
        noActivity: 'No sync has run yet.',
        lastSynced: 'Last synced {time}',
        neverSynced: 'Never synced',
        lastFailed: 'Last sync failed {time}',
        statusUnconfigured: 'No storage connected',
        statusConnected: 'Connected',
        statusPaused: 'Sync paused',
        statusSynced: 'Synced',
        statusRemotePending: 'Remote update pending',
        statusConflict: 'Conflict',
        statusError: 'Sync error',
        remotePendingTitle: 'A newer remote profile patch is available',
        remotePendingBody: "Apply it explicitly. The whole local cordis.patch.yml is replaced and this profile may reload; remote content is never applied automatically.",
        applyRemote: 'Apply remote',
        confirmApplyRemote: 'Apply the remote cordis.patch.yml? This replaces the local patch and may reload plugins in this profile. Continue?',
        confirmKeepLocal: 'Upload the local cordis.patch.yml and overwrite the remote patch? Continue?',
        confirmReplaceStorage: "Saving a different WebDAV target may reset this profile's local sync base and pending state. A changed URL or username requires the password again. Continue?",
        confirmDisconnect: 'Disconnect this profile and forget the stored WebDAV password? Local sync state stays on disk.',
        conflictTitle: 'Local and remote changes conflict',
        conflictBody: 'Choose which side wins. This preview does not merge lines.',
        conflictRemoteMissing: 'The remote profile patch is missing. You can keep the local patch and upload it again.',
        keepLocal: 'Keep local',
        useRemote: 'Use remote',
        startPeriodicNote: 'Startup and periodic checks only push local changes. Remote changes wait for your confirmation.',
        triggersInactiveNote: 'Triggers become active after a storage is connected.',
        contentPreviewNote: 'Only the profile configuration is synced in this preview. Skills, instructions, plugin data, and credential syncing are planned.',
        credentialsNotEncrypted: 'Not encrypted',
        credentialsPrivateOnly: 'Private storage only',
        mappingTitle: 'Profile mapping',
        mappingSubtitle: 'This page only maps the profile that started this session.',
        spaceName: 'Space name',
        mappingEnabled: 'Sync this profile',
        saveMapping: 'Save mapping',
        mappingSpaceHelp: "Changing the space resets this profile's local sync base.",
        mappingScopeTitle: 'Only the current profile',
        mappingScopeBody1: 'This page does not list, read, or modify other profiles.',
        mappingScopeBody2: 'Each profile that should sync must install and configure this plugin in its own DSH session.',
        mappingScopeBody3: 'Desktop always uses the fixed desktop profile; custom profiles are launched from the CLI.',
        mappingPreviewNote: 'Deep plugin compatibility checks and remote plugin installation are planned.',
        contentTitle: 'Sync content',
        contentSubtitle: 'Only the profile configuration is available in this preview.',
        automationTitle: 'Automatic sync and trust',
        automationSubtitle: 'Control when this profile checks for changes. Remote changes always wait for your confirmation.',
        triggersTitle: 'Triggers',
        intervalLabel: 'Check interval',
        intervalOption: 'Every {count} minutes',
        conflictHandling: 'Conflict handling',
        conflictAsk: 'Ask every time',
        conflictPreferLocal: 'Prefer local',
        conflictPreferRemote: 'Prefer remote',
        conflictPreviewNote: 'Only asking is available in this preview.',
        autoApplyTitle: 'Apply changes',
        autoApplyOnline: 'Apply remote profile patches automatically',
        autoApplyOnlineDesc: 'Not in this preview',
        autoApplyInstall: 'Install missing plugins',
        autoApplyInstallDesc: 'Not in this preview',
        autoApplyRestart: 'Apply changes that require a restart',
        autoApplyRestartDesc: 'Not in this preview',
        autoApplyPreviewNote: 'Automatic remote application is disabled in this preview.',
        safetyTitle: 'Safety boundary',
        safetyBody: "This preview applies the whole cordis.patch.yml only after you confirm. It does not inspect !!js, build-script permissions, plugin compatibility, or per-row removals; those full-design checks are not implemented.",
        safetyPreviewNote: "This preview has no exit/restart helper and no plugin installer; a remote apply replaces the whole patch.",
        setupTitle: 'Connect sync storage',
        setupSubtitle: "Choose your own storage. The password stays in this device's DSH credentials and is sent to your WebDAV server only to authenticate.",
        storageType: 'Storage type',
        webdav: 'WebDAV',
        webdavDesc: 'Nextcloud, Nutstore, etc.',
        git: 'Git repository',
        gitDesc: 'A private Git repository',
        s3: 'S3 compatible',
        s3Desc: 'S3-compatible object storage',
        gist: 'GitHub Gist',
        gistDesc: 'Lightweight but limited',
        comingNext: 'Planned',
        url: 'WebDAV URL',
        username: 'Username',
        password: 'Password',
        passwordStored: 'A password is stored; leave blank to reuse for this target',
        remoteDir: 'Remote directory',
        remoteDirHelp: 'Created under your WebDAV base URL if it does not exist.',
        testConnection: 'Test connection',
        testing: 'Testing…',
        testSuccess: 'Authentication and read access work. Write access is checked on the first sync.',
        testConnectionFailed: 'Connection test failed.',
        connectAndSave: 'Save and connect',
        connecting: 'Connecting…',
        disconnect: 'Disconnect',
        privacyPrivate: 'Storage visibility: private',
        privacyPrivateAt: 'Storage visibility: private (checked {time})',
        privacyPrivateTested: 'Storage visibility: private (tested now)',
        recheckPrivacy: 'Recheck privacy',
        privacyPublic: 'Storage visibility: public',
        privacyUnknown: 'Storage visibility: unknown',
        privacyGateNote: 'Credential syncing would require a private storage result; this preview does not sync credentials.',
        connectSecurityTitle: 'Connection security',
        connectSecurityLine1: "The WebDAV password is stored in this device's DSH credentials. It is sent to your WebDAV server for authentication and is not written to the manifest or logs.",
        connectSecurityLine2: 'Synced user credentials are not encrypted. This preview does not sync them yet.',
        setupPreviewNote: 'This preview supports WebDAV only. Git, S3, and Gist are planned.',
        errNotConfigured: 'Connect a storage first.',
        errAuthFailed: 'The WebDAV server rejected the credentials.',
        errNetwork: 'Could not reach the storage. Check the URL and network.',
        errInvalidUrl: 'Enter a valid http(s) WebDAV URL without credentials.',
        errInvalidRemoteDir: 'The remote directory must be a relative path without . or .. segments.',
        errPasswordRequired: 'The WebDAV target changed; re-enter the password.',
        errInvalidValue: 'A setting value is invalid.',
        errCollectionMissing: 'The WebDAV base collection was not found.',
        errRequestFailed: 'The WebDAV server returned an error.',
        errMappingDisabled: "This profile's mapping is disabled.",
        errContentDisabled: 'Profile configuration sync is disabled.',
        errNoStrongEtag: 'The server did not provide a strong ETag; safe sync is not available.',
        errCasConflict: 'The remote data changed during sync. Try again.',
        errRemoteMissing: 'The remote profile patch no longer exists.',
        errUnsafeRemotePatch: 'The remote patch does not include this sync plugin row; it was not applied.',
        errRemotePatchTooLarge: 'The remote profile patch is too large for this preview.',
        errBlobMissing: 'The remote content is missing.',
        errBlobCorrupt: 'The remote content does not match its manifest hash.',
        errInvalidManifest: 'The remote manifest is invalid.',
        errUnsupportedManifest: 'The remote manifest version is unsupported.',
        errProfilePatchMissing: 'The current profile has no cordis.patch.yml.',
        errFeature: 'This capability is not available in this preview.',
        errBackend: 'Only WebDAV is available in this preview.',
        errInvalidSpace: 'The space name is invalid. Use letters, digits, dots, underscores, or hyphens.',
        errInvalidInterval: 'The interval must be a whole number of minutes from 1 to 1440.',
        errNoConflict: 'There is no pending conflict.',
        errForbidden: 'Only the owner can manage sync settings.',
        pausedMappingOff: 'Profile mapping is off.',
        pausedContentOff: 'Profile configuration sync is off.',
        errUnknown: 'Something went wrong.',
      },
      zh: {
        nav: '配置同步',
        title: '配置同步',
        subtitle: '让当前 profile 的配置在你自己的多台设备间保持一致。',
        previewBadge: '预览版',
        previewScope: '预览版 v0.1 只将当前 profile 的 cordis.patch.yml 同步到 WebDAV；应用远端整文件前需要确认；其他后端和资源类别仍在计划中。',
        previewLimitsShort: '预览版：仅 WebDAV 与当前 profile 的 cordis.patch.yml；整文件应用前需确认，其他功能仍在计划中。',
        back: '返回',
        loading: '加载中…',
        retry: '重试',
        actionFailed: '操作失败',
        details: '详情',
        sectionStorage: '同步存储',
        storageSummary: 'WebDAV · {host} · {dir}',
        noStorage: '尚未连接存储',
        editStorage: '编辑存储',
        connectStorage: '连接存储',
        syncNow: '立即同步',
        syncing: '同步中…',
        sectionProfile: 'Profile',
        manageMapping: '管理映射',
        currentProfile: '当前 profile',
        currentProfileNote: '只管理本次启动本插件的 profile；其他 profile 需要分别安装并配置本插件。',
        syncSpace: '同步空间',
        mapped: '已映射',
        localOnly: '仅本机',
        sectionContent: '同步内容',
        chooseContent: '选择内容',
        contentProfile: 'Profile 配置',
        contentProfileDesc: '本 profile 的 cordis.patch.yml',
        contentSkills: 'Skills',
        contentSkillsDesc: '用户 Skills',
        contentInstructions: '指令',
        contentInstructionsDesc: '全局 AGENTS.md',
        contentPluginData: '插件数据',
        contentPluginDataDesc: '选定的数据路径',
        contentCredentials: '凭据（可选）',
        contentCredentialsDesc: '不加密；仅限 private 存储',
        previewTag: '计划中',
        sectionAuto: '自动同步',
        autoSettings: '设置',
        triggerStartup: '启动时',
        triggerPeriodic: '每 {count} 分钟',
        triggerExit: '退出时',
        triggerRestart: '重启后',
        triggerAutoNote: '退出/重启 helper 仍在计划中；预览版已支持启动和周期检查。',
        sectionActivity: '最近活动',
        actionPush: '上传了本机变更',
        actionPull: '应用了远端变更',
        actionNoop: '已是最新',
        actionReconcile: '已对齐',
        actionPending: '远端更新等待确认',
        actionConflict: '冲突等待你处理',
        actionError: '同步失败',
        noActivity: '尚未运行同步。',
        lastSynced: '上次同步 {time}',
        neverSynced: '尚未同步',
        lastFailed: '上次同步失败 {time}',
        statusUnconfigured: '尚未连接存储',
        statusConnected: '已连接',
        statusPaused: '同步已暂停',
        statusSynced: '已同步',
        statusRemotePending: '远端有更新',
        statusConflict: '有冲突',
        statusError: '同步错误',
        remotePendingTitle: '远端有更新的 profile patch',
        remotePendingBody: '确认后才会应用；它会替换本机整个 cordis.patch.yml，并可能重载当前 profile。远端内容不会被自动覆盖。',
        applyRemote: '应用远端',
        confirmApplyRemote: '应用远端的 cordis.patch.yml？这会替换本机 patch，并可能重载当前 profile 的插件。继续？',
        confirmKeepLocal: '上传本机 cordis.patch.yml 并覆盖远端 patch？继续？',
        confirmReplaceStorage: '保存不同的 WebDAV 目标可能清空当前 profile 的本地同步基准与待处理状态；URL 或用户名变化后需要重新输入密码。继续？',
        confirmDisconnect: '断开当前 profile，并遗忘已保存的 WebDAV 密码？本地同步状态保留在磁盘上。',
        conflictTitle: '本机与远端修改冲突',
        conflictBody: '请选择保留哪一侧；预览版不做行级合并。',
        conflictRemoteMissing: '远端 profile patch 不存在，可保留本机并重新上传。',
        keepLocal: '保留本机',
        useRemote: '采用远端',
        startPeriodicNote: '启动和周期触发只检查并上传本机变更；远端变更始终等待你确认。',
        triggersInactiveNote: '连接同步存储后触发器才会生效。',
        contentPreviewNote: '预览版仅同步 Profile 配置；Skills、指令、插件数据和凭据同步将在后续版本提供。',
        credentialsNotEncrypted: '不加密',
        credentialsPrivateOnly: '仅限 private 存储',
        mappingTitle: 'Profile 映射',
        mappingSubtitle: '本页只映射本次启动的 profile。',
        spaceName: '同步空间名称',
        mappingEnabled: '同步此 profile',
        saveMapping: '保存映射',
        mappingSpaceHelp: '修改同步空间会清空当前 profile 的本地同步基准。',
        mappingScopeTitle: '只管理当前 profile',
        mappingScopeBody1: '本页不列出、不读取、也不修改其他 profile。',
        mappingScopeBody2: '其他需要同步的 profile 必须在各自的 DSH 会话中安装并配置本插件。',
        mappingScopeBody3: 'Desktop 固定使用 desktop profile；自定义 profile 通过 CLI 启动。',
        mappingPreviewNote: '深度插件兼容性检查与远端插件安装仍在计划中。',
        contentTitle: '同步内容',
        contentSubtitle: '预览版仅同步 Profile 配置。',
        automationTitle: '自动同步与信任',
        automationSubtitle: '控制这个 profile 何时检查变化；远端变更始终等待你确认。',
        triggersTitle: '触发时机',
        intervalLabel: '检查周期',
        intervalOption: '每 {count} 分钟',
        conflictHandling: '冲突处理',
        conflictAsk: '每次询问',
        conflictPreferLocal: '本机优先',
        conflictPreferRemote: '远端优先',
        conflictPreviewNote: '预览版只支持每次询问。',
        autoApplyTitle: '应用变更',
        autoApplyOnline: '自动应用远端 profile patch',
        autoApplyOnlineDesc: '预览版未提供',
        autoApplyInstall: '安装缺少的插件',
        autoApplyInstallDesc: '预览版未提供',
        autoApplyRestart: '应用需要重启的变更',
        autoApplyRestartDesc: '预览版未提供',
        autoApplyPreviewNote: '预览版未开启自动应用远端。',
        safetyTitle: '安全边界',
        safetyBody: '预览版只在你确认后应用整个 cordis.patch.yml；它不检查 !!js、构建脚本权限、插件兼容性或逐行删除，完整设计中的这些保护尚未实现。',
        safetyPreviewNote: '预览版没有退出/重启 helper 或插件安装器；应用远端会替换整个 patch。',
        setupTitle: '连接同步存储',
        setupSubtitle: '选择你自己的存储；密码保存在本机 DSH 凭据中，只会发送到你的 WebDAV 服务器用于认证。',
        storageType: '存储类型',
        webdav: 'WebDAV',
        webdavDesc: '坚果云、Nextcloud 等',
        git: 'Git 仓库',
        gitDesc: '私有 Git 仓库',
        s3: 'S3 兼容',
        s3Desc: 'S3 兼容对象存储',
        gist: 'GitHub Gist',
        gistDesc: '轻量但有大小限制',
        comingNext: '计划中',
        url: 'WebDAV 地址',
        username: '用户名',
        password: '密码',
        passwordStored: '已保存密码；留空则复用此目标的密码',
        remoteDir: '远端目录',
        remoteDirHelp: '如果不存在，会在 WebDAV 基础地址下创建。',
        testConnection: '测试连接',
        testing: '测试中…',
        testSuccess: '认证与读取权限已通过；写入权限会在首次同步时检查。',
        testConnectionFailed: '连接测试失败。',
        connectAndSave: '保存并连接',
        connecting: '连接中…',
        disconnect: '断开连接',
        privacyPrivate: '存储可见性：private',
        privacyPrivateAt: '存储可见性：private（检查于 {time}）',
        privacyPrivateTested: '存储可见性：private（本次测试）',
        recheckPrivacy: '重新检查隐私性',
        privacyPublic: '存储可见性：public',
        privacyUnknown: '存储可见性：unknown',
        privacyGateNote: '凭据同步要求存储为 private；预览版暂不同步凭据。',
        connectSecurityTitle: '连接安全',
        connectSecurityLine1: 'WebDAV 密码保存在本机 DSH 凭据中；它会发送到你的 WebDAV 服务器用于认证，不会写入同步清单或日志。',
        connectSecurityLine2: '同步到 Vault 的用户凭据不加密；预览版暂不同步它们。',
        setupPreviewNote: '预览版仅支持 WebDAV；Git、S3、Gist 仍在计划中。',
        errNotConfigured: '请先连接同步存储。',
        errAuthFailed: 'WebDAV 服务器拒绝了这组凭据。',
        errNetwork: '无法访问存储，请检查地址和网络。',
        errInvalidUrl: '请输入有效的 http(s) WebDAV 地址，且不要把凭据写进 URL。',
        errInvalidRemoteDir: '远端目录必须是相对路径，不能包含 . 或 .. 片段。',
        errPasswordRequired: 'WebDAV 目标已变化，请重新输入密码。',
        errInvalidValue: '设置值无效。',
        errCollectionMissing: '未找到 WebDAV 基础目录。',
        errRequestFailed: 'WebDAV 服务器返回了错误。',
        errMappingDisabled: '已关闭当前 profile 的同步映射。',
        errContentDisabled: '已关闭 Profile 配置同步。',
        errNoStrongEtag: '服务器没有提供强 ETag，无法安全同步。',
        errCasConflict: '同步期间远端数据发生变化，请重试。',
        errRemoteMissing: '远端 profile patch 已不存在。',
        errUnsafeRemotePatch: '远端 patch 不含本同步插件行，已拒绝应用。',
        errRemotePatchTooLarge: '远端 profile patch 超出预览版大小限制。',
        errBlobMissing: '远端内容缺失。',
        errBlobCorrupt: '远端内容与清单哈希不一致。',
        errInvalidManifest: '远端清单无效。',
        errUnsupportedManifest: '远端清单版本不受支持。',
        errProfilePatchMissing: '当前 profile 没有 cordis.patch.yml。',
        errFeature: '此能力暂未在预览版提供。',
        errBackend: '预览版仅支持 WebDAV。',
        errInvalidSpace: '同步空间名称无效；请使用字母、数字、点、下划线或连字符。',
        errInvalidInterval: '同步周期必须是 1 到 1440 之间的整数分钟。',
        errNoConflict: '当前没有待处理冲突。',
        errForbidden: '只有所有者可以管理同步设置。',
        pausedMappingOff: '已关闭 Profile 映射。',
        pausedContentOff: '已关闭 Profile 配置同步。',
        errUnknown: '出现未知错误。',
      },
    }

    const ERROR_KEYS = {
      'vault/not-configured': 'errNotConfigured',
      'vault/auth-failed': 'errAuthFailed',
      'vault/network-error': 'errNetwork',
      'vault/invalid-url': 'errInvalidUrl',
      'vault/collection-missing': 'errCollectionMissing',
      'vault/request-failed': 'errRequestFailed',
      'vault/invalid-remote-dir': 'errInvalidRemoteDir',
      'vault/password-required': 'errPasswordRequired',
      'vault/cancelled': 'errNetwork',
      'sync/mapping-disabled': 'errMappingDisabled',
      'sync/content-disabled': 'errContentDisabled',
      'sync/no-strong-etag': 'errNoStrongEtag',
      'sync/cas-conflict': 'errCasConflict',
      'sync/remote-missing': 'errRemoteMissing',
      'sync/unsafe-remote-patch': 'errUnsafeRemotePatch',
      'sync/remote-patch-too-large': 'errRemotePatchTooLarge',
      'sync/blob-missing': 'errBlobMissing',
      'sync/blob-corrupt': 'errBlobCorrupt',
      'sync/invalid-manifest': 'errInvalidManifest',
      'sync/unsupported-manifest': 'errUnsupportedManifest',
      'sync/no-conflict': 'errNoConflict',
      'profile/patch-missing': 'errProfilePatchMissing',
      'feature/not-supported': 'errFeature',
      'backend/not-supported': 'errBackend',
      'config/invalid-space-id': 'errInvalidSpace',
      'config/invalid-interval': 'errInvalidInterval',
      'config/invalid-value': 'errInvalidValue',
      'forbidden': 'errForbidden',
    }

    const CSS = `
      .dcc-root {
        box-sizing: border-box;
        width: 100%;
        max-width: 720px;
        padding: 4px 0 28px;
        color: var(--dsw-alias-label-primary);
        font-size: 13px;
        line-height: 22px;
      }
      .dcc-root *, .dcc-root *::before, .dcc-root *::after { box-sizing: border-box; }
      .dcc-head { margin-bottom: 16px; }
      .dcc-head-row { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 16px; }
      .dcc-head h2 { margin: 0; padding: 0; border: 0; font-size: 18px; line-height: 26px; font-weight: 500; color: inherit; }
      .dcc-head h2:focus { outline: none; }
      .dcc-head h2:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary))); outline-offset: 3px; border-radius: 4px; }
      .dcc-head p { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 20px; }
      .dcc-back { display: inline-flex; align-items: center; gap: 4px; margin: 0 0 8px; padding: 0; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 11.5px; cursor: pointer; }
      .dcc-back:hover { color: var(--dsw-alias-label-primary); }
      .dcc-card {
        margin: 0 0 14px;
        padding: 14px 16px;
        border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l1));
        border-radius: var(--dsw-radius-xl, 16px);
        background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1));
      }
      .dcc-section-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin: 18px 0 8px; padding: 0; border: 0; font-size: 13.5px; line-height: 20px; font-weight: 600; color: inherit; }
      .dcc-section-head:first-of-type { margin-top: 0; }
      .dcc-link { padding: 0; border: 0; background: transparent; color: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); font: inherit; font-size: 11.5px; cursor: pointer; }
      .dcc-link:hover { text-decoration: underline; }
      .dcc-link:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; text-decoration: none; }
      .dcc-card-title { font-size: 14px; font-weight: 600; }
      .dcc-muted { color: var(--dsw-alias-label-secondary); }
      .dcc-faint { color: var(--dsw-alias-label-tertiary); }
      .dcc-small { font-size: 11.2px; line-height: 19px; overflow-wrap: anywhere; }
      .dcc-mono { font-family: var(--dsw-font-family-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 12px; }
      .dcc-row { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; min-width: 0; }
      .dcc-row-between { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; min-width: 0; }
      .dcc-row-top { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
      .dcc-grow { flex: 1; min-width: 0; }
      .dcc-stack { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .dcc-divider { height: 0; border-top: 0.5px solid var(--dsw-alias-border-l1); margin: 12px 0; }
      .dcc-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 22px; }
      .dcc-item { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 7px 0; min-width: 0; }
      .dcc-item-title { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; font-size: 13px; line-height: 21px; color: var(--dsw-alias-label-primary); }
      .dcc-item-desc { color: var(--dsw-alias-label-secondary); font-size: 11.2px; line-height: 19px; overflow-wrap: anywhere; }
      .dcc-pill { display: inline-flex; align-items: center; height: 20px; padding: 0 8px; border-radius: 999px; font-size: 10.4px; line-height: 20px; font-weight: 500; white-space: nowrap; }
      .dcc-pill.success { color: var(--dsw-alias-state-success-primary); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent); }
      .dcc-pill.warn { color: var(--dsw-alias-state-warn-primary); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent); }
      .dcc-pill.danger { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); }
      .dcc-pill.info { color: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); background: color-mix(in srgb, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)) 11%, transparent); }
      .dcc-pill.neutral { color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2, color-mix(in srgb, currentColor 7%, transparent)); }
      .dcc-button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 13px; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md, 10px); background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; line-height: 18px; white-space: nowrap; cursor: pointer; }
      .dcc-button:hover { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
      .dcc-button.primary { border-color: transparent; background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-label-primary-foreground, #fff); }
      .dcc-button.primary:hover { filter: brightness(1.04); background: var(--dsw-alias-brand-primary); }
      .dcc-button:disabled { opacity: 0.48; cursor: default; }
      .dcc-button:disabled:hover { background: transparent; filter: none; }
      .dcc-button.primary:disabled:hover { background: var(--dsw-alias-brand-primary); }
      .dcc-button:focus-visible, .dcc-link:focus-visible, .dcc-toggle:focus-visible, .dcc-back:focus-visible, .dcc-backend:focus-visible, .dcc-choice:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary))); outline-offset: 2px; }
      .dcc-toggle { position: relative; flex: none; width: 34px; height: 20px; margin-top: 1px; padding: 0; border: 0; border-radius: 10px; background: var(--dsw-alias-border-l2); cursor: pointer; transition: background 120ms ease; }
      .dcc-toggle.on { background: var(--dsw-alias-brand-primary); }
      .dcc-toggle:disabled { opacity: 0.48; cursor: default; }
      .dcc-knob { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: var(--dsw-alias-label-primary-foreground, #fff); transition: transform 120ms ease; }
      .dcc-toggle.on .dcc-knob { transform: translateX(14px); }
      .dcc-status-dot { display: inline-block; flex: none; width: 7px; height: 7px; border-radius: 50%; background: var(--dsw-alias-label-tertiary); }
      .dcc-status-dot.success { background: var(--dsw-alias-state-success-primary); }
      .dcc-status-dot.warn { background: var(--dsw-alias-state-warn-primary); }
      .dcc-status-dot.danger { background: var(--dsw-alias-state-error-primary); }
      .dcc-status-dot.info { background: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); }
      .dcc-icon-box { display: flex; align-items: center; justify-content: center; flex: none; width: 30px; height: 30px; border-radius: 8px; background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-border-l1)); color: var(--dsw-alias-label-secondary); }
      .dcc-icon { display: block; flex: none; }
      .dcc-profile-name { font-size: 13.3px; font-weight: 600; overflow-wrap: anywhere; font-family: var(--dsw-font-family-mono, ui-monospace, SFMono-Regular, Menlo, monospace); }
      .dcc-label { display: inline-block; color: var(--dsw-alias-label-tertiary); font-size: 10px; line-height: 16px; }
      .dcc-value { max-width: 100%; overflow-wrap: anywhere; font-family: var(--dsw-font-family-mono, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 12.2px; font-weight: 600; }
      .dcc-banner { display: flex; align-items: flex-start; gap: 10px; margin: 0 0 12px; padding: 11px 13px; border-radius: 12px; background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, transparent); color: var(--dsw-alias-label-primary); }
      .dcc-banner.error { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
      .dcc-banner.info { background: color-mix(in srgb, var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)) 9%, transparent); }
      .dcc-banner .dcc-icon { margin-top: 3px; color: var(--dsw-alias-state-warn-primary); }
      .dcc-banner.error .dcc-icon { color: var(--dsw-alias-state-error-primary); }
      .dcc-banner.info .dcc-icon { color: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); }
      .dcc-banner-title { font-size: 12.4px; font-weight: 600; }
      .dcc-banner-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
      .dcc-details { margin-top: 4px; color: var(--dsw-alias-label-tertiary); font-size: 10.5px; }
      .dcc-details summary { cursor: pointer; }
      .dcc-details code { display: block; margin-top: 4px; white-space: pre-wrap; word-break: break-word; font-family: var(--dsw-font-family-mono, ui-monospace, SFMono-Regular, Menlo, monospace); }
      .dcc-field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
      .dcc-field-label { color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 18px; }
      .dcc-input { width: 100%; height: 34px; padding: 0 10px; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md, 10px); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font: inherit; font-size: 12px; }
      .dcc-input::placeholder { color: var(--dsw-alias-label-tertiary); }
      .dcc-input:focus { outline: 2px solid var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); outline-offset: -1px; }
      .dcc-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      .dcc-form-actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
      .dcc-form-note { margin-right: auto; color: var(--dsw-alias-label-secondary); font-size: 10.6px; }
      .dcc-backend-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 14px; }
      .dcc-backend { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; min-height: 72px; padding: 11px 12px; border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 12px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; text-align: left; cursor: pointer; }
      .dcc-backend .dcc-backend-name { font-size: 12px; font-weight: 600; }
      .dcc-backend .dcc-backend-desc { color: var(--dsw-alias-label-secondary); font-size: 10.3px; line-height: 16px; }
      .dcc-backend.selected { border: 1.5px solid var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); }
      .dcc-backend:disabled { opacity: 0.5; cursor: default; }
      .dcc-privacy-row { display: flex; align-items: flex-start; gap: 8px; margin-top: 12px; padding: 9px 11px; border-radius: 10px; background: var(--dsw-alias-bg-layer-2, color-mix(in srgb, currentColor 6%, transparent)); font-size: 10.8px; }
      .dcc-privacy-row .dcc-icon { margin-top: 2px; color: var(--dsw-alias-state-success-primary); }
      .dcc-privacy-row.public .dcc-icon, .dcc-privacy-row.unknown .dcc-icon { color: var(--dsw-alias-state-warn-primary); }
      .dcc-choice-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
      .dcc-choice { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 10px 12px; border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 11px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; text-align: left; cursor: pointer; }
      .dcc-choice.selected { border-color: var(--dsw-alias-label-primary); border-width: 1.5px; }
      .dcc-choice:disabled { opacity: 0.48; cursor: default; }
      .dcc-choice-title { font-size: 11.8px; font-weight: 600; }
      .dcc-choice-desc { color: var(--dsw-alias-label-secondary); font-size: 10.2px; line-height: 16px; }
      .dcc-loading { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 180px; color: var(--dsw-alias-label-secondary); }
      .dcc-spinner { display: inline-block; width: 12px; height: 12px; border: 1.5px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: dcc-spin 800ms linear infinite; }
      @keyframes dcc-spin { to { transform: rotate(360deg); } }
      .dcc-toast { margin-bottom: 12px; }
      .dcc-footer-note { display: flex; align-items: flex-start; gap: 7px; margin-top: 16px; color: var(--dsw-alias-label-secondary); font-size: 10.6px; line-height: 18px; }
      .dcc-footer-note .dcc-icon { margin-top: 2px; color: var(--dsw-alias-label-tertiary); }
      @media (max-width: 640px) {
        .dcc-grid, .dcc-form-grid, .dcc-choice-grid { grid-template-columns: 1fr; }
        .dcc-backend-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      }
    `

    function Icon({ name, size = 16 }) {
      const paths = {
        cloud: [
          ['path', { key: 'c', d: 'M7 18h10a4 4 0 0 0 .8-7.92A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18Z' }],
          ['path', { key: 'a', d: 'M12 11v5m-2-2 2 2 2-2' }],
        ],
        globe: [
          ['circle', { key: 'c', cx: 12, cy: 12, r: 9 }],
          ['path', { key: 'l', d: 'M3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3Z' }],
        ],
        shield: [
          ['path', { key: 's', d: 'M12 3 19 6v5.2c0 4.5-2.8 8-7 9.8-4.2-1.8-7-5.3-7-9.8V6l7-3Z' }],
          ['path', { key: 'c', d: 'm9 12 2 2 4-4' }],
        ],
        check: [['path', { key: 'c', d: 'm5 12 4 4 10-10' }]],
        info: [
          ['circle', { key: 'c', cx: 12, cy: 12, r: 9 }],
          ['path', { key: 'i', d: 'M12 11v5M12 7.5v.2' }],
        ],
        warn: [
          ['path', { key: 't', d: 'M12 4 21 20H3L12 4Z' }],
          ['path', { key: 'i', d: 'M12 10v4M12 17v.2' }],
        ],
        lock: [
          ['rect', { key: 'r', x: 5, y: 10, width: 14, height: 10, rx: 2 }],
          ['path', { key: 'p', d: 'M8 10V7a4 4 0 0 1 8 0v3' }],
        ],
        back: [
          ['path', { key: 'l', d: 'M19 12H5m5-5-5 5 5 5' }],
        ],
        file: [
          ['path', { key: 'f', d: 'M7 3h7l4 4v14H7V3Z' }],
          ['path', { key: 'l', d: 'M14 3v5h5' }],
        ],
        clock: [
          ['circle', { key: 'c', cx: 12, cy: 12, r: 9 }],
          ['path', { key: 'p', d: 'M12 7v5l3 2' }],
        ],
        dot: [['circle', { key: 'c', cx: 12, cy: 12, r: 2, fill: 'currentColor' }]],
      }
      const entries = paths[name] ?? paths.info
      return h('svg', {
        className: 'dcc-icon',
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      }, ...entries.map(([tag, props]) => h(tag, props)))
    }

    function Pill({ tone = 'neutral', children }) {
      return h('span', { className: `dcc-pill ${tone}` }, children)
    }

    function Toggle({ checked, disabled = false, onChange, label }) {
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': checked ? 'true' : 'false',
        'aria-label': label,
        'data-checked': checked ? 'true' : 'false',
        className: `dcc-toggle${checked ? ' on' : ''}`,
        disabled,
        onClick: () => { if (!disabled) onChange(!checked) },
      }, h('span', { className: 'dcc-knob' }))
    }

    function Button({ children, variant = 'secondary', disabled = false, busy = false, onClick, title, type = 'button' }) {
      return h('button', {
        type,
        className: `dcc-button${variant === 'primary' ? ' primary' : ''}`,
        disabled: disabled || busy,
        title,
        'aria-busy': busy ? 'true' : undefined,
        onClick,
      }, busy ? h('span', { className: 'dcc-spinner', 'aria-hidden': true }) : null, children)
    }

    function LinkButton({ children, onClick, disabled = false }) {
      return h('button', { type: 'button', className: 'dcc-link', onClick, disabled }, children)
    }

    function SectionHead({ title, action }) {
      return h('h3', { className: 'dcc-section-head' }, h('span', null, title), action ?? null)
    }

    function Field({ label, children }) {
      return h('label', { className: 'dcc-field' }, h('span', { className: 'dcc-field-label' }, label), children)
    }

    function ErrorBanner({ t, error }) {
      const text = t(error.key ?? 'errUnknown')
      return h('div', { className: 'dcc-banner error', role: 'alert' }, [
        h(Icon, { key: 'i', name: 'warn', size: 16 }),
        h('div', { key: 'b', className: 'dcc-grow' }, [
          h('div', { key: 't', className: 'dcc-banner-title' }, t('actionFailed')),
          h('div', { key: 'm', className: 'dcc-small' }, text),
          error.message ? h('details', { key: 'd', className: 'dcc-details' }, [
            h('summary', { key: 's' }, t('details')),
            h('code', { key: 'c' }, error.message),
          ]) : null,
        ]),
      ])
    }

    function getIntlLocale(active) {
      return typeof active === 'string' && active.toLowerCase().startsWith('zh') ? 'zh-CN' : 'en-US'
    }

    function formatRelative(iso, active) {
      if (!iso) return null
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return iso
      const delta = date.getTime() - Date.now()
      const abs = Math.abs(delta)
      const locale = getIntlLocale(active)
      const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
      if (abs < 60 * 1000) return rtf.format(Math.round(delta / 1000), 'second')
      if (abs < 60 * 60 * 1000) return rtf.format(Math.round(delta / (60 * 1000)), 'minute')
      if (abs < 24 * 60 * 60 * 1000) return rtf.format(Math.round(delta / (60 * 60 * 1000)), 'hour')
      if (abs < 7 * 24 * 60 * 60 * 1000) return rtf.format(Math.round(delta / (24 * 60 * 60 * 1000)), 'day')
      return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(date)
    }

    function errorKey(code) {
      return ERROR_KEYS[code] ?? 'errUnknown'
    }

    function statusInfo(t, status) {
      switch (status) {
        case 'synced': return { tone: 'success', label: t('statusSynced') }
        case 'remote-pending': return { tone: 'warn', label: t('statusRemotePending') }
        case 'conflict': return { tone: 'danger', label: t('statusConflict') }
        case 'error': return { tone: 'danger', label: t('statusError') }
        case 'paused': return { tone: 'warn', label: t('statusPaused') }
        case 'connected': return { tone: 'info', label: t('statusConnected') }
        default: return { tone: 'neutral', label: t('statusUnconfigured') }
      }
    }

    function privacyInfo(t, privacy, checkedAt, active, tested = false) {
      if (privacy === 'private') {
        const label = tested
          ? t('privacyPrivateTested')
          : checkedAt
            ? t('privacyPrivateAt', { time: formatRelative(checkedAt, active) })
            : t('privacyPrivate')
        return { tone: 'success', label, icon: 'shield', cls: 'private' }
      }
      if (privacy === 'public') return { tone: 'warn', label: t('privacyPublic'), icon: 'info', cls: 'public' }
      return { tone: 'neutral', label: t('privacyUnknown'), icon: 'info', cls: 'unknown' }
    }

    function hostOfUrl(value) {
      try {
        return new URL(value).host
      } catch {
        return ''
      }
    }

    function actionLabel(t, lastSync) {
      if (!lastSync?.at) return null
      if (lastSync.status === 'remote-pending') return t('actionPending')
      if (lastSync.status === 'conflict') return t('actionConflict')
      if (lastSync.status === 'error') return t('actionError')
      switch (lastSync.action) {
        case 'push': return t('actionPush')
        case 'pull': return t('actionPull')
        case 'noop': return t('actionNoop')
        case 'reconcile': return t('actionReconcile')
        default: return t('actionNoop')
      }
    }

    function lastSyncText(t, lastSync, active) {
      if (!lastSync?.at) return t('neverSynced')
      const time = formatRelative(lastSync.at, active)
      if (lastSync.status === 'error') return t('lastFailed', { time })
      return t('lastSynced', { time })
    }

    function SettingsIcon({ size = 16 }) {
      return h(Icon, { name: 'cloud', size: typeof size === 'number' ? size : 16 })
    }

    function ToggleItem({ title, desc, checked, onChange, disabled = false, tag, label }) {
      return h('div', { className: 'dcc-item' }, [
        h('div', { key: 'copy', className: 'dcc-stack dcc-grow' }, [
          h('div', { key: 'title', className: 'dcc-item-title' }, [
            h('span', { key: 't' }, title),
            tag ? h(Pill, { key: 'tag', tone: 'neutral' }, tag) : null,
          ]),
          desc ? h('div', { key: 'desc', className: 'dcc-item-desc' }, desc) : null,
        ]),
        h(Toggle, {
          key: 'toggle',
          checked,
          disabled,
          label: label ?? (tag ? `${title} (${tag})` : title),
          onChange: disabled ? () => {} : onChange,
        }),
      ])
    }

    function PreviewNote({ t, children }) {
      return h('div', { className: 'dcc-footer-note' }, [
        h(Icon, { key: 'i', name: 'info', size: 14 }),
        h('span', { key: 't' }, children),
      ])
    }

    function OverviewView({ t, data, navigate, act, busy, active }) {
      const cfg = data.config
      const vault = cfg.vault
      const state = statusInfo(t, data.status)
      const connected = vault.connected === true
      const canSync = connected && cfg.mapping.enabled && cfg.content.profile
      const privacy = privacyInfo(t, vault.privacy, vault.privacyCheckedAt, active)
      const lastSync = cfg.lastSync
      const storageHost = hostOfUrl(vault.url) || 'WebDAV'
      const pausedReason = !connected ? null : !cfg.mapping.enabled ? t('pausedMappingOff') : !cfg.content.profile ? t('pausedContentOff') : null
      const pendingRemote = cfg.pending?.remote
      const conflict = cfg.pending?.conflict

      const runSync = () => {
        void act('sync', { applyRemote: false }).catch(() => {})
      }
      const ask = (message) => typeof window === 'undefined' || window.confirm(message)
      const applyRemote = () => {
        if (!ask(t('confirmApplyRemote'))) return
        void act('sync', { applyRemote: true }).catch(() => {})
      }
      const resolve = (choice) => {
        if (!ask(t(choice === 'local' ? 'confirmKeepLocal' : 'confirmApplyRemote'))) return
        void act('resolve-conflict', { choice }).catch(() => {})
      }
      const recheckPrivacy = () => {
        void act('check-privacy', {}).catch(() => {})
      }
      const update = (endpoint, payload) => {
        void act(endpoint, payload).catch(() => {})
      }

      return h('div', null, [
        h('div', { key: 'limits', className: 'dcc-banner info' }, [
          h(Icon, { key: 'i', name: 'info', size: 16 }),
          h('div', { key: 't', className: 'dcc-grow dcc-small' }, t('previewLimitsShort')),
        ]),
        // status card
        h('section', { key: 'status', className: 'dcc-card' }, [
          h('div', { key: 'top', className: 'dcc-row-between' }, [
            h('div', { key: 'status', className: 'dcc-row', role: 'status' }, [
              h('span', { key: 'd', className: `dcc-status-dot ${state.tone}` }),
              h('span', { key: 'l', className: 'dcc-card-title' }, state.label),
              h('span', { key: 'time', className: 'dcc-faint dcc-small' }, lastSyncText(t, lastSync, active)),
            ]),
            connected
              ? h(Button, { key: 'sync', variant: 'primary', busy: busy, disabled: !canSync || busy, onClick: runSync }, busy ? t('syncing') : t('syncNow'))
              : h(Button, { key: 'connect', variant: 'primary', onClick: () => navigate('setup') }, t('connectStorage')),
          ]),
          h('div', { key: 'storage', className: 'dcc-row', style: { marginTop: '10px' } }, [
            h(Icon, { key: 'i', name: 'cloud', size: 16 }),
            h('span', { key: 'text', className: 'dcc-small' }, connected ? t('storageSummary', { host: storageHost, dir: vault.remoteDir || '' }) : t('noStorage')),
            connected ? h(Pill, { key: 'p', tone: privacy.tone }, privacy.label) : null,
            connected ? h(LinkButton, { key: 'recheck', onClick: recheckPrivacy, disabled: busy }, t('recheckPrivacy')) : null,
            h('span', { key: 'spacer', className: 'dcc-grow' }),
            connected ? h(LinkButton, { key: 'edit', onClick: () => navigate('setup') }, t('editStorage')) : null,
          ]),
          pausedReason ? h('div', { key: 'paused', className: 'dcc-small dcc-muted', style: { marginTop: '8px' } }, pausedReason) : null,
        ]),

        // pending remote
        pendingRemote && lastSync.status === 'remote-pending' ? h('div', { key: 'pending', className: 'dcc-banner' }, [
          h(Icon, { key: 'i', name: 'warn', size: 16 }),
          h('div', { key: 'b', className: 'dcc-grow' }, [
            h('div', { key: 't', className: 'dcc-banner-title' }, t('remotePendingTitle')),
            h('div', { key: 'm', className: 'dcc-small' }, t('remotePendingBody')),
            h('div', { key: 'a', className: 'dcc-banner-actions' }, [
              h(Button, { key: 'apply', variant: 'primary', disabled: busy, onClick: applyRemote }, t('applyRemote')),
            ]),
          ]),
        ]) : null,

        // conflict
        conflict && lastSync.status === 'conflict' ? h('div', { key: 'conflict', className: 'dcc-banner' }, [
          h(Icon, { key: 'i', name: 'warn', size: 16 }),
          h('div', { key: 'b', className: 'dcc-grow' }, [
            h('div', { key: 't', className: 'dcc-banner-title' }, t('conflictTitle')),
            h('div', { key: 'm', className: 'dcc-small' }, conflict.remoteMissing ? t('conflictRemoteMissing') : t('conflictBody')),
            h('div', { key: 'a', className: 'dcc-banner-actions' }, [
              h(Button, { key: 'local', disabled: busy, onClick: () => resolve('local') }, t('keepLocal')),
              conflict.remoteMissing ? null : h(Button, { key: 'remote', variant: 'primary', disabled: busy, onClick: () => resolve('remote') }, t('useRemote')),
            ]),
          ]),
        ]) : null,

        // profile
        h('div', { key: 'profile-head' }, [
          h(SectionHead, {
            key: 'h',
            title: t('sectionProfile'),
            action: h(LinkButton, { key: 'a', onClick: () => navigate('mapping') }, t('manageMapping')),
          }),
        ]),
        h('section', { key: 'profile', className: 'dcc-card' }, [
          h('div', { key: 'row', className: 'dcc-row-top' }, [
            h('div', { key: 'i', className: 'dcc-icon-box' }, h(Icon, { name: 'globe', size: 16 })),
            h('div', { key: 'copy', className: 'dcc-stack dcc-grow' }, [
              h('div', { key: 'name', className: 'dcc-profile-name' }, data.profile.name),
              h('div', { key: 'sub', className: 'dcc-item-desc' }, t('currentProfile')),
            ]),
            h('div', { key: 'space', className: 'dcc-stack' }, [
              h('div', { key: 'l', className: 'dcc-label' }, t('syncSpace')),
              h('div', { key: 'v', className: 'dcc-value' }, cfg.mapping.spaceId),
            ]),
            h(Pill, { key: 'pill', tone: cfg.mapping.enabled ? 'success' : 'neutral' }, cfg.mapping.enabled ? t('mapped') : t('localOnly')),
            h(Toggle, {
              key: 'toggle',
              checked: cfg.mapping.enabled,
              disabled: busy,
              label: t('mappingEnabled'),
              onChange: (value) => update('save', { patch: { mapping: { enabled: value } } }),
            }),
          ]),
          h('div', { key: 'note', className: 'dcc-footer-note' }, [
            h(Icon, { key: 'i', name: 'info', size: 14 }),
            h('span', { key: 't' }, t('currentProfileNote')),
          ]),
        ]),

        // content
        h(SectionHead, {
          key: 'content-head',
          title: t('sectionContent'),
          action: h(LinkButton, { key: 'a', onClick: () => navigate('content') }, t('chooseContent')),
        }),
        h('section', { key: 'content', className: 'dcc-card' }, [
          h('div', { key: 'grid', className: 'dcc-grid' }, [
            h(ToggleItem, {
              key: 'profile',
              title: t('contentProfile'),
              desc: t('contentProfileDesc'),
              checked: cfg.content.profile,
              disabled: busy,
              onChange: (value) => update('save', { patch: { content: { profile: value } } }),
            }),
            h(ToggleItem, {
              key: 'skills',
              title: t('contentSkills'),
              desc: t('contentSkillsDesc'),
              checked: false,
              disabled: true,
              tag: t('previewTag'),
              onChange: () => {},
            }),
            h(ToggleItem, {
              key: 'instructions',
              title: t('contentInstructions'),
              desc: t('contentInstructionsDesc'),
              checked: false,
              disabled: true,
              tag: t('previewTag'),
              onChange: () => {},
            }),
            h(ToggleItem, {
              key: 'plugin-data',
              title: t('contentPluginData'),
              desc: t('contentPluginDataDesc'),
              checked: false,
              disabled: true,
              tag: t('previewTag'),
              onChange: () => {},
            }),
            h(ToggleItem, {
              key: 'credentials',
              title: t('contentCredentials'),
              desc: t('contentCredentialsDesc'),
              checked: false,
              disabled: true,
              tag: t('previewTag'),
              onChange: () => {},
            }),
          ]),
        ]),

        // automation
        h(SectionHead, {
          key: 'auto-head',
          title: t('sectionAuto'),
          action: h(LinkButton, { key: 'a', onClick: () => navigate('automation') }, t('autoSettings')),
        }),
        h('section', { key: 'auto', className: 'dcc-card' }, [
          h('div', { key: 'grid', className: 'dcc-grid' }, [
            h(ToggleItem, {
              key: 'startup',
              title: t('triggerStartup'),
              checked: cfg.triggers.startup,
              disabled: busy || !connected || !data.capabilities.triggers.startup,
              onChange: (value) => update('save', { patch: { triggers: { startup: value } } }),
            }),
            h(ToggleItem, {
              key: 'periodic',
              title: t('triggerPeriodic', { count: cfg.triggers.intervalMinutes }),
              checked: cfg.triggers.periodic,
              disabled: busy || !connected || !data.capabilities.triggers.periodic,
              onChange: (value) => update('save', { patch: { triggers: { periodic: value } } }),
            }),
            h(ToggleItem, {
              key: 'exit',
              title: t('triggerExit'),
              checked: false,
              disabled: true,
              tag: t('previewTag'),
              onChange: () => {},
            }),
            h(ToggleItem, {
              key: 'restart',
              title: t('triggerRestart'),
              checked: false,
              disabled: true,
              tag: t('previewTag'),
              onChange: () => {},
            }),
          ]),
          h('div', { key: 'note', className: 'dcc-footer-note' }, [
            h(Icon, { key: 'i', name: 'info', size: 14 }),
            h('span', { key: 't' }, connected ? t('triggerAutoNote') : t('triggersInactiveNote')),
          ]),
        ]),

        // activity + preview scope
        h(SectionHead, { key: 'activity-head', title: t('sectionActivity') }),
        h('section', { key: 'activity', className: 'dcc-card' }, [
          lastSync?.at ? h('div', { key: 'last', className: 'dcc-row' }, [
            h('span', { key: 'dot', className: `dcc-status-dot ${state.tone}` }),
            h('span', { key: 'label', className: 'dcc-small' }, actionLabel(t, lastSync) ?? state.label),
            h('span', { key: 'time', className: 'dcc-faint dcc-small' }, lastSyncText(t, lastSync, active)),
          ]) : h('div', { key: 'none', className: 'dcc-muted dcc-small' }, t('noActivity')),
          lastSync?.status === 'error' ? h('div', { key: 'err', className: 'dcc-small', style: { marginTop: '6px' } }, t(errorKey(lastSync.messageCode))) : null,
        ]),
      ])
    }

    function MappingView({ t, data, act, busy }) {
      const cfg = data.config
      const [space, setSpace] = useState(cfg.mapping.spaceId)
      useEffect(() => { setSpace(cfg.mapping.spaceId) }, [cfg.mapping.spaceId])
      const update = (value) => { void act('save', { patch: { mapping: { enabled: value } } }).catch(() => {}) }
      const save = () => { void act('save', { patch: { mapping: { spaceId: space.trim() } } }).catch(() => {}) }
      return h('div', null, [
        h('section', { key: 'map', className: 'dcc-card' }, [
          h('div', { key: 'profile', className: 'dcc-row-top' }, [
            h('div', { key: 'i', className: 'dcc-icon-box' }, h(Icon, { name: 'globe', size: 16 })),
            h('div', { key: 'copy', className: 'dcc-stack dcc-grow' }, [
              h('div', { key: 'name', className: 'dcc-profile-name' }, data.profile.name),
              h('div', { key: 'sub', className: 'dcc-item-desc' }, t('currentProfile')),
            ]),
            h(Toggle, {
              key: 'toggle',
              checked: cfg.mapping.enabled,
              disabled: busy,
              label: t('mappingEnabled'),
              onChange: update,
            }),
          ]),
          h('div', { key: 'divider', className: 'dcc-divider' }),
          h('form', { key: 'form', onSubmit: (event) => { event.preventDefault(); save() } }, [
            h(Field, { key: 'space', label: t('spaceName') }, h('input', {
              className: 'dcc-input',
              value: space,
              onChange: (event) => setSpace(event.target.value),
              spellCheck: false,
              autoCapitalize: 'off',
              autoCorrect: 'off',
              disabled: busy,
              'aria-label': t('spaceName'),
            })),
            h('div', { key: 'help', className: 'dcc-footer-note' }, [
              h(Icon, { key: 'i', name: 'info', size: 14 }),
              h('span', { key: 't' }, t('mappingSpaceHelp')),
            ]),
            h('div', { key: 'actions', className: 'dcc-form-actions' }, [
              h(Button, { key: 'save', type: 'submit', variant: 'primary', busy, disabled: busy || space.trim() === '' }, t('saveMapping')),
            ]),
          ]),
        ]),
        h(SectionHead, { key: 'scope-head', title: t('mappingScopeTitle') }),
        h('section', { key: 'scope', className: 'dcc-card' }, [
          h('div', { key: 'b1', className: 'dcc-row-top' }, [
            h(Icon, { key: 'i', name: 'info', size: 16 }),
            h('span', { key: 't', className: 'dcc-small' }, t('mappingScopeBody1')),
          ]),
          h('div', { key: 'b2', className: 'dcc-small', style: { marginTop: '8px' } }, t('mappingScopeBody2')),
          h('div', { key: 'b3', className: 'dcc-small', style: { marginTop: '4px' } }, t('mappingScopeBody3')),
          h(PreviewNote, { key: 'note', t }, t('mappingPreviewNote')),
        ]),
      ])
    }

    function ContentView({ t, data, act, busy, active }) {
      const cfg = data.config
      const updateProfile = (value) => { void act('save', { patch: { content: { profile: value } } }).catch(() => {}) }
      const privacy = privacyInfo(t, cfg.vault.privacy, cfg.vault.privacyCheckedAt, active)
      return h('div', null, [
        h('section', { key: 'content', className: 'dcc-card' }, [
          h(ToggleItem, {
            key: 'profile',
            title: t('contentProfile'),
            desc: t('contentProfileDesc'),
            checked: cfg.content.profile,
            disabled: busy,
            onChange: updateProfile,
          }),
          h('div', { key: 'd1', className: 'dcc-divider' }),
          h(ToggleItem, { key: 'skills', title: t('contentSkills'), desc: t('contentSkillsDesc'), checked: false, disabled: true, tag: t('previewTag'), onChange: () => {} }),
          h(ToggleItem, { key: 'instructions', title: t('contentInstructions'), desc: t('contentInstructionsDesc'), checked: false, disabled: true, tag: t('previewTag'), onChange: () => {} }),
          h(ToggleItem, { key: 'plugin-data', title: t('contentPluginData'), desc: t('contentPluginDataDesc'), checked: false, disabled: true, tag: t('previewTag'), onChange: () => {} }),
          h('div', { key: 'd2', className: 'dcc-divider' }),
          h(ToggleItem, { key: 'credentials', title: t('contentCredentials'), desc: t('contentCredentialsDesc'), checked: false, disabled: true, tag: t('previewTag'), onChange: () => {} }),
          h('div', { key: 'privacy', className: `dcc-privacy-row ${privacy.cls}` }, [
            h(Icon, { key: 'i', name: privacy.icon, size: 15 }),
            h('div', { key: 'copy', className: 'dcc-stack' }, [
              h('span', { key: 'l', className: 'dcc-mono', style: { fontSize: '10.8px' } }, privacy.label),
              h('span', { key: 'n', className: 'dcc-small dcc-muted' }, t('privacyGateNote')),
            ]),
          ]),
          h('div', { key: 'tags', className: 'dcc-row', style: { marginTop: '10px', flexWrap: 'wrap' } }, [
            h(Pill, { key: 'a', tone: 'warn' }, t('credentialsNotEncrypted')),
            h(Pill, { key: 'b', tone: 'neutral' }, t('credentialsPrivateOnly')),
          ]),
        ]),
        h(PreviewNote, { key: 'note', t }, t('contentPreviewNote')),
      ])
    }

    function AutomationView({ t, data, act, busy }) {
      const cfg = data.config
      const caps = data.capabilities
      const updateTrigger = (name, value) => { void act('save', { patch: { triggers: { [name]: value } } }).catch(() => {}) }
      const updateInterval = (value) => { void act('save', { patch: { triggers: { intervalMinutes: Number(value) } } }).catch(() => {}) }
      const intervals = [5, 15, 30, 60]
      if (!intervals.includes(cfg.triggers.intervalMinutes)) intervals.unshift(cfg.triggers.intervalMinutes)
      return h('div', null, [
        h(SectionHead, { key: 'triggers-head', title: t('triggersTitle') }),
        h('section', { key: 'triggers', className: 'dcc-card' }, [
          h(ToggleItem, {
            key: 'startup',
            title: t('triggerStartup'),
            checked: cfg.triggers.startup,
            disabled: busy || !cfg.vault.connected || !caps.triggers.startup,
            onChange: (value) => updateTrigger('startup', value),
          }),
          h(ToggleItem, {
            key: 'periodic',
            title: t('triggerPeriodic', { count: cfg.triggers.intervalMinutes }),
            checked: cfg.triggers.periodic,
            disabled: busy || !cfg.vault.connected || !caps.triggers.periodic,
            onChange: (value) => updateTrigger('periodic', value),
          }),
          h('div', { key: 'interval', className: 'dcc-row', style: { margin: '2px 0 4px 0' } }, [
            h('span', { key: 'l', className: 'dcc-small dcc-muted' }, t('triggersTitle')),
            h('select', {
              key: 's',
              className: 'dcc-input',
              style: { width: '150px', height: '30px', marginLeft: 'auto' },
              value: cfg.triggers.intervalMinutes,
              onChange: (event) => updateInterval(event.target.value),
              disabled: busy || !cfg.vault.connected || !cfg.triggers.periodic || !caps.triggers.periodic,
              'aria-label': t('intervalLabel'),
            }, intervals.map(value => h('option', { key: value, value }, t('intervalOption', { count: value })))),
          ]),
          h(ToggleItem, { key: 'exit', title: t('triggerExit'), checked: false, disabled: true, tag: t('previewTag'), onChange: () => {} }),
          h(ToggleItem, { key: 'restart', title: t('triggerRestart'), checked: false, disabled: true, tag: t('previewTag'), onChange: () => {} }),
          h('div', { key: 'note', className: 'dcc-footer-note' }, [
            h(Icon, { key: 'i', name: 'info', size: 14 }),
            h('span', { key: 't' }, cfg.vault.connected ? t('startPeriodicNote') : t('triggersInactiveNote')),
          ]),
        ]),
        h(SectionHead, { key: 'conflict-head', title: t('conflictHandling') }),
        h('section', { key: 'conflict', className: 'dcc-card' }, [
          h('div', { key: 'choices', className: 'dcc-choice-grid' }, [
            h('button', {
              key: 'ask', type: 'button', className: 'dcc-choice selected', 'aria-pressed': 'true', disabled: true,
            }, [
              h('span', { key: 't', className: 'dcc-choice-title' }, t('conflictAsk')),
              h('span', { key: 'd', className: 'dcc-choice-desc' }, t('conflictPreviewNote')),
            ]),
            h('button', { key: 'local', type: 'button', className: 'dcc-choice', disabled: true }, [
              h('span', { key: 't', className: 'dcc-choice-title' }, t('conflictPreferLocal')),
              h('span', { key: 'p', className: 'dcc-pill neutral' }, t('previewTag')),
            ]),
            h('button', { key: 'remote', type: 'button', className: 'dcc-choice', disabled: true }, [
              h('span', { key: 't', className: 'dcc-choice-title' }, t('conflictPreferRemote')),
              h('span', { key: 'p', className: 'dcc-pill neutral' }, t('previewTag')),
            ]),
          ]),
        ]),
        h(SectionHead, { key: 'apply-head', title: t('autoApplyTitle') }),
        h('section', { key: 'apply', className: 'dcc-card' }, [
          h(ToggleItem, { key: 'online', title: t('autoApplyOnline'), desc: t('autoApplyOnlineDesc'), checked: false, disabled: true, tag: t('previewTag'), onChange: () => {} }),
          h(ToggleItem, { key: 'install', title: t('autoApplyInstall'), desc: t('autoApplyInstallDesc'), checked: false, disabled: true, tag: t('previewTag'), onChange: () => {} }),
          h(ToggleItem, { key: 'restart', title: t('autoApplyRestart'), desc: t('autoApplyRestartDesc'), checked: false, disabled: true, tag: t('previewTag'), onChange: () => {} }),
          h('div', { key: 'note', className: 'dcc-footer-note' }, [
            h(Icon, { key: 'i', name: 'info', size: 14 }),
            h('span', { key: 't' }, t('autoApplyPreviewNote')),
          ]),
        ]),
        h(SectionHead, { key: 'safety-head', title: t('safetyTitle') }),
        h('section', { key: 'safety', className: 'dcc-card' }, [
          h('div', { key: 'body', className: 'dcc-small' }, t('safetyBody')),
          h('div', { key: 'note', className: 'dcc-footer-note' }, [
            h(Icon, { key: 'i', name: 'shield', size: 14 }),
            h('span', { key: 't' }, t('safetyPreviewNote')),
          ]),
        ]),
      ])
    }

    function SetupView({ t, data, act, run, busy, navigate, active }) {
      const cfg = data.config
      const vault = cfg.vault
      const [url, setUrl] = useState(vault.url || '')
      const [username, setUsername] = useState(vault.username || '')
      const [password, setPassword] = useState('')
      const [remoteDir, setRemoteDir] = useState(vault.remoteDir || 'personal')
      const [testing, setTesting] = useState(false)
      const [testResult, setTestResult] = useState(null)
      const savedPrivacy = privacyInfo(t, vault.privacy, vault.privacyCheckedAt, active)
      const testedPrivacy = testResult?.ok ? privacyInfo(t, testResult.privacy, null, active, true) : null
      const canSubmit = url.trim() !== '' && !busy && !testing
      const savedUrl = (vault.url || '').trim().replace(/\/+$/, '')
      const nextUrl = url.trim().replace(/\/+$/, '')
      const targetChanged = vault.connected === true
        && (savedUrl !== nextUrl || (vault.username || '') !== username || (vault.remoteDir || '') !== remoteDir.trim())
      const ask = (message) => typeof window === 'undefined' || window.confirm(message)

      const edit = (setter, value) => {
        setter(value)
        setTestResult(null)
      }
      const values = () => ({
        backend: 'webdav',
        url: url.trim(),
        username,
        remoteDir: remoteDir.trim(),
        ...(password !== '' ? { password } : {}),
      })
      const test = async () => {
        setTesting(true)
        setTestResult(null)
        try {
          const result = await run('test-connection', values())
          setTestResult({ ok: true, privacy: result.privacy })
        } catch (error) {
          setTestResult({ ok: false, error })
        } finally {
          setTesting(false)
        }
      }
      const connect = async () => {
        if (targetChanged && !ask(t('confirmReplaceStorage'))) return
        try {
          await act('connect', values())
          setPassword('')
          navigate('overview')
        } catch {
          // act() already exposes the failure in the page banner.
        }
      }
      const disconnect = () => {
        if (!ask(t('confirmDisconnect'))) return
        void act('disconnect', {}).catch(() => {})
      }
      const backend = (key, title, desc, available) => available
        ? h('div', {
          key, className: 'dcc-backend selected', role: 'radio', 'aria-checked': 'true', 'aria-disabled': 'true',
        }, [
          h('span', { key: 'name', className: 'dcc-backend-name' }, title),
          h('span', { key: 'desc', className: 'dcc-backend-desc' }, desc),
        ])
        : h('button', { key, type: 'button', className: 'dcc-backend', disabled: true }, [
          h('span', { key: 'name', className: 'dcc-backend-name' }, title),
          h('span', { key: 'desc', className: 'dcc-backend-desc' }, desc),
          h('span', { key: 'tag', className: 'dcc-pill neutral', style: { marginTop: '4px' } }, t('comingNext')),
        ])

      return h('div', null, [
        h('section', { key: 'backends', className: 'dcc-card' }, [
          h('div', { key: 'title', className: 'dcc-card-title', style: { marginBottom: '10px' } }, t('storageType')),
          h('div', { key: 'grid', className: 'dcc-backend-grid', role: 'radiogroup', 'aria-label': t('storageType') }, [
            backend('webdav', t('webdav'), t('webdavDesc'), true),
            backend('git', t('git'), t('gitDesc'), false),
            backend('s3', t('s3'), t('s3Desc'), false),
            backend('gist', t('gist'), t('gistDesc'), false),
          ]),
          h('form', { key: 'form', onSubmit: (event) => { event.preventDefault(); if (canSubmit) void connect() } }, [
            h(Field, { key: 'url', label: t('url') }, h('input', {
              className: 'dcc-input', value: url, onChange: (event) => edit(setUrl, event.target.value), placeholder: 'https://dav.example.com/dsh',
              spellCheck: false, autoCapitalize: 'off', autoCorrect: 'off', disabled: busy || testing, 'aria-label': t('url'),
            })),
            h('div', { key: 'row', className: 'dcc-form-grid', style: { marginTop: '10px' } }, [
              h(Field, { key: 'user', label: t('username') }, h('input', {
                className: 'dcc-input', value: username, onChange: (event) => edit(setUsername, event.target.value), autoComplete: 'username',
                disabled: busy || testing, 'aria-label': t('username'),
              })),
              h(Field, { key: 'pass', label: t('password') }, h('input', {
                className: 'dcc-input', type: 'password', value: password, onChange: (event) => edit(setPassword, event.target.value),
                placeholder: data.passwordConfigured ? t('passwordStored') : '', autoComplete: 'current-password',
                disabled: busy || testing, 'aria-label': t('password'),
              })),
            ]),
            h('div', { key: 'dir-row', style: { marginTop: '10px' } }, h(Field, { label: t('remoteDir') }, h('input', {
              className: 'dcc-input dcc-mono', value: remoteDir, onChange: (event) => edit(setRemoteDir, event.target.value), spellCheck: false,
              autoCapitalize: 'off', autoCorrect: 'off', disabled: busy || testing, 'aria-label': t('remoteDir'),
            }))),
            h('div', { key: 'dir-help', className: 'dcc-footer-note', style: { marginTop: '8px' } }, [
              h(Icon, { key: 'i', name: 'info', size: 14 }),
              h('span', { key: 't' }, t('remoteDirHelp')),
            ]),
            h('div', { key: 'actions', className: 'dcc-form-actions' }, [
              h(Button, { key: 'test', disabled: !canSubmit, busy: testing, onClick: () => { void test() } }, testing ? t('testing') : t('testConnection')),
              h(Button, { key: 'connect', type: 'submit', variant: 'primary', disabled: !canSubmit || busy, busy: busy || testing }, t('connectAndSave')),
              vault.connected ? h(Button, { key: 'disconnect', disabled: busy, onClick: disconnect }, t('disconnect')) : null,
            ]),
          ]),
          testResult?.ok ? h('div', { key: 'test-ok', className: `dcc-privacy-row ${testedPrivacy.cls}`, role: 'status', 'aria-live': 'polite', style: { marginTop: '10px' } }, [
            h(Icon, { key: 'i', name: 'shield', size: 15 }),
            h('div', { key: 'copy', className: 'dcc-stack' }, [
              h('span', { key: 'l', className: 'dcc-small' }, t('testSuccess')),
              h('span', { key: 'p', className: 'dcc-small dcc-muted' }, testedPrivacy.label),
            ]),
          ]) : null,
          testResult && !testResult.ok ? h('div', { key: 'test-fail', className: 'dcc-banner error', role: 'alert', style: { marginTop: '10px' } }, [
            h(Icon, { key: 'i', name: 'warn', size: 16 }),
            h('div', { key: 'b', className: 'dcc-grow' }, [
              h('div', { key: 't', className: 'dcc-banner-title' }, t('testConnectionFailed')),
              h('div', { key: 'm', className: 'dcc-small' }, t(errorKey(testResult.error?.code))),
              testResult.error?.message ? h('details', { key: 'd', className: 'dcc-details' }, [
                h('summary', { key: 's' }, t('details')),
                h('code', { key: 'c' }, testResult.error.message),
              ]) : null,
            ]),
          ]) : null,
          vault.connected && !testResult ? h('div', { key: 'current-privacy', className: `dcc-privacy-row ${savedPrivacy.cls}`, style: { marginTop: '10px' } }, [
            h(Icon, { key: 'i', name: 'shield', size: 15 }),
            h('div', { key: 'copy', className: 'dcc-stack' }, [
              h('span', { key: 'l', className: 'dcc-small' }, savedPrivacy.label),
              h('span', { key: 'p', className: 'dcc-small dcc-muted' }, t('privacyGateNote')),
            ]),
          ]) : null,
        ]),
        h('section', { key: 'security', className: 'dcc-card' }, [
          h('div', { key: 'row', className: 'dcc-row-top' }, [
            h('div', { key: 'i', className: 'dcc-icon-box' }, h(Icon, { name: 'shield', size: 16 })),
            h('div', { key: 'copy', className: 'dcc-stack' }, [
              h('div', { key: 't', className: 'dcc-card-title' }, t('connectSecurityTitle')),
              h('div', { key: 'l1', className: 'dcc-small dcc-muted' }, t('connectSecurityLine1')),
              h('div', { key: 'l2', className: 'dcc-small dcc-muted' }, t('connectSecurityLine2')),
            ]),
          ]),
        ]),
        h(PreviewNote, { key: 'note', t }, t('setupPreviewNote')),
      ])
    }

    function ConfigPage(props) {
      const t = props.t ?? props.fallbackT ?? ((key) => key)
      const run = props.run
      const getLocale = props.getLocale
      const [data, setData] = useState(null)
      const [loading, setLoading] = useState(true)
      const [loadError, setLoadError] = useState(null)
      const [busy, setBusy] = useState(false)
      const [actionError, setActionError] = useState(null)
      const [view, setView] = useState('overview')
      const runRef = useRef(run)
      const headingRef = useRef(null)
      const firstView = useRef(true)
      runRef.current = run

      const active = getLocale?.() ?? 'en'

      const loadState = useCallback(async (silent = false) => {
        if (!silent) setLoading(true)
        try {
          const next = await run('state', {})
          setData(next)
          setLoadError(null)
        } catch (error) {
          if (!silent) setLoadError(error)
        } finally {
          if (!silent) setLoading(false)
        }
      }, [run])

      useEffect(() => {
        let live = true
        setLoading(true)
        run('state', {}).then(next => {
          if (!live) return
          setData(next)
          setLoadError(null)
          setLoading(false)
        }).catch(error => {
          if (!live) return
          setLoadError(error)
          setLoading(false)
        })
        return () => { live = false }
      }, [run])

      useEffect(() => {
        const id = setInterval(() => {
          runRef.current('state', {}).then(next => {
            if (next && next.config) setData(next)
          }).catch(() => {})
        }, 10000)
        return () => clearInterval(id)
      }, [])

      const act = useCallback(async (endpoint, payload) => {
        setBusy(true)
        setActionError(null)
        try {
          const next = await run(endpoint, payload ?? {})
          if (next && next.config) setData(next)
          return next
        } catch (error) {
          setActionError({ key: errorKey(error?.code), message: error?.message ?? '' })
          try {
            const fresh = await run('state', {})
            if (fresh && fresh.config) setData(fresh)
          } catch {}
          throw error
        } finally {
          setBusy(false)
        }
      }, [run])

      const navigate = useCallback((next) => {
        setActionError(null)
        setView(next)
      }, [])

      useEffect(() => {
        if (firstView.current) {
          firstView.current = false
          return
        }
        headingRef.current?.focus()
      }, [view])

      const meta = {
        overview: { title: t('title'), subtitle: t('subtitle') },
        mapping: { title: t('mappingTitle'), subtitle: t('mappingSubtitle') },
        content: { title: t('contentTitle'), subtitle: t('contentSubtitle') },
        automation: { title: t('automationTitle'), subtitle: t('automationSubtitle') },
        setup: { title: t('setupTitle'), subtitle: t('setupSubtitle') },
      }[view] ?? { title: t('title'), subtitle: t('subtitle') }

      if (loading && !data) {
        return h('div', { className: 'dcc-root' }, [
          h('style', { key: 'style' }, CSS),
          h('div', { key: 'loading', className: 'dcc-loading', role: 'status' }, [h('span', { key: 's', className: 'dcc-spinner' }), t('loading')]),
        ])
      }

      if (loadError && !data) {
        return h('div', { className: 'dcc-root' }, [
          h('style', { key: 'style' }, CSS),
          h('div', { key: 'error' }, [
            h('div', { key: 'head', className: 'dcc-head' }, [
              h('div', { key: 'row', className: 'dcc-head-row' }, [
                h('div', { key: 'copy' }, [h('h2', { key: 't' }, t('title'))]),
                h(Pill, { key: 'p', tone: 'info' }, t('previewBadge')),
              ]),
            ]),
            h(ErrorBanner, { key: 'banner', t, error: { key: errorKey(loadError.code), message: loadError.message } }),
            h('div', { key: 'actions', className: 'dcc-form-actions' }, [
              h(Button, { key: 'retry', variant: 'primary', onClick: () => { void loadState(false) } }, t('retry')),
            ]),
          ]),
        ])
      }

      return h('div', { className: 'dcc-root' }, [
        h('style', { key: 'style' }, CSS),
        h('div', { key: 'head', className: 'dcc-head' }, [
          view !== 'overview' ? h('button', { key: 'back', type: 'button', className: 'dcc-back', onClick: () => navigate('overview') }, [
            h(Icon, { key: 'i', name: 'back', size: 13 }),
            t('back'),
          ]) : null,
          h('div', { key: 'row', className: 'dcc-head-row' }, [
            h('div', { key: 'copy' }, [h('h2', { key: 't', ref: headingRef, tabIndex: -1 }, meta.title), h('p', { key: 's' }, meta.subtitle)]),
            h(Pill, { key: 'p', tone: 'info' }, t('previewBadge')),
          ]),
        ]),
        actionError ? h('div', { key: 'err', className: 'dcc-toast' }, h(ErrorBanner, { t, error: actionError })) : null,
        view === 'overview' ? h(OverviewView, { key: 'overview', t, data, navigate, act, busy, active }) : null,
        view === 'mapping' ? h(MappingView, { key: 'mapping', t, data, act, busy }) : null,
        view === 'content' ? h(ContentView, { key: 'content', t, data, act, busy, active }) : null,
        view === 'automation' ? h(AutomationView, { key: 'automation', t, data, act, busy }) : null,
        view === 'setup' ? h(SetupView, { key: 'setup', t, data, act, run, busy, navigate, active }) : null,
      ])
    }

    return {
      inject: ['slots', 'locale', 'connection'],
      apply(ctx) {
        const fallbackT = ctx.locale.bind(NS)
        const getLocale = () => ctx.locale.getSnapshot().active
        const rpcCall = async (endpoint, payload) => {
          const result = await ctx.connection.rpc.call('/dsh-config-cloud', endpoint, payload ?? {})
          if (!result.ok) {
            const error = new Error(result.error?.message ?? 'RPC failed')
            error.code = result.error?.code
            error.details = result.error?.details
            throw error
          }
          return result.value
        }

        ctx.effect(() => ctx.locale.register(NS, MESSAGES), 'dsh-config-cloud: locale dictionaries')

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'dsh-config-cloud',
          order: 60,
          label: () => fallbackT('nav'),
          locale: NS,
          inject: () => ({ run: rpcCall, getLocale, fallbackT }),
        }, ConfigPage))

        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon',
          id: 'dsh-config-cloud',
          order: 60,
          label: () => fallbackT('nav'),
        }, SettingsIcon))
      },
    }
  },
})
