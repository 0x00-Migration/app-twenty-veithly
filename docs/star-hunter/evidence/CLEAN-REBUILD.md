# 干净源码复建记录

## `e050c72f8b146f154c86bf0a154e6eb9ba6fd8ec`

从该提交的 `git archive` 导出全新目录；只复用核对固定 commit/tree 的原始 Git
对象和冻结依赖的下载归档，不复制 `node_modules`、前端、后端、原生载荷或 `.acde`。
冻结 Bun/Yarn 安装、33 项单元测试、真实 React 前端、统一 server/worker/migrate
后端、真实 TypeScript 编译和按需 SDK 回归、acdev 1.2.3 检查与打包均通过。
载荷审计 54,736 个文件、3,095 个包内链接；两种非 root 用户安装、两轮原生服务、
完整 CRM/action/tool API 与重启持久化全部通过。最终命令退出 **0**，不是 build-only。

对应实际包又完成一整套新账号原生窗口验收，包含同工作区双轮和两次完整重启，
独立脚本退出 **0**。两套结果及包哈希见
[e050c72 证据目录](release-e050c72/README.md)。原始本地构建日志
`artifacts/clean-e050c72.log`，退出码 `artifacts/clean-e050c72.exit`。

其后的文档与 QA 编排提交没有改变该应用的前端、后端、依赖或原生服务输入。
上游 peer dependency、Rollup 注释、大 chunk/后端体积警告保留，未声明上游全量
TypeScript/ESLint checker 通过。正式 OS 的完整业务与真实总管验收仍单独记录。

## `fa8b416ec057c9d0ba1986a606cba6f8a952e3e5` — 初始化保护后的完整复建

该提交从新的 `git archive` 目录完整构建，命令最终退出 **0**。仅复用按固定 commit/tree 核验的原始 Git 对象和冻结校验的下载归档；没有复制 `node_modules` 或已有前后端、原生服务与应用包。冻结安装及 TLS 校验未放宽。

28 项单元测试、真实 Vite 前端及源码绑定、统一后端与编译产物回归、Linux 1.2.3 检查／打包、54,736 文件和 3,095 包内链接审计全部完成。两个不同非 root 用户安装、原生服务双轮、真实 CRM 双轮、动作／四项工具及完整服务重启也全部通过；不是 build-only。

原始记录为 `artifacts/clean-fa8b416.{log,exit}`；[公开构建结果](release-fa8b416/clean-build.txt)包含原始完整日志哈希。由该次构建生成的固定归档 SHA-256 为 `8ddadea460741e19cc196be9c60389a9793183988ab32a89259d2961aa8bcea7`。随后从同一实际产物启动新原生运行时，完成新账号、同工作区两轮完整 UI、动作／四项工具和两次完整重启，独立整套退出码也为 0，见 [release-fa8b416](release-fa8b416/README.md)。正式 OS 与真实总管审批仍必须单独记录。

## `f549d8b38129d8d21af1ad703e636ce1567303bb` — 完整构建与业务测试

从该提交 `git archive` 导出到新的标记目录；没有拷贝已有 `node_modules`、前端、后端、原生载荷或包。仅复用按固定 commit/tree 核对的原始 Git 对象，以及由冻结 Yarn 安装校验的下载归档；没有降低 TLS 或依赖校验要求。

已完成冻结依赖安装、25 项单元测试、原生载荷、真正 Vite 前端、统一后端、编译产物回归、Linux 1.2.3 检查和打包、54,736 文件的载荷审计。前端另带源码输入、HTML 和资产哈希证明，旧生成物不能重新标注成新源码产物。

两个不同普通用户的安装检查、随包服务两轮启动、真实 CRM 两轮业务、动作和四项本地工具、完整服务重启与数据保留测试也全部完成。命令最终退出码 **0**；不是 build-only。原始日志为 `artifacts/clean-f549d8b.log`，独立退出码为 `artifacts/clean-f549d8b.exit`。公开结果见 [release-f549d8b/clean-build.txt](release-f549d8b/clean-build.txt)，其后真实窗口的双轮与最后重启见[独立 UI 记录](release-f549d8b/README.md)。

这不等于旧正式 OS 的首次初始化通过；该环境的后续失败与初始化修复需要独立记录。早先 `0a4b350` 的外部 TLS 下载失败仍保留为失败，不能被本节的后续成功覆盖。

## `85dc9780c8228406e2970c40487b6288c8799c47` — 完整复建与业务重启测试

2026-12-04，执行以下命令并取得退出码 **0**。本次不是 build-only：

```sh
sh scripts/verify-clean-source.sh 85dc9780c8228406e2970c40487b6288c8799c47
```

