# Twenty CRM for Dopame OS

将 Twenty 社区版的真实 CRM、后台任务、PostgreSQL 和 Redis 打进一个本地应用。当前是迁移中的首个工程里程碑，**还没有完成干净 Dopame OS 的五项界面验收，不是最终参赛成品**。

## 原项目与版本

[Twenty](https://github.com/twentyhq/twenty) 固定为 `v0.32.0`，提交
`9cb4093b264af2a4f2edc8d2497fcd1e63a089d0`。完整 Git tree、锁文件、许可证哈希、工具链及构建镜像 digest 见 [upstream.lock.json](upstream.lock.json)。这不是最新 Twenty；选择它是为了先验证明确的社区版边界和原生运行依赖，不能据此推定其安全状态与新版本相同。

原始许可证全文保存在 [licenses/Twenty.txt](licenses/Twenty.txt)。本迁移不包含上游标记 `@license Enterprise` 的 55 个文件，不提供企业 SSO，也没有绕过企业授权检查。源文件筛除、社区代码的接口修正和运行时兼容变更均保存在 [patches/](patches/)。依赖自己的许可证随包保留，生成的 `backend/vendor/twenty/THIRD-PARTY-PACKAGES.json` 列出版本、许可及本地补丁。

**目标固定为 Linux x86_64，acdev SDK / 运行时 1.2.3，Bun 1.4.5。** 飞书 FAQ 的新版建议与参赛者指定的稳定版不同；本仓库遵循指定的 1.2.3，不跟随 `latest`。

本仓库新增适配代码以 [AGPL-3.0-only](LICENSE) 发布；这不改变 Twenty 原有文件或第三方依赖各自的许可证。

## 安装与从源码构建

### 构建机

需要 Git、Node.js 22.3+、Bun 1.4.5、acdev 1.2.3，以及能构建和运行 `linux/amd64` 的 Docker / Buildx。首次构建需要联网获取固定上游、冻结 npm 包和固定镜像。Docker **仅用于构建和隔离测试，不是安装后运行依赖**。建议给构建环境至少 6 GB 内存及足够磁盘；上游依赖安装约 2 GB，最终包目前仍较大，尚未完成裁剪优化。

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

构建产物是 `.acde/`。传输时使用 tar 保留原生程序执行位和包内相对符号链接：

```sh
tar -czf twenty-linux-x64.tar.gz -C .acde .
```

### 目标安装状态

安装后设计目标是直接从启动器打开 Twenty CRM，不安装数据库、不改环境变量、不执行初始化命令。**该安装流程尚未在干净 Dopame OS 完成实测，因此这里不声称“一次装好”。** Apple Silicon 宿主不能直接运行随包 Linux x86_64 服务；不能将宿主 `acdev dev` 的结果冒充目标系统验收。

### 数据与升级

数据库、Redis AOF、上传和每实例随机签名配置写入运行时提供的 `ACDE_APP_DATA`；连接套接字在 `ACDE_APP_SOCKETS`。安装目录只读，首次启动有可访问的进度反馈。已有签名配置不会自动重置；不完整或版本不符的数据库会停止启动并保留数据，而不是删除重建。

当前仅验证同一版本退出再开；跨版本升级、备份/恢复尚未验收。升级前应停止应用并保存数据副本，不要删除私有数据目录来处理启动错误。

## 主要变更

| 路径 | 变更与原因 |
| --- | --- |
| `scripts/prepare-upstream.mjs`、`upstream.lock.json` | 验证固定源码和哈希，拒绝覆盖不属于构建脚本的目录。 |
| `patches/community.mjs` | 排除 Enterprise 文件及社区侧 SSO 引用；同步移除失效 GraphQL fragment。 |
| `patches/runtime.mjs` | 启动入口可按模式调用、Redis 私有 socket、不可变资源路径；修复元数据缓存消费响应体，并按用户、工作区、版本、查询及变量隔离缓存。 |
| `patches/frontend.mjs` | 登录页只保留真正的账号表单，移除装饰性演示 CRM；使用包内 Logo，补充具名对话框和工作区输入框。 |
| `scripts/compile-server.mjs` | 保留 Nest 装饰器元数据，静态归集 TypeORM 实体/迁移，server / worker / migrate 共用同一个 `twenty.cjs`。 |
| `scripts/stage-dependencies.mjs` | 按冻结依赖的真实解析位置归集生产依赖，保留不同版本、原生库相对路径、许可及包内链接。 |
| `patches/dependencies.mjs` | 修正旧 `@whatwg-node/server` Proxy 对原生 Request 的接收者绑定；有 Bun 回归测试。 |
| `server.js`、`src/native-services.mjs` | 普通用户启动服务，迁移后启动 API / worker；同源代理、持久签名配置、慢关机处理；标记进程组退出，避免向已关闭的 Redis 再发 `QUIT`。 |
| `src/start-page.mjs`、`scripts/stage-front.mjs` | 同页等待就绪，再加载真正的上游 React；ES 模块作为本地包资源，而不是后端返回的模块或远程网页壳。 |
| `src/http-response.mjs` | 按实际字节数设置有限响应长度，保留 Cookie；先写响应体，再给关闭连接留出 100 毫秒，兼容实测的 1.2.3 EOF 竞态。不自动重试业务请求。 |
| `scripts/qa/` | 真实运行时的开发测试及只读传输最小复现；不进入应用包，不作为安装后依赖。 |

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
| 基线实际包 API 冒烟 | `fa8da24` 已通过：注册及激活工作区、完整重启再登录，保留工作区与签名设置。该提交也已完成干净源码复建。 |
| 扩展 CRM API 回归 | 首轮关联公司/联系人/商机、自定义字段和值、阶段修改及元数据冷/热缓存已通过。随后遇到关机超时；慢关机补丁单元测试通过，但完整扩展业务重启和第二轮尚未复验，不能将当前 `test:package` 整套标为已通过。 |
| 包内原生图片依赖、Request 兼容补丁 | 已通过 PNG 编码和原生 Request 属性/方法回归测试。 |
| 真实 Linux x86_64 / 1.2.3 界面 | 断网、普通用户、只读包运行，真正的上游登录页已显示。传输兼容修复后，页面内 100 次状态 GET 和 100 次只读 GraphQL POST 均通过，无失败网络条目。不是五项 UI 通过声明。 |
| 适配层回归 | 7 项单元测试通过；实际编译产物通过元数据缓存与 Redis 连接生命周期回归。真实运行时退出时未再出现先前的 Redis/Nest 未处理关闭异常，运行期间真实连接错误仍会报告。 |
| 干净 Dopame OS 安装、优秀复验 | 未完成。容器与 API 测试不替代此项。 |

可重跑命令在上方；过程状态见 [PROGRESS.md](docs/star-hunter/PROGRESS.md)，核心验收操作见 [ACCEPTANCE.md](docs/star-hunter/ACCEPTANCE.md)。本地详细日志在忽略提交的 `artifacts/`，最终发布前需整理去除密钥和个人数据的证据。

当前后端检查点的环境、测试范围、包哈希与失败记录见 [M1-API.md](docs/star-hunter/evidence/M1-API.md)。它明确区分 API 已通过和窗口尚未通过。
本轮原生渲染器、传输复现及仍未完成的项目见 [运行时复验记录](docs/star-hunter/evidence/M1-RUNTIME.md)。

## 五项核心怎么验

下列是验收步骤，**不是已通过声明**。测试使用合成数据。

1. 空白安装打开应用，用测试邮箱和密码注册，完成工作区命名；退出后同账号登录。
2. 新建 `QA Harbor Labs`、`QA Lin`、`QA Renewal`，分别作为公司、联系人、商机；用实际关系控件关联，刷新后确认记录和链接一致。
3. 在商机看板实际拖动 `QA Renewal` 到另一阶段，检查卡片位置、详情字段和刷新后的状态。API 改阶段不能替代拖放验收。
4. 数据模型中给公司添加文本字段 `QA Source Note`，填写 `Showroom`，刷新确认字段和值存在。
5. 在公司导入流程通过文件选择器选择 [companies.csv](docs/star-hunter/fixtures/companies.csv)，映射公司名称与人数，确认实际新增两条记录、人数分别为 12 和 34。

随后保留数据和一项设置，完全退出并重新打开；再用不同名称完成第二轮，对照首轮数据。记录白屏、报错、无反馈和多余手工步骤。

## 总管与新增功能

尚未申报任何加分项。语义操作、至少三个覆盖核心业务的 action、真实系统总管审批，以及区别于固定上游的新增功能，均需在核心稳定后实测举证。没有把本地 API 冒烟当作总管调用，也没有预填分数。

## AI 工具

使用 ChatGPT 通过 MacMCPX 原生命令和补丁工具完成源码核查、适配和测试；使用公开官方文档、SDK 内附 skill、浏览器读取赛事 FAQ。未委托外部编码模型，未把真实 CRM 数据用于测试。

本仓库尚未代推送。提交以比赛仓库最终 `main` 的实际版本为准；本地构建和测试不代表主办方验收结果。
