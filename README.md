# Twenty CRM for Dopame OS

**acdev、SDK 和配对开发运行时严格固定 1.2.3，不使用旧版或 `latest` 替代。** [版本检查](docs/star-hunter/TARGET-1.2.3.md)同时核对控制端及客户机工具链，并验证官方系统镜像对应的包版本和安装中/运行中二进制哈希。系统程序 acdes 独立编号，不再错误地要求它也叫 1.2.3；实际 `acdes 0.2.1-ces.7` 如实记录，不改名、不替换二进制。旧 1.1.1 虚拟机及数据保留且不再使用，详情见[版本判断修正](docs/star-hunter/evidence/PAIRING-CORRECTION.md)。

**版本检查修正通过 71 项单测。** 保留精确 1.2.3 校验，并新增客户机工具链、包版本、安装及运行中二进制指纹检查。固定官方镜像已通过实际身份核验，独立测试桌面正常登录；安装输入来自 `237d55e` 的成功远端 CI，ZIP 和安装包均校验哈希。此前错误等号导致的拒绝保留为[历史核验记录](docs/star-hunter/evidence/target-1.2.3/README.md)，不再据此断言系统不兼容。真实安装、业务、重启和总管结果仍须分别取得。

**当前原生验证版本：`90abc99`。** 对应 GitHub CI `47732062587` 已从源码完整重建并通过 62 项单测、实际前后端回归和离线包测试。该版本的配对 1.2.3 原生窗口全流程复跑也已完成：同工作区双轮核心、四项工具、原生动作及两次完整服务重启，命令退出 0。首次邮箱入口未完成跳转的失败仍保留；复跑只增加了首次输入前等待初始网络就绪的 QA 步骤，没有重试注册或业务写入。详见[当前提交级证据](docs/star-hunter/evidence/release-90abc99/README.md)。正式安装系统的完整业务与真实总管审批仍单独验收，不由开发运行时结果推定。

本版本修正了续期网络失败误登出和过期记录选择的元数据错误；明确认证拒绝、会话切换和部分写入结果仍保持安全边界。见[会话恢复问题与回归](docs/star-hunter/evidence/SESSION-RECOVERY.md)。此前 `b786b13` 的独立结果保留为[历史证据](docs/star-hunter/evidence/release-b786b13/README.md)，不与当前版本混用。

将 Twenty 社区版的真实 CRM、后台任务、PostgreSQL 和 Redis 打进一个本地应用，提供四项本地工具与三个写入 action。**开发运行时、正式 Dopame OS 安装及系统总管审批分开验收。** `b786b13` 包含[工作区激活修正](docs/star-hunter/evidence/WORKSPACE-ACTIVATION.md)及[原生恢复与资源修正](docs/star-hunter/evidence/NATIVE-RECOVERY.md)。额外的旧 OS 镜像完成了普通用户升级、启动器打开、服务就绪、已有账号登录及部分真实业务操作，但完整业务双轮和目标限额下稳定性仍未通过；不申报未经验证的满分。

