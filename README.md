# Twenty CRM for Dopame OS

将 **Twenty 社区版 v0.32.0** 迁移为 Dopame OS 本地应用，随包提供 PostgreSQL、Redis、Twenty API 和后台 worker。安装后从 **应用 → Twenty CRM** 打开，使用本地邮箱密码创建账号与工作区，完成公司、联系人、商机、看板、自定义字段和 CSV 导入。

**赛事环境：`acdev 1.2.3-ces.11` / 12 月 9 日 x86_64 修复镜像。** 实装 `707cc37` 的比赛包后，五项核心功能通过，同一工作区运行两轮、两次退出重开后数据仍可读回。原 `1.2.3` 的独立验证见[发布记录](docs/star-hunter/evidence/release-860be07/README.md)。

## 版本与运行环境

| 组件 | 固定版本或配置 |
| --- | --- |
| Twenty 社区版 | `v0.32.0` / `9cb4093b264af2a4f2edc8d2497fcd1e63a089d0` |
| 目标架构 | Linux x86_64 |
| acdev CLI / SDK / 配对开发运行时 | 构建支持 **1.2.3-ces.11** 或 **1.2.3**，三者版本须相同，契约级别 1 |
| 构建及开发测试 Bun | **1.4.5** |
| 历史安装集成镜像 | `dopameos-20261205T020004Z-x86_64.qcow2`，按 SHA-256 固定 |
| 赛事修复镜像 | `dopameos-20261209-1-x86_64.qcow2`，acdes `0.2.1-ces.15`、系统 Bun `1.4.4` |
| 应用资源声明 | `heapMb:512`；已测系统据此设置有限的 **2 GiB** 进程组上限 |

[upstream.lock.json](upstream.lock.json) 固定上游 Git tree、锁文件、许可证和构建镜像；[目标检查](docs/star-hunter/TARGET-1.2.3.md)与 [system-target.mjs](scripts/qa/system-target.mjs)记录工具链和安装系统身份。

## 安装

取得本仓库成功 **Check and build** 工作流的 `package-<提交 SHA>` 制品，或使用下方源码构建流程生成归档。安装文件包含应用包、安装脚本和 `.sha256` 校验文件。

以下以自行归档的 `twenty-linux-x64.tar.gz` 为例；CI 归档名带完整提交 SHA，请使用其实际文件名及对应校验文件。

```sh
sha256sum -c twenty-linux-x64.tar.gz.sha256
mkdir twenty-linux-x64
tar -xzf twenty-linux-x64.tar.gz -C twenty-linux-x64
cd twenty-linux-x64
sh install-package.sh .
```

在普通桌面用户下安装，不使用 `sudo`。随后从 **应用 → Twenty CRM** 启动。首次打开会显示数据库初始化、迁移、API 和 worker 启动进度，服务就绪后进入真实 CRM 登录页。无需现场安装 PostgreSQL、Redis、Docker 或构建工具，也无需手工初始化数据库。

安装位置为 `~/.local/share/acde/packages/twenty`，或 `XDG_DATA_HOME` 对应目录。安装器保留执行位和包内相对链接；已有同名安装时不会自动覆盖。

### 数据与升级

数据库、Redis AOF、上传文件及每实例签名配置保存在本应用私有数据目录。适配层检查实际持久挂载，使用 `ACDE_APP_DATA` 或系统挂载的 `acde/files/twenty/backend`，并保存布局标记；连接套接字使用 `ACDE_APP_SOCKETS`。安装目录保持只读。

升级前完整关闭应用，备份日志与布局标记指向的数据目录，并归档旧应用包，再安装新包。已有账号、签名配置和业务数据不会被安装器重置。当前版本已验证同工作区双轮记录、自定义字段、CSV 数据及日期偏好跨完整服务重启保留。

## 从干净源码构建

构建机需要 Git、Node.js 22.3+、Bun 1.4.5、acdev `1.2.3-ces.11` 或 `1.2.3`，以及可构建和运行 `linux/amd64` 的 Docker / Buildx。建议为构建环境提供至少 6 GB 内存和足够磁盘。首次构建联网获取固定上游、冻结依赖和固定镜像；Docker 只用于构建及隔离测试。

