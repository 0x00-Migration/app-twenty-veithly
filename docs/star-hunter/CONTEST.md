# Star Hunter 参赛规则与提交清单

本页依据 **2026-12-04（北京时间）** 的公开规则整理。赛程和验收如有更新，以主办方公告为准；项目迁移细则见推荐清单页。

## 官方入口

本次通过本机浏览器读到了[主办方飞书 FAQ](https://xcnv4iceks69.feishu.cn/wiki/AAzswuConiBvCRkBSimc2ZXynpf?from=from_copylink)。Q3 确认认领后 48 小时内至少推送一次；Q5–Q8 确认 README 模板、截止时 `main`、源码重新打包及干净系统验收要求。Q7 的页面文字建议最新版 acdev（写作 2.0.7）；**本仓库仍遵循参赛者明确提供的赛事稳定版要求，固定 SDK 和运行时 1.2.3，不自动升级。**本地检查、容器 API 测试和正式验收分开记录。

- [赛事主页](https://0x00.community/zh-CN/events/star-hunter/)：[赛程](https://0x00.community/zh-CN/events/star-hunter/#timeline)、[验收与质量等级](https://0x00.community/zh-CN/events/star-hunter/#review)、[计分与奖项](https://0x00.community/zh-CN/events/star-hunter/#scoring)、[答疑渠道](https://0x00.community/zh-CN/events/star-hunter/#resources)。
- [正式报名](https://0x00.community/zh-CN/events/star-hunter/register/)：单人参赛，用本人 GitHub `veithly` 登录，确认页面显示「你已经报名」。报名开放至正式赛截止。认领和接受邀请不等于报名；目前未核实报名状态。
- [选手指南](https://0x00.community/zh-CN/events/star-hunter/guide/)：安装工具、开发、项目结构、README 模板、总管动作、提交。
- [Twenty 项目卡](https://0x00.community/zh-CN/events/star-hunter/projects/#sh-019)：认领 ID `twenty`，A 档；卡片规定打包 PostgreSQL、Redis，server 和 worker 由同一个打包文件换模式拉起，不带企业版目录。另见[迁移前先读](https://0x00.community/zh-CN/events/star-hunter/projects/#notes)和[加分项](https://0x00.community/zh-CN/events/star-hunter/projects/#bonus)。
- [Twenty 官方认领回执 #194](https://github.com/0x00-Migration/enroll/issues/194#issuecomment-7384207956) · [公开比赛仓库](https://github.com/0x00-Migration/app-twenty-veithly) · [Actions](https://github.com/0x00-Migration/app-twenty-veithly/actions)。认领归 `veithly`，协作邀请已接受，不需要再开 issue。

## 最先处理的两个时间点

| 时间（北京时间） | 要做的事 |
| --- | --- |
| **2026-12-06 00:04 前** | `veithly` 须至少向 Twenty **比赛仓库**推送一次，避免 48 小时未推送被收回。[官方回收脚本](https://github.com/0x00-Migration/enroll/blob/main/idle.py)按参赛者在该仓库的分支推送记录检查。优先准备可检查的实质改动；未获代推授权时，把待推提交交给 `veithly` 本人。 |
| **2026-12-10 23:59:59 前** | 最终版到比赛仓库 `main`，以 GitHub 记录的推送时间为准。核对远端提交和对应 CI；不要把首推、分支、PR 或本地提交当成最终提交。 |

官方赛程：12 月 4 日开赛；12 月 11–15 日验收，12 月 15 日公布，12 月 16 日申诉，12 月 17 日终审。最新规则每人最多认领 3 个、每项目最多 3 人；本次只做已认领的 Twenty，保留 SnapOtter。

## 怎么算过、怎么算分

1. **合格门槛：** 评测 Agent 在干净的 Dopame OS 安装后逐项验五项核心功能，两位工程师复核；任何一项缺失都不通过。只预装项目卡列出的「现场安装」服务；Twenty 卡片把 PostgreSQL、Redis 列为随包组件。评测可以联网，但要选手提供第三方密钥的功能不计入核心项。验收失败不能改了重交。
2. **优秀门槛：** 五项核心都通过，并同时做到一次装好（不用手动补依赖、改配置、敲命令）、重启后数据和设置不丢、两轮核心流程稳定、README 与实际一致。第二轮沿用第一轮数据；白屏、卡死、长时间无反馈、未处理异常等都要记录。详见[本地验收清单](ACCEPTANCE.md)。
3. **排名：** 只有「优秀」项目计分，个人所有优秀项目累计。Twenty 为 A 档 30 分；总管能操作 +10，能直接调用 +15，新功能每项 +5（最多四项），单项理论上限 75。直接调用按选手指南至少声明三个功能、覆盖三条核心项；是否开始评该项以及支持版本看赛事公告。总管审批实测与本地 `acdev action` 分开记录。同分以截止前最后一次推到 `main` 的时间为准，早的排前。

## 提交前

- [x] 比赛仓库已收到 `veithly` 的首次实质推送：2026-12-05 14:26:15（北京时间），`main` 为 `2177a16`，对应 GitHub CI 全部通过；见[发布证据](evidence/published-2177a16/README.md)。
- [x] 正式报名已独立确认：2026-12-05 在本人已有 `veithly` 浏览器会话中，官方页面显示“你已经报名”，且列出 Twenty 认领；没有提交或修改报名信息。见[最小状态回执](evidence/published-2177a16/registration-status.json)，不公开邮箱、微信等个人字段。
- [ ] 保留原项目许可证和署名，按原许可证公开改动；不带企业版目录、私密开发资料、密码、令牌或真实 CRM 数据。AI 可以用，README 记录实际使用的工具；主办方未公开资料不交给外部 AI。
- [ ] 用[提交 README 模板](SUBMISSION-README.template.md)整理仓库根目录 `README.md`，写清安装与使用、上游版本和许可证、改动、服务版本与通信、五项验收、已知限制、AI 工具。宣称的加分项逐项给出步骤和证据。
- [ ] 在隔离、干净的目标环境按最终源码重建、装包、走两轮核心并验证重启。记录 `main` 提交、构建步骤、Dopame OS 和运行时版本、最小证据。CI 通过或能下载包只说明该次构建；官方会按截止时 `main` 重新打包。
- [ ] 到截止前把经过验证的最终版本推到赛事仓库 `main`。不强推、不删 `main`；作品不另填提交表，也不要求演示视频。需要问版本、安装或评测细节，用赛事页的公开[答疑渠道](https://0x00.community/zh-CN/events/star-hunter/#resources)。

最终提交时，先在本地 `main` 核对最终提交与 `origin` 地址，再由有权限的 `veithly` 执行 `git push origin main`。用 `git ls-remote origin refs/heads/main` 核对远端提交与本地 `git rev-parse HEAD` 一致；提供远端提交链接和同一提交的 Actions 结果。

[精选攻略奖](https://0x00.community/zh-CN/events/star-hunter/#scoring)另有公开发布、话题和截止要求，是可选奖项，不是 Twenty 的作品提交步骤。
