# Twenty：给接手者的 Star Hunter 文档

目标是把 [Twenty CRM](https://github.com/twentyhq/twenty) 迁移到 Dopame OS。优先跑通真正的注册、CRM 和 CSV 流程，并达到赛事「优秀」门槛；核心稳定后再做加分项。

**当前入口：** 先读[根 README](../../README.md)、[最新进度](PROGRESS.md)和
[e050c72 验收证据](evidence/release-e050c72/README.md)，不要把以下原始开工背景当成当前模板状态。
e050c72 已完成独立全量复建、33 项单元测试、真实 1.2.3 同工作区双轮 UI、动作/四项工具及两次重启。
旧 OS 也已完成安装、启动器、服务就绪和初始化存储重启检查；其业务输入与真实总管仍有明确阻塞。
后续只复验实际改动影响的范围，保留已有测试数据、不可变归档及失败记录，不重复造账号或覆盖安装。

接手基线：`app-twenty-veithly` 克隆时为官方模板 `1a64bc2`，没有 Twenty 上游代码或移植包。先看当前 `git status`、`git log`，保留其他人已经做的改动。[Issue #194](https://github.com/0x00-Migration/enroll/issues/194#issuecomment-7384207956) 已认领，`veithly` 有比赛仓库写权限。**北京时间 12 月 6 日 00:04 前至少推送一次；12 月 10 日 23:59:59 前提交最终 `main`。**

## 按工作顺序读

1. [参赛规则与提交清单](CONTEST.md)：报名、认领证据、赛程、计分、质量门槛和官网入口。参赛者先确认正式报名。
2. [Dopame OS / acdev 开发手册](DOPAME-DEV.md)：官方 SDK 全文入口、本机检查、前后端适配、随包服务、平台兼容、调试、安装和总管。
3. [Twenty 上游手册](TWENTY-UPSTREAM.md)：版本与许可证、源码结构、开发 / 自托管基线、数据库与队列、CRM 操作及原文。先把固定上游版本的工作区创建跑通，再接进 acdev，形成第一个可检查的提交。
4. [五项验收单](ACCEPTANCE.md)与 [CSV 样例](fixtures/companies.csv)：从干净安装和窗口交互开始，检查记录变化、两轮稳定性和重启持久化。
5. [最终提交 README 模板](SUBMISSION-README.template.md)：用实测结果填写并放到仓库根目录；用远端 `main` 和对应提交的构建验证交付。

还需要确认的两件事：参赛者在[报名页](https://0x00.community/zh-CN/events/star-hunter/register/)的报名状态；主办方在开赛日固定的 Dopame OS 版本、安装入口和总管能力是否开启。选定 Twenty 上游版本之前，候选资料不能当成已经采用或跑过的版本。

## 交给新 Agent 的第一条消息

在 T3 Code 或其他编辑器打开 `app-twenty-veithly`，选**本地现有目录**作为工作区（不是从初始远端另建 worktree）。这些文档和公开证据已跟随本地提交；远端是否含迁移必须单独核对。干净工作区不应依赖忽略提交的 `build/`、`vendor/`、`.acde/` 或带凭据的 `artifacts/`。

```text
接手当前仓库的 Twenty → Dopame OS Star Hunter 迁移。先读 docs/star-hunter/START-HERE.md、
根 README、PROGRESS.md 和最新提交级证据，核对实际 Git 状态，不从模板重新迁移。
当前已验证应用是 e050c72；保留既有数据和包，完成剩余正式系统业务及真实总管验收。
使用 1.2.3 配对工具链；旧镜像的 acdes 1.1.1 必须如实单列。本地 approved:false 不算总管审批。
平台安全拒绝不能换通道绕过；缺少正常交互或有效模型连接时明确记录，不伪造结果。
新增应用改动要重新做提交级复建与对应业务回归，再更新 README 和证据。
检查最新 Git 状态、首次推送时限和最终 main 的截止时间。只改 Twenty，SnapOtter 只读。
没有我的明确授权时，先报告可推的 commit 和检查结果，不代我推送。
```