`90abc99` 的同一归档已在旧 OS 完成普通用户升级、系统启动器打开和真实就绪，登录页截图已检查；原包和数据保留。后续旧测试账号登录调用被平台安全检查拦截且未执行，没有改用其他通道。该环境的完整业务双轮、干净首装和总管审批仍未通过。见[独立安装系统结果](docs/star-hunter/evidence/release-90abc99/README.md#separate-installed-os-result)。

## 原项目与版本

[Twenty](https://github.com/twentyhq/twenty) 固定为 `v0.32.0`，提交
`9cb4093b264af2a4f2edc8d2497fcd1e63a089d0`。完整 Git tree、锁文件、许可证哈希、工具链及构建镜像 digest 见 [upstream.lock.json](upstream.lock.json)。这不是最新 Twenty；选择它是为了先验证明确的社区版边界和原生运行依赖，不能据此推定其安全状态与新版本相同。

原始许可证全文保存在 [licenses/Twenty.txt](licenses/Twenty.txt)。本迁移不包含上游标记 `@license Enterprise` 的 55 个文件，不提供企业 SSO，也没有绕过企业授权检查。源文件筛除、社区代码的接口修正和运行时兼容变更均保存在 [patches/](patches/)。依赖自己的许可证随包保留，生成的 `backend/vendor/twenty/THIRD-PARTY-PACKAGES.json` 列出版本、许可及本地补丁。

**目标固定为 Linux x86_64，acdev SDK / 运行时 1.2.3，Bun 1.4.5。** 飞书 FAQ 的新版建议与参赛者指定的稳定版不同；本仓库遵循指定的 1.2.3，不跟随 `latest`。

本仓库新增适配代码以 [AGPL-3.0-only](LICENSE) 发布；这不改变 Twenty 原有文件或第三方依赖各自的许可证。

## 安装与从源码构建

### 构建机

需要 Git、Node.js 22.3+、Bun 1.4.5、acdev 1.2.3，以及能构建和运行 `linux/amd64` 的 Docker / Buildx。首次构建需要联网获取固定上游、冻结 npm 包和固定镜像。Docker **仅用于构建和隔离测试，不是安装后运行依赖**。建议给构建环境至少 6 GB 内存及足够磁盘；上游依赖安装约 2 GB，最终包目前仍较大，尚未完成裁剪优化。

Linux 构建主机还须能够加载官方 acdev 运行时的动态库，否则严格版本检查会停止。Ubuntu 24.04 构建机使用下列依赖，与 CI 一致；它们是 SDK 的构建机前提，**不是让 Twenty 的目标用户补装数据库或应用依赖**：

```sh
sudo apt-get update
sudo apt-get install -y --no-install-recommends \
  libgstreamer-plugins-base1.0-0 libpipewire-0.3-0t64 \
  libasound2t64 libxkbcommon0 libwayland-client0 \
  libfontconfig1 libfreetype6 libvulkan1
```

```sh
git clone https://github.com/0x00-Migration/app-twenty-veithly.git
cd app-twenty-veithly
# 先确认 checkout 到包含本迁移代码的提交；仅有 Initial commit 的版本无法构建本迁移。
acdev --version           # CLI / SDK / runtime 应为 1.2.3
bun --version             # 1.4.5
bun install --frozen-lockfile
bun run build             # 源码校验、原生服务、上游构建、检查、实际 acdev 包和载荷审计
bun run test:package      # 断网、普通用户、只读安装目录，实际包的两轮启动/持久化
sh scripts/verify-clean-source.sh HEAD  # 可选：从当前提交导出到全新目录，再完整构建和验证
sh scripts/verify-clean-source.sh HEAD --build-only  # 只验证复建，不执行注册或业务流程
```

`build/`、`vendor/`、`public/` 和 `.acde/` 都是可重建产物，不作为源码前提。
`.acde-sdk/` 是固定 1.2.3 的类型声明副本，随源码保存，不指向开发者机器上的目录。
`scripts/build-upstream.sh --reuse-dependencies` 只用于同一固定提交的本地迭代；正式干净复建不使用这个参数。

冻结依赖的下载归档保存在 `.cache/yarn`，断线后可继续使用；`TWENTY_YARN_CACHE` 可指定共享的绝对缓存路径。安装仍强制锁文件、校验和及 TLS 检查，缓存不包含可代替源码构建的编译产物。

构建产物是 `.acde/`。传输时使用 tar 保留原生程序执行位和包内相对符号链接：

```sh
sh scripts/archive-package.sh artifacts/twenty-linux-x64.tar.gz
```

### 目标安装状态

在 Dopame OS 的普通桌面用户下，取得构建包及同名 `.sha256` 文件后执行：

```sh
sha256sum -c twenty-linux-x64.tar.gz.sha256
mkdir twenty-linux-x64
tar -xzf twenty-linux-x64.tar.gz -C twenty-linux-x64
cd twenty-linux-x64
sh install-package.sh .
```

然后从系统启动器 **应用 → Twenty CRM** 打开。不要用 `sudo`；无需现场安装 PostgreSQL、Redis、Docker 或构建工具。安装器将完整包复制到当前用户的 `~/.local/share/acde/packages/twenty`（或 `XDG_DATA_HOME` 对应目录），保留执行位和相对链接，不复制数据库，不自动覆盖已有安装。若同名应用已存在，它会拒绝并保留旧包和数据；升级必须先关闭应用并主动归档旧包，不能通过删除业务数据处理启动故障。

安装后设计目标是直接从启动器打开，不改环境变量、不执行初始化命令。**正式 OS 的安装、启动及业务结果单独记录在[可移植性验收](docs/star-hunter/evidence/NATIVE-PORTABILITY.md)，未完成的项目不声明“一次装好”。** Apple Silicon 宿主不能直接运行随包 Linux x86_64 服务；不能将宿主 `acdev dev` 的结果冒充目标系统验收。

### 数据与升级

数据库、Redis AOF、上传和每实例随机签名配置通常写入运行时提供的 `ACDE_APP_DATA`；连接套接字在 `ACDE_APP_SOCKETS`。旧 OS 镜像实测曾把该目录留在临时文件系统，因此启动前会检查实际挂载：仅在默认目录临时、且系统已挂载本应用的私有文件目录时，使用 `acde/files/twenty/backend` 并保存布局标记。`fs:true` 只声明应用私有文件能力，不声明 Documents 等共享目录。没有安全持久挂载、发现未知文件或两个目录同时含数据时，停止并保留原状，不自动搬移或重建。详见[旧 OS 持久化兼容证据](docs/star-hunter/evidence/OS-STORAGE.md)。

安装目录只读，首次启动有可访问的进度反馈。已有签名配置不会自动重置；不完整或版本不符的数据库会停止启动并保留数据，而不是删除重建。升级前应同时检查日志报告的数据路径和布局标记，不能只备份默认目录。

已有账号、工作区、关联记录、字段、CSV 记录和日期设置通过完整服务重启回查。预测概率按工作区保存在本机 Web 存储；跟进任务和关系保存在真实数据库。跨 Twenty 上游版本升级及完整数据库备份/恢复未验收。新增快照工具只导出明确列出的 CRM 核心数据，**不是数据库备份，也不能恢复账号、文件或全部对象**。升级前应停止应用并保存数据副本，不要删除私有数据目录来处理启动错误。

## 主要变更

| 路径 | 变更与原因 |
| --- | --- |
| `scripts/prepare-upstream.mjs`、`upstream.lock.json` | 验证固定源码和哈希，拒绝覆盖不属于构建脚本的目录。 |
| `patches/community.mjs` | 排除 Enterprise 文件及社区侧 SSO 引用；同步移除失效 GraphQL fragment。 |
| `patches/runtime.mjs` | 启动入口可按模式调用、Redis 私有 socket、不可变资源路径；修复元数据缓存消费响应体，并按用户、工作区、版本、查询及变量隔离缓存。 |
| `patches/frontend.mjs` | 使用本地图标与真实登录表单；补充具名关系控件、字段分组、看板列及导入对话框；修复局部 Apollo 缓存写入、续期请求头和 CSV 创建者默认值，禁止网络异常时自动重试写操作。 |
| `scripts/compile-server.mjs` | 保留 Nest 装饰器元数据及上游类字段语义，避免认证错误码被派生类覆盖；静态归集 TypeORM 实体/迁移，server / worker / migrate 共用同一个 `twenty.cjs`。 |
| `scripts/stage-dependencies.mjs` | 按冻结依赖的真实解析位置归集生产依赖，保留不同版本、原生库相对路径、许可及包内链接。 |
| `scripts/relocate-native.mjs` | 给随包 ELF 设置相对 RUNPATH，避免 PostgreSQL 初始化时将 Debian readline 注入正式 OS 的系统 shell；构建逐一核对依赖仍在包内。 |
| `patches/dependencies.mjs` | 修正旧 `@whatwg-node/server` Proxy 对原生 Request 的接收者绑定；有 Bun 回归测试。 |
| `server.js`、`src/native-services.mjs` | 普通用户启动服务，迁移后启动 API / worker；同源代理、持久签名配置、慢关机处理；标记进程组退出，避免向已关闭的 Redis 再发 `QUIT`。 |
| `src/start-page.mjs`、`scripts/stage-front.mjs` | 同页等待就绪，再加载真正的上游 React；ES 模块作为本地包资源，而不是后端返回的模块或远程网页壳。 |
| `src/http-response.mjs` | 按实际字节数设置有限响应长度，保留 Cookie；先写响应体，再给关闭连接留出 100 毫秒，兼容实测的 1.2.3 EOF 竞态。不自动重试业务请求。 |
| `src/startup-deadline.mjs` | 为慢速设备提供有上限的服务启动等待和已用时间反馈；只有真实就绪信号才放行，进程错误、提前退出或超时仍会失败，不重置数据。 |
| `scripts/qa/` | 真实运行时的开发测试及只读传输最小复现；不进入应用包，不作为安装后依赖。 |
| `src/dopame/` | 通过既有登录会话访问真实 CRM 的四项本地工具、三个写入动作及只读工作区动作；CSV 读取器加载本地编码表。 |

## 随包服务

| 服务 | 固定版本 | 启动、通信与数据 |
| --- | --- | --- |
| PostgreSQL | 16.16，随包 | 普通用户 `initdb`；不监听 TCP；`ACDE_APP_SOCKETS/.s.PGSQL.5432`，目录 0700；数据在 `postgres/`。初始化社区核心使用 `uuid-ossp`，不启用外部 FDW 集成。 |
| Redis | 7.2.17，随包 | 前台运行，`port 0`；私有 `r.sock`，0700；AOF 持久化到 `redis/`，`noeviction`。 |
| Twenty API / worker | v0.32.0 | 同一打包文件换模式启动；API 3001 经 acdev 映射到 Unix socket，worker 无 HTTP 端口。 |
| 应用入口 | 本仓库适配层 | 3000 经 acdev 映射为私有 socket；页面同源调用；本地上传在 `storage/`，随机密钥在 `settings.json`，0600。 |

无需现场安装 PostgreSQL、Redis 或 Docker。外部邮件、OAuth、SSO、计费、远程数据源和 serverless 工作流不属于本里程碑验证范围；SSO/外部登录入口关闭，核心注册使用本地邮箱密码。遥测与分析默认关闭；邮件 logger 不是实际邮件投递服务。

## 已有测试证据

| 检查 | 当前结果及范围 |
| --- | --- |
| 固定社区版源码、冻结 Yarn 依赖、真实 React 前端、统一后端编译 | 已成功；前端本次构建关闭了上游 TypeScript / ESLint checker，不能记作它们通过。 |
| `acdev check --platform linux`、`acdev build` | 1.2.3 已通过；构建提示后端体积较大，尚待优化。 |
| 随包数据库和 Redis 两轮测试 | 已通过：普通用户、断网、无 TCP、真实 SQL / AOF 数据重启保留、相关子进程退出。 |
| 提交级干净复建 | 当前 `b786b13` 对应 GitHub run `47648923986`，全量源码重建、52 项构建单测、两种普通用户安装、离线业务及持久化测试、产物上传均成功。此前 `e050c72` 的独立 `git archive` 复建另留在 [CLEAN-REBUILD.md](docs/star-hunter/evidence/CLEAN-REBUILD.md)，不混淆两个提交。 |
| 扩展 CRM API 回归 | 两轮真实关联记录、字段/值和阶段通过；完整服务重启后首轮数据保留，新增工具记录及跟进任务关系也保留。过期/畸形令牌和跨工作区写入拒绝测试通过。 |
| 已发布 GitHub 产物独立复验 | `2177a16` 的远端 CI 全部成功；下载实际产物、核对 ZIP 与应用包哈希后，在新克隆中重新通过双轮原生 UI、动作、四项工具及两次完整重启，退出码 0。见[发布证据](docs/star-hunter/evidence/published-2177a16/README.md)。 |
| worker 实际消费与重启 | 实际产生公司/联系人创建时间线及员工数 1 → 2 的变更事件；事件 ID、差异跨重启保留，重启后新任务仍被消费。当前包测试仍执行这些检查；不把商机上游禁用的审计事件当成缺陷。 |
| 包内原生图片依赖、Request 兼容补丁 | 已通过 PNG 编码和原生 Request 属性/方法回归测试。 |
| 真实 Linux x86_64 / 1.2.3 界面 | `b786b13` 的新合成账号完成真实注册，在同一工作区以不同名称执行两轮业务：真实指针拖放、原生文件选择和手动两列映射、字段写入及精确关系核对。两次完整重启后两轮数据与日期设置保留，各流程无新增的受检范围内控制台错误；整套脚本退出码 0。 |
| 中文 CSV | 原生选择器导入中文、重音字符及带逗号名称，实际两条记录与人数正确，复测无新增控制台错误。 |
| 原生动作调用 | `acdev action` 已实际调用四个动作，包含三项写入业务、重复调用、阶段冲突及工作区冲突；回执明确为 `approved:false`，不等于系统总管审批。 |
| 四项本地工具 | 最终包已重跑原生窗口、保存/打开文件、精确报表及任务去重检查；最后一次完整重启后，概率设置、计算结果和唯一跟进任务仍保留。 |
| 适配层回归 | `b786b13` 构建时 52 项单测通过，后续仅 QA 观察器修正的本地全套为 55 项通过；包含有界就绪检查、工作区只读确认、前端来源绑定、半成品数据库保护、私有挂载及原生库隔离。编译产物还执行真实 TypeScript 编译、净化、图像和邮件模板处理，验证选中 Google/S3/Lambda/Sentry 时仍使用真实实现；认证、缓存、CSV、Redis 回归通过。 |
| 旧正式 OS 安装与重启 | 经校验归档以普通用户安装，真实启动器打开；默认 1 GiB 沙箱内 PostgreSQL、Redis、API、worker 均就绪并渲染登录页。整应用关闭重开后再次就绪，签名/布局/数据库版本哈希及版本文件 inode/mtime 不变，无 OOM；没有修改系统资源或授权策略。这是初始化存储检查，不是注册工作区业务复验。该镜像为 acdes 1.1.1 / Bun 1.4.4，不能冒称 1.2.3。 |
| 旧 OS 完整业务与总管 | 未完成。已通过文档支持的桌面输入和实际窗口几何执行登录、关联记录及拖放；后续字段阶段的只读观察超时，不能算完整稳定双轮。该 QA 路径不是系统语义树或总管测试，之前被拒绝的硬件输入路径未重试。最后留存的总管状态为 enabled:true、未配置模型、runsIn:none；本地动作回执不能替代真实操作和审批。 |

可重跑命令在上方；过程状态见 [PROGRESS.md](docs/star-hunter/PROGRESS.md)，核心验收操作见 [ACCEPTANCE.md](docs/star-hunter/ACCEPTANCE.md)。[b786b13 当前证据目录](docs/star-hunter/evidence/release-b786b13/README.md) 保留该提交的新账号、同工作区双轮及最终重启、精确关系路径、错误检查、动作回执和实际生成报表；旧版本证据按原提交保留。整套原生窗口流程可通过 [verify-native-release.sh](scripts/qa/verify-native-release.sh) 重跑；需单独准备已核验的 1.2.3 测试镜像与图形驱动，不是终端用户安装步骤。本地原始 `artifacts/` 含私有测试凭据，不能整目录公开；仓库仅保留逐文件白名单。

正式 OS 首启另发现系统 shell 与旧全局库路径冲突，现已改为包内 ELF RUNPATH 并通过完整离线包回归；这是 `85dc978` 之后的应用变更，不能直接沿用旧提交的所有 UI 结论。见[原生服务可移植性记录](docs/star-hunter/evidence/NATIVE-PORTABILITY.md)。

`e050c72` 的三次实际服务就绪均对应正常 PostgreSQL／Redis 关闭，最终原生测试容器退出 0 且未 OOM。这次成功的完整窗口测试没有设置 cgroup 硬内存上限；先前 c721c45 的 1 GiB SwiftShader 开发测试发生过 OOM，不能把没有限额的通过写成“1 GiB 全业务通过”。旧 OS 的实际首启另记录了原有高/硬限制和内存压力，没有提额。历史 TLS 下载失败、旧生成物、超时和低内存失败都保留，见[存储及资源记录](docs/star-hunter/evidence/OS-STORAGE.md)、[启动与复建记录](docs/star-hunter/evidence/STARTUP-AND-REBUILD.md)和[可移植性记录](docs/star-hunter/evidence/NATIVE-PORTABILITY.md)。

当前后端检查点的环境、测试范围、包哈希与失败记录见 [M1-API.md](docs/star-hunter/evidence/M1-API.md)。它明确区分 API 已通过和窗口尚未通过。
本轮原生渲染器、传输复现及仍未完成的项目见 [运行时复验记录](docs/star-hunter/evidence/M1-RUNTIME.md)。

## 五项核心怎么验

下列是可复做的操作，测试使用合成数据。已通过的具体环境与轮次见测试表；不能把开发会话的结果当成正式系统安装结果。

1. 空白安装打开应用，用测试邮箱和密码注册，完成工作区命名；退出后同账号登录。
2. 新建 `QA Harbor Labs`、`QA Lin`、`QA Renewal`，分别作为公司、联系人、商机；用实际关系控件关联，刷新后确认记录和链接一致。
3. 在商机看板实际拖动 `QA Renewal` 到另一阶段，检查卡片位置、详情字段和刷新后的状态。API 改阶段不能替代拖放验收。
4. 数据模型中给公司添加文本字段 `QA Source Note`，填写 `Showroom`，刷新确认字段和值存在。
5. 在公司导入流程通过文件选择器选择 [companies.csv](docs/star-hunter/fixtures/companies.csv)，映射公司名称与人数，确认实际新增两条记录、人数分别为 12 和 34。

随后保留数据和一项设置，完全退出并重新打开；再用不同名称完成第二轮，对照首轮数据。记录白屏、报错、无反馈和多余手工步骤。

## 四项新增本地功能

与固定上游的区别、复做步骤及数据边界见[四项功能对照表](docs/star-hunter/FEATURE-DELTA.md)。上游已有的导出、任务创建和关系编辑本身不作为新增项申报。

登录后点击左下角 **Dopame tools**，再点 **Load workspace data**。所有计算在本机进行，不调用第三方 AI、汇率或报表服务。数据源是当前登录工作区的真实 CRM API，不是复制的演示数据。

| 功能 | 用途与验收操作 | 边界 |
| --- | --- | --- |
| 核心快照与变化审阅 | Snapshot → Save core snapshot；修改一条测试记录并重新加载，再 Compare saved snapshot；检查新增、变化及当前快照缺失记录，可保存差异文件。 | 仅活跃公司、联系人、商机及自定义 TEXT 字段；不含账号、令牌、附件和全部业务对象，不执行恢复或删除。每对象上限 5000 条，文件上限 20 MiB，超限拒绝部分导出。 |
| 分币种加权收入情景 | Forecast → 编辑阶段概率 → Save scenario / Save forecast report；例如 MEETING 阶段 USD 120 在 60% 假设下输出 USD 72，EUR 独立计算。 | 是用户设定的情景，不是预测承诺；不换汇。采用整数微单位，无效金额、币种和非标准阶段明确列为排除项。 |
| 过期及长期未更新商机跟进 | Follow-ups → 调整天数 → 对列表中的商机创建关联任务；重复点击，核对只有同一条任务与关系。 | 标准 CUSTOMER 阶段排除，日期按 UTC 比较；新任务在创建后 24 小时到期，重复调用不改原到期日。本机保存稳定 ID，不能视为跨设备的全局去重。 |
| 跨对象关系检查 | Relationships → 查看公司/联系人不一致、关联缺失等问题 → Save relationship report。 | 只报告，不自动修复或删除；缺失关系可能是有意设置，需要人工判断。 |

实现位于 `src/dopame/DopameTools.tsx` 与 `insights.mjs`。它们是固定上游 `v0.32.0` 之上的新增计算、检查和文件流程；上游已有创建任务、导出 CSV 等能力本身不作为新增项申报。

## 总管与直接调用

界面保留原始拖放和导入流程，补充了表格第一列始终显示的 **Open record** 按钮、`Edit Company`、`Edit Point of Contact`、具名看板列、字段分组及 `Import records` 对话框。记录名称仍使用上游样式；打开详情优先点同一行的箭头按钮，避免悬停切换单元格内容时链接节点被替换。测试脚本以角色和名称定位；拖放坐标从已定位的卡片和目标列计算，不使用硬编码屏幕位置。

| action | 业务与校验 | 风险 |
| --- | --- | --- |
| `workspace_status` | 读取已登录工作区 ID、名称、状态，不返回凭据。 | readOnly |
| `create_crm_bundle` | 创建并关联公司、联系人和商机，覆盖核心 2；调用者给三个稳定 UUID，相同参数可续做，已有不同数据拒绝覆盖。部分失败返回已确认 ID，不自动回滚删除。 | risky |
| `set_opportunity_stage` | 按 ID 和原阶段的原子过滤更新，覆盖核心 3；同目标重复调用不再写入，过时原阶段拒绝。不能代替核心的实际拖放验收。 | risky |
| `set_company_text_field` | 创建自定义 TEXT 字段、填写并回读，覆盖核心 4；拒绝标准字段、不兼容定义和不合法名称。 | risky |

三个写入动作均要求 `expectedWorkspaceId`，服务端也检查该标识和已认证工作区一致。必须先正常登录，再使用 `acdev action twenty workspace_status '{}'` 获取 ID；完整可重跑调用在 [native-actions.mjs](scripts/qa/native-actions.mjs)，参数定义在 [acde.config.jsonc](acde.config.jsonc)。不需要暴露密码、SQL 或开发者令牌。

**本地直调没有系统审批，回执为 `approved:false`。系统总管的真实操作、审批与拒绝结果必须独立取证；此项尚未因此自动记作通过。**

## 已知限制

仅交付 Linux x86_64 随包服务；Apple Silicon 的宿主开发窗口不能直接启动它们。前端上游 TypeScript / ESLint 全量 checker 未记为通过。软件图形模拟环境曾出现截图超时及一次操作超时，失败记录保留，不能据语义树测试推定硬件渲染性能。干净 Dopame OS 的安装及系统审批结果见独立证据，不以容器、API 或本地 action 代替。正式评分由主办方验收决定。

## AI 工具

使用 ChatGPT 通过 MacMCPX 原生命令和补丁工具完成源码核查、适配和测试；使用公开官方文档、SDK 内附 skill、浏览器读取赛事 FAQ。未委托外部编码模型，未把真实 CRM 数据用于测试。

已获授权并于 **2026 年 12 月 5 日 14:26:15（北京时间）**由 `veithly` 将 `2177a16` 首次推送到比赛仓库 `main`；对应 GitHub 全量构建、离线安装/持久化测试及产物上传已成功。补充 worker 消费验证的 `6ea7438` 已推送并通过独立 CI。见[远端发布与产物证据](docs/star-hunter/evidence/published-2177a16/README.md)。官方报名页也已独立确认 `veithly`“你已经报名”及 Twenty 认领，未修改任何个人信息。正式系统业务、真实总管等未闭合项见[最终验收门槛](docs/star-hunter/REMAINING-GATES.md)。首次推送、报名和 CI 成功不代表主办方最终验收通过。
