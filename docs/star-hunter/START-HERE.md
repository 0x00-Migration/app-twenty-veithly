# Twenty：给接手者的 Star Hunter 文档

目标是把 [Twenty CRM](https://github.com/twentyhq/twenty) 迁移到 Dopame OS。优先跑通真正的注册、CRM 和 CSV 流程，并达到赛事「优秀」门槛；核心稳定后再做加分项。

接手基线：`app-twenty-veithly` 克隆时为官方模板 `1a64bc2`，没有 Twenty 上游代码或移植包。先看当前 `git status`、`git log`，保留其他人已经做的改动。[Issue #194](https://github.com/0x00-Migration/enroll/issues/194#issuecomment-7384207956) 已认领，`veithly` 有比赛仓库写权限。**北京时间 12 月 6 日 00:04 前至少推送一次；12 月 10 日 23:59:59 前提交最终 `main`。**

## 按工作顺序读

1. [参赛规则与提交清单](CONTEST.md)：报名、认领证据、赛程、计分、质量门槛和官网入口。参赛者先确认正式报名。
2. [Dopame OS / acdev 开发手册](DOPAME-DEV.md)：官方 SDK 全文入口、本机检查、前后端适配、随包服务、平台兼容、调试、安装和总管。
3. [Twenty 上游手册](TWENTY-UPSTREAM.md)：版本与许可证、源码结构、开发 / 自托管基线、数据库与队列、CRM 操作及原文。先把固定上游版本的工作区创建跑通，再接进 acdev，形成第一个可检查的提交。
4. [五项验收单](ACCEPTANCE.md)与 [CSV 样例](fixtures/companies.csv)：从干净安装和窗口交互开始，检查记录变化、两轮稳定性和重启持久化。
5. [最终提交 README 模板](SUBMISSION-README.template.md)：用实测结果填写并放到仓库根目录；用远端 `main` 和对应提交的构建验证交付。

还需要确认的两件事：参赛者在[报名页](https://0x00.community/zh-CN/events/star-hunter/register/)的报名状态；主办方在开赛日固定的 Dopame OS 版本、安装入口和总管能力是否开启。选定 Twenty 上游版本之前，候选资料不能当成已经采用或跑过的版本。

## 交给新 Agent 的第一条消息

在 T3 Code 或其他编辑器打开 `app-twenty-veithly`，选**本地现有目录**作为工作区（不是从远端新建 worktree）。这些文档还没进 Git 提交；如果接手者用新 worktree 或另一台机器，把 `AGENTS.md` 和 `docs/star-hunter/` 放到对方的 Twenty 仓库，保留相对路径。

```text
接手当前仓库的 Twenty → Dopame OS Star Hunter 迁移。先读 docs/star-hunter/START-HERE.md，
按里面的官方文档和验收单开工。第一个里程碑：固定社区版上游，在 Dopame 目标架构上
验证应用和随包服务启动、创建工作区，准备可从干净源码复建的首个实质提交。
随后完成五项核心和优秀复验，再做可举证的加分项，用提交模板完善 README。
检查最新 Git 状态、首次推送时限和最终 main 的截止时间。只改 Twenty，SnapOtter 只读。
没有我的明确授权时，先报告可推的 commit 和检查结果，不代我推送。
```