Ubuntu 24.04 构建主机需要以下 SDK 原生运行库，与 CI 一致：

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
git checkout main
node scripts/qa/target-version.mjs --build # 核对 CLI、SDK、配对运行时和 Bun
bun --version                       # 1.4.5
bun install --frozen-lockfile
bun run build                       # 固定源码、服务、前后端、检查、打包、载荷审计
bun run test:package                 # 断网、普通用户、只读包、真实业务及持久化
sh scripts/archive-package.sh artifacts/twenty-linux-x64.tar.gz
```

验证任意提交的独立源码复建：

```sh
sh scripts/verify-clean-source.sh HEAD
```

`build/`、`vendor/`、`public/`、`.acde/` 均由源码重建；`.acde-sdk/` 保留固定的 1.2.3 类型声明。CES 打包时会提示声明版本不同；实际构建和运行仍使用 CES 工具链。Yarn 使用冻结锁文件、校验和及 TLS 检查，下载缓存位于 `.cache/yarn`；可用 `TWENTY_YARN_CACHE` 指定绝对缓存路径。

## 随包服务

| 服务 | 版本 | 启动、通信与持久化 |
| --- | --- | --- |
| PostgreSQL | 16.16 | 普通用户 `initdb`；私有 Unix socket，不监听 TCP；`postgres/` 数据目录，社区核心使用 `uuid-ossp`。 |
| Redis | 7.2.17 | 前台运行，`port 0`，私有 `r.sock`；`redis/` 内 AOF 持久化，`noeviction`。 |
| Twenty API / worker | v0.32.0 | 同一 `twenty.cjs` 打包文件按模式启动；API 经私有 socket 访问，worker 处理真实队列。 |
| 本地应用入口 | 本仓库适配层 | 同源代理、服务就绪检查、上传存储和持久签名配置；退出时关闭后台及随包服务。 |

核心功能使用本地邮箱密码，无云端账号依赖；遥测与分析默认关闭。邮件、OAuth、远程数据源等外部集成的覆盖范围见[验证范围](docs/star-hunter/REMAINING-GATES.md)。

## 五项核心功能

| 功能 | 操作与核对 |
| --- | --- |
| 账号与工作区 | 首次打开选择邮箱注册，设置工作区名称和个人资料，进入 Companies。 |
| 公司、联系人、商机关联 | 分别创建 `QA Harbor Labs`、`QA Lin`、`QA Renewal`，通过关系选择器关联；重新打开详情核对实际记录链接。 |
| 商机看板拖放 | 打开 Opportunities → By Stage，将商机从 New 拖到 Meeting，核对目标列与详情阶段，刷新后再查。 |
| 自定义字段 | Settings → Data model → Companies 新建 TEXT 字段 `QA Source Note`，填写 `Showroom`，重新打开确认。 |
| CSV 导入 | Companies 中选择[示例 CSV](docs/star-hunter/fixtures/companies.csv)，通过原生文件选择器打开，手动映射公司名称及员工数；核对两条新增记录及 `12`、`34`。 |

完成一轮后保存日期偏好，完整退出再打开；在同一工作区用另一批名称执行第二轮，然后再次重启回查两轮数据。[完整验收步骤](docs/star-hunter/ACCEPTANCE.md)提供可重复的检查路径。

## 四项新增本地功能

登录后点击左下角 **Dopame tools → Load workspace data**。工具读取当前已登录工作区的真实 CRM API，计算和文件处理在本机完成。

| 功能 | 使用方式与输出 |
| --- | --- |
| 核心快照与变化审阅 | Snapshot → Save core snapshot；修改测试记录、重新加载后 Compare saved snapshot，查看新增、变化及当前快照中缺失的记录，并保存差异。 |
| 分币种加权收入情景 | Forecast 中编辑阶段概率，保存情景和报告；MEETING 的 USD 120 在 60% 假设下输出 USD 72，EUR 单独计算，不自动换汇。 |
| 逾期及长期未更新商机跟进 | Follow-ups 中设置天数并创建关联任务；重复操作复用同一任务及关系，保留原到期日。 |
| 跨对象关系检查 | Relationships 检查公司与联系人不一致、关联缺失等情况，可保存只读审阅报告。 |

快照覆盖活跃公司、联系人、商机及自定义 TEXT 字段，每对象最多 5000 条、文件最多 20 MiB；它是业务数据审阅文件，不是数据库备份，不执行恢复或删除。跟进任务使用当前设备保存的稳定 ID。与固定上游的区别、复验步骤及数据范围见[功能对照表](docs/star-hunter/FEATURE-DELTA.md)。

## 总管与应用动作

界面提供具名按钮、输入框、关系控件、看板列和导入对话框；记录行提供稳定的 **Open record** 入口。应用声明以下四个动作：

| action | 用途 | 风险声明 |
| --- | --- | --- |
| `workspace_status` | 读取已登录工作区 ID、名称与状态，不返回凭据。 | `readOnly` |
| `create_crm_bundle` | 创建并关联公司、联系人和商机；调用者提供稳定 UUID，相同输入可续做，冲突不覆盖。 | `risky` |
| `set_opportunity_stage` | 按预期原阶段更新商机；过时阶段拒绝，同目标重复调用不再次写入。 | `risky` |
| `set_company_text_field` | 创建自定义 TEXT 字段、填写并回读；校验字段定义及工作区。 | `risky` |

先调用 `workspace_status` 获取当前工作区 ID。三个写入动作均要求 `expectedWorkspaceId`，服务端会核对该 ID 与登录会话。系统根据 `risky` 声明及当前策略决定是否需要审批。查看[参数定义](acde.config.jsonc)和[开发调用示例](scripts/qa/native-actions.mjs)。

## 验证结果

| 范围 | 对应结果 |
| --- | --- |
| 源码构建与离线包 | [`860be07` 构建](https://github.com/0x00-Migration/app-twenty-veithly/actions/runs/48110054018)通过前后端编译、载荷审计、普通用户安装、数据库与队列及完整重启测试。 |
| 干净安装与核心业务 | [安装系统测试](https://github.com/0x00-Migration/app-twenty-veithly/actions/runs/48111305287)通过普通用户安装、系统启动器、新账号与工作区、双轮关联记录、真实拖放、自定义字段和原生 CSV 导入。 |
| 数据与资源 | 两次完整退出重开后两轮数据和日期偏好保留；三次服务就绪／关闭成对，系统有限资源策略与清单声明一致，采样无 OOM。 |
| 发布包原生复验 | [同一发布包](docs/star-hunter/evidence/release-860be07/native/suite.txt)在 1.2.3 原生开发运行时通过双轮业务、中文 CSV、四项本地工具、四个开发动作和两次完整重启。 |
| CES 源码复建 | `1.2.3-ces.11` 下 90 项单测、实际前后端构建及离线包测试通过。重建包在修复镜像中从系统启动器打开，读回两轮已有记录和设置。 |

查看[重启后的应用画面](docs/star-hunter/evidence/release-860be07/installed/final-restored-screen.png) · [发布验证与测试范围](docs/star-hunter/evidence/release-860be07/README.md) · [QA 指南](scripts/qa/README.md)

## 迁移实现

`patches/` 保存社区版筛选、原生运行时及前端适配；`scripts/` 固定源码、构建前后端和随包服务，并审计生成包；`server.js` 与 `src/native-services.mjs` 管理私有服务、就绪和关闭；`src/dopame/` 实现本地工具与工作区隔离的业务动作。

前端使用真实上游 React 页面，资源从包内加载；API、worker、迁移共用同一后端产物。原生 ELF 使用包内相对 RUNPATH，生产依赖按冻结版本归集并随包保留许可。请求写入不因网络错误自动重发，已有账号、工作区与签名配置不被重建。

## 原项目与许可证

原项目为 [Twenty](https://github.com/twentyhq/twenty)，固定版本和完整哈希见 [upstream.lock.json](upstream.lock.json)。上游许可证保存在 [licenses/Twenty.txt](licenses/Twenty.txt)，新增适配代码以 [AGPL-3.0-only](LICENSE) 发布，第三方依赖继续遵循各自许可证。

社区交付排除上游带 `@license Enterprise` 标记的 55 个源文件，不提供企业 SSO。生成包的 `THIRD-PARTY-PACKAGES.json` 记录随包依赖版本、许可及适配信息。

## AI 工具

使用 ChatGPT 与 MacMCPX 完成源码核查、迁移、回归测试及文档；Dopa 和隔离的本地 Qwen3-4B 用于独立工具发现与只读检查。测试使用合成 CRM 数据，公开证据按文件白名单归档，不包含数据库、登录凭据或模型密钥。
