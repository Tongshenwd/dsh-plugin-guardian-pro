# dsh-plugin-guardian-pro

DeepSeek Harness（DSH）的插件治理中间件。源码仓库：<https://github.com/Tongshenwd/dsh-plugin-guardian-pro>，npm 包名：`dsh-plugin-guardian-pro`。用于在官方插件市场缺位期间提供：

1. **可信 registry 索引**：从一个或多个静态 JSON 地址拉取插件兼容性清单，内存缓存，定时刷新。
2. **安装前诊断工具 `plugin_doctor`**：在安装前检查包结构、DSH 依赖、registry 版本范围和可选签名指纹。
3. **Web UI 健康面板**：展示当前 profile 的插件、registry 兼容状态、最后校验时间和可能的更新。
4. **打赏入口（纯展示、零经手）**：优先嵌入 `dsh-tip-jar` 的 `TipJarEmbed`；未安装、未启用或尚未登记本插件时，降级为读取 `/plugin-guardian/support` 的静态入口。

> `dsh-plugin-guardian-pro` 不会安装、更新或卸载插件，也不代收、不托管、不处理任何支付。

---

## 功能与边界

### 1. 可信 registry 索引

- 配置项 `registryUrls` 为空时，插件正常启动，面板显示“未配置 registry”。
- 启动时异步拉取所有 URL；每个请求都有超时；单个来源失败只影响该来源，不会让插件加载失败。
- 成功条目保存在**内存**中（不写入磁盘），按 `refreshIntervalMs` 定时刷新。
- 拉取失败、HTTP 非 2xx、JSON 非法、超时、部分条目无效时，都会降级为可解释的空态，而不是抛错。
- 只接受 `http://` / `https://` 的 registry URL。

Registry 文件格式（数组，或 `{ "entries": [...] }`，也兼容 `packages` / `plugins` 字段）：

