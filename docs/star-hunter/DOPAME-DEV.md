# Dopame OS / acdev 开发手册

本页保留开工时的环境核查与官方入口；其中“当前模板”、旧 PATH 和最初 CI 版本描述是历史背景。
现在的实际构建、1.2.3 验收与待办以[根 README](../../README.md)、[PROGRESS.md](PROGRESS.md)
和[当前提交级证据](evidence/release-e050c72/README.md)为准，不需要重复准备已固定的上游。

## 先读这些官方文档

| 何时读 | 官方资料 |
| --- | --- |
| 新环境与 Agent | [acdev 安装、版本、运行时与 GPU](https://docs.dopame.ai/zh/start/install/) · [编码 Agent / SDK skill](https://docs.dopame.ai/zh/guide/agents/) · [Bun 安装](https://bun.sh/docs/installation) |
| 第一次启动 | [开发文档总览](https://docs.dopame.ai/zh/) · [第一个应用](https://docs.dopame.ai/zh/start/first-app/) · [工程结构](https://docs.dopame.ai/zh/start/project/) · [acdev dev](https://docs.dopame.ai/zh/guide/dev/) |
| 页面与配置 | [应用配置](https://docs.dopame.ai/zh/guide/config/) · [配置字段](https://docs.dopame.ai/zh/reference/config/) · [框架与构建](https://docs.dopame.ai/zh/guide/frameworks/) · [Web 兼容性](https://docs.dopame.ai/zh/reference/web/) · [平台支持](https://docs.dopame.ai/zh/reference/platforms/) |
| 后端与系统能力 | [后端、子进程、原生依赖、`backend.files`](https://docs.dopame.ai/zh/guide/backend/) · [环境变量](https://docs.dopame.ai/zh/reference/env/) · [系统能力](https://docs.dopame.ai/zh/guide/capabilities/) · [文件与系统选择器](https://docs.dopame.ai/zh/guide/files/) · [打开文件与链接](https://docs.dopame.ai/zh/guide/open/) |
| 调试与验证 | [故障检查 doctor](https://docs.dopame.ai/zh/guide/doctor/) · [检查窗口、日志、网络](https://docs.dopame.ai/zh/guide/tools/) · [端到端测试](https://docs.dopame.ai/zh/guide/testing/) · [开发机本地安装](https://docs.dopame.ai/zh/guide/install/) · [CLI（含 `acdev vm`，以本机帮助为准）](https://docs.dopame.ai/zh/reference/cli/) |
| 接入总管 | [选手指南「让总管调用你的应用」](https://0x00.community/zh-CN/events/star-hunter/guide/#6-让总管调用你的应用) · [界面语义与评分要求](https://0x00.community/zh-CN/events/star-hunter/projects/#bonus) |

给 Agent 的原文：[Markdown 索引 / llms.txt](https://docs.dopame.ai/llms.txt) · [完整 Markdown / llms-full.txt](https://docs.dopame.ai/llms-full.txt)。安装时也可把[官方 Agent 安装说明](https://pkgs.dopame.ai/acdev/install.md)直接交给接手者。公开站点可能对应不同 SDK 快照；具体参数和模块以 `acdev skills path` 输出目录的 `SKILL.md`、本机 `acdev --help` 与目标运行时实测为准。

## 在 Twenty 仓库开始

在仓库根目录，先跑版本检查和 `acdev doctor`。选手指南要求 Bun **1.4+**；整理这份交接时，当前终端的 `PATH` 上没有 `bun`。如果以下路径仍找不到它，按官方文档安装或启用现有工具链。

```sh
export PATH="$HOME/.acdev/bin:$HOME/.bun/bin:$PATH" # 这台 Mac 的用户级安装路径
bun --version
acdev --version
acdev doctor
acdev skills path  # 再读取输出目录下的 SKILL.md（可选：acdev skills install）
bun install --frozen-lockfile
acdev check --platform linux
acdev build
```

本机 `~/.acdev/bin/acdev` 和公开发行端点 [`latest`](https://pkgs.dopame.ai/acdev/latest)核对时都是 **1.2.3**；[模板 CI](https://github.com/0x00-Migration/app-twenty-veithly/blob/1a64bc2fc2a74d3b6cb61d8a275c5d6a8cbf56ba/.github/workflows/check.yml)与此前 SnapOtter 自测用的官方 ISO 使用 **0.1.3**。本机用 1.2.3 执行 `acdev check --platform linux`，模板配置通过，但提示 `package.json` 仍引用 0.1.3 的 SDK；先确认兼容目标，再决定是否升级依赖和 CI。主办方按 12 月 4 日开赛时的 Dopame OS 定版，向[官方答疑](CONTEST.md#官方入口)核对确切系统、配套运行时和安装方式。未确认前，让核心流程能在没有新版总管模块的环境启动。

当前是模板，`acde.config.jsonc` 里的 `my-app` 还不是 Twenty。先验模板工具链，再改 `id: "twenty"`、显示名与图标，设置页面与后台入口。只改源码配置；`.acde/` 是生成物。Linux x86_64 为首要打包自测目标；Apple Silicon 上的宿主窗口可快速调 UI，但不能直接运行 Linux x86_64 随包程序。用 Linux amd64 构建和跑真实包，构建命令与版本写进 README 和 CI。

## Twenty 的迁移顺序

1. **先跑上游社区版，再定迁移边界。** 按 [Twenty 上游手册](TWENTY-UPSTREAM.md)选定并验证一个发布版本，固定 commit、工具链及锁文件。建议 `upstream/` 固定版本、`patches/` 记录改动、`src/` 安放适配、根目录保留许可证和署名。保留上游页面、数据模型、API 与 worker；不能用仿制数据或只会显示的样例替代 CRM 功能。
2. **接上 app 私有后端。** 页面和 GraphQL/API、上传、实时连接按实际路由做同源访问；逐条验证代理、Cookie/登录刷新、Host/CORS 与 WebSocket。赛事指南给出的页面来源是 `http://acde.local`；不要假定浏览器开发地址、`http://localhost:3000` 或普通跨域配置在运行时也成立。Node/Bun 入口的 `listen(port)` 通常由 acdev 把流量映射到 `$ACDE_APP_SOCKETS/<port>.sock`，不能用裸 TCP `curl localhost:<port>` 来验这个入口。排错用 `acdev network`，或用 `curl --unix-socket <实际路径> http://localhost/<实际接口>` 测 Unix 套接字。
3. **把依赖打进包。** PostgreSQL、Redis 由应用以普通用户启动；根据固定版本查扩展和驱动支持。优先用 `ACDE_APP_SOCKETS` 下的短文件名，PostgreSQL 客户端指向套接字目录，Redis 优先显式 socket path。确实只支持 TCP 的随包程序才绑定 `127.0.0.1` 的启动时空闲端口并传给客户端，不监听公网。把迁移、扩展、运行时动态加载文件、Linux 原生程序及其依赖列进 `backend.files`，按 `import.meta.dir` 找资源，保留执行位；核对 Linux amd64 ELF、动态链接、原生扩展 ABI 与许可证。Docker 只用于构建或验证，装好应用后五项核心不能靠 Docker、预装数据库或云账号续命。
4. **管理进程与持久化。** 按项目卡用同一后台包的不同模式启动 server/worker，例如 `spawn(process.execPath, [process.argv[1], '<模式>'])`（模式名与 preload 参数由实现验证）。DB、上传和每实例的持久配置写 `ACDE_APP_DATA`，不写安装目录、不提交密钥。首次初始化要幂等；等 DB 和队列就绪再跑迁移、启动服务并开放界面。关闭时停 worker/API 和随包服务，避免孤儿进程和数据库未正常落盘；重新打开应读取同一份数据和设置。
5. **用运行时测 Web 兼容。** acdev 不是 Chromium。优先证实工作区注册/登录、文件选择→CSV 预览与导入、看板拖放及持久化。留意浏览器 API（Service Worker、WebRTC、部分 Web Crypto）、`confirm()` / `prompt()`、地址栏或新窗口假设；在目标运行时确认缺的能力再改，用页面内对话框和具名控件，外部链接按系统方式打开。若需要本机文件权限，只声明业务用到的能力。

## 调试和验包

在项目目录运行 `acdev dev`；不需要窗口时用 `acdev dev --headless`。在另一终端进入同一目录，等 `acdev webs` 列出应用页，再检查界面和日志：

```sh
acdev webs
acdev inspect
acdev console --level errors
acdev network --failed
acdev shot twenty -o twenty-dev.png  # id 已改为 twenty，且窗口就绪后
acdev stop
```

新增 `*.e2e.ts` 时用 `acdev test` 做语义驱动的端到端回归；活动窗口用 `acdev inspect` / `acdev act`。`acdev dev` 只用于开发，`acdev install` 用于本机从源码构建并安装；最终 README 需要给出干净 Dopame 系统上已验证的装包、启动器入口和首次使用步骤。

用独立 x86_64 Dopame 环境验包。新版 SDK 的 `acdev vm fetch` / `acdev vm start` 可获取镜像并启动测试 VM，参见 [VM 命令](https://docs.dopame.ai/zh/reference/cli/#acdev-vm)及 `acdev vm --help`；`fetch` 跟随最新镜像，不等于开赛锁定镜像。此前 SnapOtter 自测使用的是[官方 x86_64 ISO（2026-11-22）](https://dl.0x00.community/iso/dopameos-20261122T062717Z-x86_64.iso)，仅供复现旧运行时。Apple Silicon 上注意 guest 架构和图形适配，优先用可运行 Vulkan 的 x86_64 环境；不要停用或覆盖用户正在体验 SnapOtter 的 VM。具体证据见[验收单](ACCEPTANCE.md)。

总管部分在核心稳定后做：让评测能通过角色和名称找到按钮、输入框、对话框、状态与看板操作。给 `acde.config.jsonc` 添加至少三个 `actions` 声明，覆盖三项核心；在页面用 `acde:actions` 注册处理函数，校验参数、处理错误与取消。
`acdev action twenty <动作名> '<JSON>'` 可测动作是否返回真实结果，不代表系统总管已经审批或正式计分。旧运行时未提供该模块时，应仍可正常启动核心界面。

## 本机已有参考

与 `app-twenty-veithly` 并列的 `app-snapotter-veithly/` 是只读参考：`README.md`（离线构建/验收）、`src/server.ts`（进程、私有套接字和退出）、`scripts/stage-native.sh` / `scripts/test-package.sh`（Linux 打包及重启测试）、`src/desktop/actions.js`（可选加载）。可借鉴方法，Twenty 的 DB 扩展、上游 Node 版本和 worker 生命周期以本项目验证为准。没有本机副本可读[公开 SnapOtter 源码](https://github.com/0x00-Migration/app-snapotter-veithly/tree/3c8948479436ab05f92e6420a1a2fc7571f4c57e)。
