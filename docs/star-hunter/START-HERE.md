# Twenty：给接手者的 Star Hunter 文档

目标是把 [Twenty CRM](https://github.com/twentyhq/twenty) 迁移到 Dopame OS。优先跑通真正的注册、CRM 和 CSV 流程，并达到赛事「优秀」门槛；核心稳定后再做加分项。

**先核对 1.2.3 工具链与独立系统身份：** 阅读 [TARGET-1.2.3.md](TARGET-1.2.3.md)。安装系统必须通过 `node scripts/qa/target-version.mjs --installed`：同时检查控制端及客户机 acdev/SDK/配对运行时 1.2.3，以及固定官方镜像的系统包版本和实际进程哈希。acdes 独立编号，不要求与 acdev 数字相同；旧 1.1.1 VM 不再使用，原数据保留。

**当前入口：** 先读[根 README](../../README.md)、[最新进度](PROGRESS.md)和
[860be07 安装验收证据](evidence/release-860be07/README.md)，不要把以下原始开工背景当成当前模板状态。
生产源码 `860be07` 的独立构建 `48110054018` 和安装系统双轮测试 `48111305287` 均成功：普通用户干净安装、新账号与工作区、两轮核心业务、两次完整重启与数据回查。声明 `heapMb:512`，已测系统派生有限的 2 GiB 进程组策略。
同一发布包的[原生复验](evidence/release-860be07/native/suite.txt)已通过双轮业务、两次重启、四项工具和四个开发动作，QA 脚本与 `707cc37` 一致，89 项单元测试通过。真实 Dopa 操作与系统审批另行记录。
后续只复验实际改动影响的范围，保留已有测试数据、不可变归档及失败记录，不重复造账号或覆盖安装。

接手基线：`app-twenty-veithly` 克隆时为官方模板 `1a64bc2`，没有 Twenty 上游代码或移植包。先看当前 `git status`、`git log`，保留其他人已经做的改动。[Issue #194](https://github.com/0x00-Migration/enroll/issues/194#issuecomment-7384207956) 已认领，`veithly` 有比赛仓库写权限。**北京时间 12 月 6 日 00:04 前至少推送一次；12 月 10 日 23:59:59 前提交最终 `main`。**

## 按工作顺序读

1. [参赛规则与提交清单](CONTEST.md)：报名、认领证据、赛程、计分、质量门槛和官网入口。参赛者先确认正式报名。
2. [Dopame OS / acdev 开发手册](DOPAME-DEV.md)：官方 SDK 全文入口、本机检查、前后端适配、随包服务、平台兼容、调试、安装和总管。
3. [Twenty 上游手册](TWENTY-UPSTREAM.md)：版本与许可证、源码结构、开发 / 自托管基线、数据库与队列、CRM 操作及原文。先把固定上游版本的工作区创建跑通，再接进 acdev，形成第一个可检查的提交。
4. [五项验收单](ACCEPTANCE.md)与 [CSV 样例](fixtures/companies.csv)：从干净安装和窗口交互开始，检查记录变化、两轮稳定性和重启持久化。
5. [最终提交 README 模板](SUBMISSION-README.template.md)：用实测结果填写并放到仓库根目录；用远端 `main` 和对应提交的构建验证交付。

正式报名已在本人已有 `veithly` 会话的官方页面确认，见[最小回执](evidence/published-2177a16/registration-status.json)，不要重复报名。仍需与主办方确认适用的正式评测系统和总管能力；项目继续固定用户要求的 1.2.3 配对工具链，不自行追随 latest。已采用的社区上游和构建输入以 `upstream.lock.json` 为准。

## 交给新 Agent 的第一条消息

在 T3 Code 或其他编辑器打开 `app-twenty-veithly`，选**本地现有目录**作为工作区（不是从初始远端另建 worktree）。这些文档和公开证据已跟随本地提交；远端是否含迁移必须单独核对。干净工作区不应依赖忽略提交的 `build/`、`vendor/`、`.acde/` 或带凭据的 `artifacts/`。

```text
接手当前仓库的 Twenty → Dopame OS Star Hunter 迁移。先读 docs/star-hunter/START-HERE.md、
根 README、PROGRESS.md 和最新提交级证据，核对实际 Git 状态，不从模板重新迁移。
当前安装验证生产应用是 860be07；先核对最新 main、远端 CI 与发布证据，保留既有数据和包，不重复重做已通过的干净安装双轮；工具/动作与真实总管验收分开记录。
acdev/SDK/配对开发运行时仅使用 1.2.3；先通过 target-version.mjs 的工具链及固定官方镜像身份检查。acdes 独立编号，不改写版本；旧 1.1.1 镜像不再用于验收，本地 approved:false 不算总管审批。
平台安全拒绝不能换通道绕过；缺少正常交互或有效模型连接时明确记录，不伪造结果。
新增应用改动要重新做提交级复建与对应业务回归，再更新 README 和证据。
检查最新 Git 状态、首次推送时限和最终 main 的截止时间。只改 Twenty，SnapOtter 只读。
没有我的明确授权时，先报告可推的 commit 和检查结果，不代我推送。
```