```json
{
  "schemaVersion": 1,
  "entries": [
    {
      "packageName": "dsh-example-plugin",
      "versionRange": ">=0.1.2-rc.1 <0.2.0",
      "dshBundleValid": true,
      "hasDshDependency": true,
      "signatureFingerprint": "sha256-optional-fingerprint",
      "lastVerifiedAt": "2026-01-01T00:00:00.000Z"
    }
  ]
}
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `packageName` | 是 | npm 包名 |
| `versionRange` | 是 | semver 范围，支持 prerelease；使用 `semver.satisfies(..., { includePrerelease: true })` |
| `dshBundleValid` | 是 | 布尔值；registry 维护方是否确认含有合法 `dsh.bundle` |
| `hasDshDependency` | 是 | 布尔值；是否声明了 DSH 相关依赖 |
| `signatureFingerprint` | 否 | 可选字符串；用于与包内暴露的指纹做**相等比较** |
| `lastVerifiedAt` | 是 | ISO 时间戳；必须可解析 |

格式不正确的条目会被跳过并在来源状态中给出 warning，不会影响同文件里的其他条目。

### 2. 安装前诊断：`plugin_doctor`

工具由 Host 侧 `ctx.tools.register` 注册，工具名 **`plugin_doctor`**。不会执行 npm install，不会修改目标包，只会读取信息并返回结构化结果。

调用方式（由模型或用户触发）：

```json
{ "packageName": "dsh-example-plugin" }
```

```json
{ "path": "D:/path/to/plugin", "version": "0.1.2" }
```

也可以传 `package.json` 文件路径；相对路径按当前会话工作目录解析。`packageName` 与 `path` 二选一；`version` 只用于 `packageName` 模式，可以是具体版本或 semver 范围。省略 `version` 时，优先使用当前 profile 已安装的版本，否则读取 npm registry 的 `latest`。

返回：

```json
{
  "passed": true,
  "packageName": "dsh-example-plugin",
  "version": "0.1.2",
  "source": "local-path",
  "summary": "通过（4/5 项通过，1 项未检查）",
  "checks": [
    { "id": "target", "title": "目标解析", "status": "pass", "passed": true, "reason": "..." },
    { "id": "dsh_bundle", "title": "dsh.bundle 声明", "status": "pass", "passed": true, "reason": "..." },
    { "id": "dsh_dependency", "title": "DSH 相关依赖", "status": "pass", "passed": true, "reason": "..." },
    { "id": "registry_compatibility", "title": "registry 版本兼容范围", "status": "skip", "passed": false, "reason": "registry 未配置，未进行版本范围检查" },
    { "id": "signature_fingerprint", "title": "签名指纹比对", "status": "skip", "passed": false, "reason": "registry 条目没有提供 signatureFingerprint" }
  ],
  "registry": {
    "configured": false,
    "matched": false,
    "range": null,
    "lastVerifiedAt": null
  }
}
```

检查规则：

- **`target`**：解析本地路径、当前 profile 已安装包或 npm manifest。无法解析时直接返回失败。
- **`dsh_bundle`**：接受 `dsh.bundle` 为非空字符串，或包含非空 `patch`（字符串/字符串数组）的对象；本地包还会校验 patch 文件存在且不逃逸出包目录。
- **`dsh_dependency`**：在 `dependencies`、`peerDependencies`、`optionalDependencies` 中查找 `@deepseek-ai/*`、`dsh-*`、`deepseek-harness-*`。`devDependencies` 不计入。
- **`registry_compatibility`**：registry 未配置、来源全部失败或没有该包条目时标记为“未检查”；只有匹配到条目且能确定版本时才判断范围。
- **`signature_fingerprint`**：按 `signatureFingerprint`、`fingerprint`、`dsh.signatureFingerprint`、`dsh.fingerprint`、`dsh.bundle.signatureFingerprint`、`dist.integrity`、`dsh.dist.integrity` 的顺序读取目标包指纹，并与 registry 值做**字符串相等**比较。这只是完整性/指纹一致性检查，**不是密码学签名验证**，registry 自身仍是信任根。

`passed` 只由 `fail` 项决定；`skip` 不算失败，但会在 `summary` 中显示为未检查。

### 3. Web UI 健康面板

在 DSH 0.1.6-alpha.2 到 0.3.0-rc.4 中，`ConversationNodeDefinition` 都是**事件驱动的会话业务节点状态机**（通过会话事件和 `conversation.chat.node` 渲染），不是常驻的 profile 级仪表盘。若把它用于健康面板，需要伪造会话事件并污染会话记录。按照需求中“API 与预期不一致时优先保证面板可渲染”的降级要求，本插件改用官方稳定座位：

- 右侧栏 tab：**插件健康**（`sidebar.right.pane.tab`，tab id `dsh-plugin-guardian-pro/health`）
- 会话标题栏入口：**插件健康**按钮（`conversation.session.header.utilities`）

面板数据来自 Host 侧只读 JSON 路由 `GET /plugin-guardian/state`；手动刷新调用 `POST /plugin-guardian/state/refresh`；打赏配置来自 `GET /plugin-guardian/support`。客户端每 15 秒轮询健康数据、每 30 秒轮询打赏配置。

这三个路由在进入业务逻辑前都会调用 DSH 的 `connection.requestRejection(request)` 访问策略：被拒绝时返回策略给出的状态码（默认 403），策略自身异常时返回 503；如果当前 DSH 版本没有提供该服务，则按旧版行为放行。这样才能避免 `webServer` 的 exact 路由绕过 Host 的常规访问围栏。

面板展示：

- 当前 profile 的插件（来自 `dsh.profile.bundles`；不展示 `@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`、`@deepseek-ai/dsh` 这三个核心 bundle）；
- 每个插件的 `compatible` / `incompatible` / `unknown` 状态及原因；
- registry 匹配范围、最后校验时间（`lastVerifiedAt`）；
- 当前版本不满足已登记 `versionRange` 时标记“可能有更新”；
- registry 未配置、拉取中、拉取失败、部分失败、无条目、无已加载插件、未找到 profile 等空态；
- 页面底部“支持作者”区域。

**兼容状态计算**：

- 无匹配条目、无法确定版本、版本不是合法 semver 或范围无法解析 → `unknown`；
- 当前版本不在 registry 范围内，或 registry 标记 `dshBundleValid=false` / `hasDshDependency=false` → `incompatible`；
- 版本在范围内且 registry 两项标记均为 true → `compatible`；
- `updateAvailable` 仅在“存在 registry 范围且当前版本不满足”时为 true。

**profile 列表读取顺序**：

1. `ctx.get('profileContext')` 提供的 `{ name, dir }`（首选）；
2. 环境变量 `DSH_PROFILE_DIR` / `DSH_PROFILE`；
3. 读取 `$DSH_HOME/profiles/<name>/package.json` 的 `dsh.profile.bundles`；缺少该字段时退回 `dependencies`；
4. 仍不可用时读取同目录 `cordis.patch.yml` 近似提取 `name`（**降级路径**，可能不完整，代码中已注释）并只保留能解析到 `node_modules` 的包；
5. 如果 profile 目录也不存在，展示空态。

各插件版本和 `dsh.bundle` 事实从 `<profile>/node_modules/<pkg>/package.json` 读取；读不到 manifest 时仍会列出包名，但标记 `source: "name-only"`，版本与结构检查视为未知。

### 4. 打赏入口：零经手

面板底部的“支持作者”优先使用 `dsh-tip-jar` 的 `TipJarEmbed`：

- 构建时从 `dsh-tip-jar/embed` 导入并打进本插件自己的客户端 bundle，**不在运行时**依赖 `dsh-tip-jar/client`；
- 运行时同时探测 `tipJar` 远程命名空间，并调用 `service.listSponsors({})` 检查本插件和贡献者条目是否真的登记在 `dsh-tip-jar` 的注册表中；只有登记存在才交给 `TipJarEmbed`，避免它显示“未登记”而掩盖本插件自己的静态入口；
- 未安装/未启用 `dsh-tip-jar`、命名空间不存在、注册表中没有本插件、或不满足 `TipJarEmbed` 资格时，降级为静态打赏入口；
- 静态入口的数据优先来自 Host 路由 `GET /plugin-guardian/support`，该路由每次按以下顺序读取当前磁盘上的候选文件：环境变量 `DSH_GUARDIAN_SPONSORS` → 插件目录旁边的 `sponsors.json`（`link:` 安装时就是工作区根目录）→ 当前进程工作目录的 `sponsors.json` → 插件包内副本。这样修改工作区 `sponsors.json` 无需重建客户端即可生效；
- 这些候选文件都读取失败或没有本插件条目时，界面显示可读的错误/空态，仍然不会白屏；构建时打包的 `sponsors.json` 仅作为 Host 路由不可达时的最后快照；
- `TipJarEmbed` 渲染异常由 React ErrorBoundary 捕获，打印 `[dsh-plugin-guardian-pro] TipJarEmbed 渲染失败，已降级为静态打赏入口: ...` 并显示静态入口；
- 静态兜底同样只渲染链接、二维码、USDC 地址或订阅入口，不发起支付。

**技术边界（请勿误解）**：

- `dsh-tip-jar` 和本插件**全程不碰钱**；
- 不代收、不托管、不结算、不处理支付、不保存支付凭据，也不抽成；
- 只做打赏入口展示：链接直接指向爱发电/GitHub Sponsors 等平台，二维码指向作者自己的收款码图片；
- 所有打赏均自愿，不设置付费墙（`ethics.voluntary=true`、`ethics.paidWall=false`）。

`sponsors.json` 示例：

```json
{
  "schemaVersion": 1,
  "contributors": [
    {
      "id": "dsh-plugin-guardian-pro",
      "alias": "DSH Plugin Guardian Pro 作者",
      "verified": false,
      "bio": "DSH Plugin Guardian Pro 的开源维护者。",
      "ethics": { "voluntary": true, "paidWall": false },
      "tips": {
        "fiat": [
          { "label": "爱发电", "url": "https://afdian.com/a/dshguardian" }
        ],
        "qrCodes": [],
        "subscriptions": []
      },
      "subscriptions": []
    }
  ],
  "plugins": [
    {
      "pluginId": "dsh-plugin-guardian-pro",
      "name": "DSH Plugin Guardian Pro",
      "contributorId": "dsh-plugin-guardian-pro"
    }
  ]
}
```

注意：

- 仓库里已经填入作者的爱发电主页（`fiat` 非空），`qrCodes` 当前为**空数组**；不包含占位链接或收款码。你仍可按需填写更多真实渠道：
  - `fiat`: `[{ "label": "爱发电", "url": "https://afdian.com/a/<你的账号>" }]`（必须是 `http://` 或 `https://`）；
  - `qrCodes`: `[{ "label": "微信", "image": "https://..." }]`（`image` 应为可访问的图片 URL；本插件当前不托管本地文件路径）；
  - `usdc`: 可选；填写时必须是不带 `0x` 以外字符的 40 位 `0x` 开头 EVM 地址，不需要时**省略该字段**，不要写空字符串；
  - `subscriptions`: 与 `fiat` 相同结构的订阅入口数组，可放在 `tips.subscriptions` 或贡献者顶层 `subscriptions`，两处都会读取并去重。
- 真实渠道请只写在你自己的文件里，并自行核实链接、收款码和 USDC 地址。`dsh-plugin-guardian-pro` 和 `dsh-tip-jar` 都只展示这些渠道，不代收、不托管、不处理支付。
- `dsh-tip-jar` bundle 自带的默认 `roots` 是 `D:/tool/dsh_data/sponsors.json` 与 `D:/tool/claude_code/sponsors.json`，**不是**任意工作区根目录。要在当前桌面 profile 启用实时组件，需要在 profile 的 `cordis.patch.yml` 中把 `roots` 指向本工作区的 `sponsors.json`（见下方配置示例）。
- 除插件包内的 `sponsors.json`，本工作区根目录 `sponsors.json` 也已同步。若工作区根目录已有其他内容，请把 `contributors` 和 `plugins` 合并进去，**不要覆盖**别人的条目。
- 校验：`npm run validate:sponsors`（需要已安装 devDependencies）或 `node node_modules/dsh-tip-jar/bin/validate-sponsors.mjs sponsors.json`。
- 本插件不会在安装时自动带入 `dsh-tip-jar`。当前桌面 profile 已经安装并启用 `dsh-tip-jar@0.2.8`，并配置了指向工作区 `sponsors.json` 的 `roots`；其他 profile 需要自行安装/启用它并在 profile 配置中做同样设置。没有它时，面板会显示本插件自己的静态入口。

### 官方打赏入口怎么开通

网上“爱发电”仿冒站较多，请以官方帮助中心链接的域名为准：

- **爱发电**：官方帮助中心是 <https://guide.afdian.com/new/for-new-creators>，官网是 <https://afdian.com/>；如果当前网络打不开，可使用同一官方服务的备用入口 <https://ifdian.net/>。注册后打开 <https://afdian.com/apply> 成为创作者，在 <https://afdian.com/setting/plan> 设置赞助方案（也可以设置无回馈的纯打赏），发布后复制形如 `https://afdian.com/a/<你的账号>` 的**公开主页链接**。
- **GitHub Sponsors**：官方设置文档是 <https://docs.github.com/zh/sponsors/receiving-sponsorships-through-github-sponsors/setting-up-github-sponsors-for-your-personal-account>。加入 GitHub Sponsors、填写开发者资料、创建赞助等级、提交银行与税务信息并开启双重验证；审核通过后公开链接形如 `https://github.com/sponsors/<你的用户名>`。所在地区暂不支持时可加入等候名单。
- 将上面的**公开链接**填入 `sponsors.json` 的 `fiat`（或 `subscriptions`）后重新构建/重载插件即可，不需要也不应该把账号密码、支付密码、银行卡、税务资料或 GitHub token 交给插件。

---

## 安装与配置

### 环境要求

- Node.js >= 20（开发构建使用本地 Node 24 亦可）
- DSH >= 0.1.6-alpha.2（首个包含插件管理器的官方版本；API 契约核对覆盖 0.1.6-alpha.2 到 0.3.0-rc.4，当前在 0.2.2-rc.5 上实测）
- 通过 DSH 插件管理器安装时需要可用的 pnpm

### 版本兼容性

- 本插件只使用 DSH 官方稳定扩展面：Host 侧 `apply(ctx)` + `tools.register` + 可选 `webServer.register`；Web 侧 `slots` + `sidebar.right.pane.tab` + `conversation.session.header.utilities`。没有 import 任何 DSH 框架内部运行时对象。
- 已对 `0.1.6-alpha.2`、`0.2.2-rc.5`、`0.3.0-rc.4` 的公开类型和运行时契约做过核对：`ToolDefinition.output.render(args, value)`、二参数 Web 路由 handler、右侧栏 tab 定义与 slot、会话标题栏 utilities slot 均保持兼容；新版本为这些接口增加的字段（如 `keepMounted`、路由的 `auth`）不会破坏旧调用。
- `0.2.3-alpha.2` 起 `ui-slots` 变成动态客户端包；本插件在 `dsh.client.inject` 中同时声明所需的三个客户端包。旧版客户端模块加载器（`@deepseek-ai/dsh-client-modules`）会忽略不存在的 inject 边，因此同一份 manifest 在旧版也可加载。
- 小于 `0.1.6-alpha.2` 的 DSH 没有插件管理器，无法以 bundle 形式安装；升级 DSH 后即可使用同一份构建产物。
- 每次改动后运行 `npm run typecheck && npm run build && npm test`。

### 通过 npm 安装

包发布后，可在 DSH 插件管理器中按包名 `dsh-plugin-guardian-pro` 安装；如果当前 DSH 版本/界面只接受本地目录，请使用下面的“从目录安装”。也可以在启用了 `plugin_manager` 工具的会话中把 `install_bundle` 的 `target` 设为该包名。

### 从目录安装

1. 在本目录完成构建（若已有 `lib/` 可跳过）：

   ```bash
   npm install
   npm run build
   ```

2. 在 DSH Web 中打开 **Plugins（插件）** → **Add plugin（添加插件）**，选择本目录（本仓库根目录）。
   或在启用了 `plugin_manager` 工具的会话中安装本地 bundle（目标为目录绝对路径）：

   ```json
   { "action": "install_bundle", "target": "D:/path/to/dsh-plugin-guardian-pro" }
   ```

   请把上面的占位路径替换为你本机的实际检出目录。

   安装后按 DSH 提示刷新/重启，并在**新会话**中打开右侧栏的“插件健康”。若当前 profile 中 `plugin_manager` 不可用，请使用 Web 的 **Plugins → Add plugin**。

> 本插件是 bundle，`package.json` 中 `dsh.bundle.patch` 指向 `cordis.patch.yml`。Host/client 构建产物已经包含在 `lib/` 中，发布包不需要在用户侧重新编译。`package.json` 另外声明了 `tools`、`host-webserver` 与三个客户端 UI 模块的 DSH `peerDependencies`（均为 optional、范围 `>=0.1.6-alpha.2`），用于表达对宿主的依赖并让本插件自己的 `plugin_doctor` 能通过 DSH 依赖检查；这些包由 DSH 运行时提供，不需要单独安装。

### 发布到 npm（维护者）

- npm 包名：`dsh-plugin-guardian-pro`。发布前可用 `npm view dsh-plugin-guardian-pro version --json` 确认名字尚未被占用。
- 登录 npm 账号（需要两步验证）：`npm login`，然后执行：

  ```bash
  npm run typecheck && npm run build && npm test
  npm publish --access public
  ```

  `prepublishOnly` 会自动重跑类型检查、构建与测试；`prepack` 会重新生成 `lib/`。
- GitHub 仓库地址：<https://github.com/Tongshenwd/dsh-plugin-guardian-pro>。不要提交 `node_modules/` 与 `.test-tmp/`（已在 `.gitignore` 中忽略）。

### registry 配置

默认 `registryUrls: []`，即“未配置 registry”，插件照常启动。编辑 profile 的 `cordis.patch.yml` 覆盖本插件配置：

```yaml
- id: dsh-plugin-guardian-pro
  config:
    registryUrls:
      - https://example.com/dsh-registry.json
      - https://another.example.org/plugins.json
    fetchTimeoutMs: 8000
    refreshIntervalMs: 900000
```

也可以直接修改 `cordis.patch.yml` 中声明的默认配置。字段：

| 配置 | 默认值 | 说明 |
| --- | --- | --- |
| `registryUrls` | `[]` | 一个或多个 http(s) JSON 地址；空数组合法，表示跳过 registry |
| `fetchTimeoutMs` | `8000` | 单次请求超时，限制在 1000–60000 ms |
| `refreshIntervalMs` | `900000`（15 分钟） | 内存缓存刷新周期，限制在 15000–86400000 ms |

网络不可达、超时、非 2xx、非法 JSON 只影响对应来源；控制台会打印 `[dsh-plugin-guardian-pro] registry 拉取失败，已降级为空来源: ...`，不会阻止插件加载。

### dsh-tip-jar 配置（实时打赏）

要让面板显示 `dsh-tip-jar` 的实时 `TipJarEmbed`，当前 profile 需要安装并启用 `dsh-tip-jar`，并在 profile 的 `cordis.patch.yml` 中把它的注册表根目录指向本工作区：

```yaml
- id: dsh-tip-jar
  config:
    roots:
      - 'D:/DSH产出/sponsors.json'
      - 'D:/DSH产出/dsh-plugin-guardian/sponsors.json'
    statsFiles:
      - 'D:/DSH产出/.tip-jar-stats.json'
```

`roots` 按顺序读取；本插件的 `/plugin-guardian/support` 静态入口会读取同样的候选文件。只配置路径、不填真实打赏渠道时，实时和静态入口都会明确显示“尚未配置”，不会伪造链接。若换工作区或 profile，请同步修改这两类配置。

### WebServer 不可用时

Host 侧只把 `tools` 声明为必需注入；`webServer` 通过 `ctx.inject(['webServer'], ...)` 可选获取。若 `webServer` 不可用，`plugin_doctor` 仍会注册，健康面板数据路由缺失，终端打印：

```text
[dsh-plugin-guardian-pro] 降级：webServer 服务不可用，健康面板数据路由 /plugin-guardian/state 与 /plugin-guardian/support 未注册。
```

前端侧若 `slots` 或 `sidebarRight*` 服务尚未就绪，会定时重试或打印降级日志，不会让客户端启动失败。

---

## 目录结构

```text
dsh-plugin-guardian-pro/
├─ .gitignore                  # 忽略 node_modules、.test-tmp 等
├─ LICENSE                     # MIT 许可证
├─ package.json                # DSH bundle 与 client 声明、脚本
├─ cordis.patch.yml            # bundle 补丁与默认配置
├─ icon.svg                    # 插件图标
├─ locale/
│  ├─ zh.json                  # 插件管理器显示的中文标题与说明
│  └─ en.json                  # 英文标题与说明
├─ registry.example.json       # registry 清单示例
├─ sponsors.json               # 包内打赏配置
├─ shared/types.ts             # Host/Client 共享线协议类型
├─ src/                       # Host 侧
│  ├─ index.ts                # apply、工具与 HTTP 路由注册
│  ├─ config.ts               # 配置规范化
│  ├─ registry.ts             # 拉取、校验、内存缓存
│  ├─ http.ts                 # 带超时的 fetch 封装
│  ├─ inspect.ts              # dsh.bundle/依赖/指纹检查
│  ├─ profile.ts              # profile 与插件列表读取（含降级）
│  ├─ health.ts               # 健康视图构建
│  ├─ support.ts              # 读取并投影 sponsors.json（/plugin-guardian/support）
│  └─ doctor.ts               # plugin_doctor 工具
├─ client/
│  ├─ index.tsx               # Web UI（右侧栏 tab + 标题栏按钮 + 兜底打赏）
│  └─ shims.d.ts              # dsh-tip-jar/embed 与前端资源类型声明
├─ scripts/
│  ├─ build.mjs               # esbuild：Host ESM + Client ModuleLoader bundle
│  └─ test.mjs                # 集成测试（本地 HTTP/fake ctx）
└─ lib/
   ├─ index.js                # 构建产物：Host
   └─ client.js               # 构建产物：Client
```

工作区根目录还有同步的 `sponsors.json`。

---

## 开发与测试

```bash
npm install
npm run typecheck
npm run build
npm test
npm run validate:sponsors
```

当前测试覆盖：

- 包名、导出、locale 显示元数据与 DSH 兼容版本下限；
- 空 registry、空 profile、无插件等空态；
- 本地合法/非法包的 `plugin_doctor` 检查；
- registry 不兼容版本与“可能有更新”标记；
- registry 指纹一致/不一致；
- registry 不可达、部分来源失败、无效条目跳过；
- `webServer` 缺失时仍注册工具并打印降级日志；
- profile 环境变量降级、无 profile 安全空态；
- 客户端 bundle 通过 DSH `window.__ModuleLoader__.load` 加载并注册侧栏/标题栏座位；
- `/plugin-guardian/support` 读取工作区赞助配置、环境变量覆盖和错误空态；
- HTTP 路由的 `connection.requestRejection` 信任围栏（拒绝返回 4xx，策略异常返回 503）；
- 赞助配置文件结构与 `plugin_doctor` 输出渲染回归。

最近一次执行结果：`12 tests passed`（以 `npm test` 实际输出为准）。

### 已知限制

- `signatureFingerprint` 是声明的字符串比对，不是签名验证；registry 本身是信任根。请只配置你信任的 registry。
- 面板的“可能有更新”只表示当前版本不满足 registry 范围，并不代表 npm 上一定有新版本。
- profile 的 `cordis.patch.yml` 解析是**近似降级**（按行读取 `name:`），只用于 manifest 不可用的情况。
- 未实现真实的 `ConversationNodeDefinition` 节点：见上文 UI 章节原因；当前使用官方稳定槽位提供始终可用的健康面板。
- 没有真正安装/更新插件的动作；诊断只是安装前检查。
- `dsh-tip-jar` 不会随本插件安装自动带入；没有它、或它尚未登记本插件/贡献者时，打赏区域使用本插件静态入口。
- `sponsors.json` 不包含占位打赏链接；当前 `fiat` 已填入作者的爱发电主页，`qrCodes` 为空。补充真实渠道后，请自行核实链接和图片。当前插件不托管二维码图片文件，`qrCodes[].image` 应使用可访问的图片 URL（或由其他服务托管）。
- 面板目前用右侧栏 tab + 标题栏按钮实现，未注册 `ConversationNodeDefinition` 节点；原因见上文 UI 章节。