从该提交 `git archive` 导出新目录，重新获取固定上游、冻结安装 Bun/Yarn 依赖、
导出随包原生服务，构建真实 React 前端和统一后台。没有复制工作目录的
`node_modules`、`build`、`vendor`、`public` 或已有应用包。
构建 SDK / 运行时为 1.2.3、Bun 1.4.5、Linux x86_64，镜像 digest 见根目录锁文件。

实际完成的检查包括：

* 19 项适配层单元测试；编译后的认证错误码、期望的授权拒绝、元数据缓存及 Redis 生命周期回归。
* 前端 Unicode CSV 编码、局部 Apollo 写入、私密令牌续期及禁止网络异常时自动重试写请求。
* `acdev check --platform linux`、`acdev build` 与载荷审计：54,734 文件、3,095 个受限包内链接，无 Enterprise 标记源码。
* 普通用户、断网、只读安装目录的 PostgreSQL / Redis 两轮启停、SQL 与 AOF 持久化。
* 实际包注册、工作区激活、过期/畸形令牌拒绝、服务端跨工作区拒绝且未写入。
* 两轮关联公司/联系人/商机、自定义字段与值、阶段、元数据冷/热缓存；完整服务重启再登录并回查首轮数据。
* 新动作辅助逻辑、快照/比较、分币种情景、跟进任务去重和关系审阅；完整服务重启后 Unicode 字段、记录与任务关系保留。

最终输出：

```text
PASS sign in after complete service restart; account, workspace and signing settings persisted.
PASS local-tool records, Unicode custom field and follow-up relationship survive complete service restart.
PASS API round 2: linked company/person/opportunity, custom text field/value, persisted stage.
PASS first-round CRM relationships, custom field/value and stage survive restart and a second API round.
PASS packaged backend smoke. This is not Dopame UI acceptance.
PASS clean source rebuild and packaged persistence tests: 85dc9780c8228406e2970c40487b6288c8799c47
```

本地完整日志：`artifacts/release-clean-source.log`。后续原生界面使用这次干净复建的
包，而非旧目录残留资产。`artifacts/release-85dc978-fingerprint.json` 记录了测试前
干净 HEAD 与每个生产 JS/CSS 哈希；关键 SHA-256：

| 文件 | SHA-256 |
| --- | --- |
| `package.json` | `c930f28c79cfdb4eeaceba3e3c1c5364abc2441d793bf59d4dcef166279b1468` |
| `backend/server.js` | `86acfcc8112103449e67b56294e32303b4b161858629f6daf0ca9db7edcc90f5` |
| `backend/vendor/twenty/twenty.cjs` | `18d039128c2343ac415eafc9d5e886a587c79adbf24469e973214ecb2404f3ce` |
| `web/assets/index-hC1uRa0C.js` | `3cd453c8f7873c5c74e0698cf11bf59f2b9fdfad7d3b291482e7bf7251097db7` |
| 保留模式及相对链接的传输 tar.gz | `eb9c70d0fe47082b82c0075885e314b039717447165f05d814a698b0de7b90f2` |

仍保留上游 peer dependency / 大 chunk 警告，未把关闭的 TypeScript / ESLint
全量 checker 记为通过。源码可复建不是位级可重现承诺；压缩归档时间戳可改变归档哈希。
**本节不替代真实界面、正式 OS 安装或系统审批验收。**

## `3bc15bef64c90a1d0df068a32f15b2e51e25e3a5`

2026-12-04，从该提交的 `git archive` 导出到新建目录，不拷贝工作区中的
`node_modules/`、`build/`、`vendor/`、`public/` 或 `.acde/`。构建机依赖与镜像版本固定在 `upstream.lock.json`。

```sh
sh scripts/verify-clean-source.sh 3bc15bef64c90a1d0df068a32f15b2e51e25e3a5 --build-only
```

已观察到：冻结 Bun/Yarn 安装完成，固定原生服务重新导出，社区源码准备完成，
真实上游前端与统一后端构建成功，元数据缓存回归通过，acdev 1.2.3 的 Linux 检查、打包和载荷审计通过。
该次载荷审计为 54,734 个文件、3,095 个包内链接。最终命令退出码为 0，结尾为：

```text
PASS clean source build-only verification (business flows not executed): 3bc15bef64c90a1d0df068a32f15b2e51e25e3a5
```

本次是 **build-only**，没有运行注册、CRM 写入、UI、看板拖放或 CSV 验收，不得把它记为业务测试通过。
上游仍有 peer dependency、Rollup 注释和大 chunk 警告；构建未启用上游 TypeScript / ESLint checker。
应用后端体积约 596 MB，尚未做精简。

Redis 进程组退出修复是这次构建之后的增量变更；其构建与运行时复测见 `M1-RUNTIME.md`，不能自动沿用本节的提交级复建结论。
