# 1.2.3 原生运行时复验记录

记录日期：2026-12-04。基线提交为 `fa8da2461d0daa79a007e3ec9494c9b2356fc0c8`；本页随其后的适配修复提交。

## 环境与证据边界

运行的是 Linux x86_64 官方 acdev / runtime **1.2.3**、Bun **1.4.5**，普通用户 uid 1000。
开发机为 Apple Silicon，使用 Docker 的 amd64 执行环境和 SwiftShader；这不是干净 Dopame OS 的安装器、启动器或系统总管验收。
测试镜像为 `sha256:76a2c57d1de65f44ceae18e57f907ca11af55d56270741cfd16e58032a7532a2`。
运行时可执行文件 SHA-256 为 `b1a99546a81bacf918a8dba01eac0bae94a0b3f066363cabd2dcaaed5103834e`。

`scripts/qa/start-linux.sh` 以 `--network none`、只读 `/package` 启动实际包，未发布主机端口。
PostgreSQL、Redis、API 和 worker 全部来自该包；SwiftShader 只属于测试机，不装进 Twenty。
修复后的登录页可见具名 `Twenty account setup` 对话框，截图见 [Linux 原生窗口](twenty-linux-signin.png)。

## 已验证的修复

**元数据响应体。** 上游缓存钩子原来调用 `response.json()`，消费了要发给界面的响应，导致工作区创建后的元数据请求卡住。
先运行回归测试取得 `bodyUsed === true` 的失败，再改为读取 `response.clone()`；同时按用户、工作区、元数据版本、查询和变量隔离缓存。
`scripts/test-upstream.mjs` 测试实际 SWC 编译产物，已覆盖冷/热响应、隔离和错误不缓存，并纳入源码构建脚本。

**有限响应传输。** 在真实 Linux 窗口内，最初 40 次状态读取有 23 次出现不完整 EOF；只加 `Connection: close` 后仍有 14 次失败。
不加载 Twenty 的 `scripts/qa/transport-probe/` 最小程序也能复现。换成 XHR、保留 Response 引用或只提前刷新响应头均未解决。
先写完带明确 Content-Length 的响应体，再延迟 100 毫秒关闭连接，最小复现连续 100 次读取成功。
该兼容措施应用到真正的包后，窗口内 **100/100 状态 GET、100/100 只读 GraphQL POST** 成功；本次会话的失败网络条目和页面错误均为空。
GraphQL 读测试仅查询 `__typename`，没有注册、写入或重试业务请求，不算 CRM 五项验收。升级运行时后需重新评估这个兼容措施。

**登录页与离线资源。** 去掉仅用于装饰的假 CRM 背景与未登录导航，避免语义树暴露数百个无关控件；替换远程占位 Logo，补具名对话框、工作区输入框，并关闭默认遥测。

**停止服务。** 扩展 CRM API 测试曾在停止阶段超过 3.5 秒。新增 PostgreSQL 关闭超时时先请求它终止自身子进程的处理；慢关机单元测试通过。
这不是已完成的全部 CRM 重启复验，不能从单元测试推定所有记录均通过实机恢复。

此外，实际运行时同时向进程组发退出信号时，Redis 可能早于 Nest 的关闭钩子停止，曾触发队列连接的 `EPIPE`、缓存连接的 `Socket closed unexpectedly` 和 Nest 关闭异常。
API/worker 现用一次性的信号监听标记退出阶段，Redis 客户端在该阶段直接释放连接，不再发送 `QUIT`；非退出阶段仍报告真实连接错误。
实际编译类的回归覆盖正常退出、进程组退出、重复关闭、活跃连接错误可见及非预期失败继续抛出。
修复后再运行真实 Linux 1.2.3：100 次状态 GET、100 次只读 GraphQL POST 全部成功，随后 PostgreSQL 与 Redis 完成关闭，未再出现上述未处理异常，测试容器正常退出。

## 业务测试的实际范围

基线 `fa8da24` 的干净复建和账号/工作区 API 完整重启已通过，见 [M1-API.md](M1-API.md)。
本轮在修复元数据后，扩展 API 首轮已真实创建关联公司、联系人、商机、自定义字段和值，并更新、重新读取商机阶段；该次后续关机超时，第二轮未执行。
上述扩展检查由 `scripts/test-core-records.mjs` 与 `scripts/test-package.mjs` 保存，不代表当前完整测试套件已通过。

Mac 原生渲染器与 Linux 后端的开发夹具曾通过界面注册并提交工作区创建；当时发现的元数据卡住已修复。
随后完整 Linux 窗口的自动注册调用被工具安全检查拦截，调用未执行。
因此 **完整 Linux UI 的注册/工作区、关联记录、真实看板拖放、自定义字段、文件选择器 CSV、两轮及重启复验仍未完成**。

未执行远端推送，也未申报总管操作、直接调用或新增功能分数。

## 可重跑检查

```sh
node --test tests/*.test.mjs
sh scripts/build-upstream.sh  # 含真实上游缓存回归测试
acdev check --platform linux
acdev build
node scripts/check-payload.mjs
# 开发运行时与最小传输复现：见 scripts/qa/README.md
# 只验证干净源码复建，不执行账号或业务操作：
sh scripts/verify-clean-source.sh HEAD --build-only
```

当前适配层单元测试为 7 项通过；载荷审计记录 54,734 个文件、3,095 个包内链接，原生服务为 Linux x86_64，未检出 Enterprise 标记源码。
当前源码的 `scripts/test-native.mjs` 也在固定 Bun 镜像内以 uid 1000、断网和只读包重跑通过：两轮私有 socket 启停、SQL 行与 Redis AOF 值跨重启保留，子进程退出。此测试不创建应用账号，不代替 CRM 业务重启验证。
上游 Vite 构建仍关闭其 TypeScript/ESLint checker，不能记作类型检查或 lint 通过。
原始调试日志只留在被 Git 忽略的 `artifacts/`；本页不含凭据、会话或真实 CRM 数据。

干净源码构建记录见 [CLEAN-REBUILD.md](CLEAN-REBUILD.md)，它与业务/UI 验收分别记载。
